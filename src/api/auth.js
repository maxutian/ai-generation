// src/api/auth.js
// 真实项目中替换为 request.js 的 axios 调用

// 模拟用户数据库
const mockUsers = [
  {
    id: 1,
    username: 'admin',
    password: '123456',
    nickname: '超级管理员',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=admin',
    roles: ['admin'],
    email: 'admin@example.com',
  },
  {
    id: 2,
    username: 'editor',
    password: '123456',
    nickname: '内容编辑',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=editor',
    roles: ['editor'],
    email: 'editor@example.com',
  },
  {
    id: 3,
    username: 'viewer',
    password: '123456',
    nickname: '只读用户',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=viewer',
    roles: ['viewer'],
    email: 'viewer@example.com',
  },
]

let currentUser = null

export function login({ username, password }) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const user = mockUsers.find(u => u.username === username && u.password === password)
      if (user) {
        currentUser = user
        resolve({
          code: 200,
          data: { token: `mock-token-${user.id}-${Date.now()}` },
          message: '登录成功',
        })
      } else {
        reject(new Error('用户名或密码错误'))
      }
    }, 500)
  })
}

export function getUserInfo() {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (currentUser) {
        resolve({
          code: 200,
          data: {
            user: {
              id: currentUser.id,
              username: currentUser.username,
              nickname: currentUser.nickname,
              avatar: currentUser.avatar,
              email: currentUser.email,
            },
            roles: currentUser.roles,
          },
        })
      } else {
        // 刷新后从 token 恢复（示例：默认 admin）
        const user = mockUsers[0]
        currentUser = user
        resolve({
          code: 200,
          data: {
            user: {
              id: user.id,
              username: user.username,
              nickname: user.nickname,
              avatar: user.avatar,
              email: user.email,
            },
            roles: user.roles,
          },
        })
      }
    }, 300)
  })
}

export function logout() {
  return new Promise(resolve => {
    currentUser = null
    setTimeout(() => resolve({ code: 200 }), 200)
  })
}
