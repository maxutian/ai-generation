const BASE_URL = '/api'

export async function generatePromptFromImage({ file, style = 'detailed' }) {
  const form = new FormData()
  form.append('image', file)
  form.append('style', style)

  const res = await fetch(`${BASE_URL}/v1/imagen/understand`, {
    method: 'POST',
    body: form,
  })
  const json = await res.json()
  if (!json.success) throw new Error(json.message)
  return json.data  // { prompt, tags, description }
}