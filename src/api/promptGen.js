// src/api/promptGen.js
import { useAuthStore } from '@/store/auth'

const BASE_URL = '/api'

function getAuthHeaders() {
  const authStore = useAuthStore()
  const headers = {}
  if (authStore.token) {
    headers['Authorization'] = `Bearer ${authStore.token}`
  }
  if (authStore.userInfo?.id) {
    headers['X-User-Id'] = authStore.userInfo.id
  }
  return headers
}

/**
 * 上传图片，让 AI 理解内容并生成提示词
 * @param {{ file: File, presetId?: number }} params
 */
export async function generatePromptFromImage({ file, presetId }) {
  const form = new FormData()
  form.append('image', file)
  if (presetId) form.append('presetId', presetId)

  const res = await fetch(`${BASE_URL}/v1/imagen/understand`, {
    method:  'POST',
    headers: getAuthHeaders(),
    body:    form,
  })
  const json = await res.json()
  if (!json.success) throw new Error(json.message)
  return json.data  // { prompt, tags, description }
}
