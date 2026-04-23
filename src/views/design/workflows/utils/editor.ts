import type {
  AutomationModuleDefinition,
  BindingDefinition,
  BindingOutputKey,
  PreflightModuleDefinition,
  WorkflowDefinition,
  WorkflowModuleDefinition,
} from '../types/workflow'

export const createUuid = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0
    const value = char === 'x' ? random : (random & 0x3) | 0x8
    return value.toString(16)
  })
}

export const cloneWorkflow = (workflow: WorkflowDefinition): WorkflowDefinition => {
  if (typeof structuredClone === 'function') {
    return structuredClone(workflow)
  }

  return JSON.parse(JSON.stringify(workflow))
}

export const createBlankWorkflow = (): WorkflowDefinition => ({
  id: createUuid(),
  version: 1,
  title: '',
  description: '',
  modules: [],
})

export const isPreflightModule = (
  module: WorkflowModuleDefinition,
): module is PreflightModuleDefinition => module.type === 'preflight'

export const isAutomationModule = (
  module: WorkflowModuleDefinition,
): module is AutomationModuleDefinition => module.type === 'automation'

export const getDefaultBindingOutputKey = (
  module: PreflightModuleDefinition,
): BindingOutputKey => {
  const preferredOrder: BindingOutputKey[] = ['selected', 'selected_list', 'text', 'all_results']

  return (
    preferredOrder.find((key) => module.output.exposeOutputs.includes(key)) ??
    module.output.exposeOutputs[0] ??
    'selected'
  )
}

export const buildAutomationBinding = (
  module: PreflightModuleDefinition,
  index: number,
): BindingDefinition => ({
  key: `binding_${index + 1}_${createUuid().slice(0, 6)}`,
  label: module.title,
  sourceModuleId: module.id,
  sourceOutputKey: getDefaultBindingOutputKey(module),
  valueType: module.output.valueType,
  required: true,
  description: module.ui?.description,
})

export const sanitizeWorkflowModules = (
  modules: WorkflowModuleDefinition[],
): WorkflowModuleDefinition[] => {
  const preflightModuleMap = new Map(
    modules.filter(isPreflightModule).map((module) => [module.id, module]),
  )

  return modules.map((module) => {
    if (!isAutomationModule(module)) return module

    return {
      ...module,
      bindings: module.bindings.filter((binding) => {
        const sourceModule = preflightModuleMap.get(binding.sourceModuleId)

        if (!sourceModule) return false

        return sourceModule.output.exposeOutputs.includes(binding.sourceOutputKey)
      }),
    }
  })
}
