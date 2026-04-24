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
              'auto-shot-option--ready': isRunnableModule(module),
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
                  'auto-shot-option-status--ready': isRunnableModule(module),
                  'workflow-automation-option-status--invalid': !isRunnableModule(module),
                }"
              >
                {{ getDependencyStatus(module) }}
              </span>
            </div>
          </div>
        </div>

        <div class="auto-shot-action-bar">
          <div class="auto-shot-action-note">
            <el-icon
              class="auto-shot-action-icon"
              :class="{ spin: hasAnyAutomationTasksInFlight || isPreparingAnyModule }"
            >
              <component
                :is="hasAnyAutomationTasksInFlight || isPreparingAnyModule ? Loading : MagicStick"
              />
            </el-icon>
            <span>{{ actionNote }}</span>
          </div>
          <el-button
            type="primary"
            class="auto-shot-generate-btn"
            :disabled="readonly || !runnableAutomationModules.length || hasAnyAutomationTasksInFlight || isPreparingAnyModule"
            :loading="isGeneratingAll"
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
              <el-tag
                v-if="!readonly && !canIncludeModuleInFinalConfirmation(module)"
                size="small"
                type="info"
              >
                不汇入确认列
              </el-tag>
              <el-tag
                v-else-if="!readonly && !isModuleSelectable(module)"
                size="small"
                type="info"
              >
                仅展示结果
              </el-tag>
              <el-button
                v-if="!readonly && isModuleSelectable(module) && getModuleImages(module.id).length"
                size="small"
                plain
                :disabled="areAllModuleImagesSelected(module)"
                @click="selectAllModuleImages(module)"
              >
                {{ areAllModuleImagesSelected(module) ? '已全选' : '一键选中' }}
              </el-button>
              <el-button
                v-if="!readonly"
                size="small"
                plain
                :icon="MagicStick"
                :disabled="!canGenerateModule(module)"
                :loading="isPreparingModule(module.id)"
                @click="handleGenerateModule(module)"
              >
                {{ getModuleGenerateActionText(module) }}
              </el-button>
            </div>
          </div>

          <div
            v-if="!getModuleImages(module.id).length && !getModuleRunningCount(module.id) && !getModulePendingCount(module.id)"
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

          <div
            v-if="getModuleImages(module.id).length || getModuleRunningCount(module.id) || getModulePendingCount(module.id)"
            class="auto-shot-result-grid"
          >
            <div
              v-for="image in getModuleImages(module.id)"
              :key="image.id"
              class="result-card auto-shot-image-card"
              :class="{ 'result-card--selected': !readonly && isImageSelected(image) }"
            >
              <div class="result-img-wrap result-img-wrap--portrait">
                <img :src="image.url" loading="lazy" />
                <div class="result-badge">变体 {{ image.variantIndex }}</div>
                <div class="result-overlay">
                  <div class="overlay-actions">
                    <button
                      type="button"
                      class="ov-btn"
                      @click.stop="openPreview(image, getModuleImages(module.id))"
                    >
                      <el-icon><ZoomIn /></el-icon>
                    </button>
                    <button
                      type="button"
                      class="ov-btn"
                      @click.stop="downloadOne(image)"
                    >
                      <el-icon><Download /></el-icon>
                    </button>
                    <button
                      type="button"
                      class="ov-btn ov-btn--danger"
                      @click.stop="removeModuleImage(module.id, image.id)"
                    >
                      <el-icon><Delete /></el-icon>
                    </button>
                  </div>
                  <div v-if="image.description" class="overlay-desc">{{ image.description }}</div>
                </div>
              </div>

              <div class="auto-shot-image-card-foot">
                <span class="auto-shot-image-card-source">{{ module.title }}</span>
                <el-button
                  v-if="!readonly && isModuleSelectable(module)"
                  size="small"
                  class="auto-shot-pick-btn"
                  :type="isImageSelected(image) ? 'success' : 'primary'"
                  :plain="!isImageSelected(image)"
                  @click.stop="toggleImageSelection(module, image)"
                >
                  {{ isImageSelected(image) ? '已选中' : '加入确认列' }}
                </el-button>
                <span
                  v-else-if="!readonly && !canIncludeModuleInFinalConfirmation(module)"
                  class="auto-shot-image-card-note"
                >
                  该结果不汇入确认列
                </span>
                <span
                  v-else-if="!readonly"
                  class="auto-shot-image-card-note"
                >
                  该结果仅展示，不支持加入确认列
                </span>
                <span class="auto-shot-image-card-index">第 {{ image.variantIndex }} 张</span>
              </div>
            </div>

            <div
              v-for="index in getModuleRunningCount(module.id)"
              :key="`${module.id}-running-${index}`"
              class="result-card result-card--loading auto-shot-image-card"
            >
              <div class="skeleton-img">
                <div class="skeleton-spinner">
                  <div class="spinner-ring"></div>
                  <el-icon class="spinner-icon"><MagicStick /></el-icon>
                </div>
                <p class="skeleton-text">生成中...</p>
              </div>
            </div>

            <div
              v-for="index in getModulePendingCount(module.id)"
              :key="`${module.id}-pending-${index}`"
              class="result-card result-card--pending auto-shot-image-card"
            >
              <div class="pending-body">
                <el-icon class="pending-clock"><Clock /></el-icon>
                <p class="skeleton-text">排队中</p>
              </div>
            </div>
          </div>

          <div v-if="getModuleDescription(module.id)" class="generation-desc">
            <el-icon><Picture /></el-icon>
            <span>{{ getModuleDescription(module.id) }}</span>
          </div>

          <div v-if="getModuleErrorText(module)" class="auto-shot-error">
            {{ getModuleErrorText(module) }}
          </div>
        </div>
      </div>
    </div>

    <div v-else class="workflow-automation-empty">
      <div class="workflow-automation-empty-icon">
        <el-icon><MagicStick /></el-icon>
      </div>
    </div>

    <el-image-viewer
      v-if="previewVisible"
      :url-list="previewUrlList"
      :initial-index="previewIndex"
      @close="previewVisible = false"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Clock,
  Delete,
  Download,
  Edit,
  Loading,
  MagicStick,
  Picture,
  ZoomIn,
} from '@element-plus/icons-vue'

import { downloadImage } from '@/api/imageStudio'
import { useGenerateQueueStore } from '@/store/generateQueue'

import type {
  AutomationModuleDefinition,
  BindingDefinition,
  PreflightModuleDefinition,
  WorkflowConfirmationMaterial,
  WorkflowImageAsset,
  WorkflowModuleDefinition,
  WorkflowPreflightRuntimeState,
  WorkflowResolvedBindingValue,
} from '../types/workflow'
import {
  buildWorkflowDetailKey,
  convertAutomationResultsToConfirmationMaterials,
  createOssWorkflowImageAsset,
  ensureWorkflowImageAssetsOnOss,
  getResolvedBindingValueCount,
  renderWorkflowPromptTemplate,
  resolveBindingRuntimeValue,
  resolveBindingRuntimeValues,
} from '../workflow-runtime-utils'

defineOptions({ name: 'WorkflowAutomationWorkbench' })

interface AutomationResultImage extends WorkflowImageAsset {
  detailKey: string
  sourceKey: string
  sourceTitle: string
  variantIndex: number
}

interface AutomationModuleRuntimeState {
  images: AutomationResultImage[]
  description: string
  error: string
  taskId: string
  runId: number
  preparing: boolean
  referenceAssetCache: Record<string, WorkflowImageAsset>
}

const props = withDefaults(defineProps<{
  modules: WorkflowModuleDefinition[]
  preflightRuntimeState?: WorkflowPreflightRuntimeState
  selectedImageIds?: string[]
  readonly?: boolean
}>(), {
  preflightRuntimeState: () => ({}),
  selectedImageIds: () => [],
  readonly: true,
})

const emit = defineEmits<{
  (event: 'edit-module', module: AutomationModuleDefinition): void
  (event: 'delete-module', module: AutomationModuleDefinition): void
  (event: 'selection-change', materials: WorkflowConfirmationMaterial[]): void
}>()

const queueStore = useGenerateQueueStore()
const activeModuleId = ref('')
const isGeneratingAll = ref(false)
const previewVisible = ref(false)
const previewUrlList = ref<string[]>([])
const previewIndex = ref(0)
const moduleStates = reactive<Record<string, AutomationModuleRuntimeState>>({})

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

const selectedImageIdSet = computed(() =>
  new Set((Array.isArray(props.selectedImageIds) ? props.selectedImageIds : []).filter(Boolean)),
)

const activeModule = computed(() =>
  automationModules.value.find(module => module.id === activeModuleId.value) || automationModules.value[0] || null,
)

const runnableAutomationModules = computed(() =>
  automationModules.value.filter(module => isRunnableModule(module)),
)

const blockedAutomationModules = computed(() =>
  automationModules.value.filter(module => !isRunnableModule(module)),
)

const totalGenerateCount = computed(() =>
  runnableAutomationModules.value.reduce((sum, module) => sum + resolveGenerateCount(module), 0),
)

const hasAnyAutomationTasksInFlight = computed(() =>
  automationModules.value.some(module => hasActiveTask(module.id)),
)

const isPreparingAnyModule = computed(() =>
  automationModules.value.some(module => isPreparingModule(module.id)),
)

const allSelectableConfirmationMaterials = computed(() =>
  automationModules.value.flatMap(module =>
    isModuleSelectable(module) ? getModuleConfirmationMaterials(module) : [],
  ),
)

const selectedImageIdsSignature = computed(() =>
  (Array.isArray(props.selectedImageIds) ? props.selectedImageIds : [])
    .filter(Boolean)
    .join('|'),
)

const availableSelectableImageIdsSignature = computed(() =>
  allSelectableConfirmationMaterials.value
    .map(material => material.id)
    .filter(Boolean)
    .join('|'),
)

const activeTaskProgress = computed(() =>
  automationModules.value.reduce(
    (progress, module) => {
      const task = getModuleTask(module.id)
      if (!task || !['pending', 'running'].includes(task.status)) return progress
      progress.done += task.doneCount
      progress.total += task.count
      return progress
    },
    { done: 0, total: 0 },
  ),
)

const blockedSummaryText = computed(() => {
  const summaries = blockedAutomationModules.value
    .map(module => {
      const labels = getMissingDependencyLabels(module)
      if (!labels.length) return ''
      return `${module.title} 缺少 ${labels.join('、')}`
    })
    .filter(Boolean)

  return summaries.join('；')
})

const actionNote = computed(() => {
  if (!automationModules.value.length) return ''

  if (hasAnyAutomationTasksInFlight.value || isPreparingAnyModule.value) {
    if (activeTaskProgress.value.total > 0) {
      return `当前批次正在按队列同步生成，进度 ${activeTaskProgress.value.done} / ${activeTaskProgress.value.total}。`
    }

    return '当前正在准备依赖素材并加入生成队列，结果会按模块陆续回填。'
  }

  if (!runnableAutomationModules.value.length) {
    return blockedSummaryText.value || '当前没有可执行的自动化模块。'
  }

  if (blockedAutomationModules.value.length) {
    return `当前可执行 ${runnableAutomationModules.value.length} 个模块，共生成 ${totalGenerateCount.value} 张图片；${blockedSummaryText.value}`
  }

  if (!activeModule.value) {
    return `共配置 ${automationModules.value.length} 个自动化模块，当前批次可生成 ${totalGenerateCount.value} 张图片。`
  }

  const dependencyLabels = getDependencyLabels(activeModule.value)
  if (dependencyLabels.length) {
    return `当前选中「${activeModule.value.title}」，会消费 ${dependencyLabels.join('、')} 的输出并生成 ${resolveGenerateCount(activeModule.value)} 张图片。`
  }

  return `当前选中「${activeModule.value.title}」，该模块无前置依赖，可直接生成 ${resolveGenerateCount(activeModule.value)} 张图片。`
})

const generateButtonText = computed(() => {
  if (hasAnyAutomationTasksInFlight.value && activeTaskProgress.value.total > 0) {
    return `生成中 ${activeTaskProgress.value.done} / ${activeTaskProgress.value.total}`
  }

  if (isGeneratingAll.value || isPreparingAnyModule.value) {
    return '准备中...'
  }

  return totalGenerateCount.value ? `一键生成 ${totalGenerateCount.value} 张` : '一键生成'
})

watch(
  automationModules,
  modules => {
    syncModuleStates(modules)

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

watch(
  [availableSelectableImageIdsSignature, selectedImageIdsSignature],
  () => {
    syncSelectionWithAvailableImages()
  },
  { immediate: true },
)

function isPreflightModule(module: WorkflowModuleDefinition): module is PreflightModuleDefinition {
  return module.type === 'preflight'
}

function isAutomationModule(module: WorkflowModuleDefinition): module is AutomationModuleDefinition {
  return module.type === 'automation'
}

function createAutomationModuleState(): AutomationModuleRuntimeState {
  return {
    images: [],
    description: '',
    error: '',
    taskId: '',
    runId: 0,
    preparing: false,
    referenceAssetCache: {},
  }
}

function syncModuleStates(modules: AutomationModuleDefinition[]) {
  const activeIdSet = new Set(modules.map(module => module.id))

  Object.keys(moduleStates).forEach(moduleId => {
    if (!activeIdSet.has(moduleId)) {
      delete moduleStates[moduleId]
    }
  })

  modules.forEach(module => {
    if (!moduleStates[module.id]) {
      moduleStates[module.id] = createAutomationModuleState()
    }
  })
}

function getModuleState(moduleId: string) {
  if (!moduleStates[moduleId]) {
    moduleStates[moduleId] = createAutomationModuleState()
  }

  return moduleStates[moduleId]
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

function getResolvedBindings(module: AutomationModuleDefinition): WorkflowResolvedBindingValue[] {
  return resolveBindingRuntimeValues(module.bindings, props.preflightRuntimeState, props.modules)
}

function getDependencyLabels(module: AutomationModuleDefinition) {
  return module.bindings.map(getBindingLabel)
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

function hasDeletedDependencies(module: AutomationModuleDefinition) {
  if (!module.bindings.length) return false

  return getResolvedBindings(module).some(binding => binding.status === 'deleted')
}

function isDependencyReady(module: AutomationModuleDefinition) {
  if (!module.bindings.length) return true

  return module.bindings.every(binding => getBindingResolvedCount(binding) > 0)
}

function isRunnableModule(module: AutomationModuleDefinition) {
  return !hasDeletedDependencies(module) && isDependencyReady(module)
}

function canIncludeModuleInFinalConfirmation(module: AutomationModuleDefinition) {
  return module.result?.includeInFinalConfirmation !== false
}

function isModuleSelectable(module: AutomationModuleDefinition) {
  return canIncludeModuleInFinalConfirmation(module) && module.result?.selectable !== false
}

function getModuleTask(moduleId: string) {
  const taskId = getModuleState(moduleId).taskId
  if (!taskId) return null
  return queueStore.tasks.find(task => task.id === taskId) || null
}

function hasActiveTask(moduleId: string) {
  const task = getModuleTask(moduleId)
  return Boolean(task && ['pending', 'running'].includes(task.status))
}

function getModuleRunningCount(moduleId: string) {
  const task = getModuleTask(moduleId)
  if (!task || task.status !== 'running') return 0
  return Math.max(task.startedCount - task.doneCount, 0)
}

function getModulePendingCount(moduleId: string) {
  const task = getModuleTask(moduleId)
  if (!task) return 0
  return Math.max(task.count - task.startedCount, 0)
}

function isPreparingModule(moduleId: string) {
  return Boolean(getModuleState(moduleId).preparing)
}

function getModuleImages(moduleId: string) {
  return getModuleState(moduleId).images
}

function getModuleDescription(moduleId: string) {
  return getModuleState(moduleId).description
}

function getModuleConfirmationMaterials(module: AutomationModuleDefinition) {
  return convertAutomationResultsToConfirmationMaterials(module, getModuleImages(module.id))
}

function buildSelectedConfirmationMaterials(selectedIds = props.selectedImageIds) {
  const selectedIdSet = new Set((Array.isArray(selectedIds) ? selectedIds : []).filter(Boolean))
  return allSelectableConfirmationMaterials.value.filter(material => selectedIdSet.has(material.id))
}

function emitSelectionChange(selectedIds = props.selectedImageIds) {
  emit('selection-change', buildSelectedConfirmationMaterials(selectedIds))
}

function isImageSelected(image: AutomationResultImage | null | undefined) {
  return Boolean(image?.id && selectedImageIdSet.value.has(image.id))
}

function toggleImageSelection(module: AutomationModuleDefinition, image: AutomationResultImage) {
  if (!isModuleSelectable(module) || !image?.id) return

  const nextSelectedIds = new Set(selectedImageIdSet.value)
  if (nextSelectedIds.has(image.id)) {
    nextSelectedIds.delete(image.id)
  } else {
    nextSelectedIds.add(image.id)
  }

  emitSelectionChange(Array.from(nextSelectedIds))
}

function areAllModuleImagesSelected(module: AutomationModuleDefinition) {
  const materials = isModuleSelectable(module) ? getModuleConfirmationMaterials(module) : []
  return Boolean(materials.length && materials.every(material => selectedImageIdSet.value.has(material.id)))
}

function selectAllModuleImages(module: AutomationModuleDefinition) {
  if (!isModuleSelectable(module)) return

  const nextSelectedIds = new Set(selectedImageIdSet.value)
  getModuleConfirmationMaterials(module).forEach(material => {
    if (material.id) {
      nextSelectedIds.add(material.id)
    }
  })

  emitSelectionChange(Array.from(nextSelectedIds))
}

function syncSelectionWithAvailableImages() {
  const selectedIds = (Array.isArray(props.selectedImageIds) ? props.selectedImageIds : []).filter(Boolean)
  if (!selectedIds.length) return

  const availableIdSet = new Set(
    allSelectableConfirmationMaterials.value
      .map(material => material.id)
      .filter(Boolean),
  )
  const nextSelectedIds = selectedIds.filter(id => availableIdSet.has(id))

  if (nextSelectedIds.length !== selectedIds.length) {
    emitSelectionChange(nextSelectedIds)
  }
}

function getStatusText(module: AutomationModuleDefinition) {
  const state = getModuleState(module.id)
  const task = getModuleTask(module.id)

  if (state.preparing) return '准备素材'
  if (task?.status === 'running') return `生成中 ${task.doneCount} / ${task.count}`
  if (task?.status === 'pending') return `排队中 ${task.count}`
  if (task?.status === 'failed') return '生成失败'
  if (task?.status === 'done' || state.images.length) {
    return `已完成 ${state.images.length || task?.successCount || 0} 张`
  }
  if (!isRunnableModule(module)) return '待补素材'
  return '待生成'
}

function getStatusType(module: AutomationModuleDefinition) {
  const state = getModuleState(module.id)
  const task = getModuleTask(module.id)

  if (hasDeletedDependencies(module)) return 'danger'
  if (state.preparing || task?.status === 'pending' || task?.status === 'running') return 'warning'
  if (task?.status === 'failed' || state.error) return 'danger'
  if (task?.status === 'done' || state.images.length) return 'success'
  if (!isRunnableModule(module)) return 'info'
  return 'info'
}

function getEmptyTitle(module: AutomationModuleDefinition) {
  if (!isRunnableModule(module)) return '素材未就绪'
  return '等待生成'
}

function getEmptyDescription(module: AutomationModuleDefinition) {
  if (!isRunnableModule(module)) {
    return `缺少依赖：${getMissingDependencyLabels(module).join('、')}`
  }

  if (!module.bindings.length) {
    return '点击生成后，该模块会直接根据当前 Prompt 批量生成结果图。'
  }

  return `点击生成后，该模块会消费 ${getDependencyText(module)} 的输出并生成 ${resolveGenerateCount(module)} 张图片。`
}

function getModuleGenerateActionText(module: AutomationModuleDefinition) {
  const existingCount = getModuleImages(module.id).length
  if (!existingCount) return '生成'
  if (module.generate?.continueGenerate !== false) return '继续生成'
  return module.generate?.resetOnRegenerate ? '重新生成' : '再次生成'
}

function canGenerateModule(module: AutomationModuleDefinition) {
  return !props.readonly
    && !hasActiveTask(module.id)
    && !isPreparingModule(module.id)
    && isRunnableModule(module)
}

function dedupeOssPaths(paths: Array<string | null | undefined>) {
  return Array.from(new Set(paths.filter((path): path is string => Boolean(path))))
}

function getCachedReferenceAsset(moduleId: string, asset: WorkflowImageAsset) {
  const cache = getModuleState(moduleId).referenceAssetCache
  return cache[asset.id] || asset
}

async function prepareModuleRun(module: AutomationModuleDefinition) {
  const state = getModuleState(module.id)
  const missingLabels = getMissingDependencyLabels(module)

  if (missingLabels.length) {
    state.error = `当前缺少：${missingLabels.join('、')}`
    return null
  }

  const renderedPrompt = renderWorkflowPromptTemplate({
    template: module.prompt?.template || '',
    bindings: module.bindings,
    modules: props.modules,
    preflightRuntimeState: props.preflightRuntimeState,
  })

  if (renderedPrompt.missingTokens.length) {
    state.error = '当前 Prompt 中存在无效依赖引用，请先回编辑器修复。'
    return null
  }

  const referenceAssets = getResolvedBindings(module).flatMap(binding => binding.imageAssets)

  try {
    const preparedReferenceAssets = referenceAssets.map(asset => getCachedReferenceAsset(module.id, asset))
    const { assets, ossPaths } = await ensureWorkflowImageAssetsOnOss(preparedReferenceAssets)
    assets.forEach(asset => {
      if (asset.id) {
        state.referenceAssetCache[asset.id] = asset
      }
    })

    const prompt = renderedPrompt.prompt.trim()
    const finalOssPaths = dedupeOssPaths(ossPaths)

    if (!prompt && !finalOssPaths.length) {
      state.error = '当前 Prompt 与参考图都为空，无法生成。'
      return null
    }

    return {
      prompt,
      ossRefPaths: finalOssPaths,
    }
  } catch (error) {
    state.error = error instanceof Error ? error.message : '参考图上传失败，请稍后重试。'
    return null
  }
}

function buildResultImages(
  module: AutomationModuleDefinition,
  images: Array<Record<string, any>> = [],
  description: string,
  startVariantIndex: number,
) {
  const sourceKey = `workflow-automation:${module.id}`

  return images.reduce<AutomationResultImage[]>((acc, image, index) => {
    const variantIndex = startVariantIndex + index + 1
    const normalized = createOssWorkflowImageAsset({
      ...image,
      id: image.id || `${sourceKey}-${Date.now()}-${variantIndex}`,
      url: image.url,
      ossPath: image.ossPath || null,
      mimeType: image.mimeType || null,
      description: description || image.description || '',
      variantIndex,
      sourceKey,
      sourceTitle: module.title,
    })

    if (!normalized) return acc

    acc.push({
      ...normalized,
      detailKey: buildWorkflowDetailKey(sourceKey, normalized.id || normalized.url),
      sourceKey,
      sourceTitle: module.title,
      variantIndex,
    })
    return acc
  }, [])
}

async function enqueueAutomationTask(
  module: AutomationModuleDefinition,
  options: { resetResults?: boolean } = {},
) {
  const state = getModuleState(module.id)

  if (hasActiveTask(module.id)) {
    return { ok: false, reason: 'active' as const }
  }

  state.error = ''
  state.preparing = true

  try {
    const prepared = await prepareModuleRun(module)
    if (!prepared) {
      return { ok: false, reason: 'prepare' as const }
    }

    const nextRunId = state.runId + 1
    const resetResults = Boolean(options.resetResults)
    const enqueued = queueStore.enqueue({
      prompt: prepared.prompt,
      ossRefPaths: prepared.ossRefPaths,
      aspectRatio: resolveAspectRatio(module),
      resolution: resolveResolution(module),
      count: resolveGenerateCount(module),
      onOneFinished: ({ images, description }) => {
        const targetState = getModuleState(module.id)
        if (targetState.runId !== nextRunId) return

        const nextImages = buildResultImages(
          module,
          Array.isArray(images) ? images : [],
          description || '',
          targetState.images.length,
        )

        targetState.images.push(...nextImages)
        targetState.description = description || targetState.description
        targetState.error = ''
      },
    })

    if (!enqueued) {
      state.error = '当前队列已满，请稍后再试。'
      return { ok: false, reason: 'queue' as const }
    }

    state.runId = nextRunId
    if (resetResults) {
      state.images = []
      state.description = ''
    }
    state.taskId = queueStore.tasks[queueStore.tasks.length - 1]?.id || ''
    return { ok: true as const }
  } finally {
    state.preparing = false
  }
}

async function handleGenerateAll() {
  if (props.readonly || !runnableAutomationModules.value.length) {
    ElMessage.warning(blockedSummaryText.value || '当前没有可执行的自动化模块')
    return
  }

  isGeneratingAll.value = true
  let failedCount = 0

  try {
    for (const module of runnableAutomationModules.value) {
      const shouldReset = getModuleImages(module.id).length > 0 && module.generate?.resetOnRegenerate === true
      const result = await enqueueAutomationTask(module, { resetResults: shouldReset })
      if (!result.ok) {
        failedCount += 1
      }
    }
  } finally {
    isGeneratingAll.value = false
  }

  if (failedCount > 0) {
    ElMessage.warning(`有 ${failedCount} 个模块未能加入生成队列，请检查对应卡片提示。`)
    return
  }

  if (blockedAutomationModules.value.length) {
    ElMessage.warning(`已跳过 ${blockedAutomationModules.value.length} 个未就绪模块。`)
  }
}

async function handleGenerateModule(module: AutomationModuleDefinition) {
  if (!canGenerateModule(module)) {
    if (!isRunnableModule(module)) {
      ElMessage.warning(`当前缺少：${getMissingDependencyLabels(module).join('、')}`)
    }
    return
  }

  const shouldReset = getModuleImages(module.id).length > 0
    && module.generate?.continueGenerate === false
    && module.generate?.resetOnRegenerate !== false

  const result = await enqueueAutomationTask(module, { resetResults: shouldReset })
  if (!result.ok) {
    ElMessage.warning(getModuleState(module.id).error || '当前模块未能加入生成队列')
  }
}

function getModuleErrorText(module: AutomationModuleDefinition) {
  const state = getModuleState(module.id)
  const task = getModuleTask(module.id)

  if (state.error) return state.error
  if (task?.status === 'failed') return task.lastError || '该模块本次未生成成功，请检查依赖素材或稍后重试。'
  if (task?.status === 'done' && task.successCount < task.count) {
    return task.lastError || `该模块有 ${task.count - task.successCount} 张生成失败，已保留成功结果。`
  }
  return ''
}

function normalizePreviewList(listRef: AutomationResultImage[] = []) {
  return Array.isArray(listRef) ? listRef.filter(item => item?.url) : []
}

function openPreview(image: AutomationResultImage | null | undefined, listRef: AutomationResultImage[] = []) {
  const list = normalizePreviewList(listRef)
  if (!image?.url || !list.length) return
  previewUrlList.value = list.map(item => item.url)
  previewIndex.value = Math.max(list.findIndex(item => item.id === image.id), 0)
  previewVisible.value = true
}

function downloadOne(image: AutomationResultImage) {
  downloadImage(image)
}

function removeModuleImage(moduleId: string, imageId: string) {
  const state = getModuleState(moduleId)
  const index = state.images.findIndex(image => image.id === imageId)
  if (index !== -1) {
    state.images.splice(index, 1)
    if (!state.images.length && !hasActiveTask(moduleId)) {
      state.description = ''
      state.error = ''
      state.taskId = ''
    }
  }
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

.spin {
  animation: workflow-automation-spin 1.2s linear infinite;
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

.auto-shot-result-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.result-card {
  min-width: 0;
  overflow: hidden;
  border-radius: var(--radius-md);
  border: 1px solid var(--card-border);
  background: #fff;
  transition: transform var(--transition-base), box-shadow var(--transition-base), border-color var(--transition-base);
}

.result-card--selected {
  border-color: rgba(16, 185, 129, 0.42);
  box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.16);
}

.result-img-wrap {
  position: relative;
  overflow: hidden;
  background: rgba(248, 250, 252, 0.8);
}

.result-img-wrap--portrait {
  aspect-ratio: 4 / 5;
}

.result-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.result-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 4px 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.72);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
}

.result-overlay {
  position: absolute;
  inset: auto 8px 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  opacity: 0;
  transform: translateY(6px);
  transition: opacity var(--transition-base), transform var(--transition-base);
}

.result-card:hover .result-overlay {
  opacity: 1;
  transform: translateY(0);
}

.result-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--card-shadow-hover);
}

.overlay-actions {
  display: flex;
  gap: 8px;
}

.ov-btn {
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.92);
  color: var(--text-primary);
  cursor: pointer;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.14);
}

.ov-btn--danger {
  color: #dc2626;
}

.overlay-desc {
  max-width: 100%;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.72);
  color: #fff;
  font-size: 11px;
  line-height: 1.5;
}

.auto-shot-image-card-foot {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  padding: 10px 12px 12px;
}

.auto-shot-image-card-source {
  min-width: 0;
  color: var(--text-secondary);
  font-weight: 600;
  font-size: 12px;
}

.auto-shot-image-card-index {
  color: var(--text-placeholder);
  font-size: 11px;
}

.auto-shot-pick-btn {
  width: 100%;
  margin: 0;
}

.auto-shot-image-card-note {
  font-size: 11px;
  line-height: 1.5;
  color: var(--text-placeholder);
}

.result-card--loading,
.result-card--pending {
  min-height: 0;
}

.skeleton-img,
.pending-body {
  aspect-ratio: 4 / 5;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: linear-gradient(180deg, rgba(248, 250, 252, 1) 0%, rgba(241, 245, 249, 0.88) 100%);
}

.skeleton-spinner {
  position: relative;
  width: 54px;
  height: 54px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.spinner-ring {
  position: absolute;
  inset: 0;
  border-radius: 999px;
  border: 3px solid rgba(14, 165, 233, 0.18);
  border-top-color: rgba(14, 165, 233, 0.9);
  animation: workflow-automation-spin 1s linear infinite;
}

.spinner-icon,
.pending-clock {
  font-size: 20px;
  color: var(--brand-accent);
}

.skeleton-text {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.generation-desc {
  display: inline-flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: rgba(248, 250, 252, 0.86);
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 1.6;
}

.auto-shot-error {
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: rgba(254, 242, 242, 0.88);
  color: #b91c1c;
  font-size: 12px;
  line-height: 1.6;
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

@keyframes workflow-automation-spin {
  from {
    transform: rotate(0deg);
  }

  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 960px) {
  .auto-shot-option-list,
  .auto-shot-result-grid {
    grid-template-columns: 1fr;
  }

  .workflow-automation-option-head,
  .workflow-automation-option-title-wrap {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
