<template>
  <div class="page-container">
    <el-card shadow="never">
      <!-- 搜索栏 -->
      <div class="search-bar">
        <el-input
          v-model="query.keyword"
          placeholder="搜索用户名/昵称"
          :prefix-icon="Search"
          clearable style="width:220px"
          @input="handleSearch"
        />
        <el-button type="primary" :icon="Plus" @click="openDialog()">新增用户</el-button>
      </div>

      <!-- 表格 -->
      <el-table v-loading="loading" :data="tableData" stripe row-key="id">
        <el-table-column label="用户" min-width="160">
          <template #default="{ row }">
            <div class="user-cell">
              <el-avatar :src="row.avatar" :size="32" />
              <div>
                <div class="user-name">{{ row.nickname }}</div>
                <div class="user-sub">@{{ row.username }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="email" label="邮箱" min-width="180" />
        <el-table-column label="角色" min-width="160">
          <template #default="{ row }">
            <el-tag
              v-for="r in row.roles" :key="r.id"
              :type="roleTagMap[r.code] || 'info'"
              size="small" style="margin-right:4px"
            >{{ r.name }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="90">
          <template #default="{ row }">
            <el-switch
              v-model="row.status"
              :active-value="1" :inactive-value="0"
              @change="handleStatusChange(row)"
            />
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" width="140" />
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="openDialog(row)">编辑</el-button>
            <el-button type="warning" link size="small" @click="openResetPwd(row)">重置密码</el-button>
            <el-popconfirm title="确定删除该用户？" @confirm="handleDelete(row.id)">
              <template #reference>
                <el-button type="danger" link size="small">删除</el-button>
              </template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
      <div class="pagination">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          @change="loadData"
        />
      </div>
    </el-card>

    <!-- 新增/编辑弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="isEdit ? '编辑用户' : '新增用户'"
      width="480px" destroy-on-close
    >
      <el-form ref="formRef" :model="formData" :rules="rules" label-width="80px">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="formData.username" placeholder="请输入用户名" :disabled="isEdit" />
        </el-form-item>
        <el-form-item label="昵称" prop="nickname">
          <el-input v-model="formData.nickname" placeholder="请输入昵称" />
        </el-form-item>
        <el-form-item label="邮箱">
          <el-input v-model="formData.email" placeholder="请输入邮箱" />
        </el-form-item>
        <el-form-item label="角色" prop="roleIds">
          <el-select
            v-model="formData.roleIds" multiple
            placeholder="请选择角色" style="width:100%"
          >
            <el-option
              v-for="r in allRoles" :key="r.id"
              :label="r.name" :value="r.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="!isEdit" label="密码" prop="password">
          <el-input
            v-model="formData.password"
            type="password" show-password placeholder="请输入密码（至少6位）"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <!-- 重置密码弹窗 -->
    <el-dialog v-model="resetPwdVisible" title="重置密码" width="400px" destroy-on-close>
      <el-form ref="pwdFormRef" :model="pwdForm" :rules="pwdRules" label-width="80px">
        <el-form-item label="新密码" prop="password">
          <el-input
            v-model="pwdForm.password"
            type="password" show-password placeholder="请输入新密码（至少6位）"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetPwdVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleResetPwd">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
defineOptions({ name: 'UserList' })
import { ref, reactive, onMounted } from 'vue'
import { Search, Plus } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getUserList, createUser, updateUser, deleteUser, toggleUserStatus, resetPassword } from '@/api/user'
import { getRoleList } from '@/api/role'

const loading    = ref(false)
const submitting = ref(false)
const tableData  = ref([])
const total      = ref(0)
const allRoles   = ref([])

const roleTagMap = { admin: 'danger', editor: 'warning', viewer: 'info' }

const query    = reactive({ page: 1, pageSize: 10, keyword: '' })
const formData = reactive({ username: '', nickname: '', email: '', roleIds: [], password: '' })

const dialogVisible  = ref(false)
const isEdit         = ref(false)
const formRef        = ref()
let   editId         = null

const resetPwdVisible = ref(false)
const pwdFormRef      = ref()
const pwdForm         = reactive({ password: '' })
let   resetPwdUserId  = null

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  nickname: [{ required: true, message: '请输入昵称',   trigger: 'blur' }],
  roleIds:  [{ required: true, type: 'array', min: 1, message: '请选择角色', trigger: 'change' }],
  password: [{ required: true, min: 6, message: '密码至少6位', trigger: 'blur' }],
}
const pwdRules = {
  password: [{ required: true, min: 6, message: '密码至少6位', trigger: 'blur' }],
}

// ── 加载 ─────────────────────────────────────────────────────────────────────
const loadData = async () => {
  loading.value = true
  try {
    const res = await getUserList(query)
    tableData.value = res.data.list
    total.value     = res.data.total
  } finally {
    loading.value = false
  }
}

const loadRoles = async () => {
  const res = await getRoleList()
  allRoles.value = res.data || []
}

const handleSearch = () => { query.page = 1; loadData() }

// ── 新增/编辑 ─────────────────────────────────────────────────────────────────
const openDialog = (row = null) => {
  isEdit.value = !!row
  editId       = row?.id || null
  Object.assign(formData, {
    username: row?.username || '',
    nickname: row?.nickname || '',
    email:    row?.email    || '',
    roleIds:  row?.roles?.map(r => r.id) || [],
    password: '',
  })
  dialogVisible.value = true
}

const handleSubmit = async () => {
  await formRef.value.validate()
  submitting.value = true
  try {
    if (isEdit.value) {
      await updateUser(editId, {
        nickname: formData.nickname,
        email:    formData.email,
        roleIds:  formData.roleIds,
      })
      ElMessage.success('更新成功')
    } else {
      await createUser({
        username: formData.username,
        password: formData.password,
        nickname: formData.nickname,
        email:    formData.email,
        roleIds:  formData.roleIds,
      })
      ElMessage.success('创建成功')
    }
    dialogVisible.value = false
    loadData()
  } finally {
    submitting.value = false
  }
}

// ── 删除 ─────────────────────────────────────────────────────────────────────
const handleDelete = async (id) => {
  await deleteUser(id)
  ElMessage.success('删除成功')
  loadData()
}

// ── 启用/禁用 ─────────────────────────────────────────────────────────────────
const handleStatusChange = async (row) => {
  await toggleUserStatus(row.id, row.status)
  ElMessage.success(row.status === 1 ? '已启用' : '已禁用')
}

// ── 重置密码 ──────────────────────────────────────────────────────────────────
const openResetPwd = (row) => {
  resetPwdUserId        = row.id
  pwdForm.password      = ''
  resetPwdVisible.value = true
}

const handleResetPwd = async () => {
  await pwdFormRef.value.validate()
  submitting.value = true
  try {
    await resetPassword(resetPwdUserId, pwdForm.password)
    ElMessage.success('密码重置成功')
    resetPwdVisible.value = false
  } finally {
    submitting.value = false
  }
}

onMounted(() => { loadRoles(); loadData() })
</script>

<style scoped>
.search-bar { display: flex; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.user-cell { display: flex; align-items: center; gap: 10px; }
.user-name { font-weight: 600; font-size: 13px; color: #1e293b; }
.user-sub  { font-size: 12px; color: #94a3b8; }
</style>
