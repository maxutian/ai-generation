// src/api/auth.js
import request from '@/utils/request'

export function login({ username, password }) {
  return request({
    url:    '/v1/auth/login',
    method: 'post',
    data:   { username, password },
  })
}

export function getUserInfo() {
  return request({
    url:    '/v1/auth/userInfo',
    method: 'get',
  })
}

export function logout() {
  return request({
    url:    '/v1/auth/logout',
    method: 'post',
  })
}
