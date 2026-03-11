// src/api/role.js
const mockRoles = [
  {
    id: 1, name: '超级管理员', code: 'admin', description: '拥有所有权限',
    permissions: ['dashboard', 'user:list', 'user:create', 'user:edit', 'user:delete', 'role:list', 'role:edit', 'product:list', 'product:create', 'product:edit', 'product:delete'],
    userCount: 1, createTime: '2024-01-01',
  },
  {
    id: 2, name: '内容编辑', code: 'editor', description: '可管理商品内容',
    permissions: ['dashboard', 'user:profile', 'product:list', 'product:create', 'product:edit'],
    userCount: 5, createTime: '2024-01-10',
  },
  {
    id: 3, name: '只读用户', code: 'viewer', description: '仅查看权限',
    permissions: ['dashboard'],
    userCount: 12, createTime: '2024-02-01',
  },
]

export const allPermissions = [
  { id: 'dashboard', label: '数据看板', group: '看板' },
  { id: 'user:list', label: '用户列表', group: '用户管理' },
  { id: 'user:profile', label: '个人信息', group: '用户管理' },
  { id: 'user:create', label: '新增用户', group: '用户管理' },
  { id: 'user:edit', label: '编辑用户', group: '用户管理' },
  { id: 'user:delete', label: '删除用户', group: '用户管理' },
  { id: 'role:list', label: '角色列表', group: '权限管理' },
  { id: 'role:edit', label: '角色编辑', group: '权限管理' },
  { id: 'product:list', label: '商品列表', group: '商品管理' },
  { id: 'product:create', label: '新增商品', group: '商品管理' },
  { id: 'product:edit', label: '编辑商品', group: '商品管理' },
  { id: 'product:delete', label: '删除商品', group: '商品管理' },
]

export function getRoleList() {
  return Promise.resolve({ code: 200, data: mockRoles })
}

export function createRole(data) {
  const item = { ...data, id: Date.now(), userCount: 0, createTime: new Date().toLocaleDateString() }
  mockRoles.push(item)
  return Promise.resolve({ code: 200, data: item, message: '创建成功' })
}

export function updateRole(id, data) {
  const idx = mockRoles.findIndex(r => r.id === id)
  if (idx > -1) Object.assign(mockRoles[idx], data)
  return Promise.resolve({ code: 200, message: '更新成功' })
}

export function deleteRole(id) {
  const idx = mockRoles.findIndex(r => r.id === id)
  if (idx > -1) mockRoles.splice(idx, 1)
  return Promise.resolve({ code: 200, message: '删除成功' })
}
