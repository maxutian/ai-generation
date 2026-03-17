import { defineStore } from 'pinia'
import { login, logout, getUserInfo } from '@/api/auth'
import { getUserMenu } from '@/api/menu'
import { constantRoutes } from '@/router'
import router from '@/router'

// 所有页面组件的映射表，供动态 addRoute 使用
const componentMap = {
  'dashboard/index':    () => import('@/views/dashboard/index.vue'),
  'user/list':          () => import('@/views/user/list.vue'),
  'user/profile':       () => import('@/views/user/profile.vue'),
  'role/list':          () => import('@/views/role/list.vue'),
  'role/permission':    () => import('@/views/role/permission.vue'),
  'product/list':       () => import('@/views/product/list.vue'),
  'product/category':   () => import('@/views/product/category.vue'),
  'image/studio':       () => import('@/views/image/studio.vue'),
  'image/history':      () => import('@/views/image/history.vue'),
  'image/promptGen':    () => import('@/views/image/promptGen.vue'),
  'prompt/history':     () => import('@/views/prompt/history.vue'),
  'prompt/preset':      () => import('@/views/prompt/preset.vue'),
  'system/menu':        () => import('@/views/system/menu.vue'),
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token:    localStorage.getItem('admin_token') || '',
    userInfo: null,
    roles:    [],
    menus:    [],    // 后端返回的菜单树，侧边栏渲染用
    routes:   [],    // 后端返回的路由列表，addRoute 用
  }),

  getters: {
    isLoggedIn: state => !!state.token,
    username:   state => state.userInfo?.username || '',
    avatar:     state => state.userInfo?.avatar   || '',
  },

  actions: {
    // 登录
    async loginAction(loginForm) {
      const { username, password } = loginForm
      const res = await login({ username: username.trim(), password })
      this.token = res.data.token
      localStorage.setItem('admin_token', res.data.token)
    },

    // 获取用户信息 + 菜单 + 动态路由
    async getUserInfoAction() {
      // 1. 获取用户基本信息和角色
      const infoRes = await getUserInfo()
      const { user, roles } = infoRes.data
      this.userInfo = user
      this.roles    = roles

      // 2. 从后端拉取菜单和路由
      const menuRes = await getUserMenu()
      const { menus, routes } = menuRes.data
      this.menus  = menus   // 侧边栏用
      this.routes = routes  // addRoute 用

      // 3. 动态注册路由，全部挂到同一个 layout 父路由下
      const children = routes
        .filter(route => componentMap[route.component])
        .map(route => ({
          path:      route.path,
          name:      route.name || route.path.replace(/\//g, '_').replace(/^_/, ''),
          component: componentMap[route.component],
          meta:      { title: route.title, hidden: route.hidden },
        }))

      if (children.length > 0) {
        router.addRoute({
          path:      '/',
          component: () => import('@/layout/index.vue'),
          children,
        })
      }

      // 通配符必须在所有动态路由注册完之后再加
      // 确保刷新时动态路由能正确匹配，不会被通配符提前拦截跳 404
      router.addRoute({
        path:     '/:pathMatch(.*)*',
        redirect: '/404',
        meta:     { hidden: true },
      })
    },

    // 登出
    async logoutAction() {
      try { await logout() } finally {
        this.token    = ''
        this.userInfo = null
        this.roles    = []
        this.menus    = []
        this.routes   = []
        localStorage.removeItem('admin_token')
        location.href = '/login'
      }
    },

    // 重置状态
    resetState() {
      this.token    = ''
      this.userInfo = null
      this.roles    = []
      this.menus    = []
      this.routes   = []
      localStorage.removeItem('admin_token')
    },
  },
})
