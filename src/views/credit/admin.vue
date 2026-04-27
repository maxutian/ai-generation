<template>
  <div class="page-wrapper">
    <el-row :gutter="20">
      <!-- 左侧：用户积分余额 -->
      <el-col :span="14">
        <el-card>
          <template #header>
            <div class="card-header">
              <span style="font-weight:600;">用户积分余额</span>
              <div style="display:flex;gap:8px;">
                <el-input
                  v-model="balanceKeyword"
                  placeholder="搜索用户名/昵称"
                  size="small"
                  clearable
                  style="width:180px;"
                  @clear="handleBalanceSearch"
                  @keyup.enter="handleBalanceSearch"
                />
                <el-button size="small" type="primary" @click="handleBalanceSearch">搜索</el-button>
                <el-button size="small" @click="loadBalances">刷新</el-button>
              </div>
            </div>
          </template>
          <el-table :data="balanceList" v-loading="balanceLoading" stripe>
            <el-table-column prop="userId" label="用户ID" width="80" align="center" />
            <el-table-column label="用户名" width="120">
              <template #default="{ row }">
                {{ userMap[row.userId]?.username || '-' }}
              </template>
            </el-table-column>
            <el-table-column label="昵称" width="120">
              <template #default="{ row }">
                {{ userMap[row.userId]?.nickname || '-' }}
              </template>
            </el-table-column>
            <el-table-column prop="balance" label="余额" align="center">
              <template #default="{ row }">
                <el-tag type="warning" style="font-weight:600; font-size:14px;">
                  {{ row.balance }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="160" align="center">
              <template #default="{ row }">
                <el-button type="primary" size="small" @click="openRecharge(row)">充值</el-button>
                <el-button type="warning" size="small" @click="openAdjust(row)">调整</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-pagination
            v-model:current-page="balancePage"
            v-model:page-size="balancePageSize"
            :total="balanceTotal"
            :page-sizes="[10, 20, 50]"
            layout="total, sizes, prev, pager, next"
            style="margin-top: 12px; justify-content: flex-end;"
            @size-change="loadBalances"
            @current-change="loadBalances"
          />
        </el-card>
      </el-col>

      <!-- 右侧：定价配置 -->
      <el-col :span="10">
        <el-card>
          <template #header>
            <span style="font-weight:600;">积分定价配置</span>
          </template>
          <el-table :data="priceList" v-loading="priceLoading" stripe size="small">
            <el-table-column prop="model" label="模型" width="90" />
            <el-table-column prop="resolution" label="分辨率" width="70" align="center" />
            <el-table-column prop="credits" label="积分" width="120" align="center">
              <template #default="{ row }">
                <el-input-number
                  v-model="row.credits"
                  :min="1"
                  :max="9999"
                  size="small"
                  controls-position="right"
                  style="width: 110px;"
                />
              </template>
            </el-table-column>
            <el-table-column label="操作" align="center">
              <template #default="{ row }">
                <el-button type="primary" link size="small" @click="savePriceConfig(row)">
                  保存
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <!-- 退款异常记录 -->
    <el-card style="margin-top: 20px;">
      <template #header>
        <div class="card-header">
          <span style="font-weight:600;">
            退款异常记录
            <el-badge v-if="abnormalList.length" :value="abnormalList.length" type="danger" style="margin-left:6px;" />
          </span>
          <el-button size="small" @click="loadAbnormal">刷新</el-button>
        </div>
      </template>
      <el-empty v-if="!abnormalLoading && abnormalList.length === 0" description="暂无异常记录" :image-size="60" />
      <el-table v-else :data="abnormalList" v-loading="abnormalLoading" stripe>
        <el-table-column prop="id" label="OperationID" width="110" align="center" />
        <el-table-column label="用户" width="140">
          <template #default="{ row }">
            {{ userMap[row.userId]?.username || row.userId }}
            <span v-if="userMap[row.userId]?.nickname" style="color:#999; font-size:12px;">
              ({{ userMap[row.userId].nickname }})
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="amount" label="应退积分" width="90" align="center">
          <template #default="{ row }">
            <el-tag type="warning">{{ row.amount }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="130" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'REFUND_FAILED' ? 'danger' : 'warning'">
              {{ row.status === 'REFUND_FAILED' ? '超限/需人工' : '待重试' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="retryCount" label="已重试" width="80" align="center" />
        <el-table-column prop="description" label="原始操作" min-width="160" show-overflow-tooltip />
        <el-table-column prop="lastRefundError" label="最后错误" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <span style="color:#f56c6c; font-size:12px;">{{ row.lastRefundError || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="发生时间" width="155">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100" align="center" fixed="right">
          <template #default="{ row }">
            <el-button
              type="primary"
              size="small"
              :loading="refundingId === row.id"
              @click="manualRefund(row)"
            >
              手动退款
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 调整积分弹窗 -->
    <el-dialog v-model="adjustVisible" title="调整积分" width="400px">
      <el-form :model="adjustForm" label-width="80px">
        <el-form-item label="用户">
          <span>{{ adjustForm.username }}（{{ adjustForm.nickname }}）</span>
        </el-form-item>
        <el-form-item label="当前余额">
          <el-tag type="warning">{{ adjustForm.currentBalance }}</el-tag>
        </el-form-item>
        <el-form-item label="调整数量">
          <el-input-number
            v-model="adjustForm.amount"
            :min="-99999"
            :max="99999"
            style="width: 160px;"
          />
          <span style="margin-left:8px; color:#999; font-size:12px;">正数增加，负数扣减</span>
        </el-form-item>
        <el-form-item label="调整后">
          <el-tag :type="adjustForm.currentBalance + adjustForm.amount >= 0 ? 'success' : 'danger'">
            {{ adjustForm.currentBalance + adjustForm.amount }}
          </el-tag>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="adjustForm.description" placeholder="调整说明（可选）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustVisible = false">取消</el-button>
        <el-button type="primary" :loading="adjustLoading" @click="submitAdjust">
          确认调整
        </el-button>
      </template>
    </el-dialog>

    <!-- 充值弹窗 -->
    <el-dialog v-model="rechargeVisible" title="充值积分" width="400px">
      <el-form :model="rechargeForm" label-width="80px">
        <el-form-item label="用户">
          <span>{{ rechargeForm.username }}（{{ rechargeForm.nickname }}）</span>
        </el-form-item>
        <el-form-item label="当前余额">
          <el-tag type="warning">{{ rechargeForm.currentBalance }}</el-tag>
        </el-form-item>
        <el-form-item label="充值数量">
          <el-input-number
            v-model="rechargeForm.amount"
            :min="1"
            :max="99999"
            style="width: 160px;"
          />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="rechargeForm.description" placeholder="充值说明（可选）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rechargeVisible = false">取消</el-button>
        <el-button type="primary" :loading="rechargeLoading" @click="submitRecharge">
          确认充值
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
defineOptions({ name: 'CreditAdmin' })
import { useCreditAdmin } from './useCreditAdmin'

const {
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
  openRecharge,
  openAdjust,
  submitAdjust,
  submitRecharge,
  savePriceConfig,
  loadAbnormal,
  manualRefund,
  formatTime,
} = useCreditAdmin()
</script>

<style scoped>
.page-wrapper { padding: 20px; }
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
