<template>
  <div class="page-container">
    <el-card shadow="never">
      <template #header>
        <span class="card-title">权限配置</span>
      </template>

      <el-row :gutter="24">

        <!-- 左侧：角色列表 -->
        <el-col :span="6">
          <div class="role-panel">
            <div class="panel-title">选择角色</div>
            <div v-loading="roleLoading" class="role-list">
              <div
                v-for="role in roles" :key="role.id"
                class="role-item"
                :class="{ active: selectedRole?.id === role.id }"
                @click="selectRole(role)"
              >
                <el-tag
                  :type="roleTagMap[role.code] || 'info'"
                  size="small"
                >{{ role.code }}</el-tag>
                <span class="role-name">{{ role.name }}</span>
              </div>
            </div>
          </div>
        </el-col>

        <!-- 右侧：菜单树勾选 -->
        <el-col :span="18">
          <div v-if="!selectedRole" class="empty-tip">
            <el-icon><Setting /></el-icon>
            <span>请先选择左侧角色</span>
          </div>

          <div v-else>
            <div class="perm-header">
              <div>
                <span>正在配置：</span>
                <b>{{ selectedRole.name }}</b>
                <el-tag size="small" type="info" style="margin-left:8px">
                  {{ selectedRole.code }}
                </el-tag>
              </div>
              <el-button
                type="primary" size="small"
                :loading="saving"
                @click="savePerms"
              >保存配置</el-button>
            </div>

            <el-divider />

            <div v-loading="menuLoading">
              <!-- 全选 -->
              <div class="check-all">
                <el-checkbox
                  v-model="checkAll"
                  :indeterminate="isIndeterminate"
                  @change="handleCheckAll"
                >全选</el-checkbox>
              </div>

              <!-- 菜单树 -->
              <div class="menu-tree">
                <div
                  v-for="menu in allMenuTree"
                  :key="menu.id"
                  class="menu-group"
                >
                  <!-- 一级菜单 -->
                  <div class="menu-group-title">
                    <el-checkbox
                      :model-value="isGroupChecked(menu)"
                      :indeterminate="isGroupIndeterminate(menu)"
                      @change="(val) => toggleGroup(menu, val)"
                    >
                      <el-icon style="vertical-align:middle;margin-right:4px">
                        <component :is="menu.icon" />
                      </el-icon>
                      {{ menu.title }}
                      <el-tag v-if="menu.hidden" size="small" type="warning" style="margin-left:6px">隐藏</el-tag>
                    </el-checkbox>
                  </div>

                  <!-- 子菜单 -->
                  <div v-if="menu.children?.length" class="menu-children">
                    <el-checkbox
                      v-for="child in menu.children"
                      :key="child.id"
                      :model-value="checkedIds.includes(child.id)"
                      @change="(val) => toggleOne(child.id, val)"
                    >
                      <el-icon style="vertical-align:middle;margin-right:4px">
                        <component :is="child.icon" />
                      </el-icon>
                      {{ child.title }}
                      <el-tag v-if="child.hidden" size="small" type="warning" style="margin-left:6px">隐藏</el-tag>
                    </el-checkbox>
                  </div>

                  <!-- 无子菜单的叶子节点 -->
                  <div v-else class="menu-children">
                    <el-checkbox
                      :model-value="checkedIds.includes(menu.id)"
                      @change="(val) => toggleOne(menu.id, val)"
                    >
                      单页菜单
                    </el-checkbox>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </el-col>
      </el-row>
    </el-card>
  </div>
</template>

<script setup>
defineOptions({ name: 'Permission' })
import { ref, computed, onMounted, onActivated } from 'vue'
import { ElMessage } from 'element-plus'
import { Setting } from '@element-plus/icons-vue'
import { getRoleList } from '@/api/role'
import { getMenuList, getRoleMenuIds, saveRoleMenus } from '@/api/menu'

// ── 状态 ──────────────────────────────────────────────────────────────────────
const roles        = ref([])
const allMenuTree  = ref([])
const selectedRole = ref(null)
const checkedIds   = ref([])
const roleLoading  = ref(false)
const menuLoading  = ref(false)
const saving       = ref(false)

const roleTagMap = { admin: 'danger', editor: 'warning', viewer: 'info' }

// 所有叶子菜单 ID（用于全选计算）
const allLeafIds = computed(() => {
  const ids = []
  const collect = (menus) => {
    menus.forEach(m => {
      if (m.children?.length) collect(m.children)
      else ids.push(m.id)
    })
  }
  collect(allMenuTree.value)
  return ids
})

const checkAll = computed(() =>
  allLeafIds.value.length > 0 &&
  allLeafIds.value.every(id => checkedIds.value.includes(id))
)
const isIndeterminate = computed(() =>
  allLeafIds.value.some(id => checkedIds.value.includes(id)) && !checkAll.value
)

// ── 加载 ──────────────────────────────────────────────────────────────────────
const loadRoles = async () => {
  roleLoading.value = true
  try {
    const res = await getRoleList()
    roles.value = res.data || []
  } finally {
    roleLoading.value = false
  }
}

const loadMenuTree = async () => {
  menuLoading.value = true
  try {
    const res = await getMenuList()
    allMenuTree.value = res.data || []
  } finally {
    menuLoading.value = false
  }
}

// ── 选择角色 → 加载已有权限 ───────────────────────────────────────────────────
const selectRole = async (role) => {
  selectedRole.value = role
  menuLoading.value  = true
  try {
    const res = await getRoleMenuIds(role.id)
    checkedIds.value = res.data || []
  } finally {
    menuLoading.value = false
  }
}

// ── 勾选逻辑 ─────────────────────────────────────────────────────────────────
const handleCheckAll = (val) => {
  checkedIds.value = val ? [...allLeafIds.value] : []
}

const isGroupChecked = (menu) => {
  const ids = getMenuLeafIds(menu)
  return ids.length > 0 && ids.every(id => checkedIds.value.includes(id))
}

const isGroupIndeterminate = (menu) => {
  const ids = getMenuLeafIds(menu)
  return ids.some(id => checkedIds.value.includes(id)) && !isGroupChecked(menu)
}

const toggleGroup = (menu, val) => {
  const ids = getMenuLeafIds(menu)
  if (val) {
    ids.forEach(id => { if (!checkedIds.value.includes(id)) checkedIds.value.push(id) })
  } else {
    checkedIds.value = checkedIds.value.filter(id => !ids.includes(id))
  }
}

const toggleOne = (id, val) => {
  if (val) {
    if (!checkedIds.value.includes(id)) checkedIds.value.push(id)
  } else {
    checkedIds.value = checkedIds.value.filter(i => i !== id)
  }
}

const getMenuLeafIds = (menu) => {
  if (!menu.children?.length) return [menu.id]
  return menu.children.map(c => c.id)
}

// ── 保存 ─────────────────────────────────────────────────────────────────────
const savePerms = async () => {
  if (!selectedRole.value) return
  saving.value = true
  try {
    // 同时保存父菜单 ID（目录节点），确保后端能构建完整菜单树
    const parentIds = allMenuTree.value
      .filter(m => m.children?.length &&
        m.children.some(c => checkedIds.value.includes(c.id)))
      .map(m => m.id)
    const allIds = [...new Set([...checkedIds.value, ...parentIds])]
    await saveRoleMenus(selectedRole.value.id, allIds)
    ElMessage.success('权限配置已保存')
  } finally {
    saving.value = false
  }
}

onMounted(() => { loadRoles(); loadMenuTree() })
onActivated(() => { loadMenuTree() })
</script>

<style scoped>
.card-title { font-size: 15px; font-weight: 600; }

/* 左侧角色面板 */
.role-panel { border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; }
.panel-title {
  padding: 12px 16px; background: #f8fafc;
  font-weight: 600; font-size: 13px; color: #374151;
  border-bottom: 1px solid #e5e7eb;
}
.role-list { padding: 8px 0; }
.role-item {
  display: flex; align-items: center; gap: 8px;
  padding: 10px 16px; cursor: pointer; transition: background .15s;
  font-size: 13px; color: #374151;
}
.role-item:hover  { background: #f1f5f9; }
.role-item.active { background: #eff6ff; color: #2563eb; }
.role-name { font-weight: 500; }

/* 右侧权限配置 */
.empty-tip {
  display: flex; align-items: center; justify-content: center;
  gap: 8px; height: 200px; color: #94a3b8; font-size: 14px;
}
.perm-header {
  display: flex; align-items: center;
  justify-content: space-between; margin-bottom: 4px;
  font-size: 14px; color: #374151;
}
.check-all { margin-bottom: 16px; }

/* 菜单树 */
.menu-tree { display: flex; flex-direction: column; gap: 12px; }
.menu-group {
  border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;
}
.menu-group-title {
  padding: 10px 16px; background: #f8fafc;
  border-bottom: 1px solid #e5e7eb;
  font-weight: 600;
}
.menu-children {
  padding: 12px 16px;
  display: flex; flex-wrap: wrap; gap: 8px 32px;
}
</style>
