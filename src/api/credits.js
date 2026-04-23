import request from '@/utils/request'

// ── 用户接口 ──────────────────────────────────────────────────────────────────

export function getBalance() {
  return request({ url: '/v1/credit/balance', method: 'get' })
}

export function getTransactions(params = {}) {
  return request({
    url: '/v1/credit/transactions',
    method: 'get',
    params: {
      page:           params.page           || 1,
      pageSize:       params.pageSize       || 10,
      subAccountId:   params.subAccountId != null ? params.subAccountId : undefined,
    },
  })
}

export function getPriceConfig() {
  return request({ url: '/v1/credit/price-config', method: 'get' })
}

// ── 管理员接口 ─────────────────────────────────────────────────────────────────

export function adminRecharge(data) {
  return request({ url: '/v1/credit/admin/recharge', method: 'post', data })
}

export function adminGetAllBalances() {
  return request({ url: '/v1/credit/admin/balances', method: 'get' })
}

export function adminAdjustCredits(data) {
  return request({ url: '/v1/credit/admin/adjust', method: 'post', data })
}

export function adminUpdatePriceConfig(id, data) {
  return request({ url: `/v1/credit/admin/price-config/${id}`, method: 'put', data })
}

export function adminGetAbnormalOperations() {
  return request({ url: '/v1/credit/admin/operations/abnormal', method: 'get' })
}

export function adminManualRefund(id) {
  return request({ url: `/v1/credit/admin/operations/${id}/refund`, method: 'post' })
}
