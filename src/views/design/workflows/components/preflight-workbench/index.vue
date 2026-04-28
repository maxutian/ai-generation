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
          :understand-error="activeModuleState.tileSplitUnderstandError"
          :can-understand="activeTileSplitCanUnderstand"
          :readonly="props.readonly"
          :generating="activeModuleState.generating"
          @update:mode="value => activeModuleState.tileSplitGenerationMode = value"
          @update:index-input="value => tileSplitPreflight.handleRegenerateIndexInput(activeModuleState, value)"
          @index-blur="tileSplitPreflight.handleRegenerateIndexBlur(activeModuleState)"
          @update:prompt-append="value => activeModuleState.tileSplitRegeneratePromptAppend = value"
          @reunderstand="tileSplitPreflight.handleReunderstand(activeModule)"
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
          :generating="quickSkuPreflight.hasGenerationInProgress(activeModuleState)"
          :batch-generating="activeModuleState.quickSkuBatchGenerating"
          :generating-row-ids="activeModuleState.quickSkuGeneratingRowIds"
          :batch-count="quickSkuPreflight.getBatchCount(activeModule)"
          @reunderstand="quickSkuPreflight.handleReunderstand(activeModule)"
          @add-row="quickSkuPreflight.handleAddRow(activeModule)"
          @remove-row="rowId => quickSkuPreflight.handleRemoveRow(activeModule, rowId)"
          @update-cell="payload => quickSkuPreflight.handleUpdateCell(activeModule, payload)"
          @generate-row="rowId => quickSkuPreflight.generateRow(activeModule, rowId)"
          @generate-all="quickSkuPreflight.generateBatch(activeModule)"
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
import { computed, onActivated, onDeactivated, onMounted, onUnmounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Picture } from '@element-plus/icons-vue'
import { generateMultiple } from '@/api/imageStudio'
import { useAuthStore } from '@/store/auth'
import PreflightModuleFieldCard from './preflight-module-field-card.vue'
import PreflightModuleTabs from './preflight-module-tabs.vue'
import PreflightResultSection from './preflight-result-section.vue'
import QuickSkuConfig from './quick-sku-config.vue'
import TileSplitConfig from './tile-split-config.vue'
import { usePreflightModuleState } from '../../hooks/use-preflight-module-state'
import { useQuickSkuPreflight } from '../../hooks/use-quick-sku-preflight'
import { useTileSplitPreflight } from '../../hooks/use-tile-split-preflight'
import { usePreflightUploadManager } from '../../hooks/use-preflight-upload-manager'
import {
  buildMentionItemsFromFormFields,
  renderBindingTemplateAsPlainText,
} from '../../utils/workflow-rich-text-utils'
import {
  buildWorkflowConfirmationMaterial,
  ensureWorkflowImageAssetsOnOss,
  getResolvedBindingValueCount,
  renderWorkflowPromptTemplate,
  resolveBindingRuntimeValue,
} from '../../utils/workflow-runtime-utils'
import {
  buildGeneratedOutputImages,
  buildRuntimeMentionItemsFromBindings,
  dedupeOssPaths,
  getFieldMaxItems,
  getInputFields,
  getModuleResultBadge,
  getTextOutputField,
  isImageField,
  normalizePreviewImageList,
  resolveOutputSelectionMode,
} from '../../utils/preflight-workbench-utils'
import {
  isQuickSkuBuiltinModule,
  isTileSplitBuiltinModule,
} from '../../builtin-preflight-modules'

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
const authStore = useAuthStore()
let uploadManager = null

const preflightModules = computed(() =>
  props.modules
    .filter(isPreflightModule)
    .filter(module => module.enabled !== false)
    .slice()
    .sort((left, right) => left.order - right.order),
)

const {
  moduleStates,
  syncModuleStates,
  getModuleState,
} = usePreflightModuleState({
  modules: () => preflightModules.value,
  disposePreviewImage: image => uploadManager?.disposePreviewImage(image),
  onModuleStateRemoved: moduleId => uploadManager?.cleanupUploadQueues(moduleId),
  syncOutputSelection,
})

const tileSplitPreflight = useTileSplitPreflight({
  getModuleState,
  getFieldImageList,
  hasBlockingUploadsForModule,
  model: () => props.model,
  readonly: () => props.readonly,
  refreshCredits: () => authStore.refreshCredits(),
  syncOutputSelection,
})

const quickSkuPreflight = useQuickSkuPreflight({
  getModuleState,
  getFieldImageList,
  hasBlockingUploadsForModule,
  model: () => props.model,
  readonly: () => props.readonly,
  refreshCredits: () => authStore.refreshCredits(),
  syncOutputSelection,
})

uploadManager = usePreflightUploadManager({
  modules: () => preflightModules.value,
  moduleStates,
  getModuleState,
  resolveOutputMaxItems,
  syncOutputSelection,
  onFieldImageQueued: handleFieldImageQueued,
  onFieldImageUploaded: handleFieldImageUploaded,
  onFieldImageRemoved: handleFieldImageRemoved,
})

const {
  collectUploadingImageIds,
  enqueueFieldImageUpload,
  enqueueOutputImageUpload,
  handleFieldImageUpload,
  handleOutputImageUpload,
  getModuleOutputUploadingCount,
  getModuleUploadingCount,
  isFieldUploadBusy,
  isModuleOutputUploadBusy,
  isModuleUploadBusy,
  isWorkflowImageUploading,
  preparePastedImageFile,
  removeFieldImage,
  removeOutputImage,
} = uploadManager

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
    return tileSplitPreflight.getGenerateButtonText(activeModule.value, activeModuleState.value)
  }
  return `生成${resolveOutputMaxItems(activeModule.value)}张图片`
})

const activeResultSectionTitle = computed(() => {
  if (!activeModule.value) return ''
  if (resolveOutputSelectionMode(activeModule.value) === 'none') return '结果区'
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
    && tileSplitPreflight.canUnderstand(activeModule.value),
  ),
)

const activeQuickSkuCanUnderstand = computed(() =>
  Boolean(
    activeModule.value
    && isQuickSkuBuiltinModule(activeModule.value)
    && quickSkuPreflight.canUnderstand(activeModule.value),
  ),
)

const preflightRuntimeState = computed(() =>
  preflightModules.value.reduce((acc, module) => {
    const state = moduleStates[module.id]
    const outputImages = normalizePreviewImageList(state?.outputImages)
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
  if (resolveOutputSelectionMode(module) === 'none') {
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
  return resolveOutputSelectionMode(module) !== 'none'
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

function canAppendFieldImages(moduleId, field) {
  return getFieldImageList(moduleId, field).length < getFieldMaxItems(field)
}

function resolveOutputMaxItems(module) {
  if (isTileSplitBuiltinModule(module)) {
    return tileSplitPreflight.resolveOutputCount(module)
  }

  if (isQuickSkuBuiltinModule(module)) {
    return quickSkuPreflight.resolveOutputCount(module)
  }

  return Math.max(1, Number(module.generate?.count) || 1)
}

function resolveOutputSelectableCount(module) {
  if (resolveOutputSelectionMode(module) === 'none') return 0

  if (isTileSplitBuiltinModule(module) || isQuickSkuBuiltinModule(module)) {
    return resolveOutputMaxItems(module)
  }

  const configuredCount = Number(module.output.selectableCount)

  if (Number.isFinite(configuredCount) && configuredCount >= 1) {
    return Math.max(1, configuredCount)
  }

  if (resolveOutputSelectionMode(module) === 'single') {
    return 1
  }

  return resolveOutputMaxItems(module)
}

function handleFieldImageQueued({ module, field, state, previewImage }) {
  tileSplitPreflight.handleFieldImageQueued({ module, field, state, previewImage })
  quickSkuPreflight.handleFieldImageQueued({ module, field, state, previewImage })
}

function handleFieldImageUploaded({ module, field, image }) {
  quickSkuPreflight.handleFieldImageUploaded({ module, field, image })
}

function handleFieldImageRemoved({ module, field, state }) {
  tileSplitPreflight.handleFieldImageRemoved({ module, field, state })
  quickSkuPreflight.handleFieldImageRemoved({ module, field, state })
}

function canGenerateModule(module) {
  if (isTileSplitBuiltinModule(module)) {
    return tileSplitPreflight.canGenerate(module)
  }

  if (isQuickSkuBuiltinModule(module)) {
    return quickSkuPreflight.canGenerate(module)
  }

  return hasSatisfiedDependencies(module)
}

function canAppendOutputImages(module) {
  return module.output.allowManualUpload
    && getModuleOutputImages(module).length < resolveOutputMaxItems(module)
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

    const rawFile = await preparePastedImageFile(file, index)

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
    return quickSkuPreflight.getRemainingLoadingCount(module)
  }

  return Math.max((state.generateTarget || resolveOutputMaxItems(module)) - state.successCount, 0)
}

function syncOutputSelection(module, state = getModuleState(module.id), options = {}) {
  const autoSelectFirst = Boolean(options.autoSelectFirst)
  const availableIds = new Set(state.outputImages.map(image => image.id))
  const currentSelectedIds = state.selectedOutputImageIds.filter(id => availableIds.has(id))
  const selectableCount = resolveOutputSelectableCount(module)
  const selectionMode = resolveOutputSelectionMode(module)

  if (selectionMode === 'none') {
    state.selectedOutputImageIds = []
    return
  }

  if (selectionMode === 'single') {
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
  const selectionMode = resolveOutputSelectionMode(module)
  if (selectionMode === 'none' || isModuleOutputUploadBusy(module)) return

  const state = getModuleState(module.id)
  const selectableCount = resolveOutputSelectableCount(module)

  if (selectionMode === 'single') {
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
  const selectionMode = resolveOutputSelectionMode(module)
  if (selectionMode === 'single') return '单选结果'
  if (selectionMode === 'multi') return `最多选择 ${resolveOutputSelectableCount(module)} 张`
  return '无需选图'
}

function getOutputSelectionActionText(module, imageId) {
  if (!isOutputImageSelected(module, imageId)) {
    if (
      resolveOutputSelectionMode(module) === 'multi'
      && getModuleState(module.id).selectedOutputImageIds.length >= resolveOutputSelectableCount(module)
    ) {
      return '已达上限'
    }

    return '选中'
  }

  return resolveOutputSelectionMode(module) === 'multi' ? '已选中' : '当前选中'
}

function buildModuleCardMeta(module) {
  const dependencyText = module.bindings.length ? `依赖 ${module.bindings.length} 个模块` : '无依赖'

  if (module.output.valueType === 'text') {
    return dependencyText
  }

  const totalCount = getModuleOutputImages(module).length
  const selectedCount = getModuleSelectedOutputImages(module).length

  if (resolveOutputSelectionMode(module) !== 'none' && totalCount) {
    const selectableCount = resolveOutputSelectableCount(module)
    return `${selectedCount ? `已选 ${selectedCount} / ${selectableCount}` : `待选图 / ${selectableCount}`} · ${dependencyText}`
  }

  if (totalCount) {
    return `共 ${totalCount} 张结果图 · ${dependencyText}`
  }

  return dependencyText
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

async function handleGenerateModule(module) {
  if (props.readonly || module.output.supportsGeneration === false) return
  if (hasBlockingUploadsForModule(module)) {
    ElMessage.warning('图片上传中，请等待上传完成后再生成')
    return
  }

  if (isTileSplitBuiltinModule(module)) {
    await tileSplitPreflight.generateModule(module)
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
