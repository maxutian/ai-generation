import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * 页面间图片生成参数传递（promptGen → studio，history → studio）。
 *
 * 使用方：
 *   - 来源页在跳转前调用 set()
 *   - studio 在 onMounted / onActivated 调用 consume()，取完即清空
 */
export const useImageTransferStore = defineStore('imageTransfer', () => {
  const files       = ref([])   // [{ raw: File, name: string, preview: string }]
  const prompt      = ref('')
  const model       = ref('')
  const aspectRatio = ref('')
  const resolution  = ref('')

  function set(payload) {
    files.value       = payload.files       ?? []
    prompt.value      = payload.prompt      ?? ''
    model.value       = payload.model       ?? ''
    aspectRatio.value = payload.aspectRatio ?? ''
    resolution.value  = payload.resolution  ?? ''
  }

  function consume() {
    const data = {
      files:       files.value,
      prompt:      prompt.value,
      model:       model.value,
      aspectRatio: aspectRatio.value,
      resolution:  resolution.value,
    }
    files.value       = []
    prompt.value      = ''
    model.value       = ''
    aspectRatio.value = ''
    resolution.value  = ''
    return data
  }

  return { files, prompt, model, aspectRatio, resolution, set, consume }
})
