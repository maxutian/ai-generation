<template>
  <div class="monitor-page">

    <!-- 顶栏 -->
    <div class="top-bar">
      <div class="top-bar-left">
        <h2 class="page-title">API 调用日志</h2>
        <span class="page-sub">大模型 API 响应时间监控</span>
      </div>
      <div class="top-bar-right">
        <el-select
          v-model="filterChannel"
          placeholder="渠道"
          clearable
          size="small"
          style="width:120px;margin-right:8px"
          @change="handleFilter"
        >
          <el-option label="全部渠道" value="" />
          <el-option label="direct" value="direct" />
          <el-option label="poloai" value="poloai" />
          <el-option label="poloai-h" value="poloai-h" />
          <el-option label="comfly" value="comfly" />
          <el-option label="gpt-image" value="gpt-image" />
        </el-select>
        <el-select
          v-model="filterSuccess"
          placeholder="状态"
          clearable
          size="small"
          style="width:100px;margin-right:8px"
          @change="handleFilter"
        >
          <el-option label="全部" value="" />
          <el-option label="成功" :value="true" />
          <el-option label="失败" :value="false" />
        </el-select>
        <el-button size="small" :loading="loading" :icon="Refresh" plain @click="loadLogs" />
      </div>
    </div>

    <!-- 表格 -->
    <el-table
      v-loading="loading"
      :data="logs"
      border
      stripe
      style="width:100%;margin-top:16px"
    >
      <el-table-column prop="requestTime" label="请求时间" width="180" />
      <el-table-column prop="channel" label="渠道" width="120">
        <template #default="{ row }">
          <el-tag size="small" :type="channelTagType(row.channel)">
            {{ row.channel }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="model" label="模型" min-width="200" show-overflow-tooltip />
      <el-table-column prop="responseTimeMs" label="耗时(ms)" width="100" align="right" />
      <el-table-column prop="success" label="状态" width="80" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.success === null" size="small" type="info">
            进行中
          </el-tag>
          <el-tag v-else-if="row.success" size="small" type="success">
            成功
          </el-tag>
          <el-tag v-else size="small" type="danger">
            失败
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="errorMessage" label="失败原因" min-width="200" show-overflow-tooltip />
      <el-table-column prop="userId" label="用户ID" width="100" />
    </el-table>

    <!-- 分页 -->
    <div class="pagination-wrap">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        layout="total, sizes, prev, pager, next"
        background
        @size-change="loadLogs"
        @current-change="loadLogs"
      />
    </div>

  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { getMonitorLogs } from '@/api/monitor'
import { ElMessage } from 'element-plus'

const loading       = ref(false)
const logs          = ref([])
const total         = ref(0)
const currentPage   = ref(1)
const pageSize      = ref(20)
const filterChannel = ref('')
const filterSuccess = ref('')

function channelTagType(channel) {
  if (channel === 'direct') return 'primary'
  if (channel === 'poloai') return 'warning'
  if (channel === 'comfly') return 'success'
  if (channel === 'gpt-image') return 'danger'
  return 'info'
}

async function loadLogs() {
  loading.value = true
  try {
    const params = {
      page: currentPage.value - 1,
      size: pageSize.value,
    }
    if (filterChannel.value !== '') params.channel = filterChannel.value
    if (filterSuccess.value !== '') params.success = filterSuccess.value
    const res = await getMonitorLogs(params)
    logs.value  = res.data?.list  ?? []
    total.value = res.data?.total ?? 0
  } catch (e) {
    ElMessage.error('加载失败：' + (e.message || '未知错误'))
  } finally {
    loading.value = false
  }
}

function handleFilter() {
  currentPage.value = 1
  loadLogs()
}

onMounted(loadLogs)
</script>

<style scoped>
.monitor-page {
  padding: 20px;
}
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}
.top-bar-left {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.page-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #1a1a1a;
}
.page-sub {
  font-size: 13px;
  color: #999;
}
.top-bar-right {
  display: flex;
  align-items: center;
}
.pagination-wrap {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
