import { createRouter, createWebHistory } from 'vue-router'

// 静态路由（无需权限，始终注册）
export const constantRoutes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: '登录', hidden: true },
  },
  {
    path: '/404',
    name: '404',
    component: () => import('@/views/error/404.vue'),
    meta: { title: '404', hidden: true },
  },
  {
    path: '/',
    redirect: '/image/studio',
  },
  // 通配符 - 必须放最后
  {
    path: '/:pathMatch(.*)*',
    redirect: '/404',
    meta: { hidden: true },
  },
]

// 动态路由由登录后从后端拉取菜单数据，通过 addRoute 动态注册
// 见 src/store/auth.js → getUserInfoAction()

const router = createRouter({
  history: createWebHistory(),
  routes:  constantRoutes,
  scrollBehavior: () => ({ top: 0 }),
})

export default router
