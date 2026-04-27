import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import {
  adminGetAllBalances,
  adminRecharge,
  adminAdjustCredits,
  getPriceConfig,
  adminUpdatePriceConfig,
  adminGetAbnormalOperations,
  adminManualRefund,
} from '@/api/credits'
import { getUserList } from '@/api/user'

export function useCreditAdmin() {
  const balanceList = ref([])
  const balanceLoading = ref(false)
  const balancePage = ref(1)
  const balancePageSize = ref(10)
  const balanceTotal = ref(0)
  const balanceKeyword = ref('')
  const userMap = ref({})

  const priceList = ref([])
  const priceLoading = ref(false)

  const rechargeVisible = ref(false)
  const rechargeLoading = ref(false)
  const rechargeForm = ref({
    userId: null,
    username: '',
    nickname: '',
    currentBalance: 0,
    amount: 100,
    description: '管理员充值',
  })

  const adjustVisible = ref(false)
  const adjustLoading = ref(false)
  const adjustForm = ref({
    userId: null,
    username: '',
    nickname: '',
    currentBalance: 0,
    amount: 0,
    description: '管理员调整',
  })

  const abnormalList = ref([])
  const abnormalLoading = ref(false)
  const refundingId = ref(null)

  function handleBalanceSearch() {
    balancePage.value = 1
    loadBalances()
  }

  async function loadBalances() {
    balanceLoading.value = true
    try {
      const [balRes, userRes] = await Promise.all([
        adminGetAllBalances(),
        getUserList({
          page: balancePage.value,
          pageSize: balancePageSize.value,
          excludeSubAccounts: true,
          keyword: balanceKeyword.value || undefined,
        }),
      ])
      const users = userRes.data?.list || []
      balanceTotal.value = userRes.data?.total || 0

      users.forEach(u => {
        userMap.value[u.id] = u
      })

      const creditMap = Object.fromEntries((balRes.data || []).map(c => [c.userId, c]))
      balanceList.value = users.map(u => creditMap[u.id] ?? { userId: u.id, balance: 0 })
    } finally {
      balanceLoading.value = false
    }
  }

  async function loadPriceConfig() {
    priceLoading.value = true
    try {
      const res = await getPriceConfig()
      priceList.value = res.data || []
    } finally {
      priceLoading.value = false
    }
  }

  function openRecharge(row) {
    const user = userMap.value[row.userId] || {}
    rechargeForm.value = {
      userId: row.userId,
      username: user.username || String(row.userId),
      nickname: user.nickname || '',
      currentBalance: row.balance,
      amount: 100,
      description: '管理员充值',
    }
    rechargeVisible.value = true
  }

  function openAdjust(row) {
    const user = userMap.value[row.userId] || {}
    adjustForm.value = {
      userId: row.userId,
      username: user.username || String(row.userId),
      nickname: user.nickname || '',
      currentBalance: row.balance,
      amount: 0,
      description: '管理员调整',
    }
    adjustVisible.value = true
  }

  async function submitAdjust() {
    if (!Number.isInteger(adjustForm.value.amount)) {
      ElMessage.warning('请输入有效的整数')
      return
    }
    if (adjustForm.value.amount === 0) {
      ElMessage.warning('调整数量不能为 0')
      return
    }
    if (adjustForm.value.currentBalance + adjustForm.value.amount < 0) {
      ElMessage.warning('调整后余额不能为负数')
      return
    }
    adjustLoading.value = true
    try {
      await adminAdjustCredits({
        userId: adjustForm.value.userId,
        amount: adjustForm.value.amount,
        description: adjustForm.value.description || '管理员调整',
      })
      ElMessage.success('调整成功')
      adjustVisible.value = false
      loadBalances()
    } catch (e) {
      ElMessage.error(e.message || '调整失败')
    } finally {
      adjustLoading.value = false
    }
  }

  async function submitRecharge() {
    rechargeLoading.value = true
    try {
      await adminRecharge({
        userId: rechargeForm.value.userId,
        amount: rechargeForm.value.amount,
        description: rechargeForm.value.description || '管理员充值',
      })
      ElMessage.success('充值成功')
      rechargeVisible.value = false
      loadBalances()
    } catch (e) {
      ElMessage.error(e.message || '充值失败')
    } finally {
      rechargeLoading.value = false
    }
  }

  async function savePriceConfig(row) {
    try {
      await adminUpdatePriceConfig(row.id, { credits: row.credits, description: row.description })
      ElMessage.success('保存成功')
    } catch (e) {
      ElMessage.error(e.message || '保存失败')
    }
  }

  async function loadAbnormal() {
    abnormalLoading.value = true
    try {
      const res = await adminGetAbnormalOperations()
      abnormalList.value = res.data || []
    } finally {
      abnormalLoading.value = false
    }
  }

  async function manualRefund(row) {
    refundingId.value = row.id
    try {
      const res = await adminManualRefund(row.id)
      const status = res.data?.status
      if (status === 'REFUNDED') {
        ElMessage.success(`退款成功，已退还 ${row.amount} 积分`)
      } else {
        ElMessage.warning('退款执行失败，已重置为待重试，稍后定时任务会再次尝试')
      }
      loadAbnormal()
      loadBalances()
    } catch (e) {
      ElMessage.error(e.message || '操作失败')
    } finally {
      refundingId.value = null
    }
  }

  function formatTime(iso) {
    if (!iso) return '-'
    return iso.replace('T', ' ').slice(0, 19)
  }

  onMounted(() => {
    loadBalances()
    loadPriceConfig()
    loadAbnormal()
  })

  return {
    balanceList,
    balanceLoading,
    balancePage,
    balancePageSize,
    balanceTotal,
    balanceKeyword,
    userMap,
    priceList,
    priceLoading,
    rechargeVisible,
    rechargeLoading,
    rechargeForm,
    adjustVisible,
    adjustLoading,
    adjustForm,
    abnormalList,
    abnormalLoading,
    refundingId,
    handleBalanceSearch,
    loadBalances,
    loadPriceConfig,
    openRecharge,
    openAdjust,
    submitAdjust,
    submitRecharge,
    savePriceConfig,
    loadAbnormal,
    manualRefund,
    formatTime,
  }
}
