<template>
  <div class="history-page">

    <!-- 顶栏 -->
    <div class="top-bar">
      <div class="top-bar-left">
        <h2 class="page-title">生成历史</h2>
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
          style="width: 260px"
          @change="handleFilterChange"
        />
        <el-select
          v-model="filterModel"
          placeholder="全部模型"
          clearable size="small"
          style="width: 200px"
          @change="handleFilterChange"
        >
          <el-option v-for="m in IMAGE_MODELS" :key="m.id" :label="m.name" :value="m.id" />
        </el-select>
        <el-select
          v-if="isAdmin"
          v-model="filterUserId"
          placeholder="全部用户"
          clearable filterable
          :filter-method="fetchUserOptions"
          :loading="userLoading"
          size="small"
          style="width: 160px"
          @change="handleFilterChange"
          @clear="handleFilterChange"
        >
          <el-option v-for="u in userOptions" :key="u.value" :label="u.label" :value="u.value" />
        </el-select>
        <el-select
          v-if="!isAdmin && subAccounts.length > 0"
          v-model="filterUserId"
          placeholder="全部（含子账号）"
          clearable
          size="small"
          style="width: 160px"
          @change="handleFilterChange"
          @clear="handleFilterChange"
        >
          <el-option label="自己（主账号）" :value="String(authStore.userInfo?.id)" />
          <el-option v-for="s in subAccounts" :key="s.subUserId" :label="s.username || s.subUserId" :value="String(s.subUserId)" />
        </el-select>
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
        <p>{{ hasFilter ? '当前筛选条件下暂无记录' : '暂无生成历史' }}</p>
        <p class="empty-sub">去 AI 图片工作台生成图片后，记录会自动保存在这里</p>
        <el-button v-if="!hasFilter" type="primary" plain size="small"
          @click="$router.push('/image/studio')">去生图</el-button>
      </div>

      <!-- 记录列表 -->
      <div v-else class="record-list">
        <div v-for="record in list" :key="record.id" class="record-card">

          <!-- 卡片头部 -->
          <div class="record-header">
            <div class="record-meta">
              <span class="record-time">{{ formatTime(record.createdAt) }}</span>
              <el-tag v-if="(isAdmin || isViewingSub || subAccounts.length>0) && record.username" size="small" type="primary" class="record-user">
                <span class="record-user-inner"><el-icon><User /></el-icon>{{ record.username }}</span>
              </el-tag>
              <el-tag size="small" type="info" class="record-model">{{ modelDisplayName(record.model) }}</el-tag>
              <el-tag size="small" type="success" v-if="record.aspectRatio">{{ record.aspectRatio }}</el-tag>
              <el-tag size="small" type="warning" v-if="record.resolution">{{ record.resolution }}</el-tag>
            </div>
            <el-button
              size="small" type="primary" plain
              :loading="sendingId === record.id"
              @click="sendToStudio(record)"
            >填入工作台</el-button>
          </div>

          <!-- 提示词 -->
          <div class="record-prompt" v-if="record.prompt">
            <el-icon><ChatLineRound /></el-icon>
            <span>{{ record.prompt }}</span>
          </div>

          <!-- 图片区：参考图 + 箭头 + 生成图 -->
          <div class="record-images">

            <!-- 参考图 -->
            <div v-if="record.refThumbnails?.length" class="image-group">
              <div class="image-group-label">参考图 ({{ record.refThumbnails.length }})</div>
              <div class="image-row">
                <div
                  v-for="(url, i) in record.refThumbnails" :key="i"
                  class="image-thumb ref-thumb"
                  @click="openPreview(record.refImages, i)"
                >
                  <img :src="url" loading="lazy" />
                </div>
              </div>
            </div>

            <!-- 箭头 -->
            <div v-if="record.refThumbnails?.length" class="arrow-wrap">
              <el-icon><ArrowRight /></el-icon>
            </div>

            <!-- 生成图 -->
            <div class="image-group flex-1">
              <div class="image-group-label">生成结果 ({{ record.genThumbnails?.length || 0 }})</div>
              <div class="image-row">
                <div
                  v-for="(url, i) in record.genThumbnails" :key="i"
                  class="image-thumb gen-thumb"
                  @click="openPreview(record.genImages, i)"
                >
                  <img :src="url" loading="lazy" />
                  <div class="thumb-mask">
                    <el-icon><ZoomIn /></el-icon>
                  </div>
                </div>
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
      :url-list="previewUrls"
      :initial-index="previewIndex"
      @close="previewVisible = false"
    />
  </div>
</template>

<script setup>
defineOptions({ name: 'ImageHistory' })
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Clock, ArrowRight, ZoomIn, ChatLineRound, Refresh, User } from '@element-plus/icons-vue'
import { useRouter } from 'vue-router'
import { getImageHistory } from '@/api/imageHistory'
import { IMAGE_MODELS } from '@/api/imageStudio'

const MODEL_NAME_MAP = Object.fromEntries(IMAGE_MODELS.map(m => [m.id, m.name]))
const modelDisplayName = (id) => MODEL_NAME_MAP[id] || id
import { useImageTransferStore } from '@/store/imageTransfer'
import { useAuthStore } from '@/store/auth'
import { compressImage } from '@/utils/imageCompress'
import { getUserList } from '@/api/user'
import { listMySubAccounts } from '@/api/subAccount'

const router        = useRouter()
const transferStore = useImageTransferStore()
const authStore     = useAuthStore()
const isAdmin       = computed(() => authStore.roles?.includes('admin'))

// ── 状态 ──────────────────────────────────────────────────────────────────────
const list           = ref([])
const sendingId      = ref(null)   // 正在处理的记录 id，用于按钮 loading
const total          = ref(0)
const page           = ref(1)
const pageSize       = ref(10)
const loading        = ref(false)
const dateRange      = ref(null)   // [startDate, endDate]
const filterModel    = ref('')
const previewVisible = ref(false)
const previewUrls    = ref([])
const previewIndex   = ref(0)

const filterUserId   = ref('')
const userOptions    = ref([])
const userLoading    = ref(false)
const subAccounts    = ref([])

const isViewingSub = computed(() =>
  !!filterUserId.value && filterUserId.value !== String(authStore.userInfo?.id)
)

const hasFilter = computed(() =>
  (dateRange.value && dateRange.value.length === 2) || !!filterModel.value || !!filterUserId.value
)

const fetchUserOptions = async (keyword = '') => {
  userLoading.value = true
  try {
    const res = await getUserList({ keyword, page: 1, pageSize: 20 })
    userOptions.value = (res.data.list || []).map(u => ({
      value: String(u.id),
      label: u.username,
    }))
  } catch {
    // 忽略
  } finally {
    userLoading.value = false
  }
}

// ── 加载数据 ─────────────────────────────────────────────────────────────────
const fetchList = async () => {
  loading.value = true
  try {
    const res = await getImageHistory({
      page:         page.value,
      pageSize:     pageSize.value,
      startDate:    dateRange.value?.[0] || undefined,
      endDate:      dateRange.value?.[1] || undefined,
      model:        filterModel.value    || undefined,
      targetUserId: filterUserId.value   || undefined,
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
  dateRange.value   = null
  filterModel.value = ''
  filterUserId.value = ''
  page.value        = 1
  fetchList()
}

// ── 预览 ─────────────────────────────────────────────────────────────────────
const openPreview = (urls, index) => {
  previewUrls.value    = urls
  previewIndex.value   = index
  previewVisible.value = true
}

// ── 填入工作台 ────────────────────────────────────────────────────────────────
const sendToStudio = async (record) => {
  sendingId.value = record.id
  let files = []
  try {
    files = await Promise.all(
      (record.refImages || []).map(async (url, i) => {
        const res  = await fetch(url)
        const blob = await res.blob()
        const ext  = blob.type.split('/')[1] || 'jpg'
        const raw  = await compressImage(new File([blob], `ref-${i}.${ext}`, { type: blob.type }))
        return { raw, name: raw.name, preview: URL.createObjectURL(raw) }
      })
    )
  } catch {
    // 跨域或网络问题，降级：不带参考图，其余参数正常填入
    if (record.refImages?.length) {
      ElMessage.warning('参考图无法加载，已跳过，其余参数已填入工作台')
    }
  }
  transferStore.set({
    prompt:      record.prompt      || '',
    model:       record.model       || '',
    aspectRatio: record.aspectRatio || '',
    resolution:  record.resolution  || '',
    files,
  })
  router.push('/image/studio')
  sendingId.value = null
}

// ── 格式化时间 ────────────────────────────────────────────────────────────────
const formatTime = (str) => {
  if (!str) return ''
  const d = new Date(str)
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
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
.history-page {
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
.c1 { width: 80px; height: 80px; background: #f59e0b; top: 0; left: 0; }
.c2 { width: 56px; height: 56px; background: #ef4444; top: 12px; left: 12px; }
.c3 { width: 32px; height: 32px; background: #8b5cf6; top: 24px; left: 24px; }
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

.record-header { display: flex; align-items: center; justify-content: space-between; }
.record-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.record-time { font-size: 13px; color: #64748b; font-weight: 500; }
.record-user-inner { display: inline-flex; align-items: center; gap: 3px; }
.record-model { font-family: monospace; }

.record-prompt {
  display: flex; align-items: flex-start; gap: 8px;
  background: #f8fafc; border-radius: 10px; padding: 10px 14px;
  font-size: 13px; color: #475569; line-height: 1.6;
  border-left: 3px solid #f59e0b;
}
.record-prompt .el-icon { color: #f59e0b; flex-shrink: 0; margin-top: 2px; }

/* 图片区 */
.record-images { display: flex; align-items: flex-start; gap: 16px; }
.image-group { display: flex; flex-direction: column; gap: 8px; }
.flex-1 { flex: 1; }
.image-group-label { font-size: 11px; color: #94a3b8; font-weight: 500; }
.image-row { display: flex; flex-wrap: wrap; gap: 8px; }

.image-thumb {
  width: 100px; height: 100px; border-radius: 8px;
  overflow: hidden; background: #f1f5f9; cursor: pointer;
  position: relative; flex-shrink: 0;
  border: 1.5px solid #e2e8f0; transition: border-color .2s;
}
.image-thumb:hover { border-color: #0ea5e9; }
.image-thumb img { width: 100%; height: 100%; object-fit: cover; }

.gen-thumb .thumb-mask {
  position: absolute; inset: 0;
  background: rgba(0,0,0,.35);
  display: flex; align-items: center; justify-content: center;
  opacity: 0; transition: opacity .2s;
}
.gen-thumb:hover .thumb-mask { opacity: 1; }
.thumb-mask .el-icon { font-size: 22px; color: #fff; }

.arrow-wrap {
  display: flex; align-items: center; justify-content: center;
  padding-top: 28px; color: #94a3b8; font-size: 20px; flex-shrink: 0;
}

/* 分页 */
.pagination-wrap {
  display: flex; justify-content: center;
  padding: 8px 0 4px; flex-shrink: 0;
}
</style>
