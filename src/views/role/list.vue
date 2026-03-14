<template>
  <div class="page-container">
    <el-card shadow="never">
      <div class="search-bar">
        <el-button type="primary" :icon="Plus" @click="openDialog()">新增角色</el-button>
      </div>

      <el-table v-loading="loading" :data="roles" stripe>
        <el-table-column prop="name" label="角色名称" />
        <el-table-column prop="code" label="角色标识">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ row.code }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="描述" />
        <el-table-column prop="userCount" label="用户数" width="80" />
        <el-table-column prop="createTime" label="创建时间" width="130" />
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="openPermDialog(row)">权限配置</el-button>
            <el-button type="primary" link size="small" @click="openDialog(row)">编辑</el-button>
            <el-popconfirm title="确定删除该角色？" @confirm="handleDelete(row.id)">
              <template #reference>
                <el-button type="danger" link size="small" :disabled="row.code === 'admin'">删除</el-button>
              </template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 新增/编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑角色' : '新增角色'" width="440px" destroy-on-close>
      <el-form ref="formRef" :model="formData" :rules="rules" label-width="80px">
        <el-form-item label="角色名称" prop="name">
          <el-input v-model="formData.name" placeholder="请输入角色名称" />
        </el-form-item>
        <el-form-item label="角色标识" prop="code">
          <el-input v-model="formData.code" placeholder="英文标识，如 editor" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="formData.description" type="textarea" :rows="2" placeholder="请输入描述" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <!-- 权限配置弹窗 -->
    <el-dialog v-model="permDialogVisible" title="权限配置" width="500px" destroy-on-close>
      <div class="perm-section">
        <div v-for="(perms, group) in groupedPerms" :key="group" class="perm-group">
          <div class="perm-group-title">
            <el-checkbox
              :model-value="isGroupAllChecked(perms)"
              :indeterminate="isGroupIndeterminate(perms)"
              @change="toggleGroup(perms, $event)"
            >{{ group }}</el-checkbox>
          </div>
          <div class="perm-items">
            <el-checkbox
              v-for="p in perms"
              :key="p.id"
              v-model="currentPerms"
              :label="p.id"
            >{{ p.label }}</el-checkbox>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="permDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="savePermissions">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
defineOptions({ name: 'RoleList' })
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getRoleList, createRole, updateRole, deleteRole, allPermissions } from '@/api/role'

const loading = ref(false)
const roles = ref([])
const dialogVisible = ref(false)
const permDialogVisible = ref(false)
const isEdit = ref(false)
const formRef = ref()
let editId = null
let editingRole = null

const formData = reactive({ name: '', code: '', description: '' })
const rules = {
  name: [{ required: true, message: '请输入角色名称' }],
  code: [{ required: true, message: '请输入角色标识' }],
}

const currentPerms = ref([])

// 按分组整理权限
const groupedPerms = computed(() => {
  return allPermissions.reduce((acc, p) => {
    if (!acc[p.group]) acc[p.group] = []
    acc[p.group].push(p)
    return acc
  }, {})
})

const isGroupAllChecked = (perms) => perms.every(p => currentPerms.value.includes(p.id))
const isGroupIndeterminate = (perms) => perms.some(p => currentPerms.value.includes(p.id)) && !isGroupAllChecked(perms)
const toggleGroup = (perms, val) => {
  if (val) {
    perms.forEach(p => { if (!currentPerms.value.includes(p.id)) currentPerms.value.push(p.id) })
  } else {
    currentPerms.value = currentPerms.value.filter(id => !perms.find(p => p.id === id))
  }
}

const loadData = async () => {
  loading.value = true
  const res = await getRoleList().finally(() => loading.value = false)
  roles.value = res.data
}

const openDialog = (row = null) => {
  isEdit.value = !!row
  editId = row?.id || null
  Object.assign(formData, row || { name: '', code: '', description: '' })
  dialogVisible.value = true
}

const openPermDialog = (row) => {
  editingRole = row
  currentPerms.value = [...row.permissions]
  permDialogVisible.value = true
}

const handleSubmit = async () => {
  await formRef.value.validate()
  if (isEdit.value) {
    await updateRole(editId, formData)
    ElMessage.success('更新成功')
  } else {
    await createRole({ ...formData, permissions: [] })
    ElMessage.success('创建成功')
  }
  dialogVisible.value = false
  loadData()
}

const handleDelete = async (id) => {
  await deleteRole(id)
  ElMessage.success('删除成功')
  loadData()
}

const savePermissions = async () => {
  await updateRole(editingRole.id, { permissions: currentPerms.value })
  ElMessage.success('权限保存成功')
  permDialogVisible.value = false
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.search-bar { margin-bottom: 16px; }
.perm-section { display: flex; flex-direction: column; gap: 16px; }
.perm-group { border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; }
.perm-group-title { padding: 10px 16px; background: #f8fafc; font-weight: 600; border-bottom: 1px solid #e5e7eb; }
.perm-items { padding: 12px 16px; display: flex; flex-wrap: wrap; gap: 8px 24px; }
</style>
