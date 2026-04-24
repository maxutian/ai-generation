// src/api/imageStudio.js
// 调用自建后端 AI Admin Backend（Spring Boot + Google Gemini API）
// 后端接口：POST /api/v1/imagen/generate（multipart/form-data，统一入口）

import { useAuthStore } from '@/store/auth'
import { TASK_BATCH_SIZE } from '@/store/generateQueue'

export const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

// 获取通用请求头（token + 用户ID）
export function getAuthHeaders() {
  const authStore = useAuthStore()
  const headers = {}
  if (authStore.token) {
    headers['Authorization'] = `Bearer ${authStore.token}`
  }
  return headers
}

// ── 可用模型 ─────────────────────────────────────────────────────────────────
export const IMAGE_MODELS = [
  {
    id:          'poloai:gemini-3.1-flash-image-preview',
    name:        'Nano Banana 2 基础版',
    desc:        '基础版',
    speed:       '~60s',
    quality:     3,
    supportsRes: true,
    tag:         '基础',
  },
  {
    id:          'poloai-h:gemini-3.1-flash-image-preview',
    name:        'Nano Banana 2 稳定版',
    desc:        '稳定',
    speed:       '~30s',
    quality:     3,
    supportsRes: true,
    tag:         '稳定',
  },
  {
    id:          'gemini-3.1-flash-image-preview',
    name:        'Nano Banana 2 直连版',
    desc:        '直连',
    speed:       '~20s',
    quality:     3,
    supportsRes: true,
    tag:         '直连',
  },
  {
    id:          'comfly:gemini-3.1-flash-image-preview',
    name:        'Nano Banana 2 实验室',
    desc:        '实验室代理',
    speed:       '~25s',
    quality:     3,
    supportsRes: true,
    tag:         '实验室',
    lab:         true,
  },
  {
    id:          'gpt-image-2-c',
    name:        'GPT Image 2',
    desc:        '最新生图模型',
    speed:       '~60s',
    quality:     3,
    supportsRes: false,
    tag:         '上新',
  },
  // 以下模型暂时禁用，后端保留支持
  // {
  //   id:          'gemini-3-pro-image-preview',
  //   name:        'Nano Banana Pro',
  //   desc:        '最高质量 · 支持14张参考图',
  //   speed:       '~10s',
  //   quality:     3,
  //   supportsRes: true,
  //   tag:         '最强',
  // },
  // {
  //   id:          'gemini-2.5-flash-image',
  //   name:        'Nano Banana',
  //   desc:        '极速低延迟 · 最低成本',
  //   speed:       '~3s',
  //   quality:     2,
  //   supportsRes: false,
  //   tag:         '极速',
  // },
  // {
  //   id:          'seedream-5-lite',
  //   name:        'Seedream 5 Lite',
  //   desc:        '即梦5.0轻量版 · 构图角度准确',
  //   speed:       '~10s',
  //   quality:     3,
  //   supportsRes: false,
  //   tag:         '构图',
  // },
  // {
  //   id:          'two-stage',
  //   name:        'Seedream + Banana',
  //   desc:        'Seedream 构图 · Gemini 背景 · 两阶段专业生成',
  //   speed:       '~20s',
  //   quality:     3,
  //   supportsRes: true,
  //   tag:         '专业',
  // },
]

export const MAX_REFERENCE_IMAGES = 14
export const RESOLUTIONS   = ['1K', '2K', '4K']
export const ASPECT_RATIOS = ['1:1','3:4','4:3','9:16','16:9','3:2','2:3','4:5','5:4','21:9']

// ── 工具 ─────────────────────────────────────────────────────────────────────

async function handleResponse(res) {
  const json = await res.json()
  if (!res.ok || !json.success) {
    throw new Error(json.message || `请求失败（${res.status}）`)
  }
  return json.data
}

function parseImageResults(images = []) {
  return images.map(img => ({
    id:             `result-${Date.now()}-${img.index}`,
    url:            img.ossUrl || img.dataUrl,
    ossPath:        img.ossPath        || null,
    thoughtSignature: img.thoughtSignature || null,  // 多轮编辑必须原样带回
    mimeType:       img.mimeType,
    base64:         img.base64Data,
  }))
}

// ── 核心 API ──────────────────────────────────────────────────────────────────

// 轮询间隔（ms）和最长等待时间（ms）
const POLL_INTERVAL = 3000
const POLL_TIMEOUT  = 5 * 60 * 1000  // 5 分钟

/**
 * 取消任务（通知后端退款，结合前端 abort 一起使用）
 */
export async function cancelTask(taskId) {
  const res = await fetch(`${BASE_URL}/v1/imagen/task/${taskId}/cancel`, {
    method:  'POST',
    headers: getAuthHeaders(),
  })
  // 忽略后端错误（任务可能刚好完成），前端 abort 已经足够
  return res.ok
}

/**
 * 提交生图任务，立即返回 taskId
 */
export async function submitTask(form) {
  const res = await fetch(`${BASE_URL}/v1/imagen/generate`, {
    method:  'POST',
    headers: getAuthHeaders(),
    body:    form,
  })
  const json = await res.json()
  if (!res.ok || !json.success) {
    throw new Error(json.message || `提交失败（${res.status}）`)
  }
  return json.data.taskId
}

/**
 * 轮询任务状态直到 COMPLETED / FAILED / 超时 / 被中止
 * @param {string}      taskId
 * @param {AbortSignal} [signal]  传入后可随时中止轮询
 */
export async function pollTaskStatus(taskId, signal) {
  const deadline = Date.now() + POLL_TIMEOUT
  while (Date.now() < deadline) {
    if (signal?.aborted) throw new DOMException('polling aborted', 'AbortError')
    await new Promise(r => setTimeout(r, POLL_INTERVAL))
    if (signal?.aborted) throw new DOMException('polling aborted', 'AbortError')

    const res  = await fetch(`${BASE_URL}/v1/imagen/task/${taskId}?_t=${Date.now()}`, {
      headers: getAuthHeaders(),
      signal,
      cache: 'no-store',
    })
    const json = await res.json()
    if (!res.ok || !json.success) throw new Error(json.message || '查询任务状态失败')

    const { status, data, error } = json.data
    if (status === 'COMPLETED')  return data
    if (status === 'FAILED')     throw new Error(error || '生图任务失败')
    if (status === 'CANCELLED')  throw new DOMException('polling aborted', 'AbortError')
    // PENDING / PROCESSING → 继续轮询
  }
  throw new Error('任务等待超时，请稍后在历史记录中查看结果')
}

/**
 * 将参考图直传到 OSS，返回 OSS 路径列表（绕过后端，解决中国用户上传慢问题）
 */
export async function uploadRefImagesToOss(files) {
  // 1. 获取预签名 PUT URL
  const fileInfos = files.map(f => ({
    filename: f.name,
    mimeType: f.type || 'image/jpeg',
  }))
  const presignRes = await fetch(`${BASE_URL}/v1/oss/presign-upload`, {
    method:  'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body:    JSON.stringify(fileInfos),
  })
  const presignJson = await presignRes.json()
  if (!presignRes.ok || !presignJson.success) {
    throw new Error(presignJson.message || '获取上传地址失败')
  }
  const uploadInfos = presignJson.data  // [{ ossPath, uploadUrl }]

  // 2. 并发直传 OSS（PUT 请求，不经过后端）
  await Promise.all(files.map((file, i) =>
    fetch(uploadInfos[i].uploadUrl, {
      method:  'PUT',
      headers: { 'Content-Type': file.type || 'image/jpeg' },
      body:    file,
    }).then(r => {
      if (!r.ok) throw new Error(`上传第 ${i + 1} 张参考图失败（${r.status}）`)
    })
  ))

  return uploadInfos.map(u => u.ossPath)
}

export async function uploadRefImageToOss(file) {
  if (!file) {
    throw new Error('缺少待上传图片')
  }

  const [ossPath] = await uploadRefImagesToOss([file])
  if (!ossPath) {
    throw new Error('上传图片失败')
  }

  return ossPath
}

/**
 * 生成图片（统一入口，与原版 generateWithReferenceImages 接口完全兼容）
 * 有参考图走图生图，无参考图走文生图
 *
 * @param {Object}  params
 * @param {string}  [params.model]
 * @param {File[]}  [params.files]           - 参考图（0~14张）
 * @param {string}  params.prompt
 * @param {string}  [params.aspectRatio='1:1']
 * @param {string}  [params.resolution='1K']
 */
export async function generateWithReferenceImages({
  model,
  files,
  ossRefPaths,   // 预上传好的 OSS 路径，有则跳过上传（同一批任务只上传一次）
  prompt,
  aspectRatio = '1:1',
  resolution  = '1K',
  signal,        // AbortSignal，外部可随时中止轮询（页面卸载时使用）
} = {}) {
  if (!prompt?.trim() && !files?.length && !ossRefPaths?.length) throw new Error('请输入提示词或上传参考图')

  const form = new FormData()

  if (ossRefPaths?.length) {
    ossRefPaths.forEach(p => form.append('ossRefPaths', p))
  } else if (files?.length) {
    if (files.length > MAX_REFERENCE_IMAGES) throw new Error(`最多支持 ${MAX_REFERENCE_IMAGES} 张参考图`)
    const paths = await uploadRefImagesToOss(files)
    paths.forEach(p => form.append('ossRefPaths', p))
  }

  if (prompt?.trim())  form.append('prompt', prompt.trim())
  if (model)           form.append('model', model)
  form.append('aspectRatio', aspectRatio)
  form.append('resolution',  resolution)

  // 1. 提交任务，立即拿到 taskId
  const taskId = await submitTask(form)

  // 2. 轮询直到完成（对外表现与之前一致：返回 { images, description, model, count }）
  const data = await pollTaskStatus(taskId, signal)
  return {
    images:      parseImageResults(data.images),
    description: data.description || '',
    model:       data.model,
    count:       data.count,
  }
}

/**
 * 限并发地生成 count 张，每完成一张立即触发回调（流式展示效果）。
 * 并发数跟随 TASK_BATCH_SIZE，保证批次内所有请求同时发出。
 * `prompt` 支持传字符串，或传函数并接收当前任务序号：
 *   ({ index, zeroBasedIndex, count }) => string
 */
const MAX_CONCURRENT = TASK_BATCH_SIZE

export async function generateMultiple({
  model, files, ossRefPaths = [], prompt, aspectRatio, resolution, count = 1, onOneFinished,
} = {}) {
  // 参考图只上传一次，后续所有请求复用同一批 ossRefPaths
  const uploadedOssRefPaths = files?.length ? await uploadRefImagesToOss(files) : []
  const finalOssRefPaths = [...ossRefPaths, ...uploadedOssRefPaths]

  const results  = []
  const queue    = Array.from({ length: count }, (_, i) => i)
  let   finished = 0

  async function runNext() {
    if (!queue.length) return
    const i = queue.shift()
    const taskMeta = {
      index: i + 1,
      zeroBasedIndex: i,
      count,
    }
    const taskPrompt = typeof prompt === 'function'
      ? prompt(taskMeta)
      : prompt
    const settled = await generateWithReferenceImages({
      model,
      ossRefPaths: finalOssRefPaths,
      prompt: taskPrompt,
      aspectRatio,
      resolution,
    })
      .then(result => {
        onOneFinished?.(result, finished++, taskMeta)
        return { status: 'fulfilled', value: result }
      })
      .catch(reason => ({ status: 'rejected', reason }))
    results.push(settled)
    await runNext()
  }

  // 启动最多 MAX_CONCURRENT 个并发 worker
  await Promise.all(
    Array.from({ length: Math.min(MAX_CONCURRENT, count) }, runNext)
  )

  // 全部失败时向上抛出第一个错误（如积分不足），让调用方能感知
  if (results.length > 0 && results.every(r => r.status === 'rejected')) {
    throw results[0].reason
  }

  return results
}

/**
 * 下载图片到本地
 */
export function downloadImage(img) {
  const ext = img.mimeType?.split('/')[1] || 'png'
  const a   = document.createElement('a')
  a.href     = img.url
  a.download = `gemini-gen-${img.id}.${ext}`
  a.click()
}

/**
 * 多轮图片编辑
 * @param {Object}   params
 * @param {Array}    params.history      - 历史 turns [{role, text?, ossPath?, mimeType?}]
 * @param {string}   params.prompt       - 本轮编辑指令
 * @param {string}   [params.model]
 * @param {string}   [params.aspectRatio]
 * @param {string}   [params.resolution]
 */
export async function editImage({ history, prompt, model, aspectRatio = '1:1', resolution = '1K', files } = {}) {
  if (!prompt?.trim()) throw new Error('请输入编辑指令')

  let ossRefPaths = []
  if (files?.length) {
    ossRefPaths = await uploadRefImagesToOss(files)
  }

  const res = await fetch(`${BASE_URL}/v1/imagen/edit`, {
    method:  'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body:    JSON.stringify({ history, prompt, model, aspectRatio, resolution, ossRefPaths }),
  })

  const data = await handleResponse(res)
  return {
    images:      parseImageResults(data.images),
    description: data.description || '',
    model:       data.model,
  }
}
