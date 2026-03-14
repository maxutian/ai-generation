<template>
  <div class="preset-page">

    <!-- 顶部标题栏 -->
    <div class="studio-header">
      <div class="header-title">
        <div class="title-icon"><el-icon><Setting /></el-icon></div>
        <div>
          <h2>预设管理</h2>
          <p>管理提示词分析预设，系统内置预设不可修改</p>
        </div>
      </div>
      <el-button type="primary" :icon="Plus" @click="openDialog()">新增预设</el-button>
    </div>

    <!-- 搜索栏 -->
    <div class="search-bar">
      <el-input
        v-model="keyword" placeholder="搜索预设名称或说明..."
        clearable style="width:300px" @input="handleSearch"
      >
        <template #prefix><el-icon><Search /></el-icon></template>
      </el-input>
      <el-radio-group v-model="filterType" @change="handleSearch">
        <el-radio-button value="">全部</el-radio-button>
        <el-radio-button value="system">系统内置</el-radio-button>
        <el-radio-button value="custom">我的预设</el-radio-button>
      </el-radio-group>
    </div>

    <!-- 表格 -->
    <div class="table-wrap" v-loading="loading">
      <el-table :data="tableData" border stripe>
        <el-table-column label="名称" prop="name" width="140" />
        <el-table-column label="说明" prop="description" min-width="180" show-overflow-tooltip />
        <el-table-column label="类型" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.isSystem ? 'info' : 'success'" size="small">
              {{ row.isSystem ? '系统内置' : '我的预设' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="分析方向" min-width="260" show-overflow-tooltip>
          <template #default="{ row }">
            <el-tooltip :content="row.systemPrompt" placement="top" :show-after="300">
              <span class="prompt-preview">{{ row.systemPrompt }}</span>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="160">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" align="center" fixed="right">
          <template #default="{ row }">
            <el-button
              size="small" text type="primary"
              @click="openDialog(row)"
            >编辑</el-button>
            <el-button
              size="small" text type="danger"
              :disabled="row.isSystem"
              @click="handleDelete(row)"
            >删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- 新增/编辑弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? (isSystemEditing ? '编辑系统预设' : '编辑预设') : '新增预设'"
      width="600px"
      :close-on-click-modal="false"
    >
      <el-form :model="form" :rules="rules" ref="formRef" label-width="90px">
        <el-form-item label="预设名称" prop="name">
          <el-input v-model="form.name" placeholder="如：电商主图、时尚大片" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item label="说明" prop="description">
          <el-input v-model="form.description" placeholder="简短描述这个预设的用途（展示在下拉选项里）" maxlength="200" show-word-limit />
        </el-form-item>
        <el-form-item label="分析方向" prop="systemPrompt">
          <el-input
            v-model="form.systemPrompt"
            type="textarea" :rows="6" resize="none"
            placeholder="用自然语言描述让 AI 关注什么，例如：
重点关注服装轮廓、面料质感和颜色，生成简洁的白底商品图提示词，适合电商详情页展示。"
          />
          <div class="form-tip">无需填写 JSON 格式要求，系统会自动附加</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          {{ editingId ? '保存修改' : '创建预设' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Setting, Plus, Search } from '@element-plus/icons-vue'
import { listPresets, createPreset, updatePreset, deletePreset } from '@/api/promptPreset'

defineOptions({ name: 'PromptPreset' })

// ── 状态 ──────────────────────────────────────────────────────────────────────
const list       = ref([])
const loading    = ref(false)
const keyword    = ref('')
const filterType = ref('')

// 弹窗
const dialogVisible    = ref(false)
const submitting       = ref(false)
const editingId        = ref(null)
const isSystemEditing  = ref(false)
const formRef          = ref()
const form          = ref({ name: '', description: '', systemPrompt: '' })

const rules = {
  name:         [{ required: true, message: '请输入预设名称', trigger: 'blur' }],
  systemPrompt: [{ required: true, message: '请输入分析方向', trigger: 'blur' }],
}

// 按类型过滤
const tableData = computed(() => {
  if (filterType.value === 'system') return list.value.filter(p => p.isSystem)
  if (filterType.value === 'custom') return list.value.filter(p => !p.isSystem)
  return list.value
})

// ── 加载 ──────────────────────────────────────────────────────────────────────
const fetchList = async () => {
  loading.value = true
  try {
    const res = await listPresets(keyword.value || undefined)
    list.value = res.data || []
  } catch (err) {
    ElMessage.error('加载预设失败')
  } finally {
    loading.value = false
  }
}

let searchTimer = null
const handleSearch = () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(fetchList, 300)
}

// ── 弹窗 ──────────────────────────────────────────────────────────────────────
const openDialog = (row = null) => {
  editingId.value = row?.id || null
  form.value = {
    name:         row?.name         || '',
    description:  row?.description  || '',
    systemPrompt: row?.systemPrompt || '',
  }
  isSystemEditing.value = row?.isSystem || false
  dialogVisible.value = true
  formRef.value?.clearValidate()
}

const handleSubmit = async () => {
  await formRef.value.validate()
  submitting.value = true
  try {
    if (editingId.value) {
      await updatePreset(editingId.value, form.value)
      ElMessage.success('修改成功')
    } else {
      await createPreset(form.value)
      ElMessage.success('创建成功')
    }
    dialogVisible.value = false
    fetchList()
  } catch (err) {
    ElMessage.error(err.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

// ── 删除 ──────────────────────────────────────────────────────────────────────
const handleDelete = async (row) => {
  await ElMessageBox.confirm(
    `确定删除预设「${row.name}」吗？`, '提示', { type: 'warning' }
  )
  try {
    await deletePreset(row.id)
    ElMessage.success('删除成功')
    fetchList()
  } catch (err) {
    ElMessage.error(err.message || '删除失败')
  }
}

// ── 工具 ──────────────────────────────────────────────────────────────────────
const formatTime = (str) => {
  if (!str) return ''
  return str.replace('T', ' ').slice(0, 16)
}

onMounted(fetchList)
</script>

<style scoped>
.preset-page {
  padding: 24px;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-sizing: border-box;
  overflow: hidden;
}

.studio-header {
  display: flex; align-items: center; justify-content: space-between;
  background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
  border-radius: 16px; padding: 20px 28px; color: #fff;
  flex-shrink: 0;
}
.header-title { display: flex; align-items: center; gap: 16px; }
.title-icon {
  width: 48px; height: 48px; border-radius: 12px;
  background: rgba(255,255,255,.2); display: flex; align-items: center;
  justify-content: center; font-size: 24px;
}
.studio-header h2 { margin: 0; font-size: 20px; font-weight: 700; }
.studio-header p  { margin: 4px 0 0; font-size: 13px; opacity: .85; }

.search-bar {
  display: flex; align-items: center; gap: 16px; flex-shrink: 0;
  background: #fff; border-radius: 12px;
  padding: 14px 20px; box-shadow: 0 2px 12px rgba(0,0,0,.06);
}

.table-wrap {
  flex: 1; overflow: auto;
  background: #fff; border-radius: 12px;
  padding: 16px; box-shadow: 0 2px 12px rgba(0,0,0,.06);
}

.prompt-preview {
  font-size: 12px; color: #64748b;
  display: -webkit-box; -webkit-line-clamp: 2;
  -webkit-box-orient: vertical; overflow: hidden;
  cursor: pointer;
}

.form-tip {
  font-size: 11px; color: #94a3b8; margin-top: 6px;
}
</style>
