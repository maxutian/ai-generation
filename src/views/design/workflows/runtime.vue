<template>
  <div v-loading="loading" class="workflow-runtime-page">
    <div class="workflow-runtime-head">
      <div class="workflow-runtime-title">
        <h2>{{ workflow.title || 'Workflow 运行时' }}</h2>
        <p>{{ workflow.description || '当前页面由模板配置自动渲染，右侧确认选图列为固定区域。' }}</p>
      </div>

      <div class="workflow-runtime-actions">
        <el-button plain @click="handleBackToMarketplace">
          返回模板广场
        </el-button>
        <el-button plain :disabled="!currentTemplateId" @click="handleEditTemplate">
          编辑模板
        </el-button>
      </div>
    </div>

    <div v-if="hasConfiguredModules" class="workflow-runtime-meta">
      <el-tag size="small" type="info">前置模块 {{ preflightModules.length }}</el-tag>
      <el-tag size="small" type="warning">自动化模块 {{ automationModules.length }}</el-tag>
      <el-tag size="small" type="success">确认可选模块 {{ confirmationModules.length }}</el-tag>
    </div>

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
            :readonly="false"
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

<script setup lang="ts">
import JSZip from 'jszip'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

import { getAiTemplate } from '@/api/aiTemplate'
import FinalImageConfirmation from '../components/final-image-confirmation.vue'
import AutomationWorkbench from './components/automation-workbench.vue'
import PreflightWorkbench from './components/preflight-workbench.vue'
import type {
  AutomationModuleDefinition,
  PreflightModuleDefinition,
  WorkflowConfirmationMaterial,
  WorkflowDefinition,
  WorkflowModuleDefinition,
  WorkflowPreflightRuntimeState,
} from './types/workflow'
import { normalizeWorkflowConfirmationMaterial } from './workflow-runtime-utils'
import {
  buildEmptyWorkflowDefinition,
  normalizeAiTemplateRecord,
  normalizeTemplateId,
  normalizeWorkflowDefinition,
} from './workflow-template-utils'

defineOptions({ name: 'WorkflowRuntimePage' })

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const workflow = ref<WorkflowDefinition>(buildEmptyWorkflowDefinition())
const currentTemplateId = ref<number | null>(null)
const preflightRuntimeState = ref<WorkflowPreflightRuntimeState>({})
const selectedAutomationImageIds = ref<string[]>([])
const detailMaterialList = ref<WorkflowConfirmationMaterial[]>([])
const isDownloadingFinalImages = ref(false)
const previewVisible = ref(false)
const previewUrlList = ref<string[]>([])
const previewIndex = ref(0)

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

const confirmationEmptyText = computed(() => {
  if (!automationModules.value.length) {
    return '当前还没有自动化模块，确认列会在自动化结果加入后汇总到这里。'
  }

  if (!confirmationModules.value.length) {
    return '当前自动化模块结果不纳入确认列，可继续在中间列预览与下载。'
  }

  return '自动化模块选中的结果会汇总到这里，可继续预览、移除和打包下载。'
})

function isPreflightModule(module: WorkflowModuleDefinition): module is PreflightModuleDefinition {
  return module.type === 'preflight'
}

function isAutomationModule(module: WorkflowModuleDefinition): module is AutomationModuleDefinition {
  return module.type === 'automation'
}

function handlePreflightRuntimeStateChange(state: WorkflowPreflightRuntimeState) {
  preflightRuntimeState.value = state
}

function normalizeConfirmationMaterialList(list: unknown) {
  if (!Array.isArray(list)) return []

  return list.reduce<WorkflowConfirmationMaterial[]>((acc, item) => {
    const normalized = normalizeWorkflowConfirmationMaterial(item as Partial<WorkflowConfirmationMaterial>)
    if (normalized) {
      acc.push(normalized)
    }
    return acc
  }, [])
}

function dedupeConfirmationMaterials(list: WorkflowConfirmationMaterial[] = []) {
  const seen = new Set<string>()

  return normalizeConfirmationMaterialList(list).reduce<WorkflowConfirmationMaterial[]>((acc, item) => {
    if (!item.detailKey || seen.has(item.detailKey)) return acc
    seen.add(item.detailKey)
    acc.push(item)
    return acc
  }, [])
}

function handleAutomationSelectionChange(nextSelectedList: WorkflowConfirmationMaterial[]) {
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

function removeDetailMaterial(detailKey: string) {
  detailMaterialList.value = detailMaterialList.value.filter(item => item.detailKey !== detailKey)
}

function normalizePreviewList(listRef: WorkflowConfirmationMaterial[] = []) {
  return Array.isArray(listRef) ? listRef.filter(item => item?.url) : []
}

function getPreviewIdentity(item: Partial<WorkflowConfirmationMaterial> | null | undefined) {
  return item?.detailKey || item?.id || item?.url || ''
}

function openPreview(
  material: Partial<WorkflowConfirmationMaterial> | null | undefined,
  listRef: WorkflowConfirmationMaterial[] = [],
) {
  const list = normalizePreviewList(listRef)
  if (!material?.url || !list.length) return

  previewUrlList.value = list.map(item => item.url)
  previewIndex.value = Math.max(
    list.findIndex(item => getPreviewIdentity(item) === getPreviewIdentity(material)),
    0,
  )
  previewVisible.value = true
}

function handleFinalImagePreview(payload: {
  material?: WorkflowConfirmationMaterial | null
  list?: WorkflowConfirmationMaterial[]
}) {
  const material = payload?.material || null
  const list = Array.isArray(payload?.list) ? payload.list : detailMaterialList.value
  if (!material?.url) return

  openPreview(material, list)
}

function handleFinalImageRemove(material: WorkflowConfirmationMaterial | null | undefined) {
  if (!material?.detailKey) return

  removeDetailMaterial(material.detailKey)
  if (material.id) {
    selectedAutomationImageIds.value = selectedAutomationImageIds.value.filter(id => id !== material.id)
  }
}

function sanitizeFileName(value: unknown, fallback = '图片') {
  const sanitized = String(value || '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')

  return sanitized || fallback
}

function getImageExtension(image: Partial<WorkflowConfirmationMaterial>, blob: Blob) {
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

function getConfirmationSourceGroup(item: Partial<WorkflowConfirmationMaterial>) {
  return String(item?.sourceKey || '').startsWith('workflow-automation:')
    ? '自动化生图'
    : '确认图片'
}

function buildFinalImageZipEntryName(item: WorkflowConfirmationMaterial, index: number) {
  const order = String(index + 1).padStart(2, '0')
  const sourceGroup = sanitizeFileName(getConfirmationSourceGroup(item), '确认图片')
  const sourceModule = sanitizeFileName(item.sourceTitle || '自动化结果', '自动化结果')
  const variantPart = item.variantIndex != null
    ? `变体${item.variantIndex}`
    : `图片${order}`

  return `${order}-${sourceGroup}-${sourceModule}-${variantPart}`
}

function triggerBlobDownload(blob: Blob, fileName: string) {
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

async function loadTemplate(templateId: number) {
  loading.value = true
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
    workflow.value = nextWorkflow
  } catch {
    currentTemplateId.value = null
    workflow.value = buildEmptyWorkflowDefinition()
  } finally {
    loading.value = false
  }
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
    },
  })
}

watch(
  () => route.params.id,
  async routeTemplateId => {
    const templateId = normalizeTemplateId(routeTemplateId)
    if (!templateId) return

    currentTemplateId.value = templateId
    await loadTemplate(templateId)
  },
  { immediate: true },
)
</script>

<style scoped>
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
  align-items: center;
  gap: 12px;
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
  overflow: hidden;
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
}
</style>
