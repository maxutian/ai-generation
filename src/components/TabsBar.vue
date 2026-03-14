<template>
  <div class="tabs-bar">
    <div class="tabs-scroll">
      <div
        v-for="tab in tabsStore.tabs"
        :key="tab.path"
        class="tab-item"
        :class="{ active: tabsStore.activeTab === tab.path }"
        @click="handleClick(tab)"
        @contextmenu.prevent="showContextMenu($event, tab)"
      >
        <span class="tab-title">{{ tab.title }}</span>
        <el-icon
          v-if="!tab.fixed"
          class="tab-close"
          @click.stop="handleClose(tab)"
        ><Close /></el-icon>
      </div>
    </div>

    <!-- 右侧操作按钮 -->
    <div class="tabs-actions">
      <el-dropdown @command="handleAction">
        <el-icon class="action-icon"><ArrowDown /></el-icon>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="closeOther">关闭其他</el-dropdown-item>
            <el-dropdown-item command="closeAll">关闭全部</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>

    <!-- 右键菜单 -->
    <div
      v-if="contextMenu.visible"
      class="context-menu"
      :style="{ top: contextMenu.y + 'px', left: contextMenu.x + 'px' }"
    >
      <div class="context-item" @click="handleContextClose">关闭标签</div>
      <div class="context-item" @click="handleContextCloseOther">关闭其他</div>
      <div class="context-item" @click="handleContextCloseAll">关闭全部</div>
    </div>

    <!-- 点击空白关闭右键菜单 -->
    <div
      v-if="contextMenu.visible"
      class="context-mask"
      @click="contextMenu.visible = false"
    />
  </div>
</template>

<script setup>
import { reactive } from 'vue'
import { useRouter } from 'vue-router'
import { Close, ArrowDown } from '@element-plus/icons-vue'
import { useTabsStore } from '@/store/tabs'

const router     = useRouter()
const tabsStore  = useTabsStore()

// 右键菜单状态
const contextMenu = reactive({
  visible: false,
  x:       0,
  y:       0,
  tab:     null,
})

const handleClick = (tab) => {
  tabsStore.setActive(tab.path)
  router.push(tab.path)
}

const handleClose = (tab) => {
  tabsStore.closeTab(tab.path, router)
}

const handleAction = (cmd) => {
  if (cmd === 'closeOther') {
    tabsStore.closeOtherTabs(tabsStore.activeTab, router)
  } else if (cmd === 'closeAll') {
    tabsStore.closeAllTabs(router)
  }
}

// 右键菜单
const showContextMenu = (e, tab) => {
  contextMenu.visible = true
  contextMenu.x       = e.clientX
  contextMenu.y       = e.clientY
  contextMenu.tab     = tab
}

const handleContextClose = () => {
  if (contextMenu.tab && !contextMenu.tab.fixed) {
    tabsStore.closeTab(contextMenu.tab.path, router)
  }
  contextMenu.visible = false
}

const handleContextCloseOther = () => {
  tabsStore.closeOtherTabs(contextMenu.tab.path, router)
  contextMenu.visible = false
}

const handleContextCloseAll = () => {
  tabsStore.closeAllTabs(router)
  contextMenu.visible = false
}
</script>

<style scoped>
.tabs-bar {
  height: 40px;
  background: #fff;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  position: relative;
  flex-shrink: 0;
  padding-left: 8px;
  box-shadow: 0 1px 3px rgba(0,0,0,.05);
}

.tabs-scroll {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
}
.tabs-scroll::-webkit-scrollbar { display: none; }

.tab-item {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  font-size: 13px;
  color: #64748b;
  background: #f1f5f9;
  border: 1px solid transparent;
  transition: all .15s;
  user-select: none;
}
.tab-item:hover {
  color: #3b82f6;
  background: #eff6ff;
}
.tab-item.active {
  color: #3b82f6;
  background: #eff6ff;
  border-color: #bfdbfe;
  font-weight: 500;
}

.tab-title { line-height: 1; }

.tab-close {
  font-size: 11px;
  color: #94a3b8;
  border-radius: 50%;
  padding: 1px;
  transition: all .15s;
}
.tab-close:hover {
  color: #fff;
  background: #ef4444;
}

/* 右侧操作 */
.tabs-actions {
  padding: 0 10px;
  border-left: 1px solid #e5e7eb;
  height: 100%;
  display: flex;
  align-items: center;
}
.action-icon {
  font-size: 14px;
  color: #64748b;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: all .15s;
}
.action-icon:hover { color: #3b82f6; background: #eff6ff; }

/* 右键菜单 */
.context-menu {
  position: fixed;
  z-index: 9999;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0,0,0,.12);
  overflow: hidden;
  min-width: 120px;
}
.context-item {
  padding: 8px 16px;
  font-size: 13px;
  color: #374151;
  cursor: pointer;
  transition: background .15s;
}
.context-item:hover { background: #f1f5f9; color: #3b82f6; }
.context-mask {
  position: fixed;
  inset: 0;
  z-index: 9998;
}
</style>
