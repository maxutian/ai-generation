<template>
  <div class="foot-model-3d-panel">
    <div class="foot-model-3d-field">
      <div v-if="isGenerating || images.length" class="foot-model-3d-grid">
        <div
          v-for="img in images"
          :key="img.id"
          class="foot-model-3d-card"
          :class="{ 'foot-model-3d-card--selected': selectedImageId === img.id }"
        >
          <div class="foot-model-3d-img-wrap" @click="openPreview(img)">
            <img :src="img.url" loading="lazy" />
            <div class="foot-model-3d-badge">方案 {{ img.variantIndex }}</div>
            <div class="foot-model-3d-overlay">
              <div class="foot-model-3d-actions">
                <button
                  type="button"
                  class="foot-model-3d-action-btn"
                  :class="{ 'foot-model-3d-action-btn--active': selectedImageId === img.id }"
                  @click.stop="selectImage(img)"
                >
                  选中
                </button>
                <button type="button" class="foot-model-3d-action-btn" @click.stop="openPreview(img)">
                  查看
                </button>
                <button
                  type="button"
                  class="foot-model-3d-action-btn foot-model-3d-action-btn--danger"
                  @click.stop="removeImage(img.id)"
                >
                  删除
                </button>
              </div>
            </div>
          </div>
        </div>

        <div
          v-for="i in remainingLoadingCount"
          :key="`foot-model-3d-running-${i}`"
          class="foot-model-3d-card foot-model-3d-card--loading"
        >
          <div class="foot-model-3d-skeleton">
            <div class="foot-model-3d-spinner">
              <div class="foot-model-3d-spinner-ring"></div>
              <el-icon class="foot-model-3d-spinner-icon"><MagicStick /></el-icon>
            </div>
            <p class="foot-model-3d-skeleton-text">生成中...</p>
          </div>
        </div>
      </div>
      <el-tooltip :content="generateTooltipText" placement="top">
        <span class="foot-model-3d-generate-tooltip">
          <el-button
            type="primary"
            plain
            class="foot-model-3d-generate-btn"
            :disabled="!canGenerate || isGenerating"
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
defineOptions({ name: 'DesignFootModel3d' })

import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { generateMultiple } from '@/api/imageStudio'
import { useAuthStore } from '@/store/auth'

const emit = defineEmits(['selection-change'])

const props = defineProps({
  selectedAssets: {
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
  restoredSelection: {
    type: [Object, Array],
    default: null,
  },
  restoreVersion: {
    type: Number,
    default: 0,
  },
})

const authStore = useAuthStore()

const images = ref(normalizeRestoredImages(props.restoredSelection))
const selectedImageId = ref(images.value[0]?.id || '')
const isGenerating = ref(false)
const successCount = ref(0)
const generateTarget = ref(0)
const requestToken = ref(0)

const previewVisible = ref(false)
const previewUrlList = ref([])
const previewIndex = ref(0)

const sock3dReference = computed(() =>
  props.selectedAssets?.sock3d || props.selectedSock3d || null
)
const remainingLoadingCount = computed(() =>
  Math.max(generateTarget.value - successCount.value, 0)
)
const canGenerate = computed(() =>
  Boolean(sock3dReference.value)
)
const generateTooltipText = computed(() =>
  sock3dReference.value
    ? '必要条件：已选中袜子3D图'
    : '必要条件：已选中袜子3D图。当前缺少：袜子3D图'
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
      id: image.id || image.url || `foot-model-3d-restored-${index + 1}`,
      variantIndex: image.variantIndex ?? index + 1,
    }))
}

function applyRestoredSelection() {
  const restoredImages = normalizeRestoredImages(props.restoredSelection)
  requestToken.value += 1
  images.value = restoredImages
  selectedImageId.value = restoredImages[0]?.id || ''
  successCount.value = restoredImages.length
  generateTarget.value = restoredImages.length
  isGenerating.value = false
  previewVisible.value = false
}

function buildPrompt() {
  return [
    `请仅基于已选中的3D袜子参考图生成脚模图，脚模为亚洲成年男性。将3d参考图中的袜子生成为2只。角度为左侧10度，注意袜子的大小比例不能失调，最终效果袜子的表面要非常平整自然，去除所有不自然的褶皱的同时仍需保留袜子本身的质感和细节，
    保留原图的袜口、LOGO、脚跟等所有细节，以上所有细节都必须与原图完全一致，注意该商品为男款，两只脚略微分开，最终生成的袜子为2只，`,
  ].join('\n')
}

function clearResults() {
  requestToken.value += 1
  images.value = []
  selectedImageId.value = ''
  successCount.value = 0
  generateTarget.value = 0
  isGenerating.value = false
  previewVisible.value = false
}

const handleGenerate = async () => {
  if (!canGenerate.value || isGenerating.value) return
  if (!sock3dReference.value?.ossPath) {
    ElMessage.error('请先选中袜子3D图后再生成')
    return
  }

  const currentToken = requestToken.value + 1
  requestToken.value = currentToken
  isGenerating.value = true
  successCount.value = 0
  generateTarget.value = 4

  try {
    const settledResults = await generateMultiple({
      model: props.model,
      ossRefPaths: [sock3dReference.value.ossPath],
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
          id: img.id || `foot-model-3d-${Date.now()}-${successCount.value}-${index}`,
          description,
          variantIndex: startIndex + index + 1,
        }))
        images.value.push(...taggedImages)
      },
    })

    if (currentToken !== requestToken.value) return

    const failedCount = settledResults.filter(item => item.status === 'rejected').length
    if (failedCount > 0) {
      ElMessage.warning(`3d脚模图生成完成，其中 ${failedCount} 张失败`)
    }
  } catch (err) {
    if (currentToken !== requestToken.value) return
    ElMessage.error(err.message || '3d脚模图生成失败，请稍后重试')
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

watch(() => sock3dReference.value?.id, (current, previous) => {
  if (current !== previous) {
    clearResults()
  }
})

watch(() => props.restoreVersion, () => {
  applyRestoredSelection()
}, { immediate: true, flush: 'post' })

watch(selectedImage, image => {
  emit('selection-change', image || null)
}, { immediate: true })
</script>

<style scoped>
.foot-model-3d-panel {
  width: 100%;
}

.foot-model-3d-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
}

.foot-model-3d-generate-btn {
  width: 100%;
}

.foot-model-3d-generate-tooltip {
  display: block;
  width: 100%;
}

.foot-model-3d-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.foot-model-3d-card {
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--page-bg);
  border: 1px solid var(--card-border);
  transition: transform var(--transition-base), box-shadow var(--transition-base);
}

.foot-model-3d-card--selected {
  border-color: var(--brand-accent);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.2), var(--card-shadow-hover);
}

.foot-model-3d-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--card-shadow-hover);
}

.foot-model-3d-card--loading {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  background: linear-gradient(135deg, #f0f9ff 0%, #f5f3ff 100%);
}

.foot-model-3d-card--loading:hover {
  transform: none;
  box-shadow: none;
}

.foot-model-3d-img-wrap {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  cursor: pointer;
}

.foot-model-3d-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--transition-slow);
}

.foot-model-3d-img-wrap:hover img {
  transform: scale(1.05);
}

.foot-model-3d-badge {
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

.foot-model-3d-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity var(--transition-base);
}

.foot-model-3d-img-wrap:hover .foot-model-3d-overlay {
  opacity: 1;
}

.foot-model-3d-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding: 0 12px;
}

.foot-model-3d-action-btn {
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

.foot-model-3d-action-btn:hover {
  background: rgba(255, 255, 255, 0.3);
  border-color: #fff;
}

.foot-model-3d-action-btn--active {
  background: rgba(34, 197, 94, 0.32);
  border-color: rgba(187, 247, 208, 0.95);
}

.foot-model-3d-action-btn--active:hover {
  background: rgba(34, 197, 94, 0.42);
  border-color: #dcfce7;
}

.foot-model-3d-action-btn--danger:hover {
  background: rgba(239, 68, 68, 0.5);
  border-color: #fca5a5;
}

.foot-model-3d-skeleton {
  text-align: center;
}

.foot-model-3d-spinner {
  position: relative;
  width: 48px;
  height: 48px;
  margin: 0 auto 10px;
}

.foot-model-3d-spinner-ring {
  position: absolute;
  top: 0;
  left: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 3px solid #e0f2fe;
  border-top-color: var(--brand-accent);
  animation: foot-model-3d-spin 1s linear infinite;
}

.foot-model-3d-spinner-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  font-size: 20px;
  color: var(--brand-accent);
  transform: translate(-50%, -50%);
}

.foot-model-3d-skeleton-text {
  margin: 0;
  font-size: 11px;
  color: var(--text-placeholder);
}

@keyframes foot-model-3d-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
