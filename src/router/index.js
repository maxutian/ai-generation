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
    path: '/design/workflows/editor',
    component: () => import('@/layout/index.vue'),
    meta: { hidden: true },
    children: [
      {
        path: '',
        name: 'WorkflowEditorPage',
        component: () => import('@/views/design/workflows/editor.vue'),
        meta: { title: 'Workflow 编辑器', hidden: true },
      },
    ],
  },
  {
    path: '/design/workflows/marketplace',
    component: () => import('@/layout/index.vue'),
    meta: { hidden: true },
    children: [
      {
        path: '',
        name: 'WorkflowMarketplacePage',
        component: () => import('@/views/design/workflows/marketplace.vue'),
        meta: { title: '模板广场', hidden: true },
      },
    ],
  },
  {
    path: '/design/workflows/runtime/:id',
    component: () => import('@/layout/index.vue'),
    meta: { hidden: true },
    children: [
      {
        path: '',
        name: 'WorkflowRuntimePage',
        component: () => import('@/views/design/workflows/runtime.vue'),
        meta: { title: 'Workflow 运行时', hidden: true },
      },
    ],
  },
  {
    path: '/',
    redirect: '/image/studio',
  },
  // 通配符在动态路由注册完后由 store/auth.js 动态添加
  // 确保动态路由优先匹配，不会被通配符提前拦截
]

// 动态路由由登录后从后端拉取菜单数据，通过 addRoute 动态注册
// 见 src/store/auth.js → getUserInfoAction()

const router = createRouter({
  history: createWebHistory(),
  routes:  constantRoutes,
  scrollBehavior: () => ({ top: 0 }),
})

export default router
