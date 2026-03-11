// src/api/user.js
const mockUsers = Array.from({ length: 28 }, (_, i) => ({
  id: i + 1,
  username: `user${i + 1}`,
  nickname: `用户${i + 1}`,
  email: `user${i + 1}@example.com`,
  phone: `138${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
  role: ['admin', 'editor', 'viewer'][i % 3],
  status: i % 5 !== 0 ? 1 : 0,
  createTime: new Date(Date.now() - i * 86400000 * 3).toLocaleDateString(),
  avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=user${i + 1}`,
}))

export function getUserList(params) {
  const { page = 1, pageSize = 10, keyword = '', status } = params
  let list = [...mockUsers]
  if (keyword) list = list.filter(u => u.username.includes(keyword) || u.nickname.includes(keyword))
  if (status !== undefined && status !== '') list = list.filter(u => u.status === Number(status))
  const total = list.length
  const data = list.slice((page - 1) * pageSize, page * pageSize)
  return Promise.resolve({ code: 200, data: { list: data, total } })
}

export function createUser(data) {
  const newUser = { ...data, id: Date.now(), createTime: new Date().toLocaleDateString(), status: 1 }
  mockUsers.unshift(newUser)
  return Promise.resolve({ code: 200, data: newUser, message: '创建成功' })
}

export function updateUser(id, data) {
  const idx = mockUsers.findIndex(u => u.id === id)
  if (idx > -1) Object.assign(mockUsers[idx], data)
  return Promise.resolve({ code: 200, message: '更新成功' })
}

export function deleteUser(id) {
  const idx = mockUsers.findIndex(u => u.id === id)
  if (idx > -1) mockUsers.splice(idx, 1)
  return Promise.resolve({ code: 200, message: '删除成功' })
}

export function toggleUserStatus(id, status) {
  const user = mockUsers.find(u => u.id === id)
  if (user) user.status = status
  return Promise.resolve({ code: 200, message: '操作成功' })
}
