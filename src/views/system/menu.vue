<template>
  <div class="page-container">
    <el-card shadow="never">
      <div class="search-bar">
        <el-button type="primary" :icon="Plus" @click="openDialog()">新增菜单</el-button>
      </div>

      <!-- 菜单树形表格 -->
      <el-table
        v-loading="loading"
        :data="menuTree"
        row-key="id"
        :tree-props="{ children: 'children' }"
        default-expand-all
        border
      >
        <el-table-column prop="title" label="菜单名称" min-width="160">
          <template #default="{ row }">
            <div class="menu-name-cell">
              <el-icon v-if="row.icon" style="margin-right:6px;vertical-align:middle">
                <component :is="row.icon" />
              </el-icon>
              {{ row.title }}
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="path" label="路由路径" min-width="160" />
        <el-table-column prop="component" label="组件路径" min-width="160" show-overflow-tooltip />
        <el-table-column prop="icon" label="图标" width="100" />
        <el-table-column prop="sort" label="排序" width="70" align="center" />
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.hidden ? 'info' : 'success'" size="small">
              {{ row.hidden ? '隐藏' : '显示' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="openDialog(null, row.id)">添加子菜单</el-button>
            <el-button type="primary" link size="small" @click="openDialog(row)">编辑</el-button>
            <el-button
              :type="row.hidden ? 'success' : 'warning'"
              link size="small"
              @click="handleToggleHidden(row)"
            >{{ row.hidden ? '显示' : '隐藏' }}</el-button>
            <el-popconfirm title="确定删除该菜单？" @confirm="handleDelete(row.id)">
              <template #reference>
                <el-button type="danger" link size="small">删除</el-button>
              </template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 新增/编辑弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="isEdit ? '编辑菜单' : '新增菜单'"
      width="520px" destroy-on-close
    >
      <el-form ref="formRef" :model="formData" :rules="rules" label-width="90px">
        <el-form-item label="上级菜单">
          <el-select
            v-model="formData.parentId"
            placeholder="顶级菜单"
            clearable style="width:100%"
          >
            <el-option
              v-for="m in topMenus"
              :key="m.id" :label="m.title" :value="m.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="菜单名称" prop="title">
          <el-input v-model="formData.title" placeholder="如：AI 图片" />
        </el-form-item>
        <el-form-item label="图标">
          <el-input v-model="formData.icon" placeholder="Element Plus 图标名，如 MagicStick" />
        </el-form-item>
        <el-form-item label="路由路径">
          <el-input v-model="formData.path" placeholder="如：/image/studio" />
        </el-form-item>
        <el-form-item label="组件路径">
          <el-input v-model="formData.component" placeholder="如：image/studio（目录菜单可不填）" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="formData.sort" :min="0" :max="999" style="width:100%" />
        </el-form-item>
        <el-form-item label="是否隐藏">
          <el-switch
            v-model="formData.hidden"
            active-text="隐藏（路由有效但不在侧边栏显示）"
          />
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
defineOptions({ name: 'SystemMenu' })
import { ref, computed, onMounted } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getMenuList, createMenu, updateMenu, toggleMenuHidden, deleteMenu } from '@/api/menu'

// ── 状态 ──────────────────────────────────────────────────────────────────────
const loading    = ref(false)
const submitting = ref(false)
const menuTree   = ref([])

const dialogVisible = ref(false)
const isEdit        = ref(false)
const formRef       = ref()
let   editId        = null

const formData = ref({
  parentId:  null,
  title:     '',
  icon:      '',
  path:      '',
  component: '',
  sort:      0,
  hidden:    false,
})

const rules = {
  title: [{ required: true, message: '请输入菜单名称', trigger: 'blur' }],
}

// 顶级菜单列表，用于上级菜单选择
const topMenus = computed(() =>
  menuTree.value.filter(m => !m.parentId || m.parentId === 0)
)

// ── 加载 ──────────────────────────────────────────────────────────────────────
const loadData = async () => {
  loading.value = true
  try {
    const res = await getMenuList()
    menuTree.value = res.data || []
  } finally {
    loading.value = false
  }
}

// ── 新增/编辑 ─────────────────────────────────────────────────────────────────
const openDialog = (row = null, parentId = null) => {
  isEdit.value = !!row
  editId       = row?.id || null
  formData.value = {
    parentId:  row?.parentId ?? parentId ?? null,
    title:     row?.title     || '',
    icon:      row?.icon      || '',
    path:      row?.path      || '',
    component: row?.component || '',
    sort:      row?.sort      ?? 0,
    hidden:    row?.hidden    ?? false,
  }
  dialogVisible.value = true
}

const handleSubmit = async () => {
  await formRef.value.validate()
  submitting.value = true
  try {
    const data = {
      ...formData.value,
      parentId: formData.value.parentId || 0,
    }
    if (isEdit.value) {
      await updateMenu(editId, data)
      ElMessage.success('修改成功')
    } else {
      await createMenu(data)
      ElMessage.success('创建成功')
    }
    dialogVisible.value = false
    loadData()
  } finally {
    submitting.value = false
  }
}

// ── 显示/隐藏 ─────────────────────────────────────────────────────────────────
const handleToggleHidden = async (row) => {
  await toggleMenuHidden(row.id)
  ElMessage.success(row.hidden ? '已设为显示' : '已设为隐藏')
  loadData()
}

// ── 删除 ─────────────────────────────────────────────────────────────────────
const handleDelete = async (id) => {
  await deleteMenu(id)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.search-bar { margin-bottom: 16px; }
.menu-name-cell { display: flex; align-items: center; }
</style>
