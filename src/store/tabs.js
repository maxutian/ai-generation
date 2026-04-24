// src/store/tabs.js
import { defineStore } from 'pinia'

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
      this.cachedViews = name ? [name] : []
    },

    // 添加标签（路由跳转时调用）
    addTab(route) {
      const { path, fullPath, name, meta } = route
      const targetPath = fullPath || path
      // 已存在则只切换激活
      if (this.tabs.some(t => t.path === targetPath)) {
        this.activeTab = targetPath
        return
      }
      this.tabs.push({
        path: targetPath,
        name:  name || path,
        title: meta?.title || path,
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
      this.cachedViews = this.cachedViews.filter(v => v !== tab.name)
      this.tabs.splice(idx, 1)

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
      this.cachedViews = this.tabs.map(t => t.name).filter(Boolean)
      this.activeTab   = path
      router.push(path)
    },

    // 关闭所有（保留固定标签）
    closeAllTabs(router) {
      this.tabs        = this.tabs.filter(t => t.fixed)
      this.cachedViews = this.tabs.map(t => t.name).filter(Boolean)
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
