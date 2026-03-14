// src/store/tabs.js
import { defineStore } from 'pinia'
import { markRaw } from 'vue'

// 固定标签（不可关闭）
const HOME_TAB = {
  path:  '/dashboard',
  name:  'Dashboard',
  title: '数据看板',
  fixed: true,
}

export const useTabsStore = defineStore('tabs', {
  state: () => ({
    // 已打开的标签列表
    tabs: [{ ...HOME_TAB }],
    // 当前激活的标签 path
    activeTab: '/dashboard',
    // keep-alive 缓存的组件名列表
    cachedViews: ['Dashboard'],
  }),

  actions: {
    // 添加标签（路由跳转时调用）
    addTab(route) {
      const { path, name, meta } = route
      // 已存在则只切换激活
      if (this.tabs.some(t => t.path === path)) {
        this.activeTab = path
        return
      }
      this.tabs.push({
        path,
        name:  name || path,
        title: meta?.title || path,
        fixed: false,
      })
      this.activeTab = path
      // 加入缓存
      if (name && !this.cachedViews.includes(name)) {
        this.cachedViews.push(name)
      }
    },

    // 关闭标签
    closeTab(path, router) {
      const idx = this.tabs.findIndex(t => t.path === path)
      if (idx === -1) return

      // 从缓存移除
      const tab = this.tabs[idx]
      this.cachedViews = this.cachedViews.filter(v => v !== tab.name)
      this.tabs.splice(idx, 1)

      // 如果关闭的是当前激活标签，跳转到相邻标签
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
      this.tabs = this.tabs.filter(t => t.fixed || t.path === path)
      this.cachedViews = this.tabs.map(t => t.name).filter(Boolean)
      this.activeTab = path
      router.push(path)
    },

    // 关闭所有（保留固定标签）
    closeAllTabs(router) {
      this.tabs = this.tabs.filter(t => t.fixed)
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
