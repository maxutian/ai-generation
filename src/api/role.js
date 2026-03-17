// src/api/role.js
import request from '@/utils/request'

export function getRoleList() {
  return request({
    url:    '/v1/role/list',
    method: 'get',
  })
}

export function createRole(data) {
  return request({
    url:    '/v1/role',
    method: 'post',
    data,
  })
}

export function updateRole(id, data) {
  return request({
    url:    `/v1/role/${id}`,
    method: 'put',
    data,
  })
}

export function deleteRole(id) {
  return request({
    url:    `/v1/role/${id}`,
    method: 'delete',
  })
}
