import router from './router'
import NProgress from 'nprogress'
import { useAuthStore } from '@/store/auth'
import { useTabsStore } from '@/store/tabs'
import { ElMessage } from 'element-plus'

const whiteList = ['/login', '/404']

router.beforeEach(async (to, from, next) => {
  NProgress.start()

  const authStore = useAuthStore()

  if (authStore.token) {
    if (to.path === '/login') {
      // 已登录访问登录页，跳到首页
      const authStore = useAuthStore()
      next({ path: authStore.homePath || '/' })
      NProgress.done()
    } else {
      // 已有用户信息，直接放行
      if (authStore.userInfo) {
        next()
      } else {
        // 没有用户信息，重新获取（刷新后的情况）
        try {
          await authStore.getUserInfoAction()
          // 使用 replace 避免历史记录问题
          next({ ...to, replace: true })
        } catch (error) {
          // 获取用户信息失败，清除 token 重新登录
          authStore.resetState()
          ElMessage.error('登录已过期，请重新登录')
          next(`/login?redirect=${to.path}`)
          NProgress.done()
        }
      }
    }
  } else {
    if (whiteList.includes(to.path)) {
      next()
    } else {
      next(`/login?redirect=${to.path}`)
      NProgress.done()
    }
  }
})

router.afterEach((to, from) => {
  NProgress.done()
  // 不在白名单的页面才加标签
  if (!whiteList.includes(to.path) && to.meta?.title) {
    const tabsStore = useTabsStore()
    tabsStore.addTab(to, from)
  }
})
