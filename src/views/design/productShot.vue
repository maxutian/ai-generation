<template>
  <div class="style-launch-page product-shot-page">
    <div class="top-bar">
      <div class="top-bar-left">
        <h2 class="page-title">AI产品图</h2>
      </div>
      <div class="top-bar-right">
        <div class="product-shot-model-picker">
          <el-select
            v-model="selectedDetailModel"
            filterable
            class="product-shot-model-select"
            placeholder="选择生图模型"
          >
            <el-option
              v-for="model in availableDetailModels"
              :key="model.id"
              :label="model.name"
              :value="model.id"
            >
              <div class="model-select-option">
                <div class="model-select-left">
                  <span class="model-name">{{ model.name }}</span>
                  <span class="model-speed">⚡ {{ model.speed }}</span>
                </div>
                <div class="model-select-right">
                  <span class="model-tag" :class="`tag-${model.tag}`">{{ model.tag }}</span>
                  <span class="model-stars">{{ '★'.repeat(model.quality) }}{{ '☆'.repeat(3 - model.quality) }}</span>
                </div>
              </div>
            </el-option>
          </el-select>
        </div>
      </div>
    </div>

    <div class="launch-body product-shot-body">
      <el-card shadow="never" class="result-panel result-panel--detail">
        <div class="result-head">
          <div class="result-head-left">
            <span class="panel-title">前置图确认</span>
          </div>
          <div class="result-head-right">
            <el-select
              v-model="selectedSavedStyleId"
              clearable
              filterable
              size="small"
              class="saved-style-select"
              placeholder="选择已有数据"
              :disabled="!savedStyleList.length"
              @visible-change="handleSavedStyleDropdownVisibleChange"
              @change="handleSavedStyleChange"
            >
              <el-option
                v-for="item in savedStyleList"
                :key="item.id"
                :label="item.name || '未命名新款'"
                :value="item.id"
              >
                <div class="saved-style-option">
                  <div class="saved-style-option-main">
                    <div class="saved-style-option-name">{{ item.name || '未命名新款' }}</div>
                    <div class="saved-style-option-meta">
                      {{ formatSavedStyleTime(item.createdAt) }}
                    </div>
                  </div>
                  <button
                    type="button"
                    class="saved-style-option-delete"
                    title="删除该条已有数据"
                    @mousedown.stop.prevent
                    @click.stop.prevent="handleSavedStyleDelete(item)"
                  >
                    <el-icon><Delete /></el-icon>
                  </button>
                </div>
              </el-option>
            </el-select>
          </div>
        </div>

        <div class="detail-result-body">
          <el-form label-position="top" class="detail-result-form">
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
                    v-if="tab.name === 'backgroundPrompt'"
                    class="detail-selected-prompt"
                    :class="{ 'detail-selected-prompt--ready': Boolean(backgroundPrompt.trim()) }"
                  >
                    <div class="detail-selected-prompt-status">
                      {{ backgroundPrompt.trim() ? '已生成' : '未生成' }}
                    </div>
                    <div class="detail-selected-prompt-text">
                      {{ backgroundPrompt.trim() || '点击后上传背景图并提取背景词' }}
                    </div>
                  </div>
                  <div
                    v-else-if="getDetailSelectedPreviewImage(tab.name)"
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
                  <div
                    v-else-if="isDetailManualUploadLoading(tab.name)"
                    class="detail-selected-preview detail-selected-preview--empty detail-selected-preview--loading"
                  >
                    <span class="detail-selected-upload-spinner"></span>
                    <span>上传中</span>
                  </div>
                  <el-upload
                    v-else-if="tab.name !== 'backgroundPrompt'"
                    class="detail-selected-preview detail-selected-upload"
                    :auto-upload="false"
                    accept="image/*"
                    :show-file-list="false"
                    :disabled="isDetailManualUploadLoading(tab.name)"
                    :on-change="file => handleDetailManualUpload(tab.name, file)"
                  >
                    <div class="detail-selected-upload-body">
                      <el-icon><Picture /></el-icon>
                      <span>未选中</span>
                      <span class="detail-selected-upload-hint">点击上传</span>
                    </div>
                  </el-upload>
                  <div v-else class="detail-selected-preview detail-selected-preview--empty">
                    <el-icon><Picture /></el-icon>
                    <span>未选中</span>
                  </div>
                  <div v-if="tab.name !== 'backgroundPrompt'" class="detail-selected-card-actions">
                    <el-button
                      size="small"
                      class="detail-selected-card-btn"
                      :type="isSelectedTabFullyIncluded(tab.name) ? 'success' : 'primary'"
                      :plain="!isSelectedTabFullyIncluded(tab.name)"
                      :disabled="!getDetailSelectionList(tab.name).length"
                      @click.stop="toggleSelectedTabForDetail(tab.name)"
                    >
                      {{ getSelectedTabActionText(tab.name) }}
                    </el-button>
                  </div>
                </div>
              </div>

              <keep-alive>
                <BackgroundPrompt
                  v-if="activeDetailTab === 'backgroundPrompt'"
                  key="backgroundPrompt"
                  v-model="backgroundPrompt"
                />
                <component
                  v-else
                  :is="activeDetailComponent"
                  ref="activeDetailComponentRef"
                  mode="manual"
                  :key="activeDetailTab"
                  v-bind="activeDetailProps"
                  @selection-change="handleDetailSelectionChange(activeDetailTab, $event)"
                />
              </keep-alive>
            </div>
          </el-form>
        </div>
      </el-card>

      <el-card shadow="never" class="result-panel">
        <div class="result-head">
          <div class="result-head-left">
            <span class="panel-title">自动化生图</span>
          </div>
        </div>

        <div class="product-shot-auto-body">
          <ProductShotAutomation
            :selected-assets="selectedAssets"
            :background-prompt="backgroundPrompt"
            :model="selectedDetailModel"
            :selected-image-ids="selectedAutoImageIds"
            @selection-change="handleAutoShotSelectionChange"
          />
        </div>
      </el-card>

      <FinalImageConfirmation
        :materials="detailMaterialList"
        :downloading="isDownloadingFinalImages"
        @preview="handleFinalImagePreview"
        @remove="handleFinalImageRemove"
        @download="downloadFinalImagesZip"
      />
    </div>

    <el-image-viewer
      v-if="previewVisible"
      :url-list="previewUrlList"
      :initial-index="previewIndex"
      @close="previewVisible = false"
    />
  </div>
</template>

<script setup>
defineOptions({ name: 'DesignProductShot' })

import { computed, nextTick, onActivated, onMounted, reactive, ref, watch } from 'vue'
import JSZip from 'jszip'
import { ElMessage, ElMessageBox } from 'element-plus'
import { IMAGE_MODELS } from '@/api/imageStudio'
import { Delete, Picture } from '@element-plus/icons-vue'
import { useAuthStore } from '@/store/auth'
import BackgroundPrompt from './components/background-prompt.vue'
import FinalImageConfirmation from './workflows/components/final-image-confirmation.vue'
import FootModel3d from './components/foot-model-3d.vue'
import Horizon3d from './components/horizon-3d.vue'
import HorizonLayout from './components/horizon-layout.vue'
import ProductShotAutomation from './components/product-shot-automation.vue'
import Sock3d from './components/sock-3d.vue'
import SockBox from './components/sock-box.vue'

const DEFAULT_DETAIL_MODEL = 'poloai:gemini-3.1-flash-image-preview'
const DEFAULT_DETAIL_RESOLUTION = '2k'
const SAVED_STYLE_STORAGE_KEY = 'design_style_launch_saved_styles'
const MULTI_SELECT_TAB_NAMES = new Set(['horizon3d'])
const DETAIL_IMAGE_MAX_EDGE = 32767
const DETAIL_SELECTED_SOURCE_PREFIX = 'detail-tab:'

const authStore = useAuthStore()
const selectedFrontImage = ref(null)
const backgroundPrompt = ref('')
const savedStyleList = ref([])
const selectedSavedStyleId = ref('')
const selectedDetailModel = ref(DEFAULT_DETAIL_MODEL)
const previewVisible = ref(false)
const previewUrlList = ref([])
const previewIndex = ref(0)
const detailMaterialList = ref([])
const detailBackgroundColor = ref('#FFFFFF')
const isExportingDetailImage = ref(false)
const isDownloadingFinalImages = ref(false)
const activeDetailComponentRef = ref(null)

const detailTabList = [
  { name: 'horizonLayout', label: '齐色平铺图', component: HorizonLayout },
  { name: 'sockBox', label: '袜子盒装图', component: SockBox },
  { name: 'sock3d', label: '袜子3D图', component: Sock3d },
  { name: 'horizon3d', label: '齐色3D图', component: Horizon3d },
  { name: 'footModel3d', label: '双脚袜子3D图', component: FootModel3d },
  { name: 'backgroundPrompt', label: '背景词' },
]

const activeDetailTab = ref(detailTabList[0].name)
const detailSelectedImages = reactive(
  detailTabList.reduce((acc, tab) => {
    acc[tab.name] = null
    return acc
  }, {})
)
const detailRestoredSelections = reactive(
  detailTabList.reduce((acc, tab) => {
    acc[tab.name] = null
    return acc
  }, {})
)
const detailRestoreVersion = ref(0)
const detailManualUploadLoading = reactive(
  detailTabList.reduce((acc, tab) => {
    acc[tab.name] = false
    return acc
  }, {})
)

const isAdmin = computed(() =>
  authStore.roles?.includes('admin') || authStore.roles?.includes('editor-preview')
)
const isPreviewer = computed(() =>
  authStore.roles?.includes('editor-preview')
)
const availableDetailModels = computed(() =>
  IMAGE_MODELS.filter(model => !model.lab || isAdmin.value || isPreviewer.value)
)
const currentDetailModel = computed(() =>
  availableDetailModels.value.find(model => model.id === selectedDetailModel.value) || null
)
const activeDetailComponent = computed(() =>
  detailTabList.find(tab => tab.name === activeDetailTab.value)?.component || HorizonLayout
)
const selectedAssets = computed(() => ({
  base: selectedFrontImage.value,
  horizonLayout: detailSelectedImages.horizonLayout,
  sockBox: detailSelectedImages.sockBox,
  sock3d: detailSelectedImages.sock3d,
  horizon3d: detailSelectedImages.horizon3d,
  footModel3d: detailSelectedImages.footModel3d,
}))
const selectedAutoImageIds = computed(() =>
  detailMaterialList.value
    .filter(item => !isSelectedTabSource(item.sourceKey))
    .map(item => item.id)
    .filter(Boolean)
)
const detailBackgroundColorText = computed(() =>
  sanitizeDetailBackgroundColor(detailBackgroundColor.value).toUpperCase()
)
const selectedTabDetailSignature = computed(() =>
  detailTabList
    .filter(tab => tab.name !== 'backgroundPrompt')
    .map(tab =>
      buildSelectedTabDetailMaterials(tab.name)
        .map(item => `${item.detailKey}:${item.url}`)
        .join(',')
    )
    .join('|')
)

const activeDetailProps = computed(() => {
  const props = {
    selectedAssets: selectedAssets.value,
    model: selectedDetailModel.value,
    resolution: DEFAULT_DETAIL_RESOLUTION,
    restoredSelection: detailRestoredSelections[activeDetailTab.value],
    restoreVersion: detailRestoreVersion.value,
    canUploadManually: true,
    showManualUploadCard: false,
  }

  if (['horizonLayout', 'sockBox', 'sock3d'].includes(activeDetailTab.value)) {
    props.mode = 'manual'
  }

  return props
})

function buildDetailKey(sourceKey, imageKey) {
  if (!imageKey) return ''
  return `${sourceKey}:${imageKey}`
}

function buildSelectedTabSourceKey(tabName) {
  return `${DETAIL_SELECTED_SOURCE_PREFIX}${tabName}`
}

function isSelectedTabSource(sourceKey) {
  return String(sourceKey || '').startsWith(DETAIL_SELECTED_SOURCE_PREFIX)
}

function sanitizeDetailBackgroundColor(value) {
  const normalized = String(value || '').trim()
  if (/^#[0-9a-fA-F]{6}$/.test(normalized)) return normalized
  if (/^#[0-9a-fA-F]{3}$/.test(normalized)) {
    return `#${normalized.slice(1).split('').map(char => `${char}${char}`).join('')}`
  }
  return '#FFFFFF'
}

function buildDetailMaterial(image, sourceKey, sourceTitle) {
  if (!image?.url) return null

  const imageKey = image.id || image.url
  return {
    detailKey: buildDetailKey(sourceKey, imageKey),
    id: imageKey,
    url: image.url,
    ossPath: image.ossPath || null,
    mimeType: image.mimeType || null,
    description: image.description || '',
    variantIndex: image.variantIndex ?? null,
    sourceKey,
    sourceTitle,
  }
}

function normalizeDetailMaterial(item) {
  if (!item?.url) return null

  const sourceKey = String(item.sourceKey || 'detail-material')
  const sourceTitle = String(item.sourceTitle || '详情图素材')
  return {
    detailKey: item.detailKey || buildDetailKey(sourceKey, item.id || item.url),
    id: item.id || item.url,
    url: item.url,
    ossPath: item.ossPath || null,
    mimeType: item.mimeType || null,
    description: item.description || '',
    variantIndex: item.variantIndex ?? null,
    sourceKey,
    sourceTitle,
  }
}

function dedupeDetailMaterials(list = []) {
  const seen = new Set()

  return list.reduce((acc, item) => {
    const normalized = normalizeDetailMaterial(item)
    if (!normalized?.detailKey || seen.has(normalized.detailKey)) return acc
    seen.add(normalized.detailKey)
    acc.push(normalized)
    return acc
  }, [])
}

function getDetailTabMeta(tabName) {
  return detailTabList.find(tab => tab.name === tabName) || null
}

function buildSelectedTabDetailMaterials(tabName) {
  const tab = getDetailTabMeta(tabName)
  if (!tab || tab.name === 'backgroundPrompt') return []

  return getDetailSelectionList(tabName)
    .map(image => buildDetailMaterial(image, buildSelectedTabSourceKey(tabName), tab.label))
    .filter(Boolean)
}

function getSelectedTabIncludedCount(tabName) {
  const selectedItems = buildSelectedTabDetailMaterials(tabName)
  if (!selectedItems.length) return 0

  const selectedKeySet = new Set(selectedItems.map(item => item.detailKey))
  return detailMaterialList.value.filter(item => selectedKeySet.has(item.detailKey)).length
}

function isSelectedTabFullyIncluded(tabName) {
  const selectedItems = buildSelectedTabDetailMaterials(tabName)
  return Boolean(selectedItems.length && getSelectedTabIncludedCount(tabName) === selectedItems.length)
}

function getSelectedTabActionText(tabName) {
  const selectedCount = buildSelectedTabDetailMaterials(tabName).length
  const includedCount = getSelectedTabIncludedCount(tabName)

  if (!selectedCount) return '未选中'
  if (!includedCount) return selectedCount > 1 ? `选择 ${selectedCount} 张图` : '选中图片'
  if (includedCount === selectedCount) {
    return selectedCount > 1 ? `已选中 ${selectedCount} 张` : '已选中'
  }
  return `补齐剩余 ${selectedCount - includedCount} 张`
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

function isDetailManualUploadLoading(tabName) {
  return Boolean(detailManualUploadLoading[tabName])
}

function normalizePreviewList(listRef) {
  if (Array.isArray(listRef)) return listRef.filter(item => item?.url)
  return []
}

function getPreviewIdentity(item) {
  return item?.detailKey || item?.id || item?.url || ''
}

function openPreview(img, listRef = []) {
  const list = normalizePreviewList(listRef)
  if (!img?.url || !list.length) return
  previewUrlList.value = list.map(item => item.url)
  previewIndex.value = Math.max(
    list.findIndex(item => getPreviewIdentity(item) === getPreviewIdentity(img)),
    0
  )
  previewVisible.value = true
}

function openDetailSelectedPreview(selection) {
  const list = normalizePreviewList(
    Array.isArray(selection) ? selection.filter(Boolean) : (selection ? [selection] : [])
  )
  if (!list.length) return
  previewUrlList.value = list.map(item => item.url)
  previewIndex.value = 0
  previewVisible.value = true
}

async function handleDetailManualUpload(tabName, file) {
  if (!tabName || tabName === 'backgroundPrompt' || !file?.raw) return
  if (detailManualUploadLoading[tabName]) return

  detailManualUploadLoading[tabName] = true

  try {
    if (activeDetailTab.value !== tabName) {
      activeDetailTab.value = tabName
    }

    await nextTick()

    const uploadManualResult = activeDetailComponentRef.value?.uploadManualResult
    if (typeof uploadManualResult !== 'function') {
      ElMessage.error('当前模块暂不支持手动上传')
      return
    }

    await uploadManualResult(file, { autoSelect: true })
  } finally {
    detailManualUploadLoading[tabName] = false
  }
}

function handleDetailSelectionChange(tabName, image) {
  if (!tabName) return
  if (Array.isArray(image)) {
    detailSelectedImages[tabName] = image.length ? image : null
    return
  }
  detailSelectedImages[tabName] = image || null
}

function toggleSelectedTabForDetail(tabName) {
  const selectedItems = buildSelectedTabDetailMaterials(tabName)

  if (!selectedItems.length) {
    ElMessage.warning('请先在当前模块选中至少一张图片')
    return
  }

  const selectedKeySet = new Set(selectedItems.map(item => item.detailKey))

  if (isSelectedTabFullyIncluded(tabName)) {
    detailMaterialList.value = detailMaterialList.value.filter(
      item => !selectedKeySet.has(item.detailKey)
    )
    return
  }

  detailMaterialList.value = dedupeDetailMaterials([
    ...detailMaterialList.value,
    ...selectedItems,
  ])
}

function handleAutoShotSelectionChange(nextSelectedList) {
  const normalizedSelectedList = dedupeDetailMaterials(
    Array.isArray(nextSelectedList) ? nextSelectedList : []
  )
  const selectedKeySet = new Set(normalizedSelectedList.map(item => item.detailKey))
  const retainedItems = detailMaterialList.value.filter(item =>
    isSelectedTabSource(item.sourceKey) || selectedKeySet.has(item.detailKey)
  )
  const retainedKeySet = new Set(retainedItems.map(item => item.detailKey))
  const appendedItems = normalizedSelectedList.filter(item => !retainedKeySet.has(item.detailKey))

  detailMaterialList.value = dedupeDetailMaterials([
    ...retainedItems,
    ...appendedItems,
  ])
}

function removeDetailMaterial(detailKey) {
  detailMaterialList.value = detailMaterialList.value.filter(item => item.detailKey !== detailKey)
}

function clearDetailMaterials() {
  detailMaterialList.value = []
}

function handleFinalImagePreview(payload) {
  const material = payload?.material || null
  const list = Array.isArray(payload?.list) ? payload.list : detailMaterialList.value
  if (!material?.url) return
  openPreview(material, list)
}

function handleFinalImageRemove(material) {
  if (!material?.detailKey) return
  removeDetailMaterial(material.detailKey)
}

function syncSelectedTabDetailMaterials() {
  const selectedTabMaterialMap = new Map(
    detailTabList
      .filter(tab => tab.name !== 'backgroundPrompt')
      .flatMap(tab => buildSelectedTabDetailMaterials(tab.name))
      .map(item => [item.detailKey, item])
  )

  detailMaterialList.value = dedupeDetailMaterials(
    detailMaterialList.value.flatMap(item => {
      if (!isSelectedTabSource(item.sourceKey)) {
        return [item]
      }

      const nextSelectedItem = selectedTabMaterialMap.get(item.detailKey)
      if (nextSelectedItem) {
        return [nextSelectedItem]
      }

      return []
    })
  )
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

function writeSavedStylesToStorage(list) {
  localStorage.setItem(
    SAVED_STYLE_STORAGE_KEY,
    JSON.stringify(Array.isArray(list) ? list : [])
  )
}

function normalizeSavedImage(image) {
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

function clearDetailSelections() {
  detailTabList.forEach(tab => {
    detailSelectedImages[tab.name] = null
    detailRestoredSelections[tab.name] = null
  })
}

async function resetSavedStyleState() {
  clearDetailSelections()
  selectedFrontImage.value = null
  backgroundPrompt.value = ''
  await nextTick()
  detailRestoreVersion.value += 1
}

function loadSavedStyles() {
  savedStyleList.value = readSavedStylesFromStorage()

  if (
    selectedSavedStyleId.value &&
    !savedStyleList.value.some(item => item.id === selectedSavedStyleId.value)
  ) {
    selectedSavedStyleId.value = ''
  }
}

async function applySavedStyle(record) {
  clearDetailSelections()

  selectedFrontImage.value = normalizeSavedImage(record?.blueprint)
  backgroundPrompt.value = String(record?.backgroundPrompt || '').trim()

  const detailSelectionMap = new Map(
    (Array.isArray(record?.detailSelections) ? record.detailSelections : [])
      .map(item => [item?.name, Array.isArray(item?.images) ? item.images : []])
  )

  detailTabList.forEach(tab => {
    if (tab.name === 'backgroundPrompt') {
      const promptImages = detailSelectionMap.get(tab.name) || []
      const promptText = record?.backgroundPrompt
        || promptImages.find(item => typeof item?.text === 'string')?.text
        || ''
      backgroundPrompt.value = String(promptText || '').trim()
      return
    }

    const normalizedImages = (detailSelectionMap.get(tab.name) || [])
      .map(normalizeSavedImage)
      .filter(Boolean)

    if (!normalizedImages.length) {
      detailSelectedImages[tab.name] = null
      detailRestoredSelections[tab.name] = null
      return
    }

    const restoredSelection = MULTI_SELECT_TAB_NAMES.has(tab.name)
      ? normalizedImages
      : normalizedImages[0]

    detailSelectedImages[tab.name] = restoredSelection
    detailRestoredSelections[tab.name] = restoredSelection
  })

  await nextTick()
  detailRestoreVersion.value += 1
}

async function handleSavedStyleChange(styleId) {
  if (!styleId) {
    await resetSavedStyleState()
    return
  }
  const target = savedStyleList.value.find(item => item.id === styleId)
  if (!target) return
  await applySavedStyle(target)
}

function handleSavedStyleDropdownVisibleChange(visible) {
  if (visible) {
    loadSavedStyles()
  }
}

async function handleSavedStyleDelete(item) {
  if (!item?.id) return

  const styleName = String(item.name || '未命名新款').trim() || '未命名新款'

  try {
    await ElMessageBox.confirm(
      `删除后将无法恢复，确认删除“${styleName}”吗？`,
      '删除已有数据',
      {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消',
      }
    )
  } catch {
    return
  }

  try {
    const nextSavedStyles = readSavedStylesFromStorage()
      .filter(record => record?.id !== item.id)

    writeSavedStylesToStorage(nextSavedStyles)
    savedStyleList.value = nextSavedStyles

    if (selectedSavedStyleId.value === item.id) {
      selectedSavedStyleId.value = ''
      await resetSavedStyleState()
    }

    ElMessage.success('已删除该条已有数据')
  } catch (err) {
    ElMessage.error(err.message || '删除失败，请稍后重试')
  }
}

function formatSavedStyleTime(value) {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return String(value).replace('T', ' ').slice(0, 16)
  }

  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function sanitizeFileName(value, fallback = '图片') {
  const sanitized = String(value || '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')

  return sanitized || fallback
}

function getImageExtension(image, blob) {
  const mimeExt = blob?.type?.split('/')[1] || image?.mimeType?.split('/')[1]
  if (mimeExt) {
    return mimeExt === 'jpeg' ? 'jpg' : mimeExt
  }

  try {
    const url = new URL(image.url)
    const matched = url.pathname.match(/\.([a-zA-Z0-9]+)$/)
    if (matched?.[1]) {
      return matched[1].toLowerCase()
    }
  } catch {
    // ignore invalid URL parsing and use fallback extension
  }

  return 'png'
}

function getDetailMaterialSourceGroup(item) {
  return isSelectedTabSource(item?.sourceKey) ? '前置图确认' : '自动化生图'
}

function buildFinalImageZipEntryName(item, index) {
  const order = String(index + 1).padStart(2, '0')
  const sourceGroup = sanitizeFileName(getDetailMaterialSourceGroup(item), '详情图')
  const sourceModule = sanitizeFileName(item?.sourceTitle || '详情图素材', '详情图素材')
  const variantPart = item?.variantIndex != null
    ? `变体${item.variantIndex}`
    : `图片${order}`

  return `${order}-${sourceGroup}-${sourceModule}-${variantPart}`
}

async function loadDetailMaterialImage(item) {
  let objectUrl = ''

  try {
    const response = await fetch(item.url)
    if (!response.ok) {
      throw new Error(`${item.sourceTitle} 下载失败`)
    }

    const blob = await response.blob()
    objectUrl = URL.createObjectURL(blob)

    const image = await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error(`${item.sourceTitle} 解析失败`))
      img.src = objectUrl
    })

    const width = image.naturalWidth || image.width
    const height = image.naturalHeight || image.height

    if (!width || !height) {
      throw new Error(`${item.sourceTitle} 尺寸无效`)
    }

    return {
      img: image,
      width,
      height,
      cleanup() {
        URL.revokeObjectURL(objectUrl)
      },
    }
  } catch (error) {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl)
    }
    throw error
  }
}

function canvasToBlob(canvas, type = 'image/png') {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) {
        resolve(blob)
        return
      }
      reject(new Error('详情图导出失败'))
    }, type)
  })
}

function triggerBlobDownload(blob, fileName) {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

function buildDetailImageFileName() {
  const now = new Date()
  const timestamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('')

  return `详情图-${timestamp}.png`
}

function buildFinalImageZipFileName() {
  const now = new Date()
  const timestamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('')

  return `最终图片确认-${timestamp}.zip`
}

async function downloadFinalImagesZip() {
  if (!detailMaterialList.value.length) {
    ElMessage.warning('请先加入至少一张图片')
    return
  }

  if (isDownloadingFinalImages.value) return

  isDownloadingFinalImages.value = true

  try {
    const zip = new JSZip()

    await Promise.all(detailMaterialList.value.map(async (item, index) => {
      const response = await fetch(item.url)
      if (!response.ok) {
        throw new Error(`${item.sourceTitle || '详情图素材'} 下载失败`)
      }

      const blob = await response.blob()
      const ext = getImageExtension(item, blob)
      zip.file(`${buildFinalImageZipEntryName(item, index)}.${ext}`, blob)
    }))

    const zipBlob = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    })

    triggerBlobDownload(zipBlob, buildFinalImageZipFileName())
    ElMessage.success(`已打包 ${detailMaterialList.value.length} 张图片`)
  } catch (err) {
    ElMessage.error(err.message || '打包下载失败，请稍后重试')
  } finally {
    isDownloadingFinalImages.value = false
  }
}

async function exportDetailImage() {
  if (!detailMaterialList.value.length) {
    ElMessage.warning('请先加入至少一张详情图素材')
    return
  }

  if (isExportingDetailImage.value) return

  isExportingDetailImage.value = true
  const loadedImages = []

  try {
    for (const item of detailMaterialList.value) {
      loadedImages.push(await loadDetailMaterialImage(item))
    }

    let canvasWidth = loadedImages.reduce((max, item) => Math.max(max, item.width), 0)
    let layoutItems = loadedImages.map(item => ({
      ...item,
      drawWidth: canvasWidth,
      drawHeight: Math.max(1, Math.round(item.height * (canvasWidth / item.width))),
    }))
    let canvasHeight = layoutItems.reduce((sum, item) => sum + item.drawHeight, 0)
    const scaleFactor = Math.min(
      canvasWidth > DETAIL_IMAGE_MAX_EDGE ? DETAIL_IMAGE_MAX_EDGE / canvasWidth : 1,
      canvasHeight > DETAIL_IMAGE_MAX_EDGE ? DETAIL_IMAGE_MAX_EDGE / canvasHeight : 1,
      1
    )

    if (scaleFactor < 1) {
      canvasWidth = Math.max(1, Math.floor(canvasWidth * scaleFactor))
      layoutItems = layoutItems.map(item => ({
        ...item,
        drawWidth: Math.max(1, Math.floor(item.drawWidth * scaleFactor)),
        drawHeight: Math.max(1, Math.floor(item.drawHeight * scaleFactor)),
      }))
      canvasHeight = layoutItems.reduce((sum, item) => sum + item.drawHeight, 0)
    }

    const canvas = document.createElement('canvas')
    canvas.width = canvasWidth
    canvas.height = canvasHeight

    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('当前环境不支持图片导出')
    }

    context.fillStyle = sanitizeDetailBackgroundColor(detailBackgroundColor.value)
    context.fillRect(0, 0, canvas.width, canvas.height)

    let offsetY = 0
    layoutItems.forEach(item => {
      context.drawImage(item.img, 0, offsetY, item.drawWidth, item.drawHeight)
      offsetY += item.drawHeight
    })

    const blob = await canvasToBlob(canvas)
    triggerBlobDownload(blob, buildDetailImageFileName())

    ElMessage.success(
      scaleFactor < 1
        ? '详情图已导出，长图尺寸过大时已自动缩放'
        : '详情图已导出'
    )
  } catch (err) {
    ElMessage.error(err.message || '详情图导出失败，请稍后重试')
  } finally {
    loadedImages.forEach(item => item.cleanup?.())
    isExportingDetailImage.value = false
  }
}

watch(selectedTabDetailSignature, () => {
  syncSelectedTabDetailMaterials()
})

watch(availableDetailModels, models => {
  if (!models.length) return
  if (!models.some(model => model.id === selectedDetailModel.value)) {
    selectedDetailModel.value = models[0].id
  }
}, { immediate: true })

onMounted(() => {
  loadSavedStyles()
})

onActivated(() => {
  loadSavedStyles()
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
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  overflow: hidden;
}

.result-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  border-radius: var(--radius-lg);
  border: 1px solid var(--card-border);
}

.result-panel--detail {
  overflow: hidden;
}

.product-shot-auto-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 12px;
}

.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.result-head-left,
.result-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.saved-style-select {
  width: 220px;
  max-width: 100%;
}

.product-shot-model-picker {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.product-shot-model-label {
  font-size: 11px;
  color: var(--text-muted);
}

.product-shot-model-select {
  width: 320px;
  max-width: 100%;
}

.product-shot-model-tip {
  font-size: 11px;
  color: var(--text-muted);
  background: var(--page-bg);
  border-radius: var(--radius-sm);
  padding: 5px 8px;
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

.panel-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 16px;
  color: var(--text-primary);
}

.detail-result-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  margin-top: 16px;
  padding-right: 4px;
  padding-bottom: 24px;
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
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 12px;
  width: 100%;
}

.detail-selected-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  overflow: hidden;
  border-radius: var(--radius-md);
  border: 1px solid var(--card-border);
  background: var(--page-bg);
  cursor: pointer;
  transition: border-color var(--transition-base), box-shadow var(--transition-base);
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
  width: min(90px, 100%);
  aspect-ratio: 1 / 1;
  height: auto;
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

.detail-selected-preview--loading {
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.12), transparent 48%),
    linear-gradient(180deg, rgba(248, 250, 252, 0.96), rgba(241, 245, 249, 1));
  color: var(--brand-accent);
}

.detail-selected-upload {
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.12), transparent 48%),
    linear-gradient(180deg, rgba(248, 250, 252, 0.96), rgba(241, 245, 249, 1));
  cursor: pointer;
  transition: border-color var(--transition-base), box-shadow var(--transition-base), transform var(--transition-base);
}

.detail-selected-upload:hover {
  border-color: var(--brand-accent);
  box-shadow: var(--card-shadow-hover);
  transform: translateY(-1px);
}

.detail-selected-upload-body {
  width: 100%;
  height: 100%;
  padding: 10px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
  color: var(--text-placeholder);
  font-size: 11px;
}

.detail-selected-upload-body .el-icon {
  font-size: 18px;
}

.detail-selected-upload-hint {
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.12);
  color: var(--brand-accent);
  font-size: 10px;
  font-weight: 600;
  line-height: 1.2;
}

.detail-selected-upload-spinner {
  width: 16px;
  height: 16px;
  border-radius: 999px;
  border: 2px solid rgba(14, 165, 233, 0.18);
  border-top-color: var(--brand-accent);
  animation: detail-selected-upload-spin 0.8s linear infinite;
}

@keyframes detail-selected-upload-spin {
  to {
    transform: rotate(360deg);
  }
}

.detail-selected-prompt {
  width: min(90px, 100%);
  aspect-ratio: 1 / 1;
  height: auto;
  padding: 8px;
  border-radius: var(--radius-md);
  border: 1px solid rgba(148, 163, 184, 0.22);
  background:
    linear-gradient(160deg, rgba(14, 165, 233, 0.16) 0%, rgba(236, 72, 153, 0.12) 100%),
    #f8fafc;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
}

.detail-selected-prompt--ready {
  background:
    linear-gradient(160deg, rgba(16, 185, 129, 0.16) 0%, rgba(59, 130, 246, 0.14) 100%),
    #f8fafc;
}

.detail-selected-prompt-status {
  align-self: flex-start;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.08);
  color: var(--text-secondary);
  font-size: 10px;
  font-weight: 700;
  line-height: 1.2;
}

.detail-selected-prompt-text {
  color: var(--text-primary);
  font-size: 11px;
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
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

.detail-selected-card-actions {
  margin-top: auto;
}

.detail-selected-card-btn {
  width: 100%;
}

.saved-style-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 2px 0;
}

.saved-style-option-main {
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
}

.saved-style-option-name {
  font-size: 13px;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.saved-style-option-meta {
  font-size: 11px;
  color: var(--text-placeholder);
}

.saved-style-option-delete {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-placeholder);
  cursor: pointer;
  transform: translate(0, -18px);
  transition: background-color var(--transition-base), color var(--transition-base);
}

.saved-style-option-delete:hover {
  color: #dc2626;
  background: rgba(220, 38, 38, 0.08);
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

.detail-image-field--front {
  max-height: 260px;
}

.detail-image-field img {
  width: 100%;
  display: block;
  object-fit: cover;
}

.detail-front-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detail-front-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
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

.detail-result-body--workbench {
  padding-right: 0;
}

.detail-workbench {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 100%;
}

.detail-workbench-summary,
.detail-workbench-config,
.detail-material-panel {
  border: 1px solid var(--card-border);
  border-radius: var(--radius-md);
  background: var(--page-bg);
}

.detail-workbench-summary,
.detail-workbench-config {
  padding: 12px;
}

.detail-workbench-summary-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.detail-workbench-summary-text {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-muted);
}

.detail-workbench-config-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--text-secondary);
}

.detail-workbench-config-head strong {
  font-size: 13px;
  color: var(--text-primary);
}

.detail-workbench-config-body {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

.detail-color-value {
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 999px;
  border: 1px solid var(--card-border);
  background: #fff;
  font-size: 12px;
  color: var(--text-secondary);
}

.detail-color-swatch {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1px solid rgba(15, 23, 42, 0.12);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
}

.detail-material-panel {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.detail-material-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 100%;
  padding: 12px;
}

.detail-material-card {
  display: grid;
  grid-template-columns: auto 78px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border-radius: var(--radius-md);
  border: 1px solid var(--card-border);
  background: #fff;
}

.detail-material-rank {
  display: flex;
  align-items: center;
  gap: 10px;
}

.detail-sort-handle {
  width: 32px;
  height: 32px;
  border: 1px dashed var(--card-border);
  border-radius: 10px;
  background: var(--page-bg);
  color: var(--text-placeholder);
  font-size: 14px;
  letter-spacing: 1px;
  cursor: grab;
}

.detail-sort-handle:active {
  cursor: grabbing;
}

.detail-material-order {
  min-width: 18px;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-secondary);
  text-align: center;
}

.detail-material-thumb {
  width: 78px;
  height: 104px;
  overflow: hidden;
  border-radius: 12px;
  border: 1px solid var(--card-border);
  background: var(--page-bg);
  cursor: pointer;
}

.detail-material-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.detail-material-content {
  min-width: 0;
}

.detail-material-source {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--text-primary);
}

.detail-material-meta {
  margin-top: 4px;
  font-size: 11px;
  color: var(--text-placeholder);
}

.detail-material-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.detail-drag-ghost {
  opacity: 0.55;
}

.detail-drag-chosen {
  box-shadow: 0 12px 24px rgba(15, 23, 42, 0.12);
}

.detail-image-empty--workbench {
  min-height: 240px;
}

.detail-workbench-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.result-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 60px 0;
}

.result-empty--compact {
  min-height: 220px;
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-md);
  background: var(--page-bg);
  padding: 32px 20px;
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

@media (max-width: 992px) {
  .style-launch-page {
    padding: 16px;
    overflow-y: auto;
  }

  .launch-body {
    grid-template-columns: 1fr;
    overflow: visible;
  }

  .result-head {
    flex-direction: column;
    align-items: flex-start;
  }

  .result-head-right {
    width: 100%;
    justify-content: flex-start;
    flex-wrap: wrap;
  }

  .saved-style-select {
    width: 100%;
  }

  .product-shot-model-picker {
    width: 100%;
    align-items: stretch;
  }

  .product-shot-model-select {
    width: 100%;
  }

  .detail-selected-row {
    grid-template-columns: repeat(auto-fit, minmax(104px, 1fr));
  }

  .detail-front-actions,
  .detail-workbench-config-body,
  .detail-workbench-footer {
    align-items: stretch;
    flex-direction: column;
  }

  .detail-material-card {
    grid-template-columns: 1fr;
  }

  .detail-material-rank,
  .detail-material-actions {
    width: 100%;
    justify-content: space-between;
  }

  .detail-material-actions {
    flex-direction: row;
  }

  .detail-material-thumb {
    width: 100%;
    height: 180px;
  }
}
</style>
