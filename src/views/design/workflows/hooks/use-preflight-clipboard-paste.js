import {
  onActivated,
  onDeactivated,
  onMounted,
  onUnmounted,
  ref,
} from 'vue'

export function usePreflightClipboardPaste(options = {}) {
  const pasteUploadTarget = ref(null)

  function getActiveModule() {
    return resolveOption(options.activeModule)
  }

  function getActiveInputFields() {
    const fields = resolveOption(options.activeInputFields)
    return Array.isArray(fields) ? fields : []
  }

  function getModules() {
    const modules = resolveOption(options.modules)
    return Array.isArray(modules) ? modules : []
  }

  function rememberPasteUploadTarget(target) {
    if (resolveOption(options.readonly)) return
    pasteUploadTarget.value = target
  }

  function isPasteUploadTargetAvailable(target) {
    const activeModule = getActiveModule()

    if (!target || !activeModule || target.moduleId !== activeModule.id) {
      return false
    }

    if (target.type === 'output') {
      return !resolveOption(options.readonly)
        && activeModule.output.allowManualUpload
        && callOptional(options.canAppendOutputImages, activeModule)
        && !callOptional(options.isModuleOutputUploadBusy, activeModule)
    }

    if (target.type === 'field') {
      const field = getActiveInputFields().find(item => item.id === target.fieldId)
      return !resolveOption(options.readonly)
        && Boolean(field)
        && callOptional(options.isImageField, field)
        && callOptional(options.canAppendFieldImages, activeModule.id, field)
        && !callOptional(options.isFieldUploadBusy, activeModule.id, field)
    }

    return false
  }

  function getDefaultPasteUploadTarget() {
    const activeModule = getActiveModule()
    if (resolveOption(options.readonly) || !activeModule) return null

    const firstField = getActiveInputFields().find(field =>
      callOptional(options.isImageField, field)
      && callOptional(options.canAppendFieldImages, activeModule.id, field)
      && !callOptional(options.isFieldUploadBusy, activeModule.id, field),
    )

    if (firstField) {
      return {
        type: 'field',
        moduleId: activeModule.id,
        fieldId: firstField.id,
      }
    }

    if (
      activeModule.output.allowManualUpload
      && callOptional(options.canAppendOutputImages, activeModule)
      && !callOptional(options.isModuleOutputUploadBusy, activeModule)
    ) {
      return {
        type: 'output',
        moduleId: activeModule.id,
      }
    }

    return null
  }

  function resolvePasteUploadTarget() {
    if (isPasteUploadTargetAvailable(pasteUploadTarget.value)) {
      return pasteUploadTarget.value
    }

    const fallbackTarget = getDefaultPasteUploadTarget()
    if (fallbackTarget) {
      pasteUploadTarget.value = fallbackTarget
    }

    return fallbackTarget
  }

  async function handlePaste(event) {
    const items = Array.from(event.clipboardData?.items || [])
    const imageItems = items.filter(item => item.type.startsWith('image/'))
    if (!imageItems.length) return

    const target = resolvePasteUploadTarget()
    if (!target) return

    const targetModule = getModules().find(module => module.id === target.moduleId)
    if (!targetModule) return

    event.preventDefault()

    for (const [index, item] of imageItems.entries()) {
      const file = item.getAsFile()
      if (!file) continue

      const rawFile = await callOptional(options.preparePastedImageFile, file, index)
      if (!rawFile) continue

      if (target.type === 'field') {
        const field = targetModule.forms.find(formItem => formItem.id === target.fieldId)
        if (!field) continue
        await callOptional(options.enqueueFieldImageUpload, target.moduleId, field, rawFile)
        continue
      }

      await callOptional(options.enqueueOutputImageUpload, target.moduleId, rawFile, targetModule)
    }
  }

  onMounted(() => {
    document.addEventListener('paste', handlePaste)
  })

  onActivated(() => {
    document.addEventListener('paste', handlePaste)
  })

  onDeactivated(() => {
    document.removeEventListener('paste', handlePaste)
  })

  onUnmounted(() => {
    document.removeEventListener('paste', handlePaste)
  })

  return {
    rememberPasteUploadTarget,
  }
}

function resolveOption(option) {
  return typeof option === 'function' ? option() : option
}

function callOptional(callback, ...args) {
  if (typeof callback !== 'function') return undefined
  return callback(...args)
}
