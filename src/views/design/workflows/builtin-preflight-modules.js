export const TILE_SPLIT_BUILTIN_TEMPLATE_KEY = 'tile-split'
export const TILE_SPLIT_MODULE_TYPE_VALUE = TILE_SPLIT_BUILTIN_TEMPLATE_KEY
export const TILE_SPLIT_PROMPT_INDEX_TOKEN = '{{index}}'
export const TILE_SPLIT_PROMPT_STRATEGY = 'index-loop'
export const TILE_SPLIT_UNDERSTAND_PRESET_ID = 9
export const TILE_SPLIT_TILE_FIELD_KEY = 'tile_image'
export const TILE_SPLIT_REFERENCE_FIELD_KEY = 'reference_image'
export const QUICK_SKU_BUILTIN_TEMPLATE_KEY = 'quick-sku'
export const QUICK_SKU_MODULE_TYPE_VALUE = QUICK_SKU_BUILTIN_TEMPLATE_KEY
export const BUILTIN_PREFLIGHT_SELECTABLE_COUNT_DEFAULT = 99
export const QUICK_SKU_PROMPT_DEFAULT_COLORS_TOKEN = '{{defaultColors}}'
export const QUICK_SKU_PROMPT_COLORS_TOKEN = '{{colors}}'
export const QUICK_SKU_PROMPT_STRATEGY = 'sku-combination'
export const QUICK_SKU_UNDERSTAND_PRESET_ID = 9
export const QUICK_SKU_TILE_FIELD_KEY = 'tile_image'

export const TILE_SPLIT_PROMPT_TEMPLATE = [
  `任务：从平铺图(第一张参考图)中按从左到右的顺序选取第 ${TILE_SPLIT_PROMPT_INDEX_TOKEN} 个颜色、图案或 logo，并替换到单个参考图(第二张参考图)上。`,
  '要求：',
  '1. 只替换颜色、图案或 logo，其它保持完全一致。',
  '2. 必须保留单个参考图中的主体结构、角度、造型、材质、纹理、光影、背景和构图。',
  '3. 平铺图只用于提取目标颜色、图案或 logo，不用于改变单个参考图的结构和视觉表现。',
  '4. 输出为单个主体的 1:1 正方形产品图，统一为浅灰色明亮背景，附带摄影棚光影质感。',
].join('\n')

export const TILE_SPLIT_DRAFT_FIELDS = [
  {
    key: TILE_SPLIT_TILE_FIELD_KEY,
    label: '平铺图',
    description: '上传包含多个颜色、图案或 logo 的平铺图',
  },
  {
    key: TILE_SPLIT_REFERENCE_FIELD_KEY,
    label: '单个参考图',
    description: '上传需要套用颜色、图案或 logo 的单个参考图',
  },
]

export const QUICK_SKU_PROMPT_TEMPLATE = `平铺图按照从左到右从上到下的顺序，颜色依次为${QUICK_SKU_PROMPT_DEFAULT_COLORS_TOKEN},现在根据新的颜色组合: ${QUICK_SKU_PROMPT_COLORS_TOKEN}生成对应数量商品平铺图，要求保持原商品的所有细节，只按照相应颜色重新生成`

export const QUICK_SKU_DRAFT_FIELDS = [
  {
    key: QUICK_SKU_TILE_FIELD_KEY,
    label: '平铺图',
    description: '上传包含多个商品的平铺图',
  },
]

export const BUILTIN_PREFLIGHT_MODULE_TYPE_OPTIONS = [
  { label: '平铺图拆分', value: TILE_SPLIT_MODULE_TYPE_VALUE },
  { label: '快速SKU图', value: QUICK_SKU_MODULE_TYPE_VALUE },
]

const BUILTIN_PREFLIGHT_MODULE_TYPE_VALUES = new Set(
  BUILTIN_PREFLIGHT_MODULE_TYPE_OPTIONS.map(option => option.value),
)

export function isTileSplitBuiltinModule(module) {
  return module?.ui?.builtinTemplateKey === TILE_SPLIT_BUILTIN_TEMPLATE_KEY
}

export function isQuickSkuBuiltinModule(module) {
  return module?.ui?.builtinTemplateKey === QUICK_SKU_BUILTIN_TEMPLATE_KEY
}

export function isBuiltinPreflightModuleType(value) {
  return BUILTIN_PREFLIGHT_MODULE_TYPE_VALUES.has(value)
}

export function getBuiltinPreflightModuleTypeFromModule(module) {
  if (isTileSplitBuiltinModule(module)) return TILE_SPLIT_MODULE_TYPE_VALUE
  if (isQuickSkuBuiltinModule(module)) return QUICK_SKU_MODULE_TYPE_VALUE
  return ''
}

export function getBuiltinPreflightTemplateKey(value) {
  if (value === TILE_SPLIT_MODULE_TYPE_VALUE) return TILE_SPLIT_BUILTIN_TEMPLATE_KEY
  if (value === QUICK_SKU_MODULE_TYPE_VALUE) return QUICK_SKU_BUILTIN_TEMPLATE_KEY
  return ''
}

export function getBuiltinPreflightPromptTemplate(value) {
  if (value === TILE_SPLIT_MODULE_TYPE_VALUE) return TILE_SPLIT_PROMPT_TEMPLATE
  if (value === QUICK_SKU_MODULE_TYPE_VALUE) return QUICK_SKU_PROMPT_TEMPLATE
  return ''
}

export function getBuiltinPreflightPromptStrategy(value) {
  if (value === TILE_SPLIT_MODULE_TYPE_VALUE) return TILE_SPLIT_PROMPT_STRATEGY
  if (value === QUICK_SKU_MODULE_TYPE_VALUE) return QUICK_SKU_PROMPT_STRATEGY
  return ''
}

export function createBuiltinPreflightDraftFields(value) {
  if (value === TILE_SPLIT_MODULE_TYPE_VALUE) return createTileSplitDraftFields()
  if (value === QUICK_SKU_MODULE_TYPE_VALUE) return createQuickSkuDraftFields()
  return []
}

export function createBuiltinPreflightFormDefinitions(value, createId) {
  if (value === TILE_SPLIT_MODULE_TYPE_VALUE) return createTileSplitFormDefinitions(createId)
  if (value === QUICK_SKU_MODULE_TYPE_VALUE) return createQuickSkuFormDefinitions(createId)
  return []
}

export function createTileSplitDraftFields() {
  return TILE_SPLIT_DRAFT_FIELDS.map(field => ({
    clientId: field.key,
    type: 'image',
    key: field.key,
    label: field.label,
    maxItems: 1,
    description: field.description,
    builtin: true,
  }))
}

export function createQuickSkuDraftFields() {
  return QUICK_SKU_DRAFT_FIELDS.map(field => ({
    clientId: field.key,
    type: 'image',
    key: field.key,
    label: field.label,
    maxItems: 1,
    description: field.description,
    builtin: true,
  }))
}

export function createTileSplitFormDefinitions(createId) {
  return TILE_SPLIT_DRAFT_FIELDS.map(field => ({
    id: typeof createId === 'function' ? createId() : field.key,
    type: 'image_upload',
    label: field.label,
    bindKey: field.key,
    valueType: 'image',
    required: true,
    placeholder: `请上传${field.label}`,
    maxItems: 1,
    description: field.description,
  }))
}

export function createQuickSkuFormDefinitions(createId) {
  return QUICK_SKU_DRAFT_FIELDS.map(field => ({
    id: typeof createId === 'function' ? createId() : field.key,
    type: 'image_upload',
    label: field.label,
    bindKey: field.key,
    valueType: 'image',
    required: true,
    placeholder: `请上传${field.label}`,
    maxItems: 1,
    description: field.description,
  }))
}

export function buildTileSplitPrompt(index, promptAppend = '') {
  const normalizedIndex = Math.max(1, Number(index) || 1)
  const appendText = String(promptAppend || '').trim()
  const basePrompt = TILE_SPLIT_PROMPT_TEMPLATE
    .split(TILE_SPLIT_PROMPT_INDEX_TOKEN)
    .join(String(normalizedIndex))

  return appendText
    ? `${basePrompt}\n追加要求：\n${appendText}`
    : basePrompt
}

export function buildQuickSkuPrompt(items = [], defaultColors = []) {
  const normalizedItems = items
    .map(item => ({
      index: Math.max(1, Number(item?.index) || 1),
      color: String(item?.color || '').trim(),
    }))
    .filter(item => item.color)
    .sort((left, right) => left.index - right.index)
  const defaultColorsText = defaultColors
    .map(color => String(color || '').trim())
    .filter(Boolean)
    .join('、') || '未识别'

  const colorsText = normalizedItems.length
    ? normalizedItems.map(item => `第${item.index}个商品为${item.color}`).join('、')
    : '保持默认颜色组合'

  return QUICK_SKU_PROMPT_TEMPLATE
    .split(QUICK_SKU_PROMPT_DEFAULT_COLORS_TOKEN)
    .join(defaultColorsText)
    .split(QUICK_SKU_PROMPT_COLORS_TOKEN)
    .join(colorsText)
}

export function normalizeTileSplitUnderstandText(result) {
  if (typeof result === 'string') {
    return result.trim()
  }

  if (!result || typeof result !== 'object') {
    return ''
  }

  if (typeof result.prompt === 'string' && result.prompt.trim()) {
    return result.prompt.trim()
  }

  if (typeof result.description === 'string' && result.description.trim()) {
    return result.description.trim()
  }

  if (Array.isArray(result.tags) && result.tags.length) {
    return result.tags
      .map(tag => String(tag || '').trim())
      .filter(Boolean)
      .join(',')
  }

  return ''
}

export function parseBuiltinColorList(value) {
  return String(value || '')
    .split(/[,&，、\n\r]+/)
    .map(item => item.trim())
    .filter(Boolean)
}

export function parseTileSplitItemCount(value) {
  return parseBuiltinColorList(value).length
}

export function parseQuickSkuColors(value) {
  return parseBuiltinColorList(value)
}
