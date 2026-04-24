<template>
  <div class="workflow-preflight-workbench">
    <div v-if="preflightModules.length" class="workflow-detail-tabs-wrap">
      <div class="workflow-detail-selected-row">
        <div
          v-for="module in preflightModules"
          :key="module.id"
          class="workflow-detail-selected-card"
          :class="{
            'workflow-detail-selected-card--active': activeModuleId === module.id,
            'workflow-detail-selected-card--invalid': hasInvalidDependencies(module),
          }"
          @click="activeModuleId = module.id"
        >
          <div class="workflow-detail-selected-head">
            <div class="workflow-detail-selected-name">{{ module.title }}</div>

            <div v-if="props.readonly" class="workflow-detail-selected-actions">
              <el-button
                text
                size="small"
                :icon="Edit"
                class="workflow-detail-selected-action"
                @click.stop="handleEditModule(module)"
              />
              <el-button
                text
                size="small"
                :icon="Delete"
                class="workflow-detail-selected-action workflow-detail-selected-action--danger"
                @click.stop="handleDeleteModule(module)"
              />
            </div>
          </div>

          <div
            v-if="module.output.valueType === 'text'"
            class="workflow-detail-selected-prompt"
            :class="{ 'workflow-detail-selected-prompt--ready': Boolean(getModuleTextOutput(module).trim()) }"
          >
            <div class="workflow-detail-selected-prompt-status">
              {{ getModuleTextOutput(module).trim() ? '已生成' : '未生成' }}
            </div>
            <div class="workflow-detail-selected-prompt-text">
              {{ getModuleTextOutputSummary(module) }}
            </div>
          </div>

          <div
            v-else-if="getModuleOutputPreview(module)"
            class="workflow-detail-selected-preview"
            @click.stop="openImagePreview(getModuleOutputImages(module), getModuleOutputPreview(module)?.id)"
          >
            <img :src="getModuleOutputPreview(module)?.url" loading="lazy" />
            <div
              v-if="!props.readonly"
              class="workflow-detail-selected-preview-overlay"
            >
              <button
                type="button"
                class="workflow-detail-selected-preview-action"
                @click.stop="handleAddModuleOutputsToConfirmation(module)"
              >
                <el-icon><Plus /></el-icon>
              </button>
              <button
                type="button"
                class="workflow-detail-selected-preview-action workflow-detail-selected-preview-action--danger"
                @click.stop="removeModulePreviewImage(module)"
              >
                <el-icon><Delete /></el-icon>
              </button>
            </div>
            <div
              v-if="getModuleOutputExtraCount(module) > 0"
              class="workflow-detail-selected-more"
            >
              +{{ getModuleOutputExtraCount(module) }}
            </div>
          </div>

          <div
            v-else-if="hasModulePendingSelection(module)"
            class="workflow-detail-selected-preview workflow-detail-selected-preview--empty workflow-detail-selected-preview--pending"
          >
            <el-icon><Picture /></el-icon>
            <span>待选择</span>
            <span class="workflow-detail-selected-upload-hint">请在下方结果区手动选择</span>
          </div>

          <el-upload
            v-else-if="module.output.allowManualUpload && !props.readonly"
            class="workflow-detail-selected-preview workflow-detail-upload"
            :auto-upload="false"
            accept="image/*"
            :show-file-list="false"
            :on-change="file => handleOutputImageUpload(module, file)"
          >
            <div class="workflow-detail-selected-upload-body">
              <el-icon><Picture /></el-icon>
              <span>未选中</span>
              <span class="workflow-detail-selected-upload-hint">点击上传</span>
            </div>
          </el-upload>

          <div
            v-else-if="module.output.allowManualUpload"
            class="workflow-detail-selected-preview workflow-detail-upload"
          >
            <div class="workflow-detail-selected-upload-body">
              <el-icon><Picture /></el-icon>
              <span>未选中</span>
              <span class="workflow-detail-selected-upload-hint">编辑态禁用</span>
            </div>
          </div>

          <div v-else class="workflow-detail-selected-preview workflow-detail-selected-preview--empty">
            <el-icon><Picture /></el-icon>
            <span>未选中</span>
          </div>
        </div>
      </div>

      <section
        v-if="activeModule && activeModuleState"
        class="workflow-module-panel"
      >
        <div v-if="activeInputFields.length" class="workflow-module-field-list">
          <article
            v-for="field in activeInputFields"
            :key="field.id"
            class="workflow-module-field-card"
            :class="{ 'workflow-module-field-card--image': isImageField(field) }"
          >
            <div class="workflow-module-field-head">
              <div class="workflow-module-field-title">
                <span>{{ field.label }}</span>
              </div>

              <span
                v-if="isImageField(field)"
                class="workflow-module-field-count"
              >
                {{ getFieldImageList(activeModule.id, field).length }} / {{ getFieldMaxItems(field) }}
              </span>
            </div>

            <div v-if="isImageField(field)" class="workflow-upload-field">
              <el-upload
                v-if="!props.readonly"
                v-show="!getFieldImageList(activeModule.id, field).length"
                class="workflow-upload-trigger"
                :auto-upload="false"
                accept="image/*"
                :show-file-list="false"
                :on-change="file => handleFieldImageUpload(activeModule.id, field, file)"
              >
                <div class="workflow-upload-dragger">
                  <div class="workflow-upload-placeholder">
                    <div class="workflow-upload-title">{{ field.placeholder || `上传${field.label}` }}</div>
                    <div class="workflow-upload-desc">
                      {{ field.description || `支持图片上传，最多 ${getFieldMaxItems(field)} 张` }}
                    </div>
                  </div>
                </div>
              </el-upload>

              <div
                v-else
                v-show="!getFieldImageList(activeModule.id, field).length"
                class="workflow-upload-dragger workflow-upload-dragger--disabled"
              >
                <div class="workflow-upload-placeholder">
                  <div class="workflow-upload-title">{{ field.placeholder || `上传${field.label}` }}</div>
                  <div class="workflow-upload-desc">
                    {{ field.description || `支持图片上传，最多 ${getFieldMaxItems(field)} 张` }}
                  </div>
                </div>
              </div>

              <div
                v-if="getFieldImageList(activeModule.id, field).length"
                class="workflow-uploaded-list"
              >
                <div v-if="!props.readonly && canAppendFieldImages(activeModule.id, field)" class="workflow-uploaded-actions">
                  <el-upload
                    :auto-upload="false"
                    accept="image/*"
                    :show-file-list="false"
                    :on-change="file => handleFieldImageUpload(activeModule.id, field, file)"
                  >
                    <el-button size="small" plain>继续上传</el-button>
                  </el-upload>
                </div>
                <div class="workflow-uploaded-grid">
                  <div
                    v-for="(image, index) in getFieldImageList(activeModule.id, field)"
                    :key="image.id"
                    class="workflow-upload-thumb"
                    @click="openImagePreview(getFieldImageList(activeModule.id, field), image.id)"
                  >
                    <img :src="image.url" :alt="image.name" loading="lazy" />
                    <div class="workflow-thumb-index">{{ index + 1 }}</div>
                    <button
                      v-if="!props.readonly"
                      type="button"
                      class="workflow-thumb-remove"
                      @click.stop="removeFieldImage(activeModule.id, field, image.id)"
                    >
                      <el-icon><Close /></el-icon>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <el-input
              v-else-if="field.type === 'text_input'"
              v-model="activeModuleState.values[field.bindKey]"
              :disabled="props.readonly"
              :placeholder="field.placeholder || `请输入${field.label}`"
            />

            <WorkflowRichTextEditor
              v-else-if="field.type === 'textarea'"
              :model-value="getFieldTextValue(activeModule.id, field)"
              :mention-items="activeModuleMentionItems"
              :readonly="props.readonly"
              :rows="4"
              :placeholder="field.placeholder || `请输入${field.label}`"
              @update:model-value="setFieldTextValue(activeModule.id, field, $event)"
            />

            <el-input-number
              v-else-if="field.type === 'number_input'"
              v-model="activeModuleState.values[field.bindKey]"
              :disabled="props.readonly"
              :min="0"
              :step="1"
              controls-position="right"
              class="workflow-number-field"
            />

            <el-switch
              v-else-if="field.type === 'switch'"
              v-model="activeModuleState.values[field.bindKey]"
              :disabled="props.readonly"
              inline-prompt
              active-text="开"
              inactive-text="关"
            />

            <el-select
              v-else-if="field.type === 'select'"
              v-model="activeModuleState.values[field.bindKey]"
              :disabled="props.readonly"
              class="workflow-select-field"
              :placeholder="field.placeholder || `请选择${field.label}`"
            >
              <el-option
                v-for="option in field.options || []"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>

            <el-select
              v-else-if="field.type === 'multi_select'"
              v-model="activeModuleState.values[field.bindKey]"
              :disabled="props.readonly"
              multiple
              collapse-tags
              collapse-tags-tooltip
              class="workflow-select-field"
              :placeholder="field.placeholder || `请选择${field.label}`"
            >
              <el-option
                v-for="option in field.options || []"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>

            <div v-else class="workflow-field-unsupported">
              当前字段类型暂未适配：{{ field.type }}
            </div>
          </article>
        </div>

        <article
          v-if="activeModule && activeTextOutputField"
          class="workflow-module-field-card workflow-module-field-card--output"
        >
          <div class="workflow-module-field-head">
            <div class="workflow-module-field-title">
              <span>{{ activeTextOutputField.label }}</span>
            </div>
          </div>

          <el-input
            v-model="activeModuleState.values[activeTextOutputField.bindKey]"
            type="textarea"
            :rows="5"
            :disabled="props.readonly"
            :placeholder="activeTextOutputField.placeholder || `请输入${activeTextOutputField.label}`"
          />
        </article>

        <div
          v-if="showActiveResultGrid || showActiveUnsupportedGenerationHint"
          class="workflow-module-result-section"
        >
          <div class="workflow-module-result-head">
            <div class="workflow-module-result-title">
              结果区
            </div>
          </div>

          <div
            v-if="showActiveUnsupportedGenerationHint"
            class="workflow-module-result-hint"
          >
            当前模块不支持手动生成结果图
          </div>

          <div
            v-if="showActiveResultGrid"
            class="workflow-module-result-grid"
          >
            <div
              v-for="(image, index) in getModuleOutputImages(activeModule)"
              :key="image.id"
              class="workflow-module-result-card"
              :class="{ 'workflow-module-result-card--selected': isOutputImageSelected(activeModule, image.id) }"
            >
              <div
                class="workflow-module-result-wrap"
                @click="openImagePreview(getModuleOutputImages(activeModule), image.id)"
              >
                <img :src="image.url" :alt="image.name || image.description || activeModule.title" loading="lazy" />
                <div class="workflow-module-result-badge">
                  方案 {{ image.variantIndex ?? index + 1 }}
                </div>
                <div class="workflow-module-result-overlay">
                  <div class="workflow-module-result-actions">
                    <button
                      v-if="activeModule.output.selectionMode !== 'none'"
                      type="button"
                      class="workflow-module-result-action"
                      :class="{ 'workflow-module-result-action--active': isOutputImageSelected(activeModule, image.id) }"
                      @click.stop="toggleOutputImageSelection(activeModule, image.id)"
                    >
                      {{ getOutputSelectionActionText(activeModule, image.id) }}
                    </button>
                    <button
                      type="button"
                      class="workflow-module-result-action"
                      @click.stop="openImagePreview(getModuleOutputImages(activeModule), image.id)"
                    >
                      查看
                    </button>
                    <button
                      v-if="!props.readonly"
                      type="button"
                      class="workflow-module-result-action workflow-module-result-action--danger"
                      @click.stop="removeOutputImage(activeModule, image.id)"
                    >
                      删除
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div
              v-for="i in getModuleRemainingLoadingCount(activeModule)"
              :key="`workflow-result-loading-${activeModule.id}-${i}`"
              class="workflow-module-result-card workflow-module-result-card--loading"
            >
              <div class="workflow-module-result-skeleton">
                <div class="workflow-module-result-spinner">
                  <div class="workflow-module-result-spinner-ring"></div>
                  <el-icon class="workflow-module-result-spinner-icon"><Picture /></el-icon>
                </div>
                <p class="workflow-module-result-skeleton-text">生成中...</p>
              </div>
            </div>
          </div>
        </div>

        <div
          v-if="showActiveGenerateAction"
          class="workflow-module-generate-section"
        >
          <el-button
            type="primary"
            plain
            class="workflow-module-generate-btn"
            :loading="Boolean(activeModuleState?.generating)"
            :disabled="isActiveGenerateDisabled"
            @click="handleGenerateModule(activeModule)"
          >
            {{ activeGenerateButtonText }}
          </el-button>

          <div
            v-if="activeModuleDependencyLabels.length"
            class="workflow-module-dependency-list"
          >
            <span class="workflow-module-dependency-label">依赖项</span>
            <div class="workflow-module-dependency-tags">
              <span
                v-for="label in activeModuleDependencyLabels"
                :key="label"
                class="workflow-module-dependency-tag"
              >
                {{ label }}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>

    <div v-else class="workflow-preflight-empty">
      <div class="workflow-preflight-empty-icon">
        <el-icon><Picture /></el-icon>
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
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { UploadFile } from 'element-plus'
import {
  Close,
  Delete,
  Edit,
  Picture,
  Plus,
} from '@element-plus/icons-vue'
import { generateMultiple } from '@/api/imageStudio'
import { useAuthStore } from '@/store/auth'
import WorkflowRichTextEditor from './workflow-rich-text-editor.vue'
import type {
  BindingDefinition,
  ModuleFormDefinition,
  PreflightModuleDefinition,
  WorkflowConfirmationMaterial,
  WorkflowImageAsset,
  WorkflowModuleDefinition,
  WorkflowPreflightRuntimeState,
} from '../types/workflow'
import {
  buildMentionItemsFromBindings,
  buildMentionItemsFromFormFields,
  renderBindingTemplateAsPlainText,
} from './workflow-rich-text-utils'
import {
  buildWorkflowConfirmationMaterial,
  createLocalWorkflowImageAsset,
  createOssWorkflowImageAsset,
  ensureWorkflowImageAssetOnOss,
  ensureWorkflowImageAssetsOnOss,
  getResolvedBindingValueCount,
  normalizeWorkflowImageAssetList,
  renderWorkflowPromptTemplate,
  resolveBindingRuntimeValue,
} from '../workflow-runtime-utils'

defineOptions({ name: 'WorkflowPreflightWorkbench' })

interface ModuleRuntimeState {
  values: Record<string, unknown>
  outputImages: WorkflowImageAsset[]
  selectedOutputImageIds: string[]
  generating: boolean
  successCount: number
  generateTarget: number
}

const props = withDefaults(defineProps<{
  modules: WorkflowModuleDefinition[]
  model?: string
  readonly?: boolean
}>(), {
  model: '',
  readonly: true,
})

const emit = defineEmits<{
  (event: 'edit-module', module: PreflightModuleDefinition): void
  (event: 'delete-module', module: PreflightModuleDefinition): void
  (event: 'add-to-confirmation', materials: WorkflowConfirmationMaterial[]): void
  (event: 'runtime-state-change', state: WorkflowPreflightRuntimeState): void
}>()

const activeModuleId = ref('')
const previewVisible = ref(false)
const previewUrlList = ref<string[]>([])
const previewIndex = ref(0)
const moduleStates = reactive<Record<string, ModuleRuntimeState>>({})
const authStore = useAuthStore()

const preflightModules = computed(() =>
  props.modules
    .filter(isPreflightModule)
    .filter(module => module.enabled !== false)
    .slice()
    .sort((left, right) => left.order - right.order),
)

const activeModule = computed(() =>
  preflightModules.value.find(module => module.id === activeModuleId.value) || preflightModules.value[0] || null,
)

const activeModuleState = computed(() =>
  activeModule.value ? getModuleState(activeModule.value.id) : null,
)

const activeTextOutputField = computed(() =>
  activeModule.value ? getTextOutputField(activeModule.value) : null,
)

const activeInputFields = computed(() =>
  activeModule.value ? getInputFields(activeModule.value) : [],
)

const showActiveGenerateAction = computed(() =>
  Boolean(
    activeModule.value
    && activeModule.value.output.valueType !== 'text'
    && activeModule.value.output.supportsGeneration !== false,
  ),
)

const showActiveResultGrid = computed(() =>
  Boolean(
    activeModule.value
    && activeModule.value.output.valueType !== 'text'
    && (
      Boolean(activeModuleState.value?.generating)
      || getModuleOutputImages(activeModule.value).length
    ),
  ),
)

const showActiveUnsupportedGenerationHint = computed(() =>
  Boolean(
    activeModule.value
    && activeModule.value.output.valueType !== 'text'
    && activeModule.value.output.supportsGeneration === false,
  ),
)

const activeGenerateButtonText = computed(() => {
  if (!activeModule.value) return ''
  if (activeModuleState.value?.generating) {
    return `生成中 ${activeModuleState.value.successCount} / ${activeModuleState.value.generateTarget || resolveOutputMaxItems(activeModule.value)}`
  }
  return `生成${resolveOutputMaxItems(activeModule.value)}张图片`
})

const activeResultSectionTitle = computed(() => {
  if (!activeModule.value) return ''
  if (activeModule.value.output.selectionMode === 'none') return '生成结果'
  return `${getOutputSelectionModeLabel(activeModule.value)} · 待手动选择`
})

const activeModuleDependencyLabels = computed(() =>
  activeModule.value ? getDependencyLabels(activeModule.value) : [],
)

const activeModuleMentionItems = computed(() =>
  activeModule.value ? buildMentionItemsFromBindings(activeModule.value.bindings, props.modules) : [],
)

const preflightRuntimeState = computed<WorkflowPreflightRuntimeState>(() =>
  preflightModules.value.reduce<WorkflowPreflightRuntimeState>((acc, module) => {
    const state = moduleStates[module.id]
    const outputImages = normalizeWorkflowImageAssetList(state?.outputImages)
    const selectedIdSet = new Set(state?.selectedOutputImageIds || [])
    const selectedOutputImages = outputImages.filter(image => selectedIdSet.has(image.id))
    const textOutput = module.output.valueType === 'text'
      ? getModuleTextOutput(module).trim()
      : ''
    const outputCount = outputImages.length
    const selectedOutputCount = selectedOutputImages.length
    const textOutputCount = textOutput ? 1 : 0

    acc[module.id] = {
      outputCount,
      selectedOutputCount,
      textOutputCount,
      outputImages,
      selectedOutputImages,
      textOutput,
    }

    return acc
  }, {}),
)

const canActiveModuleGenerate = computed(() =>
  activeModule.value ? hasSatisfiedDependencies(activeModule.value) : false,
)

const isActiveGenerateDisabled = computed(() =>
  props.readonly || !canActiveModuleGenerate.value || Boolean(activeModuleState.value?.generating),
)

watch(
  preflightModules,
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
  preflightRuntimeState,
  state => {
    emit('runtime-state-change', state)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  Object.values(moduleStates).forEach(cleanupModuleState)
})

function isPreflightModule(module: WorkflowModuleDefinition): module is PreflightModuleDefinition {
  return module.type === 'preflight'
}

function syncModuleStates(modules: PreflightModuleDefinition[]) {
  const moduleIdSet = new Set(modules.map(module => module.id))

  Object.entries(moduleStates).forEach(([moduleId, state]) => {
    if (moduleIdSet.has(moduleId)) return
    cleanupModuleState(state)
    delete moduleStates[moduleId]
  })

  modules.forEach(module => {
    const nextValues = buildInitialModuleValues(module)
    const currentState = moduleStates[module.id]

    if (!currentState) {
      moduleStates[module.id] = {
        values: nextValues,
        outputImages: [],
        selectedOutputImageIds: [],
        generating: false,
        successCount: 0,
        generateTarget: 0,
      }
      return
    }

    const currentFieldKeySet = new Set(module.forms.map(field => field.bindKey))
    Object.entries(currentState.values).forEach(([bindKey, value]) => {
      if (currentFieldKeySet.has(bindKey)) return
      cleanupStateValue(value)
      delete currentState.values[bindKey]
    })

    Object.entries(nextValues).forEach(([bindKey, value]) => {
      if (bindKey in currentState.values) return
      currentState.values[bindKey] = value
    })

    if (module.output.valueType === 'text' && currentState.outputImages.length) {
      currentState.outputImages.forEach(revokePreviewImage)
      currentState.outputImages = []
    }

    syncOutputSelection(module, currentState)
  })
}

function buildInitialModuleValues(module: PreflightModuleDefinition) {
  return module.forms.reduce<Record<string, unknown>>((acc, field) => {
    acc[field.bindKey] = resolveFieldInitialValue(field)
    return acc
  }, {})
}

function resolveFieldInitialValue(field: ModuleFormDefinition) {
  if (field.defaultValue !== undefined) {
    if (Array.isArray(field.defaultValue)) {
      return [...field.defaultValue]
    }

    return field.defaultValue
  }

  if (isImageField(field)) return []
  if (field.type === 'multi_select') return []
  if (field.type === 'switch') return false
  if (field.type === 'number_input') return undefined

  return ''
}

function cleanupModuleState(state: ModuleRuntimeState) {
  Object.values(state.values).forEach(cleanupStateValue)
  state.outputImages.forEach(revokePreviewImage)
}

function cleanupStateValue(value: unknown) {
  if (Array.isArray(value)) {
    value.forEach(item => revokePreviewImage(item as WorkflowImageAsset))
    return
  }

  revokePreviewImage(value as WorkflowImageAsset)
}

function revokePreviewImage(image: WorkflowImageAsset | null | undefined) {
  if (!image?.url || !image.isObjectUrl) return
  URL.revokeObjectURL(image.url)
}

function getModuleState(moduleId: string) {
  if (!moduleStates[moduleId]) {
    moduleStates[moduleId] = {
      values: {},
      outputImages: [],
      selectedOutputImageIds: [],
      generating: false,
      successCount: 0,
      generateTarget: 0,
    }
  }

  return moduleStates[moduleId]
}

function getInputFields(module: PreflightModuleDefinition) {
  const outputField = getTextOutputField(module)
  return module.forms.filter(field => field.id !== outputField?.id)
}

function getTextOutputField(module: PreflightModuleDefinition) {
  if (module.output.valueType !== 'text') return null

  return module.forms.find(field =>
    field.type === 'textarea' && field.bindKey === 'output_text',
  ) || null
}

function getModuleTextOutput(module: PreflightModuleDefinition) {
  const outputField = getTextOutputField(module)
  if (!outputField) return ''

  const value = getModuleState(module.id).values[outputField.bindKey]
  return String(value || '')
}

function getModuleTextOutputSummary(module: PreflightModuleDefinition) {
  const text = renderBindingTemplateAsPlainText(
    getModuleTextOutput(module),
    buildModuleRuntimeMentionItems(module),
  ).trim()

  if (text) {
    return text.length > 28 ? `${text.slice(0, 28)}...` : text
  }

  if (props.readonly) {
    return '模板编辑态预览'
  }

  if (module.title.includes('背景')) {
    return '点击后上传背景图并提取背景词'
  }

  return `点击后填写${module.title}`
}

function buildModuleRuntimeMentionItems(module: PreflightModuleDefinition) {
  return [
    ...buildMentionItemsFromBindings(module.bindings, props.modules),
    ...buildMentionItemsFromFormFields(getInputFields(module)),
  ]
}

function getFieldImageList(moduleId: string, field: ModuleFormDefinition) {
  const value = getModuleState(moduleId).values[field.bindKey]
  return normalizePreviewImageList(value)
}

function getFieldTextValue(moduleId: string, field: ModuleFormDefinition) {
  const value = getModuleState(moduleId).values[field.bindKey]
  return String(value || '')
}

function setFieldTextValue(moduleId: string, field: ModuleFormDefinition, value: string) {
  getModuleState(moduleId).values[field.bindKey] = value
}

function getModuleOutputImages(module: PreflightModuleDefinition) {
  return getModuleState(module.id).outputImages
}

function getModuleSelectedOutputImages(module: PreflightModuleDefinition) {
  const state = getModuleState(module.id)
  const selectedIdSet = new Set(state.selectedOutputImageIds)
  return state.outputImages.filter(image => selectedIdSet.has(image.id))
}

function getModulePreviewImages(module: PreflightModuleDefinition) {
  if (module.output.selectionMode === 'none') {
    return getModuleOutputImages(module)
  }

  return getModuleSelectedOutputImages(module)
}

function getModuleOutputPreview(module: PreflightModuleDefinition) {
  return getModulePreviewImages(module)[0] || null
}

function getModuleOutputExtraCount(module: PreflightModuleDefinition) {
  return Math.max(getModulePreviewImages(module).length - 1, 0)
}

function hasSelectedModuleOutputImages(module: PreflightModuleDefinition) {
  return getModuleSelectedOutputImages(module).length > 0
}

function hasModulePendingSelection(module: PreflightModuleDefinition) {
  return module.output.selectionMode !== 'none'
    && getModuleOutputImages(module).length > 0
    && !hasSelectedModuleOutputImages(module)
}

function getModuleConfirmationMaterials(module: PreflightModuleDefinition) {
  const sourceKey = `workflow-preflight:${module.id}`

  return getModulePreviewImages(module).reduce<WorkflowConfirmationMaterial[]>((acc, image, index) => {
    const material = buildWorkflowConfirmationMaterial(image, {
      sourceKey,
      sourceTitle: module.title,
      variantIndex: image.variantIndex ?? index + 1,
    })

    if (material) {
      acc.push(material)
    }

    return acc
  }, [])
}

function normalizePreviewImageList(value: unknown) {
  return normalizeWorkflowImageAssetList(value)
}

function resolveFieldTypeLabel(field: ModuleFormDefinition) {
  if (field.type === 'image_upload' || field.type === 'image_list_upload') return '图片'
  if (field.type === 'number_input') return '数字'
  if (field.type === 'switch') return '开关'
  if (field.type === 'select') return '单选'
  if (field.type === 'multi_select') return '多选'
  if (field.type === 'textarea') return '长文本'
  return '文本'
}

function isImageField(field: ModuleFormDefinition) {
  return field.type === 'image_upload' || field.type === 'image_list_upload'
}

function isMultiImageField(field: ModuleFormDefinition) {
  return field.type === 'image_list_upload' || getFieldMaxItems(field) > 1
}

function getFieldMaxItems(field: ModuleFormDefinition) {
  return Math.max(1, Number(field.maxItems) || (field.type === 'image_list_upload' ? 9 : 1))
}

function canAppendFieldImages(moduleId: string, field: ModuleFormDefinition) {
  return getFieldImageList(moduleId, field).length < getFieldMaxItems(field)
}

function resolveOutputMaxItems(module: PreflightModuleDefinition) {
  return Math.max(1, Number(module.generate?.count) || 1)
}

function canAppendOutputImages(module: PreflightModuleDefinition) {
  return module.output.allowManualUpload
    && getModuleOutputImages(module).length < resolveOutputMaxItems(module)
}

function getModuleRemainingLoadingCount(module: PreflightModuleDefinition) {
  const state = getModuleState(module.id)
  if (!state.generating) return 0
  return Math.max((state.generateTarget || resolveOutputMaxItems(module)) - state.successCount, 0)
}

function syncOutputSelection(
  module: PreflightModuleDefinition,
  state = getModuleState(module.id),
  options: { autoSelectFirst?: boolean } = {},
) {
  const autoSelectFirst = Boolean(options.autoSelectFirst)
  const availableIds = new Set(state.outputImages.map(image => image.id))
  const currentSelectedIds = state.selectedOutputImageIds.filter(id => availableIds.has(id))

  if (module.output.selectionMode === 'none') {
    state.selectedOutputImageIds = []
    return
  }

  if (module.output.selectionMode === 'single') {
    if (currentSelectedIds.length) {
      state.selectedOutputImageIds = [currentSelectedIds[0]]
      return
    }

    state.selectedOutputImageIds = autoSelectFirst && state.outputImages[0]
      ? [state.outputImages[0].id]
      : []
    return
  }

  state.selectedOutputImageIds = currentSelectedIds
}

function isOutputImageSelected(module: PreflightModuleDefinition, imageId: string) {
  return getModuleState(module.id).selectedOutputImageIds.includes(imageId)
}

function toggleOutputImageSelection(module: PreflightModuleDefinition, imageId: string) {
  if (module.output.selectionMode === 'none') return

  const state = getModuleState(module.id)

  if (module.output.selectionMode === 'single') {
    state.selectedOutputImageIds = [imageId]
    return
  }

  const nextSelectedIds = new Set(state.selectedOutputImageIds)
  if (nextSelectedIds.has(imageId)) {
    nextSelectedIds.delete(imageId)
  } else {
    nextSelectedIds.add(imageId)
  }

  state.selectedOutputImageIds = state.outputImages
    .map(image => image.id)
    .filter(id => nextSelectedIds.has(id))
}

function getOutputSelectionModeLabel(module: PreflightModuleDefinition) {
  if (module.output.selectionMode === 'single') return '单选结果'
  if (module.output.selectionMode === 'multi') return '多选结果'
  return '无需选图'
}

function getOutputSelectionActionText(module: PreflightModuleDefinition, imageId: string) {
  if (!isOutputImageSelected(module, imageId)) return '选中'
  return module.output.selectionMode === 'multi' ? '已选中' : '当前选中'
}

function buildModuleCardMeta(module: PreflightModuleDefinition) {
  const dependencyText = module.bindings.length ? `依赖 ${module.bindings.length} 个模块` : '无依赖'

  if (module.output.valueType === 'text') {
    return dependencyText
  }

  const totalCount = getModuleOutputImages(module).length
  const selectedCount = getModuleSelectedOutputImages(module).length

  if (module.output.selectionMode !== 'none' && totalCount) {
    return `${selectedCount ? `已选 ${selectedCount}` : '待选图'} · ${dependencyText}`
  }

  if (totalCount) {
    return `共 ${totalCount} 张结果图 · ${dependencyText}`
  }

  return dependencyText
}

async function handleFieldImageUpload(moduleId: string, field: ModuleFormDefinition, file: UploadFile) {
  const rawFile = file.raw
  if (!rawFile || !isImageField(field)) return

  const state = getModuleState(moduleId)
  const currentList = getFieldImageList(moduleId, field)
  const maxItems = getFieldMaxItems(field)

  if (currentList.length >= maxItems) {
    ElMessage.warning(`最多上传 ${maxItems} 张图片`)
    return
  }

  try {
    const nextImage = await createUploadedPreviewImage(rawFile)

    if (!isMultiImageField(field)) {
      currentList.forEach(revokePreviewImage)
      state.values[field.bindKey] = [nextImage]
      return
    }

    state.values[field.bindKey] = [...currentList, nextImage].slice(0, maxItems)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '图片上传失败，请稍后重试')
  }
}

function removeFieldImage(moduleId: string, field: ModuleFormDefinition, imageId: string) {
  const state = getModuleState(moduleId)
  const currentList = getFieldImageList(moduleId, field)
  const target = currentList.find(item => item.id === imageId)

  if (target) {
    revokePreviewImage(target)
  }

  state.values[field.bindKey] = currentList.filter(item => item.id !== imageId)
}

async function handleOutputImageUpload(module: PreflightModuleDefinition, file: UploadFile) {
  const rawFile = file.raw
  if (!rawFile) return

  const state = getModuleState(module.id)
  const maxItems = resolveOutputMaxItems(module)

  if (state.outputImages.length >= maxItems) {
    ElMessage.warning(`最多上传 ${maxItems} 张结果图`)
    return
  }

  try {
    const nextImage = await createUploadedPreviewImage(rawFile)
    state.outputImages = [...state.outputImages, nextImage].slice(0, maxItems)
    syncOutputSelection(module, state, { autoSelectFirst: true })
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '结果图上传失败，请稍后重试')
  }
}

function removeOutputImage(module: PreflightModuleDefinition, imageId: string) {
  const state = getModuleState(module.id)
  const target = state.outputImages.find(item => item.id === imageId)

  if (target) {
    revokePreviewImage(target)
  }

  state.outputImages = state.outputImages.filter(item => item.id !== imageId)
  syncOutputSelection(module, state)
}

function removeModulePreviewImage(module: PreflightModuleDefinition) {
  const previewImage = getModuleOutputPreview(module)
  if (!previewImage?.id) return

  removeOutputImage(module, previewImage.id)
}

function handleAddModuleOutputsToConfirmation(module: PreflightModuleDefinition) {
  const materials = getModuleConfirmationMaterials(module)
  if (!materials.length) return

  emit('add-to-confirmation', materials)
}

function dedupeOssPaths(paths: Array<string | null | undefined>) {
  return Array.from(new Set(paths.filter((path): path is string => Boolean(path))))
}

function buildGeneratedOutputImages(
  module: PreflightModuleDefinition,
  images: Array<Record<string, any>> = [],
  description: string,
  startVariantIndex: number,
) {
  const sourceKey = `workflow-preflight:${module.id}`

  return images.reduce<WorkflowImageAsset[]>((acc, image, index) => {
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

    if (normalized) {
      acc.push(normalized)
    }

    return acc
  }, [])
}

async function handleGenerateModule(module: PreflightModuleDefinition) {
  if (props.readonly || module.output.supportsGeneration === false) return

  if (!hasSatisfiedDependencies(module)) {
    const blockedLabels = getUnsatisfiedDependencyLabels(module)
    ElMessage.warning(
      blockedLabels.length
        ? `请先补齐依赖项：${blockedLabels.join('、')}`
        : '请先补齐当前模块依赖项',
    )
    return
  }

  const state = getModuleState(module.id)
  if (state.generating) return

  state.generating = true
  state.successCount = 0
  state.generateTarget = resolveOutputMaxItems(module)
  let requestedGeneration = false

  try {
    const renderedPrompt = renderWorkflowPromptTemplate({
      template: module.prompt?.template || '',
      bindings: module.bindings,
      modules: props.modules,
      preflightRuntimeState: preflightRuntimeState.value,
      fields: getInputFields(module),
      fieldValues: state.values,
    })

    const referenceAssets = renderedPrompt.imageReferences.flatMap(reference => reference.assets)
    const { ossPaths } = await ensureWorkflowImageAssetsOnOss(referenceAssets)
    const prompt = renderedPrompt.prompt.trim()
    const finalOssPaths = dedupeOssPaths(ossPaths)

    if (!prompt && !finalOssPaths.length) {
      ElMessage.warning('当前 Prompt 与参考图都为空，无法生成。')
      return
    }

    const previousOutputCount = state.outputImages.length
    requestedGeneration = true

    const settledResults = await generateMultiple({
      model: props.model || undefined,
      prompt,
      ossRefPaths: finalOssPaths,
      aspectRatio: module.generate?.aspectRatio || '1:1',
      resolution: module.generate?.resolution || '1K',
      count: state.generateTarget,
      onOneFinished: ({ images, description }) => {
        state.successCount += 1

        const generatedImages = buildGeneratedOutputImages(
          module,
          Array.isArray(images) ? images : [],
          description || '',
          state.outputImages.length,
        )

        state.outputImages.push(...generatedImages)
        syncOutputSelection(module, state)
      },
    })

    const newOutputCount = Math.max(state.outputImages.length - previousOutputCount, 0)

    if (!newOutputCount) {
      ElMessage.error(
        previousOutputCount
          ? '本次未生成新的结果图，已保留之前的图片结果'
          : '当前模块未返回可用结果图，请稍后重试',
      )
      return
    }

    const failedCount = settledResults.filter(item => item.status === 'rejected').length
    if (failedCount > 0) {
      ElMessage.warning(
        previousOutputCount
          ? `本次新增 ${newOutputCount} 张图片，其中 ${failedCount} 张失败，当前共 ${state.outputImages.length} 张`
          : `已生成 ${newOutputCount} 张图片，其中 ${failedCount} 张失败`,
      )
      return
    }

    ElMessage.success(
      previousOutputCount
        ? `本次新增 ${newOutputCount} 张图片，当前共 ${state.outputImages.length} 张`
        : `已生成 ${newOutputCount} 张图片`,
    )
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '图片生成失败，请稍后重试')
  } finally {
    state.generating = false
    if (requestedGeneration) {
      authStore.refreshCredits()
    }
  }
}

function createPreviewImage(file: File) {
  return createLocalWorkflowImageAsset(file)
}

async function createUploadedPreviewImage(file: File) {
  const previewImage = createPreviewImage(file)

  try {
    return await ensureWorkflowImageAssetOnOss(previewImage)
  } catch (error) {
    revokePreviewImage(previewImage)
    throw error
  }
}

function openImagePreview(list: WorkflowImageAsset[], targetId?: string) {
  const previewList = normalizePreviewImageList(list)
  if (!previewList.length) return

  previewUrlList.value = previewList.map(item => item.url)
  previewIndex.value = Math.max(
    previewList.findIndex(item => item.id === targetId),
    0,
  )
  previewVisible.value = true
}

function buildModuleSummary(module: PreflightModuleDefinition) {
  const inputCount = getInputFields(module).length
  const dependencyCount = module.bindings.length

  if (module.output.valueType === 'text') {
    return `${inputCount} 个输入项 · ${dependencyCount} 个依赖 · 文字输出`
  }

  return `${inputCount} 个输入项 · ${dependencyCount} 个依赖 · ${resolveOutputMaxItems(module)} 张结果图`
}

function getDependencyLabels(module: PreflightModuleDefinition) {
  return module.bindings.map(binding => {
    const sourceModule = preflightModules.value.find(item => item.id === binding.sourceModuleId)
    if (sourceModule) {
      return sourceModule.title
    }

    return `${binding.label || binding.key}（已删除）`
  })
}

function handleEditModule(module: PreflightModuleDefinition) {
  emit('edit-module', module)
}

async function handleDeleteModule(module: PreflightModuleDefinition) {
  const affectedModuleTitles = props.modules
    .filter(item => item.id !== module.id)
    .filter(item => item.bindings.some(binding => binding.sourceModuleId === module.id))
    .map(item => item.title)

  const affectedModuleText = affectedModuleTitles.length
    ? ` 删除后，将无法恢复。`
    : ''

  try {
    await ElMessageBox.confirm(
      `确认删除前置模块「${module.title}」吗？${affectedModuleText}`,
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

function hasInvalidDependencies(module: PreflightModuleDefinition) {
  if (!module.bindings.length) return false

  return module.bindings.some(binding =>
    !props.modules.some(item => item.id === binding.sourceModuleId),
  )
}

function hasSatisfiedDependencies(module: PreflightModuleDefinition) {
  if (!module.bindings.length) return true
  return module.bindings.every(binding => getBindingResolvedCount(binding) > 0)
}

function getUnsatisfiedDependencyLabels(module: PreflightModuleDefinition) {
  return Array.from(new Set(
    module.bindings.flatMap(binding =>
      getBindingResolvedCount(binding) > 0 ? [] : [getBindingBlockedLabel(binding)],
    ),
  ))
}

function getBindingResolvedCount(binding: BindingDefinition) {
  return getResolvedBindingValueCount(
    resolveBindingRuntimeValue(binding, preflightRuntimeState.value, props.modules),
  )
}

function getBindingBlockedLabel(binding: BindingDefinition) {
  const resolved = resolveBindingRuntimeValue(binding, preflightRuntimeState.value, props.modules)

  if (resolved.status === 'demo-only') {
    return `${resolved.sourceModuleTitle}（演示图不可用）`
  }

  const sourceModule = preflightModules.value.find(item => item.id === binding.sourceModuleId)
  if (sourceModule) {
    return sourceModule.title
  }

  return `${binding.label || binding.key}（已删除）`
}
</script>

<style scoped>
.workflow-preflight-workbench {
  width: 100%;
  min-height: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
}

.workflow-detail-tabs-wrap {
  min-height: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 16px;
}

.workflow-detail-selected-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  width: 100%;
}

.workflow-detail-selected-card {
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

.workflow-detail-selected-card--active {
  border-color: var(--brand-accent);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.15);
}

.workflow-detail-selected-card--invalid {
  border-color: rgba(239, 68, 68, 0.72);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.14);
}

.workflow-detail-selected-card--active.workflow-detail-selected-card--invalid {
  border-color: rgba(239, 68, 68, 0.88);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.18);
}

.workflow-detail-selected-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.workflow-detail-selected-name {
  min-width: 0;
  flex: 1;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  line-height: 1.4;
}

.workflow-detail-selected-actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.workflow-detail-selected-action {
  padding: 0;
  font-size: 12px;
}

.workflow-detail-selected-action--danger {
  color: var(--el-color-danger);
}

.workflow-detail-selected-preview {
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

.workflow-detail-selected-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.workflow-detail-selected-preview-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(15, 23, 42, 0.18);
  opacity: 0;
  transition: opacity var(--transition-base);
}

.workflow-detail-selected-preview:hover .workflow-detail-selected-preview-overlay {
  opacity: 1;
}

.workflow-detail-selected-preview-action {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.94);
  color: var(--brand-accent);
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.16);
  transition: transform var(--transition-base), background var(--transition-base), color var(--transition-base);
}

.workflow-detail-selected-preview-action:hover {
  transform: translateY(-1px);
  background: #fff;
}

.workflow-detail-selected-preview-action--danger {
  color: #dc2626;
}

.workflow-detail-selected-preview-action--danger:hover {
  background: rgba(254, 242, 242, 0.98);
}

.workflow-detail-selected-preview--empty {
  display: flex;
  align-items: center;
  justify-content: center;
}

.workflow-detail-selected-preview--pending {
  gap: 6px;
}

.workflow-detail-selected-preview--empty {
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--text-placeholder);
  font-size: 11px;
  cursor: default;
}

.workflow-detail-selected-preview--empty .el-icon {
  font-size: 18px;
}

.workflow-detail-selected-more {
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

.workflow-detail-selected-prompt {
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

.workflow-detail-selected-prompt-status {
  align-self: flex-start;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.08);
  color: var(--text-secondary);
  font-size: 10px;
  font-weight: 700;
  line-height: 1.2;
}

.workflow-detail-selected-prompt-text {
  color: var(--text-primary);
  font-size: 11px;
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

.workflow-detail-selected-prompt--ready {
  background:
    linear-gradient(160deg, rgba(16, 185, 129, 0.16) 0%, rgba(59, 130, 246, 0.14) 100%),
    #f8fafc;
}

.workflow-detail-upload {
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.12), transparent 48%),
    linear-gradient(180deg, rgba(248, 250, 252, 0.96), rgba(241, 245, 249, 1));
  cursor: default;
}

.workflow-detail-selected-upload-body {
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

.workflow-detail-selected-upload-body .el-icon {
  font-size: 18px;
}

.workflow-detail-selected-upload-hint {
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.12);
  color: var(--brand-accent);
  font-size: 10px;
  font-weight: 600;
  line-height: 1.2;
}

.workflow-module-panel {
  min-height: 0;
  flex: 1;
  overflow: visible;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 0;
  border: 0;
  background: transparent;
}

.workflow-module-generate-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.workflow-module-result-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.workflow-module-result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.workflow-module-result-title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
}

.workflow-module-result-meta {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-secondary);
  font-size: 11px;
  line-height: 1.4;
}

.workflow-module-result-hint {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.workflow-module-result-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.workflow-module-result-card {
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--page-bg);
  border: 1px solid var(--card-border);
  transition: transform var(--transition-base), box-shadow var(--transition-base), border-color var(--transition-base);
}

.workflow-module-result-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--card-shadow-hover);
}

.workflow-module-result-card--selected {
  border-color: var(--brand-accent);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.2), var(--card-shadow-hover);
}

.workflow-module-result-card--loading {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  background: linear-gradient(135deg, #f0f9ff 0%, #f5f3ff 100%);
}

.workflow-module-result-card--loading:hover {
  transform: none;
  box-shadow: none;
}

.workflow-module-result-wrap {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  cursor: pointer;
}

.workflow-module-result-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--transition-slow);
}

.workflow-module-result-wrap:hover img {
  transform: scale(1.05);
}

.workflow-module-result-badge {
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

.workflow-module-result-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity var(--transition-base);
}

.workflow-module-result-wrap:hover .workflow-module-result-overlay {
  opacity: 1;
}

.workflow-module-result-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding: 0 12px;
}

.workflow-module-result-action {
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

.workflow-module-result-action:hover {
  background: rgba(255, 255, 255, 0.3);
  border-color: #fff;
}

.workflow-module-result-action--active {
  background: rgba(34, 197, 94, 0.32);
  border-color: rgba(187, 247, 208, 0.95);
}

.workflow-module-result-action--active:hover {
  background: rgba(34, 197, 94, 0.42);
  border-color: #dcfce7;
}

.workflow-module-result-action--danger:hover {
  background: rgba(239, 68, 68, 0.5);
  border-color: #fca5a5;
}

.workflow-module-result-skeleton {
  text-align: center;
}

.workflow-module-result-spinner {
  position: relative;
  width: 48px;
  height: 48px;
  margin: 0 auto 10px;
}

.workflow-module-result-spinner-ring {
  position: absolute;
  top: 0;
  left: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 3px solid #e0f2fe;
  border-top-color: var(--brand-accent);
  animation: workflow-result-spin 1s linear infinite;
}

.workflow-module-result-spinner-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  font-size: 20px;
  color: var(--brand-accent);
  transform: translate(-50%, -50%);
}

.workflow-module-result-skeleton-text {
  margin: 0;
  font-size: 11px;
  color: var(--text-placeholder);
}

.workflow-module-generate-btn {
  width: 100%;
}

.workflow-module-dependency-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.workflow-module-dependency-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  line-height: 1.4;
}

.workflow-module-dependency-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.workflow-module-dependency-tag {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-primary);
  font-size: 12px;
  line-height: 1.4;
}

.workflow-module-field-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-secondary);
  font-size: 11px;
  line-height: 1.4;
}

.workflow-module-field-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.workflow-module-field-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 0;
  border: 0;
  background: transparent;
}

.workflow-module-field-card--image {
  gap: 8px;
}

.workflow-module-field-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.workflow-module-field-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.workflow-upload-field,
.workflow-uploaded-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.workflow-upload-trigger {
  width: 100%;
}

.workflow-upload-trigger :deep(.el-upload) {
  width: 100%;
}

.workflow-uploaded-actions {
  display: flex;
  justify-content: flex-end;
}

.workflow-uploaded-actions :deep(.el-upload) {
  display: inline-flex;
}

.workflow-upload-dragger {
  width: 100%;
  border: 1px dashed rgba(148, 163, 184, 0.28);
  border-radius: 14px;
  background: var(--page-bg);
}

.workflow-upload-dragger--disabled {
  cursor: not-allowed;
}

.workflow-upload-placeholder {
  display: flex;
  width: 100%;
  min-height: 160px;
  padding: 18px 16px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: left;
  gap: 6px;
}

.workflow-upload-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  text-align: center;
}

.workflow-upload-desc {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
  text-align: center;
}

.workflow-uploaded-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 8px;
}

.workflow-upload-thumb {
  position: relative;
  overflow: hidden;
  border-radius: var(--radius-sm);
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: var(--card-border);
}

.workflow-upload-thumb {
  aspect-ratio: 1 / 1;
  cursor: pointer;
}

.workflow-upload-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.workflow-thumb-index {
  position: absolute;
  top: 4px;
  left: 4px;
  padding: 3px 5px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.workflow-thumb-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(15, 23, 42, 0.72);
  color: #fff;
  cursor: pointer;
}

.workflow-thumb-remove:hover {
  background: rgba(220, 38, 38, 0.86);
}

.workflow-prompt-preview,
.workflow-field-unsupported,
.workflow-module-empty {
  padding: 14px;
  border-radius: 14px;
  border: 1px dashed rgba(148, 163, 184, 0.28);
  color: var(--text-muted);
  font-size: 13px;
  line-height: 1.7;
  background: rgba(255, 255, 255, 0.66);
  word-break: break-word;
}

.workflow-select-field,
.workflow-number-field {
  width: 100%;
}

.workflow-module-panel :deep(.el-input.is-disabled .el-input__wrapper),
.workflow-module-panel :deep(.el-textarea.is-disabled .el-textarea__inner),
.workflow-module-panel :deep(.el-select .el-select__wrapper.is-disabled),
.workflow-module-panel :deep(.el-input-number.is-disabled .el-input__wrapper) {
  background: #fff;
  box-shadow: 0 0 0 1px rgba(148, 163, 184, 0.2) inset;
  color: var(--text-secondary);
  opacity: 1;
}

.workflow-module-panel :deep(.el-input-number.is-disabled) {
  width: 100%;
}

.workflow-module-panel :deep(.el-switch.is-disabled) {
  opacity: 0.75;
}

.workflow-preflight-empty {
  width: 100%;
  min-height: 0;
  display: flex;
  flex: 1;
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

.workflow-preflight-empty-icon {
  width: 64px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 20px;
  background: rgba(14, 165, 233, 0.12);
  color: var(--brand-accent);
  font-size: 28px;
}

.workflow-preflight-empty h3 {
  margin: 0;
  font-size: 18px;
  color: var(--text-primary);
}

.workflow-preflight-empty p {
  max-width: 320px;
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-muted);
}

@keyframes workflow-result-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 960px) {
  .workflow-detail-selected-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .workflow-module-result-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .workflow-detail-selected-row {
    grid-template-columns: 1fr;
  }
}
</style>
