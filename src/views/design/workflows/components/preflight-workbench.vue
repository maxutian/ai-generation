<template>
  <div class="workflow-preflight-workbench">
    <div v-if="preflightModules.length" class="workflow-detail-tabs-wrap">
      <PreflightModuleTabs
        :modules="preflightModules"
        :active-module-id="activeModuleId"
        :readonly="props.readonly"
        :has-invalid-dependencies="hasInvalidDependencies"
        :is-module-upload-busy="isModuleUploadBusy"
        :get-module-text-output="getModuleTextOutput"
        :get-module-text-output-summary="getModuleTextOutputSummary"
        :get-module-output-preview="getModuleOutputPreview"
        :get-module-output-extra-count="getModuleOutputExtraCount"
        :get-module-output-uploading-count="getModuleOutputUploadingCount"
        :has-module-pending-selection="hasModulePendingSelection"
        :is-image-uploading="isWorkflowImageUploading"
        :is-module-output-upload-busy="isModuleOutputUploadBusy"
        :resolve-output-max-items="resolveOutputMaxItems"
        @update:active-module-id="activeModuleId = $event"
        @edit-module="handleEditModule"
        @delete-module="handleDeleteModule"
        @open-preview="payload => openImagePreview(getModuleOutputImages(payload.module), payload.imageId)"
        @add-to-confirmation="handleAddModuleOutputsToConfirmation"
        @remove-preview-image="removeModulePreviewImage"
        @remember-output-paste-target="module => rememberPasteUploadTarget({ type: 'output', moduleId: module.id })"
        @upload-output-image="payload => handleOutputImageUpload(payload.module, payload.file)"
      />

      <section
        v-if="activeModule && activeModuleState"
        class="workflow-module-panel"
      >
        <div v-if="activeInputFields.length" class="workflow-module-field-list">
          <PreflightModuleFieldCard
            v-for="field in activeInputFields"
            :key="field.id"
            :field="field"
            :model-value="activeModuleState.values[field.bindKey]"
            :text-value="getFieldTextValue(activeModule.id, field)"
            :mention-items="activeModuleMentionItems"
            :image-list="getFieldImageList(activeModule.id, field)"
            :max-items="getFieldMaxItems(field)"
            :can-append-images="canAppendFieldImages(activeModule.id, field)"
            :upload-busy="isFieldUploadBusy(activeModule.id, field)"
            :readonly="props.readonly"
            :is-image-uploading="isWorkflowImageUploading"
            @open-image-preview="payload => openImagePreview(payload.list, payload.targetId)"
            @remove-image="imageId => removeFieldImage(activeModule.id, field, imageId)"
            @remember-paste-target="rememberPasteUploadTarget({ type: 'field', moduleId: activeModule.id, fieldId: field.id })"
            @upload-image="file => handleFieldImageUpload(activeModule.id, field, file)"
            @update:model-value="value => activeModuleState.values[field.bindKey] = value"
            @update:text-value="value => setFieldTextValue(activeModule.id, field, value)"
          />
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

        <TileSplitConfig
          v-if="activeModule && activeModuleState && isTileSplitBuiltinModule(activeModule)"
          :mode="activeModuleState.tileSplitGenerationMode"
          :index-input="activeModuleState.tileSplitRegenerateIndexInput"
          :prompt-append="activeModuleState.tileSplitRegeneratePromptAppend"
          :count="resolveOutputMaxItems(activeModule)"
          :understanding="activeModuleState.tileSplitUnderstanding"
          :understand-text="activeModuleState.tileSplitUnderstandText"
          :detected-count="activeModuleState.tileSplitDetectedCount"
          :manual-count="activeModuleState.tileSplitManualCount"
          :understand-error="activeModuleState.tileSplitUnderstandError"
          :can-understand="activeTileSplitCanUnderstand"
          :readonly="props.readonly"
          :generating="activeModuleState.generating"
          @update:mode="value => activeModuleState.tileSplitGenerationMode = value"
          @update:index-input="value => handleTileSplitRegenerateIndexInput(activeModuleState, value)"
          @index-blur="handleTileSplitRegenerateIndexBlur(activeModuleState)"
          @update:prompt-append="value => activeModuleState.tileSplitRegeneratePromptAppend = value"
          @update:manual-count="value => handleTileSplitManualCountInput(activeModuleState, value)"
          @reunderstand="handleTileSplitReunderstand(activeModule)"
        />

        <QuickSkuConfig
          v-if="activeModule && activeModuleState && isQuickSkuBuiltinModule(activeModule)"
          :colors="activeModuleState.quickSkuColors"
          :rows="activeModuleState.quickSkuRows"
          :understanding="activeModuleState.quickSkuUnderstanding"
          :understand-text="activeModuleState.quickSkuUnderstandText"
          :understand-error="activeModuleState.quickSkuUnderstandError"
          :can-understand="activeQuickSkuCanUnderstand"
          :readonly="props.readonly"
          :generating="hasQuickSkuGenerationInProgress(activeModuleState)"
          :batch-generating="activeModuleState.quickSkuBatchGenerating"
          :generating-row-ids="activeModuleState.quickSkuGeneratingRowIds"
          :batch-count="getQuickSkuGeneratableRows(activeModuleState).length"
          @reunderstand="handleQuickSkuReunderstand(activeModule)"
          @add-row="handleQuickSkuAddRow(activeModule)"
          @remove-row="rowId => handleQuickSkuRemoveRow(activeModule, rowId)"
          @update-cell="payload => handleQuickSkuUpdateCell(activeModule, payload)"
          @generate-row="rowId => handleGenerateQuickSkuRow(activeModule, rowId)"
          @generate-all="handleGenerateQuickSkuBatch(activeModule)"
        />

        <PreflightResultSection
          v-if="showActiveResultGrid || showActiveUnsupportedGenerationHint"
          :module="activeModule"
          :title="activeResultSectionTitle"
          :upload-count="activeModuleUploadCount"
          :images="getModuleOutputImages(activeModule)"
          :remaining-loading-count="getModuleRemainingLoadingCount(activeModule)"
          :show-grid="showActiveResultGrid"
          :show-unsupported-generation-hint="showActiveUnsupportedGenerationHint"
          :readonly="props.readonly"
          :output-upload-busy="isModuleOutputUploadBusy(activeModule)"
          :is-image-uploading="isWorkflowImageUploading"
          :is-selected="imageId => isOutputImageSelected(activeModule, imageId)"
          :get-selection-action-text="imageId => getOutputSelectionActionText(activeModule, imageId)"
          :get-badge="(image, index) => getModuleResultBadge(activeModule, image, index)"
          @open-preview="imageId => openImagePreview(getModuleOutputImages(activeModule), imageId)"
          @toggle-selection="imageId => toggleOutputImageSelection(activeModule, imageId)"
          @remove-output="imageId => removeOutputImage(activeModule, imageId)"
        />

        <div
          v-if="showActiveGenerateAction"
          class="workflow-module-generate-section"
        >
          <el-button
            type="primary"
            plain
            class="workflow-module-generate-btn"
            :loading="Boolean(activeModuleState?.generating) || Boolean(activeBlockingUploadCount)"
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
      <h3>还没有前置模块</h3>
      <p>点击右上角“添加模块”，先配置图片、文本和结果选择等前置输入。</p>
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
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Picture } from '@element-plus/icons-vue'
import { generateMultiple } from '@/api/imageStudio'
import { generatePromptFromImage } from '@/api/promptGen'
import { useAuthStore } from '@/store/auth'
import { compressImage } from '@/utils/imageCompress'
import PreflightModuleFieldCard from './preflight-workbench/preflight-module-field-card.vue'
import PreflightModuleTabs from './preflight-workbench/preflight-module-tabs.vue'
import PreflightResultSection from './preflight-workbench/preflight-result-section.vue'
import QuickSkuConfig from './preflight-workbench/quick-sku-config.vue'
import TileSplitConfig from './preflight-workbench/tile-split-config.vue'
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
import {
  QUICK_SKU_BUILTIN_TEMPLATE_KEY,
  QUICK_SKU_TILE_FIELD_KEY,
  QUICK_SKU_UNDERSTAND_PRESET_ID,
  TILE_SPLIT_TILE_FIELD_KEY,
  TILE_SPLIT_REFERENCE_FIELD_KEY,
  TILE_SPLIT_BUILTIN_TEMPLATE_KEY,
  TILE_SPLIT_UNDERSTAND_PRESET_ID,
  buildQuickSkuPrompt,
  buildTileSplitPrompt,
  isQuickSkuBuiltinModule,
  isTileSplitBuiltinModule,
  normalizeTileSplitUnderstandText,
  parseQuickSkuColors,
  parseTileSplitItemCount,
} from '../builtin-preflight-modules'

defineOptions({ name: 'WorkflowPreflightWorkbench' })

const props = defineProps({
  modules: {
    type: Array,
    default: () => [],
  },
  model: {
    type: String,
    default: '',
  },
  readonly: {
    type: Boolean,
    default: true,
  },
})

const emit = defineEmits(['edit-module', 'delete-module', 'add-to-confirmation', 'runtime-state-change'])

const activeModuleId = ref('')
const previewVisible = ref(false)
const previewUrlList = ref([])
const previewIndex = ref(0)
const pasteUploadTarget = ref(null)
const moduleStates = reactive({})
const imageUploadStates = reactive({})
const fieldUploadQueues = reactive({})
const fieldUploadProcessing = reactive({})
const outputUploadQueues = reactive({})
const outputUploadProcessing = reactive({})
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
    && activeModule.value.output.supportsGeneration !== false
    && !isQuickSkuBuiltinModule(activeModule.value),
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

const activeModuleUploadCount = computed(() =>
  activeModule.value ? getModuleUploadingCount(activeModule.value) : 0,
)

const activeBlockingUploadCount = computed(() =>
  activeModule.value ? getModuleBlockingUploadCount(activeModule.value) : 0,
)

const activeGenerateButtonText = computed(() => {
  if (!activeModule.value) return ''
  if (activeModuleState.value?.generating) {
    return `生成中 ${activeModuleState.value.successCount} / ${activeModuleState.value.generateTarget || resolveOutputMaxItems(activeModule.value)}`
  }
  if (activeBlockingUploadCount.value) {
    return `上传中 ${activeBlockingUploadCount.value} 张图片`
  }
  if (isTileSplitBuiltinModule(activeModule.value)) {
    return getTileSplitGenerateButtonText(activeModule.value, activeModuleState.value)
  }
  return `生成${resolveOutputMaxItems(activeModule.value)}张图片`
})

const activeResultSectionTitle = computed(() => {
  if (!activeModule.value) return ''
  if (activeModule.value.output.selectionMode === 'none') return '结果区'
  return `结果区 · ${getOutputSelectionModeLabel(activeModule.value)}`
})

const activeModuleDependencyLabels = computed(() =>
  activeModule.value ? getDependencyLabels(activeModule.value) : [],
)

const activeModuleMentionItems = computed(() =>
  activeModule.value
    ? buildRuntimeMentionItemsFromBindings(
        activeModule.value.bindings,
        props.modules,
        preflightRuntimeState.value,
      )
    : [],
)

const activeTileSplitCanUnderstand = computed(() =>
  Boolean(
    activeModule.value
    && isTileSplitBuiltinModule(activeModule.value)
    && getTileSplitInputAssets(activeModule.value).tileImage,
  ),
)

const activeQuickSkuCanUnderstand = computed(() =>
  Boolean(
    activeModule.value
    && isQuickSkuBuiltinModule(activeModule.value)
    && getQuickSkuInputAssets(activeModule.value).tileImage,
  ),
)

const preflightRuntimeState = computed(() =>
  preflightModules.value.reduce((acc, module) => {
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
  activeModule.value ? canGenerateModule(activeModule.value) : false,
)

const isActiveGenerateDisabled = computed(() =>
  props.readonly
  || !canActiveModuleGenerate.value
  || Boolean(activeModuleState.value?.generating)
  || Boolean(activeBlockingUploadCount.value),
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
  Object.entries(moduleStates).forEach(([moduleId, state]) => {
    cleanupModuleState(state)
    cleanupUploadQueues(moduleId)
  })
})

onMounted(() => {
  document.addEventListener('paste', handlePaste)
})

onActivated(() => {
  document.addEventListener('paste', handlePaste)
})

onDeactivated(() => {
  document.removeEventListener('paste', handlePaste)
})

onUnmounted(() => {
  document.removeEventListener('paste', handlePaste)
})

function isPreflightModule(module) {
  return module.type === 'preflight'
}

function syncModuleStates(modules) {
  const moduleIdSet = new Set(modules.map(module => module.id))

  Object.entries(moduleStates).forEach(([moduleId, state]) => {
    if (moduleIdSet.has(moduleId)) return
    cleanupModuleState(state)
    cleanupUploadQueues(moduleId)
    delete moduleStates[moduleId]
  })

  modules.forEach(module => {
    const nextValues = buildInitialModuleValues(module)
    const currentState = moduleStates[module.id]

    if (!currentState) {
      moduleStates[module.id] = createModuleState(module, nextValues)
      return
    }

    ensureModuleStateRuntimeDefaults(currentState, module)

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
      currentState.outputImages.forEach(disposePreviewImage)
      currentState.outputImages = []
    }

    syncOutputSelection(module, currentState)
  })
}

function buildInitialModuleValues(module) {
  return module.forms.reduce((acc, field) => {
    acc[field.bindKey] = resolveFieldInitialValue(field)
    return acc
  }, {})
}

function resolveFieldInitialValue(field) {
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

function cleanupModuleState(state) {
  Object.values(state.values).forEach(cleanupStateValue)
  state.outputImages.forEach(disposePreviewImage)
}

function cleanupUploadQueues(moduleId) {
  const modulePrefix = `${moduleId}:`

  Object.keys(fieldUploadQueues).forEach(key => {
    if (!key.startsWith(modulePrefix)) return
    if (Array.isArray(fieldUploadQueues[key])) {
      fieldUploadQueues[key].forEach(disposePreviewImage)
    }
    delete fieldUploadQueues[key]
    delete fieldUploadProcessing[key]
  })

  if (Array.isArray(outputUploadQueues[moduleId])) {
    outputUploadQueues[moduleId].forEach(disposePreviewImage)
  }
  delete outputUploadQueues[moduleId]
  delete outputUploadProcessing[moduleId]
}

function cleanupStateValue(value) {
  if (Array.isArray(value)) {
    value.forEach(item => disposePreviewImage(item))
    return
  }

  disposePreviewImage(value)
}

function markImageUploading(imageId) {
  if (!imageId) return
  imageUploadStates[imageId] = true
}

function clearImageUploading(imageId) {
  if (!imageId || !imageUploadStates[imageId]) return
  delete imageUploadStates[imageId]
}

function isWorkflowImageUploading(image) {
  return Boolean(image?.id && imageUploadStates[image.id])
}

function disposePreviewImage(image) {
  clearImageUploading(image?.id)
  revokePreviewImage(image)
}

function revokePreviewImage(image) {
  if (!image?.url || !image.isObjectUrl) return
  URL.revokeObjectURL(image.url)
}

function buildFieldUploadQueueKey(moduleId, field) {
  return `${moduleId}:${field.bindKey}`
}

function getModuleState(moduleId) {
  if (!moduleStates[moduleId]) {
    const module = preflightModules.value.find(item => item.id === moduleId)
    moduleStates[moduleId] = createModuleState(module, {})
  }

  return moduleStates[moduleId]
}

function createModuleState(module, values = {}) {
  const state = {
    values,
    outputImages: [],
    selectedOutputImageIds: [],
    generating: false,
    successCount: 0,
    generateTarget: 0,
  }

  ensureModuleStateRuntimeDefaults(state, module)
  return state
}

function ensureModuleStateRuntimeDefaults(state, module) {
  if (!state.tileSplitGenerationMode) {
    state.tileSplitGenerationMode = 'batch'
  }

  if (!['batch', 'single'].includes(state.tileSplitGenerationMode)) {
    state.tileSplitGenerationMode = 'batch'
  }

  if (typeof state.tileSplitRegenerateIndexInput !== 'string') {
    state.tileSplitRegenerateIndexInput = ''
  }

  if (typeof state.tileSplitRegeneratePromptAppend !== 'string') {
    state.tileSplitRegeneratePromptAppend = ''
  }

  if (typeof state.tileSplitDetectedCount !== 'number') {
    state.tileSplitDetectedCount = 0
  }

  if (typeof state.tileSplitManualCount !== 'number') {
    state.tileSplitManualCount = 0
  }

  if (typeof state.tileSplitUnderstandText !== 'string') {
    state.tileSplitUnderstandText = ''
  }

  if (typeof state.tileSplitUnderstandError !== 'string') {
    state.tileSplitUnderstandError = ''
  }

  if (typeof state.tileSplitUnderstanding !== 'boolean') {
    state.tileSplitUnderstanding = false
  }

  if (typeof state.tileSplitUnderstandToken !== 'string') {
    state.tileSplitUnderstandToken = ''
  }

  if (!Array.isArray(state.quickSkuColors)) {
    state.quickSkuColors = []
  }

  if (!Array.isArray(state.quickSkuRows)) {
    state.quickSkuRows = []
  }

  if (typeof state.quickSkuUnderstandText !== 'string') {
    state.quickSkuUnderstandText = ''
  }

  if (typeof state.quickSkuUnderstandError !== 'string') {
    state.quickSkuUnderstandError = ''
  }

  if (typeof state.quickSkuUnderstanding !== 'boolean') {
    state.quickSkuUnderstanding = false
  }

  if (typeof state.quickSkuUnderstandToken !== 'string') {
    state.quickSkuUnderstandToken = ''
  }

  if (!Array.isArray(state.quickSkuGeneratingRowIds)) {
    state.quickSkuGeneratingRowIds = []
  }

  if (typeof state.quickSkuBatchGenerating !== 'boolean') {
    state.quickSkuBatchGenerating = false
  }

  if (typeof state.quickSkuRowSeed !== 'number') {
    state.quickSkuRowSeed = 0
  }

  if (!isTileSplitBuiltinModule(module)) {
    state.tileSplitGenerationMode = 'batch'
    state.tileSplitRegenerateIndexInput = ''
    state.tileSplitRegeneratePromptAppend = ''
    state.tileSplitDetectedCount = 0
    state.tileSplitManualCount = 0
    state.tileSplitUnderstandText = ''
    state.tileSplitUnderstandError = ''
    state.tileSplitUnderstanding = false
    state.tileSplitUnderstandToken = ''
  }

  if (!isQuickSkuBuiltinModule(module)) {
    state.quickSkuColors = []
    state.quickSkuRows = []
    state.quickSkuUnderstandText = ''
    state.quickSkuUnderstandError = ''
    state.quickSkuUnderstanding = false
    state.quickSkuUnderstandToken = ''
    state.quickSkuGeneratingRowIds = []
    state.quickSkuBatchGenerating = false
    state.quickSkuRowSeed = 0
  }
}

function getInputFields(module) {
  const outputField = getTextOutputField(module)
  return module.forms.filter(field => field.id !== outputField?.id)
}

function getTextOutputField(module) {
  if (module.output.valueType !== 'text') return null

  return module.forms.find(field =>
    field.type === 'textarea' && field.bindKey === 'output_text',
  ) || null
}

function getModuleTextOutput(module) {
  const outputField = getTextOutputField(module)
  if (!outputField) return ''

  const value = getModuleState(module.id).values[outputField.bindKey]
  return String(value || '')
}

function getModuleTextOutputSummary(module) {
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

function buildModuleRuntimeMentionItems(module) {
  return [
    ...buildRuntimeMentionItemsFromBindings(module.bindings, props.modules, preflightRuntimeState.value),
    ...buildMentionItemsFromFormFields(getInputFields(module)),
  ]
}

function buildRuntimeMentionItemsFromBindings(bindings = [], modules = [], runtimeState = {}) {
  const defaultMentionItems = buildMentionItemsFromBindings(bindings, modules)
  const defaultMentionItemMap = new Map(defaultMentionItems.map(item => [item.id, item]))

  return bindings.flatMap(binding => {
    const defaultItem = defaultMentionItemMap.get(binding.key)
    const resolved = resolveBindingRuntimeValue(binding, runtimeState, modules)

    if (resolved.valueType === 'text' || resolved.imageAssets.length <= 1) {
      return defaultItem ? [defaultItem] : []
    }

    const baseLabel = resolved.sourceModuleTitle || defaultItem?.label || binding.label || binding.key

    const indexedMentionItems = resolved.imageAssets.map((_, index) => ({
      ...(defaultItem || {}),
      id: `${binding.key}:${index + 1}`,
      label: `${baseLabel}${index + 1}`,
      token: `{{binding.${binding.key}:${index + 1}}}`,
      description: `引用${baseLabel}的第 ${index + 1} 张图片`,
    }))

    return defaultItem ? [defaultItem, ...indexedMentionItems] : indexedMentionItems
  })
}

function getFieldImageList(moduleId, field) {
  const value = getModuleState(moduleId).values[field.bindKey]
  return normalizePreviewImageList(value)
}

function getFieldTextValue(moduleId, field) {
  const value = getModuleState(moduleId).values[field.bindKey]
  return String(value || '')
}

function setFieldTextValue(moduleId, field, value) {
  getModuleState(moduleId).values[field.bindKey] = value
}

function getModuleOutputImages(module) {
  return getModuleState(module.id).outputImages
}

function getModuleSelectedOutputImages(module) {
  const state = getModuleState(module.id)
  const selectedIdSet = new Set(state.selectedOutputImageIds)
  return state.outputImages.filter(image => selectedIdSet.has(image.id))
}

function getModulePreviewImages(module) {
  if (module.output.selectionMode === 'none') {
    return getModuleOutputImages(module)
  }

  return getModuleSelectedOutputImages(module)
}

function getModuleOutputPreview(module) {
  return getModulePreviewImages(module)[0] || null
}

function getModuleOutputExtraCount(module) {
  return Math.max(getModulePreviewImages(module).length - 1, 0)
}

function hasSelectedModuleOutputImages(module) {
  return getModuleSelectedOutputImages(module).length > 0
}

function hasModulePendingSelection(module) {
  return module.output.selectionMode !== 'none'
    && getModuleOutputImages(module).length > 0
    && !hasSelectedModuleOutputImages(module)
}

function getModuleConfirmationMaterials(module) {
  const sourceKey = `workflow-preflight:${module.id}`

  return getModulePreviewImages(module).reduce((acc, image, index) => {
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

function normalizePreviewImageList(value) {
  return normalizeWorkflowImageAssetList(value)
}

function resolveFieldTypeLabel(field) {
  if (field.type === 'image_upload' || field.type === 'image_list_upload') return '图片'
  if (field.type === 'number_input') return '数字'
  if (field.type === 'switch') return '开关'
  if (field.type === 'select') return '单选'
  if (field.type === 'multi_select') return '多选'
  if (field.type === 'textarea') return '长文本'
  return '文本'
}

function isImageField(field) {
  return field.type === 'image_upload' || field.type === 'image_list_upload'
}

function isMultiImageField(field) {
  return field.type === 'image_list_upload' || getFieldMaxItems(field) > 1
}

function getFieldMaxItems(field) {
  return Math.max(1, Number(field.maxItems) || (field.type === 'image_list_upload' ? 9 : 1))
}

function canAppendFieldImages(moduleId, field) {
  return getFieldImageList(moduleId, field).length < getFieldMaxItems(field)
}

function collectUploadingImageIds(list, target = new Set()) {
  normalizePreviewImageList(list).forEach(image => {
    if (isWorkflowImageUploading(image)) {
      target.add(image.id)
    }
  })
  return target
}

function getFieldUploadingCount(moduleId, field) {
  return collectUploadingImageIds(getFieldImageList(moduleId, field)).size
}

function isFieldUploadBusy(moduleId, field) {
  return getFieldUploadingCount(moduleId, field) > 0
}

function resolveOutputMaxItems(module) {
  if (isTileSplitBuiltinModule(module)) {
    const state = getModuleState(module.id)
    const manualCount = normalizeTileSplitCount(state?.tileSplitManualCount)
    if (manualCount > 0) {
      return manualCount
    }

    const detectedCount = normalizeTileSplitCount(state?.tileSplitDetectedCount)
    if (Number.isFinite(detectedCount) && detectedCount > 0) {
      return detectedCount
    }
  }

  return Math.max(1, Number(module.generate?.count) || 1)
}

function resolveOutputSelectableCount(module) {
  if (module.output.selectionMode === 'none') return 0

  const configuredCount = Number(module.output.selectableCount)

  if (Number.isFinite(configuredCount) && configuredCount >= 1) {
    return Math.max(1, configuredCount)
  }

  if (module.output.selectionMode === 'single') {
    return 1
  }

  return resolveOutputMaxItems(module)
}

function isTileSplitTileField(module, field) {
  return isTileSplitBuiltinModule(module) && field?.bindKey === TILE_SPLIT_TILE_FIELD_KEY
}

function isQuickSkuTileField(module, field) {
  return isQuickSkuBuiltinModule(module) && field?.bindKey === QUICK_SKU_TILE_FIELD_KEY
}

function resetTileSplitUnderstandState(state) {
  state.tileSplitDetectedCount = 0
  state.tileSplitManualCount = 0
  state.tileSplitUnderstandText = ''
  state.tileSplitUnderstandError = ''
  state.tileSplitUnderstanding = false
  state.tileSplitUnderstandToken = ''
}

function buildTileSplitUnderstandToken(moduleId, imageId) {
  return `${moduleId}:${imageId}:${Date.now()}`
}

function normalizeTileSplitCount(value) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric < 1) return 0
  return Math.floor(numeric)
}

async function understandTileSplitImage(module, image, options = {}) {
  const state = getModuleState(module.id)
  if (!(image?.file instanceof File)) {
    if (options.resetManualCount) {
      state.tileSplitManualCount = 0
    }
    state.tileSplitDetectedCount = 0
    state.tileSplitUnderstandText = ''
    state.tileSplitUnderstandError = '平铺图缺少可识别的本地文件'
    state.tileSplitUnderstanding = false
    state.tileSplitUnderstandToken = ''
    return
  }

  const token = buildTileSplitUnderstandToken(module.id, image.id)
  state.tileSplitDetectedCount = 0
  state.tileSplitUnderstandText = ''
  state.tileSplitUnderstandError = ''
  state.tileSplitUnderstanding = true
  state.tileSplitUnderstandToken = token

  try {
    const result = await generatePromptFromImage({
      file: image.file,
      presetId: TILE_SPLIT_UNDERSTAND_PRESET_ID,
    })

    if (state.tileSplitUnderstandToken !== token) return

    const understandText = normalizeTileSplitUnderstandText(result)
    const detectedCount = parseTileSplitItemCount(understandText)

    state.tileSplitUnderstandText = understandText
    state.tileSplitDetectedCount = detectedCount
    state.tileSplitManualCount = detectedCount
    state.tileSplitUnderstandError = detectedCount ? '' : '未识别到商品数量'
  } catch (error) {
    if (state.tileSplitUnderstandToken !== token) return

    state.tileSplitDetectedCount = 0
    if (options.resetManualCount) {
      state.tileSplitManualCount = 0
    }
    state.tileSplitUnderstandText = ''
    state.tileSplitUnderstandError = error instanceof Error
      ? error.message || '平铺图数量识别失败'
      : '平铺图数量识别失败'
  } finally {
    if (state.tileSplitUnderstandToken === token) {
      state.tileSplitUnderstanding = false
    }
  }
}

function handleTileSplitManualCountInput(state, value) {
  if (!state) return
  state.tileSplitManualCount = normalizeTileSplitCount(value)
}

function handleTileSplitReunderstand(module) {
  if (props.readonly || !module) return

  const state = getModuleState(module.id)
  if (state.generating || state.tileSplitUnderstanding) return

  const { tileImage } = getTileSplitInputAssets(module)
  if (!tileImage) {
    ElMessage.warning('请先上传平铺图')
    return
  }

  void understandTileSplitImage(module, tileImage)
}

function resetQuickSkuState(state) {
  state.quickSkuColors = []
  state.quickSkuRows = []
  state.quickSkuUnderstandText = ''
  state.quickSkuUnderstandError = ''
  state.quickSkuUnderstanding = false
  state.quickSkuUnderstandToken = ''
  state.quickSkuGeneratingRowIds = []
  state.quickSkuBatchGenerating = false
  state.quickSkuRowSeed = 0
}

function buildQuickSkuUnderstandToken(moduleId, imageId) {
  return `${moduleId}:${imageId}:${Date.now()}`
}

function normalizeQuickSkuRowValues(values = [], columnCount = 0) {
  return Array.from({ length: columnCount }, (_, index) => String(values[index] || '').trim())
}

function createQuickSkuRow(state, values = []) {
  state.quickSkuRowSeed = (Number(state.quickSkuRowSeed) || 0) + 1
  return {
    id: `quick-sku-row-${Date.now()}-${state.quickSkuRowSeed}`,
    values: normalizeQuickSkuRowValues(values, state.quickSkuColors.length),
  }
}

function hasQuickSkuGenerationInProgress(state) {
  return Boolean(
    state?.quickSkuBatchGenerating
    || state?.quickSkuGeneratingRowIds?.length,
  )
}

function isQuickSkuRowGenerating(state, rowId) {
  return Boolean(rowId && state?.quickSkuGeneratingRowIds?.includes(rowId))
}

function addQuickSkuGeneratingRow(state, rowId) {
  if (!rowId || isQuickSkuRowGenerating(state, rowId)) return
  state.quickSkuGeneratingRowIds = [...state.quickSkuGeneratingRowIds, rowId]
  state.generating = true
}

function removeQuickSkuGeneratingRow(state, rowId) {
  state.quickSkuGeneratingRowIds = state.quickSkuGeneratingRowIds.filter(id => id !== rowId)
  state.generating = hasQuickSkuGenerationInProgress(state)
}

function getQuickSkuGeneratableRows(state) {
  if (!state) return []

  return state.quickSkuRows
    .slice(1)
    .map((row, index) => ({
      row,
      rowIndex: index + 1,
      promptItems: buildQuickSkuPromptItems(row),
    }))
    .filter(item => item.promptItems.length)
}

function getQuickSkuInputAssets(module) {
  const inputFields = getInputFields(module)
  const tileField = inputFields.find(field => field.bindKey === QUICK_SKU_TILE_FIELD_KEY)
  const tileImage = tileField ? getFieldImageList(module.id, tileField)[0] || null : null

  return {
    tileField,
    tileImage,
  }
}

async function understandQuickSkuImage(module, image) {
  const state = getModuleState(module.id)
  if (!(image?.file instanceof File)) {
    resetQuickSkuState(state)
    state.quickSkuUnderstandError = '平铺图缺少可识别的本地文件'
    return
  }

  const token = buildQuickSkuUnderstandToken(module.id, image.id)
  state.quickSkuColors = []
  state.quickSkuRows = []
  state.quickSkuUnderstandText = ''
  state.quickSkuUnderstandError = ''
  state.quickSkuUnderstanding = true
  state.quickSkuUnderstandToken = token

  try {
    const result = await generatePromptFromImage({
      file: image.file,
      presetId: QUICK_SKU_UNDERSTAND_PRESET_ID,
    })

    if (state.quickSkuUnderstandToken !== token) return

    const understandText = normalizeTileSplitUnderstandText(result)
    const colors = parseQuickSkuColors(understandText)

    state.quickSkuUnderstandText = understandText
    state.quickSkuColors = colors
    state.quickSkuRows = colors.length ? [createQuickSkuRow(state, colors)] : []
    state.quickSkuUnderstandError = colors.length ? '' : '未识别到颜色'
  } catch (error) {
    if (state.quickSkuUnderstandToken !== token) return

    state.quickSkuColors = []
    state.quickSkuRows = []
    state.quickSkuUnderstandText = ''
    state.quickSkuUnderstandError = error instanceof Error
      ? error.message || '平铺图颜色识别失败'
      : '平铺图颜色识别失败'
  } finally {
    if (state.quickSkuUnderstandToken === token) {
      state.quickSkuUnderstanding = false
    }
  }
}

function handleQuickSkuReunderstand(module) {
  if (props.readonly || !module) return

  const state = getModuleState(module.id)
  if (hasQuickSkuGenerationInProgress(state) || state.quickSkuUnderstanding) return

  const { tileImage } = getQuickSkuInputAssets(module)
  if (!tileImage) {
    ElMessage.warning('请先上传平铺图')
    return
  }

  void understandQuickSkuImage(module, tileImage)
}

function handleQuickSkuAddRow(module) {
  if (props.readonly || !module) return
  const state = getModuleState(module.id)
  if (!state.quickSkuColors.length || state.quickSkuBatchGenerating) return
  state.quickSkuRows = [...state.quickSkuRows, createQuickSkuRow(state)]
}

function handleQuickSkuRemoveRow(module, rowId) {
  if (props.readonly || !module) return
  const state = getModuleState(module.id)
  if (state.quickSkuBatchGenerating || isQuickSkuRowGenerating(state, rowId)) return
  if (state.quickSkuRows[0]?.id === rowId) return
  state.quickSkuRows = state.quickSkuRows.filter(row => row.id !== rowId)
}

function handleQuickSkuUpdateCell(module, payload = {}) {
  if (props.readonly || !module) return
  const state = getModuleState(module.id)
  if (state.quickSkuBatchGenerating || isQuickSkuRowGenerating(state, payload.rowId)) return

  const rowIndex = state.quickSkuRows.findIndex(row => row.id === payload.rowId)
  if (rowIndex <= 0) return

  const row = state.quickSkuRows[rowIndex]
  const values = normalizeQuickSkuRowValues(row.values, state.quickSkuColors.length)
  const columnIndex = Number(payload.columnIndex)
  if (!Number.isInteger(columnIndex) || columnIndex < 0 || columnIndex >= values.length) return

  values[columnIndex] = String(payload.value || '').trim()
  state.quickSkuRows.splice(rowIndex, 1, {
    ...row,
    values,
  })
}

function buildQuickSkuPromptItems(row) {
  return normalizeQuickSkuRowValues(row?.values, row?.values?.length || 0)
    .map((color, index) => ({ index: index + 1, color }))
    .filter(item => item.color)
}

function getQuickSkuCombinationLabel(promptItems = []) {
  return promptItems.map(item => `${item.index}:${item.color}`).join('、')
}

function getTileSplitGenerationMode(state) {
  return state?.tileSplitGenerationMode === 'single' ? 'single' : 'batch'
}

function getTileSplitRegenerateIndex(state) {
  const numeric = Number(state?.tileSplitRegenerateIndexInput)
  if (!Number.isInteger(numeric) || numeric < 1) return 0
  return numeric
}

function handleTileSplitRegenerateIndexInput(state, value) {
  if (!state) return
  const digitsOnly = String(value ?? '').replace(/\D+/g, '')
  state.tileSplitRegenerateIndexInput = digitsOnly === '0' ? '' : digitsOnly
}

function handleTileSplitRegenerateIndexBlur(state) {
  if (!state || getTileSplitRegenerateIndex(state)) return
  state.tileSplitRegenerateIndexInput = ''
}

function getTileSplitInputAssets(module) {
  const inputFields = getInputFields(module)
  const tileField = inputFields.find(field => field.bindKey === TILE_SPLIT_TILE_FIELD_KEY)
  const referenceField = inputFields.find(field => field.bindKey === TILE_SPLIT_REFERENCE_FIELD_KEY)
  const tileImage = tileField ? getFieldImageList(module.id, tileField)[0] || null : null
  const referenceImage = referenceField ? getFieldImageList(module.id, referenceField)[0] || null : null

  return {
    tileField,
    referenceField,
    tileImage,
    referenceImage,
  }
}

function getTileSplitMissingInputLabels(module) {
  const { tileImage, referenceImage } = getTileSplitInputAssets(module)
  const missing = []

  if (!tileImage) missing.push('平铺图')
  if (!referenceImage) missing.push('单个参考图')

  return missing
}

function canGenerateTileSplitModule(module) {
  const state = getModuleState(module.id)
  const { tileImage, referenceImage } = getTileSplitInputAssets(module)

  if (!tileImage || !referenceImage) return false
  if (state.tileSplitUnderstanding) return false
  if (getTileSplitGenerationMode(state) === 'single') {
    return getTileSplitRegenerateIndex(state) > 0
  }

  return true
}

function canGenerateModule(module) {
  if (isTileSplitBuiltinModule(module)) {
    return canGenerateTileSplitModule(module)
  }

  if (isQuickSkuBuiltinModule(module)) {
    const state = getModuleState(module.id)
    return Boolean(
      getQuickSkuInputAssets(module).tileImage
      && state.quickSkuRows.some(row => buildQuickSkuPromptItems(row).length),
    )
  }

  return hasSatisfiedDependencies(module)
}

function getTileSplitGenerateButtonText(module, state = getModuleState(module.id)) {
  if (state?.tileSplitUnderstanding) {
    return '识别平铺图数量中'
  }

  if (getTileSplitGenerationMode(state) === 'single') {
    const targetIndex = getTileSplitRegenerateIndex(state)
    return targetIndex ? `重新生成第 ${targetIndex} 个` : '重新生成指定图片'
  }

  return `拆分生成${resolveOutputMaxItems(module)}张图片`
}

function getModuleResultBadge(module, image, index) {
  if (isTileSplitBuiltinModule(module)) {
    const metadata = image?.metadata || {}
    const regenerateIndex = Number(metadata.regenerateIndex)
    const regenerateRound = Number(metadata.regenerateRound) || 1
    const tileSplitIndex = Number(metadata.tileSplitIndex)

    if (Number.isInteger(regenerateIndex) && regenerateIndex > 0) {
      return regenerateRound > 1
        ? `第 ${regenerateIndex} 个重生成 ${regenerateRound}`
        : `第 ${regenerateIndex} 个重生成`
    }

    if (Number.isInteger(tileSplitIndex) && tileSplitIndex > 0) {
      return `第 ${tileSplitIndex} 个`
    }
  }

  if (isQuickSkuBuiltinModule(module)) {
    const metadata = image?.metadata || {}
    const rowIndex = Number(metadata.quickSkuRowIndex)

    if (Number.isInteger(rowIndex) && rowIndex > 0) {
      return `组合 ${rowIndex}`
    }
  }

  return `方案 ${image.variantIndex ?? index + 1}`
}

function canAppendOutputImages(module) {
  return module.output.allowManualUpload
    && getModuleOutputImages(module).length < resolveOutputMaxItems(module)
}

function getModuleOutputUploadingCount(module) {
  return collectUploadingImageIds(getModuleOutputImages(module)).size
}

function isModuleOutputUploadBusy(module) {
  return getModuleOutputUploadingCount(module) > 0
}

function getModuleUploadingCount(module) {
  const uploadingIds = collectUploadingImageIds(getModuleOutputImages(module))

  getInputFields(module).forEach(field => {
    if (!isImageField(field)) return
    collectUploadingImageIds(getFieldImageList(module.id, field), uploadingIds)
  })

  return uploadingIds.size
}

function isModuleUploadBusy(module) {
  return getModuleUploadingCount(module) > 0
}

function getModuleBlockingUploadCount(module) {
  const uploadingIds = new Set()

  collectUploadingImageIds(getModuleOutputImages(module), uploadingIds)

  getInputFields(module).forEach(field => {
    if (!isImageField(field)) return
    collectUploadingImageIds(getFieldImageList(module.id, field), uploadingIds)
  })

  module.bindings.forEach(binding => {
    const resolved = resolveBindingRuntimeValue(binding, preflightRuntimeState.value, props.modules)
    collectUploadingImageIds(resolved.imageAssets, uploadingIds)
  })

  return uploadingIds.size
}

function hasBlockingUploadsForModule(module) {
  return getModuleBlockingUploadCount(module) > 0
}

function rememberPasteUploadTarget(target) {
  if (props.readonly) return
  pasteUploadTarget.value = target
}

function isPasteUploadTargetAvailable(target) {
  if (!target || !activeModule.value || target.moduleId !== activeModule.value.id) {
    return false
  }

  if (target.type === 'output') {
    return !props.readonly
      && activeModule.value.output.allowManualUpload
      && canAppendOutputImages(activeModule.value)
      && !isModuleOutputUploadBusy(activeModule.value)
  }

  if (target.type === 'field') {
    const field = activeInputFields.value.find(item => item.id === target.fieldId)
    return !props.readonly
      && Boolean(field)
      && isImageField(field)
      && canAppendFieldImages(activeModule.value.id, field)
      && !isFieldUploadBusy(activeModule.value.id, field)
  }

  return false
}

function getDefaultPasteUploadTarget() {
  if (props.readonly || !activeModule.value) return null

  const firstField = activeInputFields.value.find(field =>
    isImageField(field)
    && canAppendFieldImages(activeModule.value.id, field)
    && !isFieldUploadBusy(activeModule.value.id, field),
  )

  if (firstField) {
    return {
      type: 'field',
      moduleId: activeModule.value.id,
      fieldId: firstField.id,
    }
  }

  if (
    activeModule.value.output.allowManualUpload
    && canAppendOutputImages(activeModule.value)
    && !isModuleOutputUploadBusy(activeModule.value)
  ) {
    return {
      type: 'output',
      moduleId: activeModule.value.id,
    }
  }

  return null
}

function resolvePasteUploadTarget() {
  if (isPasteUploadTargetAvailable(pasteUploadTarget.value)) {
    return pasteUploadTarget.value
  }

  const fallbackTarget = getDefaultPasteUploadTarget()
  if (fallbackTarget) {
    pasteUploadTarget.value = fallbackTarget
  }

  return fallbackTarget
}

async function prepareUploadedImageFile(file, options = {}) {
  const compressedFile = await compressImage(file)
  const resolvedName = typeof options.name === 'function'
    ? options.name(compressedFile)
    : options.name

  if (!resolvedName || compressedFile.name === resolvedName) {
    return compressedFile
  }

  return new File([compressedFile], resolvedName, {
    type: compressedFile.type || file.type || 'image/jpeg',
  })
}

function buildPastedImageName(file, index) {
  const ext = String(file?.type || '').split('/')[1] || 'png'
  return `pasted-${Date.now()}-${index}.${ext}`
}

async function handlePaste(e) {
  const items = Array.from(e.clipboardData?.items || [])
  const imageItems = items.filter(item => item.type.startsWith('image/'))
  if (!imageItems.length) return

  const target = resolvePasteUploadTarget()
  if (!target) return
  const targetModule = preflightModules.value.find(module => module.id === target.moduleId)
  if (!targetModule) return

  e.preventDefault()

  for (const [index, item] of imageItems.entries()) {
    const file = item.getAsFile()
    if (!file) continue

    const rawFile = await prepareUploadedImageFile(file, {
      name: compressedFile => buildPastedImageName(compressedFile, index),
    })

    if (target.type === 'field') {
      const field = targetModule.forms.find(item => item.id === target.fieldId)
      if (!field) continue
      await enqueueFieldImageUpload(target.moduleId, field, rawFile)
      continue
    }

    await enqueueOutputImageUpload(target.moduleId, rawFile, targetModule)
  }
}

function getModuleRemainingLoadingCount(module) {
  const state = getModuleState(module.id)
  if (!state.generating) return 0

  if (isQuickSkuBuiltinModule(module)) {
    if (state.quickSkuBatchGenerating) {
      return Math.max((state.generateTarget || getQuickSkuGeneratableRows(state).length) - state.successCount, 0)
    }

    return state.quickSkuGeneratingRowIds.length
  }

  return Math.max((state.generateTarget || resolveOutputMaxItems(module)) - state.successCount, 0)
}

function syncOutputSelection(module, state = getModuleState(module.id), options = {}) {
  const autoSelectFirst = Boolean(options.autoSelectFirst)
  const availableIds = new Set(state.outputImages.map(image => image.id))
  const currentSelectedIds = state.selectedOutputImageIds.filter(id => availableIds.has(id))
  const selectableCount = resolveOutputSelectableCount(module)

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

  state.selectedOutputImageIds = currentSelectedIds.slice(0, selectableCount)
}

function isOutputImageSelected(module, imageId) {
  return getModuleState(module.id).selectedOutputImageIds.includes(imageId)
}

function toggleOutputImageSelection(module, imageId) {
  if (module.output.selectionMode === 'none' || isModuleOutputUploadBusy(module)) return

  const state = getModuleState(module.id)
  const selectableCount = resolveOutputSelectableCount(module)

  if (module.output.selectionMode === 'single') {
    state.selectedOutputImageIds = [imageId]
    return
  }

  const nextSelectedIds = new Set(state.selectedOutputImageIds)
  if (nextSelectedIds.has(imageId)) {
    nextSelectedIds.delete(imageId)
  } else {
    if (nextSelectedIds.size >= selectableCount) {
      ElMessage.warning(`最多选择 ${selectableCount} 张结果图`)
      return
    }

    nextSelectedIds.add(imageId)
  }

  state.selectedOutputImageIds = state.outputImages
    .map(image => image.id)
    .filter(id => nextSelectedIds.has(id))
}

function getOutputSelectionModeLabel(module) {
  if (module.output.selectionMode === 'single') return '单选结果'
  if (module.output.selectionMode === 'multi') return `最多选择 ${resolveOutputSelectableCount(module)} 张`
  return '无需选图'
}

function getOutputSelectionActionText(module, imageId) {
  if (!isOutputImageSelected(module, imageId)) {
    if (
      module.output.selectionMode === 'multi'
      && getModuleState(module.id).selectedOutputImageIds.length >= resolveOutputSelectableCount(module)
    ) {
      return '已达上限'
    }

    return '选中'
  }

  return module.output.selectionMode === 'multi' ? '已选中' : '当前选中'
}

function buildModuleCardMeta(module) {
  const dependencyText = module.bindings.length ? `依赖 ${module.bindings.length} 个模块` : '无依赖'

  if (module.output.valueType === 'text') {
    return dependencyText
  }

  const totalCount = getModuleOutputImages(module).length
  const selectedCount = getModuleSelectedOutputImages(module).length

  if (module.output.selectionMode !== 'none' && totalCount) {
    const selectableCount = resolveOutputSelectableCount(module)
    return `${selectedCount ? `已选 ${selectedCount} / ${selectableCount}` : `待选图 / ${selectableCount}`} · ${dependencyText}`
  }

  if (totalCount) {
    return `共 ${totalCount} 张结果图 · ${dependencyText}`
  }

  return dependencyText
}

async function handleFieldImageUpload(moduleId, field, file) {
  const rawFile = file.raw
  if (!rawFile || !isImageField(field)) return
  const preparedFile = await prepareUploadedImageFile(rawFile)

  enqueueFieldImageUpload(moduleId, field, preparedFile)
}

function removeFieldImage(moduleId, field, imageId, options = {}) {
  if (!options.force && isFieldUploadBusy(moduleId, field)) return

  const state = moduleStates[moduleId]
  if (!state) return
  const module = preflightModules.value.find(item => item.id === moduleId)
  const currentList = getFieldImageList(moduleId, field)
  const target = currentList.find(item => item.id === imageId)

  if (target) {
    disposePreviewImage(target)
  }

  state.values[field.bindKey] = currentList.filter(item => item.id !== imageId)

  if (isTileSplitTileField(module, field)) {
    resetTileSplitUnderstandState(state)
  }

  if (isQuickSkuTileField(module, field)) {
    resetQuickSkuState(state)
  }
}

async function handleOutputImageUpload(module, file) {
  const rawFile = file.raw
  if (!rawFile) return
  const preparedFile = await prepareUploadedImageFile(rawFile)

  enqueueOutputImageUpload(module.id, preparedFile, module)
}

function createUploadingPreviewImage(file) {
  const previewImage = createPreviewImage(file)
  markImageUploading(previewImage.id)
  return previewImage
}

function replaceFieldImageAsset(moduleId, field, imageId, nextImage) {
  const state = moduleStates[moduleId]
  if (!state) return false

  const currentList = getFieldImageList(moduleId, field)
  const targetIndex = currentList.findIndex(item => item.id === imageId)
  if (targetIndex < 0) return false

  const nextList = currentList.slice()
  nextList.splice(targetIndex, 1, nextImage)
  state.values[field.bindKey] = nextList
  return true
}

function replaceOutputImageAsset(moduleId, imageId, nextImage) {
  const state = moduleStates[moduleId]
  if (!state) return false

  const targetIndex = state.outputImages.findIndex(item => item.id === imageId)
  if (targetIndex < 0) return false

  const nextImages = state.outputImages.slice()
  nextImages.splice(targetIndex, 1, nextImage)
  state.outputImages = nextImages
  return true
}

function enqueueFieldImageUpload(moduleId, field, rawFile) {
  const state = getModuleState(moduleId)
  const currentList = getFieldImageList(moduleId, field)
  const maxItems = getFieldMaxItems(field)

  if (currentList.length >= maxItems) {
    ElMessage.warning(`最多上传 ${maxItems} 张图片`)
    return
  }

  const previewImage = createUploadingPreviewImage(rawFile)
  state.values[field.bindKey] = isMultiImageField(field)
    ? [...currentList, previewImage].slice(0, maxItems)
    : [previewImage]

  const module = preflightModules.value.find(item => item.id === moduleId)
  if (isTileSplitTileField(module, field)) {
    resetTileSplitUnderstandState(state)
    void understandTileSplitImage(module, previewImage, { resetManualCount: true })
  }

  if (isQuickSkuTileField(module, field)) {
    resetQuickSkuState(state)
  }

  const queueKey = buildFieldUploadQueueKey(moduleId, field)
  if (!Array.isArray(fieldUploadQueues[queueKey])) {
    fieldUploadQueues[queueKey] = []
  }

  fieldUploadQueues[queueKey].push(previewImage)
  if (!fieldUploadProcessing[queueKey]) {
    void processFieldImageUploadQueue(moduleId, field, queueKey)
  }
}

function enqueueOutputImageUpload(moduleId, rawFile, module = preflightModules.value.find(item => item.id === moduleId) || activeModule.value) {
  if (!module) return

  const state = getModuleState(moduleId)
  const maxItems = resolveOutputMaxItems(module)

  if (state.outputImages.length >= maxItems) {
    ElMessage.warning(`最多上传 ${maxItems} 张结果图`)
    return
  }

  const previewImage = createUploadingPreviewImage(rawFile)
  state.outputImages = [...state.outputImages, previewImage].slice(0, maxItems)
  syncOutputSelection(module, state, { autoSelectFirst: true })

  if (!Array.isArray(outputUploadQueues[moduleId])) {
    outputUploadQueues[moduleId] = []
  }

  outputUploadQueues[moduleId].push(previewImage)
  if (!outputUploadProcessing[moduleId]) {
    void processOutputImageUploadQueue(module)
  }
}

async function processFieldImageUploadQueue(moduleId, field, queueKey) {
  fieldUploadProcessing[queueKey] = true
  const module = preflightModules.value.find(item => item.id === moduleId)

  try {
    while (fieldUploadQueues[queueKey]?.length) {
      const nextImages = fieldUploadQueues[queueKey].splice(0, fieldUploadQueues[queueKey].length)
      if (!nextImages.length) break

      const settledResults = await Promise.allSettled(
        nextImages.map(nextImage => ensureWorkflowImageAssetOnOss(nextImage)),
      )

      let successCount = 0
      let failedCount = 0

      settledResults.forEach((result, index) => {
        const previewImage = nextImages[index]

        if (result.status === 'fulfilled') {
          clearImageUploading(previewImage.id)
          const replaced = replaceFieldImageAsset(moduleId, field, previewImage.id, result.value)
          if (!replaced) {
            revokePreviewImage(previewImage)
          } else if (isQuickSkuTileField(module, field)) {
            void understandQuickSkuImage(module, result.value)
          }
          successCount += 1
          return
        }

        removeFieldImage(moduleId, field, previewImage.id, { force: true })
        failedCount += 1
      })

      if (!successCount && failedCount) {
        ElMessage.error('图片上传失败，请稍后重试')
        continue
      }

      if (failedCount > 0) {
        ElMessage.error('部分图片上传失败，请稍后重试')
      }
    }
  } finally {
    delete fieldUploadProcessing[queueKey]
    delete fieldUploadQueues[queueKey]
  }
}

async function processOutputImageUploadQueue(module) {
  outputUploadProcessing[module.id] = true

  try {
    while (outputUploadQueues[module.id]?.length) {
      const nextImages = outputUploadQueues[module.id].splice(0, outputUploadQueues[module.id].length)
      if (!nextImages.length) break

      const settledResults = await Promise.allSettled(
        nextImages.map(nextImage => ensureWorkflowImageAssetOnOss(nextImage)),
      )

      let successCount = 0
      let failedCount = 0

      settledResults.forEach((result, index) => {
        const previewImage = nextImages[index]

        if (result.status === 'fulfilled') {
          clearImageUploading(previewImage.id)
          const replaced = replaceOutputImageAsset(module.id, previewImage.id, result.value)
          if (!replaced) {
            revokePreviewImage(previewImage)
          }
          successCount += 1
          return
        }

        removeOutputImage(module, previewImage.id, { force: true })
        failedCount += 1
      })

      if (!successCount && failedCount) {
        ElMessage.error('结果图上传失败，请稍后重试')
        continue
      }

      if (failedCount > 0) {
        ElMessage.error('部分结果图上传失败，请稍后重试')
      }
    }
  } finally {
    delete outputUploadProcessing[module.id]
    delete outputUploadQueues[module.id]
  }
}

function removeOutputImage(module, imageId, options = {}) {
  if (!options.force && isModuleOutputUploadBusy(module)) return

  const state = moduleStates[module.id]
  if (!state) return
  const target = state.outputImages.find(item => item.id === imageId)

  if (target) {
    disposePreviewImage(target)
  }

  state.outputImages = state.outputImages.filter(item => item.id !== imageId)
  syncOutputSelection(module, state)
}

function removeModulePreviewImage(module) {
  const previewImage = getModuleOutputPreview(module)
  if (!previewImage?.id) return

  removeOutputImage(module, previewImage.id)
}

function handleAddModuleOutputsToConfirmation(module) {
  if (isModuleOutputUploadBusy(module)) return

  const materials = getModuleConfirmationMaterials(module)
  if (!materials.length) return

  emit('add-to-confirmation', materials)
}

function dedupeOssPaths(paths) {
  return Array.from(new Set((Array.isArray(paths) ? paths : []).filter(Boolean)))
}

function buildGeneratedOutputImages(module, images = [], description, startVariantIndex, options = {}) {
  const sourceKey = `workflow-preflight:${module.id}`

  return images.reduce((acc, image, index) => {
    const variantIndex = options.variantIndexStart == null
      ? startVariantIndex + index + 1
      : options.variantIndexStart + index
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
      metadata: {
        ...(image.metadata || {}),
        ...(options.metadata || {}),
      },
    })

    if (normalized) {
      acc.push(normalized)
    }

    return acc
  }, [])
}

async function handleGenerateModule(module) {
  if (props.readonly || module.output.supportsGeneration === false) return
  if (hasBlockingUploadsForModule(module)) {
    ElMessage.warning('图片上传中，请等待上传完成后再生成')
    return
  }

  if (isTileSplitBuiltinModule(module)) {
    await handleGenerateTileSplitModule(module)
    return
  }

  if (isQuickSkuBuiltinModule(module)) {
    return
  }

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

async function handleGenerateQuickSkuRow(module, rowId) {
  if (props.readonly || !module) return

  const state = getModuleState(module.id)
  if (state.quickSkuBatchGenerating || isQuickSkuRowGenerating(state, rowId)) return

  if (hasBlockingUploadsForModule(module)) {
    ElMessage.warning('图片上传中，请等待上传完成后再生成')
    return
  }

  if (state.quickSkuUnderstanding) {
    ElMessage.warning('平铺图颜色识别中，请稍后再生成')
    return
  }

  const { tileImage } = getQuickSkuInputAssets(module)
  if (!tileImage) {
    ElMessage.warning('请先上传平铺图')
    return
  }

  const rowIndex = state.quickSkuRows.findIndex(row => row.id === rowId)
  if (rowIndex <= 0) return
  const row = state.quickSkuRows[rowIndex]
  if (!row) return

  const promptItems = buildQuickSkuPromptItems(row)
  if (!promptItems.length) {
    ElMessage.warning('请至少选择一个颜色')
    return
  }

  addQuickSkuGeneratingRow(state, rowId)
  state.successCount = 0
  state.generateTarget = 1
  let requestedGeneration = false
  let addedOutputCount = 0

  try {
    const { ossPaths } = await ensureWorkflowImageAssetsOnOss([tileImage])
    const finalOssPaths = dedupeOssPaths(ossPaths)

    if (!finalOssPaths.length) {
      ElMessage.warning('平铺图需要先上传完成')
      return
    }

    const previousOutputCount = state.outputImages.length
    const combinationLabel = getQuickSkuCombinationLabel(promptItems)
    requestedGeneration = true

    const settledResults = await generateMultiple({
      model: props.model || undefined,
      prompt: buildQuickSkuPrompt(promptItems, state.quickSkuColors),
      ossRefPaths: finalOssPaths,
      aspectRatio: module.generate?.aspectRatio || '1:1',
      resolution: module.generate?.resolution || '1K',
      count: 1,
      onOneFinished: ({ images, description }) => {
        state.successCount += 1

        const generatedImages = buildGeneratedOutputImages(
          module,
          Array.isArray(images) ? images : [],
          description || '',
          state.outputImages.length,
          {
            variantIndexStart: state.outputImages.length + 1,
            metadata: {
              builtinTemplateKey: QUICK_SKU_BUILTIN_TEMPLATE_KEY,
              quickSkuRowId: rowId,
              quickSkuRowIndex: rowIndex + 1,
              quickSkuCombination: combinationLabel,
            },
          },
        )

        addedOutputCount += generatedImages.length
        state.outputImages.push(...generatedImages)
        syncOutputSelection(module, state)
      },
    })

    const newOutputCount = addedOutputCount

    if (!newOutputCount) {
      ElMessage.error(
        previousOutputCount
          ? '本次未生成新的结果图，已保留之前的图片结果'
          : '当前组合未返回可用结果图，请稍后重试',
      )
      return
    }

    const failedCount = settledResults.filter(item => item.status === 'rejected').length
    if (failedCount > 0) {
      ElMessage.warning(`已生成 ${newOutputCount} 张图片，其中 ${failedCount} 张失败`)
      return
    }

    ElMessage.success('已生成 1 张 SKU 图')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '图片生成失败，请稍后重试')
  } finally {
    removeQuickSkuGeneratingRow(state, rowId)
    if (requestedGeneration) {
      authStore.refreshCredits()
    }
  }
}

async function handleGenerateQuickSkuBatch(module) {
  if (props.readonly || !module) return

  const state = getModuleState(module.id)
  if (hasQuickSkuGenerationInProgress(state)) return

  if (hasBlockingUploadsForModule(module)) {
    ElMessage.warning('图片上传中，请等待上传完成后再生成')
    return
  }

  if (state.quickSkuUnderstanding) {
    ElMessage.warning('平铺图颜色识别中，请稍后再生成')
    return
  }

  const { tileImage } = getQuickSkuInputAssets(module)
  if (!tileImage) {
    ElMessage.warning('请先上传平铺图')
    return
  }

  const rowsToGenerate = getQuickSkuGeneratableRows(state)
  if (!rowsToGenerate.length) {
    ElMessage.warning('请至少添加一个可生成的颜色组合')
    return
  }

  state.quickSkuBatchGenerating = true
  state.generating = true
  state.successCount = 0
  state.generateTarget = rowsToGenerate.length
  let requestedGeneration = false
  let addedOutputCount = 0

  try {
    const { ossPaths } = await ensureWorkflowImageAssetsOnOss([tileImage])
    const finalOssPaths = dedupeOssPaths(ossPaths)

    if (!finalOssPaths.length) {
      ElMessage.warning('平铺图需要先上传完成')
      return
    }

    const previousOutputCount = state.outputImages.length
    requestedGeneration = true

    const settledResults = await generateMultiple({
      model: props.model || undefined,
      prompt: ({ zeroBasedIndex }) => {
        const item = rowsToGenerate[zeroBasedIndex] || rowsToGenerate[0]
        return buildQuickSkuPrompt(item?.promptItems || [], state.quickSkuColors)
      },
      ossRefPaths: finalOssPaths,
      aspectRatio: module.generate?.aspectRatio || '1:1',
      resolution: module.generate?.resolution || '1K',
      count: rowsToGenerate.length,
      onOneFinished: ({ images, description }, _finishedCount, taskMeta) => {
        state.successCount += 1

        const zeroBasedIndex = Number(taskMeta?.zeroBasedIndex)
        const item = Number.isInteger(zeroBasedIndex) && rowsToGenerate[zeroBasedIndex]
          ? rowsToGenerate[zeroBasedIndex]
          : rowsToGenerate[state.successCount - 1] || rowsToGenerate[0]
        const taskIndex = Number(taskMeta?.index) || state.successCount
        const generatedImages = buildGeneratedOutputImages(
          module,
          Array.isArray(images) ? images : [],
          description || '',
          state.outputImages.length,
          {
            variantIndexStart: previousOutputCount + taskIndex,
            metadata: {
              builtinTemplateKey: QUICK_SKU_BUILTIN_TEMPLATE_KEY,
              quickSkuRowId: item?.row?.id || '',
              quickSkuRowIndex: (item?.rowIndex || 0) + 1,
              quickSkuCombination: getQuickSkuCombinationLabel(item?.promptItems || []),
            },
          },
        )

        addedOutputCount += generatedImages.length
        state.outputImages.push(...generatedImages)
        state.outputImages.sort((left, right) => (left.variantIndex || 0) - (right.variantIndex || 0))
        syncOutputSelection(module, state)
      },
    })

    const newOutputCount = addedOutputCount

    if (!newOutputCount) {
      ElMessage.error(
        previousOutputCount
          ? '本次未生成新的结果图，已保留之前的图片结果'
          : '当前组合未返回可用结果图，请稍后重试',
      )
      return
    }

    const failedCount = settledResults.filter(item => item.status === 'rejected').length
    if (failedCount > 0) {
      ElMessage.warning(`本次新增 ${newOutputCount} 张 SKU 图，其中 ${failedCount} 个组合失败`)
      return
    }

    ElMessage.success(`已生成 ${newOutputCount} 张 SKU 图`)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '图片生成失败，请稍后重试')
  } finally {
    state.quickSkuBatchGenerating = false
    state.generating = hasQuickSkuGenerationInProgress(state)
    if (requestedGeneration) {
      authStore.refreshCredits()
    }
  }
}

async function handleGenerateTileSplitModule(module) {
  const state = getModuleState(module.id)
  if (state.generating) return

  const missingLabels = getTileSplitMissingInputLabels(module)
  if (missingLabels.length) {
    ElMessage.warning(`请先上传${missingLabels.join('、')}`)
    return
  }

  if (state.tileSplitUnderstanding) {
    ElMessage.warning('平铺图数量识别中，请稍后再生成')
    return
  }

  const generationMode = getTileSplitGenerationMode(state)
  const targetIndex = getTileSplitRegenerateIndex(state)
  if (generationMode === 'single' && !targetIndex) {
    ElMessage.warning('请输入要重新生成的序号')
    return
  }

  const { tileImage, referenceImage } = getTileSplitInputAssets(module)
  const countToGenerate = generationMode === 'single'
    ? 1
    : resolveOutputMaxItems(module)

  state.generating = true
  state.successCount = 0
  state.generateTarget = countToGenerate
  let requestedGeneration = false

  try {
    const { ossPaths } = await ensureWorkflowImageAssetsOnOss([tileImage, referenceImage])
    const finalOssPaths = dedupeOssPaths(ossPaths)

    if (finalOssPaths.length < 2) {
      ElMessage.warning('平铺图和单个参考图需要先上传完成')
      return
    }

    const previousOutputCount = state.outputImages.length
    requestedGeneration = true

    const settledResults = await generateMultiple({
      model: props.model || undefined,
      prompt: generationMode === 'single'
        ? buildTileSplitPrompt(targetIndex, state.tileSplitRegeneratePromptAppend)
        : ({ index }) => buildTileSplitPrompt(index),
      ossRefPaths: finalOssPaths,
      aspectRatio: module.generate?.aspectRatio || '1:1',
      resolution: module.generate?.resolution || '1K',
      count: countToGenerate,
      onOneFinished: ({ images, description }, _finishedCount, taskMeta) => {
        state.successCount += 1

        const taskIndex = generationMode === 'single'
          ? targetIndex
          : Number(taskMeta?.index) || state.successCount
        const regenerateRound = generationMode === 'single'
          ? getNextTileSplitRegenerateRound(module, targetIndex)
          : null
        const variantIndexStart = generationMode === 'single'
          ? state.outputImages.length + 1
          : previousOutputCount + taskIndex
        const generatedImages = buildGeneratedOutputImages(
          module,
          Array.isArray(images) ? images : [],
          description || '',
          state.outputImages.length,
          {
            variantIndexStart,
            metadata: {
              builtinTemplateKey: TILE_SPLIT_BUILTIN_TEMPLATE_KEY,
              tileSplitIndex: taskIndex,
              regenerateIndex: generationMode === 'single' ? targetIndex : null,
              regenerateRound,
            },
          },
        )

        state.outputImages.push(...generatedImages)
        state.outputImages.sort((left, right) => (left.variantIndex || 0) - (right.variantIndex || 0))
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

function getNextTileSplitRegenerateRound(module, targetIndex) {
  const normalizedTargetIndex = Number(targetIndex)
  return getModuleOutputImages(module)
    .filter(image => Number(image?.metadata?.regenerateIndex) === normalizedTargetIndex)
    .length + 1
}

function createPreviewImage(file) {
  return createLocalWorkflowImageAsset(file)
}

function openImagePreview(list, targetId) {
  const previewList = normalizePreviewImageList(list)
  if (!previewList.length) return

  previewUrlList.value = previewList.map(item => item.url)
  previewIndex.value = Math.max(
    previewList.findIndex(item => item.id === targetId),
    0,
  )
  previewVisible.value = true
}

function buildModuleSummary(module) {
  const inputCount = getInputFields(module).length
  const dependencyCount = module.bindings.length

  if (module.output.valueType === 'text') {
    return `${inputCount} 个输入项 · ${dependencyCount} 个依赖 · 文字输出`
  }

  return `${inputCount} 个输入项 · ${dependencyCount} 个依赖 · ${resolveOutputMaxItems(module)} 张结果图`
}

function getDependencyLabels(module) {
  return module.bindings.map(binding => {
    const sourceModule = preflightModules.value.find(item => item.id === binding.sourceModuleId)
    if (sourceModule) {
      return sourceModule.title
    }

    return `${binding.label || binding.key}（已删除）`
  })
}

function handleEditModule(module) {
  if (isModuleUploadBusy(module)) return
  emit('edit-module', module)
}

async function handleDeleteModule(module) {
  if (isModuleUploadBusy(module)) return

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

function hasInvalidDependencies(module) {
  if (!module.bindings.length) return false

  return module.bindings.some(binding =>
    !props.modules.some(item => item.id === binding.sourceModuleId),
  )
}

function hasSatisfiedDependencies(module) {
  if (!module.bindings.length) return true
  return module.bindings.every(binding => getBindingResolvedCount(binding) > 0)
}

function getUnsatisfiedDependencyLabels(module) {
  return Array.from(new Set(
    module.bindings.flatMap(binding =>
      getBindingResolvedCount(binding) > 0 ? [] : [getBindingBlockedLabel(binding)],
    ),
  ))
}

function getBindingResolvedCount(binding) {
  return getResolvedBindingValueCount(
    resolveBindingRuntimeValue(binding, preflightRuntimeState.value, props.modules),
  )
}

function getBindingBlockedLabel(binding) {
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

</style>
