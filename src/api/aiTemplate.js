import request from '@/utils/request'

export function listAiTemplates(type) {
  return request({
    url: '/v1/ai-template/list',
    method: 'get',
    params: {
      type: type || undefined,
    },
  })
}

export function getAiTemplate(id) {
  return request({
    url: `/v1/ai-template/${id}`,
    method: 'get',
  })
}

export function createAiTemplate(data) {
  return request({
    url: '/v1/ai-template',
    method: 'post',
    data,
  })
}

export function updateAiTemplate(id, data) {
  return request({
    url: `/v1/ai-template/${id}`,
    method: 'put',
    data,
  })
}

export function deleteAiTemplate(id) {
  return request({
    url: `/v1/ai-template/${id}`,
    method: 'delete',
  })
}
