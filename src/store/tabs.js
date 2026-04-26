// src/store/tabs.js
import { defineStore } from 'pinia'

function buildCachedViews(tabs) {
  return Array.from(new Set(tabs.map(tab => tab.name).filter(Boolean)))
}

function resolveTabTitle(route) {
  const queryTitle = Array.isArray(route?.query?.tabTitle)
    ? route.query.tabTitle[0]
    : route?.query?.tabTitle

  return String(queryTitle || route?.meta?.title || route?.path || '').trim()
}

export const useTabsStore = defineStore('tabs', {
  state: () => ({
    tabs:        [],   // 已打开的标签列表（首页在 getUserInfoAction 后动态初始化）
    activeTab:   '',
    cachedViews: [],
  }),

  actions: {
    // 初始化固定首页标签（登录后由 auth store 调用，用该用户第一个有权限的菜单）
    initHomeTab({ path, name, title }) {
      const homeTab = { path, name, title, fixed: true }
      // 重置为只有首页标签（刷新或重新登录时复位）
      this.tabs        = [homeTab]
      this.activeTab   = path
      this.cachedViews = buildCachedViews(this.tabs)
    },

    // 添加标签（路由跳转时调用）
    addTab(route, from) {
      const { path, fullPath, name } = route
      const targetPath = fullPath || path
      const targetTitle = resolveTabTitle(route)
      const previousPath = from ? (from.fullPath || from.path) : ''
      // 已存在则只切换激活
      const existingTab = this.tabs.find(t => t.path === targetPath)
      if (existingTab) {
        if (targetTitle) {
          existingTab.title = targetTitle
        }
        existingTab.name = name || path
        this.activeTab = targetPath
        return
      }

      if (previousPath && path === from.path) {
        const previousTab = this.tabs.find(t => t.path === previousPath)
        if (previousTab) {
          previousTab.path = targetPath
          previousTab.name = name || path
          previousTab.title = targetTitle || previousTab.title
          this.activeTab = targetPath
          this.cachedViews = buildCachedViews(this.tabs)
          return
        }
      }

      this.tabs.push({
        path: targetPath,
        name:  name || path,
        title: targetTitle,
        fixed: false,
      })
      this.activeTab = targetPath
      if (name && !this.cachedViews.includes(name)) {
        this.cachedViews.push(name)
      }
    },

    // 关闭标签
    closeTab(path, router) {
      const idx = this.tabs.findIndex(t => t.path === path)
      if (idx === -1) return

      const tab = this.tabs[idx]
      this.tabs.splice(idx, 1)
      this.cachedViews = buildCachedViews(this.tabs)

      if (this.activeTab === path) {
        const next = this.tabs[idx] || this.tabs[idx - 1]
        if (next) {
          this.activeTab = next.path
          router.push(next.path)
        }
      }
    },

    // 关闭其他标签
    closeOtherTabs(path, router) {
      this.tabs        = this.tabs.filter(t => t.fixed || t.path === path)
      this.cachedViews = buildCachedViews(this.tabs)
      this.activeTab   = path
      router.push(path)
    },

    // 关闭所有（保留固定标签）
    closeAllTabs(router) {
      this.tabs        = this.tabs.filter(t => t.fixed)
      this.cachedViews = buildCachedViews(this.tabs)
      const home = this.tabs[0]
      if (home) {
        this.activeTab = home.path
        router.push(home.path)
      }
    },

    // 切换激活
    setActive(path) {
      this.activeTab = path
    },
  },
})
