<template>
  <div class="sock-3d-panel">
    <div class="sock-3d-field">
      <div v-if="isManualMode" class="sock-3d-reference-group">
        <div class="sock-3d-reference">
          <div class="sock-3d-reference-head">
            <span class="sock-3d-reference-title">实物参考图</span>
            <div class="sock-3d-reference-head-right">
              <el-tag size="small" type="info">
                {{ manualProductReferenceCount }} / {{ MAX_MANUAL_REFERENCE_IMAGES }} 张
              </el-tag>
            </div>
          </div>
          <div class="sock-3d-reference-body">
            <el-upload
              v-show="!manualProductReferenceFile"
              class="sock-3d-upload"
              drag
              :auto-upload="false"
              accept="image/*"
              :show-file-list="false"
              :disabled="isGenerating"
              :on-change="handleManualProductReferenceChange"
            >
              <div class="sock-3d-upload-trigger">
                <div class="sock-3d-upload-title">上传实物参考图</div>
                <div class="sock-3d-upload-desc">支持 JPG、PNG、WEBP，最多 1 张，用于提取袜子图案、配色和工艺细节</div>
              </div>
            </el-upload>

            <div v-if="manualProductReferenceFile" class="sock-3d-reference-list">
              <div class="sock-3d-reference-grid">
                <div class="sock-3d-reference-item" @click="openManualProductReferencePreview">
                  <img :src="manualProductReferenceFile.preview" :alt="manualProductReferenceFile.name" loading="lazy" />
                  <div class="sock-3d-reference-index">1</div>
                  <button
                    type="button"
                    class="sock-3d-reference-remove"
                    :disabled="isGenerating"
                    @click.stop="clearManualProductReferenceFile"
                  >
                    ×
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="showResultGrid" class="sock-3d-grid">
        <div
          v-for="img in images"
          :key="img.id"
          class="sock-3d-card"
          :class="{ 'sock-3d-card--selected': selectedImageId === img.id }"
        >
          <div class="sock-3d-img-wrap" @click="openPreview(img)">
            <img :src="img.url" loading="lazy" />
            <div class="sock-3d-badge">方案 {{ img.variantIndex }}</div>
            <div class="sock-3d-overlay">
              <div class="sock-3d-actions">
                <button
                  type="button"
                  class="sock-3d-action-btn"
                  :class="{ 'sock-3d-action-btn--active': selectedImageId === img.id }"
                  @click.stop="selectImage(img)"
                >
                  选中
                </button>
                <button type="button" class="sock-3d-action-btn" @click.stop="openPreview(img)">
                  查看
                </button>
                <button
                  type="button"
                  class="sock-3d-action-btn sock-3d-action-btn--danger"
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
          :key="`sock-3d-running-${i}`"
          class="sock-3d-card sock-3d-card--loading"
        >
          <div class="sock-3d-skeleton">
            <div class="sock-3d-spinner">
              <div class="sock-3d-spinner-ring"></div>
              <el-icon class="sock-3d-spinner-icon"><MagicStick /></el-icon>
            </div>
            <p class="sock-3d-skeleton-text">生成中...</p>
          </div>
        </div>
      </div>
      <el-button
        type="primary"
        plain
        class="sock-3d-generate-btn"
        :disabled="!canGenerate || isGenerating || isUploadingManualResults"
        :loading="isGenerating"
        @click="handleGenerate"
      >
      {{ isGenerating ? `生成中 ${successCount} / ${generateTarget}` : '生成4张' }}
    </el-button>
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
defineOptions({ name: 'DesignSock3d' })

import { computed, onUnmounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { generateMultiple } from '@/api/imageStudio'
import { useAuthStore } from '@/store/auth'
import { compressImage } from '@/utils/imageCompress'
import { createManualResultImage } from '@/utils/manualResultUpload'
import ManualResultUploadCard from './manual-result-upload-card.vue'

const emit = defineEmits(['selection-change'])
const MAX_MANUAL_REFERENCE_IMAGES = 1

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
const DEFAULT_MANUAL_PROMPT = '将袜子的展示形态变为3D造型，要有C4D建模的完美感，角度为左侧10度，注意袜子的大小比例不能失调，面料细节100%严格保留，最终效果袜子的表面要非常平整自然，去除所有不自然的褶皱的同时仍需保留袜子本身的质感和细节，保留原图的袜口、LOGO、脚跟、款式等所有细节，以上所有细节都必须与原图完全一致，注意该商品为男款，最终生成的袜子为一只'

const images = ref(normalizeRestoredImages(props.restoredSelection))
const selectedImageId = ref(images.value[0]?.id || '')
const isGenerating = ref(false)
const successCount = ref(0)
const generateTarget = ref(0)
const requestToken = ref(0)
const manualProductReferenceFile = ref(null)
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
const manualProductReferenceCount = computed(() => (manualProductReferenceFile.value ? 1 : 0))
const canGenerate = computed(() =>
  isManualMode.value
    ? Boolean(manualProductReferenceFile.value)
    : Boolean(baseReference.value)
)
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
      id: image.id || image.url || `sock-3d-restored-${index + 1}`,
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
  if (isManualMode.value && manualProductReferenceFile.value) {
    return [
      '请基于上传的实物参考图生成袜子3D效果图。',
      
      '要求：',
      `1. ${DEFAULT_MANUAL_PROMPT}`,
    ].join('\n')
  }

  return [
    '请基于参考图中的袜子开版图，生成袜子3D效果图。每张效果图中只包含一只袜子，颜色从开版图中随机选取',
    '要求：',
    `1. ${DEFAULT_MANUAL_PROMPT}`
  ].join('\n')
}

function revokeReferencePreview(file) {
  if (file?.preview) {
    URL.revokeObjectURL(file.preview)
  }
}

async function setManualReferenceFile(targetRef, file, label) {
  if (!file?.raw) return

  try {
    const raw = await compressImage(file.raw)
    revokeReferencePreview(targetRef.value)
    targetRef.value = {
      uid: file.uid ?? `${Date.now()}-${Math.random()}`,
      name: file.name,
      raw,
      preview: URL.createObjectURL(raw),
    }
  } catch (err) {
    ElMessage.error(err.message || `${label}处理失败，请重试`)
  }
}

async function handleManualProductReferenceChange(file) {
  await setManualReferenceFile(manualProductReferenceFile, file, '实物参考图')
}

function clearManualReferenceFile(targetRef) {
  revokeReferencePreview(targetRef.value)
  targetRef.value = null
}

function clearManualProductReferenceFile() {
  clearManualReferenceFile(manualProductReferenceFile)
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
      idPrefix: 'sock-3d-manual',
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
      files: isManualMode.value
        ? [manualProductReferenceFile.value?.raw].filter(Boolean)
        : [],
      ossRefPaths: isManualMode.value
        ? []
        : (baseReference.value?.ossPath ? [baseReference.value.ossPath] : []),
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
          id: img.id || `sock-3d-${Date.now()}-${successCount.value}-${index}`,
          description,
          variantIndex: startIndex + index + 1,
        }))
        images.value.push(...taggedImages)
      },
    })

    if (currentToken !== requestToken.value) return

    const failedCount = settledResults.filter(item => item.status === 'rejected').length
    if (failedCount > 0) {
      ElMessage.warning(`袜子3d图生成完成，其中 ${failedCount} 张失败`)
    }
  } catch (err) {
    if (currentToken !== requestToken.value) return
    ElMessage.error(err.message || '袜子3d图生成失败，请稍后重试')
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

const openManualProductReferencePreview = () => {
  if (!manualProductReferenceFile.value?.preview) return
  previewUrlList.value = [manualProductReferenceFile.value.preview]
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
  revokeReferencePreview(manualProductReferenceFile.value)
})
</script>

<style scoped>
.sock-3d-panel {
  width: 100%;
}

.sock-3d-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
}

.sock-3d-reference-group {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
}

.sock-3d-reference {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sock-3d-reference-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.sock-3d-reference-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.sock-3d-reference-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.sock-3d-reference-body {
  width: 100%;
}

.sock-3d-reference-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sock-3d-reference-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 8px;
}

.sock-3d-reference-item {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: var(--card-border);
  cursor: pointer;
}

.sock-3d-reference-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sock-3d-reference-index {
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

.sock-3d-reference-remove {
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

.sock-3d-reference-remove:hover:not(:disabled) {
  background: var(--color-danger);
}

.sock-3d-reference-remove:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.sock-3d-reference-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.sock-3d-upload {
  width: 100%;
}

:deep(.sock-3d-upload .el-upload) {
  width: 100%;
}

:deep(.sock-3d-upload .el-upload-dragger) {
  width: 100%;
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-md);
  background: var(--page-bg);
  transition: border-color var(--transition-base), transform var(--transition-base);
}

:deep(.sock-3d-upload .el-upload-dragger:hover) {
  border-color: var(--el-color-primary);
  transform: translateY(-1px);
}

.sock-3d-upload-trigger {
  width: 100%;
  padding: 18px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sock-3d-upload-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.sock-3d-upload-desc {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
}

.sock-3d-upload-add {
  display: inline-flex;
}

:deep(.sock-3d-upload-add .el-upload) {
  display: inline-flex;
}

.sock-3d-upload-add-inner {
  min-width: 80px;
  height: 32px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--card-border);
  background: var(--page-bg);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: border-color var(--transition-base), color var(--transition-base), transform var(--transition-base);
}

.sock-3d-upload-add-inner:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
  transform: translateY(-1px);
}

.sock-3d-generate-btn {
  width: 100%;
}

.sock-3d-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.sock-3d-card {
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--page-bg);
  border: 1px solid var(--card-border);
  transition: transform var(--transition-base), box-shadow var(--transition-base);
}

.sock-3d-card--selected {
  border-color: var(--brand-accent);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.2), var(--card-shadow-hover);
}

.sock-3d-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--card-shadow-hover);
}

.sock-3d-card--loading {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  background: linear-gradient(135deg, #f0f9ff 0%, #f5f3ff 100%);
}

.sock-3d-card--loading:hover {
  transform: none;
  box-shadow: none;
}

.sock-3d-img-wrap {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  cursor: pointer;
}

.sock-3d-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--transition-slow);
}

.sock-3d-img-wrap:hover img {
  transform: scale(1.05);
}

.sock-3d-badge {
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

.sock-3d-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity var(--transition-base);
}

.sock-3d-img-wrap:hover .sock-3d-overlay {
  opacity: 1;
}

.sock-3d-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding: 0 12px;
}

.sock-3d-action-btn {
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

.sock-3d-action-btn:hover {
  background: rgba(255, 255, 255, 0.3);
  border-color: #fff;
}

.sock-3d-action-btn--active {
  background: rgba(34, 197, 94, 0.32);
  border-color: rgba(187, 247, 208, 0.95);
}

.sock-3d-action-btn--active:hover {
  background: rgba(34, 197, 94, 0.42);
  border-color: #dcfce7;
}

.sock-3d-action-btn--danger:hover {
  background: rgba(239, 68, 68, 0.5);
  border-color: #fca5a5;
}

.sock-3d-skeleton {
  text-align: center;
}

.sock-3d-spinner {
  position: relative;
  width: 48px;
  height: 48px;
  margin: 0 auto 10px;
}

.sock-3d-spinner-ring {
  position: absolute;
  top: 0;
  left: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 3px solid #e0f2fe;
  border-top-color: var(--brand-accent);
  animation: sock-3d-spin 1s linear infinite;
}

.sock-3d-spinner-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  font-size: 20px;
  color: var(--brand-accent);
  transform: translate(-50%, -50%);
}

.sock-3d-skeleton-text {
  margin: 0;
  font-size: 11px;
  color: var(--text-placeholder);
}

@keyframes sock-3d-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
