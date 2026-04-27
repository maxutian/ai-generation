import { uploadRefImageToOss } from '@/api/imageStudio'

import {
  normalizeWorkflowTemplateLineBreaks,
  replaceWorkflowTemplateTokens,
} from './components/workflow-rich-text-utils'

function buildRuntimeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function resolveImageSourceType(asset = {}) {
  if (asset.sourceType === 'local-file' || asset.sourceType === 'oss' || asset.sourceType === 'demo') {
    return asset.sourceType
  }

  if (asset.file instanceof File || String(asset.url || '').startsWith('blob:')) {
    return 'local-file'
  }

  if (asset.ossPath) {
    return 'oss'
  }

  if (String(asset.url || '').startsWith('data:image/svg+xml')) {
    return 'demo'
  }

  return 'oss'
}

function resolveImageMimeType(asset = {}, sourceType) {
  if (asset.mimeType) {
    return String(asset.mimeType)
  }

  if (asset.file?.type) {
    return asset.file.type
  }

  if (sourceType === 'demo') {
    return 'image/svg+xml'
  }

  return null
}

function normalizeVariantIndex(value) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : null
}

function normalizeSourceLabel(value, fallback = '') {
  const normalized = String(value || '').trim()
  return normalized || fallback
}

function getRuntimeSummary(runtimeState = {}, moduleId) {
  return runtimeState[moduleId] || null
}

function buildPromptImageReferenceLabel(index, prefix = '参考图') {
  return `${prefix}${index}`
}

function buildPromptImageSourceTitle(baseTitle, index, total) {
  const normalizedBaseTitle = String(baseTitle || '').trim()
  if (!normalizedBaseTitle) return ''
  if (total <= 1) return normalizedBaseTitle
  return `${normalizedBaseTitle}${index + 1}`
}

function parseBindingReferenceKey(value) {
  const normalized = String(value || '').trim()
  const separatorIndex = normalized.lastIndexOf(':')

  if (separatorIndex <= 0) {
    return {
      bindingKey: normalized,
      imageIndex: null,
    }
  }

  const imageIndex = Number(normalized.slice(separatorIndex + 1))
  if (!Number.isInteger(imageIndex) || imageIndex <= 0) {
    return {
      bindingKey: normalized,
      imageIndex: null,
    }
  }

  return {
    bindingKey: normalized.slice(0, separatorIndex),
    imageIndex: imageIndex - 1,
  }
}

function parseFieldReferenceKey(value) {
  const normalized = String(value || '').trim()
  const separatorIndex = normalized.lastIndexOf(':')

  if (separatorIndex <= 0) {
    return {
      fieldBindKey: normalized,
      imageIndex: null,
    }
  }

  const imageIndex = Number(normalized.slice(separatorIndex + 1))
  if (!Number.isInteger(imageIndex) || imageIndex <= 0) {
    return {
      fieldBindKey: normalized,
      imageIndex: null,
    }
  }

  return {
    fieldBindKey: normalized.slice(0, separatorIndex),
    imageIndex: imageIndex - 1,
  }
}

function stringifyPromptFieldValue(value) {
  if (value == null) return ''

  if (Array.isArray(value)) {
    if (!value.length) return ''
    return value
      .filter(item => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean')
      .map(item => stringifyPromptFieldValue(item))
      .filter(Boolean)
      .join('、')
  }

  if (typeof value === 'boolean') {
    return value ? '是' : '否'
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : ''
  }

  if (typeof value === 'string') {
    return value.trim()
  }

  return ''
}

export function isWorkflowImageAsset(value) {
  return Boolean(
    value
    && typeof value === 'object'
    && 'id' in value
    && 'url' in value
    && 'sourceType' in value,
  )
}

export function normalizeWorkflowImageAsset(asset) {
  if (!asset?.url) return null

  const sourceType = resolveImageSourceType(asset)

  return {
    id: normalizeSourceLabel(asset.id, buildRuntimeId('workflow-image')),
    url: String(asset.url),
    sourceType,
    name: normalizeSourceLabel(asset.name),
    file: asset.file instanceof File ? asset.file : null,
    ossPath: asset.ossPath ? String(asset.ossPath) : null,
    mimeType: resolveImageMimeType(asset, sourceType),
    description: normalizeSourceLabel(asset.description),
    variantIndex: normalizeVariantIndex(asset.variantIndex),
    sourceKey: normalizeSourceLabel(asset.sourceKey),
    sourceTitle: normalizeSourceLabel(asset.sourceTitle),
    isObjectUrl: Boolean(asset.isObjectUrl ?? sourceType === 'local-file'),
    metadata: asset.metadata && typeof asset.metadata === 'object' && !Array.isArray(asset.metadata)
      ? { ...asset.metadata }
      : {},
  }
}

export function normalizeWorkflowImageAssetList(list) {
  if (!Array.isArray(list)) return []

  return list.reduce((acc, item) => {
    const normalized = normalizeWorkflowImageAsset(item)

    if (normalized?.url) {
      acc.push(normalized)
    }

    return acc
  }, [])
}

export function isWorkflowReferenceableImageAsset(asset) {
  return Boolean(asset && asset.sourceType !== 'demo')
}

export function filterWorkflowReferenceableImageAssets(assets = []) {
  return normalizeWorkflowImageAssetList(assets).filter(isWorkflowReferenceableImageAsset)
}

export function createLocalWorkflowImageAsset(file, asset = {}) {
  return normalizeWorkflowImageAsset({
    ...asset,
    id: asset.id || buildRuntimeId('workflow-local'),
    url: asset.url || URL.createObjectURL(file),
    name: asset.name || file.name || 'image',
    file,
    mimeType: asset.mimeType || file.type || null,
    sourceType: 'local-file',
    isObjectUrl: asset.isObjectUrl ?? true,
  })
}

export function createOssWorkflowImageAsset(asset) {
  return normalizeWorkflowImageAsset({
    ...asset,
    sourceType: 'oss',
    isObjectUrl: false,
  })
}

export function createDemoWorkflowImageAsset(asset) {
  return normalizeWorkflowImageAsset({
    ...asset,
    id: asset.id || buildRuntimeId('workflow-demo'),
    sourceType: 'demo',
    isObjectUrl: false,
  })
}

export async function ensureWorkflowImageAssetOnOss(asset) {
  const normalized = normalizeWorkflowImageAsset(asset)
  if (!normalized) {
    throw new Error('图片资源无效')
  }

  if (normalized.sourceType === 'demo') {
    throw new Error('演示图不可作为参考图')
  }

  if (normalized.ossPath) {
    return normalized
  }

  if (normalized.sourceType !== 'local-file' || !(normalized.file instanceof File)) {
    throw new Error('图片缺少可上传的本地文件')
  }

  const ossPath = await uploadRefImageToOss(normalized.file)
  return normalizeWorkflowImageAsset({
    ...normalized,
    ossPath,
  })
}

export async function ensureWorkflowImageAssetsOnOss(assets = []) {
  const normalizedAssets = filterWorkflowReferenceableImageAssets(assets)
  const resolvedAssets = await Promise.all(
    normalizedAssets.map(asset => ensureWorkflowImageAssetOnOss(asset)),
  )

  return {
    assets: resolvedAssets,
    ossPaths: resolvedAssets
      .map(asset => asset.ossPath)
      .filter(Boolean),
  }
}

export function resolveBindingRuntimeValue(binding, runtimeState = {}, modules = []) {
  const sourceModule = modules.find(module => module.id === binding.sourceModuleId)
  const sourceModuleTitle = sourceModule?.title || `${binding.label || binding.key}（已删除）`
  const runtimeSummary = getRuntimeSummary(runtimeState, binding.sourceModuleId)

  let textValue = ''
  let rawImageAssets = []
  let imageAssets = []
  let count = 0

  if (binding.sourceOutputKey === 'text') {
    textValue = String(runtimeSummary?.textOutput || '').trim()
    count = textValue ? 1 : Number(runtimeSummary?.textOutputCount || 0)
  } else if (binding.sourceOutputKey === 'selected') {
    rawImageAssets = normalizeWorkflowImageAssetList(runtimeSummary?.selectedOutputImages).slice(0, 1)
    imageAssets = filterWorkflowReferenceableImageAssets(rawImageAssets)
    count = imageAssets.length
  } else if (binding.sourceOutputKey === 'selected_list') {
    rawImageAssets = normalizeWorkflowImageAssetList(runtimeSummary?.selectedOutputImages)
    imageAssets = filterWorkflowReferenceableImageAssets(rawImageAssets)
    count = imageAssets.length
  } else {
    rawImageAssets = normalizeWorkflowImageAssetList(runtimeSummary?.outputImages)
    imageAssets = filterWorkflowReferenceableImageAssets(rawImageAssets)
    count = imageAssets.length
  }

  const status = !sourceModule
    ? 'deleted'
    : count > 0
      ? 'ready'
      : rawImageAssets.length > 0
        ? 'demo-only'
        : 'missing'

  return {
    bindingKey: binding.key,
    bindingLabel: binding.label || binding.key,
    sourceModuleId: binding.sourceModuleId,
    sourceModuleTitle,
    sourceOutputKey: binding.sourceOutputKey,
    valueType: binding.valueType,
    required: Boolean(binding.required),
    status,
    count,
    textValue,
    imageAssets,
  }
}

export function resolveBindingRuntimeValues(bindings = [], runtimeState = {}, modules = []) {
  return bindings.map(binding => resolveBindingRuntimeValue(binding, runtimeState, modules))
}

export function getResolvedBindingValueCount(bindingValue) {
  return Number(bindingValue?.count || 0)
}

export function isResolvedBindingReady(bindingValue) {
  return getResolvedBindingValueCount(bindingValue) > 0
}

export function renderWorkflowPromptTemplate({
  template,
  bindings = [],
  modules = [],
  preflightRuntimeState = {},
  fields = [],
  fieldValues = {},
}) {
  const bindingMap = new Map(bindings.map(binding => [binding.key, binding]))
  const fieldMap = new Map(fields.map(field => [field.bindKey, field]))
  const imageReferences = []
  const missingTokens = []
  const tokenRenderCache = new Map()
  let imageReferenceIndex = 0

  function appendPromptImageReferences({
    cacheKey,
    source,
    key,
    valueType,
    assets,
    prefix,
    sourceModuleId,
    sourceTitle,
  }) {
    const normalizedAssets = normalizeWorkflowImageAssetList(assets)
    if (!normalizedAssets.length) {
      tokenRenderCache.set(cacheKey, '')
      return ''
    }

    const renderedLabels = normalizedAssets.map((asset, assetIndex) => {
      imageReferenceIndex += 1
      const label = buildPromptImageReferenceLabel(imageReferenceIndex, prefix)

      imageReferences.push({
        source,
        key,
        label,
        valueType,
        assets: [asset],
        sourceModuleId,
        sourceModuleTitle: buildPromptImageSourceTitle(
          sourceTitle,
          assetIndex,
          normalizedAssets.length,
        ),
      })

      return label
    })

    const renderedLabelText = renderedLabels.join('、')
    tokenRenderCache.set(cacheKey, renderedLabelText)
    return renderedLabelText
  }

  function resolveBindingToken(token) {
    const directBinding = bindingMap.get(token.key)
    const { bindingKey, imageIndex } = directBinding
      ? { bindingKey: token.key, imageIndex: null }
      : parseBindingReferenceKey(token.key)
    const binding = directBinding || bindingMap.get(bindingKey)
    const cacheKey = `binding:${bindingKey}:${imageIndex == null ? 'all' : imageIndex}`

    if (!binding) {
      missingTokens.push(token.token)
      return ''
    }

    if (tokenRenderCache.has(cacheKey)) {
      return tokenRenderCache.get(cacheKey) || ''
    }

    const resolved = resolveBindingRuntimeValue(binding, preflightRuntimeState, modules)

    if (resolved.valueType === 'text') {
      if (!resolved.textValue) {
        missingTokens.push(token.token)
      }
      tokenRenderCache.set(cacheKey, resolved.textValue)
      return resolved.textValue
    }

    if (!resolved.imageAssets.length) {
      missingTokens.push(token.token)
      tokenRenderCache.set(cacheKey, '')
      return ''
    }

    const referenceAssets = imageIndex == null
      ? resolved.imageAssets
      : resolved.imageAssets[imageIndex]
        ? [resolved.imageAssets[imageIndex]]
        : []

    if (!referenceAssets.length) {
      missingTokens.push(token.token)
      tokenRenderCache.set(cacheKey, '')
      return ''
    }

    const referenceTitle = imageIndex == null
      ? resolved.sourceModuleTitle
      : `${resolved.sourceModuleTitle}${imageIndex + 1}`

    return appendPromptImageReferences({
      cacheKey,
      source: 'binding',
      key: bindingKey,
      valueType: resolved.valueType,
      assets: referenceAssets,
      prefix: '参考图',
      sourceModuleId: resolved.sourceModuleId,
      sourceTitle: referenceTitle,
    })
  }

  function resolveNestedFieldTemplate(value) {
    return replaceWorkflowTemplateTokens(
      normalizeWorkflowTemplateLineBreaks(value),
      token => {
        if (token.type !== 'binding') {
          missingTokens.push(token.token)
          return ''
        }

        return resolveBindingToken(token)
      },
    ).trim()
  }

  const prompt = replaceWorkflowTemplateTokens(
    normalizeWorkflowTemplateLineBreaks(template),
    token => {
      if (token.type === 'binding') {
        return resolveBindingToken(token)
      }

      const directField = fieldMap.get(token.key)
      const { fieldBindKey, imageIndex } = directField
        ? { fieldBindKey: token.key, imageIndex: null }
        : parseFieldReferenceKey(token.key)
      const cacheKey = `field:${fieldBindKey}:${imageIndex == null ? 'all' : imageIndex}`
      const field = directField || fieldMap.get(fieldBindKey)
      const rawFieldValue = fieldValues[fieldBindKey]
      const imageAssets = normalizeWorkflowImageAssetList(rawFieldValue)

      if (tokenRenderCache.has(cacheKey)) {
        return tokenRenderCache.get(cacheKey) || ''
      }

      if (imageAssets.length) {
        const referenceAssets = imageIndex == null
          ? imageAssets
          : imageAssets[imageIndex]
            ? [imageAssets[imageIndex]]
            : []

        if (!referenceAssets.length) {
          missingTokens.push(token.token)
          tokenRenderCache.set(cacheKey, '')
          return ''
        }

        const baseFieldLabel = field?.label || fieldBindKey
        const referenceTitle = imageIndex == null
          ? baseFieldLabel
          : `${baseFieldLabel}${imageIndex + 1}`

        return appendPromptImageReferences({
          cacheKey,
          source: 'field',
          key: fieldBindKey,
          valueType: referenceAssets.length > 1 ? 'image_list' : 'image',
          assets: referenceAssets,
          prefix: '输入图',
          sourceTitle: referenceTitle,
        })
      }

      const textValue = typeof rawFieldValue === 'string'
        ? resolveNestedFieldTemplate(rawFieldValue)
        : stringifyPromptFieldValue(rawFieldValue)
      if (!textValue) {
        missingTokens.push(token.token)
      }
      tokenRenderCache.set(cacheKey, textValue)
      return textValue
    },
  )

  return {
    prompt: prompt.trim(),
    imageReferences,
    missingTokens: Array.from(new Set(missingTokens)),
  }
}

export function buildWorkflowDetailKey(sourceKey, imageKey) {
  const normalizedSourceKey = normalizeSourceLabel(sourceKey, 'workflow-material')
  const normalizedImageKey = normalizeSourceLabel(imageKey)

  if (!normalizedImageKey) return ''
  return `${normalizedSourceKey}:${normalizedImageKey}`
}

export function buildWorkflowConfirmationMaterial(image, options = {}) {
  const normalizedImage = normalizeWorkflowImageAsset(image)
  if (!normalizedImage?.url) return null

  const sourceKey = normalizeSourceLabel(options.sourceKey, normalizedImage.sourceKey || 'workflow-material')
  const sourceTitle = normalizeSourceLabel(options.sourceTitle, normalizedImage.sourceTitle || '详情图素材')
  const imageKey = normalizeSourceLabel(normalizedImage.id, normalizedImage.url)
  const detailKey = normalizeSourceLabel(
    options.detailKey,
    buildWorkflowDetailKey(sourceKey, imageKey),
  )

  return {
    detailKey,
    id: imageKey,
    url: normalizedImage.url,
    ossPath: normalizedImage.ossPath || null,
    mimeType: normalizedImage.mimeType || null,
    description: normalizedImage.description || '',
    variantIndex: options.variantIndex ?? normalizedImage.variantIndex ?? null,
    sourceKey,
    sourceTitle,
  }
}

export function normalizeWorkflowConfirmationMaterial(material) {
  if (!material?.url) return null

  const sourceKey = normalizeSourceLabel(material.sourceKey, 'workflow-material')
  const sourceTitle = normalizeSourceLabel(material.sourceTitle, '详情图素材')
  const imageKey = normalizeSourceLabel(material.id, material.url)

  return {
    detailKey: normalizeSourceLabel(material.detailKey, buildWorkflowDetailKey(sourceKey, imageKey)),
    id: imageKey,
    url: String(material.url),
    ossPath: material.ossPath ? String(material.ossPath) : null,
    mimeType: material.mimeType ? String(material.mimeType) : null,
    description: normalizeSourceLabel(material.description),
    variantIndex: normalizeVariantIndex(material.variantIndex),
    sourceKey,
    sourceTitle,
  }
}

export function convertAutomationResultsToConfirmationMaterials(module, images) {
  const sourceKey = `workflow-automation:${module.id}`
  const sourceTitle = module.title || '自动化结果'

  return (Array.isArray(images) ? images : []).reduce((acc, image, index) => {
    const material = buildWorkflowConfirmationMaterial(image, {
      sourceKey,
      sourceTitle,
      variantIndex: image.variantIndex ?? index + 1,
    })

    if (material) {
      acc.push(material)
    }

    return acc
  }, [])
}
