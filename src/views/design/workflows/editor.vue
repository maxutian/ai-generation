<template>
  <div v-loading="isLoadingTemplate" class="style-launch-page workflow-editor-page">
    <div class="workflow-editor-main">
      <el-card shadow="never" class="result-panel workflow-info-card">
        <div class="result-head workflow-info-head">
          <div class="result-head-left workflow-info-head-left">
            <div class="workflow-info-title">
              <span class="panel-title">模板基本信息</span>
              <span class="workflow-info-sub">
                配置页只维护前置模块和自动化模块，确认选图列由实际使用页面固定渲染。
              </span>
            </div>
          </div>

          <div class="result-head-right workflow-info-actions">
            <input
              ref="importInputRef"
              class="workflow-import-input"
              type="file"
              accept=".json,application/json"
              @change="handleImportChange"
            />

            <el-button plain :icon="Download" @click="triggerImport">
              导入
            </el-button>
            <el-button plain :icon="Upload" @click="handleExport">
              导出
            </el-button>
            <el-button plain @click="handleGoMarketplace">
              模板广场
            </el-button>
            <el-button
              v-if="currentTemplateId"
              plain
              @click="handlePreviewRuntime"
            >
              运行时预览
            </el-button>
            <el-button type="primary" :loading="isSaving" @click="handleSaveWorkflow">
              {{ currentTemplateId ? '更新模板' : '保存模板' }}
            </el-button>
          </div>
        </div>

        <el-form
          ref="workflowFormRef"
          :model="workflowForm"
          :rules="workflowFormRules"
          label-position="top"
          class="workflow-info-form"
        >
          <div class="workflow-info-grid">
            <el-form-item label="模板名称" prop="title">
              <el-input
                v-model="workflowForm.title"
                maxlength="100"
                placeholder="如：AI 产品图工作流"
              />
            </el-form-item>

            <el-form-item label="描述" prop="description" class="workflow-description-item">
              <el-input
                v-model="workflowForm.description"
                type="textarea"
                :rows="3"
                resize="none"
                maxlength="500"
                show-word-limit
                placeholder="补充说明当前 workflow 的用途、适用场景和模块编排约束。"
              />
            </el-form-item>
          </div>
        </el-form>
      </el-card>

      <div class="launch-body workflow-editor-body">
        <el-card shadow="never" class="result-panel workflow-column-card">
          <div class="result-head">
            <div class="result-head-left">
              <span class="panel-title">前置模块列</span>
            </div>

            <div class="result-head-right">
              <el-button type="primary" :icon="Plus" @click="handleAddModule('preflight')">
                添加模块
              </el-button>
            </div>
          </div>

          <div class="workflow-column-body">
            <PreflightWorkbench
              :modules="workflowForm.modules"
              :readonly="true"
              @runtime-state-change="handlePreflightRuntimeStateChange"
              @edit-module="handleEditModule"
              @delete-module="handleDeleteModule"
            />
          </div>
        </el-card>

        <el-card shadow="never" class="result-panel workflow-column-card">
          <div class="result-head">
            <div class="result-head-left">
              <span class="panel-title">自动化模块列</span>
            </div>

            <div class="result-head-right">
              <el-button type="primary" :icon="Plus" @click="handleAddModule('automation')">
                添加模块
              </el-button>
            </div>
          </div>

          <div class="workflow-column-body">
            <AutomationWorkbench
              :modules="workflowForm.modules"
              :preflight-runtime-state="preflightRuntimeState"
              :readonly="true"
              @edit-module="handleEditModule"
              @delete-module="handleDeleteModule"
            />
          </div>
        </el-card>
      </div>
    </div>

    <AddModuleDialog
      v-model="addModuleDialogVisible"
      :module-type="activeModuleType"
      :modules="workflowForm.modules"
      :editing-module="editingModule"
      @submit="handleModuleSubmit"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import {
  Download,
  Plus,
  Upload,
} from '@element-plus/icons-vue'
import { createAiTemplate, getAiTemplate, updateAiTemplate } from '@/api/aiTemplate'
import AddModuleDialog from './components/add-module-dialog.vue'
import AutomationWorkbench from './components/automation-workbench.vue'
import PreflightWorkbench from './components/preflight-workbench.vue'
import type {
  WorkflowDefinition,
  WorkflowModuleDefinition,
  WorkflowModuleType,
  WorkflowPreflightRuntimeState,
} from './types/workflow'
import {
  AI_TEMPLATE_TYPE,
  buildEmptyWorkflowDefinition,
  cloneWorkflowDefinition,
  cloneWorkflowModules,
  normalizeAiTemplateRecord,
  normalizeTemplateId,
  normalizeWorkflowDefinition,
  normalizeWorkflowId,
  type AiTemplateRecord,
} from './workflow-template-utils'

defineOptions({ name: 'WorkflowEditor' })

const route = useRoute()
const router = useRouter()

const workflowFormRef = ref<FormInstance>()
const importInputRef = ref<HTMLInputElement | null>(null)
const isSaving = ref(false)
const isLoadingTemplate = ref(false)
const currentTemplateId = ref<number | null>(null)
const addModuleDialogVisible = ref(false)
const activeModuleType = ref<WorkflowModuleType>('preflight')
const editingModule = ref<WorkflowModuleDefinition | null>(null)
const preflightRuntimeState = ref<WorkflowPreflightRuntimeState>({})

const workflowForm = reactive<WorkflowDefinition>(buildEmptyWorkflowDefinition())

const workflowFormRules: FormRules<WorkflowDefinition> = {
  title: [{ required: true, message: '请输入模板标题', trigger: 'blur' }],
}

const handleAddModule = (column: WorkflowModuleType) => {
  editingModule.value = null

  activeModuleType.value = column
  addModuleDialogVisible.value = true
}

const handleModuleSubmit = (module: WorkflowModuleDefinition) => {
  const targetIndex = workflowForm.modules.findIndex(item => item.id === module.id)
  const isEditing = targetIndex >= 0

  if (isEditing) {
    workflowForm.modules.splice(targetIndex, 1, module)
  } else {
    workflowForm.modules.push(module)
  }

  ElMessage.success(
    isEditing
      ? (module.type === 'preflight' ? '前置模块已更新' : '自动化模块已更新')
      : (module.type === 'preflight' ? '前置模块已添加' : '自动化模块已添加'),
  )
}

const handleEditModule = (module: WorkflowModuleDefinition) => {
  activeModuleType.value = module.type
  editingModule.value = cloneWorkflowModules([module])[0] || module
  addModuleDialogVisible.value = true
}

const handleDeleteModule = (module: WorkflowModuleDefinition) => {
  const targetIndex = workflowForm.modules.findIndex(item => item.id === module.id)
  if (targetIndex < 0) return

  workflowForm.modules.splice(targetIndex, 1)

  if (editingModule.value?.id === module.id) {
    editingModule.value = null
    addModuleDialogVisible.value = false
  }

  ElMessage.success(module.type === 'automation' ? '自动化模块已删除' : '前置模块已删除')
}

const handlePreflightRuntimeStateChange = (state: WorkflowPreflightRuntimeState) => {
  preflightRuntimeState.value = state
}

const handleGoMarketplace = () => {
  router.push('/design/workflows/marketplace')
}

const handlePreviewRuntime = () => {
  if (!currentTemplateId.value) return
  router.push(`/design/workflows/runtime/${currentTemplateId.value}`)
}

const triggerImport = () => {
  importInputRef.value?.click()
}

const handleImportChange = async (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]

  if (!file) return

  try {
    const text = await file.text()
    const imported = JSON.parse(text)
    const workflow = normalizeWorkflowDefinition(imported)

    if (!workflow) {
      throw new Error('导入文件不是有效的模板 JSON')
    }

    applyWorkflowDefinition(workflow)
    clearTemplateMeta({ syncRoute: true })
    workflowFormRef.value?.clearValidate()
    ElMessage.success('模板已导入，保存后将创建新的 ai_image 模板')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '导入失败')
  } finally {
    target.value = ''
  }
}

const handleExport = () => {
  const workflow = buildWorkflowDefinition()
  const blob = new Blob([JSON.stringify(workflow, null, 2)], {
    type: 'application/json;charset=utf-8',
  })

  triggerBlobDownload(blob, buildWorkflowFileName())
  ElMessage.success('模板 JSON 已导出')
}

const handleSaveWorkflow = async () => {
  const form = workflowFormRef.value
  if (!form) return

  try {
    await form.validate()
  } catch {
    return
  }

  const workflow = buildWorkflowDefinition()
  const payload = {
    name: workflow.title,
    type: AI_TEMPLATE_TYPE,
    detail: JSON.stringify(workflow),
  }

  const isUpdate = Boolean(currentTemplateId.value)
  isSaving.value = true

  try {
    const response = isUpdate
      ? await updateAiTemplate(currentTemplateId.value as number, payload)
      : await createAiTemplate(payload)

    const template = normalizeAiTemplateRecord(response?.data)
    if (template) {
      applyTemplateRecord(template, { syncRoute: true })
    }

    ElMessage.success(isUpdate ? '模板已保存' : '模板已创建')
  } finally {
    isSaving.value = false
  }
}

function applyTemplateRecord(template: AiTemplateRecord, options: { syncRoute?: boolean } = {}) {
  const workflow = normalizeWorkflowDefinition(template.detail)
  if (!workflow) {
    throw new Error('模板 detail 不是有效的模板 JSON')
  }

  applyWorkflowDefinition(workflow)
  currentTemplateId.value = normalizeTemplateId(template.id)

  if (options.syncRoute) {
    syncEditorRoute(currentTemplateId.value)
  }
}

function applyWorkflowDefinition(workflow: WorkflowDefinition) {
  const nextWorkflow = cloneWorkflowDefinition(workflow)
  preflightRuntimeState.value = {}

  workflowForm.id = normalizeWorkflowId(nextWorkflow.id)
  workflowForm.version = 1
  workflowForm.title = nextWorkflow.title
  workflowForm.description = nextWorkflow.description || ''
  workflowForm.modules = nextWorkflow.modules
}

function buildWorkflowDefinition(): WorkflowDefinition {
  const workflowId = normalizeWorkflowId(workflowForm.id)
  workflowForm.id = workflowId

  return {
    id: workflowId,
    version: 1,
    title: String(workflowForm.title || '').trim(),
    description: String(workflowForm.description || '').trim(),
    modules: cloneWorkflowModules(workflowForm.modules),
  }
}
async function loadTemplateById(templateId: number) {
  isLoadingTemplate.value = true
  try {
    const response = await getAiTemplate(templateId)
    const template = normalizeAiTemplateRecord(response?.data)
    if (!template) {
      throw new Error('模板数据格式不正确')
    }

    applyTemplateRecord(template)
    workflowFormRef.value?.clearValidate()
  } catch {
    resetWorkflowForm()
    clearTemplateMeta({ syncRoute: true })
  } finally {
    isLoadingTemplate.value = false
  }
}

function resetWorkflowForm() {
  applyWorkflowDefinition(buildEmptyWorkflowDefinition())
  editingModule.value = null
  addModuleDialogVisible.value = false
  workflowFormRef.value?.clearValidate()
}

function clearTemplateMeta(options: { syncRoute?: boolean } = {}) {
  currentTemplateId.value = null

  if (options.syncRoute) {
    syncEditorRoute(null)
  }
}

function syncEditorRoute(templateId: number | null) {
  const currentRouteTemplateId = normalizeTemplateId(route.query.id)
  const hasCreateFlag = Boolean(route.query.create)

  if (currentRouteTemplateId === templateId && !hasCreateFlag) {
    return
  }

  const nextQuery = templateId ? { id: String(templateId) } : {}
  router.replace({
    path: route.path,
    query: nextQuery,
  })
}

function buildWorkflowFileName() {
  const baseName = sanitizeFileName(workflowForm.title || workflowForm.id, 'workflow')
  return `${baseName}.json`
}

function sanitizeFileName(value: string, fallback: string) {
  const normalized = String(value || '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')

  return normalized || fallback
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

onMounted(() => {
  workflowForm.id = normalizeWorkflowId(workflowForm.id)
})

watch(
  () => [route.query.id, route.query.create] as const,
  async ([routeTemplateId, createFlag]) => {
    const templateId = normalizeTemplateId(routeTemplateId)

    if (templateId) {
      if (templateId !== currentTemplateId.value) {
        await loadTemplateById(templateId)
      }
      return
    }

    if (createFlag) {
      resetWorkflowForm()
      clearTemplateMeta({ syncRoute: true })
    }
  },
  { immediate: true },
)

watch(addModuleDialogVisible, visible => {
  if (!visible) {
    editingModule.value = null
  }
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

.workflow-editor-page {
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.06), transparent 24%),
    linear-gradient(180deg, #f8fafc 0%, #f5f7fb 100%);
}

.workflow-editor-main {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.launch-body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  overflow: hidden;
}

.result-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-radius: var(--radius-lg);
  border: 1px solid var(--card-border);
  background: var(--card-bg);
}

.workflow-column-card :deep(.el-card__body),
.workflow-info-card :deep(.el-card__body) {
  display: flex;
  min-height: 0;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
}

.workflow-info-card {
  min-height: auto;
  overflow: visible;
}

.workflow-info-head {
  align-items: flex-start;
}

.workflow-info-head-left {
  flex: 1;
}

.workflow-info-title {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.workflow-info-sub {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-muted);
}

.workflow-info-actions {
  flex-wrap: wrap;
  justify-content: flex-end;
}

.workflow-import-input {
  display: none;
}

.workflow-info-form {
  min-width: 0;
}

.workflow-info-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}

.workflow-description-item {
  grid-column: 1 / -1;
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
  min-width: 0;
}

.panel-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.workflow-column-count {
  color: var(--text-muted);
  font-size: 12px;
}

.workflow-column-body {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: auto;
}

.workflow-column-placeholder {
  width: 100%;
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 24px;
  border-radius: var(--radius-lg);
  border: 1px dashed var(--card-border);
  background: var(--page-bg);
  text-align: center;
}

.placeholder-icon {
  width: 64px;
  height: 64px;
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  color: var(--brand-accent);
  background: rgba(14, 165, 233, 0.12);
}

.placeholder-icon--warning {
  color: #d97706;
  background: rgba(245, 158, 11, 0.14);
}

.workflow-column-placeholder h3 {
  margin: 0;
  font-size: 18px;
  color: var(--text-primary);
}

.workflow-column-placeholder p {
  max-width: 320px;
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-muted);
}

@media (max-width: 1280px) {
  .launch-body {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 960px) {
  .workflow-info-head {
    flex-direction: column;
    align-items: stretch;
  }

  .workflow-info-actions {
    justify-content: flex-start;
  }
}
</style>
