<template>
  <div class="pg-page">

    <!-- 顶部标题栏 -->
    <div class="studio-header">
      <div class="header-title">
        <div class="title-icon"><el-icon><Opportunity /></el-icon></div>
        <div>
          <h2>提示词生成</h2>
          <p>上传图片，AI 自动理解内容并生成可用于图片生成的提示词</p>
        </div>
      </div>
      <el-button size="small" plain @click="$router.push('/prompt/preset')">
        <el-icon><Setting /></el-icon> 管理预设
      </el-button>
    </div>

    <!-- 主工作区 -->
    <div class="studio-body">

      <!-- 左侧：上传 + 配置 -->
      <div class="upload-panel">

        <div class="panel-head">
          <span class="panel-title">上传图片</span>
          <!-- <el-tooltip content="关闭时自动压缩大图（>1MB 缩至 1536px），开启后保留原始文件" placement="top">
            <el-checkbox v-model="useOriginalImage" size="small" style="--el-checkbox-font-size:12px">原图上传</el-checkbox>
          </el-tooltip> -->
        </div>

        <!-- 拖拽上传 -->
        <el-upload
          v-show="!uploadedFile"
          class="upload-dragger" drag
          :auto-upload="false" accept="image/*"
          :on-change="handleFileChange" :show-file-list="false"
        >
          <div class="upload-placeholder">
            <div class="upload-icon-wrap">
              <el-icon class="upload-icon"><UploadFilled /></el-icon>
            </div>
            <p class="upload-text">拖拽图片到此处，或 <em>点击上传</em></p>
            <p class="upload-hint">支持 JPG、PNG、WEBP，单张</p>
          </div>
        </el-upload>

        <!-- 已上传预览 -->
        <div v-if="uploadedFile" class="preview-wrap">
          <img :src="uploadedFile.preview" class="preview-img" />
          <el-icon class="preview-remove" @click="removeFile"><Close /></el-icon>
        </div>

        <!-- 预设选择（搜索下拉） -->
        <div class="preset-area">
          <div class="panel-title" style="margin-bottom:8px">
            分析预设
            <span class="optional">（选填，默认通用分析）</span>
          </div>
          <el-select
            v-model="selectedPresetId"
            placeholder="搜索或选择预设..."
            filterable
            remote
            clearable
            :remote-method="handleSearch"
            :loading="presetLoading"
            style="width:100%"
          >
            <el-option
              v-for="p in presetOptions"
              :key="p.id"
              :label="p.name"
              :value="p.id"
            >
              <div class="preset-option">
                <div class="preset-option-top">
                  <span class="preset-name">{{ p.name }}</span>
                  <el-tag v-if="p.isSystem" size="small" type="info">内置</el-tag>
                </div>
                <div class="preset-desc-text" v-if="p.description">{{ p.description }}</div>
              </div>
            </el-option>
            <!-- 空态提示 -->
            <template #empty>
              <div class="select-empty">
                <p>未找到相关预设</p>
                <el-button size="small" text type="primary"
                  @click="$router.push('/prompt/preset')">去新增预设</el-button>
              </div>
            </template>
          </el-select>

          <!-- 已选预设的说明 -->
          <div v-if="selectedPreset" class="preset-selected-tip">
            <el-icon><InfoFilled /></el-icon>
            <span>{{ selectedPreset.description }}</span>
          </div>
        </div>

        <!-- 分析按钮 -->
        <el-button
          type="primary" class="generate-btn"
          :loading="isProcessing" :disabled="!uploadedFile || isProcessing"
          @click="handleAnalyze"
        >
          <el-icon v-if="!isProcessing"><Opportunity /></el-icon>
          {{ isProcessing ? 'AI 分析中...' : '开始分析' }}
        </el-button>

        <div class="api-note">
          <el-icon><Picture /></el-icon>
          <span>使用 <strong>gemini-2.5-flash</strong> 理解图片内容，生成可直接用于生图的提示词</span>
        </div>
      </div>

      <!-- 右侧：结果区 -->
      <div class="result-panel">
        <div class="panel-head">
          <span class="panel-title">分析结果</span>
        </div>

        <!-- 空状态 -->
        <div v-if="!result && !isProcessing" class="result-empty">
          <div class="empty-illustration">
            <div class="empty-circle c1"></div>
            <div class="empty-circle c2"></div>
            <div class="empty-circle c3"></div>
            <el-icon class="empty-icon"><Opportunity /></el-icon>
          </div>
          <p>上传图片后点击「开始分析」</p>
          <p class="empty-sub">AI 将理解图片内容，生成高质量提示词</p>
        </div>

        <!-- 处理中 -->
        <div v-if="isProcessing" class="processing-wrap">
          <div class="processing-card">
            <div class="skeleton-spinner">
              <div class="spinner-ring"></div>
              <el-icon class="spinner-icon"><Opportunity /></el-icon>
            </div>
            <p class="processing-text">AI 正在理解图片内容...</p>
            <p class="processing-sub">分析构图、色彩、风格、主体...</p>
          </div>
        </div>

        <!-- 结果 -->
        <div v-if="result && !isProcessing" class="result-body">

          <!-- 提示词 -->
          <div class="result-section">
            <div class="section-head">
              <span class="section-title">📝 生成提示词</span>
              <div class="section-actions">
                <el-button size="small" plain @click="copyPrompt">
                  <el-icon><CopyDocument /></el-icon> 复制
                </el-button>
                <el-button size="small" type="primary" @click="goToStudio">
                  <el-icon><MagicStick /></el-icon> 去生图
                </el-button>
              </div>
            </div>
            <div class="prompt-box">
              <el-input
                v-model="result.prompt"
                type="textarea" :rows="6" resize="none"
              />
            </div>
          </div>

          <!-- 关键标签 -->
          <div class="result-section" v-if="result.tags?.length">
            <div class="section-title">🏷️ 关键标签</div>
            <div class="tags-wrap">
              <el-tag
                v-for="tag in result.tags" :key="tag"
                class="result-tag" size="small"
                @click="appendTag(tag)"
              >{{ tag }}</el-tag>
            </div>
            <p class="tags-hint">点击标签可追加到提示词末尾</p>
          </div>

          <!-- 中文描述 -->
          <div class="result-section" v-if="result.description">
            <div class="section-title">📋 图片描述</div>
            <div class="desc-box">{{ result.description }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, onActivated, onDeactivated } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  UploadFilled, Close, Picture, MagicStick,
  Opportunity, CopyDocument, Setting, InfoFilled
} from '@element-plus/icons-vue'
import { generatePromptFromImage } from '@/api/promptGen'
import { compressImage } from '@/utils/imageCompress'
import { useImageTransferStore } from '@/store/imageTransfer'
import { listPresets } from '@/api/promptPreset'

defineOptions({ name: 'PromptGen' })

const router        = useRouter()
const transferStore = useImageTransferStore()

// ── 状态 ──────────────────────────────────────────────────────────────────────
const uploadedFile     = ref(null)
const result           = ref(null)
const isProcessing     = ref(false)
const useOriginalImage = ref(false)
const selectedPresetId = ref(null)
const presetOptions   = ref([])
const presetLoading   = ref(false)

const selectedPreset = computed(() =>
  presetOptions.value.find(p => p.id === selectedPresetId.value) || null
)

// ── 预设加载 ─────────────────────────────────────────────────────────────────
const loadPresets = async (keyword = '') => {
  presetLoading.value = true
  try {
    const res = await listPresets(keyword)
    presetOptions.value = res.data || []
  } catch (err) {
    ElMessage.error('加载预设失败')
  } finally {
    presetLoading.value = false
  }
}

const handleSearch = (keyword) => {
  loadPresets(keyword)
}

// ── 文件处理 ─────────────────────────────────────────────────────────────────
const handleFileChange = async (file) => {
  const raw = useOriginalImage.value ? file.raw : await compressImage(file.raw)
  uploadedFile.value = {
    raw,
    name:    file.name,
    preview: URL.createObjectURL(raw),
  }
  result.value = null
}

const removeFile = () => {
  if (uploadedFile.value?.preview) {
    URL.revokeObjectURL(uploadedFile.value.preview)
  }
  uploadedFile.value = null
  result.value = null
}

// ── 分析 ─────────────────────────────────────────────────────────────────────
const handleAnalyze = async () => {
  if (!uploadedFile.value) return
  isProcessing.value = true
  result.value = null
  try {
    const data = await generatePromptFromImage({
      file:     uploadedFile.value.raw,
      presetId: selectedPresetId.value || undefined,
    })
    result.value = data
  } catch (err) {
    ElMessage.error(err.message || '分析失败，请稍后重试')
  } finally {
    isProcessing.value = false
  }
}

// ── 结果操作 ─────────────────────────────────────────────────────────────────
const copyPrompt = async () => {
  if (!result.value?.prompt) return
  try {
    await navigator.clipboard.writeText(result.value.prompt)
    ElMessage.success('提示词已复制')
  } catch {
    ElMessage.error('复制失败，请手动复制')
  }
}

const appendTag = (tag) => {
  if (!result.value) return
  result.value.prompt = result.value.prompt
    ? `${result.value.prompt}, ${tag}`
    : tag
}

const goToStudio = () => {
  transferStore.set({
    prompt: result.value?.prompt || '',
    files:  uploadedFile.value ? [uploadedFile.value] : [],
  })
  router.push('/image/studio')
}

const handlePaste = async (e) => {
  const items = Array.from(e.clipboardData?.items || [])
  const imageItem = items.find(item => item.type.startsWith('image/'))
  if (!imageItem) return
  const file = imageItem.getAsFile()
  if (!file) return
  const raw = useOriginalImage.value ? file : await compressImage(file)
  if (uploadedFile.value?.preview) URL.revokeObjectURL(uploadedFile.value.preview)
  uploadedFile.value = {
    raw,
    name:    `pasted-${Date.now()}.${raw.type.split('/')[1] || 'png'}`,
    preview: URL.createObjectURL(raw),
  }
  result.value = null
}

onMounted(() => {
  loadPresets()
  document.addEventListener('paste', handlePaste)
})
onActivated(()   => document.addEventListener('paste', handlePaste))
onDeactivated(() => document.removeEventListener('paste', handlePaste))
onUnmounted(()   => document.removeEventListener('paste', handlePaste))
</script>

<style scoped>
.pg-page {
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
  background: linear-gradient(135deg, #8b5cf6 0%, #06b6d4 100%);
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

.studio-body {
  flex: 1; display: grid;
  grid-template-columns: 340px 1fr;
  gap: 20px; min-height: 0;
}

/* 左侧面板 */
.upload-panel {
  background: #fff; border-radius: 16px;
  padding: 20px; display: flex; flex-direction: column; gap: 16px;
  box-shadow: 0 2px 12px rgba(0,0,0,.06); overflow-y: auto;
}

.panel-head { display: flex; align-items: center; justify-content: space-between; }
.panel-title { font-size: 14px; font-weight: 600; color: #1e293b; }
.optional { font-size: 11px; color: #94a3b8; font-weight: 400; }

/* 上传 */
.upload-dragger { width: 100%; }
:deep(.el-upload-dragger) {
  border: 2px dashed #cbd5e1; border-radius: 12px;
  background: #f8fafc; transition: all .2s;
}
:deep(.el-upload-dragger:hover) { border-color: #8b5cf6; background: #faf5ff; }
.upload-placeholder { padding: 24px 16px; text-align: center; }
.upload-icon-wrap {
  width: 56px; height: 56px; border-radius: 14px;
  background: linear-gradient(135deg, #ede9fe, #cffafe);
  display: flex; align-items: center; justify-content: center; margin: 0 auto 12px;
}
.upload-icon { font-size: 28px; color: #8b5cf6; }
.upload-text { font-size: 14px; color: #475569; margin: 0 0 4px; }
.upload-text em { color: #8b5cf6; font-style: normal; }
.upload-hint { font-size: 12px; color: #94a3b8; margin: 0; }

/* 预览 */
.preview-wrap {
  position: relative; border-radius: 12px; overflow: hidden;
  background: #f1f5f9; aspect-ratio: 4/3;
}
.preview-img { width: 100%; height: 100%; object-fit: contain; }
.preview-remove {
  position: absolute; top: 8px; right: 8px;
  background: rgba(0,0,0,.5); color: #fff;
  border-radius: 50%; padding: 5px; cursor: pointer;
  font-size: 12px; transition: background .2s;
}
.preview-remove:hover { background: #ef4444; }

/* 预设选择 */
.preset-area { display: flex; flex-direction: column; gap: 8px; }
.preset-option { padding: 2px 0; }
.preset-option-top {
  display: flex; align-items: center;
  justify-content: space-between; margin-bottom: 2px;
}
.preset-name { font-size: 13px; font-weight: 500; color: #1e293b; }
.preset-desc-text { font-size: 11px; color: #94a3b8; }
.preset-selected-tip {
  display: flex; align-items: flex-start; gap: 6px;
  font-size: 11px; color: #8b5cf6; background: #faf5ff;
  border-radius: 8px; padding: 8px 10px;
}
.preset-selected-tip .el-icon { flex-shrink: 0; margin-top: 1px; }
.select-empty { text-align: center; padding: 12px 0; color: #94a3b8; font-size: 13px; }

/* 按钮 */
.generate-btn {
  width: 100%; height: 44px; font-size: 15px; font-weight: 600;
  border-radius: 10px; border: none; letter-spacing: .3px;
  background: linear-gradient(135deg, #8b5cf6, #06b6d4);
}
.generate-btn:hover { opacity: .9; }

.api-note {
  display: flex; align-items: center; gap: 6px;
  font-size: 11px; color: #94a3b8; background: #f8fafc;
  border-radius: 8px; padding: 8px 12px;
}
.api-note .el-icon { color: #8b5cf6; flex-shrink: 0; }
.api-note strong { color: #475569; }

/* 右侧结果面板 */
.result-panel {
  background: #fff; border-radius: 16px;
  padding: 20px; display: flex; flex-direction: column; gap: 16px;
  box-shadow: 0 2px 12px rgba(0,0,0,.06); overflow-y: auto;
}

.result-empty {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 12px; padding: 60px 0;
}
.empty-illustration { position: relative; width: 80px; height: 80px; margin-bottom: 8px; }
.empty-circle { position: absolute; border-radius: 50%; opacity: .15; }
.c1 { width: 80px; height: 80px; background: #8b5cf6; top: 0; left: 0; }
.c2 { width: 56px; height: 56px; background: #06b6d4; top: 12px; left: 12px; }
.c3 { width: 32px; height: 32px; background: #f59e0b; top: 24px; left: 24px; }
.empty-icon {
  font-size: 32px; color: #94a3b8;
  position: absolute; top: 50%; left: 50%;
  transform: translate(-50%,-50%); z-index: 1;
}
.result-empty p { margin: 0; color: #64748b; font-size: 14px; }
.empty-sub { font-size: 12px; color: #94a3b8 !important; }

/* 处理中 */
.processing-wrap {
  flex: 1; display: flex; align-items: center; justify-content: center;
}
.processing-card { text-align: center; }
.skeleton-spinner { position: relative; width: 64px; height: 64px; margin: 0 auto 16px; }
.spinner-ring {
  width: 64px; height: 64px; border-radius: 50%;
  border: 3px solid #ede9fe; border-top-color: #8b5cf6;
  animation: spin 1s linear infinite; position: absolute; top: 0; left: 0;
}
.spinner-icon {
  font-size: 28px; color: #8b5cf6;
  position: absolute; top: 50%; left: 50%;
  transform: translate(-50%,-50%);
}
.processing-text { font-size: 15px; font-weight: 600; color: #1e293b; margin: 0 0 4px; }
.processing-sub { font-size: 12px; color: #94a3b8; margin: 0; }
@keyframes spin { to { transform: rotate(360deg); } }

/* 结果 */
.result-body { display: flex; flex-direction: column; gap: 20px; }
.result-section { display: flex; flex-direction: column; gap: 10px; }
.section-head {
  display: flex; align-items: center; justify-content: space-between;
}
.section-title { font-size: 14px; font-weight: 600; color: #1e293b; }
.section-actions { display: flex; gap: 8px; }
.prompt-box :deep(.el-textarea__inner) {
  font-family: monospace; font-size: 13px;
  background: #f8fafc; border-color: #e2e8f0;
  line-height: 1.7; color: #334155;
}
.tags-wrap { display: flex; flex-wrap: wrap; gap: 6px; }
.result-tag {
  cursor: pointer; transition: all .2s;
  background: #f5f3ff; border-color: #ddd6fe; color: #6d28d9;
}
.result-tag:hover { background: #8b5cf6; color: #fff; border-color: #8b5cf6; }
.tags-hint { font-size: 11px; color: #94a3b8; margin: 0; }
.desc-box {
  background: #f8fafc; border-radius: 10px;
  padding: 14px 16px; font-size: 13px; color: #475569;
  line-height: 1.7; border-left: 3px solid #8b5cf6;
}
</style>
