<template>
  <div class="page-wrapper">
    <!-- 余额卡片（子账号只显示累计消费） -->
    <el-row :gutter="20" class="stat-row">
      <el-col v-if="!isSubAccount" :span="8">
        <el-card class="balance-card">
          <div class="balance-inner">
            <div class="balance-label">当前积分余额</div>
            <div class="balance-value">{{ balance }}</div>
            <div class="balance-hint">1积分 ≈ ¥0.1</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="isSubAccount ? 12 : 8">
        <el-card class="stat-card">
          <div class="stat-inner">
            <div class="stat-label">累计消费</div>
            <div class="stat-value red">{{ totalConsumed }}</div>
            <div v-if="isSubAccount && creditLimit != null" class="stat-hint">上限：{{ creditLimit }}</div>
          </div>
        </el-card>
      </el-col>
      <el-col v-if="!isSubAccount" :span="8">
        <el-card class="stat-card">
          <div class="stat-inner">
            <div class="stat-label">累计充值</div>
            <div class="stat-value green">{{ totalRecharged }}</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 刷新按钮 -->
    <div style="display:flex; justify-content:flex-end; margin-bottom:12px">
      <el-button :icon="Refresh" :loading="refreshing" @click="handleRefresh">刷新数据</el-button>
    </div>

    <!-- 消耗积分说明
    <el-card class="price-card" style="margin-bottom: 20px;">
      <template #header>
        <span style="font-weight:600;">积分消耗说明</span>
      </template>
      <el-table :data="visiblePrices" stripe size="small">
        <el-table-column prop="description" label="操作类型" />
        <el-table-column prop="resolution" label="分辨率" width="80" align="center" />
        <el-table-column prop="credits" label="消耗积分" width="100" align="center">
          <template #default="{ row }">
            <el-tag type="warning">{{ row.credits }} 分</el-tag>
          </template>
        </el-table-column>
      </el-table>
    </el-card> -->

    <!-- 流水记录 -->
    <el-card>
      <template #header>
        <div style="display:flex;align-items:center;justify-content:space-between">
          <span style="font-weight:600;">积分流水</span>
          <el-select
            v-if="!isSubAccount && subAccounts.length > 0"
            v-model="filterSubAccountId"
            placeholder="全部（含子账号）"
            clearable
            size="small"
            style="width:160px"
            @change="handleSubAccountFilter"
          >
            <el-option label="自己（主账号）" :value="0" />
            <el-option v-for="s in subAccounts" :key="s.subUserId" :label="s.username || s.nickname || s.subUserId" :value="s.subUserId" />
          </el-select>
        </div>
      </template>

      <el-table :data="transactions" v-loading="loading" stripe>
        <el-table-column label="时间" prop="createdAt" width="180">
          <template #default="{ row }">
            {{ formatTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="类型" prop="type" width="110" align="center">
          <template #default="{ row }">
            <el-tag :type="typeTagMap[row.type]?.type" size="small">
              {{ typeTagMap[row.type]?.label || row.type }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="变动" prop="amount" width="100" align="center">
          <template #default="{ row }">
            <span :class="row.amount > 0 ? 'amount-plus' : 'amount-minus'">
              {{ row.amount > 0 ? '+' : '' }}{{ row.amount }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="余额" prop="balanceAfter" width="100" align="center" />
        <el-table-column label="说明">
          <template #default="{ row }">{{ formatDescription(row.description) }}</template>
        </el-table-column>
        <el-table-column label="子账号" width="120">
          <template #default="{ row }">
            <span v-if="row.subAccountUsername" style="color:#666;font-size:12px">
              {{ row.subAccountUsername }}
            </span>
            <span v-else style="color:#ccc">—</span>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="page"
          :page-size="pageSize"
          :total="total"
          layout="total, prev, pager, next"
          @current-change="loadTransactions"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup>
defineOptions({ name: 'CreditBalance' })
import { ref, computed, onMounted, onActivated } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { getBalance, getTransactions, getPriceConfig } from '@/api/credits'
import { listMySubAccounts } from '@/api/subAccount'
import { useAuthStore } from '@/store/auth'
import { IMAGE_MODELS } from '@/api/imageStudio'

// 将 description 中的 model id 替换为可读名称
function formatDescription(desc) {
  if (!desc) return desc
  let result = desc
  for (const m of IMAGE_MODELS) {
    result = result.replace(m.id, m.name)
  }
  return result
}

const authStore = useAuthStore()

const balance        = ref(0)
const totalConsumed  = ref(0)
const totalRecharged = ref(0)
const isSubAccount   = ref(false)
const creditLimit    = ref(null)
const transactions   = ref([])
const priceList      = ref([])
const isAdmin        = computed(() => authStore.roles?.includes('admin'))
const visiblePrices  = computed(() =>
  priceList.value.filter(c => isAdmin.value || c.model !== 'gemini-flash-comfly')
)
const loading            = ref(false)
const refreshing         = ref(false)
const page               = ref(1)
const pageSize           = ref(10)
const total              = ref(0)
const subAccounts        = ref([])
const filterSubAccountId = ref(null)

const typeTagMap = {
  RECHARGE:     { label: '充值',      type: 'success' },
  CONSUME:      { label: '消费',      type: 'danger'  },
  ADMIN_ADJUST: { label: '管理员调整', type: 'warning' },
  REFUND:       { label: '退款',      type: 'info'    },
}

function formatTime(str) {
  if (!str) return ''
  return str.replace('T', ' ').substring(0, 19)
}

async function loadBalance() {
  const res = await getBalance()
  const data = res.data
  balance.value        = data?.balance       ?? 0
  totalConsumed.value  = data?.totalConsumed  ?? 0
  totalRecharged.value = data?.totalRecharged ?? 0
  isSubAccount.value   = data?.isSubAccount  ?? false
  creditLimit.value    = data?.creditLimit   ?? null
  authStore.credits    = balance.value
}

async function loadTransactions() {
  loading.value = true
  try {
    const res = await getTransactions({
      page:         page.value,
      pageSize:     pageSize.value,
      subAccountId: filterSubAccountId.value != null ? filterSubAccountId.value : undefined,
    })
    transactions.value = res.data?.list  || []
    total.value        = res.data?.total || 0
  } finally {
    loading.value = false
  }
}

function handleSubAccountFilter() {
  page.value = 1
  loadTransactions()
}

async function loadPriceConfig() {
  const res = await getPriceConfig()
  priceList.value = res.data || []
}

async function handleRefresh() {
  refreshing.value = true
  try {
    await Promise.all([loadBalance(), loadTransactions()])
  } finally {
    refreshing.value = false
  }
}

onMounted(async () => {
  await loadBalance()
  loadTransactions()
  loadPriceConfig()
  if (!isSubAccount.value) {
    try {
      const res = await listMySubAccounts()
      subAccounts.value = res.data ?? []
    } catch { /* 忽略 */ }
  }
})

onActivated(() => {
  loadBalance()
  loadTransactions()
})
</script>

<style scoped>
.page-wrapper {
  padding: 20px;
}
.stat-row {
  margin-bottom: 20px;
}
.balance-card {
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: #fff;
  border: none;
}
.balance-inner {
  text-align: center;
  padding: 10px 0;
}
.balance-label {
  font-size: 14px;
  opacity: 0.9;
}
.balance-value {
  font-size: 48px;
  font-weight: 700;
  line-height: 1.2;
  margin: 8px 0;
}
.balance-hint {
  font-size: 12px;
  opacity: 0.8;
}
.stat-card { height: 100%; }
.stat-inner {
  text-align: center;
  padding: 16px 0;
}
.stat-label {
  font-size: 14px;
  color: #64748b;
  margin-bottom: 8px;
}
.stat-value {
  font-size: 32px;
  font-weight: 700;
}
.stat-value.red   { color: #ef4444; }
.stat-value.green { color: #10b981; }
.stat-hint { font-size: 12px; color: #94a3b8; margin-top: 4px; }

.amount-plus { color: #10b981; font-weight: 600; }
.amount-minus { color: #ef4444; font-weight: 600; }

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
