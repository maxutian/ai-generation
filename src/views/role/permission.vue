<template>
  <div class="page-container">
    <el-card shadow="never">
      <template #header>
        <span class="card-title">菜单权限配置</span>
      </template>
      <el-row :gutter="20">
        <el-col :span="6">
          <div class="role-list-panel">
            <p class="panel-title">选择角色</p>
            <div
              v-for="role in roles"
              :key="role.id"
              class="role-item"
              :class="{ active: selectedRole?.id === role.id }"
              @click="selectRole(role)"
            >
              <el-tag :type="role.code === 'admin' ? 'danger' : 'info'" size="small">{{ role.code }}</el-tag>
              <span>{{ role.name }}</span>
            </div>
          </div>
        </el-col>
        <el-col :span="18">
          <div v-if="selectedRole">
            <div class="perm-header">
              <span>正在配置：<b>{{ selectedRole.name }}</b> 的权限</span>
              <el-button type="primary" size="small" @click="savePerms">保存配置</el-button>
            </div>
            <el-divider />
            <el-tree
              ref="treeRef"
              :data="permTree"
              show-checkbox
              node-key="id"
              :default-checked-keys="checkedPerms"
              :props="{ label: 'label', children: 'children' }"
              check-strictly
            />
          </div>
          <el-empty v-else description="请先选择左侧角色" />
        </el-col>
      </el-row>
    </el-card>
  </div>
</template>

<script setup>
defineOptions({ name: 'Permission' })
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { getRoleList, updateRole, allPermissions } from '@/api/role'

const roles = ref([])
const selectedRole = ref(null)
const checkedPerms = ref([])
const treeRef = ref()

// 构建树形权限
const permTree = allPermissions.reduce((acc, p) => {
  let group = acc.find(g => g.label === p.group)
  if (!group) {
    group = { id: `group_${p.group}`, label: p.group, children: [] }
    acc.push(group)
  }
  group.children.push({ id: p.id, label: p.label })
  return acc
}, [])

const loadRoles = async () => {
  const res = await getRoleList()
  roles.value = res.data
}

const selectRole = (role) => {
  selectedRole.value = role
  checkedPerms.value = role.permissions || []
  setTimeout(() => {
    treeRef.value?.setCheckedKeys(checkedPerms.value)
  }, 50)
}

const savePerms = async () => {
  const perms = treeRef.value.getCheckedKeys().filter(k => !String(k).startsWith('group_'))
  await updateRole(selectedRole.value.id, { permissions: perms })
  selectedRole.value.permissions = perms
  ElMessage.success('权限配置已保存')
}

onMounted(loadRoles)
</script>

<style scoped>
.panel-title { font-weight: 600; color: #64748b; font-size: 12px; text-transform: uppercase; margin-bottom: 12px; }
.role-list-panel { border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; }
.role-item {
  display: flex; align-items: center; gap: 10px; padding: 10px 12px;
  border-radius: 6px; cursor: pointer; transition: all 0.2s; margin-bottom: 4px;
}
.role-item:hover { background: #f1f5f9; }
.role-item.active { background: #eff6ff; color: #3b82f6; }
.perm-header { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; }
</style>
