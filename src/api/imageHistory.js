// src/api/imageHistory.js
import request from '@/utils/request'

/**
 * 获取生成历史列表
 * GET /api/v1/imagen/history
 *
 * @param {{ page?, pageSize?, startDate?, endDate?, model? }} params
 */
export function getImageHistory(params = {}) {
  return request({
    url:    '/v1/imagen/history',
    method: 'get',
    params: {
      page:           params.page           || 1,
      pageSize:       params.pageSize       || 10,
      startDate:      params.startDate      || undefined,
      endDate:        params.endDate        || undefined,
      model:          params.model          || undefined,
      targetUserId:   params.targetUserId   || undefined,
    },
  })
}
