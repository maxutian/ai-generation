import { uploadRefImageToOss } from '@/api/imageStudio'

import {
  normalizeWorkflowTemplateLineBreaks,
  replaceWorkflowTemplateTokens,
} from './components/workflow-rich-text-utils'
import type {
  AutomationModuleDefinition,
  BindingDefinition,
  ModuleFormDefinition,
  PreflightModuleRuntimeSummary,
  WorkflowConfirmationMaterial,
  WorkflowImageAsset,
  WorkflowImageAssetSource,
  WorkflowModuleDefinition,
  WorkflowPreflightRuntimeState,
  WorkflowPromptImageReference,
  WorkflowPromptRenderResult,
  WorkflowResolvedBindingValue,
} from './types/workflow'

type WorkflowPromptFieldValues = Record<string, unknown>

interface RenderWorkflowPromptOptions {
  template: string
  bindings?: BindingDefinition[]
  modules?: WorkflowModuleDefinition[]
  preflightRuntimeState?: WorkflowPreflightRuntimeState
  fields?: ModuleFormDefinition[]
  fieldValues?: WorkflowPromptFieldValues
}

interface BuildWorkflowConfirmationMaterialOptions {
  sourceKey?: string
  sourceTitle?: string
  detailKey?: string
  variantIndex?: number | null
}

function buildRuntimeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function resolveImageSourceType(asset: Partial<WorkflowImageAsset>) {
  if (asset.sourceType === 'local-file' || asset.sourceType === 'oss' || asset.sourceType === 'demo') {
    return asset.sourceType
  }

  if (asset.file instanceof File || String(asset.url || '').startsWith('blob:')) {
    return 'local-file' satisfies WorkflowImageAssetSource
  }

  if (asset.ossPath) {
    return 'oss' satisfies WorkflowImageAssetSource
  }

  if (String(asset.url || '').startsWith('data:image/svg+xml')) {
    return 'demo' satisfies WorkflowImageAssetSource
  }

  return 'oss' satisfies WorkflowImageAssetSource
}

function resolveImageMimeType(asset: Partial<WorkflowImageAsset>, sourceType: WorkflowImageAssetSource) {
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

function normalizeVariantIndex(value: unknown) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : null
}

function normalizeSourceLabel(value: unknown, fallback = '') {
  const normalized = String(value || '').trim()
  return normalized || fallback
}

function getRuntimeSummary(
  runtimeState: WorkflowPreflightRuntimeState = {},
  moduleId: string,
): PreflightModuleRuntimeSummary | null {
  return runtimeState[moduleId] || null
}

function buildPromptImageReferenceLabel(
  index: number,
  label: string,
  prefix: '参考图' | '输入图' = '参考图',
) {
  const normalizedLabel = normalizeSourceLabel(label, '未命名模块')
  return `${prefix}${index}（${normalizedLabel}）`
}

function stringifyPromptFieldValue(value: unknown) {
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

export function isWorkflowImageAsset(value: unknown): value is WorkflowImageAsset {
  return Boolean(
    value
    && typeof value === 'object'
    && 'id' in value
    && 'url' in value
    && 'sourceType' in value,
  )
}

export function normalizeWorkflowImageAsset(asset: Partial<WorkflowImageAsset> | null | undefined) {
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
  } satisfies WorkflowImageAsset
}

export function normalizeWorkflowImageAssetList(list: unknown): WorkflowImageAsset[] {
  if (!Array.isArray(list)) return []

  return list.reduce<WorkflowImageAsset[]>((acc, item) => {
    const normalized = isWorkflowImageAsset(item)
      ? normalizeWorkflowImageAsset(item)
      : normalizeWorkflowImageAsset(item as Partial<WorkflowImageAsset>)

    if (normalized?.url) {
      acc.push(normalized)
    }

    return acc
  }, [])
}

export function isWorkflowReferenceableImageAsset(asset: WorkflowImageAsset | null | undefined) {
  return Boolean(asset && asset.sourceType !== 'demo')
}

export function filterWorkflowReferenceableImageAssets(assets: WorkflowImageAsset[] = []) {
  return normalizeWorkflowImageAssetList(assets).filter(isWorkflowReferenceableImageAsset)
}

export function createLocalWorkflowImageAsset(file: File, asset: Partial<WorkflowImageAsset> = {}) {
  return normalizeWorkflowImageAsset({
    ...asset,
    id: asset.id || buildRuntimeId('workflow-local'),
    url: asset.url || URL.createObjectURL(file),
    name: asset.name || file.name || 'image',
    file,
    mimeType: asset.mimeType || file.type || null,
    sourceType: 'local-file',
    isObjectUrl: asset.isObjectUrl ?? true,
  }) as WorkflowImageAsset
}

export function createOssWorkflowImageAsset(asset: Partial<WorkflowImageAsset>) {
  return normalizeWorkflowImageAsset({
    ...asset,
    sourceType: 'oss',
    isObjectUrl: false,
  }) as WorkflowImageAsset | null
}

export function createDemoWorkflowImageAsset(asset: Partial<WorkflowImageAsset>) {
  return normalizeWorkflowImageAsset({
    ...asset,
    id: asset.id || buildRuntimeId('workflow-demo'),
    sourceType: 'demo',
    isObjectUrl: false,
  }) as WorkflowImageAsset | null
}

export async function ensureWorkflowImageAssetOnOss(asset: WorkflowImageAsset) {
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
  }) as WorkflowImageAsset
}

export async function ensureWorkflowImageAssetsOnOss(assets: WorkflowImageAsset[] = []) {
  const normalizedAssets = filterWorkflowReferenceableImageAssets(assets)
  const resolvedAssets = await Promise.all(
    normalizedAssets.map(asset => ensureWorkflowImageAssetOnOss(asset)),
  )

  return {
    assets: resolvedAssets,
    ossPaths: resolvedAssets
      .map(asset => asset.ossPath)
      .filter((ossPath): ossPath is string => Boolean(ossPath)),
  }
}

export function resolveBindingRuntimeValue(
  binding: BindingDefinition,
  runtimeState: WorkflowPreflightRuntimeState = {},
  modules: WorkflowModuleDefinition[] = [],
): WorkflowResolvedBindingValue {
  const sourceModule = modules.find(module => module.id === binding.sourceModuleId)
  const sourceModuleTitle = sourceModule?.title || `${binding.label || binding.key}（已删除）`
  const runtimeSummary = getRuntimeSummary(runtimeState, binding.sourceModuleId)

  let textValue = ''
  let rawImageAssets: WorkflowImageAsset[] = []
  let imageAssets: WorkflowImageAsset[] = []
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

export function resolveBindingRuntimeValues(
  bindings: BindingDefinition[] = [],
  runtimeState: WorkflowPreflightRuntimeState = {},
  modules: WorkflowModuleDefinition[] = [],
) {
  return bindings.map(binding => resolveBindingRuntimeValue(binding, runtimeState, modules))
}

export function getResolvedBindingValueCount(bindingValue: WorkflowResolvedBindingValue) {
  return Number(bindingValue?.count || 0)
}

export function isResolvedBindingReady(bindingValue: WorkflowResolvedBindingValue) {
  return getResolvedBindingValueCount(bindingValue) > 0
}

export function renderWorkflowPromptTemplate({
  template,
  bindings = [],
  modules = [],
  preflightRuntimeState = {},
  fields = [],
  fieldValues = {},
}: RenderWorkflowPromptOptions): WorkflowPromptRenderResult {
  const bindingMap = new Map(bindings.map(binding => [binding.key, binding]))
  const fieldMap = new Map(fields.map(field => [field.bindKey, field]))
  const imageReferences: WorkflowPromptImageReference[] = []
  const missingTokens: string[] = []
  let imageReferenceIndex = 0

  const prompt = replaceWorkflowTemplateTokens(
    normalizeWorkflowTemplateLineBreaks(template),
    token => {
      if (token.type === 'binding') {
        const binding = bindingMap.get(token.key)
        if (!binding) {
          missingTokens.push(token.token)
          return ''
        }

        const resolved = resolveBindingRuntimeValue(binding, preflightRuntimeState, modules)

        if (resolved.valueType === 'text') {
          if (!resolved.textValue) {
            missingTokens.push(token.token)
          }
          return resolved.textValue
        }

        if (!resolved.imageAssets.length) {
          missingTokens.push(token.token)
          return ''
        }

        imageReferenceIndex += 1
        const label = buildPromptImageReferenceLabel(imageReferenceIndex, resolved.sourceModuleTitle, '参考图')
        imageReferences.push({
          source: 'binding',
          key: token.key,
          label,
          valueType: resolved.valueType,
          assets: resolved.imageAssets,
          sourceModuleId: resolved.sourceModuleId,
          sourceModuleTitle: resolved.sourceModuleTitle,
        })
        return label
      }

      const field = fieldMap.get(token.key)
      const rawFieldValue = fieldValues[token.key]
      const imageAssets = normalizeWorkflowImageAssetList(rawFieldValue)

      if (imageAssets.length) {
        imageReferenceIndex += 1
        const label = buildPromptImageReferenceLabel(
          imageReferenceIndex,
          field?.label || token.key,
          '输入图',
        )
        imageReferences.push({
          source: 'field',
          key: token.key,
          label,
          valueType: imageAssets.length > 1 ? 'image_list' : 'image',
          assets: imageAssets,
        })
        return label
      }

      const textValue = stringifyPromptFieldValue(rawFieldValue)
      if (!textValue) {
        missingTokens.push(token.token)
      }
      return textValue
    },
  )

  return {
    prompt: prompt.trim(),
    imageReferences,
    missingTokens: Array.from(new Set(missingTokens)),
  }
}

export function buildWorkflowDetailKey(sourceKey: string, imageKey: string) {
  const normalizedSourceKey = normalizeSourceLabel(sourceKey, 'workflow-material')
  const normalizedImageKey = normalizeSourceLabel(imageKey)

  if (!normalizedImageKey) return ''
  return `${normalizedSourceKey}:${normalizedImageKey}`
}

export function buildWorkflowConfirmationMaterial(
  image: Partial<WorkflowImageAsset> | WorkflowImageAsset | null | undefined,
  options: BuildWorkflowConfirmationMaterialOptions = {},
) {
  const normalizedImage = normalizeWorkflowImageAsset(image as Partial<WorkflowImageAsset>)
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
  } satisfies WorkflowConfirmationMaterial
}

export function normalizeWorkflowConfirmationMaterial(
  material: Partial<WorkflowConfirmationMaterial> | null | undefined,
) {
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
  } satisfies WorkflowConfirmationMaterial
}

export function convertAutomationResultsToConfirmationMaterials(
  module: Pick<AutomationModuleDefinition, 'id' | 'title'>,
  images: Array<Partial<WorkflowImageAsset> | WorkflowImageAsset>,
) {
  const sourceKey = `workflow-automation:${module.id}`
  const sourceTitle = module.title || '自动化结果'

  return images.reduce<WorkflowConfirmationMaterial[]>((acc, image, index) => {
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
