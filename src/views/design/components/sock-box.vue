<template>
  <div class="sock-box-panel">
    <div class="sock-box-field">
      <div class="sock-box-reference">
        <div class="sock-box-reference-head">
          <span class="sock-box-reference-title">盒子样品图</span>
          <div class="sock-box-reference-head-right">
            <el-tag size="small" type="info">
              {{ boxSampleCount }} / {{ MAX_BOX_SAMPLE_IMAGES }} 张
            </el-tag>
          </div>
        </div>
        <div class="sock-box-reference-body">
          <el-upload
            v-show="!boxSampleFile"
            class="sock-box-upload"
            drag
            :auto-upload="false"
            accept="image/*"
            :show-file-list="false"
            :disabled="isGenerating"
            :on-change="handleBoxSampleChange"
          >
            <div class="sock-box-upload-trigger">
              <div class="sock-box-upload-title">上传盒子样品图</div>
              <div class="sock-box-upload-desc">支持 JPG、PNG、WEBP，最多 1 张，用于参考盒型、材质和陈列角度</div>
            </div>
          </el-upload>

          <div v-if="boxSampleFile" class="sock-box-reference-list">
            <div class="sock-box-reference-grid">
              <div class="sock-box-reference-item" @click="openBoxSamplePreview">
                <img :src="boxSampleFile.preview" :alt="boxSampleFile.name" loading="lazy" />
                <div class="sock-box-reference-index">1</div>
                <button
                  type="button"
                  class="sock-box-reference-remove"
                  :disabled="isGenerating"
                  @click.stop="clearBoxSampleFile"
                >
                  ×
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="showResultGrid" class="sock-box-grid">
        <div
          v-for="img in images"
          :key="img.id"
          class="sock-box-card"
          :class="{ 'sock-box-card--selected': selectedImageId === img.id }"
        >
          <div class="sock-box-img-wrap" @click="openPreview(img)">
            <img :src="img.url" loading="lazy" />
            <div class="sock-box-badge">方案 {{ img.variantIndex }}</div>
            <div class="sock-box-overlay">
              <div class="sock-box-actions">
                <button
                  type="button"
                  class="sock-box-action-btn"
                  :class="{ 'sock-box-action-btn--active': selectedImageId === img.id }"
                  @click.stop="selectImage(img)"
                >
                  选中
                </button>
                <button type="button" class="sock-box-action-btn" @click.stop="openPreview(img)">
                  查看
                </button>
                <button
                  type="button"
                  class="sock-box-action-btn sock-box-action-btn--danger"
                  @click.stop="removeImage(img.id)"
                >
                  删除
                </button>
              </div>
            </div>
          </div>
        </div>

        <ManualResultUploadCard
          v-if="showManualUploadEntry && !isGenerating"
          :loading="isUploadingManualResults"
          @change="handleManualResultUpload"
        />

        <div
          v-for="i in remainingLoadingCount"
          :key="`sock-box-running-${i}`"
          class="sock-box-card sock-box-card--loading"
        >
          <div class="sock-box-skeleton">
            <div class="sock-box-spinner">
              <div class="sock-box-spinner-ring"></div>
              <el-icon class="sock-box-spinner-icon"><MagicStick /></el-icon>
            </div>
            <p class="sock-box-skeleton-text">生成中...</p>
          </div>
        </div>
      </div>
      <el-tooltip :content="generateTooltipText" placement="top">
        <span class="sock-box-generate-tooltip">
          <el-button
            type="primary"
            plain
            class="sock-box-generate-btn"
            :disabled="!canGenerate || isGenerating || isUploadingManualResults"
            :loading="isGenerating"
            @click="handleGenerate"
          >
            {{ isGenerating ? `生成中 ${successCount} / ${generateTarget}` : '生成4张' }}
          </el-button>
        </span>
      </el-tooltip>
    </div>
  </div>

  <el-image-viewer
    v-if="previewVisible"
    :url-list="previewUrlList"
    :initial-index="previewIndex"
    @close="previewVisible = false"
  />
</template>

<script setup>
defineOptions({ name: 'DesignSockBox' })

import { computed, onUnmounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { generateMultiple } from '@/api/imageStudio'
import { compressImage } from '@/utils/imageCompress'
import { useAuthStore } from '@/store/auth'
import { createManualResultImage } from '@/utils/manualResultUpload'
import ManualResultUploadCard from './manual-result-upload-card.vue'

const emit = defineEmits(['selection-change'])
const MAX_BOX_SAMPLE_IMAGES = 1

const props = defineProps({
  selectedAssets: {
    type: Object,
    default: null,
  },
  selectedBlueprint: {
    type: Object,
    default: null,
  },
  model: {
    type: String,
    required: true,
  },
  resolution: {
    type: String,
    default: '1K',
  },
  mode: {
    type: String,
    default: '',
  },
  restoredSelection: {
    type: [Object, Array],
    default: null,
  },
  restoreVersion: {
    type: Number,
    default: 0,
  },
  canUploadManually: {
    type: Boolean,
    default: false,
  },
  showManualUploadCard: {
    type: Boolean,
    default: true,
  },
})

const authStore = useAuthStore()

const images = ref(normalizeRestoredImages(props.restoredSelection))
const selectedImageId = ref(images.value[0]?.id || '')
const isGenerating = ref(false)
const successCount = ref(0)
const generateTarget = ref(0)
const requestToken = ref(0)
const boxSampleFile = ref(null)
const manualResultUploadCount = ref(0)

const previewVisible = ref(false)
const previewUrlList = ref([])
const previewIndex = ref(0)

const isManualMode = computed(() =>
  props.mode === 'manual'
)
const baseReference = computed(() =>
  props.selectedAssets?.base || props.selectedBlueprint || null
)
const layoutReference = computed(() =>
  props.selectedAssets?.horizonLayout || props.selectedBlueprint || null
)
const activeReference = computed(() =>
  isManualMode.value ? layoutReference.value : baseReference.value
)
const boxSampleCount = computed(() => (boxSampleFile.value ? 1 : 0))
const canGenerate = computed(() =>
  isManualMode.value
    ? Boolean(layoutReference.value && boxSampleFile.value)
    : Boolean(baseReference.value)
)
const generateTooltipText = computed(() => {
  if (isManualMode.value) {
    const missing = []
    if (!layoutReference.value) missing.push('齐色平铺图')
    if (!boxSampleFile.value) missing.push('盒子样品图')

    return missing.length
      ? `必要条件：已选中齐色平铺图；已上传盒子样品图。当前缺少：${missing.join('、')}`
      : '必要条件：已选中齐色平铺图；已上传盒子样品图'
  }

  return baseReference.value
    ? '必要条件：已选中打版图。可选：上传盒子样品图可提升盒型贴合度'
    : '必要条件：已选中打版图。可选：上传盒子样品图可提升盒型贴合度。当前缺少：打版图'
})
const remainingLoadingCount = computed(() =>
  Math.max(generateTarget.value - successCount.value, 0)
)
const isUploadingManualResults = computed(() => manualResultUploadCount.value > 0)
const showManualUploadEntry = computed(() =>
  props.canUploadManually && props.showManualUploadCard
)
const showResultGrid = computed(() =>
  Boolean(isGenerating.value || isUploadingManualResults.value || images.value.length || showManualUploadEntry.value)
)
const selectedImage = computed(() =>
  images.value.find(image => image.id === selectedImageId.value) || null
)

function normalizeRestoredImages(selection) {
  const list = Array.isArray(selection) ? selection : (selection ? [selection] : [])
  return list
    .filter(item => item?.url)
    .map((image, index) => ({
      ...image,
      id: image.id || image.url || `sock-box-restored-${index + 1}`,
      variantIndex: image.variantIndex ?? index + 1,
    }))
}

function applyRestoredSelection() {
  const restoredImages = normalizeRestoredImages(props.restoredSelection)
  requestToken.value += 1
  manualResultUploadCount.value = 0
  images.value = restoredImages
  selectedImageId.value = restoredImages[0]?.id || ''
  successCount.value = restoredImages.length
  generateTarget.value = restoredImages.length
  isGenerating.value = false
  previewVisible.value = false
}

function buildPrompt() {
  if (isManualMode.value && layoutReference.value && boxSampleFile.value) {
    return [
      '请基于参考图中的袜子齐色平铺图和盒子样品图，生成袜子盒装图。',
      '参考图说明：',
      '1. 第一张参考图是袜子齐色平铺图，只用于提取袜子的图案、配色、纹理和工艺细节。',
      '2. 第二张参考图是盒子样品图，用于参考包装盒结构、材质质感、开合方式、摆放角度和整体展示风格。',
      '要求：',
      '1. 严格保留平铺图中的袜子主图案、配色关系、花纹分布和工艺细节，不能改变设计主题。',
      '2. 盒装表现尽量贴近盒子样品图的盒型结构、镜头角度和陈列方式，但不要照搬样品图中的花型、文字、水印或品牌信息。',
      '3. 输出为 1:1 正方形商业盒装展示图，袜子与包装盒关系清晰，适合电商主图呈现。',
      '4. 画面干净，灯光质感高级，默认为浅灰色明亮背景，摄影棚质感。重点突出袜子本身与盒装组合效果。',
    ].join('\n')
  }

  if (boxSampleFile.value) {
    return [
      '请基于参考图中的袜子开版图和盒子样品图，生成袜子盒装图。',
      '参考图说明：',
      '1. 第一张参考图是袜子开版图，只用于提取袜子的图案、配色、纹理和工艺细节。',
      '2. 第二张参考图是盒子样品图，用于参考包装盒结构、材质质感、开合方式、摆放角度和整体展示风格。',
      '要求：',
      '1. 严格保留袜子的主图案、配色关系、花纹分布和工艺细节，不能改变设计主题。',
      '2. 盒装表现尽量贴近盒子样品图的盒型结构、镜头角度和陈列方式，但不要照搬样品图中的花型、文字、水印或品牌信息。',
      '3. 输出为 1:1 正方形商业盒装展示图，袜子与包装盒关系清晰，适合电商主图呈现。',
      '4. 画面干净，灯光质感高级，默认为浅灰色明亮背景，摄影棚质感。重点突出袜子本身与盒装组合效果。',
    ].join('\n')
  }

  return [
    '请基于参考图中的袜子开版图，生成袜子盒装图。',
    '要求：',
    '1. 严格保留袜子的主图案、配色关系、花纹分布和工艺细节，不能改变设计主题。',
    '2. 输出为 1:1 正方形商业盒装展示图，袜子与包装盒关系清晰，适合电商主图呈现。',
    '3. 包装盒风格简洁高级，可以体现包装结构，但不要出现大量文案、水印、尺寸标注或复杂场景。',
    '4. 画面干净，灯光质感高级，默认为浅灰色明亮背景，摄影棚质感。重点突出袜子本身与盒装组合效果。',
  ].join('\n')
}

function revokeBoxSamplePreview() {
  if (boxSampleFile.value?.preview) {
    URL.revokeObjectURL(boxSampleFile.value.preview)
  }
}

async function handleBoxSampleChange(file) {
  if (!file?.raw) return

  try {
    const raw = await compressImage(file.raw)
    revokeBoxSamplePreview()
    boxSampleFile.value = {
      uid: file.uid ?? `${Date.now()}-${Math.random()}`,
      name: file.name,
      raw,
      preview: URL.createObjectURL(raw),
    }
  } catch (err) {
    ElMessage.error(err.message || '盒子样品图处理失败，请重试')
  }
}

function clearBoxSampleFile() {
  revokeBoxSamplePreview()
  boxSampleFile.value = null
}

function getNextVariantIndex() {
  return images.value.reduce((max, image) => Math.max(max, Number(image?.variantIndex) || 0), 0) + 1
}

async function handleManualResultUpload(file, options = {}) {
  if (!props.canUploadManually || !file?.raw) return

  const currentToken = requestToken.value
  manualResultUploadCount.value += 1

  try {
    const uploadedImage = await createManualResultImage(file, {
      idPrefix: 'sock-box-manual',
    })

    if (!uploadedImage || currentToken !== requestToken.value) return

    uploadedImage.variantIndex = getNextVariantIndex()
    images.value.push(uploadedImage)
    if (options.autoSelect) {
      selectedImageId.value = uploadedImage.id
    }
    return uploadedImage
  } catch (err) {
    ElMessage.error(err.message || '结果图上传失败，请重试')
  } finally {
    manualResultUploadCount.value = Math.max(manualResultUploadCount.value - 1, 0)
  }
}

const handleGenerate = async () => {
  if (!canGenerate.value || isGenerating.value) return

  const currentToken = requestToken.value + 1
  requestToken.value = currentToken
  isGenerating.value = true
  successCount.value = 0
  generateTarget.value = 4

  try {
    const settledResults = await generateMultiple({
      model: props.model,
      files: boxSampleFile.value?.raw ? [boxSampleFile.value.raw] : [],
      ossRefPaths: activeReference.value?.ossPath ? [activeReference.value.ossPath] : [],
      prompt: buildPrompt(),
      aspectRatio: '1:1',
      resolution: props.resolution,
      count: 4,
      onOneFinished: ({ images: generatedImages, description }) => {
        if (currentToken !== requestToken.value) return
        successCount.value += 1
        const startIndex = images.value.length
        const taggedImages = generatedImages.map((img, index) => ({
          ...img,
          id: img.id || `sock-box-${Date.now()}-${successCount.value}-${index}`,
          description,
          variantIndex: startIndex + index + 1,
        }))
        images.value.push(...taggedImages)
      },
    })

    if (currentToken !== requestToken.value) return

    const failedCount = settledResults.filter(item => item.status === 'rejected').length
    if (failedCount > 0) {
      ElMessage.warning(`袜子盒装图生成完成，其中 ${failedCount} 张失败`)
    }
  } catch (err) {
    if (currentToken !== requestToken.value) return
    ElMessage.error(err.message || '袜子盒装图生成失败，请稍后重试')
  } finally {
    if (currentToken === requestToken.value) {
      isGenerating.value = false
      authStore.refreshCredits()
    }
  }
}

const openPreview = (img) => {
  previewUrlList.value = images.value.map(image => image.url)
  previewIndex.value = images.value.findIndex(image => image.id === img.id)
  previewVisible.value = true
}

const openBoxSamplePreview = () => {
  if (!boxSampleFile.value?.preview) return
  previewUrlList.value = [boxSampleFile.value.preview]
  previewIndex.value = 0
  previewVisible.value = true
}

const selectImage = (img) => {
  selectedImageId.value = img.id
}

const removeImage = (id) => {
  const index = images.value.findIndex(image => image.id === id)
  if (index !== -1) {
    if (selectedImageId.value === id) {
      selectedImageId.value = ''
    }
    images.value.splice(index, 1)
  }
}

defineExpose({
  uploadManualResult: handleManualResultUpload,
})

watch(() => props.restoreVersion, () => {
  applyRestoredSelection()
}, { immediate: true, flush: 'post' })

watch(selectedImage, image => {
  emit('selection-change', image || null)
}, { immediate: true })

onUnmounted(() => {
  revokeBoxSamplePreview()
})
</script>

<style scoped>
.sock-box-panel {
  width: 100%;
}

.sock-box-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
}

.sock-box-reference {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sock-box-reference-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.sock-box-reference-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.sock-box-reference-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.sock-box-reference-body {
  width: 100%;
}

.sock-box-reference-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sock-box-reference-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 8px;
}

.sock-box-reference-item {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: var(--card-border);
  cursor: pointer;
}

.sock-box-reference-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sock-box-reference-index {
  position: absolute;
  top: 4px;
  left: 4px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  padding: 3px 5px;
  border-radius: 4px;
}

.sock-box-reference-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.sock-box-reference-remove:hover:not(:disabled) {
  background: var(--color-danger);
}

.sock-box-reference-remove:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.sock-box-reference-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.sock-box-upload {
  width: 100%;
}

:deep(.sock-box-upload .el-upload) {
  width: 100%;
}

:deep(.sock-box-upload .el-upload-dragger) {
  width: 100%;
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-md);
  background: var(--page-bg);
  transition: border-color var(--transition-base), transform var(--transition-base);
}

:deep(.sock-box-upload .el-upload-dragger:hover) {
  border-color: var(--el-color-primary);
  transform: translateY(-1px);
}

.sock-box-upload-trigger {
  width: 100%;
  padding: 18px 16px;
}

.sock-box-upload-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.sock-box-upload-desc {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
}

.sock-box-upload-add {
  aspect-ratio: 1;
}

:deep(.sock-box-upload-add .el-upload) {
  width: 100%;
  height: 100%;
}

.sock-box-upload-add-inner {
  min-width: 88px;
  min-height: 88px;
  padding: 0 14px;
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  background: var(--page-bg);
  transition: border-color var(--transition-base), color var(--transition-base);
}

.sock-box-upload-add-inner:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.sock-box-generate-btn {
  width: 100%;
}

.sock-box-generate-tooltip {
  display: block;
  width: 100%;
}

.sock-box-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.sock-box-card {
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--page-bg);
  border: 1px solid var(--card-border);
  transition: transform var(--transition-base), box-shadow var(--transition-base);
}

.sock-box-card--selected {
  border-color: var(--brand-accent);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.2), var(--card-shadow-hover);
}

.sock-box-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--card-shadow-hover);
}

.sock-box-card--loading {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  background: linear-gradient(135deg, #f0f9ff 0%, #f5f3ff 100%);
}

.sock-box-card--loading:hover {
  transform: none;
  box-shadow: none;
}

.sock-box-img-wrap {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  cursor: pointer;
}

.sock-box-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--transition-slow);
}

.sock-box-img-wrap:hover img {
  transform: scale(1.05);
}

.sock-box-badge {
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

.sock-box-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity var(--transition-base);
}

.sock-box-img-wrap:hover .sock-box-overlay {
  opacity: 1;
}

.sock-box-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding: 0 12px;
}

.sock-box-action-btn {
  min-width: 52px;
  height: 30px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.62);
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  padding: 0 12px;
  cursor: pointer;
  transition: all var(--transition-base);
  backdrop-filter: blur(4px);
}

.sock-box-action-btn:hover {
  background: rgba(255, 255, 255, 0.3);
  border-color: #fff;
}

.sock-box-action-btn--active {
  background: rgba(34, 197, 94, 0.32);
  border-color: rgba(187, 247, 208, 0.95);
}

.sock-box-action-btn--active:hover {
  background: rgba(34, 197, 94, 0.42);
  border-color: #dcfce7;
}

.sock-box-action-btn--danger:hover {
  background: rgba(239, 68, 68, 0.5);
  border-color: #fca5a5;
}

.sock-box-skeleton {
  text-align: center;
}

.sock-box-spinner {
  position: relative;
  width: 48px;
  height: 48px;
  margin: 0 auto 10px;
}

.sock-box-spinner-ring {
  position: absolute;
  top: 0;
  left: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 3px solid #e0f2fe;
  border-top-color: var(--brand-accent);
  animation: sock-box-spin 1s linear infinite;
}

.sock-box-spinner-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  font-size: 20px;
  color: var(--brand-accent);
  transform: translate(-50%, -50%);
}

.sock-box-skeleton-text {
  margin: 0;
  font-size: 11px;
  color: var(--text-placeholder);
}

@keyframes sock-box-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 768px) {
  .sock-box-reference-head,
  .sock-box-reference-card {
    flex-direction: column;
    align-items: flex-start;
  }

  .sock-box-reference-thumb {
    width: 100%;
    height: auto;
    aspect-ratio: 1;
  }
}
</style>
