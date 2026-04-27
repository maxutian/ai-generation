<template>
  <div class="credit-admin-mobile">
    <el-tabs v-model="activePanel" stretch class="admin-tabs">
      <el-tab-pane label="余额" name="balances">
        <section class="mobile-section">
          <div class="section-header">
            <div>
              <h2 class="section-title">用户积分余额</h2>
              <p class="section-subtitle">共 {{ balanceTotal }} 个主账号</p>
            </div>
            <el-button
              circle
              :icon="Refresh"
              :loading="balanceLoading"
              @click="loadBalances"
            />
          </div>

          <div class="search-row">
            <el-input
              v-model="balanceKeyword"
              placeholder="搜索用户名/昵称"
              size="large"
              clearable
              @clear="handleBalanceSearch"
              @keyup.enter="handleBalanceSearch"
            />
            <el-button
              type="primary"
              size="large"
              class="icon-button"
              :icon="Search"
              @click="handleBalanceSearch"
            />
          </div>

          <div v-loading="balanceLoading" class="mobile-list">
            <el-empty
              v-if="!balanceLoading && balanceList.length === 0"
              description="暂无用户积分记录"
              :image-size="72"
            />
            <article
              v-for="row in balanceList"
              :key="row.userId"
              class="mobile-card balance-card"
            >
              <div class="card-topline">
                <div class="user-block">
                  <div class="user-name">{{ userName(row) }}</div>
                  <div class="user-meta">{{ userMeta(row) }}</div>
                </div>
                <div class="balance-pill">{{ row.balance }}</div>
              </div>
              <div class="card-actions">
                <el-button type="primary" @click="openRecharge(row)">充值</el-button>
                <el-button type="warning" @click="openAdjust(row)">调整</el-button>
              </div>
            </article>
          </div>

          <div class="mobile-pagination">
            <el-select
              v-model="balancePageSize"
              size="small"
              class="page-size-select"
              @change="handleBalanceSizeChange"
            >
              <el-option label="10条/页" :value="10" />
              <el-option label="20条/页" :value="20" />
              <el-option label="50条/页" :value="50" />
            </el-select>
            <el-pagination
              v-model:current-page="balancePage"
              small
              background
              :page-size="balancePageSize"
              :total="balanceTotal"
              :pager-count="5"
              layout="prev, pager, next"
              @current-change="loadBalances"
            />
          </div>
        </section>
      </el-tab-pane>

      <el-tab-pane label="定价" name="prices">
        <section class="mobile-section">
          <div class="section-header">
            <div>
              <h2 class="section-title">积分定价配置</h2>
              <p class="section-subtitle">调整模型单次消耗积分</p>
            </div>
            <el-button
              circle
              :icon="Refresh"
              :loading="priceLoading"
              @click="loadPriceConfig"
            />
          </div>

          <div v-loading="priceLoading" class="mobile-list">
            <el-empty
              v-if="!priceLoading && priceList.length === 0"
              description="暂无定价配置"
              :image-size="72"
            />
            <article
              v-for="row in priceList"
              :key="row.id"
              class="mobile-card price-card"
            >
              <div class="price-info">
                <div class="model-name">{{ row.model }}</div>
                <div class="user-meta">分辨率：{{ row.resolution || '-' }}</div>
              </div>
              <div class="price-editor">
                <el-input-number
                  v-model="row.credits"
                  :min="1"
                  :max="9999"
                  controls-position="right"
                  class="price-input"
                />
                <el-button type="primary" @click="savePriceConfig(row)">保存</el-button>
              </div>
            </article>
          </div>
        </section>
      </el-tab-pane>

      <el-tab-pane label="退款" name="refunds">
        <section class="mobile-section">
          <div class="section-header">
            <div>
              <h2 class="section-title">
                退款异常记录
                <el-badge
                  v-if="abnormalList.length"
                  :value="abnormalList.length"
                  type="danger"
                  class="title-badge"
                />
              </h2>
              <p class="section-subtitle">处理超限或重试失败的退款</p>
            </div>
            <el-button
              circle
              :icon="Refresh"
              :loading="abnormalLoading"
              @click="loadAbnormal"
            />
          </div>

          <div v-loading="abnormalLoading" class="mobile-list">
            <el-empty
              v-if="!abnormalLoading && abnormalList.length === 0"
              description="暂无异常记录"
              :image-size="72"
            />
            <article
              v-for="row in abnormalList"
              :key="row.id"
              class="mobile-card refund-card"
            >
              <div class="card-topline">
                <div>
                  <div class="operation-id">#{{ row.id }}</div>
                  <div class="user-name">{{ abnormalUserName(row) }}</div>
                </div>
                <el-tag :type="row.status === 'REFUND_FAILED' ? 'danger' : 'warning'">
                  {{ row.status === 'REFUND_FAILED' ? '超限/需人工' : '待重试' }}
                </el-tag>
              </div>

              <div class="refund-grid">
                <div>
                  <span>应退</span>
                  <strong>{{ row.amount }}</strong>
                </div>
                <div>
                  <span>重试</span>
                  <strong>{{ row.retryCount }}</strong>
                </div>
                <div>
                  <span>时间</span>
                  <strong>{{ formatTime(row.createdAt) }}</strong>
                </div>
              </div>

              <div class="refund-detail">
                <span>原始操作</span>
                <p>{{ row.description || '-' }}</p>
              </div>
              <div class="refund-detail error-detail">
                <span>最后错误</span>
                <p>{{ row.lastRefundError || '-' }}</p>
              </div>

              <el-button
                type="primary"
                class="refund-button"
                :loading="refundingId === row.id"
                @click="manualRefund(row)"
              >
                手动退款
              </el-button>
            </article>
          </div>
        </section>
      </el-tab-pane>
    </el-tabs>

    <el-dialog
      v-model="adjustVisible"
      title="调整积分"
      width="92%"
      class="credit-mobile-dialog"
      append-to-body
    >
      <el-form :model="adjustForm" label-width="76px" class="mobile-form">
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
            class="form-number"
          />
          <div class="form-tip">正数增加，负数扣减</div>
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
        <div class="dialog-actions">
          <el-button @click="adjustVisible = false">取消</el-button>
          <el-button type="primary" :loading="adjustLoading" @click="submitAdjust">
            确认调整
          </el-button>
        </div>
      </template>
    </el-dialog>

    <el-dialog
      v-model="rechargeVisible"
      title="充值积分"
      width="92%"
      class="credit-mobile-dialog"
      append-to-body
    >
      <el-form :model="rechargeForm" label-width="76px" class="mobile-form">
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
            class="form-number"
          />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="rechargeForm.description" placeholder="充值说明（可选）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-actions">
          <el-button @click="rechargeVisible = false">取消</el-button>
          <el-button type="primary" :loading="rechargeLoading" @click="submitRecharge">
            确认充值
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
defineOptions({ name: 'CreditAdminMobile' })

import { ref } from 'vue'
import { Refresh, Search } from '@element-plus/icons-vue'
import { useCreditAdmin } from './useCreditAdmin'

const activePanel = ref('balances')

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
  loadPriceConfig,
  openRecharge,
  openAdjust,
  submitAdjust,
  submitRecharge,
  savePriceConfig,
  loadAbnormal,
  manualRefund,
  formatTime,
} = useCreditAdmin()

function getUser(row) {
  return userMap.value[row.userId] || {}
}

function userName(row) {
  return getUser(row).username || String(row.userId)
}

function userMeta(row) {
  const nickname = getUser(row).nickname
  return nickname ? `ID ${row.userId} / ${nickname}` : `ID ${row.userId}`
}

function abnormalUserName(row) {
  const user = userMap.value[row.userId] || {}
  const username = user.username || String(row.userId)
  return user.nickname ? `${username}（${user.nickname}）` : username
}

function handleBalanceSizeChange() {
  balancePage.value = 1
  loadBalances()
}
</script>

<style scoped>
.credit-admin-mobile {
  min-height: 100%;
  padding: 12px;
  background: #f6f7fb;
}

.admin-tabs {
  min-width: 0;
}

.admin-tabs :deep(.el-tabs__header) {
  margin: 0 0 12px;
  padding: 4px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}

.admin-tabs :deep(.el-tabs__nav-wrap::after) {
  display: none;
}

.admin-tabs :deep(.el-tabs__item) {
  height: 36px;
  line-height: 36px;
  border-radius: 6px;
  font-size: 14px;
}

.mobile-section {
  padding: 12px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}

.section-header,
.card-topline {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.section-header {
  margin-bottom: 12px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: #111827;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.35;
}

.section-subtitle,
.user-meta {
  margin: 4px 0 0;
  color: #6b7280;
  font-size: 12px;
  line-height: 1.4;
}

.search-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 44px;
  gap: 8px;
  margin-bottom: 12px;
}

.icon-button {
  width: 44px;
  padding: 0;
}

.mobile-list {
  display: flex;
  min-height: 120px;
  flex-direction: column;
  gap: 10px;
}

.mobile-card {
  padding: 12px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.04);
}

.user-block {
  min-width: 0;
}

.user-name,
.model-name {
  overflow: hidden;
  color: #111827;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.balance-pill {
  flex-shrink: 0;
  min-width: 72px;
  padding: 7px 10px;
  border-radius: 8px;
  background: #fff7ed;
  color: #b45309;
  font-size: 20px;
  font-weight: 800;
  line-height: 1;
  text-align: center;
}

.card-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.card-actions :deep(.el-button),
.price-editor :deep(.el-button),
.refund-button {
  width: 100%;
  margin-left: 0;
}

.mobile-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
}

.page-size-select {
  width: 94px;
  flex-shrink: 0;
}

.mobile-pagination :deep(.el-pagination) {
  min-width: 0;
  flex-wrap: nowrap;
}

.price-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.price-info {
  min-width: 0;
}

.price-editor {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 76px;
  gap: 8px;
}

.price-input,
.form-number {
  width: 100%;
}

.operation-id {
  color: #6b7280;
  font-size: 12px;
  line-height: 1.4;
}

.refund-grid {
  display: grid;
  grid-template-columns: 72px 72px minmax(0, 1fr);
  gap: 8px;
  margin-top: 12px;
}

.refund-grid div,
.refund-detail {
  min-width: 0;
  padding: 8px;
  border-radius: 8px;
  background: #f9fafb;
}

.refund-grid span,
.refund-detail span {
  display: block;
  color: #6b7280;
  font-size: 12px;
  line-height: 1.3;
}

.refund-grid strong {
  display: block;
  overflow: hidden;
  margin-top: 4px;
  color: #111827;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.refund-detail {
  margin-top: 8px;
}

.refund-detail p {
  display: -webkit-box;
  overflow: hidden;
  margin: 4px 0 0;
  color: #374151;
  font-size: 13px;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.error-detail p {
  color: #dc2626;
}

.refund-button {
  margin-top: 12px;
}

.form-tip {
  margin-top: 6px;
  color: #6b7280;
  font-size: 12px;
  line-height: 1.4;
}

.dialog-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.dialog-actions :deep(.el-button) {
  width: 100%;
  margin-left: 0;
}

:deep(.credit-mobile-dialog .el-dialog__body) {
  padding: 12px 16px 4px;
}

:deep(.credit-mobile-dialog .el-dialog__footer) {
  padding: 8px 16px 16px;
}

.mobile-form :deep(.el-form-item) {
  margin-bottom: 16px;
}

@media (min-width: 768px) {
  .credit-admin-mobile {
    max-width: 720px;
    margin: 0 auto;
    padding: 20px;
  }
}
</style>
