// src/api/subAccount.js
import request from '@/utils/request'

// ── 管理员接口 ─────────────────────────────────────────────────────────────────

export function adminListSubAccounts(mainUserId) {
  return request({ url: '/v1/admin/sub-accounts', method: 'get', params: { mainUserId } })
}

export function adminCreateSubAccount(data) {
  return request({ url: '/v1/admin/sub-accounts', method: 'post', data })
}

export function adminUpdateSubAccount(id, data) {
  return request({ url: `/v1/admin/sub-accounts/${id}`, method: 'put', data })
}

export function adminDeleteSubAccount(id) {
  return request({ url: `/v1/admin/sub-accounts/${id}`, method: 'delete' })
}

// ── 用户（主账号）接口 ─────────────────────────────────────────────────────────

export function listMySubAccounts() {
  return request({ url: '/v1/user/sub-accounts', method: 'get' })
}

export function createMySubAccount(data) {
  return request({ url: '/v1/user/sub-accounts', method: 'post', data })
}

export function updateMySubAccount(id, data) {
  return request({ url: `/v1/user/sub-accounts/${id}`, method: 'put', data })
}

export function deleteMySubAccount(id) {
  return request({ url: `/v1/user/sub-accounts/${id}`, method: 'delete' })
}
