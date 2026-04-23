import request from '@/utils/request'

/**
 * 查询 API 监控日志
 * @param {Object} params
 * @param {number} params.page    页码（从 0 开始）
 * @param {number} params.size    每页条数
 * @param {string} [params.channel] 渠道筛选
 * @param {boolean} [params.success] 成功/失败筛选
 */
export function getMonitorLogs({ page = 0, size = 20, channel, success } = {}) {
  const params = { page, size }
  if (channel !== undefined && channel !== '') params.channel = channel
  if (success !== undefined && success !== '') params.success = success
  return request({ url: '/v1/monitor/logs', method: 'get', params })
}
