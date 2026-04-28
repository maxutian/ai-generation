import { ref } from 'vue'

const identity = value => value

export function usePreflightImagePreview(options = {}) {
  const normalizePreviewImageList = typeof options.normalizePreviewImageList === 'function'
    ? options.normalizePreviewImageList
    : identity

  const previewVisible = ref(false)
  const previewUrlList = ref([])
  const previewIndex = ref(0)

  function openImagePreview(list, targetId) {
    const previewList = normalizePreviewImageList(list)
    if (!previewList.length) return

    previewUrlList.value = previewList.map(item => item.url)
    previewIndex.value = Math.max(
      previewList.findIndex(item => item.id === targetId),
      0,
    )
    previewVisible.value = true
  }

  function closeImagePreview() {
    previewVisible.value = false
  }

  return {
    closeImagePreview,
    openImagePreview,
    previewIndex,
    previewUrlList,
    previewVisible,
  }
}
