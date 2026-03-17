<template>
  <div class="page-container">
    <el-card shadow="never">
      <div class="search-bar">
        <el-button type="primary" :icon="Plus" @click="openDialog()">新增角色</el-button>
      </div>

      <el-table v-loading="loading" :data="roles" stripe>
        <el-table-column prop="name" label="角色名称" width="140" />
        <el-table-column prop="code" label="角色标识" width="120">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ row.code }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="描述" min-width="200" />
        <el-table-column label="创建时间" width="160">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="openDialog(row)">编辑</el-button>
            <el-popconfirm title="确定删除该角色？" @confirm="handleDelete(row.id)">
              <template #reference>
                <el-button
                  type="danger" link size="small"
                  :disabled="['admin','editor','viewer'].includes(row.code)"
                >删除</el-button>
              </template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 新增/编辑弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="isEdit ? '编辑角色' : '新增角色'"
      width="440px" destroy-on-close
    >
      <el-form ref="formRef" :model="formData" :rules="rules" label-width="80px">
        <el-form-item label="角色名称" prop="name">
          <el-input v-model="formData.name" placeholder="请输入角色名称" />
        </el-form-item>
        <el-form-item label="角色标识" prop="code">
          <el-input
            v-model="formData.code"
            placeholder="英文标识，如 operator"
            :disabled="isEdit"
          />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="formData.description" type="textarea" :rows="2" placeholder="请输入描述" />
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
defineOptions({ name: 'RoleList' })
import { ref, reactive, onMounted } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getRoleList, createRole, updateRole, deleteRole } from '@/api/role'

const loading    = ref(false)
const submitting = ref(false)
const roles      = ref([])

const dialogVisible = ref(false)
const isEdit        = ref(false)
const formRef       = ref()
let   editId        = null

const formData = reactive({ name: '', code: '', description: '' })

const rules = {
  name: [{ required: true, message: '请输入角色名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入角色标识', trigger: 'blur' }],
}

// ── 加载 ─────────────────────────────────────────────────────────────────────
const loadData = async () => {
  loading.value = true
  try {
    const res = await getRoleList()
    roles.value = res.data || []
  } finally {
    loading.value = false
  }
}

// ── 新增/编辑 ─────────────────────────────────────────────────────────────────
const openDialog = (row = null) => {
  isEdit.value = !!row
  editId       = row?.id || null
  Object.assign(formData, row || { name: '', code: '', description: '' })
  dialogVisible.value = true
}

const handleSubmit = async () => {
  await formRef.value.validate()
  submitting.value = true
  try {
    if (isEdit.value) {
      await updateRole(editId, { name: formData.name, description: formData.description })
      ElMessage.success('更新成功')
    } else {
      await createRole({ code: formData.code, name: formData.name, description: formData.description })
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
  await deleteRole(id)
  ElMessage.success('删除成功')
  loadData()
}

const formatTime = (str) => str ? str.replace('T', ' ').slice(0, 16) : ''

onMounted(loadData)
</script>

<style scoped>
.search-bar { margin-bottom: 16px; }
</style>
