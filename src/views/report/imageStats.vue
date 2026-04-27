<template>
  <div class="report-page">

    <!-- 顶栏 -->
    <div class="top-bar">
      <div class="top-bar-left">
        <h2 class="page-title">图片报表</h2>
        <span class="page-sub">统计各用户生成图片情况</span>
      </div>
      <div class="top-bar-right">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          :shortcuts="dateShortcuts"
          size="small"
          style="width:260px"
          @change="loadStats"
        />
        <el-button size="small" :loading="loading" :icon="Refresh" plain @click="loadStats" />
      </div>
    </div>

    <!-- 汇总卡片 -->
    <div class="summary-cards" v-loading="loading">
      <div class="summary-card">
        <div class="card-icon card-icon--purple"><el-icon><User /></el-icon></div>
        <div class="card-body">
          <div class="card-value">{{ summary.totalUsers }}</div>
          <div class="card-label">活跃用户</div>
        </div>
      </div>
      <div class="summary-card">
        <div class="card-icon card-icon--cyan"><el-icon><Document /></el-icon></div>
        <div class="card-body">
          <div class="card-value">{{ summary.totalRecords }}</div>
          <div class="card-label">生成次数</div>
        </div>
      </div>
      <div class="summary-card">
        <div class="card-icon card-icon--amber"><el-icon><Picture /></el-icon></div>
        <div class="card-body">
          <div class="card-value">{{ summary.totalImages }}</div>
          <div class="card-label">生成图片总数</div>
        </div>
      </div>
      <div class="summary-card">
        <div class="card-icon card-icon--green"><el-icon><TrendCharts /></el-icon></div>
        <div class="card-body">
          <div class="card-value">{{ avgImagesPerUser }}</div>
          <div class="card-label">人均图片数</div>
        </div>
      </div>
    </div>

    <div class="report-body">

      <!-- 用户统计表格 -->
      <div class="panel">
        <div class="panel-head">
          <span class="panel-title">用户生成明细</span>
          <span class="date-range-tip">{{ summary.startDate }} ~ {{ summary.endDate }}</span>
        </div>
        <el-table
          :data="users"
          v-loading="loading"
          stripe
          :default-sort="{ prop: 'images', order: 'descending' }"
          style="width:100%"
        >
          <el-table-column label="排名" width="60" align="center">
            <template #default="{ $index }">
              <span :class="['rank-badge', `rank-${$index + 1}`]">{{ $index + 1 }}</span>
            </template>
          </el-table-column>
          <el-table-column label="用户" min-width="130">
            <template #default="{ row }">
              <div class="user-cell">
                <div class="user-avatar">{{ (row.nickname || row.username || '?')[0].toUpperCase() }}</div>
                <div>
                  <div class="user-name">{{ row.nickname || row.username }}</div>
                  <div class="user-account">@{{ row.username }}</div>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="records" label="生成次数" width="100" sortable align="center" />
          <el-table-column prop="images" label="生成图片" width="100" sortable align="center">
            <template #default="{ row }">
              <span class="image-count">{{ row.images }}</span>
            </template>
          </el-table-column>
          <el-table-column label="模型 / 分辨率 / 张数" min-width="260">
            <template #default="{ row }">
              <div class="model-tags">
                <el-tag
                  v-for="item in (row.modelResolution || [])" :key="`${item.model}-${item.resolution}`"
                  size="small" class="model-tag"
                  :type="modelTagType(shortModelName(item.model))"
                >
                  {{ modelDisplayName(item.model) }} / {{ item.resolution }} × {{ item.count }}
                </el-tag>
                <span v-if="!(row.modelResolution || []).length" class="no-data">—</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="占比" width="130">
            <template #default="{ row }">
              <div class="progress-wrap">
                <div
                  class="progress-bar"
                  :style="{ width: imagePercent(row.images) + '%' }"
                />
                <span class="progress-text">{{ imagePercent(row.images) }}%</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80" align="center">
            <template #default="{ row }">
              <el-button size="small" text type="primary" @click="openDetail(row)">详情</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- 每日趋势 -->
      <div class="panel trend-panel">
        <div class="panel-head">
          <span class="panel-title">每日生成趋势</span>
          <span class="date-range-tip">{{ trendDays }} 天</span>
        </div>
        <div v-if="!dailyTrend.length" class="trend-empty">暂无数据</div>
        <div v-else ref="trendChartEl" class="trend-chart-echarts"></div>
      </div>

    </div>
  </div>

  <!-- 用户详情 Drawer -->
  <el-drawer
    v-model="detailVisible"
    :title="detailUser ? `${detailUser.nickname || detailUser.username} 的生成记录` : '生成记录'"
    size="580px"
    destroy-on-close
  >
    <div class="detail-drawer">

      <!-- 用户简介 -->
      <div class="detail-user-bar" v-if="detailUser">
        <div class="user-avatar large">{{ (detailUser.nickname || detailUser.username || '?')[0].toUpperCase() }}</div>
        <div class="detail-user-info">
          <div class="detail-user-name">{{ detailUser.nickname || detailUser.username }}</div>
          <div class="detail-user-sub">@{{ detailUser.username }}</div>
        </div>
        <div class="detail-user-stats">
          <div class="stat-item"><span class="stat-val">{{ detailUser.records }}</span><span class="stat-label">次生成</span></div>
          <div class="stat-divider"></div>
          <div class="stat-item"><span class="stat-val">{{ detailUser.images }}</span><span class="stat-label">张图片</span></div>
        </div>
      </div>

      <!-- 记录列表 -->
      <el-table
        :data="detailList"
        v-loading="detailLoading"
        stripe
        style="width:100%"
      >
        <el-table-column label="时间" min-width="150">
          <template #default="{ row }">
            <span class="detail-time">{{ formatTime(row.createdAt) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="模型" min-width="160">
          <template #default="{ row }">
            <el-tag size="small" :type="modelTagType(shortModelName(row.model))">
              {{ modelDisplayName(row.model) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="分辨率" width="80" align="center">
          <template #default="{ row }">
            <span v-if="row.resolution" class="res-badge">{{ row.resolution }}</span>
            <span v-else class="no-data">—</span>
          </template>
        </el-table-column>
        <el-table-column label="生成图片" width="90" align="center">
          <template #default="{ row }">
            <span class="image-count">{{ row.imageCount }}</span>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
      <div class="detail-pagination" v-if="detailTotal > detailPageSize">
        <el-pagination
          v-model:current-page="detailPage"
          :page-size="detailPageSize"
          :total="detailTotal"
          layout="prev, pager, next"
          small
          @current-change="fetchDetail"
        />
      </div>
    </div>
  </el-drawer>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { PieChart, Refresh, User, Document, Picture, TrendCharts } from '@element-plus/icons-vue'
import { getImageStats, getUserDetail } from '@/api/report'
import { IMAGE_MODELS } from '@/api/imageStudio'
import * as echarts from 'echarts'

const MODEL_NAME_MAP = Object.fromEntries(IMAGE_MODELS.map(m => [m.id, m.name]))

defineOptions({ name: 'ImageStatsReport' })

// ── 状态 ──────────────────────────────────────────────────────────────────────
const loading    = ref(false)
const dateRange  = ref(defaultDateRange())
const summary    = ref({ totalUsers: 0, totalRecords: 0, totalImages: 0, startDate: '', endDate: '' })
const users      = ref([])
const dailyTrend = ref([])

// ── ECharts 趋势图 ─────────────────────────────────────────────────────────────
const trendChartEl = ref(null)
let trendChart = null

function renderTrendChart() {
  if (!trendChartEl.value || !dailyTrend.value.length) return
  if (!trendChart) {
    trendChart = echarts.init(trendChartEl.value)
  }
  trendChart.setOption({
    grid: { top: 20, right: 16, bottom: 36, left: 48 },
    tooltip: {
      trigger: 'axis',
      formatter: (params) => {
        const p = params[0]
        return `${p.axisValue}<br/>生成次数：<b>${p.value}</b>`
      },
    },
    xAxis: {
      type: 'category',
      data: dailyTrend.value.map(d => shortDate(d.date)),
      axisLine:  { lineStyle: { color: '#e2e8f0' } },
      axisTick:  { show: false },
      axisLabel: { color: '#94a3b8', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      splitLine: { lineStyle: { color: '#f1f5f9' } },
      axisLabel: { color: '#94a3b8', fontSize: 11 },
    },
    series: [{
      type: 'line',
      data: dailyTrend.value.map(d => d.records),
      smooth: true,
      symbol: 'circle',
      symbolSize: 6,
      lineStyle: { width: 2.5, color: '#8b5cf6' },
      itemStyle: { color: '#8b5cf6', borderWidth: 2, borderColor: '#fff' },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(139,92,246,0.18)' },
          { offset: 1, color: 'rgba(139,92,246,0)' },
        ]),
      },
    }],
  })
}

watch(dailyTrend, () => nextTick(renderTrendChart))
onUnmounted(() => { trendChart?.dispose(); trendChart = null })

// ── 计算 ──────────────────────────────────────────────────────────────────────
const avgImagesPerUser = computed(() =>
  summary.value.totalUsers
    ? Math.round(summary.value.totalImages / summary.value.totalUsers)
    : 0
)

const maxImages = computed(() =>
  users.value.reduce((m, u) => Math.max(m, u.images), 0)
)

const trendDays = computed(() => dailyTrend.value.length)

const maxTrendCount = computed(() =>
  dailyTrend.value.reduce((m, d) => Math.max(m, d.records), 0)
)

// ── 用户详情 Drawer ───────────────────────────────────────────────────────────
const detailVisible  = ref(false)
const detailUser     = ref(null)
const detailLoading  = ref(false)
const detailList     = ref([])
const detailTotal    = ref(0)
const detailPage     = ref(1)
const detailPageSize = 10

async function openDetail(row) {
  detailUser.value    = row
  detailPage.value    = 1
  detailVisible.value = true
  await fetchDetail()
}

async function fetchDetail() {
  if (!detailUser.value) return
  detailLoading.value = true
  try {
    const [startDate, endDate] = dateRange.value || []
    const res = await getUserDetail({
      userId:   detailUser.value.userId,
      page:     detailPage.value,
      pageSize: detailPageSize,
      startDate,
      endDate,
    })
    if (res.success) {
      detailList.value  = res.data.list  || []
      detailTotal.value = res.data.total || 0
    } else {
      ElMessage.error(res.message || '加载详情失败')
    }
  } catch (e) {
    ElMessage.error('加载详情失败')
  } finally {
    detailLoading.value = false
  }
}

function formatTime(str) {
  if (!str) return ''
  return str.replace('T', ' ')
}

// ── 方法 ──────────────────────────────────────────────────────────────────────
function defaultDateRange() {
  const end   = new Date()
  const start = new Date()
  start.setDate(start.getDate() - 29)
  return [fmt(start), fmt(end)]
}

function fmt(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

async function loadStats() {
  loading.value = true
  try {
    const [startDate, endDate] = dateRange.value || []
    const res = await getImageStats({ startDate, endDate })
    if (res.success) {
      summary.value    = res.data.summary
      users.value      = res.data.users
      dailyTrend.value = res.data.dailyTrend
    } else {
      ElMessage.error(res.message || '加载失败')
    }
  } catch (e) {
    ElMessage.error('加载报表失败')
  } finally {
    loading.value = false
  }
}

function imagePercent(images) {
  if (!maxImages.value) return 0
  return Math.round((images / maxImages.value) * 100)
}

function shortDate(dateStr) {
  return dateStr ? dateStr.slice(5).replace('-', '/') : ''
}

function modelDisplayName(model) {
  if (!model) return 'unknown'
  return MODEL_NAME_MAP[model] || shortModelName(model)
}

function shortModelName(model) {
  if (!model) return 'unknown'
  if (model.includes('gemini'))   return 'Gemini'
  if (model.includes('seedream')) return 'Seedream'
  if (model.includes('two'))      return '双模型'
  return model.split('-')[0]
}


function modelTagType(shortName) {
  if (shortName === 'Gemini')   return ''
  if (shortName === 'Seedream') return 'success'
  if (shortName === '双模型')   return 'warning'
  return 'info'
}

const dateShortcuts = [
  { text: '最近 7 天',  value: () => { const e = new Date(); const s = new Date(); s.setDate(s.getDate() - 6);  return [s, e] } },
  { text: '最近 30 天', value: () => { const e = new Date(); const s = new Date(); s.setDate(s.getDate() - 29); return [s, e] } },
  { text: '最近 90 天', value: () => { const e = new Date(); const s = new Date(); s.setDate(s.getDate() - 89); return [s, e] } },
]

onMounted(loadStats)
</script>

<style scoped>
.report-page {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  height: 100%;
  box-sizing: border-box;
  overflow-y: auto;
}


/* 汇总卡片 */
.summary-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px; flex-shrink: 0;
}
.summary-card {
  background: #fff; border-radius: 14px;
  padding: 18px 20px;
  display: flex; align-items: center; gap: 16px;
  box-shadow: 0 2px 10px rgba(0,0,0,.06);
}
.card-icon {
  width: 48px; height: 48px; border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  font-size: 22px; color: #fff; flex-shrink: 0;
}
.card-icon--purple { background: linear-gradient(135deg, #8b5cf6, #a78bfa); }
.card-icon--cyan   { background: linear-gradient(135deg, #06b6d4, #67e8f9); }
.card-icon--amber  { background: linear-gradient(135deg, #f59e0b, #fcd34d); }
.card-icon--green  { background: linear-gradient(135deg, #10b981, #6ee7b7); }
.card-value { font-size: 26px; font-weight: 700; color: #1e293b; line-height: 1; }
.card-label { font-size: 12px; color: #94a3b8; margin-top: 4px; }

/* 报表主体 */
.report-body { display: flex; flex-direction: column; gap: 20px; }

/* 面板 */
.panel {
  background: #fff; border-radius: 16px;
  padding: 20px;
  box-shadow: 0 2px 10px rgba(0,0,0,.06);
}
.panel-head {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 16px;
}
.panel-title { font-size: 15px; font-weight: 600; color: #1e293b; }
.date-range-tip { font-size: 12px; color: #94a3b8; }

/* 排名徽标 */
.rank-badge {
  display: inline-flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; border-radius: 6px;
  font-size: 12px; font-weight: 700; background: #f1f5f9; color: #64748b;
}
.rank-1 { background: #fef3c7; color: #d97706; }
.rank-2 { background: #f1f5f9; color: #475569; }
.rank-3 { background: #fce7f3; color: #db2777; }

/* 用户单元格 */
.user-cell { display: flex; align-items: center; gap: 10px; }
.user-avatar {
  width: 32px; height: 32px; border-radius: 8px;
  background: linear-gradient(135deg, #8b5cf6, #06b6d4);
  color: #fff; font-weight: 700; font-size: 13px;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
}
.user-name    { font-size: 13px; font-weight: 500; color: #1e293b; }
.user-account { font-size: 11px; color: #94a3b8; }

/* 图片数量 */
.image-count { font-weight: 700; color: #8b5cf6; }

/* 模型分布 */
.model-tags { display: flex; flex-wrap: wrap; gap: 4px; }
.model-tag  { font-size: 11px; }
.res-badge  { font-size: 11px; font-family: var(--font-mono); color: #64748b; }
.no-data    { color: #cbd5e1; font-size: 13px; }

/* 进度条 */
.progress-wrap { display: flex; align-items: center; gap: 8px; }
.progress-bar {
  height: 6px; border-radius: 3px;
  background: linear-gradient(90deg, #8b5cf6, #06b6d4);
  transition: width .3s; min-width: 2px;
}
.progress-text { font-size: 11px; color: #64748b; white-space: nowrap; }

/* 趋势图 */
.trend-empty {
  text-align: center; padding: 40px; color: #94a3b8; font-size: 14px;
}
.trend-chart-echarts {
  height: 180px;
  width: 100%;
}

/* ── 详情 Drawer ── */
.detail-drawer {
  display: flex; flex-direction: column; height: 100%; gap: 16px;
  padding: 0 4px;
}

.detail-user-bar {
  display: flex; align-items: center; gap: 14px;
  padding: 14px 16px; background: #f8fafc;
  border-radius: 12px; flex-shrink: 0;
}
.user-avatar.large {
  width: 44px; height: 44px; border-radius: 10px;
  background: linear-gradient(135deg, #8b5cf6, #06b6d4);
  color: #fff; font-weight: 700; font-size: 18px;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
}
.detail-user-name { font-size: 15px; font-weight: 600; color: #1e293b; }
.detail-user-sub  { font-size: 12px; color: #94a3b8; }
.detail-user-stats { margin-left: auto; display: flex; align-items: center; gap: 12px; }
.stat-item { text-align: center; }
.stat-val   { font-size: 18px; font-weight: 700; color: #8b5cf6; display: block; }
.stat-label { font-size: 11px; color: #94a3b8; }
.stat-divider { width: 1px; height: 32px; background: #e2e8f0; }

.detail-time { font-size: 13px; color: #64748b; }
.detail-pagination { padding-top: 8px; display: flex; justify-content: center; flex-shrink: 0; }
</style>
