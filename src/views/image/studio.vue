<template>
  <div class="studio-page">

    <!-- 主工作区：无顶部 Header，直接双栏布局 -->
    <div class="studio-body">

      <!-- 左侧：上传 + 配置（可滚动）+ 生成按钮（固定底部） -->
      <div class="upload-panel">
        <div class="panel-scroll">

          <!-- 上传区 -->
          <div class="panel-head">
            <span class="panel-title">参考图片 <span class="optional-badge">选填</span></span>
            <div style="display:flex;align-items:center;gap:8px">
              <el-tooltip content="关闭时自动压缩大图（>3MB 缩至 1536px），开启后保留原始文件" placement="top">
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

          <div v-if="uploadedFiles.length" class="uploaded-list"
            @dragover.prevent
            @drop.prevent="handleDrop"
          >
            <div class="uploaded-grid">
              <draggable
                v-model="uploadedFiles"
                item-key="uid"
                tag="div"
                class="drag-wrapper"
                :animation="150"
                ghost-class="drag-ghost"
                chosen-class="drag-chosen"
              >
                <template #item="{ element: file, index: idx }">
                  <div class="upload-thumb">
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
                </template>
              </draggable>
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
          <div class="form-section">
            <div class="form-label">模型</div>
            <el-select v-model="selectedModel" style="width:100%">
              <el-option
                v-for="m in availableModels" :key="m.id"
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
            <div class="model-selected-tip" v-if="currentModel">{{ currentModel.desc }}</div>
          </div>

          <!-- 提示词 -->
          <div class="form-section">
            <div class="prompt-label-row">
              <div class="form-label">提示词</div>
              <div class="prompt-actions">
                <el-button
                  v-if="promptHistory.length > 0"
                  size="small" plain
                  @click="historyVisible = true"
                >历史 {{ promptHistory.length }}</el-button>
                <!-- <el-button
                  size="small" plain
                  :loading="optimizing"
                  :disabled="!prompt.trim()"
                  @click="handleOptimize"
                >
                  <el-icon v-if="!optimizing"><MagicStick /></el-icon>
                  {{ optimizing ? '优化中...' : 'AI 优化' }}
                </el-button> -->
              </div>
            </div>
            <el-input
              v-model="prompt" type="textarea" :rows="10"
              resize="vertical"
              placeholder="描述你想生成的图片，例如：一只赛博朋克风格的猫坐在霓虹灯下..."
            />
            <!-- <div class="prompt-tags">
              <el-tag
                v-for="tag in promptTags" :key="tag" size="small"
                class="prompt-tag" @click="appendTag(tag)"
              >{{ tag }}</el-tag>
            </div> -->
          </div>

          <!-- 参数配置 -->
          <div class="form-section">
            <div class="config-row">
              <div class="config-item">
                <label>宽高比</label>
                <el-select v-model="aspectRatio" size="small">
                  <el-option v-for="r in ASPECT_RATIOS" :key="r" :label="r" :value="r" />
                </el-select>
              </div>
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
          </div>

        </div><!-- /panel-scroll -->

        <!-- 底部固定：生成按钮 -->
        <div class="panel-footer">
          <el-button
            type="primary" class="generate-btn"
            :disabled="!uploadedFiles.length && !prompt.trim()"
            :loading="isUploading"
            @click="handleGenerate"
          >
            <el-icon v-if="!isUploading"><MagicStick /></el-icon>
            {{ isUploading ? '上传参考图中…' : `生成 ${generateCount} 张` }}
          </el-button>
          <div class="footer-meta">
            <span v-if="totalCreditCost > 0" class="credit-cost">
              消耗 <strong>{{ totalCreditCost }}</strong> 积分
              （每张 {{ creditCostPerImage }}）
            </span>
            <span class="api-note">点击生成即加入队列 · 完成一张立即展示</span>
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

      </div><!-- /upload-panel -->

      <!-- 右侧：结果区 -->
      <div class="result-panel">

        <!-- 结果面板头部 -->
        <div class="result-head">
          <div class="result-head-left">
            <span class="panel-title">生成结果</span>
            <el-tag v-if="results.length" size="small" type="success">{{ results.length }} 张</el-tag>
          </div>
          <div class="result-head-right">
            <!-- 队列徽标 -->
            <el-popover
              v-if="queueStore.hasActive"
              placement="bottom-end"
              :width="300"
              trigger="click"
            >
              <template #reference>
                <el-button size="small" type="warning" plain class="queue-badge-btn">
                  <el-icon class="spin"><Loading /></el-icon>
                  {{ queueStore.activeSlots + queueStore.pendingTasks.reduce((s, t) => s + t.count, 0) }} 张排队中
                </el-button>
              </template>
              <div class="queue-popover-inner">
                <template v-for="task in queueStore.runningTasks" :key="task.id">
                  <div
                    v-for="i in (task.startedCount - task.doneCount)"
                    :key="`running-${task.id}-${i}`"
                    class="queue-popover-item"
                  >
                    <el-icon class="spin qpi-running"><Loading /></el-icon>
                    <span class="qpi-prompt">{{ task.prompt || '（纯图生图）' }}</span>
                  </div>
                </template>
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
                <div v-if="queueStore.pendingTasks.length > 0" class="queue-popover-footer">
                  <el-button
                    size="small" plain type="danger"
                    @click="[...queueStore.pendingTasks].forEach(t => queueStore.cancel(t.id))"
                  >取消全部待处理</el-button>
                </div>
              </div>
            </el-popover>

            <template v-if="results.length">
              <el-button size="small" :icon="Download" plain @click="downloadAll">批量下载</el-button>
              <el-button size="small" :icon="Delete" plain type="danger" @click="clearResults">清空</el-button>
            </template>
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
              <div class="result-img-wrap">
                <img :src="img.url" loading="lazy" />
                <div class="result-badge">变体 {{ img.variantIndex }}</div>
                <!-- 悬停遮罩：快捷操作 -->
                <div class="result-overlay">
                  <div class="overlay-actions">
                    <el-tooltip content="预览">
                      <button class="ov-btn" @click.stop="openPreview(img)">
                        <el-icon><ZoomIn /></el-icon>
                      </button>
                    </el-tooltip>
                    <el-tooltip content="继续编辑">
                      <button class="ov-btn ov-btn--edit" @click.stop="openEditDialog(img)">
                        <el-icon><EditPen /></el-icon>
                      </button>
                    </el-tooltip>
                    <el-tooltip content="下载">
                      <button class="ov-btn" @click.stop="downloadOne(img)">
                        <el-icon><Download /></el-icon>
                      </button>
                    </el-tooltip>
                    <el-tooltip content="删除">
                      <button class="ov-btn ov-btn--danger" @click.stop="removeResult(img.id)">
                        <el-icon><Delete /></el-icon>
                      </button>
                    </el-tooltip>
                  </div>
                  <div v-if="img.description" class="overlay-desc">{{ img.description }}</div>
                </div>
              </div>
            </div>
          </transition-group>

          <!-- Running 骨架卡片 -->
          <div
            v-for="i in queueStore.activeSlots"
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

          <!-- Pending 卡片（含 running 任务中尚未开始的图片） -->
          <template v-for="task in [...queueStore.runningTasks, ...queueStore.pendingTasks]" :key="task.id">
            <div
              v-for="i in (task.count - task.startedCount)" :key="`${task.id}-pending-${i}`"
              class="result-card result-card--pending"
            >
              <div class="pending-body">
                <el-icon class="pending-clock"><Clock /></el-icon>
                <p class="skeleton-text">排队中</p>
              </div>
              <div class="pending-cancel" v-if="task.status === 'pending'">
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
      </div><!-- /result-panel -->

    </div><!-- /studio-body -->

    <!-- 大图预览 -->
    <el-image-viewer
      v-if="previewVisible"
      :url-list="previewUrlList"
      :initial-index="previewIndex"
      @close="previewVisible = false"
    />

    <!-- 多轮编辑弹窗（Gemini 风格） -->
    <el-dialog
      v-model="editDialogVisible"
      width="85vw"
      :close-on-click-modal="false"
      destroy-on-close
      align-center
      class="edit-dialog-v2"
    >
      <template #header>
        <div class="edit-dlg-header">
          <span class="edit-dlg-title">图片编辑</span>
          <div class="edit-dlg-settings">
            <el-select v-model="editModel" size="small" style="width:160px">
              <el-option v-for="m in availableModels" :key="m.id" :label="m.name" :value="m.id" />
            </el-select>
            <el-select
              v-if="availableModels.find(m=>m.id===editModel)?.supportsRes"
              v-model="editResolution" size="small" style="width:72px"
            >
              <el-option v-for="r in RESOLUTIONS" :key="r" :label="r" :value="r" />
            </el-select>
          </div>
        </div>
      </template>

      <!-- 消息流 -->
      <div class="edit-feed-v2" ref="editHistoryRef">
        <div class="edit-content-col">
          <template v-for="(turn, idx) in editHistory" :key="idx">

            <!-- AI 图片卡 -->
            <div v-if="turn.role === 'model'" class="edit-turn-model" :class="{ 'edit-turn-model--latest': idx === editHistory.length - 1 && !editLoading }">
              <div class="edit-img-wrap">
                <img :src="turn.url" class="edit-img-main" @click="previewEditImage(turn.url)" />
                <div class="edit-img-actions">
                  <el-button size="small" plain @click="setCurrentEditBase(idx)">
                    <el-icon><RefreshRight /></el-icon>
                    基于此版本
                  </el-button>
                  <el-button size="small" plain @click="downloadEditResult(turn)">
                    <el-icon><Download /></el-icon>
                    下载
                  </el-button>
                </div>
              </div>
            </div>

            <!-- 用户文字 -->
            <div v-else class="edit-turn-user">
              <div class="edit-user-block">
                <div v-if="turn.attachPreviews?.length" class="edit-user-attach">
                  <img v-for="(src, ai) in turn.attachPreviews" :key="ai" :src="src" class="edit-user-attach-img" />
                </div>
                <span class="edit-user-chip">{{ turn.text }}</span>
              </div>
            </div>

          </template>

          <!-- 生成中 -->
          <div v-if="editLoading" class="edit-turn-model">
            <div class="edit-img-wrap edit-img-loading">
              <div class="edit-loading-inner">
                <div class="edit-spinner-ring"></div>
                <p class="edit-loading-text">生成中，请稍候…</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 底部输入 -->
      <div class="edit-input-v2">
        <div class="edit-input-box">
          <!-- 附件缩略图 -->
          <div v-if="editFiles.length" class="edit-attach-list">
            <div v-for="(f, i) in editFiles" :key="f.uid" class="edit-attach-thumb">
              <img :src="f.preview" />
              <button class="edit-attach-remove" @click="editFiles.splice(i, 1)">
                <el-icon><Close /></el-icon>
              </button>
            </div>
          </div>
          <el-input
            v-model="editPrompt"
            type="textarea"
            :autosize="{ minRows: 1, maxRows: 5 }"
            placeholder="描述你想要的修改，Ctrl+Enter 发送"
            :disabled="editLoading"
            @keydown.ctrl.enter="submitEdit"
            class="edit-textarea"
          />
          <div class="edit-input-row">
            <input
              ref="editFileInputRef"
              type="file" multiple accept="image/*"
              style="display:none"
              @change="handleEditFileSelect"
            />
            <el-tooltip content="附加参考图（最多4张）" placement="top">
              <button
                type="button"
                class="edit-attach-btn"
                :disabled="editFiles.length >= 4 || editLoading"
                @click="editFileInputRef.click()"
              >
                <el-icon><Plus /></el-icon>
              </button>
            </el-tooltip>
            <span class="edit-input-spacer" />
            <span v-if="editCreditCost > 0" class="edit-credit-tip">
              每次编辑消耗 <strong>{{ editCreditCost }}</strong> 积分
            </span>
            <el-button
              type="primary"
              :loading="editLoading"
              :disabled="!editPrompt.trim()"
              @click="submitEdit"
              class="edit-send-btn-v2"
            >
              <el-icon v-if="!editLoading"><Promotion /></el-icon>
              发送
            </el-button>
          </div>
        </div>
      </div>
    </el-dialog>

  </div>
</template>

<script setup>
defineOptions({ name: 'ImageStudio' })
import { ref, computed, watch, nextTick } from 'vue'
import draggable from 'vuedraggable'
import { ElMessage } from 'element-plus'
import {
  MagicStick, UploadFilled, Download, Delete,
  Plus, Close, Loading, Picture, ZoomIn,
  SuccessFilled, CircleCloseFilled, Clock, EditPen,
  RefreshRight, Promotion
} from '@element-plus/icons-vue'
import {
  downloadImage, editImage, uploadRefImagesToOss,
  MAX_REFERENCE_IMAGES, RESOLUTIONS, ASPECT_RATIOS, IMAGE_MODELS,
  BASE_URL, getAuthHeaders
} from '@/api/imageStudio'
import { useGenerateQueueStore, MAX_QUEUE_SIZE, TASK_BATCH_SIZE, CANCEL_BATCH_SIZE } from '@/store/generateQueue'
import { compressImage } from '@/utils/imageCompress'
import { useImageTransferStore } from '@/store/imageTransfer'
import { useAuthStore } from '@/store/auth'
import { getPriceConfig } from '@/api/credits'
import { onMounted, onActivated, onUnmounted, onDeactivated } from 'vue'
import { useRoute } from 'vue-router'

// ── 状态 ──────────────────────────────────────────────────────────────────────
const queueStore        = useGenerateQueueStore()
const authStore         = useAuthStore()
const isAdmin           = computed(() => authStore.roles?.includes('admin') || authStore.roles?.includes('editor-preview'))
const isPreviewer = computed(() => authStore.roles?.includes('editor-preview'))
//新模型体验角色和超级管理员 可以选择体验模型
const availableModels   = computed(() => IMAGE_MODELS.filter(m => !m.lab || isAdmin.value || isPreviewer.value))
const selectedModel     = ref('poloai:gemini-3.1-flash-image-preview')
const useOriginalImage  = ref(false)
const currentModel   = computed(() => IMAGE_MODELS.find(m => m.id === selectedModel.value))

// ── 积分定价 ──────────────────────────────────────────────────────────────────
const priceConfig = ref([])

function normalizeModel(modelId) {
  if (!modelId) return 'gemini-flash'
  // 有 proxy 前缀时单独映射
  if (modelId.includes(':')) {
    const [proxy, id] = modelId.split(':')
    if (proxy === 'poloai' && id.includes('flash-image-preview')) return 'gemini-flash-poloai'
    if (proxy === 'poloai-h' && id.includes('flash-image-preview')) return 'gemini-flash-poloai-h'
    if (proxy === 'comfly' && id.includes('flash-image-preview')) return 'gemini-flash-comfly'
  }
  if (modelId === 'two-stage') return 'two-stage'
  if (modelId.startsWith('seedream')) return 'seedream'
  if (modelId.startsWith('gpt-image')) return 'gpt-image'
  if (modelId.includes('pro-image')) return 'gemini-pro'
  if (modelId.includes('2.5-flash-image')) return 'gemini-nano'
  return 'gemini-flash'
}

const creditCostPerImage = computed(() => {
  const modelKey = normalizeModel(selectedModel.value)
  const resKey   = currentModel.value?.supportsRes ? resolution.value : '1K'
  const config   = priceConfig.value.find(c => c.model === modelKey && c.resolution === resKey)
  return config?.credits ?? 0
})

const totalCreditCost = computed(() => creditCostPerImage.value * generateCount.value)
const uploadedFiles  = ref([])
const results        = ref([])
const lastDescription = ref('')

const isUploading = ref(false)   // 参考图上传中（上传完成后再入队）

// 参考图 OSS 路径缓存：文件列表未变时复用，避免重复上传
const _refOssCache = { key: '', paths: [] }
function _getFilesKey(files) {
  return files.map(f => `${f.name}-${f.size}-${f.lastModified}`).join('|')
}
// 文件列表有任何增删，立即失效缓存
watch(() => uploadedFiles.value.length, () => { _refOssCache.key = '' })

// 派生自队列 store
const isProcessing = computed(() => queueStore.activeSlots > 0)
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
  getPriceConfig().then(res => { priceConfig.value = res.data || [] })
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

const handleDrop = async (e) => {
  const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'))
  for (const file of files) {
    if (uploadedFiles.value.length >= MAX_REFERENCE_IMAGES) {
      ElMessage.warning(`最多上传 ${MAX_REFERENCE_IMAGES} 张参考图`)
      break
    }
    const raw = useOriginalImage.value ? file : await compressImage(file)
    uploadedFiles.value.push({
      uid:     Date.now() + Math.random(),
      name:    file.name,
      raw,
      preview: URL.createObjectURL(raw),
    })
  }
}

const removeFile = (idx) => {
  URL.revokeObjectURL(uploadedFiles.value[idx].preview)
  uploadedFiles.value.splice(idx, 1)
}

const appendTag = (tag) => {
  prompt.value = prompt.value ? `${prompt.value}，${tag}` : tag
}

// ── 生成 ─────────────────────────────────────────────────────────────────────
const handleGenerate = async () => {
  if (!uploadedFiles.value.length && !prompt.value.trim()) return

  // 参考图只上传一次，文件列表未变时复用缓存（避免重复上传）
  let ossRefPaths = []
  if (uploadedFiles.value.length) {
    const rawFiles = uploadedFiles.value.map(f => f.raw)
    const key = _getFilesKey(rawFiles)
    if (key === _refOssCache.key && _refOssCache.paths.length) {
      ossRefPaths = _refOssCache.paths
    } else {
      isUploading.value = true
      try {
        ossRefPaths = await uploadRefImagesToOss(rawFiles)
        _refOssCache.key   = key
        _refOssCache.paths = ossRefPaths
      } catch (err) {
        ElMessage.error(err.message || '参考图上传失败')
        return
      } finally {
        isUploading.value = false
      }
    }
  }

  let enqueuedCount = 0

  for (let i = 0; i < generateCount.value; i += TASK_BATCH_SIZE) {
    const batchCount = Math.min(TASK_BATCH_SIZE, generateCount.value - i)
    const ok = queueStore.enqueue({
      prompt:      prompt.value,
      model:       selectedModel.value,
      ossRefPaths,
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

// ── 多轮编辑 ─────────────────────────────────────────────────────────────────
const editDialogVisible = ref(false)
const editHistory       = ref([])   // [{role:'user'|'model', text?, url?, ossPath?, mimeType?}]
const editPrompt        = ref('')
const editLoading       = ref(false)
const editModel         = ref('')
const editResolution    = ref('1K')
const editAspectRatio   = ref('1:1')
const editHistoryRef    = ref(null)
const editFiles         = ref([])   // 本轮新参考图
const editFileInputRef  = ref(null)

const currentEditImageUrl = computed(() => {
  const modelTurns = editHistory.value.filter(t => t.role === 'model')
  return modelTurns.length ? modelTurns[modelTurns.length - 1].url : ''
})

const editCreditCost = computed(() => {
  const modelKey = normalizeModel(editModel.value)
  const supportsRes = IMAGE_MODELS.find(m => m.id === editModel.value)?.supportsRes ?? true
  const resKey = supportsRes ? editResolution.value : '1K'
  const config = priceConfig.value.find(c => c.model === modelKey && c.resolution === resKey)
  return config?.credits ?? 0
})

function openEditDialog(img) {
  editHistory.value   = [{ role: 'model', url: img.url, ossPath: img.ossPath, mimeType: img.mimeType || 'image/png', thoughtSignature: img.thoughtSignature || null }]
  editPrompt.value    = ''
  editFiles.value     = []
  editModel.value     = selectedModel.value
  editResolution.value = resolution.value
  editAspectRatio.value = aspectRatio.value
  editDialogVisible.value = true
}

function setCurrentEditBase(idx) {
  // 截断到选中的 model 轮，从该版本继续编辑
  editHistory.value = editHistory.value.slice(0, idx + 1)
}

async function submitEdit() {
  if (!editPrompt.value.trim() || editLoading.value) return

  const prompt = editPrompt.value.trim()
  const filesToSend = editFiles.value.map(f => f.raw)
  const filePreviews = editFiles.value.map(f => f.preview)

  // 构建发送给后端的 history（不含本轮）
  const historyToSend = editHistory.value.map(t =>
    t.role === 'model'
      ? { role: 'model', ossPath: t.ossPath, mimeType: t.mimeType, thoughtSignature: t.thoughtSignature }
      : { role: 'user',  text: t.text }
  )

  // 本地先追加用户 turn（乐观更新，含附图预览）
  editHistory.value.push({ role: 'user', text: prompt, attachPreviews: filePreviews.length ? [...filePreviews] : null })
  editPrompt.value = ''
  editFiles.value  = []
  editLoading.value = true

  try {
    const supportsRes = IMAGE_MODELS.find(m => m.id === editModel.value)?.supportsRes ?? true
    const result = await editImage({
      history:     historyToSend,
      prompt,
      model:       editModel.value,
      aspectRatio: editAspectRatio.value,
      resolution:  supportsRes ? editResolution.value : '1K',
      files:       filesToSend.length ? filesToSend : undefined,
    })

    const img = result.images?.[0]
    if (img) {
      editHistory.value.push({ role: 'model', url: img.url, ossPath: img.ossPath, mimeType: img.mimeType, thoughtSignature: img.thoughtSignature || null })
    }

    await nextTick()
    if (editHistoryRef.value) editHistoryRef.value.scrollTop = editHistoryRef.value.scrollHeight
  } catch (e) {
    editHistory.value.pop()   // 回滚乐观更新的用户 turn
    editPrompt.value = prompt
    editFiles.value  = filesToSend.map((raw, i) => ({ raw, preview: filePreviews[i], uid: Date.now() + i }))
    ElMessage.error(e.message || '编辑失败')
  } finally {
    editLoading.value = false
  }
}

function previewEditImage(url) {
  previewUrlList.value = [url]
  previewIndex.value   = 0
  previewVisible.value = true
}

function downloadEditResult(turn) {
  const ext = turn.mimeType?.split('/')[1] || 'png'
  const a = document.createElement('a')
  a.href = turn.url
  a.download = `edit-${Date.now()}.${ext}`
  a.click()
}

function handleEditFileSelect(e) {
  const files = Array.from(e.target.files || [])
  for (const file of files) {
    if (editFiles.value.length >= 4) break
    editFiles.value.push({
      uid:     Date.now() + Math.random(),
      raw:     file,
      preview: URL.createObjectURL(file),
    })
  }
  e.target.value = ''  // 允许重复选同一文件
}
</script>

<style scoped>
/* ── 整体布局 ──────────────────────────────────────────────────────────────── */
.studio-page {
  height: 100%;
  padding: 20px;
  box-sizing: border-box;
  overflow: hidden;
}

.studio-body {
  height: 100%;
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 16px;
}

/* ── 左侧面板 ─────────────────────────────────────────────────────────────── */
.upload-panel {
  background: var(--card-bg);
  border-radius: var(--radius-lg);
  box-shadow: var(--card-shadow);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--card-border);
}

.panel-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  scrollbar-width: thin;
  scrollbar-color: #e2e8f0 transparent;
}
.panel-scroll::-webkit-scrollbar { width: 4px; }
.panel-scroll::-webkit-scrollbar-track { background: transparent; }
.panel-scroll::-webkit-scrollbar-thumb {
  background: #e2e8f0;
  border-radius: 4px;
}
.panel-scroll::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }

.panel-footer {
  padding: 14px 16px;
  border-top: 1px solid var(--card-border);
  background: var(--card-bg);
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.optional-badge {
  font-size: 10px;
  font-weight: 500;
  color: var(--text-placeholder);
  background: var(--card-border);
  border-radius: var(--radius-sm);
  padding: 1px 5px;
  margin-left: 4px;
  vertical-align: middle;
}

/* 表单区块 */
.form-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

/* 拖拽上传 */
.upload-dragger { width: 100%; }
:deep(.el-upload-dragger) {
  border: 2px dashed #cbd5e1;
  border-radius: var(--radius-md);
  background: var(--page-bg);
  transition: all var(--transition-base);
}
:deep(.el-upload-dragger:hover) { border-color: var(--brand-accent); background: #f0f9ff; }
.upload-placeholder { padding: 20px 12px; text-align: center; }
.upload-icon-wrap {
  width: 48px; height: 48px;
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, #e0f2fe, #ddd6fe);
  display: flex; align-items: center; justify-content: center; margin: 0 auto 10px;
}
.upload-icon { font-size: 24px; color: var(--brand-accent); }
.upload-text { font-size: 13px; color: var(--text-secondary); margin: 0 0 4px; }
.upload-text em { color: var(--brand-accent); font-style: normal; }
.upload-hint { font-size: 11px; color: var(--text-placeholder); margin: 0; }

/* 缩略图网格 */
.uploaded-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.drag-wrapper {
  display: contents; /* 让子元素直接参与父 grid 布局 */
}
.upload-thumb {
  position: relative; aspect-ratio: 1;
  border-radius: var(--radius-sm);
  overflow: hidden; background: var(--card-border);
  cursor: grab;
}
.upload-thumb:active { cursor: grabbing; }
.drag-ghost {
  opacity: 0.35;
}
.drag-chosen {
  opacity: 0.8;
  box-shadow: 0 0 0 2px var(--color-primary);
}
.thumb-index {
  position: absolute; top: 3px; left: 3px;
  background: rgba(0,0,0,.55); color: #fff;
  font-size: 9px; font-weight: 700;
  padding: 1px 4px; border-radius: 3px;
}
.thumb-remove {
  position: absolute; top: 3px; right: 3px;
  background: rgba(0,0,0,.5); color: #fff;
  border-radius: 50%; padding: 3px; cursor: pointer;
  font-size: 9px; transition: background var(--transition-base);
}
.thumb-remove:hover { background: var(--color-danger); }

.upload-add-btn { aspect-ratio: 1; }
:deep(.upload-add-btn .el-upload) { width: 100%; height: 100%; }
.add-btn-inner {
  width: 100%; height: 100%;
  border: 2px dashed #cbd5e1;
  border-radius: var(--radius-sm);
  display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 3px;
  color: var(--text-placeholder); cursor: pointer;
  font-size: 10px; transition: all var(--transition-base);
}
.add-btn-inner:hover { border-color: var(--brand-accent); color: var(--brand-accent); }
.add-btn-inner .el-icon { font-size: 16px; }

/* 模型选择 */
.model-select-option {
  display: flex; align-items: center;
  justify-content: space-between; width: 100%;
}
.model-select-left { display: flex; align-items: center; gap: 8px; }
.model-select-right { display: flex; align-items: center; gap: 6px; }
.model-name { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.model-speed { font-size: 11px; color: var(--brand-accent); }
.model-tag {
  font-size: 10px; font-weight: 700; padding: 1px 6px;
  border-radius: var(--radius-sm); letter-spacing: .3px;
}
.tag-推荐 { background: #dbeafe; color: #1d4ed8; }
.tag-直连 { background: #dcfce7; color: #166534; }
.tag-最强 { background: #fce7f3; color: #9d174d; }
.tag-极速 { background: #d1fae5; color: #065f46; }
.tag-构图 { background: #fef3c7; color: #92400e; }
.tag-专业 { background: #ede9fe; color: #5b21b6; }
.tag-实验室 { background: linear-gradient(135deg, #fde68a, #fca5a5); color: #92400e; }
.model-stars { font-size: 11px; color: #f59e0b; letter-spacing: 1px; }
.model-selected-tip {
  font-size: 11px; color: var(--text-muted);
  background: var(--page-bg); border-radius: var(--radius-sm);
  padding: 5px 8px;
}

/* 提示词 */
.prompt-label-row {
  display: flex; align-items: center;
  justify-content: space-between;
}
.prompt-actions { display: flex; align-items: center; gap: 5px; }
.prompt-tags { display: flex; flex-wrap: wrap; gap: 5px; }
.prompt-tag { cursor: pointer; transition: all var(--transition-base); }
.optimize-hint { font-size: 12px; color: var(--text-muted); margin-bottom: 10px; }
.prompt-tag:hover { background: var(--brand-accent); color: #fff; border-color: var(--brand-accent); }

/* 历史记录 */
.history-list { display: flex; flex-direction: column; gap: 12px; max-height: 400px; overflow-y: auto; }
.history-item {
  border: 1px solid var(--card-border); border-radius: var(--radius-md);
  padding: 12px; display: flex; flex-direction: column; gap: 8px;
}
.history-meta { display: flex; align-items: center; gap: 8px; }
.history-index { font-size: 12px; color: var(--text-placeholder); }
.history-label {
  font-size: 11px; padding: 1px 6px; border-radius: var(--radius-sm);
  background: #dbeafe; color: #1d4ed8;
}
.history-content {
  font-size: 13px; color: var(--text-secondary); line-height: 1.6;
  display: -webkit-box; -webkit-line-clamp: 3;
  -webkit-box-orient: vertical; overflow: hidden;
}
.history-actions { display: flex; justify-content: flex-end; }

/* 参数配置 */
.config-row { display: flex; gap: 8px; }
.config-item { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.config-item label { font-size: 11px; color: var(--text-muted); }
.config-item .el-select { width: 100%; }

/* 生成按钮（底部固定） */
.generate-btn {
  width: 100%; height: 42px; font-size: 14px; font-weight: 600;
  border-radius: var(--radius-md);
  background: var(--brand-gradient);
  border: none; letter-spacing: .3px;
}
.generate-btn:hover { opacity: .9; }

.footer-meta {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.credit-cost {
  font-size: 12px;
  color: var(--text-secondary);
}
.credit-cost strong {
  color: #f59e0b;
  font-size: 14px;
}
.api-note {
  text-align: center;
  font-size: 11px; color: var(--text-placeholder);
}

/* ── 右侧结果面板 ─────────────────────────────────────────────────────────── */
.result-panel {
  background: var(--card-bg);
  border-radius: var(--radius-lg);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: var(--card-shadow);
  border: 1px solid var(--card-border);
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #e2e8f0 transparent;
}
.result-panel::-webkit-scrollbar { width: 4px; }
.result-panel::-webkit-scrollbar-track { background: transparent; }
.result-panel::-webkit-scrollbar-thumb {
  background: #e2e8f0;
  border-radius: 4px;
}
.result-panel::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }

/* 结果面板头部 */
.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}
.result-head-left { display: flex; align-items: center; gap: 8px; }
.result-head-right { display: flex; align-items: center; gap: 8px; }

/* 队列徽标按钮 */
.queue-badge-btn {
  display: flex; align-items: center; gap: 5px;
}

/* 空状态 */
.result-empty {
  flex: 1;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 12px; padding: 60px 0;
}
.empty-illustration { position: relative; width: 80px; height: 80px; margin-bottom: 8px; }
.empty-circle {
  position: absolute; border-radius: 50%; opacity: .15;
}
.c1 { width: 80px; height: 80px; background: var(--brand-accent); top: 0; left: 0; }
.c2 { width: 56px; height: 56px; background: var(--color-purple); top: 12px; left: 12px; }
.c3 { width: 32px; height: 32px; background: #ec4899; top: 24px; left: 24px; }
.empty-icon { font-size: 32px; color: var(--text-placeholder); position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); z-index: 1; }
.result-empty p { margin: 0; color: var(--text-muted); font-size: 14px; }
.empty-sub { font-size: 12px; color: var(--text-placeholder) !important; }

/* 结果网格 */
.result-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
  align-content: start;
}

/* 结果卡 */
.result-card {
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--page-bg);
  border: 1px solid var(--card-border);
  transition: transform var(--transition-base), box-shadow var(--transition-base);
}
.result-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--card-shadow-hover);
}

/* 完成卡片：仅图片 + 遮罩 */
.result-card--done .result-img-wrap {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  cursor: pointer;
}
.result-card--done .result-img-wrap img {
  width: 100%; height: 100%;
  object-fit: cover;
  transition: transform var(--transition-slow);
  display: block;
}
.result-card--done .result-img-wrap:hover img { transform: scale(1.05); }

.result-badge {
  position: absolute; bottom: 6px; left: 6px;
  background: rgba(0,0,0,.55); color: #fff;
  font-size: 10px; font-weight: 700;
  padding: 2px 7px; border-radius: 4px; letter-spacing: .3px;
}

/* 悬停遮罩 */
.result-overlay {
  position: absolute; inset: 0;
  background: rgba(0,0,0,.5);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  opacity: 0;
  transition: opacity var(--transition-base);
}
.result-img-wrap:hover .result-overlay { opacity: 1; }

.overlay-actions {
  display: flex;
  gap: 10px;
}
.ov-btn {
  width: 38px; height: 38px;
  border-radius: 50%;
  border: 1.5px solid rgba(255,255,255,0.6);
  background: rgba(255,255,255,0.15);
  color: #fff;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  font-size: 16px;
  transition: all var(--transition-base);
  backdrop-filter: blur(4px);
}
.ov-btn:hover {
  background: rgba(255,255,255,0.3);
  border-color: #fff;
  transform: scale(1.1);
}
.ov-btn--danger:hover {
  background: rgba(239, 68, 68, 0.5);
  border-color: #fca5a5;
}
.ov-btn--edit:hover {
  background: rgba(99, 102, 241, 0.5);
  border-color: #a5b4fc;
}

/* ── 多轮编辑弹窗（Gemini 风格） ─────────────────────────────────────────── */
:deep(.edit-dialog-v2) {
  max-width: 1000px;
  border-radius: 16px !important;
  overflow: hidden;
}
:deep(.edit-dialog-v2 .el-dialog__header) {
  padding: 16px 20px 14px;
  border-bottom: 1px solid var(--card-border);
  margin: 0;
}
:deep(.edit-dialog-v2 .el-dialog__body) {
  padding: 0;
  display: flex;
  flex-direction: column;
  height: 78vh;
  overflow: hidden;
}

/* 自定义 header */
.edit-dlg-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}
.edit-dlg-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}
.edit-dlg-settings {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 消息流 */
.edit-feed-v2 {
  flex: 1;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #e2e8f0 transparent;
  padding: 28px 20px 16px;
}
.edit-feed-v2::-webkit-scrollbar { width: 4px; }
.edit-feed-v2::-webkit-scrollbar-track { background: transparent; }
.edit-feed-v2::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 4px; }

/* 内容列：居中单栏 */
.edit-content-col {
  max-width: 680px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* AI 图片轮 */
.edit-turn-model {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.edit-turn-model--latest .edit-img-wrap {
  box-shadow: 0 0 0 2px var(--color-primary), 0 8px 32px rgba(99,102,241,0.15);
}

.edit-img-wrap {
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid var(--card-border);
  background: #0e0e0e;
  transition: box-shadow 0.2s;
}
.edit-img-main {
  width: 100%;
  display: block;
  max-height: 520px;
  object-fit: contain;
  cursor: zoom-in;
  transition: opacity 0.15s;
}
.edit-img-main:hover { opacity: 0.92; }
.edit-img-actions {
  display: flex;
  gap: 8px;
  padding: 10px 14px;
  background: var(--card-bg);
  border-top: 1px solid var(--card-border);
}

/* 加载状态 */
.edit-img-loading {
  background: var(--page-bg);
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.edit-loading-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 40px;
}
.edit-spinner-ring {
  width: 40px; height: 40px;
  border-radius: 50%;
  border: 3px solid #e0f2fe;
  border-top-color: var(--brand-accent);
  animation: spin 1s linear infinite;
}
.edit-loading-text {
  font-size: 13px;
  color: var(--text-placeholder);
  margin: 0;
}

/* 用户文字轮 */
.edit-turn-user {
  display: flex;
  justify-content: flex-end;
}
.edit-user-chip {
  display: inline-block;
  background: var(--page-bg);
  border: 1px solid var(--card-border);
  border-radius: 20px;
  padding: 8px 16px;
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
  word-break: break-word;
}

/* 底部输入 */
.edit-input-v2 {
  flex-shrink: 0;
  padding: 14px 20px 18px;
  background: var(--card-bg);
  border-top: 1px solid var(--card-border);
}
.edit-input-box {
  max-width: 680px;
  margin: 0 auto;
  background: var(--page-bg);
  border: 1px solid var(--card-border);
  border-radius: 14px;
  padding: 12px 14px 10px;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.edit-input-box:focus-within {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px rgba(99,102,241,0.10);
}
:deep(.edit-textarea .el-textarea__inner) {
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
  font-size: 14px;
  resize: none;
  min-height: 28px !important;
}
.edit-input-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 8px;
}
.edit-credit-tip {
  font-size: 11px;
  color: var(--text-placeholder);
  flex: 1;
}
.edit-credit-tip strong { color: #f59e0b; }
.edit-input-spacer { flex: 1; }
.edit-send-btn-v2 {
  border-radius: 10px;
  padding: 6px 16px;
  font-size: 13px;
}

/* 附件区 */
.edit-attach-list {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.edit-attach-thumb {
  position: relative;
  width: 56px; height: 56px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--card-border);
}
.edit-attach-thumb img {
  width: 100%; height: 100%;
  object-fit: cover;
  display: block;
}
.edit-attach-remove {
  position: absolute; top: 2px; right: 2px;
  background: rgba(0,0,0,.5); color: #fff;
  border: none; border-radius: 50%;
  width: 16px; height: 16px;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; font-size: 9px; padding: 0;
}
.edit-attach-remove:hover { background: var(--color-danger); }
.edit-attach-btn {
  width: 32px; height: 32px;
  border: 1.5px dashed var(--card-border);
  border-radius: 8px;
  background: transparent;
  color: var(--text-placeholder);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; font-size: 16px;
  transition: all 0.15s;
}
.edit-attach-btn:hover:not(:disabled) {
  border-color: var(--color-primary);
  color: var(--color-primary);
}
.edit-attach-btn:disabled { opacity: 0.4; cursor: not-allowed; }

/* 用户 turn 带附件 */
.edit-user-block {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  max-width: 85%;
}
.edit-user-attach {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.edit-user-attach-img {
  width: 52px; height: 52px;
  border-radius: 8px;
  object-fit: cover;
  border: 1px solid rgba(255,255,255,0.2);
}

.overlay-desc {
  font-size: 11px;
  color: rgba(255,255,255,0.75);
  text-align: center;
  padding: 0 12px;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  max-width: 90%;
}

/* 骨架屏 */
.result-card--loading {
  display: flex; align-items: center; justify-content: center;
  aspect-ratio: 1;
  background: linear-gradient(135deg, #f0f9ff 0%, #f5f3ff 100%);
}
.skeleton-img { text-align: center; }
.skeleton-spinner {
  position: relative; width: 48px; height: 48px; margin: 0 auto 10px;
}
.spinner-ring {
  width: 48px; height: 48px; border-radius: 50%;
  border: 3px solid #e0f2fe;
  border-top-color: var(--brand-accent);
  animation: spin 1s linear infinite;
  position: absolute; top: 0; left: 0;
}
.spinner-icon { font-size: 20px; color: var(--brand-accent); position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); }
.skeleton-text { font-size: 11px; color: var(--text-placeholder); margin: 0; }
@keyframes spin { to { transform: rotate(360deg); } }

/* Pending 卡片 */
.result-card--pending {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  aspect-ratio: 1; gap: 10px;
  background: var(--page-bg);
  border: 1px dashed #cbd5e1;
  position: relative; overflow: hidden;
}
.pending-body {
  display: flex; flex-direction: column;
  align-items: center; gap: 8px;
}
.pending-clock { font-size: 24px; color: #cbd5e1; }
.pending-cancel { opacity: 0; transition: opacity var(--transition-base); }
.result-card--pending:hover .pending-cancel { opacity: 1; }
.result-card--pending:hover .pending-clock  { color: var(--text-placeholder); }

/* Popover 内容 */
.queue-popover-inner { display: flex; flex-direction: column; gap: 2px; }
.queue-popover-item {
  display: flex; align-items: center; gap: 8px;
  padding: 7px 4px; border-bottom: 1px solid var(--card-border);
}
.queue-popover-item:last-of-type { border-bottom: none; }
.qpi-running { color: var(--color-warning); font-size: 14px; flex-shrink: 0; }
.qpi-pending { color: #cbd5e1; font-size: 14px; flex-shrink: 0; }
.qpi-prompt {
  flex: 1; font-size: 12px; color: var(--text-secondary);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.queue-popover-footer {
  padding-top: 8px; display: flex; justify-content: flex-end;
  border-top: 1px solid var(--card-border); margin-top: 4px;
}

/* 生成描述 */
.generation-desc {
  display: flex; align-items: flex-start; gap: 8px;
  padding: 10px 14px; background: #f0f9ff;
  border-radius: var(--radius-md); border-left: 3px solid var(--brand-accent);
  font-size: 12px; color: var(--text-secondary); line-height: 1.6;
  flex-shrink: 0;
}
.generation-desc .el-icon { color: var(--brand-accent); flex-shrink: 0; margin-top: 2px; }

/* 过渡动画 */
.result-fade-enter-active { animation: fadeInUp .4s ease; }
@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(16px); }
  to   { opacity: 1; transform: translateY(0); }
}

.spin { animation: spin 1s linear infinite; }
</style>
