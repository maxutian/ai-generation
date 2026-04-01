import request from '@/utils/request'

/**
 * 获取图片生成统计报表
 */
export function getImageStats({ startDate, endDate } = {}) {
  const params = {}
  if (startDate) params.startDate = startDate
  if (endDate)   params.endDate   = endDate
  return request({ url: '/v1/report/image-stats', method: 'get', params })
}

/**
 * 获取指定用户的生成记录详情（管理员）
 */
export function getUserDetail({ userId, page = 1, pageSize = 10, startDate, endDate } = {}) {
  const params = { userId, page, pageSize }
  if (startDate) params.startDate = startDate
  if (endDate)   params.endDate   = endDate
  return request({ url: '/v1/report/user-detail', method: 'get', params })
}
