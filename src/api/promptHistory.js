// src/api/promptHistory.js
import request from '@/utils/request'

/**
 * 查询提示词生成历史
 * GET /api/v1/prompt-history/list
 *
 * @param {{ page?, pageSize?, startDate?, endDate? }} params
 */
export function getPromptHistory(params = {}) {
  return request({
    url:    '/v1/prompt-history/list',
    method: 'get',
    params: {
      page:         params.page         || 1,
      pageSize:     params.pageSize     || 10,
      startDate:    params.startDate    || undefined,
      endDate:      params.endDate      || undefined,
      targetUserId: params.targetUserId || undefined,
    },
  })
}
