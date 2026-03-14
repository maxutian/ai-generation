<template>
  <div class="prompt-history-page">

    <!-- 顶部标题栏 -->
    <div class="studio-header">
      <div class="header-title">
        <div class="title-icon"><el-icon><Clock /></el-icon></div>
        <div>
          <h2>提示词历史</h2>
          <p>查看所有 AI 图片理解与提示词生成记录，共 {{ total }} 条</p>
        </div>
      </div>
    </div>

    <!-- 筛选栏 -->
    <div class="filter-bar">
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
      <el-button size="small" plain @click="handleReset">重置</el-button>
      <el-button size="small" plain :icon="Refresh" :loading="loading" @click="fetchList">刷新</el-button>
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
            <div class="record-meta">
              <span class="record-time">{{ formatTime(record.createdAt) }}</span>
              <el-tag v-if="record.presetName" size="small" type="purple" class="preset-tag">
                {{ record.presetName }}
              </el-tag>
              <el-tag v-else size="small" type="info">通用分析</el-tag>
            </div>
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
                <div class="content-label">📝 提示词</div>
                <div class="prompt-text">{{ record.prompt }}</div>
              </div>

              <!-- 标签 -->
              <div class="content-section" v-if="record.tags?.length">
                <div class="content-label">🏷️ 标签</div>
                <div class="tags-wrap">
                  <el-tag
                    v-for="tag in record.tags" :key="tag"
                    size="small" class="record-tag"
                  >{{ tag }}</el-tag>
                </div>
              </div>

              <!-- 描述 -->
              <div class="content-section" v-if="record.description">
                <div class="content-label">📋 描述</div>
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
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Clock, ZoomIn, Picture, Refresh } from '@element-plus/icons-vue'
import { getPromptHistory } from '@/api/promptHistory'

defineOptions({ name: 'PromptHistory' })

// ── 状态 ──────────────────────────────────────────────────────────────────────
const list           = ref([])
const total          = ref(0)
const page           = ref(1)
const pageSize       = ref(10)
const loading        = ref(false)
const dateRange      = ref(null)
const previewVisible = ref(false)
const previewUrl     = ref('')

// ── 加载数据 ─────────────────────────────────────────────────────────────────
const fetchList = async () => {
  loading.value = true
  try {
    const res = await getPromptHistory({
      page:      page.value,
      pageSize:  pageSize.value,
      startDate: dateRange.value?.[0] || undefined,
      endDate:   dateRange.value?.[1] || undefined,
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
  dateRange.value = null
  page.value      = 1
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

onMounted(fetchList)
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

/* 标题栏 */
.studio-header {
  display: flex; align-items: center; justify-content: space-between;
  background: linear-gradient(135deg, #8b5cf6 0%, #06b6d4 100%);
  border-radius: 16px; padding: 20px 28px; color: #fff;
  flex-shrink: 0;
}
.header-title { display: flex; align-items: center; gap: 16px; }
.title-icon {
  width: 48px; height: 48px; border-radius: 12px;
  background: rgba(255,255,255,.2); display: flex; align-items: center;
  justify-content: center; font-size: 24px;
}
.studio-header h2 { margin: 0; font-size: 20px; font-weight: 700; }
.studio-header p  { margin: 4px 0 0; font-size: 13px; opacity: .85; }

/* 筛选栏 */
.filter-bar {
  display: flex; align-items: center; gap: 12px; flex-shrink: 0;
  background: #fff; border-radius: 12px;
  padding: 14px 20px; box-shadow: 0 2px 12px rgba(0,0,0,.06);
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
.record-header { display: flex; align-items: center; }
.record-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.record-time { font-size: 13px; color: #64748b; font-weight: 500; }
.preset-tag { background: #f5f3ff; border-color: #ddd6fe; color: #6d28d9; }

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
.content-label { font-size: 12px; color: #94a3b8; font-weight: 500; }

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