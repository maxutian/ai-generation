import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * 用于 promptGen → studio 的页面间图片 + 提示词传递。
 * 使用方：
 *   - promptGen 在跳转前调用 set()
 *   - studio 在 onMounted 调用 consume()，取完即清空
 */
export const useImageTransferStore = defineStore('imageTransfer', () => {
  const file   = ref(null)   // { raw: File, name: string, preview: string }
  const prompt = ref('')

  function set(payload) {
    file.value   = payload.file
    prompt.value = payload.prompt
  }

  function consume() {
    const data = { file: file.value, prompt: prompt.value }
    file.value   = null
    prompt.value = ''
    return data
  }

  return { file, prompt, set, consume }
})
