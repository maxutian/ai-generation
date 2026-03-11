// src/api/imageStudio.js
// 使用 Gemini 3 Pro Image 的多参考图片能力（最多14张）
// 文档：https://ai.google.dev/gemini-api/docs/image-generation#use-14-images
//
// 核心：直接调用 generateContent，把所有参考图 + prompt 一次性传入 contents[]
// 实时返回，无需轮询，彻底告别 Batch API 的漫长等待

import { GoogleGenAI } from '@google/genai'

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY || ''

// ── 可用模型 ──────────────────────────────────────────────────────────────────
export const IMAGE_MODELS = [
  {
    id:          'gemini-3.1-flash-image-preview',
    name:        'Nano Banana 2',
    desc:        '速度快 · 质量接近Pro · 有免费额度',
    speed:       '~5s',
    quality:     3,      // 1-3 星
    supportsRes: true,   // 支持分辨率选项
    tag:         '推荐',
  },
  {
    id:          'gemini-3-pro-image-preview',
    name:        'Nano Banana Pro',
    desc:        '最高质量 · 支持14张参考图 · 思考模式',
    speed:       '~10s',
    quality:     3,
    supportsRes: true,
    tag:         '最强',
  },
  {
    id:          'gemini-2.5-flash-image',
    name:        'Nano Banana',
    desc:        '极速低延迟 · 最低成本 · 仅1K分辨率',
    speed:       '~3s',
    quality:     2,
    supportsRes: false,  // 不支持分辨率/宽高比选项
    tag:         '极速',
  },
]

export const MAX_REFERENCE_IMAGES = 14
export const RESOLUTIONS   = ['1K', '2K', '4K']
export const ASPECT_RATIOS = ['1:1','3:4','4:3','9:16','16:9','3:2','2:3','4:5','5:4','21:9']

// ── 工具 ─────────────────────────────────────────────────────────────────────

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const [meta, base64] = reader.result.split(',')
      resolve({ base64, mimeType: meta.match(/:(.*?);/)[1] })
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function base64ToObjectUrl(base64, mimeType) {
  const bytes = atob(base64)
  const arr   = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i)
  return URL.createObjectURL(new Blob([arr], { type: mimeType }))
}

// ── 核心 API ──────────────────────────────────────────────────────────────────

/**
 * 传入最多14张参考图 + 提示词，直接 generateContent 实时返回
 *
 * @param {{ files, prompt, aspectRatio, resolution }}
 * @returns {Promise<{ images: Array<{id,url,mimeType,base64}>, description: string }>}
 */
export async function generateWithReferenceImages({ model, files, prompt, aspectRatio = '1:1', resolution = '1K' }) {
  if (!API_KEY) throw new Error('请在 .env 中配置 VITE_GEMINI_API_KEY')
  if (!prompt?.trim() && !files?.length) throw new Error('请输入提示词或上传参考图')
  if (files?.length > MAX_REFERENCE_IMAGES) throw new Error(`最多支持 ${MAX_REFERENCE_IMAGES} 张参考图`)

  const ai       = new GoogleGenAI({ apiKey: API_KEY })
  const modelId  = model || 'gemini-3.1-flash-image-preview'
  const modelDef = IMAGE_MODELS.find(m => m.id === modelId)

  const imageDataList = files?.length
    ? await Promise.all(files.map(f => fileToBase64(f)))
    : []

  const textContent = prompt?.trim() || (
    imageDataList.length > 1
      ? `请基于这 ${imageDataList.length} 张参考图，生成一张风格统一的全新变体图片`
      : '请基于这张参考图，生成一张全新的风格变体'
  )

  const parts = [
    { text: textContent },
    ...imageDataList.map(({ base64, mimeType }) => ({
      inlineData: { mimeType, data: base64 }
    }))
  ]

  // gemini-2.5-flash-image 不支持 imageConfig
  const imageConfig = modelDef?.supportsRes
    ? { aspectRatio, imageSize: resolution }
    : undefined

  const response = await ai.models.generateContent({
    model: modelId,
    contents: [{ role: 'user', parts }],
    config: {
      responseModalities: ['TEXT', 'IMAGE'],
      ...(imageConfig ? { imageConfig } : {}),
    },
  })

  const resultParts = response.candidates?.[0]?.content?.parts || []

  const images = resultParts
    .filter(p => p.inlineData?.data && !p.thought)
    .map((p, i) => ({
      id:       `result-${Date.now()}-${i}`,
      url:      base64ToObjectUrl(p.inlineData.data, p.inlineData.mimeType),
      mimeType: p.inlineData.mimeType,
      base64:   p.inlineData.data,
    }))

  const description = resultParts
    .filter(p => p.text && !p.thought)
    .map(p => p.text).join('')

  return { images, description }
}

/**
 * 并发生成 count 张，每完成一张立即触发回调（流式展示效果）
 */
export async function generateMultiple({ model, files, prompt, aspectRatio, resolution, count = 1, onOneFinished }) {
  const tasks = Array.from({ length: count }, (_, i) =>
    generateWithReferenceImages({ model, files, prompt, aspectRatio, resolution })
      .then(result => { onOneFinished?.(result, i); return result })
  )
  return Promise.allSettled(tasks)
}

export function downloadImage(img) {
  const ext = img.mimeType?.split('/')[1] || 'png'
  const a   = document.createElement('a')
  a.href     = `data:${img.mimeType};base64,${img.base64}`
  a.download = `gemini-gen-${img.id}.${ext}`
  a.click()
}
