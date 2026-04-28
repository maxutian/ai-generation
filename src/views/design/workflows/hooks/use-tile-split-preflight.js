import { ElMessage } from 'element-plus'
import { generateMultiple } from '@/api/imageStudio'
import { generatePromptFromImage } from '@/api/promptGen'
import {
  TILE_SPLIT_BUILTIN_TEMPLATE_KEY,
  TILE_SPLIT_REFERENCE_FIELD_KEY,
  TILE_SPLIT_TILE_FIELD_KEY,
  TILE_SPLIT_UNDERSTAND_PRESET_ID,
  buildTileSplitPrompt,
  isTileSplitBuiltinModule,
  normalizeTileSplitUnderstandText,
  parseTileSplitItemCount,
} from '../builtin-preflight-modules'
import {
  buildGeneratedOutputImages,
  buildTileSplitUnderstandToken,
  dedupeOssPaths,
  getInputFields,
  getTileSplitGenerationMode,
  getTileSplitRegenerateIndex,
  normalizeTileSplitCount,
} from '../utils/preflight-workbench-utils'
import { ensureWorkflowImageAssetsOnOss } from '../utils/workflow-runtime-utils'

const noop = () => {}

export function useTileSplitPreflight(options = {}) {
  const getModuleState = resolveCallback(options.getModuleState)
  const getFieldImageList = resolveCallback(options.getFieldImageList)
  const syncOutputSelection = resolveCallback(options.syncOutputSelection)
  const hasBlockingUploadsForModule = resolveCallback(options.hasBlockingUploadsForModule)
  const refreshCredits = resolveCallback(options.refreshCredits)

  function getInputAssets(module) {
    const inputFields = getInputFields(module)
    const tileField = inputFields.find(field => field.bindKey === TILE_SPLIT_TILE_FIELD_KEY)
    const referenceField = inputFields.find(field => field.bindKey === TILE_SPLIT_REFERENCE_FIELD_KEY)
    const tileImage = tileField ? getFieldImageList(module.id, tileField)[0] || null : null
    const referenceImage = referenceField ? getFieldImageList(module.id, referenceField)[0] || null : null

    return {
      tileField,
      referenceField,
      tileImage,
      referenceImage,
    }
  }

  function resolveOutputCount(module) {
    const state = getModuleState(module.id)
    const manualCount = normalizeTileSplitCount(state?.tileSplitManualCount)

    if (manualCount > 0) {
      return manualCount
    }

    const detectedCount = normalizeTileSplitCount(state?.tileSplitDetectedCount)

    if (detectedCount > 0) {
      return detectedCount
    }

    return Math.max(1, Number(module?.generate?.count) || 1)
  }

  function isTileField(module, field) {
    return isTileSplitBuiltinModule(module) && field?.bindKey === TILE_SPLIT_TILE_FIELD_KEY
  }

  function resetUnderstandState(state) {
    state.tileSplitDetectedCount = 0
    state.tileSplitManualCount = 0
    state.tileSplitUnderstandText = ''
    state.tileSplitUnderstandError = ''
    state.tileSplitUnderstanding = false
    state.tileSplitUnderstandToken = ''
  }

  async function understandImage(module, image, options = {}) {
    const state = getModuleState(module.id)

    if (!(image?.file instanceof File)) {
      if (options.resetManualCount) {
        state.tileSplitManualCount = 0
      }
      state.tileSplitDetectedCount = 0
      state.tileSplitUnderstandText = ''
      state.tileSplitUnderstandError = '平铺图缺少可识别的本地文件'
      state.tileSplitUnderstanding = false
      state.tileSplitUnderstandToken = ''
      return
    }

    const token = buildTileSplitUnderstandToken(module.id, image.id)
    state.tileSplitDetectedCount = 0
    state.tileSplitUnderstandText = ''
    state.tileSplitUnderstandError = ''
    state.tileSplitUnderstanding = true
    state.tileSplitUnderstandToken = token

    try {
      const result = await generatePromptFromImage({
        file: image.file,
        presetId: TILE_SPLIT_UNDERSTAND_PRESET_ID,
      })

      if (state.tileSplitUnderstandToken !== token) return

      const understandText = normalizeTileSplitUnderstandText(result)
      const detectedCount = parseTileSplitItemCount(understandText)

      // The understand result is only used to derive how many products exist in
      // the tile image. Prompt assembly stays index-based to avoid injecting
      // noisy color labels back into the generation request, and the displayed
      // summary is normalized to a fixed "识别到 n 个商品" format.
      state.tileSplitUnderstandText = buildTileSplitUnderstandText(detectedCount)
      state.tileSplitDetectedCount = detectedCount
      state.tileSplitManualCount = detectedCount
      state.tileSplitUnderstandError = detectedCount ? '' : '未识别到商品数量'
    } catch (error) {
      if (state.tileSplitUnderstandToken !== token) return

      state.tileSplitDetectedCount = 0
      if (options.resetManualCount) {
        state.tileSplitManualCount = 0
      }
      state.tileSplitUnderstandText = ''
      state.tileSplitUnderstandError = error instanceof Error
        ? error.message || '平铺图数量识别失败'
        : '平铺图数量识别失败'
    } finally {
      if (state.tileSplitUnderstandToken === token) {
        state.tileSplitUnderstanding = false
      }
    }
  }

  function handleFieldImageQueued({ module, field, state, previewImage }) {
    if (!state || !isTileField(module, field)) return

    resetUnderstandState(state)
    void understandImage(module, previewImage, { resetManualCount: true })
  }

  function handleFieldImageRemoved({ module, field, state }) {
    if (!state || !isTileField(module, field)) return
    resetUnderstandState(state)
  }

  function canUnderstand(module) {
    return Boolean(
      module
      && isTileSplitBuiltinModule(module)
      && getInputAssets(module).tileImage,
    )
  }

  function handleReunderstand(module) {
    if (resolveOption(options.readonly) || !module) return

    const state = getModuleState(module.id)
    if (state.generating || state.tileSplitUnderstanding) return

    const { tileImage } = getInputAssets(module)
    if (!tileImage) {
      ElMessage.warning('请先上传平铺图')
      return
    }

    void understandImage(module, tileImage)
  }

  function handleManualCountInput(state, value) {
    if (!state) return
    state.tileSplitManualCount = normalizeTileSplitCount(value)
  }

  function handleRegenerateIndexInput(state, value) {
    if (!state) return
    const digitsOnly = String(value ?? '').replace(/\D+/g, '')
    state.tileSplitRegenerateIndexInput = digitsOnly === '0' ? '' : digitsOnly
  }

  function handleRegenerateIndexBlur(state) {
    if (!state || getTileSplitRegenerateIndex(state)) return
    state.tileSplitRegenerateIndexInput = ''
  }

  function getMissingInputLabels(module) {
    const { tileImage, referenceImage } = getInputAssets(module)
    const missing = []

    if (!tileImage) missing.push('平铺图')
    if (!referenceImage) missing.push('单个参考图')

    return missing
  }

  function canGenerate(module) {
    if (!isTileSplitBuiltinModule(module)) return false

    const state = getModuleState(module.id)
    const { tileImage, referenceImage } = getInputAssets(module)

    if (!tileImage || !referenceImage) return false
    if (state.tileSplitUnderstanding) return false

    if (getTileSplitGenerationMode(state) === 'single') {
      return getTileSplitRegenerateIndex(state) > 0
    }

    return true
  }

  function getGenerateButtonText(module, state = getModuleState(module.id)) {
    if (state?.tileSplitUnderstanding) {
      return '识别平铺图数量中'
    }

    if (getTileSplitGenerationMode(state) === 'single') {
      const targetIndex = getTileSplitRegenerateIndex(state)
      return targetIndex ? `重新生成第 ${targetIndex} 个` : '重新生成指定图片'
    }

    return `拆分生成${resolveOutputCount(module)}张图片`
  }

  async function generateModule(module) {
    if (resolveOption(options.readonly) || !module) return

    const state = getModuleState(module.id)
    if (state.generating) return

    if (hasBlockingUploadsForModule(module)) {
      ElMessage.warning('图片上传中，请等待上传完成后再生成')
      return
    }

    const missingLabels = getMissingInputLabels(module)
    if (missingLabels.length) {
      ElMessage.warning(`请先上传${missingLabels.join('、')}`)
      return
    }

    if (state.tileSplitUnderstanding) {
      ElMessage.warning('平铺图数量识别中，请稍后再生成')
      return
    }

    const generationMode = getTileSplitGenerationMode(state)
    const targetIndex = getTileSplitRegenerateIndex(state)
    if (generationMode === 'single' && !targetIndex) {
      ElMessage.warning('请输入要重新生成的序号')
      return
    }

    const { tileImage, referenceImage } = getInputAssets(module)
    const countToGenerate = generationMode === 'single'
      ? 1
      : resolveOutputCount(module)

    state.generating = true
    state.successCount = 0
    state.generateTarget = countToGenerate
    let requestedGeneration = false

    try {
      const { ossPaths } = await ensureWorkflowImageAssetsOnOss([tileImage, referenceImage])
      const finalOssPaths = dedupeOssPaths(ossPaths)

      if (finalOssPaths.length < 2) {
        ElMessage.warning('平铺图和单个参考图需要先上传完成')
        return
      }

      const previousOutputCount = state.outputImages.length
      requestedGeneration = true

      const settledResults = await generateMultiple({
        model: resolveOption(options.model) || undefined,
        prompt: generationMode === 'single'
          ? buildTileSplitPrompt(targetIndex, state.tileSplitRegeneratePromptAppend)
          : ({ index }) => buildTileSplitPrompt(index),
        ossRefPaths: finalOssPaths,
        aspectRatio: module.generate?.aspectRatio || '1:1',
        resolution: module.generate?.resolution || '1K',
        count: countToGenerate,
        onOneFinished: ({ images, description }, _finishedCount, taskMeta) => {
          state.successCount += 1

          const taskIndex = generationMode === 'single'
            ? targetIndex
            : Number(taskMeta?.index) || state.successCount
          const regenerateRound = generationMode === 'single'
            ? getNextRegenerateRound(state.outputImages, targetIndex)
            : null
          const variantIndexStart = generationMode === 'single'
            ? state.outputImages.length + 1
            : previousOutputCount + taskIndex
          const generatedImages = buildGeneratedOutputImages(
            module,
            Array.isArray(images) ? images : [],
            description || '',
            state.outputImages.length,
            {
              variantIndexStart,
              metadata: {
                builtinTemplateKey: TILE_SPLIT_BUILTIN_TEMPLATE_KEY,
                tileSplitIndex: taskIndex,
                regenerateIndex: generationMode === 'single' ? targetIndex : null,
                regenerateRound,
              },
            },
          )

          state.outputImages.push(...generatedImages)
          state.outputImages.sort((left, right) => (left.variantIndex || 0) - (right.variantIndex || 0))
          syncOutputSelection(module, state)
        },
      })

      const newOutputCount = Math.max(state.outputImages.length - previousOutputCount, 0)

      if (!newOutputCount) {
        ElMessage.error(
          previousOutputCount
            ? '本次未生成新的结果图，已保留之前的图片结果'
            : '当前模块未返回可用结果图，请稍后重试',
        )
        return
      }

      const failedCount = settledResults.filter(item => item.status === 'rejected').length
      if (failedCount > 0) {
        ElMessage.warning(
          previousOutputCount
            ? `本次新增 ${newOutputCount} 张图片，其中 ${failedCount} 张失败，当前共 ${state.outputImages.length} 张`
            : `已生成 ${newOutputCount} 张图片，其中 ${failedCount} 张失败`,
        )
        return
      }

      ElMessage.success(
        previousOutputCount
          ? `本次新增 ${newOutputCount} 张图片，当前共 ${state.outputImages.length} 张`
          : `已生成 ${newOutputCount} 张图片`,
      )
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '图片生成失败，请稍后重试')
    } finally {
      state.generating = false
      if (requestedGeneration) {
        refreshCredits()
      }
    }
  }

  return {
    canGenerate,
    canUnderstand,
    generateModule,
    getGenerateButtonText,
    getInputAssets,
    handleFieldImageQueued,
    handleFieldImageRemoved,
    handleManualCountInput,
    handleRegenerateIndexBlur,
    handleRegenerateIndexInput,
    handleReunderstand,
    resolveOutputCount,
  }
}

function getNextRegenerateRound(outputImages = [], targetIndex) {
  const normalizedTargetIndex = Number(targetIndex)

  return outputImages
    .filter(image => Number(image?.metadata?.regenerateIndex) === normalizedTargetIndex)
    .length + 1
}

function buildTileSplitUnderstandText(count) {
  const normalizedCount = normalizeTileSplitCount(count)
  return normalizedCount ? `识别到 ${normalizedCount} 个商品` : ''
}

function resolveOption(option) {
  return typeof option === 'function' ? option() : option
}

function resolveCallback(callback) {
  return typeof callback === 'function' ? callback : noop
}
