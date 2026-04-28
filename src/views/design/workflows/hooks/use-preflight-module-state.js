import { onBeforeUnmount, reactive } from 'vue'
import {
  isQuickSkuBuiltinModule,
  isTileSplitBuiltinModule,
} from '../builtin-preflight-modules'
import { resolveFieldInitialValue } from '../utils/preflight-workbench-utils'

const noop = () => {}

export function usePreflightModuleState(options = {}) {
  const moduleStates = reactive({})
  const disposePreviewImage = resolveCallback(options.disposePreviewImage)
  const onModuleStateRemoved = resolveCallback(options.onModuleStateRemoved)
  const syncOutputSelection = resolveCallback(options.syncOutputSelection)

  function resolveModules() {
    return typeof options.modules === 'function'
      ? options.modules()
      : options.modules || []
  }

  function syncModuleStates(modules = resolveModules()) {
    const moduleIdSet = new Set(modules.map(module => module.id))

    Object.entries(moduleStates).forEach(([moduleId, state]) => {
      if (moduleIdSet.has(moduleId)) return
      cleanupModuleState(state)
      onModuleStateRemoved(moduleId, state)
      delete moduleStates[moduleId]
    })

    modules.forEach(module => {
      const nextValues = buildInitialModuleValues(module)
      const currentState = moduleStates[module.id]

      if (!currentState) {
        moduleStates[module.id] = createModuleState(module, nextValues)
        return
      }

      ensureModuleStateRuntimeDefaults(currentState, module)
      syncModuleFieldValues(module, currentState, nextValues)

      if (module.output.valueType === 'text' && currentState.outputImages.length) {
        currentState.outputImages.forEach(disposePreviewImage)
        currentState.outputImages = []
      }

      syncOutputSelection(module, currentState)
    })
  }

  function getModuleState(moduleId) {
    if (!moduleStates[moduleId]) {
      const module = resolveModules().find(item => item.id === moduleId)
      moduleStates[moduleId] = createModuleState(module, {})
    }

    return moduleStates[moduleId]
  }

  function cleanupAllModuleStates() {
    Object.entries(moduleStates).forEach(([moduleId, state]) => {
      cleanupModuleState(state)
      onModuleStateRemoved(moduleId, state)
    })
  }

  function syncModuleFieldValues(module, state, nextValues) {
    const currentFieldKeySet = new Set(module.forms.map(field => field.bindKey))

    Object.entries(state.values).forEach(([bindKey, value]) => {
      if (currentFieldKeySet.has(bindKey)) return
      cleanupStateValue(value)
      delete state.values[bindKey]
    })

    Object.entries(nextValues).forEach(([bindKey, value]) => {
      if (bindKey in state.values) return
      state.values[bindKey] = value
    })
  }

  function cleanupModuleState(state) {
    Object.values(state.values).forEach(cleanupStateValue)
    state.outputImages.forEach(disposePreviewImage)
  }

  function cleanupStateValue(value) {
    if (Array.isArray(value)) {
      value.forEach(item => disposePreviewImage(item))
      return
    }

    disposePreviewImage(value)
  }

  onBeforeUnmount(cleanupAllModuleStates)

  return {
    moduleStates,
    syncModuleStates,
    getModuleState,
    cleanupAllModuleStates,
  }
}

function resolveCallback(callback) {
  return typeof callback === 'function' ? callback : noop
}

function buildInitialModuleValues(module) {
  return module.forms.reduce((acc, field) => {
    acc[field.bindKey] = resolveFieldInitialValue(field)
    return acc
  }, {})
}

function createModuleState(module, values = {}) {
  const state = {
    values,
    outputImages: [],
    selectedOutputImageIds: [],
    generating: false,
    successCount: 0,
    generateTarget: 0,
  }

  ensureModuleStateRuntimeDefaults(state, module)
  return state
}

function ensureModuleStateRuntimeDefaults(state, module) {
  if (!state.tileSplitGenerationMode) {
    state.tileSplitGenerationMode = 'batch'
  }

  if (!['batch', 'single'].includes(state.tileSplitGenerationMode)) {
    state.tileSplitGenerationMode = 'batch'
  }

  if (typeof state.tileSplitRegenerateIndexInput !== 'string') {
    state.tileSplitRegenerateIndexInput = ''
  }

  if (typeof state.tileSplitRegeneratePromptAppend !== 'string') {
    state.tileSplitRegeneratePromptAppend = ''
  }

  if (typeof state.tileSplitDetectedCount !== 'number') {
    state.tileSplitDetectedCount = 0
  }

  if (typeof state.tileSplitManualCount !== 'number') {
    state.tileSplitManualCount = 0
  }

  if (typeof state.tileSplitUnderstandText !== 'string') {
    state.tileSplitUnderstandText = ''
  }

  if (typeof state.tileSplitUnderstandError !== 'string') {
    state.tileSplitUnderstandError = ''
  }

  if (typeof state.tileSplitUnderstanding !== 'boolean') {
    state.tileSplitUnderstanding = false
  }

  if (typeof state.tileSplitUnderstandToken !== 'string') {
    state.tileSplitUnderstandToken = ''
  }

  if (!Array.isArray(state.quickSkuColors)) {
    state.quickSkuColors = []
  }

  if (!Array.isArray(state.quickSkuRows)) {
    state.quickSkuRows = []
  }

  if (typeof state.quickSkuUnderstandText !== 'string') {
    state.quickSkuUnderstandText = ''
  }

  if (typeof state.quickSkuUnderstandError !== 'string') {
    state.quickSkuUnderstandError = ''
  }

  if (typeof state.quickSkuUnderstanding !== 'boolean') {
    state.quickSkuUnderstanding = false
  }

  if (typeof state.quickSkuUnderstandToken !== 'string') {
    state.quickSkuUnderstandToken = ''
  }

  if (typeof state.quickSkuPromptAppend !== 'string') {
    state.quickSkuPromptAppend = ''
  }

  if (!Array.isArray(state.quickSkuGeneratingRowIds)) {
    state.quickSkuGeneratingRowIds = []
  }

  if (typeof state.quickSkuBatchGenerating !== 'boolean') {
    state.quickSkuBatchGenerating = false
  }

  if (typeof state.quickSkuRowSeed !== 'number') {
    state.quickSkuRowSeed = 0
  }

  if (!isTileSplitBuiltinModule(module)) {
    state.tileSplitGenerationMode = 'batch'
    state.tileSplitRegenerateIndexInput = ''
    state.tileSplitRegeneratePromptAppend = ''
    state.tileSplitDetectedCount = 0
    state.tileSplitManualCount = 0
    state.tileSplitUnderstandText = ''
    state.tileSplitUnderstandError = ''
    state.tileSplitUnderstanding = false
    state.tileSplitUnderstandToken = ''
  }

  if (!isQuickSkuBuiltinModule(module)) {
    state.quickSkuColors = []
    state.quickSkuRows = []
    state.quickSkuUnderstandText = ''
    state.quickSkuUnderstandError = ''
    state.quickSkuUnderstanding = false
    state.quickSkuUnderstandToken = ''
    state.quickSkuPromptAppend = ''
    state.quickSkuGeneratingRowIds = []
    state.quickSkuBatchGenerating = false
    state.quickSkuRowSeed = 0
  }
}
