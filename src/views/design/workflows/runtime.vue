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
      <el-tag size="small" type="success">确认选图固定列</el-tag>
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
            :readonly="false"
          />
        </div>
      </el-card>

      <el-card shadow="never" class="result-panel workflow-runtime-column workflow-runtime-confirm-card">
        <div class="result-head">
          <div class="result-head-left">
            <span class="panel-title">确认选图列</span>
          </div>
        </div>

        <div class="workflow-runtime-confirm-body">
          <div class="workflow-runtime-confirm-empty">
            <div class="workflow-runtime-confirm-title">固定确认区域</div>
            <div class="workflow-runtime-confirm-text">
              自动化模块勾选汇总到确认列后的结果，会统一出现在这里。
            </div>
          </div>

          <div v-if="confirmationModules.length" class="workflow-runtime-confirm-list">
            <div class="workflow-runtime-confirm-label">会汇总到此列的自动化模块</div>
            <div class="workflow-runtime-confirm-tags">
              <span
                v-for="module in confirmationModules"
                :key="module.id"
                class="workflow-runtime-confirm-tag"
              >
                {{ module.title }}
              </span>
            </div>
          </div>
        </div>
      </el-card>
    </div>

    <el-empty
      v-else
      description="当前模板还没有启用的模块，先去编辑器配置前置列或自动化列。"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getAiTemplate } from '@/api/aiTemplate'
import AutomationWorkbench from './components/automation-workbench.vue'
import PreflightWorkbench from './components/preflight-workbench.vue'
import type {
  AutomationModuleDefinition,
  PreflightModuleDefinition,
  WorkflowDefinition,
  WorkflowModuleDefinition,
  WorkflowPreflightRuntimeState,
} from './types/workflow'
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

function isPreflightModule(module: WorkflowModuleDefinition): module is PreflightModuleDefinition {
  return module.type === 'preflight'
}

function isAutomationModule(module: WorkflowModuleDefinition): module is AutomationModuleDefinition {
  return module.type === 'automation'
}

function handlePreflightRuntimeStateChange(state: WorkflowPreflightRuntimeState) {
  preflightRuntimeState.value = state
}

async function loadTemplate(templateId: number) {
  loading.value = true
  preflightRuntimeState.value = {}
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
  overflow: hidden;
}

.workflow-runtime-confirm-body {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 16px;
}

.workflow-runtime-confirm-empty {
  min-height: 160px;
  padding: 20px;
  border-radius: var(--radius-md);
  border: 1px dashed rgba(148, 163, 184, 0.28);
  background: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 8px;
}

.workflow-runtime-confirm-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.workflow-runtime-confirm-text {
  max-width: 280px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-muted);
}

.workflow-runtime-confirm-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.workflow-runtime-confirm-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.workflow-runtime-confirm-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.workflow-runtime-confirm-tag {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.1);
  color: var(--brand-accent);
  font-size: 12px;
  line-height: 1.4;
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
