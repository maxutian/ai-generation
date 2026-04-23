import { uploadRefImagesToOss } from '@/api/imageStudio'
import { compressImage } from '@/utils/imageCompress'

function buildManualResultImageId(prefix = 'manual-result') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export async function createManualResultImage(uploadFile, { idPrefix = 'manual-result' } = {}) {
  if (!uploadFile?.raw) return null

  const raw = await compressImage(uploadFile.raw)
  const [ossPath] = await uploadRefImagesToOss([raw])

  return {
    id: buildManualResultImageId(idPrefix),
    url: URL.createObjectURL(raw),
    ossPath: ossPath || null,
    mimeType: raw.type || uploadFile.raw.type || 'image/jpeg',
    description: '手动上传',
    variantIndex: null,
    isManualUpload: true,
  }
}
