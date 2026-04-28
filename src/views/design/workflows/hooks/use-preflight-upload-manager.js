import { reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { compressImage } from '@/utils/imageCompress'
import {
  createLocalWorkflowImageAsset,
  ensureWorkflowImageAssetOnOss,
} from '../utils/workflow-runtime-utils'
import {
  buildPastedImageName,
  getFieldMaxItems,
  getInputFields,
  isImageField,
  isMultiImageField,
  normalizePreviewImageList,
} from '../utils/preflight-workbench-utils'

const noop = () => {}

export function usePreflightUploadManager(options = {}) {
  const imageUploadStates = reactive({})
  const fieldUploadQueues = reactive({})
  const fieldUploadProcessing = reactive({})
  const outputUploadQueues = reactive({})
  const outputUploadProcessing = reactive({})

  function resolveModules() {
    return typeof options.modules === 'function'
      ? options.modules()
      : options.modules || []
  }

  function getModule(moduleId) {
    return resolveModules().find(item => item.id === moduleId) || null
  }

  function getState(moduleId) {
    return options.moduleStates?.[moduleId] || null
  }

  function getOrCreateState(moduleId) {
    return typeof options.getModuleState === 'function'
      ? options.getModuleState(moduleId)
      : getState(moduleId)
  }

  function getFieldImageList(moduleId, field) {
    const value = getOrCreateState(moduleId)?.values?.[field.bindKey]
    return normalizePreviewImageList(value)
  }

  function getModuleOutputImages(module) {
    return getOrCreateState(module.id)?.outputImages || []
  }

  function cleanupUploadQueues(moduleId) {
    const modulePrefix = `${moduleId}:`

    Object.keys(fieldUploadQueues).forEach(key => {
      if (!key.startsWith(modulePrefix)) return
      if (Array.isArray(fieldUploadQueues[key])) {
        fieldUploadQueues[key].forEach(disposePreviewImage)
      }
      delete fieldUploadQueues[key]
      delete fieldUploadProcessing[key]
    })

    if (Array.isArray(outputUploadQueues[moduleId])) {
      outputUploadQueues[moduleId].forEach(disposePreviewImage)
    }
    delete outputUploadQueues[moduleId]
    delete outputUploadProcessing[moduleId]
  }

  function markImageUploading(imageId) {
    if (!imageId) return
    imageUploadStates[imageId] = true
  }

  function clearImageUploading(imageId) {
    if (!imageId || !imageUploadStates[imageId]) return
    delete imageUploadStates[imageId]
  }

  function isWorkflowImageUploading(image) {
    return Boolean(image?.id && imageUploadStates[image.id])
  }

  function disposePreviewImage(image) {
    clearImageUploading(image?.id)
    revokePreviewImage(image)
  }

  function revokePreviewImage(image) {
    if (!image?.url || !image.isObjectUrl) return
    URL.revokeObjectURL(image.url)
  }

  function buildFieldUploadQueueKey(moduleId, field) {
    return `${moduleId}:${field.bindKey}`
  }

  function collectUploadingImageIds(list, target = new Set()) {
    normalizePreviewImageList(list).forEach(image => {
      if (isWorkflowImageUploading(image)) {
        target.add(image.id)
      }
    })
    return target
  }

  function getFieldUploadingCount(moduleId, field) {
    return collectUploadingImageIds(getFieldImageList(moduleId, field)).size
  }

  function isFieldUploadBusy(moduleId, field) {
    return getFieldUploadingCount(moduleId, field) > 0
  }

  function getModuleOutputUploadingCount(module) {
    return collectUploadingImageIds(getModuleOutputImages(module)).size
  }

  function isModuleOutputUploadBusy(module) {
    return getModuleOutputUploadingCount(module) > 0
  }

  function getModuleUploadingCount(module) {
    const uploadingIds = collectUploadingImageIds(getModuleOutputImages(module))

    getInputFields(module).forEach(field => {
      if (!isImageField(field)) return
      collectUploadingImageIds(getFieldImageList(module.id, field), uploadingIds)
    })

    return uploadingIds.size
  }

  function isModuleUploadBusy(module) {
    return getModuleUploadingCount(module) > 0
  }

  async function prepareUploadedImageFile(file, options = {}) {
    const compressedFile = await compressImage(file)
    const resolvedName = typeof options.name === 'function'
      ? options.name(compressedFile)
      : options.name

    if (!resolvedName || compressedFile.name === resolvedName) {
      return compressedFile
    }

    return new File([compressedFile], resolvedName, {
      type: compressedFile.type || file.type || 'image/jpeg',
    })
  }

  function preparePastedImageFile(file, index) {
    return prepareUploadedImageFile(file, {
      name: compressedFile => buildPastedImageName(compressedFile, index),
    })
  }

  async function handleFieldImageUpload(moduleId, field, file) {
    const rawFile = file.raw
    if (!rawFile || !isImageField(field)) return
    const preparedFile = await prepareUploadedImageFile(rawFile)

    enqueueFieldImageUpload(moduleId, field, preparedFile)
  }

  async function handleOutputImageUpload(module, file) {
    const rawFile = file.raw
    if (!rawFile) return
    const preparedFile = await prepareUploadedImageFile(rawFile)

    enqueueOutputImageUpload(module.id, preparedFile, module)
  }

  function removeFieldImage(moduleId, field, imageId, removeOptions = {}) {
    if (!removeOptions.force && isFieldUploadBusy(moduleId, field)) return

    const state = getState(moduleId)
    if (!state) return

    const module = getModule(moduleId)
    const currentList = getFieldImageList(moduleId, field)
    const target = currentList.find(item => item.id === imageId)

    if (target) {
      disposePreviewImage(target)
    }

    state.values[field.bindKey] = currentList.filter(item => item.id !== imageId)

    onFieldImageRemoved({
      module,
      moduleId,
      field,
      state,
      image: target,
    })
  }

  function removeOutputImage(module, imageId, options = {}) {
    if (!options.force && isModuleOutputUploadBusy(module)) return

    const state = getState(module.id)
    if (!state) return
    const target = state.outputImages.find(item => item.id === imageId)

    if (target) {
      disposePreviewImage(target)
    }

    state.outputImages = state.outputImages.filter(item => item.id !== imageId)
    syncOutputSelection(module, state)
  }

  function enqueueFieldImageUpload(moduleId, field, rawFile) {
    const state = getOrCreateState(moduleId)
    const currentList = getFieldImageList(moduleId, field)
    const maxItems = getFieldMaxItems(field)

    if (currentList.length >= maxItems) {
      ElMessage.warning(`最多上传 ${maxItems} 张图片`)
      return
    }

    const previewImage = createUploadingPreviewImage(rawFile)
    state.values[field.bindKey] = isMultiImageField(field)
      ? [...currentList, previewImage].slice(0, maxItems)
      : [previewImage]

    const module = getModule(moduleId)
    onFieldImageQueued({
      module,
      moduleId,
      field,
      state,
      previewImage,
    })

    const queueKey = buildFieldUploadQueueKey(moduleId, field)
    if (!Array.isArray(fieldUploadQueues[queueKey])) {
      fieldUploadQueues[queueKey] = []
    }

    fieldUploadQueues[queueKey].push(previewImage)
    if (!fieldUploadProcessing[queueKey]) {
      void processFieldImageUploadQueue(moduleId, field, queueKey)
    }
  }

  function enqueueOutputImageUpload(moduleId, rawFile, module = getModule(moduleId)) {
    if (!module) return

    const state = getOrCreateState(moduleId)
    const maxItems = resolveOutputMaxItems(module)

    if (state.outputImages.length >= maxItems) {
      ElMessage.warning(`最多上传 ${maxItems} 张结果图`)
      return
    }

    const previewImage = createUploadingPreviewImage(rawFile)
    state.outputImages = [...state.outputImages, previewImage].slice(0, maxItems)
    syncOutputSelection(module, state, { autoSelectFirst: true })

    if (!Array.isArray(outputUploadQueues[moduleId])) {
      outputUploadQueues[moduleId] = []
    }

    outputUploadQueues[moduleId].push(previewImage)
    if (!outputUploadProcessing[moduleId]) {
      void processOutputImageUploadQueue(module)
    }
  }

  function createUploadingPreviewImage(file) {
    const previewImage = createLocalWorkflowImageAsset(file)
    markImageUploading(previewImage.id)
    return previewImage
  }

  function replaceFieldImageAsset(moduleId, field, imageId, nextImage) {
    const state = getState(moduleId)
    if (!state) return false

    const currentList = getFieldImageList(moduleId, field)
    const targetIndex = currentList.findIndex(item => item.id === imageId)
    if (targetIndex < 0) return false

    const nextList = currentList.slice()
    nextList.splice(targetIndex, 1, nextImage)
    state.values[field.bindKey] = nextList
    return true
  }

  function replaceOutputImageAsset(moduleId, imageId, nextImage) {
    const state = getState(moduleId)
    if (!state) return false

    const targetIndex = state.outputImages.findIndex(item => item.id === imageId)
    if (targetIndex < 0) return false

    const nextImages = state.outputImages.slice()
    nextImages.splice(targetIndex, 1, nextImage)
    state.outputImages = nextImages
    return true
  }

  async function processFieldImageUploadQueue(moduleId, field, queueKey) {
    fieldUploadProcessing[queueKey] = true
    const module = getModule(moduleId)

    try {
      while (fieldUploadQueues[queueKey]?.length) {
        const nextImages = fieldUploadQueues[queueKey].splice(0, fieldUploadQueues[queueKey].length)
        if (!nextImages.length) break

        const settledResults = await Promise.allSettled(
          nextImages.map(nextImage => ensureWorkflowImageAssetOnOss(nextImage)),
        )

        let successCount = 0
        let failedCount = 0

        settledResults.forEach((result, index) => {
          const previewImage = nextImages[index]

          if (result.status === 'fulfilled') {
            clearImageUploading(previewImage.id)
            const replaced = replaceFieldImageAsset(moduleId, field, previewImage.id, result.value)
            if (!replaced) {
              revokePreviewImage(previewImage)
            } else {
              onFieldImageUploaded({
                module,
                moduleId,
                field,
                state: getState(moduleId),
                previewImage,
                image: result.value,
              })
            }
            successCount += 1
            return
          }

          removeFieldImage(moduleId, field, previewImage.id, { force: true })
          failedCount += 1
        })

        if (!successCount && failedCount) {
          ElMessage.error('图片上传失败，请稍后重试')
          continue
        }

        if (failedCount > 0) {
          ElMessage.error('部分图片上传失败，请稍后重试')
        }
      }
    } finally {
      delete fieldUploadProcessing[queueKey]
      delete fieldUploadQueues[queueKey]
    }
  }

  async function processOutputImageUploadQueue(module) {
    outputUploadProcessing[module.id] = true

    try {
      while (outputUploadQueues[module.id]?.length) {
        const nextImages = outputUploadQueues[module.id].splice(0, outputUploadQueues[module.id].length)
        if (!nextImages.length) break

        const settledResults = await Promise.allSettled(
          nextImages.map(nextImage => ensureWorkflowImageAssetOnOss(nextImage)),
        )

        let successCount = 0
        let failedCount = 0

        settledResults.forEach((result, index) => {
          const previewImage = nextImages[index]

          if (result.status === 'fulfilled') {
            clearImageUploading(previewImage.id)
            const replaced = replaceOutputImageAsset(module.id, previewImage.id, result.value)
            if (!replaced) {
              revokePreviewImage(previewImage)
            }
            successCount += 1
            return
          }

          removeOutputImage(module, previewImage.id, { force: true })
          failedCount += 1
        })

        if (!successCount && failedCount) {
          ElMessage.error('结果图上传失败，请稍后重试')
          continue
        }

        if (failedCount > 0) {
          ElMessage.error('部分结果图上传失败，请稍后重试')
        }
      }
    } finally {
      delete outputUploadProcessing[module.id]
      delete outputUploadQueues[module.id]
    }
  }

  function resolveOutputMaxItems(module) {
    return typeof options.resolveOutputMaxItems === 'function'
      ? options.resolveOutputMaxItems(module)
      : Math.max(1, Number(module?.generate?.count) || 1)
  }

  function syncOutputSelection(module, state, syncOptions) {
    if (typeof options.syncOutputSelection === 'function') {
      options.syncOutputSelection(module, state, syncOptions)
    }
  }

  function onFieldImageQueued(payload) {
    resolveCallback(options.onFieldImageQueued)(payload)
  }

  function onFieldImageUploaded(payload) {
    resolveCallback(options.onFieldImageUploaded)(payload)
  }

  function onFieldImageRemoved(payload) {
    resolveCallback(options.onFieldImageRemoved)(payload)
  }

  return {
    cleanupUploadQueues,
    collectUploadingImageIds,
    disposePreviewImage,
    enqueueFieldImageUpload,
    enqueueOutputImageUpload,
    getFieldUploadingCount,
    getModuleOutputUploadingCount,
    getModuleUploadingCount,
    handleFieldImageUpload,
    handleOutputImageUpload,
    isFieldUploadBusy,
    isModuleOutputUploadBusy,
    isModuleUploadBusy,
    isWorkflowImageUploading,
    preparePastedImageFile,
    removeFieldImage,
    removeOutputImage,
  }
}

function resolveCallback(callback) {
  return typeof callback === 'function' ? callback : noop
}
