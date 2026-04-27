import { v4 as uuidv4 } from 'uuid'

export const AI_TEMPLATE_TYPE = 'ai_image'

export function buildEmptyWorkflowDefinition() {
  return {
    id: createWorkflowId(),
    version: 1,
    title: '',
    description: '',
    modules: [],
  }
}

export function cloneWorkflowDefinition(workflow) {
  return {
    id: normalizeWorkflowId(workflow?.id),
    version: 1,
    title: workflow?.title || '',
    description: workflow?.description || '',
    modules: cloneWorkflowModules(workflow?.modules),
  }
}

export function cloneWorkflowModules(modules) {
  return JSON.parse(JSON.stringify(Array.isArray(modules) ? modules : []))
}

export function normalizeWorkflowDefinition(input) {
  const payload = unwrapWorkflowPayload(input)
  if (!payload || typeof payload !== 'object') return null

  const data = payload
  const title = typeof data.title === 'string' ? data.title.trim() : ''

  if (!title) return null

  return {
    id: normalizeWorkflowId(data.id),
    version: 1,
    title,
    description: typeof data.description === 'string' ? data.description : '',
    modules: Array.isArray(data.modules) ? cloneWorkflowModules(data.modules) : [],
  }
}

export function normalizeAiTemplateRecord(input) {
  if (!input || typeof input !== 'object') return null

  const data = input
  const detail = typeof data.detail === 'string' ? data.detail : ''
  if (!detail) return null

  return {
    id: normalizeTemplateId(data.id),
    name: typeof data.name === 'string' ? data.name : '',
    type: typeof data.type === 'string' ? data.type : '',
    detail,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : undefined,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
  }
}

export function normalizeAiTemplateListResponse(input) {
  const payload = unwrapListPayload(input)
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.list)
      ? payload.list
      : Array.isArray(payload?.records)
        ? payload.records
        : Array.isArray(payload?.items)
          ? payload.items
          : []

  return list
    .map(item => normalizeAiTemplateRecord(item))
    .filter(Boolean)
}

export function buildWorkflowTemplateTabTitle(prefix, templateOrName) {
  const name = resolveWorkflowTemplateDisplayName(templateOrName)
  return `${prefix} · ${name}`
}

export function resolveWorkflowTemplateDisplayName(templateOrName, fallback = '未命名模板') {
  if (typeof templateOrName === 'string') {
    return templateOrName.trim() || fallback
  }

  if (!templateOrName || typeof templateOrName !== 'object') {
    return fallback
  }

  const workflow = normalizeWorkflowDefinition(templateOrName.detail)
  return String(
    templateOrName.displayName
      || templateOrName.name
      || workflow?.title
      || fallback,
  ).trim() || fallback
}

export function normalizeTemplateId(value) {
  const numericId = Number(value)
  return Number.isFinite(numericId) && numericId > 0 ? numericId : null
}

export function normalizeWorkflowId(value) {
  if (typeof value === 'string' && value.trim()) {
    return value.trim()
  }

  return createWorkflowId()
}

export function formatTemplateTime(value) {
  if (!value) return ''
  return value.replace('T', ' ').slice(0, 16)
}

function unwrapWorkflowPayload(input) {
  if (typeof input === 'string') {
    try {
      return unwrapWorkflowPayload(JSON.parse(input))
    } catch {
      return null
    }
  }

  if (!input || typeof input !== 'object') return input

  const data = input

  if ('detail' in data) {
    return unwrapWorkflowPayload(data.detail)
  }

  if ('data' in data) {
    return unwrapWorkflowPayload(data.data)
  }

  return data
}

function unwrapListPayload(input) {
  if (!input || typeof input !== 'object') {
    return input
  }

  const data = input
  if ('data' in data) {
    return unwrapListPayload(data.data)
  }

  return data
}

function createWorkflowId() {
  return uuidv4()
}
