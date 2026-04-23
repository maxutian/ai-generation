import { v4 as uuidv4 } from 'uuid'

import type {
  WorkflowDefinition,
  WorkflowModuleDefinition,
} from './types/workflow'

export interface AiTemplateRecord {
  id: number | null
  name: string
  type: string
  detail: string
  createdAt?: string
  updatedAt?: string
}

export const AI_TEMPLATE_TYPE = 'ai_image'

export function buildEmptyWorkflowDefinition(): WorkflowDefinition {
  return {
    id: createWorkflowId(),
    version: 1,
    title: '',
    description: '',
    modules: [],
  }
}

export function cloneWorkflowDefinition(workflow: WorkflowDefinition): WorkflowDefinition {
  return {
    id: normalizeWorkflowId(workflow.id),
    version: 1,
    title: workflow.title,
    description: workflow.description || '',
    modules: cloneWorkflowModules(workflow.modules),
  }
}

export function cloneWorkflowModules(modules: WorkflowModuleDefinition[]) {
  return JSON.parse(JSON.stringify(Array.isArray(modules) ? modules : []))
}

export function normalizeWorkflowDefinition(input: unknown): WorkflowDefinition | null {
  const payload = unwrapWorkflowPayload(input)
  if (!payload || typeof payload !== 'object') return null

  const data = payload as Record<string, unknown>
  const title = typeof data.title === 'string' ? data.title.trim() : ''

  if (!title) return null

  return {
    id: normalizeWorkflowId(data.id),
    version: 1,
    title,
    description: typeof data.description === 'string' ? data.description : '',
    modules: Array.isArray(data.modules)
      ? cloneWorkflowModules(data.modules as WorkflowModuleDefinition[])
      : [],
  }
}

export function normalizeAiTemplateRecord(input: unknown): AiTemplateRecord | null {
  if (!input || typeof input !== 'object') return null

  const data = input as Record<string, unknown>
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

export function normalizeAiTemplateListResponse(input: unknown): AiTemplateRecord[] {
  const payload = unwrapListPayload(input)
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as Record<string, unknown> | null)?.list)
      ? ((payload as Record<string, unknown>).list as unknown[])
      : Array.isArray((payload as Record<string, unknown> | null)?.records)
        ? ((payload as Record<string, unknown>).records as unknown[])
        : Array.isArray((payload as Record<string, unknown> | null)?.items)
          ? ((payload as Record<string, unknown>).items as unknown[])
          : []

  return list
    .map(item => normalizeAiTemplateRecord(item))
    .filter((item): item is AiTemplateRecord => Boolean(item))
}

export function normalizeTemplateId(value: unknown) {
  const numericId = Number(value)
  return Number.isFinite(numericId) && numericId > 0 ? numericId : null
}

export function normalizeWorkflowId(value: unknown) {
  if (typeof value === 'string' && value.trim()) {
    return value.trim()
  }

  return createWorkflowId()
}

export function formatTemplateTime(value?: string) {
  if (!value) return ''
  return value.replace('T', ' ').slice(0, 16)
}

function unwrapWorkflowPayload(input: unknown): unknown {
  if (typeof input === 'string') {
    try {
      return unwrapWorkflowPayload(JSON.parse(input))
    } catch {
      return null
    }
  }

  if (!input || typeof input !== 'object') return input

  const data = input as Record<string, unknown>

  if ('detail' in data) {
    return unwrapWorkflowPayload(data.detail)
  }

  if ('data' in data) {
    return unwrapWorkflowPayload(data.data)
  }

  return data
}

function unwrapListPayload(input: unknown): unknown {
  if (!input || typeof input !== 'object') {
    return input
  }

  const data = input as Record<string, unknown>
  if ('data' in data) {
    return unwrapListPayload(data.data)
  }

  return data
}

function createWorkflowId() {
  return uuidv4()
}
