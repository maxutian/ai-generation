<template>
  <div class="page-container">
    <el-row :gutter="20">
      <el-col :span="10">
        <el-card shadow="never">
          <template #header>
            <div class="card-header">
              <span class="card-title">分类列表</span>
              <el-button type="primary" size="small" :icon="Plus" @click="openAdd">新增分类</el-button>
            </div>
          </template>
          <el-tree
            :data="categoryTree"
            :props="{ label: 'name', children: 'children' }"
            node-key="id"
            default-expand-all
            highlight-current
            @node-click="handleNodeClick"
          >
            <template #default="{ node, data }">
              <div class="tree-node">
                <span>{{ data.name }}</span>
                <div class="node-actions" @click.stop>
                  <el-button type="primary" link size="small" @click="openAdd(data)">添加子分类</el-button>
                  <el-popconfirm title="确定删除？" @confirm="handleDelete(data.id)">
                    <template #reference>
                      <el-button type="danger" link size="small">删除</el-button>
                    </template>
                  </el-popconfirm>
                </div>
              </div>
            </template>
          </el-tree>
        </el-card>
      </el-col>

      <el-col :span="14">
        <el-card shadow="never">
          <template #header><span class="card-title">新增分类</span></template>
          <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" style="max-width: 400px">
            <el-form-item label="上级分类">
              <el-select v-model="form.parentId" placeholder="选择上级（不选为顶级）" clearable style="width: 100%">
                <el-option v-for="c in topCategories" :key="c.id" :label="c.name" :value="c.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="分类名称" prop="name">
              <el-input v-model="form.name" placeholder="请输入分类名称" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="handleCreate">确认添加</el-button>
              <el-button @click="resetForm">重置</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
defineOptions({ name: 'ProductCategory' })
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getCategoryList, createCategory, deleteCategory } from '@/api/product'

const categories = ref([])
const formRef = ref()
const form = reactive({ name: '', parentId: null })
const rules = { name: [{ required: true, message: '请输入分类名称' }] }

const categoryTree = computed(() => {
  const map = {}
  categories.value.forEach(c => map[c.id] = { ...c, children: [] })
  const tree = []
  categories.value.forEach(c => {
    if (c.parentId === 0) tree.push(map[c.id])
    else if (map[c.parentId]) map[c.parentId].children.push(map[c.id])
  })
  return tree
})

const topCategories = computed(() => categories.value.filter(c => c.parentId === 0))

const loadData = async () => {
  const res = await getCategoryList()
  categories.value = res.data
}

const openAdd = (parent = null) => {
  form.parentId = parent?.id || null
  form.name = ''
}

const handleNodeClick = (data) => {
  form.parentId = data.parentId || null
}

const handleCreate = async () => {
  await formRef.value.validate()
  await createCategory({ name: form.name, parentId: form.parentId || 0 })
  ElMessage.success('创建成功')
  resetForm()
  loadData()
}

const handleDelete = async (id) => {
  await deleteCategory(id)
  ElMessage.success('删除成功')
  loadData()
}

const resetForm = () => {
  form.name = ''
  form.parentId = null
}

onMounted(loadData)
</script>

<style scoped>
.card-header { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; }
.tree-node { display: flex; justify-content: space-between; align-items: center; width: 100%; }
.node-actions { display: none; gap: 4px; }
.tree-node:hover .node-actions { display: flex; }
</style>
