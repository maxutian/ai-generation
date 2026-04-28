const FIELD_MENTION_ID_PREFIX = 'field:'
const WORKFLOW_TOKEN_PATTERN = /\{\{\s*(binding|field)\.([a-zA-Z0-9_:-]+)\s*\}\}/g

export function createBindingToken(bindingKey) {
  return `{{binding.${bindingKey}}}`
}

export function createFieldToken(fieldBindKey) {
  return `{{field.${fieldBindKey}}}`
}

export function createFieldMentionId(fieldBindKey) {
  return `${FIELD_MENTION_ID_PREFIX}${fieldBindKey}`
}

export function buildMentionItemsFromBindings(bindings = [], modules = [], options = {}) {
  const moduleMap = new Map(modules.map(module => [module.id, module]))
  const expandIndexedImages = Boolean(options.expandIndexedImages)

  return bindings.flatMap(binding => {
    const sourceModule = moduleMap.get(binding.sourceModuleId)
    const label = sourceModule?.title || binding.label || binding.key

    const baseItem = {
      id: binding.key,
      label,
      token: createBindingToken(binding.key),
      type: 'binding',
      description: binding.description || `引用${label}的${resolveBindingOutputLabel(binding.sourceOutputKey)}`,
      sourceModuleId: binding.sourceModuleId,
      sourceOutputKey: binding.sourceOutputKey,
      missing: !sourceModule && Boolean(binding.sourceModuleId),
    }

    if (!expandIndexedImages) {
      return [baseItem]
    }

    const indexedImageCount = resolveBindingMentionImageCount(binding, sourceModule)
    if (indexedImageCount <= 1) {
      return [baseItem]
    }

    const indexedItems = Array.from({ length: indexedImageCount }, (_, index) => ({
      ...baseItem,
      id: `${binding.key}:${index + 1}`,
      label: `${label}${index + 1}`,
      token: createBindingToken(`${binding.key}:${index + 1}`),
      description: `引用${label}的第 ${index + 1} 张图片`,
    }))

    return [baseItem, ...indexedItems]
  })
}

export function buildMentionItemsFromFormFields(fields = []) {
  return fields
    .filter(field => field.bindKey && field.bindKey !== 'output_text')
    .flatMap(field => {
      const label = String(field.label || field.bindKey).trim()
      const baseItem = {
        id: createFieldMentionId(field.bindKey),
        label,
        token: createFieldToken(field.bindKey),
        type: 'field',
        description: field.description || `引用${resolveFormFieldTypeLabel(field.type)}「${label}」的用户输入`,
        fieldBindKey: field.bindKey,
        fieldType: field.type,
        valueType: field.valueType,
      }

      const indexedFieldCount = resolveFieldMentionImageCount(field)
      if (indexedFieldCount <= 1) {
        return [baseItem]
      }

      const indexedItems = Array.from({ length: indexedFieldCount }, (_, index) => ({
        ...baseItem,
        id: createFieldMentionId(`${field.bindKey}:${index + 1}`),
        label: `${label}${index + 1}`,
        token: createFieldToken(`${field.bindKey}:${index + 1}`),
        description: `引用图片字段「${label}」的第 ${index + 1} 张图片`,
      }))

      return [baseItem, ...indexedItems]
    })
}

export function renderBindingTemplateAsPlainText(template, mentionItems = []) {
  const itemMap = new Map(mentionItems.map(item => [item.id, item]))

  return replaceWorkflowTemplateTokens(template, ({ type, key }) => {
    const mentionId = createMentionIdFromToken(type, key)
    const matchedItem = itemMap.get(mentionId)
    return `@${matchedItem?.label || `${key}（已删除）`}`
  })
}

export function replaceWorkflowTemplateTokens(template, resolver) {
  return normalizeWorkflowTemplateLineBreaks(template).replace(
    new RegExp(WORKFLOW_TOKEN_PATTERN),
    (token, type, key) => resolver({ type, key, token }) ?? token,
  )
}

export function buildRichTextDocumentFromTemplate(template, mentionItems = []) {
  const itemMap = new Map(mentionItems.map(item => [item.id, item]))
  const normalized = normalizeWorkflowTemplateLineBreaks(template)
  const lines = normalized.split('\n')

  return {
    type: 'doc',
    content: (lines.length ? lines : ['']).map(line => buildParagraphNode(line, itemMap)),
  }
}

export function serializeRichTextDocumentToTemplate(content) {
  const topLevelNodes = Array.isArray(content?.content) ? content.content : []

  if (!topLevelNodes.length) {
    return ''
  }

  return topLevelNodes
    .map(node => serializeNodeToTemplate(node))
    .join('\n')
}

function buildParagraphNode(line, itemMap) {
  const content = []
  let cursor = 0

  for (const match of line.matchAll(new RegExp(WORKFLOW_TOKEN_PATTERN))) {
    const offset = match.index ?? 0
    const rawToken = match[0]
    const tokenType = match[1]
    const tokenKey = match[2]

    if (offset > cursor) {
      content.push({
        type: 'text',
        text: line.slice(cursor, offset),
      })
    }

    const mentionId = createMentionIdFromToken(tokenType, tokenKey)
    const mentionItem = itemMap.get(mentionId) || buildMissingMentionItem(mentionId, tokenType)

    content.push({
      type: 'mention',
      attrs: {
        id: mentionItem.id,
        label: mentionItem.label,
        mentionSuggestionChar: '@',
      },
    })

    cursor = offset + rawToken.length
  }

  if (cursor < line.length) {
    content.push({
      type: 'text',
      text: line.slice(cursor),
    })
  }

  return content.length
    ? {
        type: 'paragraph',
        content,
      }
    : {
        type: 'paragraph',
      }
}

function serializeNodeToTemplate(node) {
  if (node.type === 'paragraph') {
    return serializeInlineNodes(node.content || [])
  }

  if (node.type === 'text') {
    return node.text || ''
  }

  if (node.type === 'hardBreak') {
    return ''
  }

  if (Array.isArray(node.content)) {
    return serializeInlineNodes(node.content)
  }

  return ''
}

function serializeInlineNodes(nodes) {
  return nodes
    .map(node => {
      if (node.type === 'text') {
        return node.text || ''
      }

      if (node.type === 'mention') {
        const mentionId = String(node.attrs?.id || '').trim()
        return serializeMentionIdToTemplate(mentionId)
      }

      if (node.type === 'hardBreak') {
        return '\n'
      }

      if (Array.isArray(node.content)) {
        return serializeInlineNodes(node.content)
      }

      return ''
    })
    .join('')
}

function buildMissingMentionItem(mentionId, type) {
  const tokenKey = getTokenKeyFromMentionId(mentionId)

  return {
    id: mentionId,
    label: `${tokenKey}（已删除）`,
    token: type === 'field' ? createFieldToken(tokenKey) : createBindingToken(tokenKey),
    type,
    missing: true,
  }
}

function createMentionIdFromToken(type, key) {
  return type === 'field' ? createFieldMentionId(key) : key
}

function getTokenKeyFromMentionId(mentionId) {
  return mentionId.startsWith(FIELD_MENTION_ID_PREFIX)
    ? mentionId.slice(FIELD_MENTION_ID_PREFIX.length)
    : mentionId
}

function serializeMentionIdToTemplate(mentionId) {
  if (!mentionId) return ''

  if (mentionId.startsWith(FIELD_MENTION_ID_PREFIX)) {
    return createFieldToken(getTokenKeyFromMentionId(mentionId))
  }

  return createBindingToken(mentionId)
}

function resolveBindingOutputLabel(sourceOutputKey) {
  if (sourceOutputKey === 'text') return '文字输出'
  if (sourceOutputKey === 'selected') return '已选结果'
  if (sourceOutputKey === 'selected_list') return '已选结果集'
  return '全部结果'
}

function resolveFormFieldTypeLabel(type) {
  if (type === 'image_upload' || type === 'image_list_upload') return '图片字段'
  if (type === 'textarea') return '长文本字段'
  if (type === 'number_input') return '数字字段'
  if (type === 'switch') return '开关字段'
  if (type === 'select') return '单选字段'
  if (type === 'multi_select') return '多选字段'
  return '文本字段'
}

function resolveFieldMentionImageCount(field = {}) {
  const isImageListField = field.valueType === 'image_list'
    || field.type === 'image_list_upload'
    || Number(field.maxItems) > 1

  if (!isImageListField) return 1
  return Math.max(1, Number(field.maxItems) || 1)
}

function resolveBindingMentionImageCount(binding = {}, sourceModule = null) {
  if (!sourceModule || binding.valueType === 'text' || sourceModule.output?.valueType === 'text') {
    return 1
  }

  if (binding.sourceOutputKey === 'selected') {
    return 1
  }

  if (binding.sourceOutputKey === 'selected_list') {
    return resolveModuleSelectableImageCount(sourceModule)
  }

  return resolveModuleOutputImageCount(sourceModule)
}

function resolveModuleSelectableImageCount(module = {}) {
  const configuredCount = Number(module.output?.selectableCount)

  if (Number.isFinite(configuredCount) && configuredCount >= 1) {
    return Math.max(1, configuredCount)
  }

  if (module.output?.selectionMode === 'single') {
    return 1
  }

  return resolveModuleOutputImageCount(module)
}

function resolveModuleOutputImageCount(module = {}) {
  const configuredCount = Number(module.generate?.count)

  if (!Number.isFinite(configuredCount) || configuredCount < 1) {
    return 1
  }

  return Math.max(1, configuredCount)
}

export function normalizeWorkflowTemplateLineBreaks(value) {
  return String(value || '').replace(/\r\n?/g, '\n')
}
