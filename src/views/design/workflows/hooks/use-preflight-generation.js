import { ElMessage } from 'element-plus'
import { generateMultiple } from '@/api/imageStudio'
import {
  isQuickSkuBuiltinModule,
  isTileSplitBuiltinModule,
} from '../builtin-preflight-modules'
import {
  buildGeneratedOutputImages,
  dedupeOssPaths,
  getInputFields,
  getModuleResultBadge,
} from '../utils/preflight-workbench-utils'
import {
  ensureWorkflowImageAssetsOnOss,
  renderWorkflowPromptTemplate,
} from '../utils/workflow-runtime-utils'

const noop = () => {}

export function usePreflightGeneration(options = {}) {
  const getModuleState = typeof options.getModuleState === 'function'
    ? options.getModuleState
    : (() => ({}))
  const hasSatisfiedDependencies = typeof options.hasSatisfiedDependencies === 'function'
    ? options.hasSatisfiedDependencies
    : (() => false)
  const getUnsatisfiedDependencyLabels = typeof options.getUnsatisfiedDependencyLabels === 'function'
    ? options.getUnsatisfiedDependencyLabels
    : (() => [])
  const hasBlockingUploadsForModule = typeof options.hasBlockingUploadsForModule === 'function'
    ? options.hasBlockingUploadsForModule
    : (() => false)
  const syncOutputSelection = resolveCallback(options.syncOutputSelection)
  const refreshCredits = resolveCallback(options.refreshCredits)
  const tileSplitPreflight = options.tileSplitPreflight || {}
  const quickSkuPreflight = options.quickSkuPreflight || {}

  const defaultStrategy = {
    resolveOutputCount(module) {
      return Math.max(1, Number(module?.generate?.count) || 1)
    },
    canGenerate(module) {
      return hasSatisfiedDependencies(module)
    },
    getGenerateButtonText(module) {
      return `生成${resolveOutputMaxItems(module)}张图片`
    },
    async generate(module) {
      if (!hasSatisfiedDependencies(module)) {
        const blockedLabels = getUnsatisfiedDependencyLabels(module)
        ElMessage.warning(
          blockedLabels.length
            ? `请先补齐依赖项：${blockedLabels.join('、')}`
            : '请先补齐当前模块依赖项',
        )
        return
      }

      const state = getModuleState(module.id)
      if (state.generating) return

      state.generating = true
      state.successCount = 0
      state.generateTarget = resolveOutputMaxItems(module)
      let requestedGeneration = false

      try {
        const renderedPrompt = renderWorkflowPromptTemplate({
          template: module.prompt?.template || '',
          bindings: module.bindings,
          modules: resolveOption(options.modules) || [],
          preflightRuntimeState: resolveOption(options.preflightRuntimeState) || {},
          fields: getInputFields(module),
          fieldValues: state.values,
        })

        const referenceAssets = renderedPrompt.imageReferences.flatMap(reference => reference.assets)
        const { ossPaths } = await ensureWorkflowImageAssetsOnOss(referenceAssets)
        const prompt = renderedPrompt.prompt.trim()
        const finalOssPaths = dedupeOssPaths(ossPaths)

        if (!prompt && !finalOssPaths.length) {
          ElMessage.warning('当前 Prompt 与参考图都为空，无法生成。')
          return
        }

        const previousOutputCount = state.outputImages.length
        requestedGeneration = true

        const settledResults = await generateMultiple({
          model: resolveOption(options.model) || undefined,
          prompt,
          ossRefPaths: finalOssPaths,
          aspectRatio: module.generate?.aspectRatio || '1:1',
          resolution: module.generate?.resolution || '1K',
          count: state.generateTarget,
          onOneFinished: ({ images, description }) => {
            state.successCount += 1

            const generatedImages = buildGeneratedOutputImages(
              module,
              Array.isArray(images) ? images : [],
              description || '',
              state.outputImages.length,
            )

            state.outputImages.push(...generatedImages)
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
    },
    getRemainingLoadingCount(module) {
      const state = getModuleState(module.id)
      if (!state.generating) return 0

      return Math.max((state.generateTarget || resolveOutputMaxItems(module)) - state.successCount, 0)
    },
    getResultBadge(module, image, index) {
      return getModuleResultBadge(module, image, index)
    },
  }

  const tileSplitStrategy = {
    resolveOutputCount(module) {
      return resolveMethod(tileSplitPreflight.resolveOutputCount, module, defaultStrategy.resolveOutputCount(module))
    },
    canGenerate(module) {
      return resolveMethod(tileSplitPreflight.canGenerate, module, false)
    },
    getGenerateButtonText(module, state = getModuleState(module.id)) {
      return resolveMethod(
        tileSplitPreflight.getGenerateButtonText,
        module,
        state,
        defaultStrategy.getGenerateButtonText(module),
      )
    },
    generate(module) {
      return callOptional(tileSplitPreflight.generateModule, module)
    },
    getRemainingLoadingCount(module) {
      return defaultStrategy.getRemainingLoadingCount(module)
    },
    getResultBadge(module, image, index) {
      return getModuleResultBadge(module, image, index)
    },
  }

  const quickSkuStrategy = {
    resolveOutputCount(module) {
      return resolveMethod(quickSkuPreflight.resolveOutputCount, module, defaultStrategy.resolveOutputCount(module))
    },
    canGenerate(module) {
      return resolveMethod(quickSkuPreflight.canGenerate, module, false)
    },
    getGenerateButtonText(module, state = getModuleState(module.id)) {
      if (state?.quickSkuUnderstanding) {
        return '识别平铺图颜色中'
      }

      const batchCount = Number(resolveMethod(quickSkuPreflight.getBatchCount, module, 0)) || 0
      return batchCount > 0 ? `一次性生成 ${batchCount} 种组合` : '一次性生成 SKU 图'
    },
    generate(module) {
      return callOptional(quickSkuPreflight.generateBatch, module)
    },
    getRemainingLoadingCount(module) {
      return resolveMethod(quickSkuPreflight.getRemainingLoadingCount, module, 0)
    },
    getResultBadge(module, image, index) {
      return getModuleResultBadge(module, image, index)
    },
  }

  function resolveStrategy(module) {
    if (isTileSplitBuiltinModule(module)) return tileSplitStrategy
    if (isQuickSkuBuiltinModule(module)) return quickSkuStrategy
    return defaultStrategy
  }

  function resolveOutputMaxItems(module) {
    return resolveStrategy(module).resolveOutputCount(module)
  }

  function canGenerateModule(module) {
    return resolveStrategy(module).canGenerate(module)
  }

  function getGenerateButtonText(module, generationOptions = {}) {
    if (!module) return ''

    const state = getModuleState(module.id)
    const blockingUploadCount = Math.max(0, Number(generationOptions.blockingUploadCount) || 0)

    if (state?.generating) {
      return `生成中 ${state.successCount} / ${state.generateTarget || resolveOutputMaxItems(module)}`
    }

    if (blockingUploadCount) {
      return `上传中 ${blockingUploadCount} 张图片`
    }

    return resolveStrategy(module).getGenerateButtonText(module, state)
  }

  function isGenerateDisabled(module, generationOptions = {}) {
    if (!module) return true
    if (Boolean(generationOptions.readonly)) return true
    if (!canGenerateModule(module)) return true
    if (Boolean(getModuleState(module.id)?.generating)) return true
    if ((Number(generationOptions.blockingUploadCount) || 0) > 0) return true
    return false
  }

  function getModuleRemainingLoadingCount(module) {
    if (!module) return 0
    return resolveStrategy(module).getRemainingLoadingCount(module)
  }

  function getResultBadge(module, image, index) {
    if (!module) return defaultStrategy.getResultBadge(module, image, index)
    return resolveStrategy(module).getResultBadge(module, image, index)
  }

  async function generateModule(module) {
    if (!module || resolveOption(options.readonly) || module.output.supportsGeneration === false) return

    if (hasBlockingUploadsForModule(module)) {
      ElMessage.warning('图片上传中，请等待上传完成后再生成')
      return
    }

    return resolveStrategy(module).generate(module)
  }

  function generateQuickSkuRow(module, rowId) {
    return callOptional(quickSkuPreflight.generateRow, module, rowId)
  }

  function generateQuickSkuBatch(module) {
    return callOptional(quickSkuPreflight.generateBatch, module)
  }

  function getQuickSkuBatchCount(module) {
    return resolveMethod(quickSkuPreflight.getBatchCount, module, 0)
  }

  function hasQuickSkuGenerationInProgress(state) {
    return resolveMethod(quickSkuPreflight.hasGenerationInProgress, state, false)
  }

  return {
    canGenerateModule,
    generateModule,
    generateQuickSkuBatch,
    generateQuickSkuRow,
    getGenerateButtonText,
    getModuleRemainingLoadingCount,
    getQuickSkuBatchCount,
    getResultBadge,
    hasQuickSkuGenerationInProgress,
    isGenerateDisabled,
    resolveOutputMaxItems,
  }
}

function resolveOption(option) {
  return typeof option === 'function' ? option() : option
}

function callOptional(method, ...args) {
  if (typeof method !== 'function') return undefined
  return method(...args)
}

function resolveMethod(method, ...args) {
  if (typeof method !== 'function') {
    return args[args.length - 1]
  }

  return method(...args.slice(0, -1))
}

function resolveCallback(callback) {
  return typeof callback === 'function' ? callback : noop
}
