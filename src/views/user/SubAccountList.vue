<template>
  <div class="page-wrapper">
    <div class="top-bar">
      <div class="top-bar-left">
        <h2 class="page-title">子账号管理</h2>
        <span class="page-sub">管理各用户的子账号</span>
      </div>
      <div class="top-bar-right">
        <el-input
          v-model="searchMainUserId"
          placeholder="主账号 userId"
          style="width:160px;margin-right:8px"
          size="small"
          clearable
          @change="handleSearch"
        />
        <el-button type="primary" size="small" @click="openCreate">创建子账号</el-button>
      </div>
    </div>

    <el-table v-loading="loading" :data="list" border stripe style="width:100%;margin-top:16px">
      <el-table-column prop="subUserId"     label="子账号ID"   width="100" />
      <el-table-column prop="username"      label="用户名"     width="140" />
      <el-table-column prop="nickname"      label="昵称"       width="140" />
      <el-table-column prop="totalConsumed" label="已消费"     width="100" align="right" />
      <el-table-column label="消费上限" width="120" align="right">
        <template #default="{ row }">
          {{ row.creditLimit == null ? '无限制' : row.creditLimit }}
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90" align="center">
        <template #default="{ row }">
          <el-tag :type="row.status === 'ACTIVE' ? 'success' : 'danger'" size="small">
            {{ row.status === 'ACTIVE' ? '正常' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="createdAt" label="创建时间" width="180" />
      <el-table-column label="操作" width="180" align="center">
        <template #default="{ row }">
          <el-button size="small" @click="openEdit(row)">编辑</el-button>
          <el-popconfirm title="确认解除关联？子账号将变为独立账号。" @confirm="handleDelete(row.id)">
            <template #reference>
              <el-button size="small" type="danger">解除</el-button>
            </template>
          </el-popconfirm>
        </template>
      </el-table-column>
    </el-table>

    <!-- 创建 / 编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="dialogMode === 'create' ? '创建子账号' : '编辑子账号'" width="480px">
      <el-form :model="form" label-width="100px">
        <template v-if="dialogMode === 'create'">
          <el-form-item label="主账号ID">
            <el-input v-model="form.mainUserId" placeholder="主账号 userId" />
          </el-form-item>
          <el-form-item label="用户名">
            <el-input v-model="form.username" />
          </el-form-item>
          <el-form-item label="密码">
            <el-input v-model="form.password" type="password" show-password />
          </el-form-item>
          <el-form-item label="昵称">
            <el-input v-model="form.nickname" />
          </el-form-item>
        </template>
        <el-form-item label="消费上限">
          <el-input-number v-model="form.creditLimit" :min="0" placeholder="0=无限制" style="width:100%" />
        </el-form-item>
        <el-form-item label="状态" v-if="dialogMode === 'edit'">
          <el-select v-model="form.status" style="width:100%">
            <el-option label="正常" value="ACTIVE" />
            <el-option label="禁用" value="DISABLED" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import {
  adminListSubAccounts, adminCreateSubAccount,
  adminUpdateSubAccount, adminDeleteSubAccount,
} from '@/api/subAccount'

const loading     = ref(false)
const submitting  = ref(false)
const list        = ref([])
const searchMainUserId = ref('')

const dialogVisible = ref(false)
const dialogMode    = ref('create')
const editingId     = ref(null)
const form = ref({ mainUserId: '', username: '', password: '', nickname: '', creditLimit: 0, status: 'ACTIVE' })

async function loadList() {
  if (!searchMainUserId.value) { list.value = []; return }
  loading.value = true
  try {
    const res = await adminListSubAccounts(searchMainUserId.value)
    list.value = res.data ?? []
  } catch (e) {
    ElMessage.error('加载失败：' + (e.message || '未知错误'))
  } finally {
    loading.value = false
  }
}

function handleSearch() { loadList() }

function openCreate() {
  dialogMode.value = 'create'
  form.value = { mainUserId: searchMainUserId.value, username: '', password: '', nickname: '', creditLimit: 0, status: 'ACTIVE' }
  dialogVisible.value = true
}

function openEdit(row) {
  dialogMode.value = 'edit'
  editingId.value = row.id
  form.value = { creditLimit: row.creditLimit ?? 0, status: row.status }
  dialogVisible.value = true
}

async function handleSubmit() {
  submitting.value = true
  try {
    const payload = dialogMode.value === 'create'
      ? { ...form.value, creditLimit: form.value.creditLimit || null }
      : { creditLimit: form.value.creditLimit || null, status: form.value.status }

    if (dialogMode.value === 'create') {
      await adminCreateSubAccount(payload)
      ElMessage.success('创建成功')
    } else {
      await adminUpdateSubAccount(editingId.value, payload)
      ElMessage.success('更新成功')
    }
    dialogVisible.value = false
    loadList()
  } catch (e) {
    ElMessage.error('操作失败：' + (e.message || '未知错误'))
  } finally {
    submitting.value = false
  }
}

async function handleDelete(id) {
  try {
    await adminDeleteSubAccount(id)
    ElMessage.success('已解除关联')
    loadList()
  } catch (e) {
    ElMessage.error('操作失败：' + (e.message || '未知错误'))
  }
}

onMounted(loadList)
</script>

<style scoped>
.page-wrapper { padding: 20px; }
.top-bar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px; }
.top-bar-left { display: flex; align-items: baseline; gap: 10px; }
.page-title { margin: 0; font-size: 18px; font-weight: 600; color: #1a1a1a; }
.page-sub { font-size: 13px; color: #999; }
.top-bar-right { display: flex; align-items: center; }
</style>
