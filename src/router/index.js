import { createRouter, createWebHistory } from 'vue-router'

// 静态路由（无需权限）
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
    redirect: '/dashboard',
  },
]

// 动态路由（根据角色权限动态添加）
export const asyncRoutes = [
  {
    path: '/dashboard',
    component: () => import('@/layout/index.vue'),
    children: [
      {
        path: '',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: '数据看板', icon: 'DataLine', roles: ['admin', 'editor', 'viewer'] },
      },
    ],
  },
  {
    path: '/user',
    component: () => import('@/layout/index.vue'),
    meta: { title: '用户管理', icon: 'UserFilled', roles: ['admin'] },
    children: [
      {
        path: 'list',
        name: 'UserList',
        component: () => import('@/views/user/list.vue'),
        meta: { title: '用户列表', icon: 'User', roles: ['admin'] },
      },
      {
        path: 'profile',
        name: 'UserProfile',
        component: () => import('@/views/user/profile.vue'),
        meta: { title: '个人信息', icon: 'Avatar', roles: ['admin', 'editor'] },
      },
    ],
  },
  {
    path: '/role',
    component: () => import('@/layout/index.vue'),
    meta: { title: '权限管理', icon: 'Lock', roles: ['admin'] },
    children: [
      {
        path: 'list',
        name: 'RoleList',
        component: () => import('@/views/role/list.vue'),
        meta: { title: '角色管理', icon: 'Avatar', roles: ['admin'] },
      },
      {
        path: 'permission',
        name: 'Permission',
        component: () => import('@/views/role/permission.vue'),
        meta: { title: '菜单权限', icon: 'Setting', roles: ['admin'] },
      },
    ],
  },
  {
    path: '/product',
    component: () => import('@/layout/index.vue'),
    meta: { title: '商品管理', icon: 'Goods', roles: ['admin', 'editor'] },
    children: [
      {
        path: 'list',
        name: 'ProductList',
        component: () => import('@/views/product/list.vue'),
        meta: { title: '商品列表', icon: 'List', roles: ['admin', 'editor'] },
      },
      {
        path: 'category',
        name: 'ProductCategory',
        component: () => import('@/views/product/category.vue'),
        meta: { title: '商品分类', icon: 'Menu', roles: ['admin', 'editor'] },
      },
    ],
  },
  {
    path: '/image',
    component: () => import('@/layout/index.vue'),
    meta: { title: 'AI 图片', icon: 'Picture', roles: ['admin', 'editor'] },
    children: [
      {
        path: 'studio',
        name: 'ImageStudio',
        component: () => import('@/views/image/studio.vue'),
        meta: { title: 'AI 图片工作台', icon: 'MagicStick', roles: ['admin', 'editor'] },
      },
      {
        path: 'history',
        name: 'ImageHistory',
        component: () => import('@/views/image/history.vue'),
        meta: { title: '生成历史', icon: 'Clock', roles: ['admin', 'editor'] },
      },
    ],
  },
  {
    path: '/prompt',
    component: () => import('@/layout/index.vue'),
    meta: { title: '提示词', icon: 'Opportunity', roles: ['admin', 'editor'] },
    children: [
      {
        path: 'promptGen',
        name: 'PromptGen',
        component: () => import('@/views/image/promptGen.vue'),
        meta: { title: '提示词生成', icon: 'Opportunity', roles: ['admin', 'editor'] },
      },
      {
        path: 'history',
        name: 'PromptHistory',
        component: () => import('@/views/prompt/history.vue'),
        meta: { title: '提示词历史', icon: 'Clock', roles: ['admin', 'editor'] },
      },
      {
        path: 'preset',
        name: 'PromptPreset',
        component: () => import('@/views/prompt/preset.vue'),
        meta: { title: '预设管理', icon: 'Setting', roles: ['admin', 'editor'] },
      },
    ],
  },
  // 通配符 - 必须放在最后
  {
    path: '/:pathMatch(.*)*',
    redirect: '/404',
    meta: { hidden: true },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes: constantRoutes,
  scrollBehavior: () => ({ top: 0 }),
})

export default router
