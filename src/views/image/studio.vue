<template>
  <div class="studio-page">

    <!-- 顶部标题栏 -->
    <div class="studio-header">
      <div class="header-title">
        <div class="title-icon"><el-icon><MagicStick /></el-icon></div>
        <div>
          <h2>AI 图片工作台</h2>
          <p>纯文字生图 · 或上传最多 14 张参考图生成变体，完成一张立即展示</p>
        </div>
      </div>
      <div class="header-actions" v-if="results.length">
        <el-button :icon="Download" @click="downloadAll">
          批量下载 ({{ results.length }})
        </el-button>
        <el-button type="danger" plain :icon="Delete" @click="clearResults">清空结果</el-button>
      </div>
    </div>

    <!-- 主工作区 -->
    <div class="studio-body">

      <!-- 左侧：上传 + 配置 -->
      <div class="upload-panel">

        <!-- 上传区 -->
        <div class="panel-head">
          <span class="panel-title">参考图片 <span class="optional-badge">选填</span></span>
          <div style="display:flex;align-items:center;gap:8px">
            <el-tooltip content="关闭时自动压缩大图（>1MB 缩至 1536px），开启后保留原始文件" placement="top">
              <el-checkbox v-model="useOriginalImage" size="small" style="--el-checkbox-font-size:12px">原图上传</el-checkbox>
            </el-tooltip>
            <el-tag size="small" :type="uploadedFiles.length >= MAX_REFERENCE_IMAGES ? 'danger' : 'info'">
              {{ uploadedFiles.length }} / {{ MAX_REFERENCE_IMAGES }} 张
            </el-tag>
          </div>
        </div>

        <el-upload
          v-show="!uploadedFiles.length"
          class="upload-dragger" drag multiple
          :auto-upload="false" accept="image/*"
          :on-change="handleFileChange" :show-file-list="false"
        >
          <div class="upload-placeholder">
            <div class="upload-icon-wrap">
              <el-icon class="upload-icon"><UploadFilled /></el-icon>
            </div>
            <p class="upload-text">拖拽图片到此处，或 <em>点击上传</em></p>
            <p class="upload-hint">可选 · 支持 JPG、PNG、WEBP，最多 {{ MAX_REFERENCE_IMAGES }} 张<br>不上传则纯文字生图</p>
          </div>
        </el-upload>

        <div v-if="uploadedFiles.length" class="uploaded-list">
          <div class="uploaded-grid">
            <div
              v-for="(file, idx) in uploadedFiles" :key="file.uid"
              class="upload-thumb"
            >
              <el-image
                :src="file.preview"
                :preview-src-list="uploadedFiles.map(f => f.preview)"
                :initial-index="idx"
                fit="cover"
                preview-teleported
                style="width:100%;height:100%;display:block"
              />
              <div class="thumb-index">{{ idx + 1 }}</div>
              <el-icon class="thumb-remove" @click.stop="removeFile(idx)"><Close /></el-icon>
            </div>
            <el-upload
              v-if="uploadedFiles.length < MAX_REFERENCE_IMAGES"
              class="upload-add-btn" multiple :auto-upload="false"
              accept="image/*" :on-change="handleFileChange" :show-file-list="false"
            >
              <div class="add-btn-inner">
                <el-icon><Plus /></el-icon>
                <span>添加</span>
              </div>
            </el-upload>
          </div>
        </div>

        <!-- 模型选择 -->
        <div class="model-selector">
          <div class="prompt-label" style="margin-bottom:8px">模型</div>
          <el-select v-model="selectedModel" style="width:100%">
            <el-option
              v-for="m in IMAGE_MODELS" :key="m.id"
              :label="m.name" :value="m.id"
            >
              <div class="model-select-option">
                <div class="model-select-left">
                  <span class="model-name">{{ m.name }}</span>
                  <span class="model-speed">⚡ {{ m.speed }}</span>
                </div>
                <div class="model-select-right">
                  <span class="model-tag" :class="`tag-${m.tag}`">{{ m.tag }}</span>
                  <span class="model-stars">{{ '★'.repeat(m.quality) }}{{ '☆'.repeat(3 - m.quality) }}</span>
                </div>
              </div>
            </el-option>
          </el-select>
          <!-- 当前选中模型的描述 -->
          <div class="model-selected-tip" v-if="currentModel">
            {{ currentModel.desc }}
          </div>
        </div>

        <!-- 提示词 -->
        <div class="prompt-area">
          <div class="prompt-label-row">
            <div class="prompt-label">提示词 <span class="optional"></span></div>
            <div class="prompt-actions">
              <!-- 历史记录按钮，有历史才显示 -->
              <el-button
                v-if="promptHistory.length > 0"
                size="small" plain
                @click="historyVisible = true"
              >历史记录 {{ promptHistory.length }}</el-button>
              <el-button
                size="small" plain
                :loading="optimizing"
                :disabled="!prompt.trim()"
                @click="handleOptimize"
              >
                <el-icon v-if="!optimizing"><MagicStick /></el-icon>
                {{ optimizing ? '优化中...' : '优化提示词' }}
              </el-button>
            </div>
          </div>
          <el-input
            v-model="prompt" type="textarea" :rows="6" resize="vertical"
            placeholder="描述你想生成的图片，例如：一只赛博朋克风格的猫坐在霓虹灯下..."
          />
          <div class="prompt-tags">
            <el-tag
              v-for="tag in promptTags" :key="tag" size="small"
              class="prompt-tag" @click="appendTag(tag)"
            >{{ tag }}</el-tag>
          </div>
        </div>

        <!-- 提示词优化预览弹窗 -->
        <el-dialog
          v-model="optimizeVisible"
          title="优化后的提示词"
          width="560px"
          destroy-on-close
          :close-on-click-modal="false"
        >
          <div class="optimize-hint">AI 已根据你的描述和所选模型自动优化，可在下方直接修改：</div>
          <el-input
            v-model="optimizedPrompt"
            type="textarea"
            :rows="8"
            resize="vertical"
          />
          <template #footer>
            <el-button @click="optimizeVisible = false">取消</el-button>
            <el-button @click="optimizedPrompt = originalPrompt">还原初始</el-button>
            <el-button :loading="optimizing" @click="handleReOptimize">重新优化</el-button>
            <el-button type="primary" @click="applyOptimizedPrompt">填入并关闭</el-button>
          </template>
        </el-dialog>

        <!-- 历史记录弹窗 -->
        <el-dialog
          v-model="historyVisible"
          title="提示词历史记录"
          width="520px"
          destroy-on-close
        >
          <div class="history-list">
            <div
              v-for="(item, index) in promptHistory"
              :key="index"
              class="history-item"
            >
              <div class="history-meta">
                <span class="history-index">第 {{ index + 1 }} 条</span>
                <span class="history-label" v-if="index === 0">最初</span>
              </div>
              <div class="history-content">{{ item }}</div>
              <div class="history-actions">
                <el-button size="small" type="primary" plain @click="restoreFromHistory(index)">
                  还原这条
                </el-button>
              </div>
            </div>
          </div>
          <template #footer>
            <el-button @click="historyVisible = false">关闭</el-button>
          </template>
        </el-dialog>

        <!-- 平台快捷比例 -->
        <div class="platform-presets">
          <span class="preset-label">平台快选</span>
          <div class="preset-btns">
            <el-button
              v-for="p in PLATFORM_PRESETS" :key="p.label" size="small"
              :type="aspectRatio === p.ratio ? 'primary' : ''"
              plain @click="aspectRatio = p.ratio"
            >{{ p.label }}</el-button>
          </div>
        </div>

        <!-- 参数配置 -->
        <div class="config-row">
          <!-- 宽高比：所有模型都支持 -->
          <div class="config-item">
            <label>宽高比</label>
            <el-select v-model="aspectRatio" size="small">
              <el-option v-for="r in ASPECT_RATIOS" :key="r" :label="r" :value="r" />
            </el-select>
          </div>
          <!-- 分辨率：仅 supportsRes 的模型显示 -->
          <div class="config-item" v-if="currentModel?.supportsRes">
            <label>分辨率</label>
            <el-select v-model="resolution" size="small">
              <el-option v-for="r in RESOLUTIONS" :key="r" :label="r" :value="r" />
            </el-select>
          </div>
          <div class="config-item">
            <label>生成数量</label>
            <el-input-number
              v-model="generateCount" size="small"
              :min="1" :max="20" :step="1" controls-position="right"
              style="width:100%"
            />
          </div>
        </div>

        <!-- 生成按钮 -->
        <el-button
          type="primary" class="generate-btn"
          :disabled="!uploadedFiles.length && !prompt.trim()"
          @click="handleGenerate"
        >
          <el-icon><MagicStick /></el-icon>
          生成 {{ generateCount }} 张变体
        </el-button>

        <!-- 提示说明 -->
        <div class="api-note">
          <el-icon><Picture /></el-icon>
          <span>点击生成即加入队列 · 完成一张立即展示 · 支持纯文字或图文混合</span>
        </div>
      </div>

      <!-- 右侧：结果区 -->
      <div class="result-panel">

        <div class="panel-head">
          <span class="panel-title">生成结果</span>
          <div class="panel-head-right">
            <el-tag v-if="results.length" size="small" type="success">{{ results.length }} 张</el-tag>

            <!-- 队列徽标：有任务时显示，点击弹出任务列表 -->
            <el-popover
              v-if="queueStore.hasActive"
              placement="bottom-end"
              :width="300"
              trigger="click"
            >
              <template #reference>
                <el-button size="small" type="warning" plain class="queue-badge-btn">
                  <el-icon class="spin"><Loading /></el-icon>
                  {{ queueStore.pendingTasks.reduce((s, t) => s + t.count, 0) + (queueStore.runningTask ? Math.max(0, queueStore.runningTask.count - queueStore.runningTask.doneCount) : 0) }} 张
                </el-button>
              </template>
              <div class="queue-popover-inner">
                <!-- Running：按剩余图片数展开 -->
                <div
                  v-for="i in (queueStore.runningTask ? Math.max(0, queueStore.runningTask.count - queueStore.runningTask.doneCount) : 0)"
                  :key="`running-${i}`"
                  class="queue-popover-item"
                >
                  <el-icon class="spin qpi-running"><Loading /></el-icon>
                  <span class="qpi-prompt">{{ queueStore.runningTask.prompt || '（纯图生图）' }}</span>
                </div>
                <!-- Pending：按每个任务的图片数展开 -->
                <template v-for="task in queueStore.pendingTasks" :key="task.id">
                  <div
                    v-for="i in task.count" :key="`${task.id}-${i}`"
                    class="queue-popover-item"
                  >
                    <el-icon class="qpi-pending"><Clock /></el-icon>
                    <span class="qpi-prompt">{{ task.prompt || '（纯图生图）' }}</span>
                    <el-button
                      size="small" text type="danger"
                      @click="queueStore.cancelBatch(task.id)"
                    >取消{{ CANCEL_BATCH_SIZE > 1 ? `(${CANCEL_BATCH_SIZE}张)` : '' }}</el-button>
                  </div>
                </template>
                <div v-if="queueStore.pendingTasks.length > 1" class="queue-popover-footer">
                  <el-button
                    size="small" plain type="danger"
                    @click="[...queueStore.pendingTasks].forEach(t => queueStore.cancel(t.id))"
                  >取消全部待处理</el-button>
                </div>
              </div>
            </el-popover>
          </div>
        </div>

        <!-- 空状态 -->
        <div v-if="!results.length && !isProcessing && !queueStore.pendingTasks.length" class="result-empty">
          <div class="empty-illustration">
            <div class="empty-circle c1"></div>
            <div class="empty-circle c2"></div>
            <div class="empty-circle c3"></div>
            <el-icon class="empty-icon"><Picture /></el-icon>
          </div>
          <p>输入提示词，或上传参考图后点击「生成」</p>
          <p class="empty-sub">纯文字生图 · 参考图生变体 · 两者混用皆可</p>
        </div>

        <!-- 结果网格 -->
        <div v-if="isProcessing || results.length || queueStore.pendingTasks.length" class="result-grid">

          <!-- 已完成的结果卡 -->
          <transition-group name="result-fade">
            <div
              v-for="img in results" :key="img.id"
              class="result-card result-card--done"
            >
              <div class="result-img-wrap" @click="openPreview(img)">
                <img :src="img.url" loading="lazy" />
                <div class="result-badge">变体 {{ img.variantIndex }}</div>
                <div class="result-mask">
                  <el-icon class="mask-zoom"><ZoomIn /></el-icon>
                </div>
              </div>
              <div class="result-meta" v-if="img.description">
                <p class="result-desc">{{ img.description }}</p>
              </div>
              <div class="result-actions">
                <el-tooltip content="预览"><el-button circle size="small" :icon="ZoomIn" @click="openPreview(img)" /></el-tooltip>
                <el-tooltip content="下载"><el-button circle size="small" :icon="Download" @click="downloadOne(img)" /></el-tooltip>
                <el-tooltip content="删除"><el-button circle size="small" :icon="Delete" type="danger" plain @click="removeResult(img.id)" /></el-tooltip>
              </div>
            </div>
          </transition-group>

          <!-- Running 卡片：按剩余图片数渲染 -->
          <div
            v-for="i in (queueStore.runningTask ? Math.max(0, queueStore.runningTask.count - queueStore.runningTask.doneCount) : 0)"
            :key="`running-${i}`"
            class="result-card result-card--loading"
          >
            <div class="skeleton-img">
              <div class="skeleton-spinner">
                <div class="spinner-ring"></div>
                <el-icon class="spinner-icon"><MagicStick /></el-icon>
              </div>
              <p class="skeleton-text">生成中...</p>
            </div>
          </div>

          <!-- Pending 卡片：按每个任务的图片数渲染，取消按钮仅在首张卡片上显示 -->
          <template v-for="task in queueStore.pendingTasks" :key="task.id">
            <div
              v-for="i in task.count" :key="`${task.id}-${i}`"
              class="result-card result-card--pending"
            >
              <div class="pending-body">
                <el-icon class="pending-clock"><Clock /></el-icon>
                <p class="skeleton-text">排队中</p>
              </div>
              <div class="pending-cancel">
                <el-button size="small" type="danger" plain @click="queueStore.cancelBatch(task.id)">
                  取消{{ CANCEL_BATCH_SIZE > 1 ? `(${CANCEL_BATCH_SIZE}张)` : '' }}
                </el-button>
              </div>
            </div>
          </template>
        </div>

        <!-- 描述文字（如果模型返回了解释） -->
        <div v-if="lastDescription" class="generation-desc">
          <el-icon><Picture /></el-icon>
          <span>{{ lastDescription }}</span>
        </div>
      </div>
    </div>

    <!-- 大图预览 -->
    <el-image-viewer
      v-if="previewVisible"
      :url-list="previewUrlList"
      :initial-index="previewIndex"
      @close="previewVisible = false"
    />
  </div>
</template>

<script setup>
defineOptions({ name: 'ImageStudio' })
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import {
  MagicStick, UploadFilled, Download, Delete,
  Plus, Close, Loading, Picture, ZoomIn,
  SuccessFilled, CircleCloseFilled, Clock
} from '@element-plus/icons-vue'
import {
  generateMultiple, downloadImage,
  MAX_REFERENCE_IMAGES, RESOLUTIONS, ASPECT_RATIOS, IMAGE_MODELS,
  BASE_URL, getAuthHeaders
} from '@/api/imageStudio'
import { useGenerateQueueStore, MAX_QUEUE_SIZE, TASK_BATCH_SIZE, CANCEL_BATCH_SIZE } from '@/store/generateQueue'
import { compressImage } from '@/utils/imageCompress'
import { useImageTransferStore } from '@/store/imageTransfer'
import { onMounted, onActivated, onUnmounted, onDeactivated } from 'vue'
import { useRoute } from 'vue-router'

// ── 状态 ──────────────────────────────────────────────────────────────────────
const queueStore        = useGenerateQueueStore()
const selectedModel     = ref('gemini-3.1-flash-image-preview')
const useOriginalImage  = ref(false)
const currentModel   = computed(() => IMAGE_MODELS.find(m => m.id === selectedModel.value))
const uploadedFiles  = ref([])
const results        = ref([])
const lastDescription = ref('')

// 派生自队列 store
const isProcessing = computed(() => !!queueStore.runningTask)
const prompt         = ref('')
const aspectRatio    = ref('1:1')
const resolution     = ref('1K')
const generateCount  = ref(4)
const previewVisible = ref(false)
const previewIndex   = ref(0)

// 智能优化
const enableOptimize  = ref(false)  // 不再使用，保留避免报错
const optimizeVisible = ref(false)
const optimizedPrompt = ref('')
const originalPrompt  = ref('')  // 优化前的原始提示词快照
const PROMPT_HISTORY_KEY = 'studio_prompt_history'
const PROMPT_HISTORY_MAX = 20
const promptHistory = ref(JSON.parse(localStorage.getItem(PROMPT_HISTORY_KEY) || '[]'))
const historyVisible  = ref(false)
const optimizing      = ref(false)

const handleOptimize = async () => {
  if (!prompt.value.trim()) return
  optimizing.value = true
  try {
    const res = await fetch(`${BASE_URL}/v1/imagen/optimize-prompt`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body:    JSON.stringify({
        prompt:        prompt.value,
        model:         selectedModel.value,
        refImageCount: uploadedFiles.value.length,
      }),
    })
    const json = await res.json()
    if (json.success && json.data?.prompt) {
      optimizedPrompt.value = json.data.prompt
      originalPrompt.value  = prompt.value   // 保存原始提示词快照
      optimizeVisible.value = true
    } else {
      ElMessage.error(json.message || '优化失败')
    }
  } catch (e) {
    ElMessage.error('优化请求失败，请稍后重试')
  } finally {
    optimizing.value = false
  }
}

const savePromptHistory = () => {
  localStorage.setItem(PROMPT_HISTORY_KEY, JSON.stringify(promptHistory.value))
}

const applyOptimizedPrompt = () => {
  if (prompt.value.trim()) {
    promptHistory.value.push(prompt.value)
    if (promptHistory.value.length > PROMPT_HISTORY_MAX) {
      promptHistory.value.shift()
    }
    savePromptHistory()
  }
  prompt.value          = optimizedPrompt.value
  optimizeVisible.value = false
  ElMessage.success('提示词已更新')
}

// 从历史记录还原
const restoreFromHistory = (index) => {
  prompt.value        = promptHistory.value[index]
  promptHistory.value = promptHistory.value.slice(0, index)
  savePromptHistory()
  historyVisible.value = false
  ElMessage.success('已还原')
}

// 在弹窗内用当前编辑框内容重新优化
const handleReOptimize = async () => {
  if (!optimizedPrompt.value.trim()) return
  optimizing.value = true
  try {
    const res = await fetch(`${BASE_URL}/v1/imagen/optimize-prompt`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body:    JSON.stringify({
        prompt:        optimizedPrompt.value,
        model:         selectedModel.value,
        refImageCount: uploadedFiles.value.length,
      }),
    })
    const json = await res.json()
    if (json.success && json.data?.prompt) {
      optimizedPrompt.value = json.data.prompt
    } else {
      ElMessage.error(json.message || '重新优化失败')
    }
  } catch (e) {
    ElMessage.error('重新优化请求失败，请稍后重试')
  } finally {
    optimizing.value = false
  }
}

const PLATFORM_PRESETS = [
  { label: '淘宝/天猫', ratio: '1:1'  },
  { label: '小红书',    ratio: '3:4'  },
  { label: '抖音封面',  ratio: '9:16' },
  { label: 'PC Banner', ratio: '16:9' },
]

const promptTags = [
  '纯白背景', '生活方式场景', '产品特写', '模特穿搭',
  '节日促销氛围', '简洁极简', '高级质感', '户外场景', '俯拍平铺'
]
const route         = useRoute()
const transferStore = useImageTransferStore()

function applyTransfer() {
  const transfer = transferStore.consume()
  if (!transfer.prompt && !transfer.files?.length) return
  if (transfer.prompt)      prompt.value       = transfer.prompt
  if (transfer.model)       selectedModel.value = transfer.model
  if (transfer.aspectRatio) aspectRatio.value   = transfer.aspectRatio
  if (transfer.resolution)  resolution.value    = transfer.resolution
  if (transfer.files?.length) {
    transfer.files.forEach((f, i) => {
      uploadedFiles.value.push({ ...f, uid: Date.now() + i })
    })
  }
}

// ── 粘贴上传 ─────────────────────────────────────────────────────────────────
const handlePaste = async (e) => {
  const items = Array.from(e.clipboardData?.items || [])
  const imageItems = items.filter(item => item.type.startsWith('image/'))
  if (!imageItems.length) return

  for (const item of imageItems) {
    if (uploadedFiles.value.length >= MAX_REFERENCE_IMAGES) {
      ElMessage.warning(`最多上传 ${MAX_REFERENCE_IMAGES} 张参考图`)
      break
    }
    const file = item.getAsFile()
    if (!file) continue
    const raw = useOriginalImage.value ? file : await compressImage(file)
    uploadedFiles.value.push({
      uid:     Date.now() + Math.random(),
      name:    `pasted-${Date.now()}.${raw.type.split('/')[1] || 'png'}`,
      raw,
      preview: URL.createObjectURL(raw),
    })
  }
}

// 首次挂载
onMounted(() => {
  applyTransfer()
  if (!prompt.value && route.query.prompt) {
    prompt.value = route.query.prompt
  }
  document.addEventListener('paste', handlePaste)
})

// keep-alive 缓存激活时
onActivated(() => {
  applyTransfer()
  document.addEventListener('paste', handlePaste)
})

onDeactivated(() => document.removeEventListener('paste', handlePaste))
onUnmounted(()   => document.removeEventListener('paste', handlePaste))

const previewUrlList = ref([])  // 打开预览时快照，避免生成中列表增长导致 index 偏移

// ── 文件处理 ─────────────────────────────────────────────────────────────────
const handleFileChange = async (file) => {
  if (uploadedFiles.value.length >= MAX_REFERENCE_IMAGES) {
    ElMessage.warning(`最多上传 ${MAX_REFERENCE_IMAGES} 张参考图`)
    return
  }
  const raw = useOriginalImage.value ? file.raw : await compressImage(file.raw)
  uploadedFiles.value.push({
    uid:     file.uid,
    name:    file.name,
    raw,
    preview: URL.createObjectURL(raw),
  })
}

const removeFile = (idx) => {
  URL.revokeObjectURL(uploadedFiles.value[idx].preview)
  uploadedFiles.value.splice(idx, 1)
}

const appendTag = (tag) => {
  prompt.value = prompt.value ? `${prompt.value}，${tag}` : tag
}

// ── 生成 ─────────────────────────────────────────────────────────────────────
const handleGenerate = () => {
  if (!uploadedFiles.value.length && !prompt.value.trim()) return

  const files = uploadedFiles.value.map(f => f.raw)
  let enqueuedCount = 0

  for (let i = 0; i < generateCount.value; i += TASK_BATCH_SIZE) {
    const batchCount = Math.min(TASK_BATCH_SIZE, generateCount.value - i)
    const ok = queueStore.enqueue({
      prompt:      prompt.value,
      model:       selectedModel.value,
      files,
      aspectRatio: aspectRatio.value,
      resolution:  resolution.value,
      count:       batchCount,
      onOneFinished: ({ images, description }) => {
        const variantIndex = results.value.length + 1
        const tagged = images.map(img => ({ ...img, description, variantIndex }))
        results.value.push(...tagged)
        if (description && !lastDescription.value) {
          lastDescription.value = description
        }
      },
    })
    if (ok) {
      enqueuedCount += batchCount
    } else {
      if (enqueuedCount > 0) {
        ElMessage.warning(`队列已满，已加入 ${enqueuedCount} 张，剩余 ${generateCount.value - enqueuedCount} 张未能入队`)
      } else {
        ElMessage.warning(`队列已满，最多排 ${MAX_QUEUE_SIZE} 个待处理任务`)
      }
      break
    }
  }
}

// ── 结果操作 ─────────────────────────────────────────────────────────────────
const openPreview = (img) => {
  previewUrlList.value = results.value.map(r => r.url)
  previewIndex.value   = results.value.findIndex(r => r.id === img.id)
  previewVisible.value = true
}

const downloadOne  = (img) => downloadImage(img)

const downloadAll  = () => results.value.forEach(img => downloadImage(img))

const removeResult = (id) => {
  const idx = results.value.findIndex(r => r.id === id)
  if (idx !== -1) {
    URL.revokeObjectURL(results.value[idx].url)
    results.value.splice(idx, 1)
  }
}

const clearResults = () => {
  results.value.forEach(img => URL.revokeObjectURL(img.url))
  results.value = []
  lastDescription.value = ''
}
</script>

<style scoped>
/* ── 整体布局 ──────────────────────────────────────────────────────────────── */
.studio-page {
  padding: 24px;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 20px;
  box-sizing: border-box;
  overflow: hidden;
}

.studio-header {
  display: flex; align-items: center; justify-content: space-between;
  background: linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%);
  border-radius: 16px; padding: 20px 28px; color: #fff;
  flex-shrink: 0;
}
.header-title { display: flex; align-items: center; gap: 16px; }
.title-icon {
  width: 48px; height: 48px; border-radius: 12px;
  background: rgba(255,255,255,.2); display: flex; align-items: center;
  justify-content: center; font-size: 24px;
}
.studio-header h2 { margin: 0; font-size: 20px; font-weight: 700; }
.studio-header p  { margin: 4px 0 0; font-size: 13px; opacity: .85; }
.header-actions   { display: flex; gap: 10px; }

.studio-body {
  flex: 1;
  display: grid;
  grid-template-columns: 360px 1fr;
  gap: 20px;
  min-height: 0;
}

/* ── 左侧面板 ─────────────────────────────────────────────────────────────── */
.upload-panel {
  background: #fff; border-radius: 16px;
  padding: 20px; display: flex; flex-direction: column; gap: 16px;
  box-shadow: 0 2px 12px rgba(0,0,0,.06);
  overflow-y: auto;
}

/* 队列徽标按钮 */
.queue-badge-btn {
  display: flex; align-items: center; gap: 5px;
}

.panel-head {
  display: flex; align-items: center; justify-content: space-between;
}
.panel-title { font-size: 14px; font-weight: 600; color: #1e293b; }
.optional-badge {
  font-size: 10px; font-weight: 500; color: #94a3b8;
  background: #f1f5f9; border-radius: 4px;
  padding: 1px 5px; margin-left: 4px; vertical-align: middle;
}

/* 拖拽上传 */
.upload-dragger { width: 100%; }
:deep(.el-upload-dragger) {
  border: 2px dashed #cbd5e1; border-radius: 12px;
  background: #f8fafc; transition: all .2s;
}
:deep(.el-upload-dragger:hover) { border-color: #0ea5e9; background: #f0f9ff; }
.upload-placeholder { padding: 24px 16px; text-align: center; }
.upload-icon-wrap {
  width: 56px; height: 56px; border-radius: 14px;
  background: linear-gradient(135deg, #e0f2fe, #ddd6fe);
  display: flex; align-items: center; justify-content: center; margin: 0 auto 12px;
}
.upload-icon { font-size: 28px; color: #0ea5e9; }
.upload-text { font-size: 14px; color: #475569; margin: 0 0 4px; }
.upload-text em { color: #0ea5e9; font-style: normal; }
.upload-hint { font-size: 12px; color: #94a3b8; margin: 0; }

/* 缩略图网格 */
.uploaded-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.upload-thumb {
  position: relative; aspect-ratio: 1; border-radius: 8px;
  overflow: hidden; background: #f1f5f9;
}
.upload-thumb img { width: 100%; height: 100%; object-fit: cover; }
.thumb-index {
  position: absolute; top: 4px; left: 4px;
  background: rgba(0,0,0,.55); color: #fff;
  font-size: 10px; font-weight: 700;
  padding: 1px 5px; border-radius: 4px;
}
.thumb-remove {
  position: absolute; top: 4px; right: 4px;
  background: rgba(0,0,0,.5); color: #fff;
  border-radius: 50%; padding: 3px; cursor: pointer;
  font-size: 10px; transition: background .2s;
}
.thumb-remove:hover { background: #ef4444; }

.upload-add-btn { aspect-ratio: 1; }
:deep(.upload-add-btn .el-upload) { width: 100%; height: 100%; }
.add-btn-inner {
  width: 100%; height: 100%; border: 2px dashed #cbd5e1;
  border-radius: 8px; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 4px;
  color: #94a3b8; cursor: pointer; font-size: 11px; transition: all .2s;
}
.add-btn-inner:hover { border-color: #0ea5e9; color: #0ea5e9; }
.add-btn-inner .el-icon { font-size: 18px; }

/* 模型选择 */
.model-select-option {
  display: flex; align-items: center;
  justify-content: space-between; width: 100%;
}
.model-select-left { display: flex; align-items: center; gap: 8px; }
.model-select-right { display: flex; align-items: center; gap: 6px; }
.model-name { font-size: 13px; font-weight: 600; color: #1e293b; }
.model-speed { font-size: 11px; color: #0ea5e9; }
.model-tag {
  font-size: 10px; font-weight: 700; padding: 1px 6px;
  border-radius: 4px; letter-spacing: .3px;
}
.tag-推荐 { background: #dbeafe; color: #1d4ed8; }
.tag-最强 { background: #fce7f3; color: #9d174d; }
.tag-极速 { background: #d1fae5; color: #065f46; }
.tag-构图 { background: #fef3c7; color: #92400e; }
.tag-专业 { background: #ede9fe; color: #5b21b6; }
.model-stars { font-size: 11px; color: #f59e0b; letter-spacing: 1px; }
.model-selected-tip {
  font-size: 11px; color: #64748b;
  background: #f8fafc; border-radius: 8px;
  padding: 6px 10px; margin-top: 4px;
}

/* 提示词 */
.prompt-area { display: flex; flex-direction: column; gap: 8px; }
.prompt-label-row {
  display: flex; align-items: center;
  justify-content: space-between;
}
.prompt-actions { display: flex; align-items: center; gap: 6px; }
.prompt-label { font-size: 13px; font-weight: 500; color: #374151; }
.optional { font-size: 11px; color: #94a3b8; font-weight: 400; }
.prompt-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.prompt-tag { cursor: pointer; transition: all .2s; }
.optimize-hint { font-size: 12px; color: #64748b; margin-bottom: 10px; }
.prompt-tag:hover { background: #0ea5e9; color: #fff; border-color: #0ea5e9; }

/* 历史记录 */
.history-list { display: flex; flex-direction: column; gap: 12px; max-height: 400px; overflow-y: auto; }
.history-item {
  border: 1px solid #e2e8f0; border-radius: 8px;
  padding: 12px; display: flex; flex-direction: column; gap: 8px;
}
.history-meta { display: flex; align-items: center; gap: 8px; }
.history-index { font-size: 12px; color: #94a3b8; }
.history-label {
  font-size: 11px; padding: 1px 6px; border-radius: 4px;
  background: #dbeafe; color: #1d4ed8;
}
.history-content {
  font-size: 13px; color: #374151; line-height: 1.6;
  display: -webkit-box; -webkit-line-clamp: 3;
  -webkit-box-orient: vertical; overflow: hidden;
}
.history-actions { display: flex; justify-content: flex-end; }

/* 参数配置 */
.platform-presets { display: flex; flex-direction: column; gap: 6px; }
.preset-label { font-size: 11px; color: #64748b; }
.preset-btns  { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.preset-btns .el-button { width: 100%; margin: 0; }
.config-row { display: flex; gap: 8px; }
.config-item { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.config-item label { font-size: 11px; color: #64748b; }
.config-item .el-select { width: 100%; }

/* 生成按钮 */
.generate-btn {
  width: 100%; height: 44px; font-size: 15px; font-weight: 600;
  border-radius: 10px;
  background: linear-gradient(135deg, #0ea5e9, #6366f1);
  border: none; letter-spacing: .3px;
}
.generate-btn:hover { opacity: .9; }

/* API说明 */
.api-note {
  display: flex; align-items: center; gap: 6px;
  font-size: 11px; color: #94a3b8; background: #f8fafc;
  border-radius: 8px; padding: 8px 12px;
}
.api-note .el-icon { color: #0ea5e9; flex-shrink: 0; }
.api-note strong { color: #475569; }

/* ── 右侧结果面板 ─────────────────────────────────────────────────────────── */
.result-panel {
  background: #fff; border-radius: 16px;
  padding: 20px; display: flex; flex-direction: column; gap: 16px;
  box-shadow: 0 2px 12px rgba(0,0,0,.06);
  overflow-y: auto;
}

.panel-head-right { display: flex; align-items: center; gap: 8px; }
.generating-tag { display: flex; align-items: center; gap: 4px; }

/* 空状态 */
.result-empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 60px 0; }
.empty-illustration { position: relative; width: 80px; height: 80px; margin-bottom: 8px; }
.empty-circle {
  position: absolute; border-radius: 50%; opacity: .15;
}
.c1 { width: 80px; height: 80px; background: #0ea5e9; top: 0; left: 0; }
.c2 { width: 56px; height: 56px; background: #6366f1; top: 12px; left: 12px; }
.c3 { width: 32px; height: 32px; background: #ec4899; top: 24px; left: 24px; }
.empty-icon { font-size: 32px; color: #94a3b8; position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); z-index: 1; }
.result-empty p { margin: 0; color: #64748b; font-size: 14px; }
.empty-sub { font-size: 12px; color: #94a3b8 !important; }

/* 结果网格 */
.result-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}

/* 结果卡 */
.result-card {
  border-radius: 12px; overflow: hidden;
  background: #f8fafc; border: 1px solid #e2e8f0;
  transition: transform .2s, box-shadow .2s;
}
.result-card:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,.1); }

.result-card--done .result-img-wrap {
  position: relative; aspect-ratio: 1; overflow: hidden; cursor: pointer;
}
.result-card--done .result-img-wrap img {
  width: 100%; height: 100%; object-fit: cover; transition: transform .3s;
}
.result-card--done .result-img-wrap:hover img { transform: scale(1.05); }
.result-mask {
  position: absolute; inset: 0; background: rgba(0,0,0,.4);
  display: flex; align-items: center; justify-content: center;
  opacity: 0; transition: opacity .2s;
}
.result-img-wrap:hover .result-mask { opacity: 1; }
.mask-zoom { font-size: 28px; color: #fff; }

.result-badge {
  position: absolute; bottom: 6px; left: 6px;
  background: rgba(0,0,0,.55); color: #fff;
  font-size: 10px; font-weight: 700;
  padding: 2px 7px; border-radius: 5px; letter-spacing: .3px;
}

.result-meta { padding: 8px 12px 0; }
.result-desc { font-size: 11px; color: #64748b; margin: 0; line-height: 1.5; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }

.result-actions {
  display: flex; justify-content: center; gap: 8px;
  padding: 10px 12px 12px;
}

/* 骨架屏 */
.result-card--loading {
  display: flex; align-items: center; justify-content: center;
  min-height: 200px;
  background: linear-gradient(135deg, #f0f9ff 0%, #f5f3ff 100%);
}
.skeleton-img { text-align: center; }
.skeleton-spinner {
  position: relative; width: 56px; height: 56px; margin: 0 auto 12px;
}
.spinner-ring {
  width: 56px; height: 56px; border-radius: 50%;
  border: 3px solid #e0f2fe;
  border-top-color: #0ea5e9;
  animation: spin 1s linear infinite;
  position: absolute; top: 0; left: 0;
}
.spinner-icon { font-size: 24px; color: #0ea5e9; position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); }
.skeleton-text { font-size: 12px; color: #94a3b8; margin: 0; }
@keyframes spin { to { transform: rotate(360deg); } }

/* Pending 卡片 */
.result-card--pending {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  min-height: 200px; gap: 12px;
  background: #f1f5f9;
  border: 1px dashed #cbd5e1;
  position: relative; overflow: hidden;
}
.pending-body {
  display: flex; flex-direction: column;
  align-items: center; gap: 8px;
}
.pending-clock {
  font-size: 28px; color: #cbd5e1;
}
.pending-cancel {
  opacity: 0; transition: opacity .2s;
}
.result-card--pending:hover .pending-cancel { opacity: 1; }
.result-card--pending:hover .pending-clock  { color: #94a3b8; }

/* Popover 内容 */
.queue-popover-inner { display: flex; flex-direction: column; gap: 2px; }
.queue-popover-item {
  display: flex; align-items: center; gap: 8px;
  padding: 7px 4px; border-bottom: 1px solid #f1f5f9;
}
.queue-popover-item:last-of-type { border-bottom: none; }
.qpi-running { color: #f59e0b; font-size: 14px; flex-shrink: 0; }
.qpi-pending { color: #cbd5e1; font-size: 14px; flex-shrink: 0; }
.qpi-prompt {
  flex: 1; font-size: 12px; color: #475569;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.queue-popover-footer {
  padding-top: 8px; display: flex; justify-content: flex-end;
  border-top: 1px solid #f1f5f9; margin-top: 4px;
}

/* 生成描述 */
.generation-desc {
  display: flex; align-items: flex-start; gap: 8px;
  padding: 12px 16px; background: #f0f9ff;
  border-radius: 10px; border-left: 3px solid #0ea5e9;
  font-size: 12px; color: #475569; line-height: 1.6;
}
.generation-desc .el-icon { color: #0ea5e9; flex-shrink: 0; margin-top: 2px; }

/* 过渡动画 */
.result-fade-enter-active { animation: fadeInUp .4s ease; }
@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(16px); }
  to   { opacity: 1; transform: translateY(0); }
}

.spin { animation: spin 1s linear infinite; }
</style>
