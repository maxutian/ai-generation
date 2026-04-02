<template>
  <div class="dashboard page-container">

    <!-- 顶部问候 -->
    <div class="greeting-row">
      <div>
        <h2 class="greeting-title">{{ greetingText }}，{{ nickname }} 👋</h2>
        <p class="greeting-sub">{{ todayStr }} · 今天想创作什么？</p>
      </div>
      <el-button type="primary" class="cta-btn" @click="$router.push('/image/studio')">
        <el-icon><MagicStick /></el-icon>
        开始生成
      </el-button>
    </div>

    <!-- 统计卡片 -->
    <el-row :gutter="16" class="stat-row" v-loading="loading">
      <el-col :span="6" v-for="s in statCards" :key="s.label">
        <div class="stat-card">
          <div class="stat-icon-wrap" :style="{ background: s.bg }">
            <el-icon :style="{ color: s.color }"><component :is="s.icon" /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value font-mono">{{ s.value }}</div>
            <div class="stat-label">{{ s.label }}</div>
          </div>
          <div class="stat-badge" v-if="s.badge">{{ s.badge }}</div>
        </div>
      </el-col>
    </el-row>

    <!-- 中间区域：趋势图 + 积分概览 -->
    <el-row :gutter="16" class="mid-row">
      <el-col :span="17">
        <div class="panel">
          <div class="panel-head">
            <span class="panel-title">近 7 天生成趋势</span>
            <span class="panel-sub">张图 / 天</span>
          </div>
          <div ref="trendChartRef" class="trend-chart" v-loading="chartLoading"></div>
        </div>
      </el-col>
      <el-col :span="7">
        <div class="panel credit-panel">
          <div class="panel-head">
            <span class="panel-title">积分概览</span>
          </div>
          <div class="credit-center">
            <div class="credit-ring-wrap">
              <div ref="creditChartRef" class="credit-chart"></div>
              <div class="credit-ring-label">
                <div class="credit-big font-mono">{{ creditBalance }}</div>
                <div class="credit-tiny">剩余积分</div>
              </div>
            </div>
          </div>
          <div class="credit-rows">
            <div class="credit-row">
              <span class="cr-dot" style="background:#3b82f6"></span>
              <span class="cr-label">累计充值</span>
              <span class="cr-val font-mono">{{ creditRecharged }}</span>
            </div>
            <div class="credit-row">
              <span class="cr-dot" style="background:#f59e0b"></span>
              <span class="cr-label">累计消耗</span>
              <span class="cr-val font-mono">{{ creditConsumed }}</span>
            </div>
          </div>
        </div>
      </el-col>
    </el-row>

    <!-- 最近作品画廊 -->
    <div class="panel gallery-panel">
      <div class="panel-head">
        <span class="panel-title">最近作品</span>
        <el-button type="primary" link @click="$router.push('/image/history')">
          查看全部 <el-icon><ArrowRight /></el-icon>
        </el-button>
      </div>

      <div v-if="galleryLoading" class="gallery-loading">
        <el-icon class="spin"><Loading /></el-icon>
      </div>
      <div v-else-if="!galleryItems.length" class="gallery-empty">
        <el-icon><Picture /></el-icon>
        <span>还没有作品，去生成第一张吧</span>
        <el-button size="small" type="primary" plain @click="$router.push('/image/studio')">去生图</el-button>
      </div>
      <div v-else class="gallery-grid">
        <div
          v-for="(item, i) in galleryItems" :key="i"
          class="gallery-item"
          @click="$router.push('/image/history')"
        >
          <img :src="item.url" loading="lazy" />
          <div class="gallery-mask">
            <p class="gallery-prompt">{{ item.prompt || '（无提示词）' }}</p>
            <span class="gallery-model">{{ item.model }}</span>
          </div>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
defineOptions({ name: 'Dashboard' })
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import { getBalance } from '@/api/credits'
import { getImageHistory } from '@/api/imageHistory'
import { useAuthStore } from '@/store/auth'

const router    = useRouter()
const authStore = useAuthStore()

const loading       = ref(false)
const chartLoading  = ref(false)
const galleryLoading = ref(false)
const trendChartRef = ref()
const creditChartRef = ref()
let trendChart = null
let creditChart = null

// ── 问候 ──────────────────────────────────────────────────────────────────────
const nickname = computed(() => authStore.userInfo?.nickname || authStore.userInfo?.username || '用户')
const greetingText = computed(() => {
  const h = new Date().getHours()
  if (h < 6)  return '夜深了'
  if (h < 12) return '早上好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})
const todayStr = computed(() => {
  const d = new Date()
  return `${d.getFullYear()} 年 ${d.getMonth()+1} 月 ${d.getDate()} 日`
})

// ── 统计数据 ──────────────────────────────────────────────────────────────────
const totalImages   = ref(0)
const todayImages   = ref(0)
const creditBalance  = ref(0)
const creditConsumed = ref(0)
const creditRecharged = ref(0)

const statCards = computed(() => [
  {
    label: '累计生成',
    value: totalImages.value.toLocaleString(),
    icon: 'Picture',
    bg: '#eff6ff',
    color: '#3b82f6',
    badge: '张',
  },
  {
    label: '今日生成',
    value: todayImages.value.toLocaleString(),
    icon: 'MagicStick',
    bg: '#f0fdf4',
    color: '#10b981',
    badge: '张',
  },
  {
    label: '剩余积分',
    value: creditBalance.value.toLocaleString(),
    icon: 'Coin',
    bg: '#fffbeb',
    color: '#f59e0b',
    badge: null,
  },
  {
    label: '累计消耗',
    value: creditConsumed.value.toLocaleString(),
    icon: 'TrendCharts',
    bg: '#fdf4ff',
    color: '#a855f7',
    badge: '积分',
  },
])

// ── 画廊 ──────────────────────────────────────────────────────────────────────
const galleryItems = ref([])

// ── 工具 ──────────────────────────────────────────────────────────────────────
const formatDate = (d) =>
  `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`

// ── 加载数据 ──────────────────────────────────────────────────────────────────
const loadStats = async () => {
  loading.value = true
  try {
    const today = formatDate(new Date())
    const [balRes, allRes, todayRes] = await Promise.all([
      getBalance(),
      getImageHistory({ pageSize: 1, page: 1 }),
      getImageHistory({ pageSize: 1, page: 1, startDate: today, endDate: today }),
    ])
    creditBalance.value   = balRes.data?.balance       || 0
    creditConsumed.value  = balRes.data?.totalConsumed  || 0
    creditRecharged.value = balRes.data?.totalRecharged || 0
    totalImages.value     = allRes.data?.total          || 0
    todayImages.value     = todayRes.data?.total        || 0
  } catch {}
  finally { loading.value = false }
}

const loadGallery = async () => {
  galleryLoading.value = true
  try {
    const res = await getImageHistory({ pageSize: 8, page: 1 })
    const records = res.data?.list || []
    galleryItems.value = records
      .flatMap(r => (r.genThumbnails || []).map(url => ({
        url,
        prompt: r.prompt,
        model: r.model,
      })))
      .slice(0, 8)
  } catch {}
  finally { galleryLoading.value = false }
}

const loadChart = async () => {
  chartLoading.value = true
  try {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date()
      d.setDate(d.getDate() - (6 - i))
      return d
    })
    const labels = days.map(d => `${d.getMonth()+1}/${d.getDate()}`)
    const counts = await Promise.all(
      days.map(d => {
        const s = formatDate(d)
        return getImageHistory({ pageSize: 1, page: 1, startDate: s, endDate: s })
          .then(r => r.data?.total || 0)
          .catch(() => 0)
      })
    )
    await nextTick()
    if (!trendChartRef.value) return
    trendChart = echarts.init(trendChartRef.value)
    trendChart.setOption({
      tooltip: { trigger: 'axis', axisPointer: { type: 'none' } },
      grid: { left: 0, right: 16, top: 16, bottom: 0, containLabel: true },
      xAxis: {
        type: 'category', data: labels,
        axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { color: '#94a3b8', fontSize: 12 },
      },
      yAxis: {
        type: 'value', minInterval: 1,
        splitLine: { lineStyle: { color: '#f1f5f9' } },
        axisLabel: { color: '#94a3b8', fontSize: 12 },
      },
      series: [{
        data: counts, type: 'line', smooth: true,
        symbol: 'circle', symbolSize: 6,
        lineStyle: { color: '#3b82f6', width: 2.5 },
        itemStyle: { color: '#3b82f6', borderColor: '#fff', borderWidth: 2 },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(59,130,246,0.18)' },
            { offset: 1, color: 'rgba(59,130,246,0)' },
          ]),
        },
      }],
    })
    window.addEventListener('resize', () => trendChart?.resize())
  } catch {}
  finally { chartLoading.value = false }
}

const loadCreditChart = async () => {
  await nextTick()
  if (!creditChartRef.value) return
  const used = creditConsumed.value
  const remain = creditBalance.value
  creditChart = echarts.init(creditChartRef.value)
  creditChart.setOption({
    series: [{
      type: 'pie', radius: ['72%', '90%'],
      startAngle: 90, silent: true,
      label: { show: false },
      data: [
        { value: remain, itemStyle: { color: '#3b82f6', borderRadius: 4 } },
        { value: used,   itemStyle: { color: '#f59e0b', borderRadius: 4 } },
        ...(remain === 0 && used === 0
          ? [{ value: 1, itemStyle: { color: '#f1f5f9' } }]
          : []),
      ],
    }],
  })
  window.addEventListener('resize', () => creditChart?.resize())
}

onMounted(async () => {
  await Promise.all([loadStats(), loadGallery()])
  await nextTick()
  loadChart()
  loadCreditChart()
})
</script>

<style scoped>
.dashboard { display: flex; flex-direction: column; gap: 20px; }

/* ── 问候 ─────────────────────────────────────────────────────────────── */
.greeting-row {
  display: flex; align-items: center; justify-content: space-between;
}
.greeting-title {
  font-size: 22px; font-weight: 800; color: var(--text-primary);
  letter-spacing: -0.3px; margin-bottom: 4px;
}
.greeting-sub { font-size: 13px; color: var(--text-muted); }
.cta-btn {
  height: 40px; padding: 0 20px;
  background: var(--brand-gradient) !important;
  border: none !important;
  font-weight: 600; font-size: 14px;
  border-radius: var(--radius-md) !important;
  gap: 6px;
}

/* ── 统计卡片 ─────────────────────────────────────────────────────────── */
.stat-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  padding: 18px 20px;
  display: flex; align-items: center; gap: 14px;
  box-shadow: var(--card-shadow);
  transition: box-shadow var(--transition-base);
}
.stat-card:hover { box-shadow: var(--card-shadow-hover); }

.stat-icon-wrap {
  width: 46px; height: 46px; border-radius: var(--radius-md);
  display: flex; align-items: center; justify-content: center;
  font-size: 20px; flex-shrink: 0;
}
.stat-body { flex: 1; }
.stat-value { font-size: 22px; font-weight: 700; color: var(--text-primary); }
.stat-label { font-size: 12px; color: var(--text-muted); margin-top: 2px; }
.stat-badge {
  font-size: 11px; color: var(--text-placeholder);
  background: var(--page-bg); padding: 2px 8px; border-radius: 20px;
}

/* ── 面板通用 ─────────────────────────────────────────────────────────── */
.panel {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  padding: 20px;
  box-shadow: var(--card-shadow);
  height: 100%;
}
.panel-head {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 16px;
}
.panel-title { font-size: 14px; font-weight: 600; color: var(--text-primary); }
.panel-sub   { font-size: 12px; color: var(--text-muted); }

/* ── 趋势图 ───────────────────────────────────────────────────────────── */
.mid-row { align-items: stretch; }
.trend-chart { height: 200px; }

/* ── 积分面板 ─────────────────────────────────────────────────────────── */
.credit-panel { display: flex; flex-direction: column; }
.credit-center { flex: 1; display: flex; justify-content: center; align-items: center; }
.credit-ring-wrap { position: relative; display: flex; align-items: center; justify-content: center; }
.credit-chart { width: 130px; height: 130px; }
.credit-ring-label {
  position: absolute; text-align: center; pointer-events: none;
}
.credit-big  { font-size: 22px; font-weight: 700; color: var(--text-primary); }
.credit-tiny { font-size: 11px; color: var(--text-muted); margin-top: 2px; }
.credit-rows { display: flex; flex-direction: column; gap: 8px; margin-top: 16px; }
.credit-row  { display: flex; align-items: center; gap: 8px; font-size: 13px; }
.cr-dot  { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.cr-label { color: var(--text-muted); flex: 1; }
.cr-val  { font-weight: 600; color: var(--text-primary); }

/* ── 画廊 ─────────────────────────────────────────────────────────────── */
.gallery-panel {}
.gallery-loading, .gallery-empty {
  display: flex; align-items: center; justify-content: center;
  gap: 10px; height: 180px; color: var(--text-muted); font-size: 14px;
  flex-direction: column;
}
.gallery-empty .el-icon { font-size: 36px; color: var(--text-placeholder); }

.gallery-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 10px;
}
.gallery-item {
  aspect-ratio: 1;
  border-radius: var(--radius-md);
  overflow: hidden;
  cursor: pointer;
  position: relative;
  background: var(--page-bg);
}
.gallery-item img {
  width: 100%; height: 100%; object-fit: cover;
  transition: transform var(--transition-slow);
  display: block;
}
.gallery-item:hover img { transform: scale(1.05); }
.gallery-mask {
  position: absolute; inset: 0;
  background: linear-gradient(to top, rgba(0,0,0,0.7) 0%, transparent 50%);
  opacity: 0; transition: opacity var(--transition-base);
  display: flex; flex-direction: column; justify-content: flex-end;
  padding: 8px;
}
.gallery-item:hover .gallery-mask { opacity: 1; }
.gallery-prompt {
  font-size: 10px; color: rgba(255,255,255,0.9); line-height: 1.4;
  overflow: hidden; display: -webkit-box;
  -webkit-line-clamp: 2; -webkit-box-orient: vertical;
  margin: 0 0 4px;
}
.gallery-model {
  font-size: 10px; color: rgba(255,255,255,0.6);
  font-family: var(--font-mono);
}

/* ── 动画 ─────────────────────────────────────────────────────────────── */
@keyframes spin { to { transform: rotate(360deg); } }
.spin { animation: spin 1s linear infinite; }
</style>
