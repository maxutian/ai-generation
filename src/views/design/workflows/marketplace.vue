<template>
  <div class="workflow-marketplace-page">
    <el-card class="workflow-marketplace-head" shadow="never">
      <div class="workflow-marketplace-title">
        <h2>模板广场</h2>
        <p>统一查看、编辑、删除和使用已保存的 workflow 模板。</p>
      </div>

      
    </el-card>

    <el-card shadow="never" class="workflow-marketplace-card">
      <div class="workflow-marketplace-actions">
        <!-- <el-input
          v-model="keyword"
          clearable
          class="workflow-marketplace-search"
          placeholder="搜索模板名或描述"
        /> -->
        <el-button plain @click="fetchTemplates">刷新</el-button>
        <el-button type="primary" @click="handleCreateTemplate">
          新建模板
        </el-button>
      </div>
      <el-table
        v-loading="loading"
        :data="tableData"
        border
        stripe
        empty-text="当前还没有可用模板"
      >
        <el-table-column label="模板名" min-width="160">
          <template #default="{ row }">
            <div class="workflow-marketplace-name-cell">
              <el-button
                link
                type="primary"
                class="workflow-marketplace-name-btn"
                @click="handleEditTemplate(row)"
              >
                {{ row.displayName }}
              </el-button>
              <div class="workflow-marketplace-name-meta">
                {{ row.updatedAtText || row.createdAtText || '未记录更新时间' }}
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="模板描述" min-width="360" show-overflow-tooltip>
          <template #default="{ row }">
            <span>{{ row.displayDescription || '暂无描述' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="360" align="center" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" @click="handleUseTemplate(row)">
              使用模板
            </el-button>
            <el-button text type="primary" @click="handleEditTemplate(row)">
              编辑模板
            </el-button>
            <el-button text type="danger" @click="handleDeleteTemplate(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

import { deleteAiTemplate, listAiTemplates } from '@/api/aiTemplate'
import {
  AI_TEMPLATE_TYPE,
  formatTemplateTime,
  normalizeAiTemplateListResponse,
  normalizeWorkflowDefinition,
} from './workflow-template-utils'

defineOptions({ name: 'WorkflowMarketplacePage' })

const router = useRouter()
const loading = ref(false)
const keyword = ref('')
const templates = ref([])

const tableData = computed(() => {
  const normalizedKeyword = keyword.value.trim().toLowerCase()

  return templates.value
    .map(template => {
      const workflow = normalizeWorkflowDefinition(template.detail)
      const displayName = template.name || workflow?.title || `模板 ${template.id ?? ''}`.trim()
      const displayDescription = workflow?.description?.trim() || ''

      return {
        ...template,
        displayName,
        displayDescription,
        createdAtText: formatTemplateTime(template.createdAt),
        updatedAtText: formatTemplateTime(template.updatedAt),
      }
    })
    .filter(template => {
      if (!normalizedKeyword) return true

      return [
        template.displayName,
        template.displayDescription,
      ]
        .join(' ')
        .toLowerCase()
        .includes(normalizedKeyword)
    })
})

async function fetchTemplates() {
  loading.value = true
  try {
    const response = await listAiTemplates(AI_TEMPLATE_TYPE)
    templates.value = normalizeAiTemplateListResponse(response?.data)
  } catch {
    templates.value = []
  } finally {
    loading.value = false
  }
}

function handleCreateTemplate() {
  router.push({
    path: '/design/workflows/editor',
    query: {
      create: String(Date.now()),
    },
  })
}

function handleEditTemplate(template) {
  if (!template.id) {
    ElMessage.warning('当前模板缺少可编辑的 id')
    return
  }

  router.push({
    path: '/design/workflows/editor',
    query: {
      id: String(template.id),
      tabTitle: buildTemplateTabTitle('编辑', template),
    },
  })
}

function handleUseTemplate(template) {
  if (!template.id) {
    ElMessage.warning('当前模板缺少可用的 id')
    return
  }

  router.push({
    path: '/design/workflows/runtime',
    query: {
      id: String(template.id),
      tabTitle: buildTemplateTabTitle('运行', template),
    },
  })
}

function buildTemplateTabTitle(prefix, template) {
  const name = template?.displayName || template?.name || '未命名模板'
  return `${prefix} · ${name}`
}

async function handleDeleteTemplate(template) {
  if (!template.id) {
    ElMessage.warning('当前模板缺少可删除的 id')
    return
  }

  try {
    await ElMessageBox.confirm(
      `确定删除模板「${template.displayName}」吗？删除后将无法恢复。`,
      '删除模板',
      {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消',
      },
    )
  } catch {
    return
  }

  await deleteAiTemplate(template.id)
  ElMessage.success('模板已删除')
  await fetchTemplates()
}

onMounted(fetchTemplates)
</script>

<style scoped>
.workflow-marketplace-page {
  height: 100%;
  padding: 20px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 16px;
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.06), transparent 24%),
    linear-gradient(180deg, #f8fafc 0%, #f5f7fb 100%);
}

.workflow-marketplace-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.workflow-marketplace-title h2 {
  margin: 0;
  font-size: 22px;
  color: var(--text-primary);
}

.workflow-marketplace-title p {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-muted);
}

.workflow-marketplace-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-bottom: 16px;
}

.workflow-marketplace-search {
  width: 280px;
}

.workflow-marketplace-card {
  min-height: 0;
  flex: 1;
  border-radius: var(--radius-lg);
  border: 1px solid var(--card-border);
}

.workflow-marketplace-card :deep(.el-card__body) {
  height: 100%;
  min-height: 0;
  padding: 16px;
}

.workflow-marketplace-name-cell {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 4px;
}

.workflow-marketplace-name-btn {
  justify-content: flex-start;
  padding: 0;
  font-size: 14px;
  font-weight: 600;
}

.workflow-marketplace-name-meta {
  font-size: 12px;
  color: var(--text-placeholder);
}

@media (max-width: 960px) {
  .workflow-marketplace-page {
    padding: 16px;
  }

  .workflow-marketplace-head {
    flex-direction: column;
  }

  .workflow-marketplace-actions {
    width: 100%;
    flex-wrap: wrap;
  }

  .workflow-marketplace-search {
    width: 100%;
  }
}
</style>
