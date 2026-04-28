import { ElMessage } from 'element-plus'
import { generateMultiple } from '@/api/imageStudio'
import { generatePromptFromImage } from '@/api/promptGen'
import {
  QUICK_SKU_BUILTIN_TEMPLATE_KEY,
  QUICK_SKU_TILE_FIELD_KEY,
  QUICK_SKU_UNDERSTAND_PRESET_ID,
  buildQuickSkuPrompt,
  isQuickSkuBuiltinModule,
  normalizeTileSplitUnderstandText,
  parseQuickSkuColors,
} from '../builtin-preflight-modules'
import {
  buildGeneratedOutputImages,
  buildQuickSkuPromptItems,
  buildQuickSkuUnderstandToken,
  createQuickSkuRow,
  dedupeOssPaths,
  getInputFields,
  getQuickSkuCombinationLabel,
  getQuickSkuGeneratableRows,
  hasQuickSkuGenerationInProgress,
  isQuickSkuRowGenerating,
  normalizeQuickSkuRowValues,
  resolveQuickSkuOutputCount,
} from '../utils/preflight-workbench-utils'
import { ensureWorkflowImageAssetsOnOss } from '../utils/workflow-runtime-utils'

const noop = () => {}

export function useQuickSkuPreflight(options = {}) {
  const getModuleState = resolveCallback(options.getModuleState)
  const getFieldImageList = resolveCallback(options.getFieldImageList)
  const syncOutputSelection = resolveCallback(options.syncOutputSelection)
  const hasBlockingUploadsForModule = resolveCallback(options.hasBlockingUploadsForModule)
  const refreshCredits = resolveCallback(options.refreshCredits)

  function getInputAssets(module) {
    const inputFields = getInputFields(module)
    const tileField = inputFields.find(field => field.bindKey === QUICK_SKU_TILE_FIELD_KEY)
    const tileImage = tileField ? getFieldImageList(module.id, tileField)[0] || null : null

    return {
      tileField,
      tileImage,
    }
  }

  function resolveOutputCount(module) {
    return resolveQuickSkuOutputCount(getModuleState(module.id))
  }

  function getBatchCount(module) {
    return getQuickSkuGeneratableRows(getModuleState(module.id)).length
  }

  function getRemainingLoadingCount(module) {
    const state = getModuleState(module.id)
    if (!state.generating) return 0

    if (state.quickSkuBatchGenerating) {
      return Math.max((state.generateTarget || getBatchCount(module)) - state.successCount, 0)
    }

    return state.quickSkuGeneratingRowIds.length
  }

  function isTileField(module, field) {
    return isQuickSkuBuiltinModule(module) && field?.bindKey === QUICK_SKU_TILE_FIELD_KEY
  }

  function resetState(state) {
    state.quickSkuColors = []
    state.quickSkuRows = []
    state.quickSkuUnderstandText = ''
    state.quickSkuUnderstandError = ''
    state.quickSkuUnderstanding = false
    state.quickSkuUnderstandToken = ''
    state.quickSkuGeneratingRowIds = []
    state.quickSkuBatchGenerating = false
    state.quickSkuRowSeed = 0
  }

  function addGeneratingRow(state, rowId) {
    if (!rowId || isQuickSkuRowGenerating(state, rowId)) return
    state.quickSkuGeneratingRowIds = [...state.quickSkuGeneratingRowIds, rowId]
    state.generating = true
  }

  function removeGeneratingRow(state, rowId) {
    state.quickSkuGeneratingRowIds = state.quickSkuGeneratingRowIds.filter(id => id !== rowId)
    state.generating = hasQuickSkuGenerationInProgress(state)
  }

  async function understandImage(module, image) {
    const state = getModuleState(module.id)

    if (!(image?.file instanceof File)) {
      resetState(state)
      state.quickSkuUnderstandError = '平铺图缺少可识别的本地文件'
      return
    }

    const token = buildQuickSkuUnderstandToken(module.id, image.id)
    state.quickSkuColors = []
    state.quickSkuRows = []
    state.quickSkuUnderstandText = ''
    state.quickSkuUnderstandError = ''
    state.quickSkuUnderstanding = true
    state.quickSkuUnderstandToken = token

    try {
      const result = await generatePromptFromImage({
        file: image.file,
        presetId: QUICK_SKU_UNDERSTAND_PRESET_ID,
      })

      if (state.quickSkuUnderstandToken !== token) return

      const understandText = normalizeTileSplitUnderstandText(result)
      const colors = parseQuickSkuColors(understandText)

      state.quickSkuUnderstandText = understandText
      state.quickSkuColors = colors
      state.quickSkuRows = colors.length ? [createQuickSkuRow(state, colors)] : []
      state.quickSkuUnderstandError = colors.length ? '' : '未识别到颜色'
    } catch (error) {
      if (state.quickSkuUnderstandToken !== token) return

      state.quickSkuColors = []
      state.quickSkuRows = []
      state.quickSkuUnderstandText = ''
      state.quickSkuUnderstandError = error instanceof Error
        ? error.message || '平铺图颜色识别失败'
        : '平铺图颜色识别失败'
    } finally {
      if (state.quickSkuUnderstandToken === token) {
        state.quickSkuUnderstanding = false
      }
    }
  }

  function handleFieldImageQueued({ module, field, state }) {
    if (!state || !isTileField(module, field)) return
    resetState(state)
  }

  function handleFieldImageUploaded({ module, field, image }) {
    if (!isTileField(module, field)) return
    void understandImage(module, image)
  }

  function handleFieldImageRemoved({ module, field, state }) {
    if (!state || !isTileField(module, field)) return
    resetState(state)
  }

  function canUnderstand(module) {
    return Boolean(
      module
      && isQuickSkuBuiltinModule(module)
      && getInputAssets(module).tileImage,
    )
  }

  function canGenerate(module) {
    if (!isQuickSkuBuiltinModule(module)) return false

    const state = getModuleState(module.id)
    return Boolean(
      getInputAssets(module).tileImage
      && getQuickSkuGeneratableRows(state).length,
    )
  }

  function handleReunderstand(module) {
    if (resolveOption(options.readonly) || !module) return

    const state = getModuleState(module.id)
    if (hasQuickSkuGenerationInProgress(state) || state.quickSkuUnderstanding) return

    const { tileImage } = getInputAssets(module)
    if (!tileImage) {
      ElMessage.warning('请先上传平铺图')
      return
    }

    void understandImage(module, tileImage)
  }

  function handleAddRow(module) {
    if (resolveOption(options.readonly) || !module) return

    const state = getModuleState(module.id)
    if (!state.quickSkuColors.length || state.quickSkuBatchGenerating) return
    state.quickSkuRows = [...state.quickSkuRows, createQuickSkuRow(state)]
  }

  function handleRemoveRow(module, rowId) {
    if (resolveOption(options.readonly) || !module) return

    const state = getModuleState(module.id)
    if (state.quickSkuBatchGenerating || isQuickSkuRowGenerating(state, rowId)) return
    if (state.quickSkuRows[0]?.id === rowId) return
    state.quickSkuRows = state.quickSkuRows.filter(row => row.id !== rowId)
  }

  function handleUpdateCell(module, payload = {}) {
    if (resolveOption(options.readonly) || !module) return

    const state = getModuleState(module.id)
    if (state.quickSkuBatchGenerating || isQuickSkuRowGenerating(state, payload.rowId)) return

    const rowIndex = state.quickSkuRows.findIndex(row => row.id === payload.rowId)
    if (rowIndex < 0) return

    const row = state.quickSkuRows[rowIndex]
    const values = normalizeQuickSkuRowValues(row.values, state.quickSkuColors.length)
    const columnIndex = Number(payload.columnIndex)
    if (!Number.isInteger(columnIndex) || columnIndex < 0 || columnIndex >= values.length) return

    values[columnIndex] = String(payload.value || '').trim()
    state.quickSkuRows.splice(rowIndex, 1, {
      ...row,
      values,
    })

    if (rowIndex === 0) {
      state.quickSkuColors = [...values]
    }
  }

  async function generateRow(module, rowId) {
    if (resolveOption(options.readonly) || !module) return

    const state = getModuleState(module.id)
    if (state.quickSkuBatchGenerating || isQuickSkuRowGenerating(state, rowId)) return

    if (hasBlockingUploadsForModule(module)) {
      ElMessage.warning('图片上传中，请等待上传完成后再生成')
      return
    }

    if (state.quickSkuUnderstanding) {
      ElMessage.warning('平铺图颜色识别中，请稍后再生成')
      return
    }

    const { tileImage } = getInputAssets(module)
    if (!tileImage) {
      ElMessage.warning('请先上传平铺图')
      return
    }

    const rowIndex = state.quickSkuRows.findIndex(row => row.id === rowId)
    if (rowIndex <= 0) return
    const row = state.quickSkuRows[rowIndex]
    if (!row) return

    const promptItems = buildQuickSkuPromptItems(row, state.quickSkuColors)
    if (!promptItems.length) {
      ElMessage.warning('请至少选择一个颜色序号')
      return
    }

    addGeneratingRow(state, rowId)
    state.successCount = 0
    state.generateTarget = 1
    let requestedGeneration = false
    let addedOutputCount = 0

    try {
      const { ossPaths } = await ensureWorkflowImageAssetsOnOss([tileImage])
      const finalOssPaths = dedupeOssPaths(ossPaths)

      if (!finalOssPaths.length) {
        ElMessage.warning('平铺图需要先上传完成')
        return
      }

      const previousOutputCount = state.outputImages.length
      const combinationLabel = getQuickSkuCombinationLabel(promptItems)
      requestedGeneration = true

      const settledResults = await generateMultiple({
        model: resolveOption(options.model) || undefined,
        prompt: buildQuickSkuPrompt(
          promptItems,
          state.quickSkuColors,
          state.quickSkuPromptAppend,
        ),
        ossRefPaths: finalOssPaths,
        aspectRatio: module.generate?.aspectRatio || '1:1',
        resolution: module.generate?.resolution || '1K',
        count: 1,
        onOneFinished: ({ images, description }) => {
          state.successCount += 1

          const generatedImages = buildGeneratedOutputImages(
            module,
            Array.isArray(images) ? images : [],
            description || '',
            state.outputImages.length,
            {
              variantIndexStart: state.outputImages.length + 1,
              metadata: {
                builtinTemplateKey: QUICK_SKU_BUILTIN_TEMPLATE_KEY,
                quickSkuRowId: rowId,
                quickSkuRowIndex: rowIndex + 1,
                quickSkuCombination: combinationLabel,
              },
            },
          )

          addedOutputCount += generatedImages.length
          state.outputImages.push(...generatedImages)
          syncOutputSelection(module, state)
        },
      })

      const newOutputCount = addedOutputCount

      if (!newOutputCount) {
        ElMessage.error(
          previousOutputCount
            ? '本次未生成新的结果图，已保留之前的图片结果'
            : '当前组合未返回可用结果图，请稍后重试',
        )
        return
      }

      const failedCount = settledResults.filter(item => item.status === 'rejected').length
      if (failedCount > 0) {
        ElMessage.warning(`已生成 ${newOutputCount} 张图片，其中 ${failedCount} 张失败`)
        return
      }

      ElMessage.success('已生成 1 张 SKU 图')
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '图片生成失败，请稍后重试')
    } finally {
      removeGeneratingRow(state, rowId)
      if (requestedGeneration) {
        refreshCredits()
      }
    }
  }

  async function generateBatch(module) {
    if (resolveOption(options.readonly) || !module) return

    const state = getModuleState(module.id)
    if (hasQuickSkuGenerationInProgress(state)) return

    if (hasBlockingUploadsForModule(module)) {
      ElMessage.warning('图片上传中，请等待上传完成后再生成')
      return
    }

    if (state.quickSkuUnderstanding) {
      ElMessage.warning('平铺图颜色识别中，请稍后再生成')
      return
    }

    const { tileImage } = getInputAssets(module)
    if (!tileImage) {
      ElMessage.warning('请先上传平铺图')
      return
    }

    const rowsToGenerate = getQuickSkuGeneratableRows(state)
    if (!rowsToGenerate.length) {
      ElMessage.warning('请至少添加一个可生成的颜色序号组合')
      return
    }

    state.quickSkuBatchGenerating = true
    state.generating = true
    state.successCount = 0
    state.generateTarget = rowsToGenerate.length
    let requestedGeneration = false
    let addedOutputCount = 0

    try {
      const { ossPaths } = await ensureWorkflowImageAssetsOnOss([tileImage])
      const finalOssPaths = dedupeOssPaths(ossPaths)

      if (!finalOssPaths.length) {
        ElMessage.warning('平铺图需要先上传完成')
        return
      }

      const previousOutputCount = state.outputImages.length
      requestedGeneration = true

      const settledResults = await generateMultiple({
        model: resolveOption(options.model) || undefined,
        prompt: ({ zeroBasedIndex }) => {
          const item = rowsToGenerate[zeroBasedIndex] || rowsToGenerate[0]
          return buildQuickSkuPrompt(
            item?.promptItems || [],
            state.quickSkuColors,
            state.quickSkuPromptAppend,
          )
        },
        ossRefPaths: finalOssPaths,
        aspectRatio: module.generate?.aspectRatio || '1:1',
        resolution: module.generate?.resolution || '1K',
        count: rowsToGenerate.length,
        onOneFinished: ({ images, description }, _finishedCount, taskMeta) => {
          state.successCount += 1

          const zeroBasedIndex = Number(taskMeta?.zeroBasedIndex)
          const item = Number.isInteger(zeroBasedIndex) && rowsToGenerate[zeroBasedIndex]
            ? rowsToGenerate[zeroBasedIndex]
            : rowsToGenerate[state.successCount - 1] || rowsToGenerate[0]
          const taskIndex = Number(taskMeta?.index) || state.successCount
          const generatedImages = buildGeneratedOutputImages(
            module,
            Array.isArray(images) ? images : [],
            description || '',
            state.outputImages.length,
            {
              variantIndexStart: previousOutputCount + taskIndex,
              metadata: {
                builtinTemplateKey: QUICK_SKU_BUILTIN_TEMPLATE_KEY,
                quickSkuRowId: item?.row?.id || '',
                quickSkuRowIndex: (item?.rowIndex || 0) + 1,
                quickSkuCombination: getQuickSkuCombinationLabel(item?.promptItems || []),
              },
            },
          )

          addedOutputCount += generatedImages.length
          state.outputImages.push(...generatedImages)
          state.outputImages.sort((left, right) => (left.variantIndex || 0) - (right.variantIndex || 0))
          syncOutputSelection(module, state)
        },
      })

      const newOutputCount = addedOutputCount

      if (!newOutputCount) {
        ElMessage.error(
          previousOutputCount
            ? '本次未生成新的结果图，已保留之前的图片结果'
            : '当前组合未返回可用结果图，请稍后重试',
        )
        return
      }

      const failedCount = settledResults.filter(item => item.status === 'rejected').length
      if (failedCount > 0) {
        ElMessage.warning(`本次新增 ${newOutputCount} 张 SKU 图，其中 ${failedCount} 个组合失败`)
        return
      }

      ElMessage.success(`已生成 ${newOutputCount} 张 SKU 图`)
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '图片生成失败，请稍后重试')
    } finally {
      state.quickSkuBatchGenerating = false
      state.generating = hasQuickSkuGenerationInProgress(state)
      if (requestedGeneration) {
        refreshCredits()
      }
    }
  }

  return {
    canGenerate,
    canUnderstand,
    generateBatch,
    generateRow,
    getBatchCount,
    getInputAssets,
    getRemainingLoadingCount,
    handleAddRow,
    handleFieldImageQueued,
    handleFieldImageRemoved,
    handleFieldImageUploaded,
    handleReunderstand,
    handleRemoveRow,
    handleUpdateCell,
    hasGenerationInProgress: hasQuickSkuGenerationInProgress,
    resolveOutputCount,
  }
}

function resolveOption(option) {
  return typeof option === 'function' ? option() : option
}

function resolveCallback(callback) {
  return typeof callback === 'function' ? callback : noop
}
