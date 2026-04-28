import {
  QUICK_SKU_BUILTIN_TEMPLATE_KEY,
  TILE_SPLIT_BUILTIN_TEMPLATE_KEY,
  isQuickSkuBuiltinModule,
  isTileSplitBuiltinModule,
} from '../builtin-preflight-modules'
import { buildMentionItemsFromBindings } from './workflow-rich-text-utils'
import {
  createOssWorkflowImageAsset,
  normalizeWorkflowImageAssetList,
  resolveBindingRuntimeValue,
} from './workflow-runtime-utils'

export function getInputFields(module) {
  const outputField = getTextOutputField(module)
  return module.forms.filter(field => field.id !== outputField?.id)
}

export function getTextOutputField(module) {
  if (module.output.valueType !== 'text') return null

  return module.forms.find(field =>
    field.type === 'textarea' && field.bindKey === 'output_text',
  ) || null
}

export function resolveFieldInitialValue(field) {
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

export function normalizePreviewImageList(value) {
  return normalizeWorkflowImageAssetList(value)
}

export function resolveFieldTypeLabel(field) {
  if (field.type === 'image_upload' || field.type === 'image_list_upload') return '图片'
  if (field.type === 'number_input') return '数字'
  if (field.type === 'switch') return '开关'
  if (field.type === 'select') return '单选'
  if (field.type === 'multi_select') return '多选'
  if (field.type === 'textarea') return '长文本'
  return '文本'
}

export function isImageField(field) {
  return field.type === 'image_upload' || field.type === 'image_list_upload'
}

export function isMultiImageField(field) {
  return field.type === 'image_list_upload' || getFieldMaxItems(field) > 1
}

export function getFieldMaxItems(field) {
  return Math.max(1, Number(field.maxItems) || (field.type === 'image_list_upload' ? 9 : 1))
}

export function resolveOutputSelectionMode(module) {
  if (module.output.selectionMode === 'none') return 'none'
  if (isTileSplitBuiltinModule(module) || isQuickSkuBuiltinModule(module)) return 'multi'
  return module.output.selectionMode
}

export function buildRuntimeMentionItemsFromBindings(bindings = [], modules = [], runtimeState = {}) {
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

export function normalizeTileSplitCount(value) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric < 1) return 0
  return Math.floor(numeric)
}

export function buildTileSplitUnderstandToken(moduleId, imageId) {
  return `${moduleId}:${imageId}:${Date.now()}`
}

export function getTileSplitGenerationMode(state) {
  return state?.tileSplitGenerationMode === 'single' ? 'single' : 'batch'
}

export function getTileSplitRegenerateIndex(state) {
  const numeric = Number(state?.tileSplitRegenerateIndexInput)
  if (!Number.isInteger(numeric) || numeric < 1) return 0
  return numeric
}

export function buildQuickSkuUnderstandToken(moduleId, imageId) {
  return `${moduleId}:${imageId}:${Date.now()}`
}

export function normalizeQuickSkuRowValues(values = [], columnCount = 0) {
  return Array.from({ length: columnCount }, (_, index) => String(values[index] || '').trim())
}

export function createQuickSkuRow(state, values = []) {
  state.quickSkuRowSeed = (Number(state.quickSkuRowSeed) || 0) + 1
  return {
    id: `quick-sku-row-${Date.now()}-${state.quickSkuRowSeed}`,
    values: normalizeQuickSkuRowValues(values, state.quickSkuColors.length),
  }
}

export function hasQuickSkuGenerationInProgress(state) {
  return Boolean(
    state?.quickSkuBatchGenerating
    || state?.quickSkuGeneratingRowIds?.length,
  )
}

export function isQuickSkuRowGenerating(state, rowId) {
  return Boolean(rowId && state?.quickSkuGeneratingRowIds?.includes(rowId))
}

export function getQuickSkuGeneratableRows(state) {
  if (!state) return []

  const baseRowValues = normalizeQuickSkuRowValues(
    state.quickSkuRows?.[0]?.values,
    state.quickSkuColors.length,
  )

  return state.quickSkuRows
    .slice(1)
    .map((row, index) => ({
      row,
      rowIndex: index + 1,
      promptItems: buildQuickSkuPromptItems(row, baseRowValues),
    }))
    .filter(item => item.promptItems.length)
}

export function resolveQuickSkuOutputCount(state) {
  const addedRowCount = Array.isArray(state?.quickSkuRows)
    ? Math.max(state.quickSkuRows.length - 1, 0)
    : 0

  return Math.max(1, addedRowCount)
}

export function buildQuickSkuPromptItems(row, baseRowValues = []) {
  return normalizeQuickSkuRowValues(row?.values, row?.values?.length || 0)
    .map((selectedSourceIndex, index) => {
      const sourceIndex = Number(selectedSourceIndex)
      if (!Number.isInteger(sourceIndex) || sourceIndex < 1 || sourceIndex > baseRowValues.length) {
        return null
      }

      return {
        index: index + 1,
        sourceIndex,
        color: String(baseRowValues[sourceIndex - 1] || '').trim(),
      }
    })
    .filter(Boolean)
}

export function getQuickSkuCombinationLabel(promptItems = []) {
  return promptItems
    .map(item => `${item.index}->${item.sourceIndex}${item.color ? `(${item.color})` : ''}`)
    .join('、')
}

export function getModuleResultBadge(module, image, index) {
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

export function dedupeOssPaths(paths) {
  return Array.from(new Set((Array.isArray(paths) ? paths : []).filter(Boolean)))
}

export function buildGeneratedOutputImages(module, images = [], description, startVariantIndex, options = {}) {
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

export function buildPastedImageName(file, index) {
  const ext = String(file?.type || '').split('/')[1] || 'png'
  return `pasted-${Date.now()}-${index}.${ext}`
}
