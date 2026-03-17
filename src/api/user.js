// src/api/user.js
import request from '@/utils/request'

export function getUserList(params) {
  return request({
    url:    '/v1/user/list',
    method: 'get',
    params: {
      keyword:  params.keyword  || undefined,
      page:     params.page     || 1,
      pageSize: params.pageSize || 10,
    },
  })
}

export function createUser(data) {
  return request({
    url:    '/v1/user',
    method: 'post',
    data,
  })
}

export function updateUser(id, data) {
  return request({
    url:    `/v1/user/${id}`,
    method: 'put',
    data,
  })
}

export function deleteUser(id) {
  return request({
    url:    `/v1/user/${id}`,
    method: 'delete',
  })
}

export function toggleUserStatus(id, status) {
  return request({
    url:    `/v1/user/${id}/status`,
    method: 'put',
    data:   { status },
  })
}

export function resetPassword(id, password) {
  return request({
    url:    `/v1/user/${id}/password`,
    method: 'put',
    data:   { password },
  })
}
