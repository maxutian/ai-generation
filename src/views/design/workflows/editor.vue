<template>
  <div class="workflow-editor-page">
    <section class="editor-hero">
      <div class="hero-main">
        <span class="hero-eyebrow">Workflow Editor</span>
        <h1>{{ pageTitle }}</h1>
        <p>{{ pageDescription }}</p>

        <div class="hero-tags">
          <el-tag effect="plain">{{ isEditMode ? '修改模式' : '创建模式' }}</el-tag>
          <el-tag effect="plain">单 workflow</el-tag>
          <el-tag effect="plain">三列独立组件</el-tag>
        </div>
      </div>

      <div class="hero-actions">
        <el-button size="large" @click="resetToBlank">
          空白新建
        </el-button>
        <el-dropdown trigger="click">
          <el-button size="large">
            从模板创建
            <el-icon class="el-icon--right"><ArrowDown /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="option in workflowTemplateOptions"
                :key="option.id"
                @click="createFromTemplate(option.id)"
              >
                <div class="template-option">
                  <strong>{{ option.label }}</strong>
                  <span>{{ option.description }}</span>
                </div>
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <el-button type="primary" size="large" @click="previewVisible = true">
          预览 JSON
        </el-button>
        <el-button type="success" size="large" @click="handleSave">
          保存草稿
        </el-button>
      </div>
    </section>

    <section class="editor-meta">
      <div class="meta-head">
        <div>
          <span class="section-kicker">Workflow Meta</span>
          <h2>流程基础信息</h2>
        </div>
        <div class="meta-status">
          <span class="status-pill" :class="{ 'is-dirty': isDirty }">
            {{ isDirty ? '未保存修改' : '已同步到最近一次保存' }}
          </span>
          <span class="status-pill">ID {{ draft.id.slice(0, 8) }}</span>
        </div>
      </div>

      <el-form
        ref="metaFormRef"
        :model="draft"
        :rules="metaRules"
        label-position="top"
        class="meta-form"
      >
        <div class="meta-grid">
          <el-form-item label="Workflow 标题" prop="title">
            <el-input
              v-model="draft.title"
              maxlength="50"
              show-word-limit
              placeholder="例如：AI产品图流程"
            />
          </el-form-item>

          <el-form-item label="版本号">
            <el-input-number
              v-model="draft.version"
              :min="1"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>
        </div>

        <div class="meta-grid meta-grid--wide">
          <el-form-item label="Workflow 描述">
            <el-input
              v-model="draft.description"
              type="textarea"
              :rows="3"
              resize="vertical"
              placeholder="描述这个 workflow 服务于什么场景、三列如何协同"
            />
          </el-form-item>

          <el-form-item label="当前来源">
            <div class="source-box">
              <div class="source-row">
                <span>来源类型</span>
                <strong>{{ sourceSummary.type }}</strong>
              </div>
              <div class="source-row">
                <span>来源标识</span>
                <strong>{{ sourceSummary.id }}</strong>
              </div>
              <div class="source-row">
                <span>模块总数</span>
                <strong>{{ draft.modules.length }}</strong>
              </div>
            </div>
          </el-form-item>
        </div>
      </el-form>
    </section>

    <section class="editor-columns">
      <div class="column column--preflight">
        <PreflightModulePanel
          :model-value="draft.modules"
          @update:model-value="updateModules"
        />
      </div>

      <div class="column column--automation">
        <WorkflowAutomationColumn
          :model-value="draft.modules"
          :preflight-modules="preflightModules"
          @update:model-value="updateModules"
        />
      </div>

      <div class="column column--confirmation">
        <WorkflowConfirmationColumn :modules="draft.modules" />
      </div>
    </section>

    <el-drawer
      v-model="previewVisible"
      title="Workflow JSON 预览"
      size="44%"
      destroy-on-close
    >
      <template #header>
        <div class="drawer-head">
          <div>
            <strong>Workflow JSON 预览</strong>
            <p>保存前可先检查 schema 是否符合预期。</p>
          </div>
          <el-button type="primary" plain @click="copyPreviewJson">复制 JSON</el-button>
        </div>
      </template>

      <pre class="json-preview">{{ previewJson }}</pre>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage } from 'element-plus'
import { ArrowDown } from '@element-plus/icons-vue'
import { useRoute, useRouter } from 'vue-router'

import PreflightModulePanel from './components/PreflightModulePanel.vue'
import WorkflowAutomationColumn from './components/WorkflowAutomationColumn.vue'
import WorkflowConfirmationColumn from './components/WorkflowConfirmationColumn.vue'
import { workflowTemplateOptions, workflowTemplates } from './configs'
import type { WorkflowDefinition, WorkflowModuleDefinition } from './types/workflow'
import {
  cloneWorkflow,
  createBlankWorkflow,
  createUuid,
  isPreflightModule,
  sanitizeWorkflowModules,
} from './utils/editor'

defineOptions({ name: 'WorkflowEditor' })

const route = useRoute()
const router = useRouter()

const STORAGE_PREFIX = 'workflow-editor:'

const metaFormRef = ref<FormInstance>()
const previewVisible = ref(false)
const lastSavedSnapshot = ref('')
const skipNextRouteLoad = ref(false)
const sourceKind = ref<'blank' | 'template' | 'draft'>('blank')
const sourceId = ref('新建流程')

const draft = reactive<WorkflowDefinition>(createBlankWorkflow())

const metaRules: FormRules = {
  title: [{ required: true, message: '请输入 workflow 标题', trigger: 'blur' }],
}

const preflightModules = computed(() =>
  draft.modules.filter(isPreflightModule),
)

const previewJson = computed(() =>
  JSON.stringify(
    {
      ...draft,
      modules: sanitizeWorkflowModules(draft.modules),
    },
    null,
    2,
  ),
)

const isEditMode = computed(() => Boolean(route.query.id))
const isDirty = computed(() => previewJson.value !== lastSavedSnapshot.value)

const pageTitle = computed(() =>
  isEditMode.value ? '修改 Workflow' : '创建 Workflow',
)

const pageDescription = computed(() =>
  isEditMode.value
    ? '载入现有 workflow 后可直接修改三列结构，右列保持固定确认逻辑。'
    : '从空白或默认模板开始搭建 workflow，左中两列自由组合，右列固定承接自动化结果。',
)

const sourceSummary = computed(() => ({
  type:
    sourceKind.value === 'template'
      ? '默认模板'
      : sourceKind.value === 'draft'
        ? '本地草稿'
        : '空白创建',
  id: sourceId.value,
}))

const assignDraft = (workflow: WorkflowDefinition) => {
  const clonedWorkflow = cloneWorkflow(workflow)
  const sanitizedModules = sanitizeWorkflowModules(clonedWorkflow.modules)

  draft.id = clonedWorkflow.id
  draft.version = clonedWorkflow.version
  draft.title = clonedWorkflow.title
  draft.description = clonedWorkflow.description || ''
  draft.modules = sanitizedModules
}

const createWorkflowFromTemplate = (templateId: string) => {
  const template = workflowTemplates[templateId]

  if (!template) return createBlankWorkflow()

  const clonedTemplate = cloneWorkflow(template)

  return {
    ...clonedTemplate,
    id: createUuid(),
    title: clonedTemplate.title ? `${clonedTemplate.title} - 副本` : '',
  }
}

const loadFromStorage = (workflowId: string) => {
  const rawValue = localStorage.getItem(`${STORAGE_PREFIX}${workflowId}`)

  if (!rawValue) return null

  try {
    return JSON.parse(rawValue) as WorkflowDefinition
  } catch (error) {
    return null
  }
}

const loadWorkflowFromRoute = (workflowId?: string | null) => {
  if (!workflowId) {
    const blankWorkflow = createBlankWorkflow()
    assignDraft(blankWorkflow)
    sourceKind.value = 'blank'
    sourceId.value = '新建流程'
    lastSavedSnapshot.value = previewJson.value
    return
  }

  const builtinTemplate = workflowTemplates[workflowId]

  if (builtinTemplate) {
    assignDraft(builtinTemplate)
    sourceKind.value = 'template'
    sourceId.value = workflowId
    lastSavedSnapshot.value = previewJson.value
    return
  }

  const savedWorkflow = loadFromStorage(workflowId)

  if (savedWorkflow) {
    assignDraft(savedWorkflow)
    sourceKind.value = 'draft'
    sourceId.value = workflowId
    lastSavedSnapshot.value = previewJson.value
    return
  }

  const blankWorkflow = createBlankWorkflow()
  assignDraft(blankWorkflow)
  sourceKind.value = 'blank'
  sourceId.value = '新建流程'
  lastSavedSnapshot.value = previewJson.value
}

const updateModules = (nextModules: WorkflowModuleDefinition[]) => {
  draft.modules = sanitizeWorkflowModules(nextModules)
}

const resetToBlank = async () => {
  assignDraft(createBlankWorkflow())
  sourceKind.value = 'blank'
  sourceId.value = '新建流程'
  lastSavedSnapshot.value = ''
  skipNextRouteLoad.value = true
  await router.replace({ path: '/design/workflows/editor', query: {} })
}

const createFromTemplate = async (templateId: string) => {
  const nextWorkflow = createWorkflowFromTemplate(templateId)
  assignDraft(nextWorkflow)
  sourceKind.value = 'template'
  sourceId.value = `${templateId} -> 新建副本`
  lastSavedSnapshot.value = ''
  skipNextRouteLoad.value = true
  await router.replace({ path: '/design/workflows/editor', query: {} })
}

const handleSave = async () => {
  await metaFormRef.value?.validate()

  draft.modules = sanitizeWorkflowModules(draft.modules)

  localStorage.setItem(
    `${STORAGE_PREFIX}${draft.id}`,
    JSON.stringify(
      {
        ...draft,
        modules: draft.modules,
      },
      null,
      2,
    ),
  )

  lastSavedSnapshot.value = previewJson.value
  sourceKind.value = 'draft'
  sourceId.value = draft.id
  skipNextRouteLoad.value = true

  await router.replace({
    path: '/design/workflows/editor',
    query: { id: draft.id },
  })

  ElMessage.success('Workflow 草稿已保存到本地')
}

const copyPreviewJson = async () => {
  try {
    await navigator.clipboard.writeText(previewJson.value)
    ElMessage.success('已复制 workflow JSON')
  } catch (error) {
    ElMessage.error('复制失败，请手动复制')
  }
}

watch(
  () => route.query.id,
  (workflowId) => {
    if (skipNextRouteLoad.value) {
      skipNextRouteLoad.value = false
      return
    }

    loadWorkflowFromRoute(typeof workflowId === 'string' ? workflowId : null)
  },
  { immediate: true },
)
</script>

<style scoped>
.workflow-editor-page {
  min-height: 100%;
  padding: 24px;
  background:
    radial-gradient(circle at top left, rgba(123, 167, 255, 0.12), transparent 22%),
    linear-gradient(180deg, #eff4fb 0%, #f6f8fb 100%);
  display: flex;
  flex-direction: column;
  gap: 20px;
  box-sizing: border-box;
}

.editor-hero,
.editor-meta {
  padding: 24px;
  border-radius: 28px;
  border: 1px solid #dce5f0;
  background: rgba(255, 255, 255, 0.84);
  box-shadow: 0 18px 50px rgba(15, 23, 42, 0.06);
}

.editor-hero {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  align-items: flex-start;
}

.hero-eyebrow,
.section-kicker {
  display: inline-block;
  margin-bottom: 12px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #5b7392;
}

.hero-main h1,
.meta-head h2 {
  margin: 0;
  color: #122033;
}

.hero-main h1 {
  font-size: 34px;
  line-height: 1.05;
}

.hero-main p {
  max-width: 700px;
  margin: 12px 0 0;
  color: #5d6f86;
  line-height: 1.7;
}

.hero-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 16px;
}

.hero-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.template-option {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.template-option strong {
  color: #24364d;
}

.template-option span {
  color: #76889d;
  font-size: 12px;
  line-height: 1.5;
}

.meta-head {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
  margin-bottom: 18px;
}

.meta-status {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.status-pill {
  padding: 8px 12px;
  border-radius: 999px;
  background: #f2f6fb;
  border: 1px solid #dce5f0;
  color: #607289;
  font-size: 12px;
}

.status-pill.is-dirty {
  background: #fff6eb;
  border-color: #f0cca0;
  color: #a16207;
}

.meta-form {
  margin-top: 8px;
}

.meta-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr);
  gap: 16px;
}

.meta-grid--wide {
  grid-template-columns: minmax(0, 2fr) minmax(300px, 1fr);
}

.source-box {
  min-height: 100%;
  padding: 14px 16px;
  border-radius: 18px;
  border: 1px solid #e3ebf4;
  background: #f8fbff;
}

.source-row {
  display: flex;
  justify-content: space-between;
  gap: 14px;
}

.source-row + .source-row {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid #e6eef7;
}

.source-row span {
  color: #71849b;
  font-size: 12px;
}

.source-row strong {
  color: #22384d;
  text-align: right;
  word-break: break-all;
}

.editor-columns {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.2fr) minmax(320px, 0.9fr);
  gap: 18px;
  align-items: start;
}

.column {
  min-width: 0;
}

.column--confirmation {
  position: sticky;
  top: 24px;
}

.drawer-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
  width: 100%;
}

.drawer-head strong {
  display: block;
  color: #122033;
}

.drawer-head p {
  margin: 6px 0 0;
  color: #6a7c93;
  font-size: 13px;
}

.json-preview {
  margin: 0;
  padding: 18px;
  border-radius: 18px;
  background: #0f172a;
  color: #d8e3f4;
  font-size: 12px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
}

@media (max-width: 1280px) {
  .editor-columns {
    grid-template-columns: 1fr;
  }

  .column--confirmation {
    position: static;
  }
}

@media (max-width: 960px) {
  .editor-hero,
  .meta-head {
    flex-direction: column;
  }

  .hero-actions {
    width: 100%;
    justify-content: flex-start;
  }

  .meta-grid,
  .meta-grid--wide {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .workflow-editor-page,
  .editor-hero,
  .editor-meta {
    padding: 18px;
    border-radius: 22px;
  }

  .hero-main h1 {
    font-size: 28px;
  }
}
</style>
