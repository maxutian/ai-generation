<template>
  <div class="horizon-3d-panel">
    <div class="horizon-3d-field">
      <div v-if="isManualMode && manualReferenceCount" class="horizon-3d-reference">
        <div class="horizon-3d-reference-head">
          <span class="horizon-3d-reference-title">实物参考图</span>
          <div class="horizon-3d-reference-head-right">
            <el-tag
              size="small"
              :type="isManualReferenceLimitReached ? 'danger' : 'info'"
            >
              {{ manualReferenceCount }} / {{ MAX_MANUAL_REFERENCE_IMAGES }} 张
            </el-tag>
          </div>
        </div>
        <div class="horizon-3d-reference-body">
          <div v-if="manualReferenceCount" class="horizon-3d-reference-list">
            <div
              class="horizon-3d-uploaded-grid"
              @dragover.prevent
              @drop.prevent="handleDrop"
            >
              <draggable
                v-model="productReferenceFiles"
                item-key="uid"
                tag="div"
                class="horizon-3d-drag-wrapper"
                :animation="150"
                ghost-class="horizon-3d-drag-ghost"
                chosen-class="horizon-3d-drag-chosen"
                :disabled="isGenerating"
              >
                <template #item="{ element: file, index }">
                  <div class="horizon-3d-upload-thumb">
                    <el-image
                      :src="file.preview"
                      :preview-src-list="productReferenceFiles.map(item => item.preview)"
                      :initial-index="index"
                      fit="cover"
                      preview-teleported
                      style="width:100%;height:100%;display:block"
                    />
                    <div class="horizon-3d-thumb-index">{{ index + 1 }}</div>
                    <el-icon
                      class="horizon-3d-thumb-remove"
                      @click.stop="removeProductReferenceFile(index)"
                    >
                      <Close />
                    </el-icon>
                  </div>
                </template>
              </draggable>
            </div>
          </div>
        </div>
      </div>

      <div class="horizon-3d-config">
        <el-tabs v-model="activeGenerationMode" class="horizon-3d-mode-tabs" stretch>
          <el-tab-pane label="批量生成" name="batch" :disabled="isGenerating">
            <label class="horizon-3d-config-label">生图数量</label>
            <el-input
              :model-value="generateCountInput"
              placeholder="请输入生图数量"
              inputmode="numeric"
              clearable
              @update:model-value="handleGenerateCountInput"
              @blur="handleGenerateCountBlur"
            />
            <p class="horizon-3d-config-tip">
              {{ isManualMode ? '仅支持正整数，建议设置为齐色图中的袜子数量' : '仅支持正整数，建议设置为工厂打版图中的袜子数量' }}
            </p>
          </el-tab-pane>

          <el-tab-pane label="重新生成单只" name="single" :disabled="isGenerating">
            <label class="horizon-3d-config-label">重新生成第几只袜子</label>
            <el-input
              :model-value="regenerateIndexInput"
              placeholder="请输入袜子序号"
              inputmode="numeric"
              clearable
              @update:model-value="handleRegenerateIndexInput"
              @blur="handleRegenerateIndexBlur"
            />
            <p class="horizon-3d-config-tip">
              输入要重生成的袜子序号(从左到右)，生成结果会直接追加到当前结果中。
            </p>
            <label class="horizon-3d-config-label">追加 Prompt</label>
            <el-input
              v-model="regeneratePromptAppend"
              type="textarea"
              :rows="4"
              resize="none"
              placeholder="补充你希望这次重生成额外强调的要求，例如：袜口更挺括、纹理更清晰、logo 边缘更干净..."
            />
            <p class="horizon-3d-config-tip">
              这里只会追加到当前这次“重新生成单只”的 prompt 末尾，不影响批量生成。
            </p>
          </el-tab-pane>
        </el-tabs>
      </div>

      <div v-if="showResultGrid" class="horizon-3d-grid">
        <div
          v-for="img in images"
          :key="img.id"
          class="horizon-3d-card"
          :class="{ 'horizon-3d-card--selected': isImageSelected(img.id) }"
        >
          <div class="horizon-3d-img-wrap" @click="openPreview(img)">
            <img :src="img.url" loading="lazy" />
            <div class="horizon-3d-badge">{{ getImageBadge(img) }}</div>
            <div class="horizon-3d-overlay">
              <div class="horizon-3d-actions">
                <button
                  type="button"
                  class="horizon-3d-action-btn"
                  :class="{ 'horizon-3d-action-btn--active': isImageSelected(img.id) }"
                  @click.stop="selectImage(img)"
                >
                  {{ isImageSelected(img.id) ? '已选' : '选中' }}
                </button>
                <button type="button" class="horizon-3d-action-btn" @click.stop="openPreview(img)">
                  查看
                </button>
                <button
                  type="button"
                  class="horizon-3d-action-btn horizon-3d-action-btn--danger"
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
          :key="`horizon-3d-running-${i}`"
          class="horizon-3d-card horizon-3d-card--loading"
        >
          <div class="horizon-3d-skeleton">
            <div class="horizon-3d-spinner">
              <div class="horizon-3d-spinner-ring"></div>
              <el-icon class="horizon-3d-spinner-icon"><MagicStick /></el-icon>
            </div>
            <p class="horizon-3d-skeleton-text">生成中...</p>
          </div>
        </div>
      </div>
      <el-tooltip :content="generateTooltipText" placement="top">
        <span class="horizon-3d-generate-tooltip">
          <el-button
            type="primary"
            plain
            class="horizon-3d-generate-btn"
            :disabled="!canGenerate || isGenerating || isUploadingManualResults"
            :loading="isGenerating"
            @click="handleGenerate"
          >
            {{ generateButtonText }}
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
defineOptions({ name: 'DesignHorizon3d' })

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
  selectedSock3d: {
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
const DEFAULT_GENERATE_COUNT = 4
const MAX_GENERATE_COUNT = 20
const MAX_MANUAL_REFERENCE_IMAGES = MAX_REFERENCE_IMAGES - 1

const images = ref(normalizeRestoredImages(props.restoredSelection))
const selectedImageIds = ref(images.value.map(image => image.id))
const isGenerating = ref(false)
const successCount = ref(0)
const generateTarget = ref(0)
const requestToken = ref(0)
const generateCountInput = ref(String(DEFAULT_GENERATE_COUNT))
const regenerateIndexInput = ref('')
const regeneratePromptAppend = ref('')
const activeGenerationMode = ref('batch')
const productReferenceFiles = ref([])
const manualResultUploadCount = ref(0)

const previewVisible = ref(false)
const previewUrlList = ref([])
const previewIndex = ref(0)

const isManualMode = computed(() =>
  props.mode === 'manual'
)
const generateCount = computed(() => {
  const numeric = Number(generateCountInput.value)
  if (!Number.isInteger(numeric) || numeric < 1) return 0
  return Math.min(numeric, MAX_GENERATE_COUNT)
})
const baseReference = computed(() =>
  props.selectedAssets?.base || props.selectedBlueprint || null
)
const manualLayoutReference = computed(() =>
  props.selectedAssets?.horizonLayout || props.selectedBlueprint || null
)
const sock3dReference = computed(() =>
  props.selectedAssets?.sock3d || props.selectedSock3d || null
)
const manualReferenceCount = computed(() => productReferenceFiles.value.length)
const isManualReferenceLimitReached = computed(() =>
  manualReferenceCount.value >= MAX_MANUAL_REFERENCE_IMAGES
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
const activeSourceReference = computed(() =>
  isManualMode.value ? manualLayoutReference.value : baseReference.value
)
const activeSourceReferenceLabel = computed(() =>
  isManualMode.value ? '齐色平铺图' : '工厂打版图'
)
const regenerateIndex = computed(() => {
  const numeric = Number(regenerateIndexInput.value)
  if (!Number.isInteger(numeric) || numeric < 1) return 0
  return Math.min(numeric, MAX_GENERATE_COUNT)
})
const canGenerate = computed(() =>
  activeGenerationMode.value === 'batch'
    ? Boolean(activeSourceReference.value && sock3dReference.value && generateCount.value)
    : Boolean(activeSourceReference.value && sock3dReference.value && regenerateIndex.value)
)
const generateTooltipText = computed(() => {
  const missing = []
  if (!activeSourceReference.value) missing.push(activeSourceReferenceLabel.value)
  if (!sock3dReference.value) missing.push('袜子3D图')

  if (activeGenerationMode.value === 'batch') {
    if (!generateCount.value) missing.push('生图数量')
    return missing.length
      ? `必要条件：已选中${activeSourceReferenceLabel.value}；已选中袜子3D图；已填写有效生图数量。当前缺少：${missing.join('、')}`
      : `必要条件：已选中${activeSourceReferenceLabel.value}；已选中袜子3D图；已填写有效生图数量`
  }

  if (!regenerateIndex.value) missing.push('重生成序号')
  return missing.length
    ? `必要条件：已选中${activeSourceReferenceLabel.value}；已选中袜子3D图；已填写要重生成的袜子序号。当前缺少：${missing.join('、')}`
    : `必要条件：已选中${activeSourceReferenceLabel.value}；已选中袜子3D图；已填写要重生成的袜子序号`
})
const referenceOssPaths = computed(() =>
  [activeSourceReference.value?.ossPath, sock3dReference.value?.ossPath].filter(Boolean)
)
const selectedImages = computed(() =>
  selectedImageIds.value
    .map(id => images.value.find(image => image.id === id))
    .filter(Boolean)
)
const generateButtonText = computed(() => {
  if (isGenerating.value) {
    return activeGenerationMode.value === 'single'
      ? `重生成中`
      : `生成中`
  }

  return activeGenerationMode.value === 'single'
    ? (regenerateIndex.value ? `重新生成第 ${regenerateIndex.value} 只` : '重新生成指定袜子')
    : `生成 ${generateCount.value || 0} 张`
})

function normalizeRestoredImages(selection) {
  const list = Array.isArray(selection) ? selection : (selection ? [selection] : [])
  return list
    .filter(item => item?.url)
    .map((image, index) => ({
      ...image,
      id: image.id || image.url || `horizon-3d-restored-${index + 1}`,
      variantIndex: image.variantIndex ?? index + 1,
    }))
}

function applyRestoredSelection() {
  const restoredImages = normalizeRestoredImages(props.restoredSelection)
  requestToken.value += 1
  manualResultUploadCount.value = 0
  images.value = restoredImages
  selectedImageIds.value = restoredImages.map(image => image.id)
  successCount.value = restoredImages.length
  generateTarget.value = restoredImages.length
  isGenerating.value = false
  previewVisible.value = false
}

function buildPrompt(index, promptAppend = '') {
  const appendText = String(promptAppend || '').trim()
  const basePrompt = isManualMode.value
    ? [
      `任务：从齐色平铺图中(第一张参考图)按从左到右的顺序选取第 ${index} 个袜子颜色和logo颜色，并替换到袜子3d图(第二张参考图)上。`,
      '要求：',
      `1. 只替换袜子颜色和logo颜色，其它保持完全一致。`,
      '2. 必须保留 3D 袜子参考图中的袜子款式、角度、造型、材质、纹理、花纹、Logo、光影、背景和构图。',
      '3. 工厂样板图只用于提取目标颜色，不用于改变袜子的结构和视觉表现。',
      '4. 输出为单只袜子的 1:1 正方形 3D 产品图，统一为浅灰色明亮背景，附带摄影棚光影质感。',
    ].join('\n')
    : [
      `任务：从工厂样板图(第一张参考图)中按从左到右的顺序选取第 ${index} 个袜子颜色和logo颜色，并替换到 3D 袜子参考图(第二张参考图)上。`,
      '要求：',
      '1. 只替换袜子颜色和logo颜色，其它保持完全一致。',
      '2. 必须保留 3D 袜子参考图中的袜子款式、角度、造型、材质、纹理、花纹、Logo、光影、背景和构图。',
      '3. 工厂样板图只用于提取目标颜色，不用于改变袜子的结构和视觉表现。',
      '4. 输出为单只袜子的 1:1 正方形 3D 产品图，统一为浅灰色明亮背景，附带摄影棚光影质感。',
    ].join('\n')

  return appendText
    ? `${basePrompt}\n追加要求：\n${appendText}`
    : basePrompt
}

function handleGenerateCountInput(value) {
  const digitsOnly = String(value ?? '').replace(/\D+/g, '')
  if (!digitsOnly) {
    generateCountInput.value = ''
    return
  }

  const normalized = String(Math.min(Number(digitsOnly), MAX_GENERATE_COUNT))
  generateCountInput.value = normalized === '0' ? '' : normalized
}

function handleGenerateCountBlur() {
  if (!generateCount.value) {
    generateCountInput.value = String(DEFAULT_GENERATE_COUNT)
  }
}

function handleRegenerateIndexInput(value) {
  const digitsOnly = String(value ?? '').replace(/\D+/g, '')
  if (!digitsOnly) {
    regenerateIndexInput.value = ''
    return
  }

  const normalized = String(Math.min(Number(digitsOnly), MAX_GENERATE_COUNT))
  regenerateIndexInput.value = normalized === '0' ? '' : normalized
}

function handleRegenerateIndexBlur() {
  if (!regenerateIndex.value) {
    regenerateIndexInput.value = ''
  }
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

async function handleDrop(event) {
  if (isGenerating.value) return
  const files = Array.from(event.dataTransfer?.files || []).filter(file => file.type.startsWith('image/'))
  if (!files.length) return

  let appended = 0

  for (const file of files) {
    if (manualReferenceCount.value >= MAX_MANUAL_REFERENCE_IMAGES) {
      ElMessage.warning(`最多上传 ${MAX_MANUAL_REFERENCE_IMAGES} 张实物参考图`)
      break
    }

    try {
      const raw = await compressImage(file)
      appendProductReferenceFile(raw, { name: file.name })
      appended += 1
    } catch (err) {
      ElMessage.error(err.message || '实物参考图处理失败，请重试')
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
  if (!manualReferenceCount.value) return
  productReferenceFiles.value.forEach(revokeProductReferencePreview)
  productReferenceFiles.value = []
}

function getNextVariantIndex() {
  return images.value.reduce((max, image) => Math.max(max, Number(image?.variantIndex) || 0), 0) + 1
}

function getNextRegenerateRound(targetIndex) {
  return images.value.filter(image => Number(image?.regenerateIndex) === Number(targetIndex)).length + 1
}

function getImageBadge(image) {
  if (image?.regenerateIndex) {
    const round = Number(image?.regenerateRound) || 1
    return round > 1
      ? `袜子 ${image.regenerateIndex} 重生成 ${round}`
      : `袜子 ${image.regenerateIndex} 重生成`
  }
  return `方案 ${image.variantIndex}`
}

async function handleManualResultUpload(file, options = {}) {
  if (!props.canUploadManually || !file?.raw) return

  const currentToken = requestToken.value
  manualResultUploadCount.value += 1

  try {
    const uploadedImage = await createManualResultImage(file, {
      idPrefix: 'horizon-3d-manual',
    })

    if (!uploadedImage || currentToken !== requestToken.value) return

    uploadedImage.variantIndex = getNextVariantIndex()
    images.value.push(uploadedImage)
    images.value.sort((a, b) => (a.variantIndex || 0) - (b.variantIndex || 0))
    if (options.autoSelect && !selectedImageIds.value.includes(uploadedImage.id)) {
      selectedImageIds.value = [...selectedImageIds.value, uploadedImage.id]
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
  if (!activeSourceReference.value?.ossPath) {
    ElMessage.error(`缺少${activeSourceReferenceLabel.value}，请重新选择后再试`)
    return
  }
  if (!sock3dReference.value?.ossPath) {
    ElMessage.error('缺少袜子3D参考图，请重新选择后再试')
    return
  }
  const modeAtStart = activeGenerationMode.value
  const countToGenerate = modeAtStart === 'single' ? 1 : generateCount.value
  const targetIndex = regenerateIndex.value

  if (modeAtStart === 'single' && !targetIndex) {
    ElMessage.error('请输入正确的重生成序号')
    return
  }
  if (modeAtStart === 'batch' && !countToGenerate) {
    ElMessage.error('请输入正确的生图数量')
    return
  }

  const currentToken = requestToken.value + 1
  requestToken.value = currentToken
  isGenerating.value = true
  successCount.value = 0
  generateTarget.value = countToGenerate

  try {
    const settledResults = await generateMultiple({
      model: props.model,
      ossRefPaths: referenceOssPaths.value,
      prompt: modeAtStart === 'single'
        ? buildPrompt(targetIndex, regeneratePromptAppend.value)
        : ({ index }) => buildPrompt(index),
      aspectRatio: '1:1',
      resolution: props.resolution,
      count: countToGenerate,
      onOneFinished: ({ images: generatedImages, description }, _finishedCount, taskMeta) => {
        if (currentToken !== requestToken.value) return
        successCount.value += 1
        const regenerateRound = modeAtStart === 'single' ? getNextRegenerateRound(targetIndex) : null
        const taggedImages = generatedImages.map((img, index) => ({
          ...img,
          id: img.id || `horizon-3d-${Date.now()}-${successCount.value}-${index}`,
          description,
          variantIndex: modeAtStart === 'single'
            ? getNextVariantIndex() + index
            : (taskMeta?.index || images.value.length + 1),
          regenerateIndex: modeAtStart === 'single' ? targetIndex : null,
          regenerateRound,
        }))
        images.value.push(...taggedImages)
        images.value.sort((a, b) => a.variantIndex - b.variantIndex)
      },
    })

    if (currentToken !== requestToken.value) return

    const failedCount = settledResults.filter(item => item.status === 'rejected').length
    if (failedCount > 0) {
      ElMessage.warning(`齐色3d图生成完成，其中 ${failedCount} 张失败`)
    }
  } catch (err) {
    if (currentToken !== requestToken.value) return
    ElMessage.error(err.message || '齐色3d图生成失败，请稍后重试')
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

const isImageSelected = (id) => selectedImageIds.value.includes(id)

const selectImage = (img) => {
  if (isImageSelected(img.id)) {
    selectedImageIds.value = selectedImageIds.value.filter(id => id !== img.id)
    return
  }
  selectedImageIds.value = [...selectedImageIds.value, img.id]
}

const removeImage = (id) => {
  const index = images.value.findIndex(image => image.id === id)
  if (index !== -1) {
    selectedImageIds.value = selectedImageIds.value.filter(selectedId => selectedId !== id)
    images.value.splice(index, 1)
  }
}

defineExpose({
  uploadManualResult: handleManualResultUpload,
})

watch(isManualMode, (current, previous) => {
  if (current !== previous && !generateCount.value) {
    generateCountInput.value = String(DEFAULT_GENERATE_COUNT)
  }
}, { immediate: true })

watch(() => props.restoreVersion, () => {
  applyRestoredSelection()
}, { immediate: true, flush: 'post' })

watch(selectedImages, value => {
  emit('selection-change', value.length ? value : null)
}, { immediate: true })

onUnmounted(() => {
  productReferenceFiles.value.forEach(revokeProductReferencePreview)
})
</script>

<style scoped>
.horizon-3d-panel {
  width: 100%;
}

.horizon-3d-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
}

.horizon-3d-reference {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.horizon-3d-reference-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.horizon-3d-reference-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.horizon-3d-reference-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.horizon-3d-reference-body {
  width: 100%;
}

.horizon-3d-reference-list {
  width: 100%;
}

.horizon-3d-uploaded-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.horizon-3d-drag-wrapper {
  display: contents;
}

.horizon-3d-drag-ghost {
  opacity: 0.35;
}

.horizon-3d-drag-chosen {
  opacity: 0.8;
  box-shadow: 0 0 0 2px var(--brand-accent);
}

.horizon-3d-upload-thumb {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: var(--card-border);
  cursor: grab;
}

.horizon-3d-upload-thumb:active {
  cursor: grabbing;
}

.horizon-3d-thumb-index {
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

.horizon-3d-thumb-remove {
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

.horizon-3d-thumb-remove:hover {
  background: var(--color-danger);
}

.horizon-3d-upload {
  width: 100%;
}

:deep(.horizon-3d-upload .el-upload) {
  width: 100%;
}

:deep(.horizon-3d-upload .el-upload-dragger) {
  width: 100%;
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-md);
  background: var(--page-bg);
  transition: border-color var(--transition-base), transform var(--transition-base);
}

:deep(.horizon-3d-upload .el-upload-dragger:hover) {
  border-color: var(--el-color-primary);
  transform: translateY(-1px);
}

.horizon-3d-upload-trigger {
  width: 100%;
  padding: 18px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.horizon-3d-upload-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.horizon-3d-upload-desc {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
}

:deep(.horizon-3d-upload-add .el-upload) {
  width: 100%;
  height: 100%;
}

.horizon-3d-upload-add {
  aspect-ratio: 1;
}

.horizon-3d-upload-add-inner {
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

.horizon-3d-upload-add-inner:hover {
  border-color: var(--brand-accent);
  color: var(--brand-accent);
}

.horizon-3d-upload-add-inner .el-icon {
  font-size: 16px;
}

.horizon-3d-config {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.horizon-3d-mode-tabs {
  width: 100%;
}

:deep(.horizon-3d-mode-tabs .el-tabs__header) {
  margin-bottom: 12px;
}

:deep(.horizon-3d-mode-tabs .el-tabs__nav-wrap::after) {
  background-color: var(--card-border);
}

:deep(.horizon-3d-mode-tabs .el-tabs__item) {
  font-size: 12px;
  font-weight: 600;
}

:deep(.horizon-3d-mode-tabs .el-tabs__content) {
  overflow: visible;
}

.horizon-3d-mode-tabs :deep(.el-tab-pane) {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.horizon-3d-config-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.horizon-3d-config-tip {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--text-muted);
}

.horizon-3d-generate-btn {
  width: 100%;
}

.horizon-3d-generate-tooltip {
  display: block;
  width: 100%;
}

.horizon-3d-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.horizon-3d-card {
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--page-bg);
  border: 1px solid var(--card-border);
  transition: transform var(--transition-base), box-shadow var(--transition-base);
}

.horizon-3d-card--selected {
  border-color: var(--brand-accent);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.2), var(--card-shadow-hover);
}

.horizon-3d-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--card-shadow-hover);
}

.horizon-3d-card--loading {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  background: linear-gradient(135deg, #f0f9ff 0%, #f5f3ff 100%);
}

.horizon-3d-card--loading:hover {
  transform: none;
  box-shadow: none;
}

.horizon-3d-img-wrap {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  cursor: pointer;
}

.horizon-3d-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--transition-slow);
}

.horizon-3d-img-wrap:hover img {
  transform: scale(1.05);
}

.horizon-3d-badge {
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

.horizon-3d-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity var(--transition-base);
}

.horizon-3d-img-wrap:hover .horizon-3d-overlay {
  opacity: 1;
}

.horizon-3d-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding: 0 12px;
}

.horizon-3d-action-btn {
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

.horizon-3d-action-btn:hover {
  background: rgba(255, 255, 255, 0.3);
  border-color: #fff;
}

.horizon-3d-action-btn--active {
  background: rgba(34, 197, 94, 0.32);
  border-color: rgba(187, 247, 208, 0.95);
}

.horizon-3d-action-btn--active:hover {
  background: rgba(34, 197, 94, 0.42);
  border-color: #dcfce7;
}

.horizon-3d-action-btn--danger:hover {
  background: rgba(239, 68, 68, 0.5);
  border-color: #fca5a5;
}

.horizon-3d-skeleton {
  text-align: center;
}

.horizon-3d-spinner {
  position: relative;
  width: 48px;
  height: 48px;
  margin: 0 auto 10px;
}

.horizon-3d-spinner-ring {
  position: absolute;
  top: 0;
  left: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 3px solid #e0f2fe;
  border-top-color: var(--brand-accent);
  animation: horizon-3d-spin 1s linear infinite;
}

.horizon-3d-spinner-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  font-size: 20px;
  color: var(--brand-accent);
  transform: translate(-50%, -50%);
}

.horizon-3d-skeleton-text {
  margin: 0;
  font-size: 11px;
  color: var(--text-placeholder);
}

@keyframes horizon-3d-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
