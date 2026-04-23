<template>
  <div class="prompt-history-page">

    <!-- 顶栏 -->
    <div class="top-bar">
      <div class="top-bar-left">
        <h2 class="page-title">提示词历史</h2>
        <span class="page-count">共 {{ total }} 条</span>
      </div>
      <div class="top-bar-right">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          format="YYYY-MM-DD"
          value-format="YYYY-MM-DD"
          clearable size="small"
          style="width:260px"
          @change="handleFilterChange"
        />
        <el-select
          v-if="isAdmin"
          v-model="filterSubUserId"
          placeholder="全部用户"
          clearable filterable
          :filter-method="fetchUserOptions"
          :loading="userLoading"
          size="small"
          style="width:160px"
          @change="handleFilterChange"
          @clear="handleFilterChange"
        >
          <el-option v-for="u in userOptions" :key="u.value" :label="u.label" :value="u.value" />
        </el-select>
        <el-select
          v-if="!isAdmin && subAccounts.length > 0"
          v-model="filterSubUserId"
          placeholder="全部（含子账号）"
          clearable
          size="small"
          style="width:160px"
          @change="handleFilterChange"
          @clear="handleFilterChange"
        >
          <el-option label="自己（主账号）" :value="String(authStore.userInfo?.id)" />
          <el-option v-for="s in subAccounts" :key="s.subUserId" :label="s.username || s.subUserId" :value="String(s.subUserId)" />
        </el-select>
        <!-- <el-tag v-if="isViewingSub" size="small" type="primary" style="margin-left:4px">
          正在查看：{{ viewingSubName }}
        </el-tag> -->
        <el-button size="small" plain @click="handleReset">重置</el-button>
        <el-button size="small" plain :icon="Refresh" :loading="loading" @click="fetchList" />
      </div>
    </div>

    <!-- 内容区 -->
    <div class="history-body" v-loading="loading">

      <!-- 空状态 -->
      <div v-if="!loading && !list.length" class="result-empty">
        <div class="empty-illustration">
          <div class="empty-circle c1"></div>
          <div class="empty-circle c2"></div>
          <div class="empty-circle c3"></div>
          <el-icon class="empty-icon"><Clock /></el-icon>
        </div>
        <p>{{ dateRange ? '该时间段暂无记录' : '暂无提示词生成历史' }}</p>
        <p class="empty-sub">去提示词生成页上传图片分析后，记录会自动保存在这里</p>
        <el-button v-if="!dateRange" type="primary" plain size="small"
          @click="$router.push('/prompt/promptGen')">去生成提示词</el-button>
      </div>

      <!-- 记录列表 -->
      <div v-else class="record-list">
        <div v-for="record in list" :key="record.id" class="record-card">

          <!-- 卡片头部 -->
          <div class="record-header">
            <span class="record-time">{{ formatTime(record.createdAt) }}</span>
            <el-tag v-if="(isAdmin || subAccounts.length > 0) && record.username" size="small" type="primary">
              <span class="record-user-inner"><el-icon><User /></el-icon>{{ record.username }}</span>
            </el-tag>
            <el-tag v-if="record.presetName" size="small" type="purple" class="preset-tag">{{ record.presetName }}</el-tag>
            <el-tag v-else size="small" type="info">通用分析</el-tag>
          </div>

          <!-- 主体：原图 + 提示词结果 -->
          <div class="record-body">

            <!-- 原图缩略图 -->
            <div class="record-image" v-if="record.imageThumbnail">
              <img
                :src="record.imageThumbnail"
                class="thumb-img"
                loading="lazy"
                @click="openPreview(record.imageUrl)"
              />
              <div class="thumb-mask" @click="openPreview(record.imageUrl)">
                <el-icon><ZoomIn /></el-icon>
              </div>
            </div>
            <div class="record-image no-image" v-else>
              <el-icon><Picture /></el-icon>
            </div>

            <!-- 右侧内容 -->
            <div class="record-content">

              <!-- 提示词 -->
              <div class="content-section">
                <div class="content-label"><el-icon><EditPen /></el-icon> 提示词</div>
                <div class="prompt-text">{{ record.prompt }}</div>
              </div>

              <!-- 标签 -->
              <div class="content-section" v-if="record.tags?.length">
                <div class="content-label"><el-icon><PriceTag /></el-icon> 标签</div>
                <div class="tags-wrap">
                  <el-tag
                    v-for="tag in record.tags" :key="tag"
                    size="small" class="record-tag"
                  >{{ tag }}</el-tag>
                </div>
              </div>

              <!-- 描述 -->
              <div class="content-section" v-if="record.description">
                <div class="content-label"><el-icon><Document /></el-icon> 描述</div>
                <div class="desc-text">{{ record.description }}</div>
              </div>

            </div>
          </div>

        </div>
      </div>

      <!-- 分页 -->
      <div class="pagination-wrap" v-if="total > pageSize">
        <el-pagination
          v-model:current-page="page"
          :page-size="pageSize"
          :total="total"
          layout="prev, pager, next, total"
          background
          @current-change="fetchList"
        />
      </div>
    </div>

    <!-- 大图预览 -->
    <el-image-viewer
      v-if="previewVisible"
      :url-list="[previewUrl]"
      @close="previewVisible = false"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Clock, ZoomIn, Picture, Refresh, EditPen, PriceTag, Document, User } from '@element-plus/icons-vue'
import { getPromptHistory } from '@/api/promptHistory'
import { listMySubAccounts } from '@/api/subAccount'
import { getUserList } from '@/api/user'
import { useAuthStore } from '@/store/auth'

defineOptions({ name: 'PromptHistory' })

const authStore = useAuthStore()
const isAdmin   = computed(() => authStore.roles?.includes('admin'))

// ── 状态 ──────────────────────────────────────────────────────────────────────
const list             = ref([])
const total            = ref(0)
const page             = ref(1)
const pageSize         = ref(10)
const loading          = ref(false)
const dateRange        = ref(null)
const filterSubUserId  = ref('')
const subAccounts      = ref([])
const userOptions      = ref([])
const userLoading      = ref(false)
const previewVisible   = ref(false)
const previewUrl       = ref('')

const isViewingSub = computed(() =>
  !!filterSubUserId.value && filterSubUserId.value !== String(authStore.userInfo?.id)
)
const viewingSubName = computed(() => {
  const s = subAccounts.value.find(s => String(s.subUserId) === filterSubUserId.value)
  return s ? (s.username || s.nickname || filterSubUserId.value) : filterSubUserId.value
})

const fetchUserOptions = async (keyword = '') => {
  userLoading.value = true
  try {
    const res = await getUserList({ keyword, page: 1, pageSize: 20 })
    userOptions.value = (res.data.list || []).map(u => ({ value: String(u.id), label: u.username }))
  } catch { /* 忽略 */ } finally {
    userLoading.value = false
  }
}

// ── 加载数据 ─────────────────────────────────────────────────────────────────
const fetchList = async () => {
  loading.value = true
  try {
    const res = await getPromptHistory({
      page:         page.value,
      pageSize:     pageSize.value,
      startDate:    dateRange.value?.[0] || undefined,
      endDate:      dateRange.value?.[1] || undefined,
      targetUserId: filterSubUserId.value || undefined,
    })
    list.value  = res.data.list  || []
    total.value = res.data.total || 0
  } catch (err) {
    ElMessage.error(err.message || '加载历史记录失败')
  } finally {
    loading.value = false
  }
}

const handleFilterChange = () => {
  page.value = 1
  fetchList()
}

const handleReset = () => {
  dateRange.value       = null
  filterSubUserId.value = ''
  page.value            = 1
  fetchList()
}

// ── 预览 ─────────────────────────────────────────────────────────────────────
const openPreview = (url) => {
  if (!url) return
  previewUrl.value     = url
  previewVisible.value = true
}

// ── 格式化时间 ────────────────────────────────────────────────────────────────
const formatTime = (str) => {
  if (!str) return ''
  return str.replace('T', ' ').slice(0, 16)
}

onMounted(async () => {
  fetchList()
  if (isAdmin.value) {
    fetchUserOptions()
  } else {
    try {
      const res = await listMySubAccounts()
      subAccounts.value = res.data ?? []
    } catch { /* 忽略 */ }
  }
})
</script>

<style scoped>
.prompt-history-page {
  padding: 24px;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-sizing: border-box;
  overflow: hidden;
}


/* 内容区 */
.history-body {
  flex: 1; overflow-y: auto;
  display: flex; flex-direction: column; gap: 16px;
  min-height: 0;
}

/* 空状态 */
.result-empty {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 12px; padding: 60px 0;
}
.empty-illustration { position: relative; width: 80px; height: 80px; margin-bottom: 8px; }
.empty-circle { position: absolute; border-radius: 50%; opacity: .15; }
.c1 { width: 80px; height: 80px; background: #8b5cf6; top: 0; left: 0; }
.c2 { width: 56px; height: 56px; background: #06b6d4; top: 12px; left: 12px; }
.c3 { width: 32px; height: 32px; background: #f59e0b; top: 24px; left: 24px; }
.empty-icon {
  font-size: 32px; color: #94a3b8;
  position: absolute; top: 50%; left: 50%;
  transform: translate(-50%,-50%); z-index: 1;
}
.result-empty p { margin: 0; color: #64748b; font-size: 14px; }
.empty-sub { font-size: 12px; color: #94a3b8 !important; }

/* 记录列表 */
.record-list { display: flex; flex-direction: column; gap: 16px; }

.record-card {
  background: #fff; border-radius: 16px;
  padding: 20px; box-shadow: 0 2px 12px rgba(0,0,0,.06);
  display: flex; flex-direction: column; gap: 14px;
}

/* 卡片头部 */
.record-header { display: flex; flex-direction: row; align-items: center; gap: 8px; flex-wrap: nowrap; }
.record-time { font-size: 13px; color: #64748b; font-weight: 500; flex-shrink: 0; }
.preset-tag { background: #f5f3ff; border-color: #ddd6fe; color: #6d28d9; }
.record-user-inner { display: inline-flex; align-items: center; gap: 3px; }

/* 卡片主体 */
.record-body {
  display: flex; gap: 16px; align-items: flex-start;
}

/* 原图 */
.record-image {
  width: 120px; height: 120px; border-radius: 10px;
  overflow: hidden; background: #f1f5f9;
  flex-shrink: 0; position: relative; cursor: pointer;
  border: 1.5px solid #e2e8f0;
}
.record-image.no-image {
  display: flex; align-items: center; justify-content: center;
  color: #cbd5e1; font-size: 32px; cursor: default;
}
.thumb-img { width: 100%; height: 100%; object-fit: cover; }
.thumb-mask {
  position: absolute; inset: 0;
  background: rgba(0,0,0,.35);
  display: flex; align-items: center; justify-content: center;
  opacity: 0; transition: opacity .2s; color: #fff; font-size: 22px;
}
.record-image:hover .thumb-mask { opacity: 1; }

/* 右侧内容 */
.record-content {
  flex: 1; display: flex; flex-direction: column; gap: 10px; min-width: 0;
}
.content-section { display: flex; flex-direction: column; gap: 4px; }
.content-label { font-size: 12px; color: #94a3b8; font-weight: 500; display: flex; align-items: center; gap: 4px; }

.prompt-text {
  font-size: 13px; color: #334155; line-height: 1.7;
  background: #f8fafc; border-radius: 8px; padding: 10px 12px;
  border-left: 3px solid #8b5cf6;
  max-height: 120px; overflow-y: auto;
}

.tags-wrap { display: flex; flex-wrap: wrap; gap: 6px; }
.record-tag {
  background: #f5f3ff; border-color: #ddd6fe; color: #6d28d9;
}

.desc-text {
  font-size: 12px; color: #64748b; line-height: 1.6;
  display: -webkit-box; -webkit-line-clamp: 2;
  -webkit-box-orient: vertical; overflow: hidden;
}

/* 分页 */
.pagination-wrap {
  display: flex; justify-content: center;
  padding: 8px 0 4px; flex-shrink: 0;
}
</style>