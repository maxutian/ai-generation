<template>
  <el-container class="layout-wrapper">
    <!-- 侧边栏 -->
    <el-aside :width="isCollapse ? '64px' : '220px'" class="sidebar">
      <!-- Logo -->
      <div class="logo" :class="{ collapsed: isCollapse }">
        <el-icon class="logo-icon"><Monitor /></el-icon>
        <span v-if="!isCollapse" class="logo-text">Admin System</span>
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
  background: #1e293b;
  transition: width 0.3s;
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
  border-bottom: 1px solid #334155;
  white-space: nowrap;
  overflow: hidden;
}

.logo.collapsed {
  padding: 0;
  justify-content: center;
}

.logo-icon {
  font-size: 24px;
  color: #60a5fa;
  flex-shrink: 0;
}

.logo-text {
  font-size: 16px;
  font-weight: 700;
  color: #f1f5f9;
  letter-spacing: 0.5px;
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
  height: 60px !important;
  background: #fff;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.08);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.collapse-btn {
  font-size: 20px;
  cursor: pointer;
  color: #64748b;
  padding: 4px;
  border-radius: 4px;
  transition: all 0.2s;
}
.collapse-btn:hover {
  color: #3b82f6;
  background: #eff6ff;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.header-icon {
  font-size: 18px;
  cursor: pointer;
  color: #64748b;
  padding: 6px;
  border-radius: 6px;
  transition: all 0.2s;
}
.header-icon:hover {
  color: #3b82f6;
  background: #eff6ff;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background 0.2s;
}
.user-info:hover {
  background: #f1f5f9;
}

.username {
  font-size: 14px;
  color: #374151;
  font-weight: 500;
}

.credit-badge {
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  padding: 4px 10px;
  border-radius: 20px;
  background: #fef3c7;
  color: #d97706;
  font-size: 13px;
  font-weight: 600;
  transition: background 0.2s;
}
.credit-badge:hover {
  background: #fde68a;
}

.main-content {
  background: #f8fafc;
  overflow-y: auto;
  padding: 0;
  height: 100%;
}
</style>
