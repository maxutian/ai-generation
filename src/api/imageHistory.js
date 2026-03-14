// src/api/imageHistory.js
import request from '@/utils/request'

/**
 * 获取生成历史列表
 * GET /api/v1/imagen/history
 *
 * @param {{ page?: number, pageSize?: number, date?: string }} params
 * @returns {{ total: number, list: HistoryRecord[] }}
 */
export function getImageHistory(params = {}) {
  return request({
    url:    '/v1/imagen/history',
    method: 'get',
    params: {
      page:     params.page     || 1,
      pageSize: params.pageSize || 20,
      date:     params.date     || undefined,
    },
  })
}
