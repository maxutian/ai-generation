<template>
  <div v-loading="loading" class="workflow-runtime-page">
    <el-card  shadow="never">
      <div class="workflow-runtime-head">
        <div class="workflow-runtime-title">
          <h2>{{ workflow.title || 'Workflow 运行时' }}</h2>
          <p>{{ workflow.description || '当前页面由模板配置自动渲染。' }}</p>
        </div>
  
        <div class="workflow-runtime-actions">
          <div class="workflow-runtime-quick-actions">
            <el-button plain :disabled="!currentTemplateId" @click="handleEditTemplate">
              编辑当前模板
            </el-button>
            <el-button plain @click="handleBackToMarketplace">
              返回模板广场
            </el-button>
          </div>
          <div class="product-shot-model-picker workflow-runtime-model-picker">
            <div class="product-shot-model-label">生图模型</div>
            <el-select
              v-model="selectedRuntimeModel"
              filterable
              class="product-shot-model-select"
              placeholder="选择生图模型"
            >
              <el-option
                v-for="model in availableRuntimeModels"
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
    </el-card>

    <div
      v-if="hasConfiguredModules"
      class="workflow-runtime-body"
      :class="{ 'workflow-runtime-body--single': preflightModules.length + automationModules.length <= 1 }"
    >
      <el-card v-if="preflightModules.length" shadow="never" class="result-panel workflow-runtime-column">
        <div class="result-head">
          <div class="result-head-left">
            <span class="panel-title">前置模块列</span>
          </div>
        </div>

        <div class="workflow-runtime-column-body">
          <PreflightWorkbench
            :modules="workflow.modules"
            :model="selectedRuntimeModel"
            :readonly="false"
            @add-to-confirmation="handlePreflightConfirmationAdd"
            @runtime-state-change="handlePreflightRuntimeStateChange"
          />
        </div>
      </el-card>

      <el-card v-if="automationModules.length" shadow="never" class="result-panel workflow-runtime-column">
        <div class="result-head">
          <div class="result-head-left">
            <span class="panel-title">自动化模块列</span>
          </div>
        </div>

        <div class="workflow-runtime-column-body">
          <AutomationWorkbench
            :modules="workflow.modules"
            :model="selectedRuntimeModel"
            :preflight-runtime-state="preflightRuntimeState"
            :selected-image-ids="selectedAutomationImageIds"
            :readonly="false"
            @selection-change="handleAutomationSelectionChange"
          />
        </div>
      </el-card>

      <FinalImageConfirmation
        class="workflow-runtime-confirm-card"
        title="确认选图列"
        :materials="detailMaterialList"
        :empty-text="confirmationEmptyText"
        :downloading="isDownloadingFinalImages"
        @preview="handleFinalImagePreview"
        @remove="handleFinalImageRemove"
        @download="downloadFinalImagesZip"
      />
    </div>

    <el-empty
      v-else
      description="当前模板还没有启用的模块，先去编辑器配置前置列或自动化列。"
    />

    <el-image-viewer
      v-if="previewVisible"
      :url-list="previewUrlList"
      :initial-index="previewIndex"
      @close="previewVisible = false"
    />
  </div>
</template>

<script setup>
import JSZip from 'jszip'
import { computed, onActivated, onDeactivated, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

import { IMAGE_MODELS } from '@/api/imageStudio'
import { getAiTemplate } from '@/api/aiTemplate'
import { useAuthStore } from '@/store/auth'
import FinalImageConfirmation from './components/final-image-confirmation.vue'
import AutomationWorkbench from './components/automation-workbench.vue'
import PreflightWorkbench from './components/preflight-workbench/index.vue'
import {
  buildWorkflowConfirmationMaterial,
  normalizeWorkflowConfirmationMaterial,
  normalizeWorkflowImageAssetList,
} from './utils/workflow-runtime-utils'
import {
  buildWorkflowTemplateTabTitle,
  buildEmptyWorkflowDefinition,
  normalizeAiTemplateRecord,
  normalizeTemplateId,
  normalizeWorkflowDefinition,
} from './utils/workflow-template-utils'

defineOptions({ name: 'WorkflowRuntimePage' })

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const loading = ref(false)
const workflow = ref(buildEmptyWorkflowDefinition())
const currentTemplateId = ref(null)
const loadedTemplateId = ref(null)
const loadingTemplateId = ref(null)
const selectedRuntimeModel = ref('poloai:gemini-3.1-flash-image-preview')
const preflightRuntimeState = ref({})
const selectedAutomationImageIds = ref([])
const detailMaterialList = ref([])
const isDownloadingFinalImages = ref(false)
const previewVisible = ref(false)
const previewUrlList = ref([])
const previewIndex = ref(0)
const routeInstanceFullPath = route.fullPath
const isRouteInstanceActive = ref(true)

const preflightModules = computed(() =>
  workflow.value.modules.filter(isPreflightModule).filter(module => module.enabled !== false),
)

const automationModules = computed(() =>
  workflow.value.modules.filter(isAutomationModule).filter(module => module.enabled !== false),
)

const confirmationModules = computed(() =>
  automationModules.value.filter(module => module.result?.includeInFinalConfirmation !== false),
)

const hasConfiguredModules = computed(() =>
  preflightModules.value.length > 0 || automationModules.value.length > 0,
)

const isAdmin = computed(() =>
  authStore.roles?.includes('admin') || authStore.roles?.includes('editor-preview'),
)

const isPreviewer = computed(() =>
  authStore.roles?.includes('editor-preview'),
)

const availableRuntimeModels = computed(() =>
  IMAGE_MODELS.filter(model => !model.lab || isAdmin.value || isPreviewer.value),
)

const confirmationEmptyText = computed(() => {
  if (!preflightModules.value.length && !automationModules.value.length) {
    return '当前还没有可汇总结果的模块，确认列会在加入结果后展示在这里。'
  }

  if (!confirmationModules.value.length && preflightModules.value.length) {
    return '可先从前置模块列加入图片到确认列，自动化结果则按模块配置决定是否可汇总。'
  }

  return '前置模块与自动化模块加入的结果会汇总到这里，可继续预览、移除和打包下载。'
})

function isPreflightModule(module) {
  return module.type === 'preflight'
}

function isAutomationModule(module) {
  return module.type === 'automation'
}

function handlePreflightRuntimeStateChange(state) {
  preflightRuntimeState.value = state
  syncPreflightConfirmationMaterials(state)
}

function normalizeConfirmationMaterialList(list) {
  if (!Array.isArray(list)) return []

  return list.reduce((acc, item) => {
    const normalized = normalizeWorkflowConfirmationMaterial(item)
    if (normalized) {
      acc.push(normalized)
    }
    return acc
  }, [])
}

function dedupeConfirmationMaterials(list = []) {
  const seen = new Set()

  return normalizeConfirmationMaterialList(list).reduce((acc, item) => {
    if (!item.detailKey || seen.has(item.detailKey)) return acc
    seen.add(item.detailKey)
    acc.push(item)
    return acc
  }, [])
}

function handleAutomationSelectionChange(nextSelectedList) {
  const normalizedSelectedList = dedupeConfirmationMaterials(nextSelectedList)
  const selectedKeySet = new Set(normalizedSelectedList.map(item => item.detailKey))
  const retainedItems = detailMaterialList.value.filter(item => selectedKeySet.has(item.detailKey))
  const retainedKeySet = new Set(retainedItems.map(item => item.detailKey))
  const appendedItems = normalizedSelectedList.filter(item => !retainedKeySet.has(item.detailKey))

  selectedAutomationImageIds.value = normalizedSelectedList
    .map(item => item.id)
    .filter(Boolean)
  detailMaterialList.value = dedupeConfirmationMaterials([
    ...retainedItems,
    ...appendedItems,
  ])
}

function isPreflightConfirmationSource(sourceKey) {
  return String(sourceKey || '').startsWith('workflow-preflight:')
}

function buildAvailablePreflightConfirmationMaterials(state) {
  return preflightModules.value.flatMap(module =>
    normalizeWorkflowImageAssetList(state[module.id]?.outputImages).reduce((acc, image, index) => {
      const material = buildWorkflowConfirmationMaterial(image, {
        sourceKey: `workflow-preflight:${module.id}`,
        sourceTitle: module.title,
        variantIndex: image.variantIndex ?? index + 1,
      })

      if (material) {
        acc.push(material)
      }

      return acc
    }, []),
  )
}

function syncPreflightConfirmationMaterials(state) {
  const availableMaterialMap = new Map(
    buildAvailablePreflightConfirmationMaterials(state).map(item => [item.detailKey, item]),
  )

  detailMaterialList.value = dedupeConfirmationMaterials(
    detailMaterialList.value.flatMap(item => {
      if (!isPreflightConfirmationSource(item.sourceKey)) {
        return [item]
      }

      const nextItem = availableMaterialMap.get(item.detailKey)
      return nextItem ? [nextItem] : []
    }),
  )
}

function handlePreflightConfirmationAdd(nextSelectedList) {
  const normalizedSelectedList = dedupeConfirmationMaterials(nextSelectedList)
  detailMaterialList.value = dedupeConfirmationMaterials([
    ...detailMaterialList.value,
    ...normalizedSelectedList,
  ])
}

function removeDetailMaterial(detailKey) {
  detailMaterialList.value = detailMaterialList.value.filter(item => item.detailKey !== detailKey)
}

function normalizePreviewList(listRef = []) {
  return Array.isArray(listRef) ? listRef.filter(item => item?.url) : []
}

function getPreviewIdentity(item) {
  return item?.detailKey || item?.id || item?.url || ''
}

function openPreview(material, listRef = []) {
  const list = normalizePreviewList(listRef)
  if (!material?.url || !list.length) return

  previewUrlList.value = list.map(item => item.url)
  previewIndex.value = Math.max(
    list.findIndex(item => getPreviewIdentity(item) === getPreviewIdentity(material)),
    0,
  )
  previewVisible.value = true
}

function handleFinalImagePreview(payload = {}) {
  const material = payload?.material || null
  const list = Array.isArray(payload?.list) ? payload.list : detailMaterialList.value
  if (!material?.url) return

  openPreview(material, list)
}

function handleFinalImageRemove(material) {
  if (!material?.detailKey) return

  removeDetailMaterial(material.detailKey)
  if (material.id) {
    selectedAutomationImageIds.value = selectedAutomationImageIds.value.filter(id => id !== material.id)
  }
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
    const url = new URL(String(image.url || ''))
    const matched = url.pathname.match(/\.([a-zA-Z0-9]+)$/)
    if (matched?.[1]) {
      return matched[1].toLowerCase()
    }
  } catch {
    // ignore invalid URL parsing and use fallback extension
  }

  return 'png'
}

function getConfirmationSourceGroup(item) {
  if (String(item?.sourceKey || '').startsWith('workflow-preflight:')) {
    return '前置模块'
  }

  return String(item?.sourceKey || '').startsWith('workflow-automation:')
    ? '自动化生图'
    : '确认图片'
}

function buildFinalImageZipEntryName(item, index) {
  const order = String(index + 1).padStart(2, '0')
  const sourceGroup = sanitizeFileName(getConfirmationSourceGroup(item), '确认图片')
  const sourceModule = sanitizeFileName(item.sourceTitle || '自动化结果', '自动化结果')
  const variantPart = item.variantIndex != null
    ? `变体${item.variantIndex}`
    : `图片${order}`

  return `${order}-${sourceGroup}-${sourceModule}-${variantPart}`
}

function triggerBlobDownload(blob, fileName) {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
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

  return `工作流确认选图-${timestamp}.zip`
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
        throw new Error(`${item.sourceTitle || '自动化结果'} 下载失败`)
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
  } catch (error) {
    const message = error instanceof Error ? error.message : '打包下载失败，请稍后重试'
    ElMessage.error(message)
  } finally {
    isDownloadingFinalImages.value = false
  }
}

async function loadTemplate(templateId) {
  if (loadingTemplateId.value === templateId) return

  loading.value = true
  loadingTemplateId.value = templateId
  loadedTemplateId.value = null
  preflightRuntimeState.value = {}
  selectedAutomationImageIds.value = []
  detailMaterialList.value = []
  previewVisible.value = false
  previewUrlList.value = []
  previewIndex.value = 0
  try {
    const response = await getAiTemplate(templateId)
    const template = normalizeAiTemplateRecord(response?.data)
    const nextWorkflow = normalizeWorkflowDefinition(template?.detail)

    if (!template || !nextWorkflow) {
      throw new Error('模板配置解析失败')
    }

    currentTemplateId.value = template.id
    loadedTemplateId.value = template.id
    workflow.value = nextWorkflow
  } catch {
    currentTemplateId.value = null
    loadedTemplateId.value = null
    workflow.value = buildEmptyWorkflowDefinition()
  } finally {
    if (loadingTemplateId.value === templateId) {
      loadingTemplateId.value = null
    }
    loading.value = false
  }
}

function resetRuntimeTemplate() {
  currentTemplateId.value = null
  loadedTemplateId.value = null
  loadingTemplateId.value = null
  workflow.value = buildEmptyWorkflowDefinition()
  preflightRuntimeState.value = {}
  selectedAutomationImageIds.value = []
  detailMaterialList.value = []
  previewVisible.value = false
  previewUrlList.value = []
  previewIndex.value = 0
}

async function syncRuntimeTemplateFromRoute() {
  if (route.fullPath !== routeInstanceFullPath) return

  const templateId = normalizeTemplateId(route.query.id)
  if (!templateId) {
    resetRuntimeTemplate()
    return
  }

  if (loadedTemplateId.value === templateId || loadingTemplateId.value === templateId) return

  await loadTemplate(templateId)
}

function handleBackToMarketplace() {
  router.push('/design/workflows/marketplace')
}

function handleEditTemplate() {
  if (!currentTemplateId.value) return

  router.push({
    path: '/design/workflows/editor',
    query: {
      id: String(currentTemplateId.value),
      tabTitle: buildWorkflowTemplateTabTitle('编辑', workflow.value.title),
    },
  })
}

watch(
  () => route.fullPath,
  async () => {
    if (!isRouteInstanceActive.value) return
    await syncRuntimeTemplateFromRoute()
  },
  { immediate: true },
)

onActivated(() => {
  isRouteInstanceActive.value = true
  void syncRuntimeTemplateFromRoute()
})

onDeactivated(() => {
  isRouteInstanceActive.value = false
})

watch(availableRuntimeModels, models => {
  if (!models.length) {
    selectedRuntimeModel.value = ''
    return
  }

  if (!models.some(model => model.id === selectedRuntimeModel.value)) {
    selectedRuntimeModel.value = models[0].id
  }
}, { immediate: true })
</script>

<style scoped>
.panel-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}
.workflow-runtime-page {
  height: 100%;
  padding: 20px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 16px;
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.06), transparent 24%),
    linear-gradient(180deg, #f8fafc 0%, #f5f7fb 100%);
}

.workflow-runtime-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  border-radius: 8px;
}

.workflow-runtime-title h2 {
  margin: 0;
  font-size: 22px;
  color: var(--text-primary);
}

.workflow-runtime-title p {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-muted);
}

.workflow-runtime-actions {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 12px;
}

.workflow-runtime-quick-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.workflow-runtime-model-picker {
  align-items: flex-end;
}

.product-shot-model-picker {
  min-width: 0;
  display: flex;
  flex-direction: column;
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

.workflow-runtime-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.workflow-runtime-body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.workflow-runtime-body--single {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.workflow-runtime-column {
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--card-border);
  background: var(--card-bg);
}

.workflow-runtime-column :deep(.el-card__body) {
  display: flex;
  min-height: 0;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
}

.workflow-runtime-column-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.workflow-runtime-confirm-card {
  min-height: 0;
}

@media (max-width: 1200px) {
  .workflow-runtime-body,
  .workflow-runtime-body--single {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 960px) {
  .workflow-runtime-page {
    padding: 16px;
  }

  .workflow-runtime-head {
    flex-direction: column;
  }

  .workflow-runtime-actions {
    width: 100%;
    flex-wrap: wrap;
  }

  .workflow-runtime-quick-actions {
    width: 100%;
  }

  .workflow-runtime-model-picker {
    width: 100%;
    align-items: stretch;
  }

  .product-shot-model-select {
    width: 100%;
  }
}
</style>
