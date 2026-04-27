import { defineStore } from 'pinia'
import { login, logout, getUserInfo } from '@/api/auth'
import { getUserMenu } from '@/api/menu'
import { getBalance } from '@/api/credits'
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
  'design/workflows/editor': () => import('@/views/design/workflows/editor.vue'),
  'design/workflows/marketplace': () => import('@/views/design/workflows/marketplace.vue'),
  'design/workflows/runtime': () => import('@/views/design/workflows/runtime.vue'),
  'prompt/history':     () => import('@/views/prompt/history.vue'),
  'prompt/preset':      () => import('@/views/prompt/preset.vue'),
  'design/styleLaunch': () => import('@/views/design/styleLaunch.vue'),
  'design/productShot': () => import('@/views/design/productShot.vue'),
  'design/detailAssistant': () => import('@/views/design/detailAssistant.vue'),
  'system/menu':        () => import('@/views/system/menu.vue'),
  'credit/balance':     () => import('@/views/credit/balance.vue'),
  'credit/admin':       () => import('@/views/credit/admin.vue'),
  'credit/admin-mobile': () => import('@/views/credit/admin-mobile.vue'),
  'report/imageStats':  () => import('@/views/report/imageStats.vue'),
  'monitor/apiMonitorList': () => import('@/views/monitor/ApiMonitorList.vue'),
  'user/subAccountList':      () => import('@/views/user/SubAccountList.vue'),
  'profile/subAccountManage': () => import('@/views/profile/SubAccountManage.vue'),
}

// 需要命中 keep-alive 的页面，路由名需与组件名保持一致
const componentRouteNameMap = {
  'dashboard/index': 'Dashboard',
  'user/list': 'UserList',
  'user/profile': 'UserProfile',
  'role/list': 'RoleList',
  'role/permission': 'Permission',
  'product/list': 'ProductList',
  'product/category': 'ProductCategory',
  'image/studio': 'ImageStudio',
  'image/history': 'ImageHistory',
  'image/promptGen': 'PromptGen',
  'design/workflows/editor': 'WorkflowEditorPage',
  'design/workflows/marketplace': 'WorkflowMarketplacePage',
  'design/workflows/runtime': 'WorkflowRuntimePage',
  'prompt/history': 'PromptHistory',
  'prompt/preset': 'PromptPreset',
  'design/styleLaunch': 'DesignStyleLaunch',
  'design/productShot': 'DesignProductShot',
  'design/detailAssistant': 'DesignDetailAssistant',
  'system/menu': 'SystemMenu',
  'credit/balance': 'CreditBalance',
  'credit/admin': 'CreditAdmin',
  'credit/admin-mobile': 'CreditAdminMobile',
  'report/imageStats': 'ImageStatsReport',
}

function resolveRouteName(route) {
  if (componentRouteNameMap[route.component]) {
    return componentRouteNameMap[route.component]
  }
  return route.name || route.path.replace(/\//g, '_').replace(/^_/, '')
}

/** 从菜单树里取第一个叶子节点的 path */
function getFirstLeafPath(menus) {
  for (const menu of menus) {
    if (menu.children?.length) {
      const found = getFirstLeafPath(menu.children)
      if (found) return found
    } else if (menu.path) {
      return menu.path
    }
  }
  return null
}

/** 从菜单树里取第一个叶子节点完整信息 */
function findFirstLeafMenu(menus) {
  for (const menu of menus) {
    if (menu.children?.length) {
      const found = findFirstLeafMenu(menu.children)
      if (found) return found
    } else if (menu.path) {
      return menu
    }
  }
  return null
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token:    localStorage.getItem('admin_token') || '',
    userInfo: null,
    roles:    [],
    menus:    [],      // 后端返回的菜单树，侧边栏渲染用
    routes:   [],      // 后端返回的路由列表，addRoute 用
    homePath: '',      // 当前用户首页路径（第一个有权限的叶子菜单）
    credits:  0,       // 积分余额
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
      this.menus  = menus
      this.routes = routes

      // 3. 获取积分余额
      try {
        const creditRes = await getBalance()
        this.credits = creditRes.data?.balance ?? 0
      } catch (e) {
        this.credits = 0
      }

      // 4. 取第一个叶子菜单路径作为首页
      this.homePath = getFirstLeafPath(menus) || '/404'

      // 5. 动态注册路由
      const children = routes
        .filter(route => componentMap[route.component])
        .map(route => ({
          path:      route.path,
          name:      resolveRouteName(route),
          component: componentMap[route.component],
          meta:      {
            title: route.title,
            hidden: route.hidden,
            viewKey: route.component,
            cacheKey: route.component === 'design/workflows/runtime' ? 'fullPath' : 'path',
          },
        }))

      if (children.length > 0) {
        router.addRoute({
          path:      '/',
          component: () => import('@/layout/index.vue'),
          children,
        })
      }

      // 6. 通配符在所有动态路由注册完后再加
      router.addRoute({
        path:     '/:pathMatch(.*)*',
        redirect: '/404',
        meta:     { hidden: true },
      })

      // 7. 初始化固定首页标签（动态，用该用户实际有权限的第一个菜单）
      const homeMenu  = findFirstLeafMenu(menus)
      const homeRoute = routes.find(r => r.path === this.homePath)
      const { useTabsStore } = await import('@/store/tabs')
      const tabsStore = useTabsStore()
      tabsStore.initHomeTab({
        path:  this.homePath,
        name:  homeRoute ? resolveRouteName(homeRoute) : '',
        title: homeMenu?.title || '首页',
        viewKey: homeRoute?.component || '',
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
        this.homePath = ''
        this.credits  = 0
        localStorage.removeItem('admin_token')
        location.href = '/login'
      }
    },

    // 刷新积分余额
    async refreshCredits() {
      try {
        const res = await getBalance()
        this.credits = res.data?.balance ?? 0
      } catch (e) {
        // ignore
      }
    },

    // 重置状态
    resetState() {
      this.token    = ''
      this.userInfo = null
      this.roles    = []
      this.menus    = []
      this.routes   = []
      this.homePath = ''
      this.credits  = 0
      localStorage.removeItem('admin_token')
    },
  },
})
