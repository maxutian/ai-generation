<template>
  <div class="workflow-automation-workbench">
    <div v-if="automationModules.length" class="workflow-automation-body">
      <div class="auto-shot-config-panel">
        <div class="auto-shot-option-list">
          <div
            v-for="module in automationModules"
            :key="module.id"
            class="auto-shot-option workflow-automation-option"
            :class="{
              'workflow-automation-option--active': activeModuleId === module.id,
              'auto-shot-option--ready': isDependencyReady(module),
              'workflow-automation-option--invalid': hasDeletedDependencies(module),
            }"
            role="button"
            tabindex="0"
            @click="activeModuleId = module.id"
            @keydown.enter.prevent="activeModuleId = module.id"
            @keydown.space.prevent="activeModuleId = module.id"
          >
            <div class="workflow-automation-option-head">
              <div class="workflow-automation-option-title-wrap">
                <div class="auto-shot-option-title">{{ module.title }}</div>
                <span class="workflow-automation-option-order">#{{ module.order }}</span>
              </div>

              <div v-if="readonly" class="workflow-automation-option-actions">
                <el-button
                  text
                  size="small"
                  :icon="Edit"
                  class="workflow-automation-option-action"
                  @click.stop="handleEditModule(module)"
                >
                  编辑
                </el-button>
                <el-button
                  text
                  size="small"
                  :icon="Delete"
                  class="workflow-automation-option-action workflow-automation-option-action--danger"
                  @click.stop="handleDeleteModule(module)"
                >
                  删除
                </el-button>
              </div>
            </div>

            <div class="auto-shot-option-badges">
              <span
                v-for="badge in getOptionBadges(module)"
                :key="`${module.id}-${badge}`"
                class="auto-shot-badge"
                :class="{ 'auto-shot-badge--ghost': !badge.includes('张') }"
              >
                {{ badge }}
              </span>
            </div>

            <div class="auto-shot-option-meta">
              <span>依赖：{{ getDependencyText(module) }}</span>
              <span
                class="auto-shot-option-status"
                :class="{
                  'auto-shot-option-status--ready': isDependencyReady(module),
                  'workflow-automation-option-status--invalid': !isDependencyReady(module),
                }"
              >
                {{ getDependencyStatus(module) }}
              </span>
            </div>
          </div>
        </div>

        <div class="auto-shot-action-bar">
          <div class="auto-shot-action-note">
            <el-icon class="auto-shot-action-icon">
              <MagicStick />
            </el-icon>
            <span>{{ actionNote }}</span>
          </div>
          <el-button
            type="primary"
            class="auto-shot-generate-btn"
            :disabled="readonly || hasBlockedAutomationModules"
            @click="handleGenerateAll"
          >
            {{ generateButtonText }}
          </el-button>
        </div>
      </div>

      <div class="auto-shot-card-list">
        <div
          v-for="module in automationModules"
          :key="module.id"
          class="auto-shot-card"
          :class="{
            'workflow-automation-card--active': activeModuleId === module.id,
            'workflow-automation-card--invalid': hasDeletedDependencies(module),
          }"
        >
          <div class="auto-shot-card-head">
            <div class="auto-shot-card-title-wrap">
              <div class="auto-shot-card-title">{{ module.title }}</div>
              <div class="auto-shot-card-sub">
                {{ resolveGenerateCount(module) }} 张 · {{ resolveAspectRatio(module) }} · {{ resolveResolution(module) }}
              </div>
            </div>

            <div class="auto-shot-card-head-right">
              <el-tag size="small" :type="getStatusType(module)">
                {{ getStatusText(module) }}
              </el-tag>
            </div>
          </div>

          <div
            class="auto-shot-card-empty"
            :class="{ 'workflow-automation-card-empty--invalid': hasDeletedDependencies(module) }"
          >
            <div class="auto-shot-card-empty-title">
              {{ getEmptyTitle(module) }}
            </div>
            <div class="auto-shot-card-empty-text">
              {{ getEmptyDescription(module) }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="workflow-automation-empty">
      <div class="workflow-automation-empty-icon">
        <el-icon><MagicStick /></el-icon>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Delete,
  Edit,
  MagicStick,
} from '@element-plus/icons-vue'
import type {
  AutomationModuleDefinition,
  BindingDefinition,
  PreflightModuleDefinition,
  WorkflowPreflightRuntimeState,
  WorkflowModuleDefinition,
} from '../types/workflow'
import {
  getResolvedBindingValueCount,
  resolveBindingRuntimeValue,
} from '../workflow-runtime-utils'

defineOptions({ name: 'WorkflowAutomationWorkbench' })

const props = withDefaults(defineProps<{
  modules: WorkflowModuleDefinition[]
  preflightRuntimeState?: WorkflowPreflightRuntimeState
  readonly?: boolean
}>(), {
  preflightRuntimeState: () => ({}),
  readonly: true,
})

const emit = defineEmits<{
  (event: 'edit-module', module: AutomationModuleDefinition): void
  (event: 'delete-module', module: AutomationModuleDefinition): void
}>()

const activeModuleId = ref('')

const preflightModules = computed(() =>
  props.modules
    .filter(isPreflightModule)
    .slice()
    .sort((left, right) => left.order - right.order),
)

const automationModules = computed(() =>
  props.modules
    .filter(isAutomationModule)
    .filter(module => module.enabled !== false)
    .slice()
    .sort((left, right) => left.order - right.order),
)

const activeModule = computed(() =>
  automationModules.value.find(module => module.id === activeModuleId.value) || automationModules.value[0] || null,
)

const invalidAutomationModules = computed(() =>
  automationModules.value.filter(module => hasDeletedDependencies(module)),
)

const pendingAutomationModules = computed(() =>
  automationModules.value.filter(module =>
    !hasDeletedDependencies(module) && !isDependencyReady(module),
  ),
)

const hasBlockedAutomationModules = computed(() =>
  invalidAutomationModules.value.length > 0 || pendingAutomationModules.value.length > 0,
)

const totalGenerateCount = computed(() =>
  automationModules.value.reduce((sum, module) => sum + resolveGenerateCount(module), 0),
)

const actionNote = computed(() => {
  if (!automationModules.value.length) return ''

  if (invalidAutomationModules.value.length) {
    return `${invalidAutomationModules.value.map(module => module.title).join('、')} 的依赖已失效，请先修复前置模块。`
  }

  if (pendingAutomationModules.value.length) {
    return `${pendingAutomationModules.value.map(module => module.title).join('、')} 还在等待前置图，请先补齐依赖素材后再生成。`
  }

  if (!activeModule.value) {
    return `共配置 ${automationModules.value.length} 个自动化模块，运行时本批可生成 ${totalGenerateCount.value} 张图片。`
  }

  const dependencyLabels = getDependencyLabels(activeModule.value)
  if (dependencyLabels.length) {
    return `当前选中「${activeModule.value.title}」，运行时会消费 ${dependencyLabels.join('、')} 的输出并生成 ${resolveGenerateCount(activeModule.value)} 张图片。`
  }

  return `当前选中「${activeModule.value.title}」，该模块无前置依赖，运行时可直接生成 ${resolveGenerateCount(activeModule.value)} 张图片。`
})

const generateButtonText = computed(() =>
  totalGenerateCount.value ? `一键生成 ${totalGenerateCount.value} 张` : '一键生成',
)

watch(
  automationModules,
  modules => {
    if (!modules.length) {
      activeModuleId.value = ''
      return
    }

    if (!modules.some(module => module.id === activeModuleId.value)) {
      activeModuleId.value = modules[0].id
    }
  },
  { immediate: true, deep: true },
)

function isPreflightModule(module: WorkflowModuleDefinition): module is PreflightModuleDefinition {
  return module.type === 'preflight'
}

function isAutomationModule(module: WorkflowModuleDefinition): module is AutomationModuleDefinition {
  return module.type === 'automation'
}

function resolveGenerateCount(module: AutomationModuleDefinition) {
  return Math.max(1, Number(module.generate?.count) || 1)
}

function resolveAspectRatio(module: AutomationModuleDefinition) {
  return module.generate?.aspectRatio || '1:1'
}

function resolveResolution(module: AutomationModuleDefinition) {
  return module.generate?.resolution || '1K'
}

function getOptionBadges(module: AutomationModuleDefinition) {
  const badges = [
    `${resolveGenerateCount(module)} 张`,
    resolveAspectRatio(module),
    resolveResolution(module),
  ]

  ;(module.ui?.badges || []).forEach(badge => {
    const normalizedBadge = String(badge || '').trim()
    if (!normalizedBadge || badges.includes(normalizedBadge)) return
    badges.push(normalizedBadge)
  })

  return badges
}

function getSourceModule(binding: BindingDefinition) {
  return preflightModules.value.find(item => item.id === binding.sourceModuleId) || null
}

function getBindingLabel(binding: BindingDefinition) {
  const sourceModule = getSourceModule(binding)
  if (sourceModule) {
    return sourceModule.title
  }

  return `${binding.label || binding.key}（已删除）`
}

function getDependencyLabels(module: AutomationModuleDefinition) {
  return module.bindings.map(getBindingLabel)
}

function getMissingDependencyLabels(module: AutomationModuleDefinition) {
  const labels = module.bindings.flatMap(binding =>
    getBindingResolvedCount(binding) > 0 ? [] : [getBindingBlockedLabel(binding)],
  )

  return Array.from(new Set(labels))
}

function getDependencyText(module: AutomationModuleDefinition) {
  const labels = getDependencyLabels(module)
  return labels.length ? labels.join(' + ') : '无依赖'
}

function getDependencyStatus(module: AutomationModuleDefinition) {
  if (hasDeletedDependencies(module) || !isDependencyReady(module)) {
    return `缺少：${getMissingDependencyLabels(module).join('、')}`
  }

  if (!module.bindings.length) {
    return '无需前置图'
  }

  return '前置图已就绪'
}

function getStatusText(module: AutomationModuleDefinition) {
  if (hasDeletedDependencies(module)) return '依赖已失效'
  if (!isDependencyReady(module)) return '等待前置图'
  if (!module.bindings.length) return '可直接生成'
  return '等待生成'
}

function getStatusType(module: AutomationModuleDefinition) {
  if (hasDeletedDependencies(module)) return 'danger'
  if (!isDependencyReady(module)) return 'warning'
  if (!module.bindings.length) return 'success'
  return 'warning'
}

function getEmptyTitle(module: AutomationModuleDefinition) {
  if (hasDeletedDependencies(module) || !isDependencyReady(module)) return '素材未就绪'
  if (!module.bindings.length) return '等待生成'
  return '等待生成'
}

function getEmptyDescription(module: AutomationModuleDefinition) {
  if (hasDeletedDependencies(module) || !isDependencyReady(module)) {
    return `缺少依赖：${getMissingDependencyLabels(module).join('、')}`
  }

  if (!module.bindings.length) {
    return '运行时会直接根据当前 Prompt 批量生成结果图。'
  }

  return `运行时会消费 ${getDependencyText(module)} 的结果，批量生成 ${resolveGenerateCount(module)} 张图片。`
}

function handleGenerateAll() {
  ElMessage.success('运行时页面已按模板渲染，自动化生成链路可在此基础上继续接入。')
}

function handleEditModule(module: AutomationModuleDefinition) {
  emit('edit-module', module)
}

async function handleDeleteModule(module: AutomationModuleDefinition) {
  try {
    await ElMessageBox.confirm(
      `确认删除自动化模块「${module.title}」吗？删除后，将无法恢复。`,
      '删除模块',
      {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消',
      },
    )
  } catch {
    return
  }

  emit('delete-module', module)
}

function hasDeletedDependencies(module: AutomationModuleDefinition) {
  if (!module.bindings.length) return false

  return module.bindings.some((binding: BindingDefinition) =>
    !props.modules.some(item => item.id === binding.sourceModuleId),
  )
}

function getBindingResolvedCount(binding: BindingDefinition) {
  return getResolvedBindingValueCount(
    resolveBindingRuntimeValue(binding, props.preflightRuntimeState, props.modules),
  )
}

function getBindingBlockedLabel(binding: BindingDefinition) {
  const resolved = resolveBindingRuntimeValue(binding, props.preflightRuntimeState, props.modules)

  if (resolved.status === 'demo-only') {
    return `${resolved.sourceModuleTitle}（演示图不可作为参考图）`
  }

  return getBindingLabel(binding)
}

function isDependencyReady(module: AutomationModuleDefinition) {
  if (!module.bindings.length) return true

  return module.bindings.every(binding => getBindingResolvedCount(binding) > 0)
}
</script>

<style scoped>
.workflow-automation-workbench {
  width: 100%;
  min-height: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
}

.workflow-automation-body {
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
  gap: 16px;
}

.auto-shot-config-panel,
.auto-shot-card {
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  background: var(--page-bg);
}

.auto-shot-config-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 14px;
}

.auto-shot-option-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.workflow-automation-option {
  width: 100%;
  min-width: 0;
  min-height: 144px;
  height: 100%;
  padding: 12px;
  border: 1px solid var(--card-border);
  border-radius: var(--radius-md);
  background: #fff;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--transition-base), box-shadow var(--transition-base), transform var(--transition-base);
}

.workflow-automation-option:focus-visible {
  outline: 2px solid rgba(14, 165, 233, 0.26);
  outline-offset: 2px;
}

.workflow-automation-option:hover {
  transform: translateY(-1px);
  box-shadow: var(--card-shadow-hover);
}

.workflow-automation-option--active {
  border-color: var(--brand-accent);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.12);
}

.workflow-automation-option--invalid {
  border-color: rgba(239, 68, 68, 0.72);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.12);
}

.auto-shot-option--ready {
  background: linear-gradient(180deg, rgba(255, 255, 255, 1) 0%, rgba(240, 249, 255, 0.55) 100%);
}

.workflow-automation-option-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.workflow-automation-option-title-wrap {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.workflow-automation-option-order {
  flex: none;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-placeholder);
}

.workflow-automation-option-actions {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.workflow-automation-option-action {
  padding: 0;
}

.workflow-automation-option-action--danger {
  color: var(--el-color-danger);
}

.auto-shot-option-title {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--text-primary);
}

.auto-shot-option-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.auto-shot-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 52px;
  padding: 4px 8px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.12);
  color: var(--brand-accent);
  font-size: 11px;
  font-weight: 600;
}

.auto-shot-badge--ghost {
  background: rgba(148, 163, 184, 0.14);
  color: var(--text-secondary);
}

.auto-shot-option-summary {
  margin-top: 10px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--text-muted);
  word-break: break-word;
}

.auto-shot-option-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 10px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--text-placeholder);
}

.auto-shot-option-meta span {
  word-break: break-word;
}

.auto-shot-option-status {
  font-weight: 600;
}

.auto-shot-option-status--ready {
  color: #059669;
}

.workflow-automation-option-status--invalid {
  color: #dc2626;
}

.auto-shot-action-bar,
.auto-shot-card-head {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
}

.auto-shot-action-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.auto-shot-action-icon {
  flex: none;
  margin-top: 1px;
  font-size: 16px;
  color: var(--brand-accent);
}

.auto-shot-generate-btn {
  width: 100%;
  min-width: 0;
  border-radius: var(--radius-md);
  background: var(--brand-gradient);
  border: none;
}

.auto-shot-card-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.auto-shot-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
}

.workflow-automation-card--active {
  border-color: rgba(14, 165, 233, 0.32);
  box-shadow: 0 10px 24px rgba(14, 165, 233, 0.08);
}

.workflow-automation-card--invalid {
  border-color: rgba(239, 68, 68, 0.56);
}

.auto-shot-card-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.auto-shot-card-sub {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-muted);
}

.auto-shot-card-head-right {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-start;
  align-items: center;
}

.auto-shot-card-empty {
  min-height: 120px;
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-md);
  background: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  text-align: center;
}

.workflow-automation-card-empty--invalid {
  border-color: rgba(239, 68, 68, 0.28);
  background: rgba(254, 242, 242, 0.72);
}

.auto-shot-card-empty-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.auto-shot-card-empty-text {
  max-width: 520px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-placeholder);
}

.workflow-automation-empty {
  width: 100%;
  flex: 1;
  min-height: 0;
  display: flex;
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

.workflow-automation-empty-icon {
  width: 64px;
  height: 64px;
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  color: #d97706;
  background: rgba(245, 158, 11, 0.14);
}

.workflow-automation-empty h3 {
  margin: 0;
  font-size: 18px;
  color: var(--text-primary);
}

.workflow-automation-empty p {
  max-width: 320px;
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-muted);
}

@media (max-width: 960px) {
  .auto-shot-option-list {
    grid-template-columns: 1fr;
  }

  .workflow-automation-option-head,
  .workflow-automation-option-title-wrap {
    flex-direction: column;
    align-items: flex-start;
  }

  .auto-shot-card-head-right {
    align-items: stretch;
  }

  .auto-shot-generate-btn {
    width: 100%;
  }
}
</style>
