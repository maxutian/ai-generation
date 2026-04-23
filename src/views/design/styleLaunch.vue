<template>
  <div class="style-launch-page">
    <div class="top-bar">
      <div class="top-bar-left">
        <h2 class="page-title">AI开款</h2>
        <span class="page-sub">将工作台左侧的生图配置迁到开版页，并改为左右布局</span>
      </div>
    </div>

    <div class="launch-body">
      <el-card shadow="never" class="launch-card">
        <div class="panel-scroll">
          <div class="form-section">
            <div class="panel-head">
              <span class="panel-title">打版模板 <span class="required-badge">必传</span></span>
              <div class="panel-head-right">
                <el-tag size="small" type="success">
                  1 / 1 张
                </el-tag>
              </div>
            </div>
            <div class="uploaded-list">
              <div class="uploaded-grid uploaded-grid--template">
                <div class="upload-thumb upload-thumb--template">
                  <el-image
                    :src="templatePreviewUrl"
                    :preview-src-list="[templatePreviewUrl]"
                    fit="cover"
                    preview-teleported
                    style="width:100%;height:100%;display:block"
                  />
                  <div class="thumb-index">{{ templateFile ? '自定义' : '默认' }}</div>
                  <el-icon
                    v-if="templateFile"
                    class="thumb-remove"
                    @click.stop="resetTemplateToDefault"
                  >
                    <Close />
                  </el-icon>
                </div>
                <el-upload
                  class="upload-add-btn"
                  :auto-upload="false"
                  accept="image/*"
                  :on-change="handleTemplateChange"
                  :show-file-list="false"
                >
                  <div class="add-btn-inner">
                    <el-icon><Plus /></el-icon>
                    <span>替换</span>
                  </div>
                </el-upload>
              </div>
            </div>

          </div>

          <div class="panel-head">
            <span class="panel-title">参考图片 <span class="optional-badge">选填</span></span>
            <div class="panel-head-right">
              <el-tooltip content="关闭时自动压缩大图（>3MB 缩至 1536px），开启后保留原始文件" placement="top">
                <el-checkbox v-model="useOriginalImage" size="small">原图上传</el-checkbox>
              </el-tooltip>
              <el-tag size="small" :type="userUploadedCount >= MAX_USER_REFERENCE_IMAGES ? 'danger' : 'info'">
                {{ userUploadedCount }} / {{ MAX_USER_REFERENCE_IMAGES }} 张
              </el-tag>
            </div>
          </div>

          <el-upload
            v-show="!uploadedFiles.length"
            class="upload-dragger"
            drag
            multiple
            :auto-upload="false"
            accept="image/*"
            :on-change="handleFileChange"
            :show-file-list="false"
          >
            <div class="upload-placeholder">
              <div class="upload-icon-wrap">
                <el-icon class="upload-icon"><UploadFilled /></el-icon>
              </div>
              <p class="upload-text">拖拽图片到此处，或 <em>点击上传</em></p>
              <p class="upload-hint">可选 · 支持 JPG、PNG、WEBP，最多 {{ MAX_USER_REFERENCE_IMAGES }} 张，模板图在上方单独配置</p>
            </div>
          </el-upload>

          <div
            v-if="uploadedFiles.length"
            class="uploaded-list"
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
                v-if="userUploadedCount < MAX_USER_REFERENCE_IMAGES"
                class="upload-add-btn"
                multiple
                :auto-upload="false"
                accept="image/*"
                :on-change="handleFileChange"
                :show-file-list="false"
              >
                <div class="add-btn-inner">
                  <el-icon><Plus /></el-icon>
                  <span>添加</span>
                </div>
              </el-upload>
            </div>
          </div>

          <div class="form-section">
            <div class="form-label">模型</div>
            <el-select v-model="selectedModel" style="width:100%">
              <el-option
                v-for="m in availableModels"
                :key="m.id"
                :label="m.name"
                :value="m.id"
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
            <div v-if="currentModel" class="model-selected-tip">{{ currentModel.desc }}</div>
          </div>

          <div class="form-section">
            <div class="form-label">提示词</div>
            <el-input
              v-model="prompt"
              type="textarea"
              :rows="8"
              resize="vertical"
              placeholder="补充你想强调的开版方向、材质、配色、风格或特殊要求..."
            />
            <div class="form-tip">提交时会自动拼接袜子开版指令和表单参数，模板图会作为第一张参考图，用户上传的参考图排在后面。</div>
          </div>

          <div class="form-section">
            <div class="form-label">开版参数</div>
            <div class="launch-form-grid">
              <div v-for="field in launchFieldList" :key="field.key" class="launch-form-item">
                <label>{{ field.label }}</label>
                <el-input
                  v-model="launchForm[field.key]"
                  clearable
                  :placeholder="`请输入${field.label}（选填）`"
                />
              </div>
            </div>
          </div>

          <div class="form-section">
            <div class="config-row">
              <div class="config-item">
                <label>宽高比</label>
                <el-select v-model="aspectRatio" size="small">
                  <el-option v-for="r in ASPECT_RATIOS" :key="r" :label="r" :value="r" />
                </el-select>
              </div>
              <div v-if="currentModel?.supportsRes" class="config-item">
                <label>分辨率</label>
                <el-select v-model="resolution" size="small">
                  <el-option v-for="r in RESOLUTIONS" :key="r" :label="r" :value="r" />
                </el-select>
              </div>
              <div class="config-item">
                <label>生成数量</label>
                <el-input-number
                  v-model="generateCount"
                  size="small"
                  :min="1"
                  :max="20"
                  :step="1"
                  controls-position="right"
                  style="width:100%"
                />
              </div>
            </div>
          </div>
        </div>

        <div class="panel-footer">
          <el-button
            type="primary"
            class="generate-btn"
            :disabled="!canGenerate || isGenerating"
            :loading="isGenerating"
            @click="handleGenerate"
          >
            <el-icon v-if="!isGenerating"><MagicStick /></el-icon>
            {{ isGenerating ? `生成中 ${successCount} / ${generateTarget}` : `生成 ${generateCount} 张` }}
          </el-button>
          <div class="footer-meta">
            <span v-if="totalCreditCost > 0" class="credit-cost">
              消耗 <strong>{{ totalCreditCost }}</strong> 积分（每张 {{ creditCostPerImage }}）
            </span>
            <span class="api-note">复用工作台生图逻辑，完成一张会立即出现在结果区</span>
          </div>
        </div>
      </el-card>

      <el-card shadow="never" class="result-panel">
        <div class="result-head">
          <div class="result-head-left">
            <span class="panel-title">打版结果</span>
            <el-tag v-if="results.length" size="small" type="success">{{ results.length }} 张</el-tag>
            <el-tag v-if="isGenerating" size="small" type="warning">进行中</el-tag>
          </div>
          <div class="result-head-right">
            <el-button v-if="results.length" size="small" :icon="Download" plain @click="downloadAll">批量下载</el-button>
            <el-button v-if="results.length" size="small" :icon="Delete" plain type="danger" @click="clearResults">清空</el-button>
          </div>
        </div>

        <div v-if="!results.length && !isGenerating" class="result-empty">
          <div class="empty-illustration">
            <div class="empty-circle c1"></div>
            <div class="empty-circle c2"></div>
            <div class="empty-circle c3"></div>
            <el-icon class="empty-icon"><Picture /></el-icon>
          </div>
          <p>上传参考图或输入提示词后开始生成</p>
          <p class="empty-sub">这里会按左右工作台布局展示开版生图结果</p>
        </div>

        <div v-if="isGenerating || results.length" class="result-grid">
          <div v-for="img in results" :key="img.id" class="result-card">
            <div class="result-img-wrap">
              <img :src="img.url" loading="lazy" />
              <div class="result-badge">变体 {{ img.variantIndex }}</div>
              <div class="result-overlay">
                <div class="overlay-actions">
                  <button
                    class="ov-btn"
                    :class="{ 'ov-btn--active': selectedBlueprintId === img.id }"
                    :title="selectedBlueprintId === img.id ? '当前已选中' : '选中当前图片'"
                    @click.stop="selectBlueprint(img)"
                  >
                    <el-icon><Check /></el-icon>
                  </button>
                  <button class="ov-btn" @click.stop="openPreview(img)">
                    <el-icon><ZoomIn /></el-icon>
                  </button>
                  <button class="ov-btn" @click.stop="downloadOne(img)">
                    <el-icon><Download /></el-icon>
                  </button>
                  <button class="ov-btn ov-btn--danger" @click.stop="removeResult(img.id)">
                    <el-icon><Delete /></el-icon>
                  </button>
                </div>
                <div v-if="img.description" class="overlay-desc">{{ img.description }}</div>
              </div>
            </div>
          </div>

          <div
            v-for="i in remainingLoadingCount"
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
        </div>

        <div v-if="lastDescription" class="generation-desc">
          <el-icon><Picture /></el-icon>
          <span>{{ lastDescription }}</span>
        </div>
      </el-card>

      <el-card shadow="never" class="result-panel result-panel--detail">
        <div class="result-head">
          <div class="result-head-left">
            <span class="panel-title">打版详情</span>
          </div>
        </div>
        <div class="detail-result-body">
          <el-form label-position="top" class="detail-result-form">
            <el-form-item label="打版图">
              <div
                v-if="selectedBlueprint"
                class="detail-image-field"
                @click="openPreview(selectedBlueprint, results)"
              >
                <img :src="selectedBlueprint.url" loading="lazy" />
              </div>
              <div v-else class="detail-image-empty">
                请先在左侧打版结果中选中一张图片
              </div>
            </el-form-item>

            <div class="detail-tabs-wrap">
              <div class="detail-selected-row">
                <div
                  v-for="tab in detailTabList"
                  :key="tab.name"
                  class="detail-selected-card"
                  :class="{ 'detail-selected-card--active': activeDetailTab === tab.name }"
                  @click="activeDetailTab = tab.name"
                >
                  <div class="detail-selected-name">{{ tab.label }}</div>
                  <div
                    v-if="getDetailSelectedPreviewImage(tab.name)"
                    class="detail-selected-preview"
                    @click.stop="openDetailSelectedPreview(detailSelectedImages[tab.name])"
                  >
                    <img :src="getDetailSelectedPreviewImage(tab.name).url" loading="lazy" />
                    <div
                      v-if="getDetailSelectedExtraCount(tab.name) > 0"
                      class="detail-selected-more"
                    >
                      +{{ getDetailSelectedExtraCount(tab.name) }}
                    </div>
                  </div>
                  <div v-else class="detail-selected-preview detail-selected-preview--empty">
                    <el-icon><Picture /></el-icon>
                    <span>未选中</span>
                  </div>
                </div>
              </div>

              <keep-alive>
                <component
                  :is="activeDetailComponent"
                  v-bind="activeDetailProps"
                  @selection-change="handleDetailSelectionChange(activeDetailTab, $event)"
                />
              </keep-alive>
            </div>
          </el-form>
        </div>
        <div class="detail-footer">
          <el-button
            type="primary"
            :loading="isSavingNewStyle"
            :disabled="!canSaveAsNewStyle"
            @click="handleSaveAsNewStyle"
          >
            保存为新款
          </el-button>
          <el-button
            plain
            :icon="Download"
            :loading="isDownloadingDetailImages"
            :disabled="!canDownloadDetailImages || isDownloadingDetailImages"
            @click="downloadDetailImages"
          >
            批量下载
          </el-button>
        </div>
      </el-card>
    </div>

    <el-image-viewer
      v-if="previewVisible"
      :url-list="previewUrlList"
      :initial-index="previewIndex"
      @close="previewVisible = false"
    />

    <el-dialog
      v-model="saveStyleDialogVisible"
      title="保存为新款"
      width="420px"
      destroy-on-close
      :close-on-click-modal="!isSavingNewStyle"
      :close-on-press-escape="!isSavingNewStyle"
      :show-close="!isSavingNewStyle"
      @closed="resetSaveStyleDialog"
    >
      <el-form label-position="top">
        <el-form-item label="款名" required>
          <el-input
            v-model="saveStyleForm.name"
            maxlength="60"
            show-word-limit
            placeholder="请输入款名"
            @keyup.enter="submitSaveAsNewStyle"
          />
        </el-form-item>
      </el-form>

      <div class="save-style-summary">
        <div class="save-style-summary-title">将保存以下已选内容到本地</div>
        <div class="save-style-summary-list">
          <span class="save-style-summary-item">打版图 1 张</span>
          <span
            v-for="item in selectedDetailSummary"
            :key="item.name"
            class="save-style-summary-item"
          >
            {{ item.label }} {{ item.count }} 张
          </span>
        </div>
      </div>

      <template #footer>
        <el-button :disabled="isSavingNewStyle" @click="saveStyleDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="isSavingNewStyle" @click="submitSaveAsNewStyle">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
defineOptions({ name: 'DesignStyleLaunch' })

import { computed, onActivated, onDeactivated, onMounted, onUnmounted, reactive, ref } from 'vue'
import draggable from 'vuedraggable'
import JSZip from 'jszip'
import { ElMessage } from 'element-plus'
import {
  ASPECT_RATIOS,
  downloadImage,
  generateMultiple,
  IMAGE_MODELS,
  MAX_REFERENCE_IMAGES,
  RESOLUTIONS,
} from '@/api/imageStudio'
import { compressImage } from '@/utils/imageCompress'
import { getPriceConfig } from '@/api/credits'
import { useAuthStore } from '@/store/auth'
import factorySampleUrl from '@/assets/images/factory-sample.png'
import FootModel3d from './components/foot-model-3d.vue'
import Horizon3d from './components/horizon-3d.vue'
import HorizonLayout from './components/horizon-layout.vue'
import Sock3d from './components/sock-3d.vue'
import SockBox from './components/sock-box.vue'

const DEFAULT_TEMPLATE_OSS_PATH = 'ai-files/images/1/2026-04-19/ref_1776593733405_0.png'
const SAVED_STYLE_STORAGE_KEY = 'design_style_launch_saved_styles'

const authStore = useAuthStore()
const isAdmin = computed(() =>
  authStore.roles?.includes('admin') || authStore.roles?.includes('editor-preview')
)
const isPreviewer = computed(() => authStore.roles?.includes('editor-preview'))
const availableModels = computed(() =>
  IMAGE_MODELS.filter(m => !m.lab || isAdmin.value || isPreviewer.value)
)
const selectedModel = ref('poloai:gemini-3.1-flash-image-preview')
const currentModel = computed(() => IMAGE_MODELS.find(m => m.id === selectedModel.value))

const useOriginalImage = ref(false)
const templateFile = ref(null)
const uploadedFiles = ref([])
const prompt = ref('')
const launchForm = reactive({
  sampleCode: '',
  sampleName: '',
  size: '',
  cuff: '',
  sockBody: '',
  machineType: '',
  toeClosing: '',
  finishedTube: '',
  finishedCuffSize: '',
})
const aspectRatio = ref('16:9')
const resolution = ref('2K')
const generateCount = ref(4)

const results = ref([])
const selectedBlueprintId = ref('')
const lastDescription = ref('')
const isGenerating = ref(false)
const successCount = ref(0)
const generateTarget = ref(0)
const detailTabList = [
  { name: 'horizonLayout', label: '齐色平铺图', component: HorizonLayout },
  { name: 'sockBox', label: '袜子盒装图', component: SockBox },
  { name: 'sock3d', label: '袜子3D图', component: Sock3d },
  { name: 'horizon3d', label: '齐色3D图', component: Horizon3d },
  { name: 'footModel3d', label: '双脚袜子3D图', component: FootModel3d },
]
const activeDetailTab = ref(detailTabList[0].name)
const detailSelectedImages = reactive(
  detailTabList.reduce((acc, tab) => {
    acc[tab.name] = null
    return acc
  }, {})
)
const isSavingNewStyle = ref(false)
const isDownloadingDetailImages = ref(false)
const saveStyleDialogVisible = ref(false)
const saveStyleForm = reactive({
  name: '',
})

const previewVisible = ref(false)
const previewUrlList = ref([])
const previewIndex = ref(0)

const priceConfig = ref([])
const MAX_USER_REFERENCE_IMAGES = MAX_REFERENCE_IMAGES - 1
const launchFieldList = [
  { key: 'sampleCode', label: '样品编号' },
  { key: 'sampleName', label: '样品品名' },
  { key: 'size', label: '码数' },
  { key: 'cuff', label: '罗口' },
  { key: 'sockBody', label: '袜身' },
  { key: 'machineType', label: '机型' },
  { key: 'toeClosing', label: '缝头方式' },
  { key: 'finishedTube', label: '成品下/上筒' },
  { key: 'finishedCuffSize', label: '成品罗口高*宽' },
]
const hasLaunchFields = computed(() =>
  launchFieldList.some(field => String(launchForm[field.key] || '').trim())
)
const userUploadedCount = computed(() => uploadedFiles.value.length)
const remainingLoadingCount = computed(() =>
  Math.max(generateTarget.value - successCount.value, 0)
)
const selectedBlueprint = computed(() =>
  results.value.find(result => result.id === selectedBlueprintId.value) || null
)
const detailDownloadEntries = computed(() => {
  const imageMap = new Map()
  const moduleCountMap = new Map()

  const appendImage = (image, moduleName) => {
    if (!image?.url) return
    const key = image.id || image.url
    if (!imageMap.has(key)) {
      imageMap.set(key, { image, moduleName })
    }
  }

  appendImage(selectedBlueprint.value, '打版图')
  detailTabList.forEach(tab => {
    getDetailSelectionList(tab.name).forEach(image => appendImage(image, tab.label))
  })

  return Array.from(imageMap.values()).map(entry => {
    const index = (moduleCountMap.get(entry.moduleName) || 0) + 1
    moduleCountMap.set(entry.moduleName, index)

    return {
      ...entry,
      fileName: index === 1 ? entry.moduleName : `${entry.moduleName}-${index}`,
    }
  })
})
const canSaveAsNewStyle = computed(() => Boolean(selectedBlueprint.value))
const canDownloadDetailImages = computed(() => detailDownloadEntries.value.length > 0)
const selectedDetailCount = computed(() =>
  detailTabList.reduce(
    (count, tab) => count + getDetailSelectionList(tab.name).length,
    0
  )
)
const selectedDetailSummary = computed(() =>
  detailTabList
    .map(tab => ({
      name: tab.name,
      label: tab.label,
      count: getDetailSelectionList(tab.name).length,
    }))
    .filter(item => item.count > 0)
)
const activeDetailComponent = computed(() =>
  detailTabList.find(tab => tab.name === activeDetailTab.value)?.component || HorizonLayout
)
const selectedAssets = computed(() => ({
  base: selectedBlueprint.value,
  horizonLayout: detailSelectedImages.horizonLayout,
  sockBox: detailSelectedImages.sockBox,
  sock3d: detailSelectedImages.sock3d,
  horizon3d: detailSelectedImages.horizon3d,
  footModel3d: detailSelectedImages.footModel3d,
}))
const activeDetailProps = computed(() => {
  return {
    selectedAssets: selectedAssets.value,
    model: selectedModel.value,
    resolution: '2k',
  }
})
const templatePreviewUrl = computed(() => templateFile.value?.preview || factorySampleUrl)
const canGenerate = computed(() =>
  Boolean((templateFile.value?.raw || DEFAULT_TEMPLATE_OSS_PATH) && (userUploadedCount.value || prompt.value.trim() || hasLaunchFields.value))
)

function normalizeModel(modelId) {
  if (!modelId) return 'gemini-flash'
  if (modelId.includes(':')) {
    const [proxy, id] = modelId.split(':')
    if (proxy === 'poloai' && id.includes('flash-image-preview')) return 'gemini-flash-poloai'
    if (proxy === 'comfly' && id.includes('flash-image-preview')) return 'gemini-flash-comfly'
  }
  if (modelId === 'two-stage') return 'two-stage'
  if (modelId.startsWith('seedream')) return 'seedream'
  if (modelId.includes('pro-image')) return 'gemini-pro'
  if (modelId.includes('2.5-flash-image')) return 'gemini-nano'
  return 'gemini-flash'
}

const creditCostPerImage = computed(() => {
  const modelKey = normalizeModel(selectedModel.value)
  const resKey = currentModel.value?.supportsRes ? resolution.value : '1K'
  const config = priceConfig.value.find(c => c.model === modelKey && c.resolution === resKey)
  return config?.credits ?? 0
})

const totalCreditCost = computed(() => creditCostPerImage.value * generateCount.value)

const handleTemplateChange = async (file) => {
  if (!file?.raw) return

  const raw = useOriginalImage.value ? file.raw : await compressImage(file.raw)
  clearTemplateFile()
  templateFile.value = {
    uid: file.uid ?? `${Date.now()}-${Math.random()}`,
    name: file.name,
    raw,
    preview: URL.createObjectURL(raw),
  }
}

const handleFileChange = async (file) => {
  if (userUploadedCount.value >= MAX_USER_REFERENCE_IMAGES) {
    ElMessage.warning(`最多上传 ${MAX_USER_REFERENCE_IMAGES} 张参考图，模板图在上方单独配置`)
    return
  }
  const raw = useOriginalImage.value ? file.raw : await compressImage(file.raw)
  uploadedFiles.value.push({
    uid: file.uid,
    name: file.name,
    raw,
    preview: URL.createObjectURL(raw),
  })
}

const handleDrop = async (e) => {
  const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'))
  for (const file of files) {
    if (userUploadedCount.value >= MAX_USER_REFERENCE_IMAGES) {
      ElMessage.warning(`最多上传 ${MAX_USER_REFERENCE_IMAGES} 张参考图，模板图在上方单独配置`)
      break
    }
    const raw = useOriginalImage.value ? file : await compressImage(file)
    uploadedFiles.value.push({
      uid: Date.now() + Math.random(),
      name: file.name,
      raw,
      preview: URL.createObjectURL(raw),
    })
  }
}

const handlePaste = async (e) => {
  const items = Array.from(e.clipboardData?.items || [])
  const imageItems = items.filter(item => item.type.startsWith('image/'))
  if (!imageItems.length) return

  for (const item of imageItems) {
    if (userUploadedCount.value >= MAX_USER_REFERENCE_IMAGES) {
      ElMessage.warning(`最多上传 ${MAX_USER_REFERENCE_IMAGES} 张参考图，模板图在上方单独配置`)
      break
    }
    const file = item.getAsFile()
    if (!file) continue
    const raw = useOriginalImage.value ? file : await compressImage(file)
    uploadedFiles.value.push({
      uid: Date.now() + Math.random(),
      name: `pasted-${Date.now()}.${raw.type.split('/')[1] || 'png'}`,
      raw,
      preview: URL.createObjectURL(raw),
    })
  }
}

const removeFile = (idx) => {
  URL.revokeObjectURL(uploadedFiles.value[idx].preview)
  uploadedFiles.value.splice(idx, 1)
}

const clearTemplateFile = () => {
  if (templateFile.value?.preview) {
    URL.revokeObjectURL(templateFile.value.preview)
  }
  templateFile.value = null
}

const resetTemplateToDefault = () => {
  clearTemplateFile()
}

function normalizeFieldValue(value) {
  const trimmed = String(value || '').trim()
  return trimmed || '未填写'
}

function sanitizeFileName(value, fallback = '图片') {
  const sanitized = String(value || '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')

  return sanitized || fallback
}

function getImageExtension(img, blob) {
  const mimeExt = blob?.type?.split('/')[1] || img?.mimeType?.split('/')[1]
  if (mimeExt) {
    return mimeExt === 'jpeg' ? 'jpg' : mimeExt
  }

  try {
    const url = new URL(img.url)
    const matched = url.pathname.match(/\.([a-zA-Z0-9]+)$/)
    if (matched?.[1]) {
      return matched[1].toLowerCase()
    }
  } catch {
    // ignore invalid URL parsing and use fallback extension
  }

  return 'png'
}

function triggerBlobDownload(blob, fileName) {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

function buildDetailZipFileName() {
  const sampleName = sanitizeFileName(launchForm.sampleName, '')
  const sampleCode = sanitizeFileName(launchForm.sampleCode, '')
  const suffix = [sampleName, sampleCode].filter(Boolean).join('-') || '打版详情'
  const now = new Date()
  const timestamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('')

  return `${suffix}-${timestamp}.zip`
}

function buildDefaultStyleName() {
  return String(
    launchForm.sampleName || launchForm.sampleCode || `袜子新款 ${new Date().toLocaleDateString()}`
  ).trim()
}

function serializeSelectedImage(image) {
  if (!image?.url) return null

  return {
    id: image.id || image.url,
    url: image.url,
    ossPath: image.ossPath || null,
    mimeType: image.mimeType || null,
    description: image.description || '',
    variantIndex: image.variantIndex ?? null,
  }
}

function readSavedStylesFromStorage() {
  try {
    const raw = localStorage.getItem(SAVED_STYLE_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function buildSavedStyleRecord(styleName) {
  return {
    id: `saved-style-${Date.now()}`,
    name: styleName,
    createdAt: new Date().toISOString(),
    coverImage: selectedBlueprint.value?.url || '',
    blueprint: serializeSelectedImage(selectedBlueprint.value),
    detailSelections: detailTabList.map(tab => ({
      name: tab.name,
      label: tab.label,
      images: getDetailSelectionList(tab.name)
        .map(serializeSelectedImage)
        .filter(Boolean),
    })),
    selectionCount: {
      blueprint: selectedBlueprint.value ? 1 : 0,
      details: selectedDetailCount.value,
    },
    launchForm: { ...launchForm },
    prompt: prompt.value.trim(),
    model: selectedModel.value,
    aspectRatio: aspectRatio.value,
    resolution: resolution.value,
  }
}

function resetSaveStyleDialog() {
  saveStyleForm.name = ''
}

function buildLaunchPrompt() {
  const fieldLines = launchFieldList.map(field => `* ${field.label}: ${normalizeFieldValue(launchForm[field.key])}`)
  const userRequirement = prompt.value.trim() || '请结合模板图完成袜子工厂开版图设计，花纹和图案不要和模板一样。'

  return [
    '你是一名袜子设计专家，你现在需要根据参考图的第一张(工厂打版图模板)，结合用户输入的以下参数(如果用户没有输入就留空)：',
    ...fieldLines,
    `除了以上的用户输入，还要配合用户要求: ${userRequirement}`,
    '请结合剩下的参考图，设计并生成符合用户要求和格式的打版图。',
    '要求：',
    '1. 第一张参考图是工厂打版图模板，必须严格遵循它的版式结构、信息区布局、标注方式与整体出图格式。',
    '2. 除第一张模板外，其余参考图用于提取袜子的款式、纹理、配色、Logo、局部工艺与设计细节。',
    '3. 输出结果必须是一张完整的袜子工厂开版图，而不是普通产品图、模特图或效果图。',
    '4. 在不破坏模板版式的前提下，准确体现用户填写的参数；比例合理，样式美观，用色高级，花纹和纹理大胆，不要和模板一样。',
  ].join('\n')
}

const handleGenerate = async () => {
  if (!canGenerate.value) return

  isGenerating.value = true
  successCount.value = 0
  generateTarget.value = generateCount.value

  try {
    const finalPrompt = buildLaunchPrompt()
    const templateFiles = templateFile.value
      ? [templateFile.value.raw, ...uploadedFiles.value.map(f => f.raw)]
      : uploadedFiles.value.map(f => f.raw)
    const settledResults = await generateMultiple({
      model: selectedModel.value,
      files: templateFiles,
      ossRefPaths: templateFile.value ? [] : [DEFAULT_TEMPLATE_OSS_PATH],
      prompt: finalPrompt,
      aspectRatio: aspectRatio.value,
      resolution: resolution.value,
      count: generateCount.value,
      onOneFinished: ({ images, description }) => {
        successCount.value += 1
        const variantIndex = results.value.length + 1
        const taggedImages = images.map((img, index) => ({
          ...img,
          id: img.id || `style-launch-${Date.now()}-${variantIndex}-${index}`,
          description,
          variantIndex,
        }))
        results.value.push(...taggedImages)
        if (description && !lastDescription.value) {
          lastDescription.value = description
        }
      },
    })

    const failedCount = settledResults.filter(item => item.status === 'rejected').length
    if (failedCount > 0) {
      ElMessage.warning(`生成完成，其中 ${failedCount} 张失败`)
    }
  } catch (err) {
    ElMessage.error(err.message || '生成失败，请稍后重试')
  } finally {
    isGenerating.value = false
    authStore.refreshCredits()
  }
}

const clearDetailSelections = () => {
  detailTabList.forEach(tab => {
    detailSelectedImages[tab.name] = null
  })
}

function getDetailSelectionList(tabName) {
  const value = detailSelectedImages[tabName]
  if (Array.isArray(value)) return value.filter(Boolean)
  return value ? [value] : []
}

function getDetailSelectedPreviewImage(tabName) {
  return getDetailSelectionList(tabName)[0] || null
}

function getDetailSelectedExtraCount(tabName) {
  return Math.max(getDetailSelectionList(tabName).length - 1, 0)
}

const openPreview = (img, listRef = results) => {
  const list = listRef.value || []
  previewUrlList.value = list.map(result => result.url)
  previewIndex.value = list.findIndex(result => result.id === img.id)
  previewVisible.value = true
}

const selectBlueprint = (img) => {
  if (selectedBlueprintId.value !== img.id) {
    clearDetailSelections()
  }
  selectedBlueprintId.value = img.id
}

const openDetailSelectedPreview = (selection) => {
  const list = Array.isArray(selection) ? selection.filter(Boolean) : (selection ? [selection] : [])
  if (!list.length) return
  previewUrlList.value = list.map(item => item.url)
  previewIndex.value = 0
  previewVisible.value = true
}

const handleDetailSelectionChange = (tabName, image) => {
  if (!tabName) return
  if (Array.isArray(image)) {
    detailSelectedImages[tabName] = image.length ? image : null
    return
  }
  detailSelectedImages[tabName] = image || null
}

const downloadDetailImages = async () => {
  if (!detailDownloadEntries.value.length) {
    ElMessage.warning('暂无可下载的图片')
    return
  }

  if (isDownloadingDetailImages.value) return

  isDownloadingDetailImages.value = true

  try {
    const zip = new JSZip()

    await Promise.all(detailDownloadEntries.value.map(async ({ image, fileName }) => {
      const response = await fetch(image.url)
      if (!response.ok) {
        throw new Error(`图片下载失败：${fileName}`)
      }

      const blob = await response.blob()
      const ext = getImageExtension(image, blob)
      zip.file(`${sanitizeFileName(fileName)}.${ext}`, blob)
    }))

    const zipBlob = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    })

    triggerBlobDownload(zipBlob, buildDetailZipFileName())
    ElMessage.success(`已打包 ${detailDownloadEntries.value.length} 张图片`)
  } catch (err) {
    ElMessage.error(err.message || '批量下载失败，请稍后重试')
  } finally {
    isDownloadingDetailImages.value = false
  }
}

const handleSaveAsNewStyle = () => {
  if (!selectedBlueprint.value) {
    ElMessage.warning('请先选择一张打版图')
    return
  }
  saveStyleForm.name = buildDefaultStyleName()
  saveStyleDialogVisible.value = true
}

const submitSaveAsNewStyle = async () => {
  const styleName = String(saveStyleForm.name || '').trim()
  if (!styleName) {
    ElMessage.warning('请输入款名')
    return
  }
  if (!selectedBlueprint.value) {
    ElMessage.warning('请先选择一张打版图')
    return
  }
  if (isSavingNewStyle.value) return

  isSavingNewStyle.value = true
  try {
    const savedStyles = readSavedStylesFromStorage()
    savedStyles.unshift(buildSavedStyleRecord(styleName))
    localStorage.setItem(SAVED_STYLE_STORAGE_KEY, JSON.stringify(savedStyles))
    saveStyleDialogVisible.value = false
    ElMessage.success('已保存到本地新款')
  } catch (err) {
    ElMessage.error(err.message || '本地保存失败，请稍后重试')
  } finally {
    isSavingNewStyle.value = false
  }
}

const downloadOne = (img) => downloadImage(img)

const downloadAll = () => results.value.forEach(img => downloadImage(img))

const removeResult = (id) => {
  const idx = results.value.findIndex(result => result.id === id)
  if (idx !== -1) {
    if (selectedBlueprintId.value === id) {
      selectedBlueprintId.value = ''
      clearDetailSelections()
    }
    results.value.splice(idx, 1)
  }
}

const clearResults = () => {
  results.value = []
  selectedBlueprintId.value = ''
  lastDescription.value = ''
  clearDetailSelections()
}

onMounted(() => {
  document.addEventListener('paste', handlePaste)
  getPriceConfig().then(res => {
    priceConfig.value = res.data || []
  })
})

onActivated(() => {
  document.addEventListener('paste', handlePaste)
})

onDeactivated(() => {
  document.removeEventListener('paste', handlePaste)
})

onUnmounted(() => {
  document.removeEventListener('paste', handlePaste)
  clearTemplateFile()
  uploadedFiles.value.forEach(file => URL.revokeObjectURL(file.preview))
})
</script>

<style scoped>
.style-launch-page {
  height: 100%;
  padding: 20px;
  box-sizing: border-box;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.launch-body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 340px minmax(0, 1fr) minmax(0, 2fr);
  gap: 16px;
  overflow: hidden;
}

.launch-card,
.result-panel {
  border-radius: var(--radius-lg);
  border: 1px solid var(--card-border);
}

.launch-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-right: 4px;
}

.panel-head,
.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.panel-head-right,
.result-head-left,
.result-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.panel-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.required-badge,
.optional-badge {
  font-size: 10px;
  font-weight: 500;
  border-radius: var(--radius-sm);
  padding: 1px 5px;
  margin-left: 4px;
  vertical-align: middle;
}

.optional-badge {
  color: var(--text-placeholder);
  background: var(--card-border);
}

.required-badge {
  color: #b91c1c;
  background: #fee2e2;
}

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

.form-tip {
  font-size: 11px;
  line-height: 1.6;
  color: var(--text-muted);
}

.template-image {
  width: 112px;
  height: 112px;
  border-radius: var(--radius-sm);
  overflow: hidden;
  flex-shrink: 0;
  border: 1px solid rgba(14, 165, 233, 0.18);
}

.template-meta {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.template-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.template-desc {
  font-size: 11px;
  line-height: 1.6;
  color: var(--text-muted);
}

.template-path {
  font-size: 11px;
  line-height: 1.5;
  color: var(--brand-accent);
  word-break: break-all;
}

.launch-form-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.launch-form-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.launch-form-item label {
  font-size: 11px;
  color: var(--text-muted);
}

.upload-dragger {
  width: 100%;
}

:deep(.el-upload-dragger) {
  border: 2px dashed #cbd5e1;
  border-radius: var(--radius-md);
  background: var(--page-bg);
  transition: all var(--transition-base);
}

:deep(.el-upload-dragger:hover) {
  border-color: var(--brand-accent);
  background: #f0f9ff;
}

.upload-placeholder {
  padding: 20px 12px;
  text-align: center;
}

.upload-icon-wrap {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, #e0f2fe, #ddd6fe);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 10px;
}

.upload-icon {
  font-size: 24px;
  color: var(--brand-accent);
}

.upload-text {
  font-size: 13px;
  color: var(--text-secondary);
  margin: 0 0 4px;
}

.upload-text em {
  color: var(--brand-accent);
  font-style: normal;
}

.upload-hint {
  font-size: 11px;
  color: var(--text-placeholder);
  margin: 0;
}

.uploaded-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 8px;
}

.drag-wrapper {
  display: contents;
}

.upload-thumb {
  position: relative;
  aspect-ratio: 1;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--card-border);
  cursor: grab;
}

.upload-thumb:active {
  cursor: grabbing;
}

.drag-ghost {
  opacity: 0.35;
}

.drag-chosen {
  opacity: 0.8;
  box-shadow: 0 0 0 2px var(--brand-primary);
}

.thumb-index {
  position: absolute;
  top: 3px;
  left: 3px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  padding: 1px 4px;
  border-radius: 3px;
}

.thumb-remove {
  position: absolute;
  top: 3px;
  right: 3px;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  border-radius: 50%;
  padding: 3px;
  cursor: pointer;
  font-size: 9px;
}

.thumb-remove:hover {
  background: var(--color-danger);
}

.upload-add-btn {
  aspect-ratio: 1;
}

:deep(.upload-add-btn .el-upload) {
  width: 100%;
  height: 100%;
}

.add-btn-inner {
  width: 100%;
  height: 100%;
  border: 2px dashed #cbd5e1;
  border-radius: var(--radius-sm);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  color: var(--text-placeholder);
  cursor: pointer;
  font-size: 10px;
  transition: all var(--transition-base);
}

.add-btn-inner:hover {
  border-color: var(--brand-accent);
  color: var(--brand-accent);
}

.add-btn-inner .el-icon {
  font-size: 16px;
}

.model-select-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.model-select-left,
.model-select-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.model-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.model-speed {
  font-size: 11px;
  color: var(--brand-accent);
}

.model-tag {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: var(--radius-sm);
  letter-spacing: 0.3px;
}

.tag-基础 {
  background: #dbeafe;
  color: #1d4ed8;
}

.tag-稳定 {
  background: #dcfce7;
  color: #166534;
}

.tag-直连 {
  background: #e0f2fe;
  color: #0f766e;
}

.tag-实验室 {
  background: linear-gradient(135deg, #fde68a, #fca5a5);
  color: #92400e;
}

.model-stars {
  font-size: 11px;
  color: #f59e0b;
  letter-spacing: 1px;
}

.model-selected-tip {
  font-size: 11px;
  color: var(--text-muted);
  background: var(--page-bg);
  border-radius: var(--radius-sm);
  padding: 5px 8px;
}

.config-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.config-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.config-item label {
  font-size: 11px;
  color: var(--text-muted);
}

.config-item .el-select {
  width: 100%;
}

.panel-footer {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--card-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.generate-btn {
  width: 100%;
  height: 42px;
  font-size: 14px;
  font-weight: 600;
  border-radius: var(--radius-md);
  background: var(--brand-gradient);
  border: none;
}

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
  font-size: 11px;
  color: var(--text-placeholder);
}

.result-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
}

.result-panel--detail {
  overflow: hidden;
}

.detail-result-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
  padding-bottom: 96px;
}

.detail-result-form {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detail-tabs-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-selected-row {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.detail-selected-card {
  min-width: 110px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: var(--radius-md);
  border: 1px solid var(--card-border);
  background: var(--page-bg);
  cursor: pointer;
  transition: border-color var(--transition-base), box-shadow var(--transition-base), transform var(--transition-base);
}

.detail-selected-card:hover {
  transform: translateY(-1px);
  box-shadow: var(--card-shadow-hover);
}

.detail-selected-card--active {
  border-color: var(--brand-accent);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.15);
}

.detail-selected-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  line-height: 1.4;
}

.detail-selected-preview {
  width: 90px;
  height: 90px;
  border-radius: var(--radius-md);
  border: 1px solid var(--card-border);
  background: #fff;
  overflow: hidden;
  cursor: pointer;
  position: relative;
}

.detail-selected-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.detail-selected-preview--empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--text-placeholder);
  font-size: 11px;
  cursor: default;
}

.detail-selected-preview--empty .el-icon {
  font-size: 18px;
}

.detail-selected-more {
  position: absolute;
  right: 6px;
  bottom: 6px;
  min-width: 28px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.76);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(4px);
}

:deep(.detail-result-form .el-form-item) {
  margin-bottom: 0;
}

:deep(.detail-result-form .el-form-item__label) {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.detail-image-field,
.detail-image-empty {
  width: 100%;
  border-radius: var(--radius-md);
  border: 1px solid var(--card-border);
  background: var(--page-bg);
}

.detail-image-field {
  overflow: hidden;
  cursor: pointer;
}

.detail-image-field img {
  width: 100%;
  display: block;
  object-fit: cover;
}

.detail-image-empty {
  min-height: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  color: var(--text-placeholder);
  font-size: 12px;
  text-align: center;
}

.detail-footer {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 30;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.14);
  backdrop-filter: blur(10px);
}

.result-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 60px 0;
}

.empty-illustration {
  position: relative;
  width: 80px;
  height: 80px;
  margin-bottom: 8px;
}

.empty-circle {
  position: absolute;
  border-radius: 50%;
  opacity: 0.15;
}

.c1 {
  width: 80px;
  height: 80px;
  background: var(--brand-accent);
  top: 0;
  left: 0;
}

.c2 {
  width: 56px;
  height: 56px;
  background: var(--color-purple);
  top: 12px;
  left: 12px;
}

.c3 {
  width: 32px;
  height: 32px;
  background: #ec4899;
  top: 24px;
  left: 24px;
}

.empty-icon {
  font-size: 32px;
  color: var(--text-placeholder);
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 1;
}

.result-empty p {
  margin: 0;
  color: var(--text-muted);
  font-size: 14px;
}

.empty-sub {
  font-size: 12px;
  color: var(--text-placeholder) !important;
}

.result-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}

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

.result-card--loading {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  background: linear-gradient(135deg, #f0f9ff 0%, #f5f3ff 100%);
}

.result-card--loading:hover {
  transform: none;
  box-shadow: none;
}

.skeleton-img {
  text-align: center;
}

.skeleton-spinner {
  position: relative;
  width: 48px;
  height: 48px;
  margin: 0 auto 10px;
}

.spinner-ring {
  position: absolute;
  top: 0;
  left: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 3px solid #e0f2fe;
  border-top-color: var(--brand-accent);
  animation: spin 1s linear infinite;
}

.spinner-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  font-size: 20px;
  color: var(--brand-accent);
  transform: translate(-50%, -50%);
}

.skeleton-text {
  margin: 0;
  font-size: 11px;
  color: var(--text-placeholder);
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.result-img-wrap {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  cursor: pointer;
}

.result-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--transition-slow);
}

.result-img-wrap:hover img {
  transform: scale(1.05);
}

.result-badge {
  position: absolute;
  bottom: 6px;
  left: 6px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 4px;
}

.result-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  opacity: 0;
  transition: opacity var(--transition-base);
}

.result-img-wrap:hover .result-overlay {
  opacity: 1;
}

.overlay-actions {
  display: flex;
  gap: 10px;
}

.ov-btn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.6);
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 16px;
  transition: all var(--transition-base);
  backdrop-filter: blur(4px);
}

.ov-btn:hover {
  background: rgba(255, 255, 255, 0.3);
  border-color: #fff;
  transform: scale(1.1);
}

.ov-btn--active {
  background: rgba(34, 197, 94, 0.3);
  border-color: rgba(187, 247, 208, 0.95);
}

.ov-btn--active:hover {
  background: rgba(34, 197, 94, 0.42);
  border-color: #dcfce7;
}

.ov-btn--danger:hover {
  background: rgba(239, 68, 68, 0.5);
  border-color: #fca5a5;
}

.overlay-desc {
  max-width: calc(100% - 24px);
  color: rgba(255, 255, 255, 0.95);
  font-size: 12px;
  line-height: 1.5;
  text-align: center;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.generation-desc {
  display: flex;
  gap: 8px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-muted);
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: #f8fafc;
  border: 1px solid var(--card-border);
}

.generation-desc .el-icon {
  color: var(--brand-accent);
  flex-shrink: 0;
  margin-top: 2px;
}

.save-style-summary {
  margin-top: 4px;
  padding: 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--card-border);
  background: #f8fafc;
}

.save-style-summary-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.save-style-summary-list {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.save-style-summary-item {
  font-size: 11px;
  line-height: 1;
  color: var(--text-muted);
  padding: 6px 8px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--card-border);
}

@media (max-width: 768px) {
  .style-launch-page {
    padding: 16px;
    overflow-y: auto;
  }

  .launch-body {
    grid-template-columns: 1fr;
    overflow: visible;
  }

  .config-row {
    grid-template-columns: 1fr;
  }

  .template-image {
    width: 100%;
    height: auto;
    aspect-ratio: 1;
  }

  .panel-head,
  .result-head {
    flex-direction: column;
    align-items: flex-start;
  }

  .panel-head-right,
  .result-head-right {
    width: 100%;
    justify-content: flex-start;
    flex-wrap: wrap;
  }

  .detail-result-body {
    padding-bottom: 110px;
  }

  .detail-footer {
    left: 16px;
    right: 16px;
    bottom: 16px;
    justify-content: stretch;
  }

  .detail-footer .el-button {
    flex: 1;
  }
}
</style>
