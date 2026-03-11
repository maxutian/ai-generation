import { defineStore } from 'pinia'
import { login, logout, getUserInfo } from '@/api/auth'
import { asyncRoutes, constantRoutes } from '@/router'
import router from '@/router'

// 根据角色过滤路由
function filterAsyncRoutes(routes, roles) {
  const res = []
  routes.forEach(route => {
    const tmp = { ...route }
    if (hasPermission(roles, tmp)) {
      if (tmp.children) {
        tmp.children = filterAsyncRoutes(tmp.children, roles)
      }
      res.push(tmp)
    }
  })
  return res
}

function hasPermission(roles, route) {
  if (route.meta && route.meta.roles) {
    return roles.some(role => route.meta.roles.includes(role))
  }
  return true
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem('admin_token') || '',
    userInfo: null,
    roles: [],
    addedRoutes: [],
    menus: [],
  }),

  getters: {
    isLoggedIn: state => !!state.token,
    username: state => state.userInfo?.username || '',
    avatar: state => state.userInfo?.avatar || '',
  },

  actions: {
    // 登录
    async loginAction(loginForm) {
      const { username, password } = loginForm
      const res = await login({ username: username.trim(), password })
      this.token = res.data.token
      localStorage.setItem('admin_token', res.data.token)
    },

    // 获取用户信息并生成动态路由
    async getUserInfoAction() {
      const res = await getUserInfo()
      const { user, roles } = res.data
      this.userInfo = user
      this.roles = roles

      // 根据角色过滤路由
      const accessedRoutes = filterAsyncRoutes(asyncRoutes, roles)
      this.addedRoutes = accessedRoutes
      this.menus = this._buildMenus([...constantRoutes, ...accessedRoutes])

      // 动态添加路由
      accessedRoutes.forEach(route => {
        router.addRoute(route)
      })

      return accessedRoutes
    },

    // 构建菜单树（过滤 hidden）
    _buildMenus(routes) {
      return routes.filter(r => !r.meta?.hidden).map(r => ({
        ...r,
        children: r.children ? this._buildMenus(r.children) : [],
      }))
    },

    // 登出
    async logoutAction() {
      try {
        await logout()
      } finally {
        this.token = ''
        this.userInfo = null
        this.roles = []
        this.addedRoutes = []
        localStorage.removeItem('admin_token')
        // 重置路由
        location.href = '/login'
      }
    },

    // 重置状态
    resetState() {
      this.token = ''
      this.userInfo = null
      this.roles = []
      this.addedRoutes = []
      localStorage.removeItem('admin_token')
    },
  },
})
