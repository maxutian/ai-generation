<template>
  <div class="dashboard">
    <!-- 统计卡片 -->
    <el-row :gutter="20" class="stat-row">
      <el-col :span="6" v-for="stat in stats" :key="stat.label">
        <div class="stat-card" :style="{ '--card-color': stat.color }">
          <div class="stat-icon">
            <el-icon><component :is="stat.icon" /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stat.value }}</div>
            <div class="stat-label">{{ stat.label }}</div>
          </div>
          <div class="stat-trend">
            <el-icon :class="stat.trend > 0 ? 'trend-up' : 'trend-down'">
              <Top v-if="stat.trend > 0" /><Bottom v-else />
            </el-icon>
            <span :class="stat.trend > 0 ? 'trend-up' : 'trend-down'">{{ Math.abs(stat.trend) }}%</span>
          </div>
        </div>
      </el-col>
    </el-row>

    <!-- 图表区 -->
    <el-row :gutter="20" class="chart-row">
      <el-col :span="16">
        <el-card shadow="never">
          <template #header>
            <div class="card-header">
              <span class="card-title">近7天销售趋势</span>
              <el-radio-group v-model="chartType" size="small">
                <el-radio-button label="bar">柱状图</el-radio-button>
                <el-radio-button label="line">折线图</el-radio-button>
              </el-radio-group>
            </div>
          </template>
          <div ref="salesChartRef" class="chart-container"></div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="never">
          <template #header>
            <span class="card-title">商品分类占比</span>
          </template>
          <div ref="pieChartRef" class="chart-container"></div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 最新订单 -->
    <el-card shadow="never" class="table-card">
      <template #header>
        <div class="card-header">
          <span class="card-title">最新订单</span>
          <el-button type="primary" link>查看全部</el-button>
        </div>
      </template>
      <el-table :data="recentOrders" stripe>
        <el-table-column prop="orderId" label="订单号" width="160" />
        <el-table-column prop="product" label="商品" />
        <el-table-column prop="customer" label="客户" width="120" />
        <el-table-column prop="amount" label="金额" width="100">
          <template #default="{ row }">
            <span class="amount">¥{{ row.amount }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusMap[row.status].type" size="small">
              {{ statusMap[row.status].label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="time" label="时间" width="160" />
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
defineOptions({ name: 'Dashboard' })
import { ref, onMounted, watch, nextTick } from 'vue'
import * as echarts from 'echarts'

const chartType = ref('bar')
const salesChartRef = ref()
const pieChartRef = ref()
let salesChart = null
let pieChart = null

const stats = [
  { label: '总用户数', value: '12,568', icon: 'UserFilled', color: '#3b82f6', trend: 12.5 },
  { label: '本月销售额', value: '¥89,320', icon: 'TrendCharts', color: '#10b981', trend: 8.3 },
  { label: '商品总数', value: '3,254', icon: 'Goods', color: '#f59e0b', trend: -2.1 },
  { label: '今日订单', value: '248', icon: 'DocumentCopy', color: '#8b5cf6', trend: 5.7 },
]

const statusMap = {
  paid: { label: '已付款', type: 'success' },
  pending: { label: '待处理', type: 'warning' },
  shipped: { label: '已发货', type: '' },
  cancelled: { label: '已取消', type: 'danger' },
}

const recentOrders = Array.from({ length: 8 }, (_, i) => ({
  orderId: `ORD-2024${String(1000 + i).padStart(4, '0')}`,
  product: `商品 ${i + 1}`,
  customer: `客户${i + 1}`,
  amount: (Math.random() * 500 + 50).toFixed(2),
  status: ['paid', 'pending', 'shipped', 'cancelled'][i % 4],
  time: new Date(Date.now() - i * 3600000).toLocaleString(),
}))

const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const salesData = [320, 480, 390, 620, 550, 710, 680]
const orderData = [42, 65, 51, 88, 72, 96, 84]

const initSalesChart = () => {
  salesChart = echarts.init(salesChartRef.value)
  updateSalesChart()
}

const updateSalesChart = () => {
  const option = {
    tooltip: { trigger: 'axis' },
    legend: { data: ['销售额', '订单量'] },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: { type: 'category', data: days },
    yAxis: [
      { type: 'value', name: '销售额(元)' },
      { type: 'value', name: '订单量' },
    ],
    series: [
      {
        name: '销售额',
        type: chartType.value,
        data: salesData,
        itemStyle: { color: '#3b82f6' },
        smooth: true,
        areaStyle: chartType.value === 'line' ? { opacity: 0.1 } : undefined,
      },
      {
        name: '订单量',
        type: chartType.value,
        yAxisIndex: 1,
        data: orderData,
        itemStyle: { color: '#10b981' },
        smooth: true,
      },
    ],
  }
  salesChart.setOption(option)
}

const initPieChart = () => {
  pieChart = echarts.init(pieChartRef.value)
  pieChart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 0 },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['50%', '45%'],
      data: [
        { value: 38, name: '电子产品' },
        { value: 26, name: '服装' },
        { value: 18, name: '食品' },
        { value: 12, name: '其他' },
        { value: 6, name: '美妆' },
      ],
      itemStyle: { borderRadius: 6 },
      label: { show: false },
    }],
    color: ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'],
  })
}

watch(chartType, () => {
  updateSalesChart()
})

onMounted(() => {
  nextTick(() => {
    initSalesChart()
    initPieChart()
    window.addEventListener('resize', () => {
      salesChart?.resize()
      pieChart?.resize()
    })
  })
})
</script>

<style scoped>
.dashboard { display: flex; flex-direction: column; gap: 20px; }

.stat-card {
  background: white;
  border-radius: 12px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.06);
  border: 1px solid #f1f5f9;
  position: relative;
  overflow: hidden;
}
.stat-card::before {
  content: '';
  position: absolute;
  top: 0; left: 0;
  width: 4px; height: 100%;
  background: var(--card-color);
}

.stat-icon {
  width: 48px; height: 48px;
  border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  background: color-mix(in srgb, var(--card-color) 12%, transparent);
  color: var(--card-color);
  font-size: 22px;
  flex-shrink: 0;
}

.stat-info { flex: 1; }
.stat-value { font-size: 22px; font-weight: 700; color: #1e293b; }
.stat-label { font-size: 13px; color: #64748b; margin-top: 2px; }

.stat-trend { display: flex; align-items: center; gap: 2px; font-size: 13px; font-weight: 600; }
.trend-up { color: #10b981; }
.trend-down { color: #ef4444; }

.chart-container { height: 280px; }

.card-header {
  display: flex; align-items: center; justify-content: space-between;
}
.card-title { font-weight: 600; color: #1e293b; font-size: 15px; }

.amount { color: #3b82f6; font-weight: 600; }
.table-card { margin-top: 0; }
</style>
