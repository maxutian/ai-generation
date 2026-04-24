import type { JSONContent } from '@tiptap/core'

import type {
  BindingDefinition,
  BindingOutputKey,
  ModuleFormDefinition,
  ModuleFormType,
  ModuleFormValueType,
  WorkflowModuleDefinition,
} from '../types/workflow'

export type WorkflowTemplateTokenType = 'binding' | 'field'

export interface WorkflowTemplateToken {
  type: WorkflowTemplateTokenType
  key: string
  token: string
}

export interface WorkflowMentionItem {
  id: string
  label: string
  token: string
  type?: WorkflowTemplateTokenType
  description?: string
  sourceModuleId?: string
  sourceOutputKey?: BindingOutputKey
  fieldBindKey?: string
  fieldType?: ModuleFormType
  valueType?: ModuleFormValueType
  missing?: boolean
}

export type WorkflowMentionFormField = Pick<
  ModuleFormDefinition,
  'bindKey' | 'label' | 'type' | 'valueType' | 'description'
>

const FIELD_MENTION_ID_PREFIX = 'field:'
const WORKFLOW_TOKEN_PATTERN = /\{\{\s*(binding|field)\.([a-zA-Z0-9_:-]+)\s*\}\}/g

export function createBindingToken(bindingKey: string) {
  return `{{binding.${bindingKey}}}`
}

export function createFieldToken(fieldBindKey: string) {
  return `{{field.${fieldBindKey}}}`
}

export function createFieldMentionId(fieldBindKey: string) {
  return `${FIELD_MENTION_ID_PREFIX}${fieldBindKey}`
}

export function buildMentionItemsFromBindings(
  bindings: BindingDefinition[],
  modules: WorkflowModuleDefinition[] = [],
) {
  const moduleMap = new Map(modules.map(module => [module.id, module]))

  return bindings.map(binding => {
    const sourceModule = moduleMap.get(binding.sourceModuleId)
    const label = sourceModule?.title || binding.label || binding.key

    return {
      id: binding.key,
      label,
      token: createBindingToken(binding.key),
      type: 'binding',
      description: binding.description || `引用${label}的${resolveBindingOutputLabel(binding.sourceOutputKey)}`,
      sourceModuleId: binding.sourceModuleId,
      sourceOutputKey: binding.sourceOutputKey,
      missing: !sourceModule && Boolean(binding.sourceModuleId),
    } satisfies WorkflowMentionItem
  })
}

export function buildMentionItemsFromFormFields(fields: WorkflowMentionFormField[] = []) {
  return fields
    .filter(field => field.bindKey && field.bindKey !== 'output_text')
    .map(field => {
      const label = String(field.label || field.bindKey).trim()

      return {
        id: createFieldMentionId(field.bindKey),
        label,
        token: createFieldToken(field.bindKey),
        type: 'field',
        description: field.description || `引用${resolveFormFieldTypeLabel(field.type)}「${label}」的用户输入`,
        fieldBindKey: field.bindKey,
        fieldType: field.type,
        valueType: field.valueType,
      } satisfies WorkflowMentionItem
    })
}

export function renderBindingTemplateAsPlainText(
  template: string,
  mentionItems: WorkflowMentionItem[] = [],
) {
  const itemMap = new Map(mentionItems.map(item => [item.id, item]))

  return replaceWorkflowTemplateTokens(template, ({ type, key }) => {
    const mentionId = createMentionIdFromToken(type, key)
    const matchedItem = itemMap.get(mentionId)
    return `@${matchedItem?.label || `${key}（已删除）`}`
  })
}

export function replaceWorkflowTemplateTokens(
  template: string,
  resolver: (token: WorkflowTemplateToken) => string | null | undefined,
) {
  return normalizeWorkflowTemplateLineBreaks(template).replace(
    new RegExp(WORKFLOW_TOKEN_PATTERN),
    (token: string, type: WorkflowTemplateTokenType, key: string) =>
      resolver({ type, key, token }) ?? token,
  )
}

export function buildRichTextDocumentFromTemplate(
  template: string,
  mentionItems: WorkflowMentionItem[] = [],
): JSONContent {
  const itemMap = new Map(mentionItems.map(item => [item.id, item]))
  const normalized = normalizeWorkflowTemplateLineBreaks(template)
  const lines = normalized.split('\n')

  return {
    type: 'doc',
    content: (lines.length ? lines : ['']).map(line => buildParagraphNode(line, itemMap)),
  }
}

export function serializeRichTextDocumentToTemplate(content: JSONContent | null | undefined) {
  const topLevelNodes = Array.isArray(content?.content) ? content.content : []

  if (!topLevelNodes.length) {
    return ''
  }

  return topLevelNodes
    .map(node => serializeNodeToTemplate(node))
    .join('\n')
}

function buildParagraphNode(line: string, itemMap: Map<string, WorkflowMentionItem>): JSONContent {
  const content: JSONContent[] = []
  let cursor = 0

  for (const match of line.matchAll(new RegExp(WORKFLOW_TOKEN_PATTERN))) {
    const offset = match.index ?? 0
    const rawToken = match[0]
    const tokenType = match[1] as WorkflowTemplateTokenType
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

function serializeNodeToTemplate(node: JSONContent): string {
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

function serializeInlineNodes(nodes: JSONContent[]) {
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

function buildMissingMentionItem(mentionId: string, type: WorkflowTemplateTokenType): WorkflowMentionItem {
  const tokenKey = getTokenKeyFromMentionId(mentionId)

  return {
    id: mentionId,
    label: `${tokenKey}（已删除）`,
    token: type === 'field' ? createFieldToken(tokenKey) : createBindingToken(tokenKey),
    type,
    missing: true,
  }
}

function createMentionIdFromToken(type: WorkflowTemplateTokenType, key: string) {
  return type === 'field' ? createFieldMentionId(key) : key
}

function getTokenKeyFromMentionId(mentionId: string) {
  return mentionId.startsWith(FIELD_MENTION_ID_PREFIX)
    ? mentionId.slice(FIELD_MENTION_ID_PREFIX.length)
    : mentionId
}

function serializeMentionIdToTemplate(mentionId: string) {
  if (!mentionId) return ''

  if (mentionId.startsWith(FIELD_MENTION_ID_PREFIX)) {
    return createFieldToken(getTokenKeyFromMentionId(mentionId))
  }

  return createBindingToken(mentionId)
}

function resolveBindingOutputLabel(sourceOutputKey: BindingOutputKey) {
  if (sourceOutputKey === 'text') return '文字输出'
  if (sourceOutputKey === 'selected') return '已选结果'
  if (sourceOutputKey === 'selected_list') return '已选结果集'
  return '全部结果'
}

function resolveFormFieldTypeLabel(type: ModuleFormType) {
  if (type === 'image_upload' || type === 'image_list_upload') return '图片字段'
  if (type === 'textarea') return '长文本字段'
  if (type === 'number_input') return '数字字段'
  if (type === 'switch') return '开关字段'
  if (type === 'select') return '单选字段'
  if (type === 'multi_select') return '多选字段'
  return '文本字段'
}

export function normalizeWorkflowTemplateLineBreaks(value: string) {
  return String(value || '').replace(/\r\n?/g, '\n')
}
