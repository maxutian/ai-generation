import type { JSONContent } from '@tiptap/core'

import type {
  BindingDefinition,
  BindingOutputKey,
  WorkflowModuleDefinition,
} from '../types/workflow'

export interface WorkflowMentionItem {
  id: string
  label: string
  token: string
  description?: string
  sourceModuleId?: string
  sourceOutputKey?: BindingOutputKey
  missing?: boolean
}

const BINDING_TOKEN_PATTERN = /\{\{\s*binding\.([a-zA-Z0-9_:-]+)\s*\}\}/g

export function createBindingToken(bindingKey: string) {
  return `{{binding.${bindingKey}}}`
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
      description: binding.description || `引用${label}的${resolveBindingOutputLabel(binding.sourceOutputKey)}`,
      sourceModuleId: binding.sourceModuleId,
      sourceOutputKey: binding.sourceOutputKey,
      missing: !sourceModule && Boolean(binding.sourceModuleId),
    } satisfies WorkflowMentionItem
  })
}

export function renderBindingTemplateAsPlainText(
  template: string,
  mentionItems: WorkflowMentionItem[] = [],
) {
  const itemMap = new Map(mentionItems.map(item => [item.id, item]))

  return normalizeLineBreaks(template).replace(BINDING_TOKEN_PATTERN, (_token, bindingKey: string) => {
    const matchedItem = itemMap.get(bindingKey)
    return `@${matchedItem?.label || `${bindingKey}（已删除）`}`
  })
}

export function buildRichTextDocumentFromTemplate(
  template: string,
  mentionItems: WorkflowMentionItem[] = [],
): JSONContent {
  const itemMap = new Map(mentionItems.map(item => [item.id, item]))
  const normalized = normalizeLineBreaks(template)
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

  for (const match of line.matchAll(new RegExp(BINDING_TOKEN_PATTERN))) {
    const offset = match.index ?? 0
    const rawToken = match[0]
    const bindingKey = match[1]

    if (offset > cursor) {
      content.push({
        type: 'text',
        text: line.slice(cursor, offset),
      })
    }

    const mentionItem = itemMap.get(bindingKey) || buildMissingMentionItem(bindingKey)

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
        const bindingKey = String(node.attrs?.id || '').trim()
        return bindingKey ? createBindingToken(bindingKey) : ''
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

function buildMissingMentionItem(bindingKey: string): WorkflowMentionItem {
  return {
    id: bindingKey,
    label: `${bindingKey}（已删除）`,
    token: createBindingToken(bindingKey),
    missing: true,
  }
}

function resolveBindingOutputLabel(sourceOutputKey: BindingOutputKey) {
  if (sourceOutputKey === 'text') return '文字输出'
  if (sourceOutputKey === 'selected') return '已选结果'
  if (sourceOutputKey === 'selected_list') return '已选结果集'
  return '全部结果'
}

function normalizeLineBreaks(value: string) {
  return String(value || '').replace(/\r\n?/g, '\n')
}
