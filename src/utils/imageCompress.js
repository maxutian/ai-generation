/**
 * 在浏览器端压缩图片，使用 Canvas 缩放并重新编码。
 *
 * 规则：
 *   - 原图小于 SIZE_THRESHOLD 字节 → 直接返回原文件，不处理
 *   - 否则将最长边缩至 MAX_DIMENSION，保持宽高比
 *   - 输出 JPEG，质量 JPEG_QUALITY
 *
 * @param {File} file  原始 File 对象
 * @returns {Promise<File>}  压缩后的 File（或原文件）
 */

const MAX_DIMENSION  = 1536   // px，Gemini 最优分辨率区间
const JPEG_QUALITY   = 0.85
const SIZE_THRESHOLD = 3 * 1024 * 1024  // 1 MB

export async function compressImage(file) {
  if (file.size <= SIZE_THRESHOLD) return file

  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    // 文件无法解码（损坏或格式不支持），返回原文件
    return file
  }

  const { width, height } = bitmap
  const scale   = Math.min(1, MAX_DIMENSION / Math.max(width, height))
  const targetW = Math.round(width  * scale)
  const targetH = Math.round(height * scale)

  const canvas = document.createElement('canvas')
  canvas.width  = targetW
  canvas.height = targetH
  canvas.getContext('2d').drawImage(bitmap, 0, 0, targetW, targetH)
  bitmap.close()

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        // toBlob 极少数情况下返回 null（内存不足等），回退到原文件
        resolve(blob ? new File([blob], file.name, { type: 'image/jpeg' }) : file)
      },
      'image/jpeg',
      JPEG_QUALITY,
    )
  })
}
