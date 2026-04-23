<template>
  <div class="horizon-layout-panel">
    <div class="horizon-layout-field">

      <div v-if="showProductReferenceForm" class="horizon-layout-reference">
        <div class="horizon-layout-reference-head">
          <span class="horizon-layout-reference-title">参考产品图</span>
          <div class="horizon-layout-reference-head-right">
            <el-tag
              size="small"
              :type="isManualReferenceLimitReached ? 'danger' : 'info'"
            >
              {{ manualReferenceCount }} / {{ MAX_MANUAL_REFERENCE_IMAGES }} 张
            </el-tag>
          </div>
        </div>
        <div class="horizon-layout-reference-body">
          <el-upload
            v-show="!manualReferenceCount"
            class="horizon-layout-upload"
            drag
            multiple
            :auto-upload="false"
            accept="image/*"
            :show-file-list="false"
            :disabled="isGenerating"
            :on-change="handleProductReferenceChange"
          >
            <div class="horizon-layout-upload-trigger">
              <div class="horizon-layout-upload-title">上传参考产品图</div>
              <div class="horizon-layout-upload-desc">
                支持 JPG、PNG、WEBP，最多 {{ MAX_MANUAL_REFERENCE_IMAGES }} 张，用于参考产品构图和图案细节
              </div>
            </div>
          </el-upload>

          <div
            v-if="manualReferenceCount"
            class="horizon-layout-reference-list"
            @dragover.prevent
            @drop.prevent="handleDrop"
          >
            <div class="horizon-layout-uploaded-grid">
              <draggable
                v-model="productReferenceFiles"
                item-key="uid"
                tag="div"
                class="horizon-layout-drag-wrapper"
                :animation="150"
                ghost-class="horizon-layout-drag-ghost"
                chosen-class="horizon-layout-drag-chosen"
                :disabled="isGenerating"
              >
                <template #item="{ element: file, index }">
                  <div class="horizon-layout-upload-thumb">
                    <el-image
                      :src="file.preview"
                      :preview-src-list="productReferenceFiles.map(item => item.preview)"
                      :initial-index="index"
                      fit="cover"
                      preview-teleported
                      style="width:100%;height:100%;display:block"
                    />
                    <div class="horizon-layout-thumb-index">{{ index + 1 }}</div>
                    <el-icon
                      class="horizon-layout-thumb-remove"
                      @click.stop="removeProductReferenceFile(index)"
                    >
                      <Close />
                    </el-icon>
                  </div>
                </template>
              </draggable>
              <el-upload
                v-if="!isManualReferenceLimitReached"
                class="horizon-layout-upload-add"
                multiple
                :auto-upload="false"
                accept="image/*"
                :show-file-list="false"
                :disabled="isGenerating"
                :on-change="handleProductReferenceChange"
              >
                <div class="horizon-layout-upload-add-inner">
                  <el-icon><Plus /></el-icon>
                  <span>添加</span>
                </div>
              </el-upload>
            </div>
          </div>
        </div>
      </div>

      <div v-if="showResultGrid" class="horizon-layout-grid">
        <div
          v-for="img in images"
          :key="img.id"
          class="horizon-layout-card"
          :class="{ 'horizon-layout-card--selected': selectedImageId === img.id }"
        >
          <div class="horizon-layout-img-wrap" @click="openPreview(img)">
            <img :src="img.url" loading="lazy" />
            <div class="horizon-layout-badge">方案 {{ img.variantIndex }}</div>
            <div class="horizon-layout-overlay">
              <div class="horizon-layout-actions">
                <button
                  type="button"
                  class="horizon-layout-action-btn"
                  :class="{ 'horizon-layout-action-btn--active': selectedImageId === img.id }"
                  @click.stop="selectImage(img)"
                >
                  选中
                </button>
                <button type="button" class="horizon-layout-action-btn" @click.stop="openPreview(img)">
                  查看
                </button>
                <button
                  type="button"
                  class="horizon-layout-action-btn horizon-layout-action-btn--danger"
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
          :key="`horizon-layout-running-${i}`"
          class="horizon-layout-card horizon-layout-card--loading"
        >
          <div class="horizon-layout-skeleton">
            <div class="horizon-layout-spinner">
              <div class="horizon-layout-spinner-ring"></div>
              <el-icon class="horizon-layout-spinner-icon"><MagicStick /></el-icon>
            </div>
            <p class="horizon-layout-skeleton-text">生成中...</p>
          </div>
        </div>
      </div>

      <el-button
        type="primary"
        plain
        class="horizon-layout-generate-btn"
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
defineOptions({ name: 'DesignHorizonLayout' })

import { computed, onUnmounted, ref, watch } from 'vue'
import draggable from 'vuedraggable'
import { ElMessage } from 'element-plus'
import { generateMultiple, MAX_REFERENCE_IMAGES } from '@/api/imageStudio'
import { useAuthStore } from '@/store/auth'
import { compressImage } from '@/utils/imageCompress'
import { createManualResultImage } from '@/utils/manualResultUpload'
import ManualResultUploadCard from './manual-result-upload-card.vue'

const emit = defineEmits(['selection-change'])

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
const MAX_MANUAL_REFERENCE_IMAGES = MAX_REFERENCE_IMAGES

const images = ref(normalizeRestoredImages(props.restoredSelection))
const selectedImageId = ref(images.value[0]?.id || '')
const isGenerating = ref(false)
const successCount = ref(0)
const generateTarget = ref(0)
const requestToken = ref(0)
const productReferenceFiles = ref([])
const manualResultUploadCount = ref(0)

const previewVisible = ref(false)
const previewUrlList = ref([])
const previewIndex = ref(0)

const showProductReferenceForm = computed(() =>
  ['manual', 'manual'].includes(props.mode)
)
const baseReference = computed(() =>
  props.selectedAssets?.base || props.selectedBlueprint || null
)
const manualReferenceCount = computed(() => productReferenceFiles.value.length)
const isManualReferenceLimitReached = computed(() =>
  manualReferenceCount.value >= MAX_MANUAL_REFERENCE_IMAGES
)
const canGenerate = computed(() =>
  showProductReferenceForm.value
    ? manualReferenceCount.value > 0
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
      id: image.id || image.url || `horizon-layout-restored-${index + 1}`,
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
  if (showProductReferenceForm.value) {
    return [
      '请基于上传的参考产品图，生成齐色平铺图。',
      '参考图说明：',
      '1. 所有参考图均为袜子产品图或实拍图，只用于提取袜子的图案、配色、花纹分布和工艺细节。',
      '2. 手动模式下不需要考虑开版图、模板结构、标注信息或工厂版式。',
      '要求：',
      '1. 严格保留袜子的主图案、配色关系、花纹分布和工艺细节，不能改变设计主题。',
      '2. 输出为 1:1 正方形水平平铺效果图，主体完整，构图干净，适合用作花型确认。',
      '3. 综合多张参考产品图中的共同信息还原袜子设计；如果信息有冲突，以第一张参考图为主，其余图片用于补充细节。',
      '4. 将参考产品图中的袜子整理为平铺展示效果，不要保留原图中的手持、模特、包装、桌面、背景或多余道具。',
      '5. 不要出现开版模板、标注线、文字、尺寸信息或复杂场景。',
      '6. 画面保持简洁，背景干净，默认为浅灰色明亮背景，摄影棚质感。突出袜子本身的齐色和平铺展示效果。',
    ].join('\n')
  }

  return [
    '请基于参考图中的袜子开版图，生成齐色平铺图。',
    '要求：',
    '1. 严格保留袜子的主图案、配色关系、花纹分布和工艺细节，不能改变设计主题。',
    '2. 输出为 1:1 正方形水平平铺效果图，主体完整，构图干净，适合用作花型确认。',
    '3. 不要出现开版模板、标注线、文字、尺寸信息、模特、包装或复杂场景。',
    '4. 画面保持简洁，背景干净，默认为浅灰色明亮背景，摄影棚质感。突出袜子本身的齐色和平铺展示效果。',
  ].join('\n')
}

function revokeProductReferencePreview(file) {
  if (file?.preview) {
    URL.revokeObjectURL(file.preview)
  }
}

function appendProductReferenceFile(raw, meta = {}) {
  productReferenceFiles.value.push({
    uid: meta.uid ?? `${Date.now()}-${Math.random()}`,
    name: meta.name || `reference-${Date.now()}`,
    raw,
    preview: URL.createObjectURL(raw),
  })
}

async function handleProductReferenceChange(file) {
  if (!file?.raw) return
  if (manualReferenceCount.value >= MAX_MANUAL_REFERENCE_IMAGES) {
    ElMessage.warning(`最多上传 ${MAX_MANUAL_REFERENCE_IMAGES} 张参考产品图`)
    return
  }

  try {
    const raw = await compressImage(file.raw)
    appendProductReferenceFile(raw, { uid: file.uid, name: file.name })
  } catch (err) {
    ElMessage.error(err.message || '参考产品图处理失败，请重试')
  }
}

async function handleDrop(event) {
  if (isGenerating.value) return
  const files = Array.from(event.dataTransfer?.files || []).filter(file => file.type.startsWith('image/'))
  if (!files.length) return

  let appended = 0

  for (const file of files) {
    if (manualReferenceCount.value >= MAX_MANUAL_REFERENCE_IMAGES) {
      ElMessage.warning(`最多上传 ${MAX_MANUAL_REFERENCE_IMAGES} 张参考产品图`)
      break
    }

    try {
      const raw = await compressImage(file)
      appendProductReferenceFile(raw, { name: file.name })
      appended += 1
    } catch (err) {
      ElMessage.error(err.message || '参考产品图处理失败，请重试')
      break
    }
  }

  if (appended) {
    previewVisible.value = false
  }
}

function removeProductReferenceFile(index) {
  if (isGenerating.value) return
  const target = productReferenceFiles.value[index]
  if (!target) return
  revokeProductReferencePreview(target)
  productReferenceFiles.value.splice(index, 1)
}

function clearProductReferenceFiles() {
  if (manualReferenceCount.value) {
    productReferenceFiles.value.forEach(revokeProductReferencePreview)
    productReferenceFiles.value = []
  }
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
      idPrefix: 'horizon-layout-manual',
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
      files: showProductReferenceForm.value
        ? productReferenceFiles.value.map(file => file.raw)
        : [],
      ossRefPaths: showProductReferenceForm.value
        ? []
        : (baseReference.value?.ossPath ? [baseReference.value.ossPath] : []),
      prompt: buildPrompt(),
      aspectRatio: '1:1',
      resolution: '2k',
      count: 4,
      onOneFinished: ({ images: generatedImages, description }) => {
        if (currentToken !== requestToken.value) return
        successCount.value += 1
        const startIndex = images.value.length
        const taggedImages = generatedImages.map((img, index) => ({
          ...img,
          id: img.id || `horizon-layout-${Date.now()}-${successCount.value}-${index}`,
          description,
          variantIndex: startIndex + index + 1,
        }))
        images.value.push(...taggedImages)
      },
    })

    if (currentToken !== requestToken.value) return

    const failedCount = settledResults.filter(item => item.status === 'rejected').length
    if (failedCount > 0) {
      ElMessage.warning(`齐色平铺图生成完成，其中 ${failedCount} 张失败`)
    }
  } catch (err) {
    if (currentToken !== requestToken.value) return
    ElMessage.error(err.message || '齐色平铺图生成失败，请稍后重试')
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

const openProductReferencePreview = (index = 0) => {
  if (!manualReferenceCount.value) return
  previewUrlList.value = productReferenceFiles.value.map(file => file.preview)
  previewIndex.value = index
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
  productReferenceFiles.value.forEach(revokeProductReferencePreview)
})
</script>

<style scoped>
.horizon-layout-panel {
  width: 100%;
}

.horizon-layout-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
}

.horizon-layout-generate-btn {
  width: 100%;
}

.horizon-layout-reference {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.horizon-layout-reference-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.horizon-layout-reference-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.horizon-layout-reference-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.horizon-layout-reference-tip {
  font-size: 11px;
  color: var(--text-placeholder);
}

.horizon-layout-reference-body {
  width: 100%;
}

.horizon-layout-reference-list {
  width: 100%;
}

.horizon-layout-uploaded-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.horizon-layout-drag-wrapper {
  display: contents;
}

.horizon-layout-drag-ghost {
  opacity: 0.35;
}

.horizon-layout-drag-chosen {
  opacity: 0.8;
  box-shadow: 0 0 0 2px var(--brand-accent);
}

.horizon-layout-upload-thumb {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: var(--card-border);
  cursor: grab;
}

.horizon-layout-upload-thumb:active {
  cursor: grabbing;
}

.horizon-layout-thumb-index {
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

.horizon-layout-thumb-remove {
  position: absolute;
  top: 3px;
  right: 3px;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  border-radius: 50%;
  padding: 3px;
  cursor: pointer;
  font-size: 9px;
  transition: background var(--transition-base);
}

.horizon-layout-thumb-remove:hover {
  background: var(--color-danger);
}

.horizon-layout-upload {
  width: 100%;
}

:deep(.horizon-layout-upload .el-upload) {
  width: 100%;
}

:deep(.horizon-layout-upload .el-upload-dragger) {
  width: 100%;
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-md);
  background: var(--page-bg);
  transition: border-color var(--transition-base), transform var(--transition-base);
}

:deep(.horizon-layout-upload .el-upload-dragger:hover) {
  border-color: var(--el-color-primary);
  transform: translateY(-1px);
}

.horizon-layout-upload-trigger {
  width: 100%;
  padding: 18px 16px;
}

.horizon-layout-upload-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.horizon-layout-upload-desc {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
}

.horizon-layout-upload-add {
  aspect-ratio: 1;
}

:deep(.horizon-layout-upload-add .el-upload) {
  width: 100%;
  height: 100%;
}

.horizon-layout-upload-add-inner {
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

.horizon-layout-upload-add-inner:hover {
  border-color: var(--brand-accent);
  color: var(--brand-accent);
}

.horizon-layout-upload-add-inner .el-icon {
  font-size: 16px;
}

.horizon-layout-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.horizon-layout-card {
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--page-bg);
  border: 1px solid var(--card-border);
  transition: transform var(--transition-base), box-shadow var(--transition-base);
}

.horizon-layout-card--selected {
  border-color: var(--brand-accent);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.2), var(--card-shadow-hover);
}

.horizon-layout-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--card-shadow-hover);
}

.horizon-layout-card--loading {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  background: linear-gradient(135deg, #f0f9ff 0%, #f5f3ff 100%);
}

.horizon-layout-card--loading:hover {
  transform: none;
  box-shadow: none;
}

.horizon-layout-img-wrap {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  cursor: pointer;
}

.horizon-layout-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--transition-slow);
}

.horizon-layout-img-wrap:hover img {
  transform: scale(1.05);
}

.horizon-layout-badge {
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

.horizon-layout-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity var(--transition-base);
}

.horizon-layout-img-wrap:hover .horizon-layout-overlay {
  opacity: 1;
}

.horizon-layout-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding: 0 12px;
}

.horizon-layout-action-btn {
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

.horizon-layout-action-btn:hover {
  background: rgba(255, 255, 255, 0.3);
  border-color: #fff;
}

.horizon-layout-action-btn--active {
  background: rgba(34, 197, 94, 0.32);
  border-color: rgba(187, 247, 208, 0.95);
}

.horizon-layout-action-btn--active:hover {
  background: rgba(34, 197, 94, 0.42);
  border-color: #dcfce7;
}

.horizon-layout-action-btn--danger:hover {
  background: rgba(239, 68, 68, 0.5);
  border-color: #fca5a5;
}

.horizon-layout-skeleton {
  text-align: center;
}

.horizon-layout-spinner {
  position: relative;
  width: 48px;
  height: 48px;
  margin: 0 auto 10px;
}

.horizon-layout-spinner-ring {
  position: absolute;
  top: 0;
  left: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 3px solid #e0f2fe;
  border-top-color: var(--brand-accent);
  animation: horizon-layout-spin 1s linear infinite;
}

.horizon-layout-spinner-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  font-size: 20px;
  color: var(--brand-accent);
  transform: translate(-50%, -50%);
}

.horizon-layout-skeleton-text {
  margin: 0;
  font-size: 11px;
  color: var(--text-placeholder);
}

@keyframes horizon-layout-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
