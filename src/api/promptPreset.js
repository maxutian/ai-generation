// src/api/promptPreset.js
import request from '@/utils/request'

/** 查询预设列表（系统内置 + 当前用户），支持关键词搜索 */
export function listPresets(keyword) {
  return request({
    url:    '/v1/preset/list',
    method: 'get',
    params: { keyword: keyword || undefined },
  })
}

/** 新增预设 */
export function createPreset(data) {
  return request({
    url:    '/v1/preset',
    method: 'post',
    data,
  })
}

/** 修改预设 */
export function updatePreset(id, data) {
  return request({
    url:    `/v1/preset/${id}`,
    method: 'put',
    data,
  })
}

/** 删除预设 */
export function deletePreset(id) {
  return request({
    url:    `/v1/preset/${id}`,
    method: 'delete',
  })
}
