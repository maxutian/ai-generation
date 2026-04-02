<template>
  <el-container class="layout-wrapper">
    <!-- 侧边栏 -->
    <el-aside :width="isCollapse ? '64px' : '220px'" class="sidebar">
      <!-- Logo -->
      <div class="logo" :class="{ collapsed: isCollapse }">
        <svg class="logo-svg" width="28" height="28" viewBox="0 0 36 36" fill="none">
          <rect width="36" height="36" rx="9" fill="url(#sidebarLogoGrad)"/>
          <path d="M18 8 L26 14 L26 22 L18 28 L10 22 L10 14 Z" stroke="white" stroke-width="1.5" fill="none" stroke-linejoin="round"/>
          <circle cx="18" cy="18" r="3" fill="white"/>
          <path d="M18 8 L18 15" stroke="white" stroke-width="1.5"/>
          <path d="M18 21 L18 28" stroke="white" stroke-width="1.5"/>
          <path d="M10 14 L16.2 17.5" stroke="white" stroke-width="1.5"/>
          <path d="M19.8 18.5 L26 22" stroke="white" stroke-width="1.5"/>
          <path d="M10 22 L16.2 18.5" stroke="white" stroke-width="1.5"/>
          <path d="M19.8 17.5 L26 14" stroke="white" stroke-width="1.5"/>
          <defs>
            <linearGradient id="sidebarLogoGrad" x1="0" y1="0" x2="36" y2="36">
              <stop offset="0%" stop-color="#3b82f6"/>
              <stop offset="100%" stop-color="#6366f1"/>
            </linearGradient>
          </defs>
        </svg>
        <span v-if="!isCollapse" class="logo-text">AI Studio</span>
      </div>

      <!-- 菜单（从后端动态获取） -->
      <el-menu
        :default-active="activeMenu"
        :collapse="isCollapse"
        :collapse-transition="false"
        background-color="#1e293b"
        text-color="#94a3b8"
        active-text-color="#60a5fa"
        router
        class="sidebar-menu"
      >
        <template v-for="menu in authStore.menus" :key="menu.id">

          <!-- 无子菜单（叶子节点） -->
          <el-menu-item
            v-if="!menu.children || menu.children.length === 0"
            :index="menu.path"
          >
            <el-icon><component :is="menu.icon" /></el-icon>
            <template #title>{{ menu.title }}</template>
          </el-menu-item>

          <!-- 只有一个子菜单（直接展示，不折叠） -->
          <el-menu-item
            v-else-if="menu.children.length === 1"
            :index="menu.children[0].path"
          >
            <el-icon><component :is="menu.children[0].icon || menu.icon" /></el-icon>
            <template #title>{{ menu.children[0].title }}</template>
          </el-menu-item>

          <!-- 多个子菜单（折叠组） -->
          <el-sub-menu v-else :index="String(menu.id)">
            <template #title>
              <el-icon><component :is="menu.icon" /></el-icon>
              <span>{{ menu.title }}</span>
            </template>
            <el-menu-item
              v-for="child in menu.children"
              :key="child.id"
              :index="child.path"
            >
              <el-icon><component :is="child.icon" /></el-icon>
              <template #title>{{ child.title }}</template>
            </el-menu-item>
          </el-sub-menu>

        </template>
      </el-menu>
    </el-aside>

    <el-container class="main-container">
      <!-- 顶部导航 -->
      <el-header class="header">
        <div class="header-left">
          <el-icon class="collapse-btn" @click="toggleCollapse">
            <Fold v-if="!isCollapse" />
            <Expand v-else />
          </el-icon>
          <!-- 面包屑 -->
          <el-breadcrumb separator="/">
            <el-breadcrumb-item
              v-for="item in breadcrumbs"
              :key="item.path"
              :to="item.path"
            >
              {{ item.title }}
            </el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <div class="header-right">
          <!-- 积分余额 -->
          <el-tooltip content="我的积分">
            <div class="credit-badge" @click="router.push('/credit/balance')">
              <el-icon><Coin /></el-icon>
              <span>{{ authStore.credits }}</span>
            </div>
          </el-tooltip>

          <!-- 全屏 -->
          <el-tooltip content="全屏">
            <el-icon class="header-icon" @click="toggleFullScreen"><FullScreen /></el-icon>
          </el-tooltip>

          <!-- 用户下拉 -->
          <el-dropdown @command="handleCommand">
            <div class="user-info">
              <el-avatar :src="authStore.avatar" :size="32" />
              <span class="username">{{ authStore.userInfo?.nickname }}</span>
              <el-icon><ArrowDown /></el-icon>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">
                  <el-icon><User /></el-icon> 个人信息
                </el-dropdown-item>
                <el-dropdown-item divided command="logout">
                  <el-icon><SwitchButton /></el-icon> 退出登录
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <!-- 标签栏 -->
      <TabsBar />

      <!-- 主内容区 -->
      <el-main class="main-content">
        <router-view v-slot="{ Component, route }">
          <keep-alive :include="tabsStore.cachedViews">
            <component :is="Component" :key="route.path" />
          </keep-alive>
        </router-view>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useTabsStore } from '@/store/tabs'
import { ElMessageBox } from 'element-plus'
import TabsBar from '@/components/TabsBar.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const tabsStore = useTabsStore()

const isCollapse = ref(false)

// 当前激活菜单
const activeMenu = computed(() => route.path)

// 面包屑：从后端菜单树中找到当前路径的层级
const breadcrumbs = computed(() => {
  const result = []
  const findPath = (menus, path) => {
    for (const menu of menus) {
      if (menu.path === path) {
        result.push({ title: menu.title, path: menu.path })
        return true
      }
      if (menu.children?.length) {
        if (findPath(menu.children, path)) {
          result.unshift({ title: menu.title, path: menu.path })
          return true
        }
      }
    }
    return false
  }
  findPath(authStore.menus, route.path)
  return result
})

const toggleCollapse = () => {
  isCollapse.value = !isCollapse.value
}

const toggleFullScreen = () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen()
  } else {
    document.exitFullscreen()
  }
}

const handleCommand = async (cmd) => {
  if (cmd === 'logout') {
    await ElMessageBox.confirm('确定要退出登录吗？', '提示', { type: 'warning' })
    authStore.logoutAction()
  } else if (cmd === 'profile') {
    router.push('/user/profile')
  }
}
</script>

<style scoped>
.layout-wrapper {
  height: 100vh;
  overflow: hidden;
}

.sidebar {
  background: var(--sidebar-bg);
  transition: width var(--transition-slow);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.logo {
  height: 60px;
  display: flex;
  align-items: center;
  padding: 0 20px;
  gap: 10px;
  border-bottom: 1px solid var(--sidebar-border);
  white-space: nowrap;
  overflow: hidden;
  flex-shrink: 0;
}

.logo.collapsed {
  padding: 0;
  justify-content: center;
}

.logo-svg {
  flex-shrink: 0;
  display: block;
}

.logo-text {
  font-size: 15px;
  font-weight: 700;
  color: #f1f5f9;
  letter-spacing: 0.3px;
  font-family: var(--font-sans);
}

.sidebar-menu {
  flex: 1;
  border-right: none;
  overflow-y: auto;
  overflow-x: hidden;
}

.main-container {
  overflow: hidden;
}

.header {
  height: var(--header-height) !important;
  background: var(--header-bg);
  border-bottom: 1px solid var(--header-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  box-shadow: var(--header-shadow);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.collapse-btn {
  font-size: 20px;
  cursor: pointer;
  color: var(--text-muted);
  padding: 4px;
  border-radius: var(--radius-sm);
  transition: all var(--transition-base);
}
.collapse-btn:hover {
  color: var(--brand-primary);
  background: var(--brand-primary-light);
}

.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.header-icon {
  font-size: 18px;
  cursor: pointer;
  color: var(--text-muted);
  padding: 6px;
  border-radius: var(--radius-md);
  transition: all var(--transition-base);
}
.header-icon:hover {
  color: var(--brand-primary);
  background: var(--brand-primary-light);
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: var(--radius-md);
  transition: background var(--transition-base);
}
.user-info:hover {
  background: var(--card-border);
}

.username {
  font-size: 14px;
  color: var(--text-secondary);
  font-weight: 500;
}

.credit-badge {
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  padding: 4px 10px;
  border-radius: 20px;
  background: var(--credit-bg);
  color: var(--credit-color);
  font-size: 13px;
  font-weight: 600;
  font-family: var(--font-mono);
  transition: background var(--transition-base);
}
.credit-badge:hover {
  background: #fde68a;
}

.main-content {
  background: var(--page-bg);
  overflow-y: auto;
  padding: 0;
  height: 100%;
}
</style>
