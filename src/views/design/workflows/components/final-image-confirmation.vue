<template>
  <el-card shadow="never" class="final-image-panel">
    <div class="final-image-panel-body">

      <div class="final-image-panel-head">
        <div class="final-image-panel-head-left">
          <span class="final-image-panel-title">{{ panelTitle }}</span>
        </div>
        <el-tag size="small" :type="hasMaterials ? 'success' : 'info'">
          {{ materialList.length }} 张
        </el-tag>
      </div>
      <div v-if="hasMaterials" class="final-image-grid">
        <article
          v-for="(material, index) in materialList"
          :key="material.detailKey || material.id || material.url"
          class="final-image-card"
        >
          <div class="final-image-card-media" @click="handlePreview(material)">
            <img :src="material.url" loading="lazy" />
            <div class="final-image-card-top">
              <span class="final-image-card-order">#{{ index + 1 }}</span>
              <span class="final-image-card-group">{{ getSourceGroupLabel(material) }}</span>
            </div>
            <div class="final-image-card-actions">
              <button
                type="button"
                class="final-image-card-btn"
                @click.stop="handlePreview(material)"
              >
                预览
              </button>
              <button
                type="button"
                class="final-image-card-btn final-image-card-btn--danger"
                @click.stop="handleRemove(material)"
              >
                移除
              </button>
            </div>
          </div>

          <div class="final-image-card-content">
            <div class="final-image-card-source">{{ material.sourceTitle || '详情图素材' }}</div>
            <div class="final-image-card-meta">
              {{ getMaterialMeta(material) }}
            </div>
          </div>
        </article>
      </div>

      <div v-else class="final-image-empty">
        {{ emptyStateText }}
      </div>
    </div>

    <div class="final-image-panel-footer">
      <div class="final-image-panel-footer-text">
        当前共收集 {{ materialList.length }} 张图片，可直接打包下载原图素材。
      </div>
      <el-button
        type="primary"
        :loading="downloading"
        :disabled="!hasMaterials || downloading"
        @click="emit('download')"
      >
        打包下载
      </el-button>
    </div>
  </el-card>
</template>

<script setup>
defineOptions({ name: 'DesignFinalImageConfirmation' })

import { computed } from 'vue'

const props = defineProps({
  materials: {
    type: Array,
    default: () => [],
  },
  title: {
    type: String,
    default: '最终图片确认',
  },
  emptyText: {
    type: String,
    default: '请在前置图确认栏或自动化生图栏点击“加入详情图”',
  },
  downloading: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['preview', 'remove', 'download'])

const materialList = computed(() => (Array.isArray(props.materials) ? props.materials : []))
const hasMaterials = computed(() => materialList.value.length > 0)
const panelTitle = computed(() => String(props.title || '最终图片确认').trim() || '最终图片确认')
const emptyStateText = computed(() =>
  String(props.emptyText || '请在前置图确认栏或自动化生图栏点击“加入详情图”').trim()
  || '请在前置图确认栏或自动化生图栏点击“加入详情图”'
)

function isFrontSource(sourceKey) {
  return String(sourceKey || '').startsWith('detail-tab:')
}

function isWorkflowPreflightSource(sourceKey) {
  return String(sourceKey || '').startsWith('workflow-preflight:')
}

function getSourceGroupLabel(material) {
  if (isWorkflowPreflightSource(material?.sourceKey)) return '前置模块'
  return isFrontSource(material?.sourceKey) ? '前置图确认' : '自动化生图'
}

function getMaterialMeta(material) {
  if (material?.variantIndex != null) {
    return `变体 ${material.variantIndex}`
  }
  return getSourceGroupLabel(material)
}

function handlePreview(material) {
  emit('preview', {
    material,
    list: materialList.value,
  })
}

function handleRemove(material) {
  emit('remove', material)
}
</script>

<style scoped>
.final-image-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-radius: var(--radius-lg);
  border: 1px solid var(--card-border);
}

:deep(.final-image-panel .el-card__header) {
  padding-bottom: 0;
}

:deep(.final-image-panel .el-card__body) {
  min-height: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 14px;
  padding-top: 16px;
}

.final-image-panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.final-image-panel-head-left {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.final-image-panel-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.final-image-panel-desc {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-placeholder);
}

.final-image-panel-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
}

.final-image-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.final-image-card {
  min-width: 0;
  overflow: hidden;
  border-radius: var(--radius-md);
  border: 1px solid var(--card-border);
  background: var(--page-bg);
}

.final-image-card-media {
  position: relative;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  cursor: pointer;
  background: #fff;
}

.final-image-card-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--transition-slow);
}

.final-image-card:hover .final-image-card-media img {
  transform: scale(1.03);
}

.final-image-card-top {
  position: absolute;
  top: 8px;
  left: 8px;
  right: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.final-image-card-order,
.final-image-card-group {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.72);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  backdrop-filter: blur(4px);
}

.final-image-card-actions {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 8px;
  display: flex;
  gap: 8px;
  opacity: 0;
  transform: translateY(6px);
  transition: opacity var(--transition-base), transform var(--transition-base);
}

.final-image-card:hover .final-image-card-actions {
  opacity: 1;
  transform: translateY(0);
}

.final-image-card-btn {
  flex: 1;
  height: 30px;
  border: 1px solid rgba(255, 255, 255, 0.62);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  backdrop-filter: blur(4px);
  transition: background var(--transition-base), border-color var(--transition-base);
}

.final-image-card-btn:hover {
  background: rgba(255, 255, 255, 0.28);
  border-color: #fff;
}

.final-image-card-btn--danger:hover {
  background: rgba(239, 68, 68, 0.56);
  border-color: #fca5a5;
}

.final-image-card-content {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px 12px;
}

.final-image-card-source {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--text-primary);
}

.final-image-card-meta {
  font-size: 11px;
  color: var(--text-placeholder);
}

.final-image-empty {
  min-height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-md);
  background: var(--page-bg);
  color: var(--text-placeholder);
  font-size: 12px;
  text-align: center;
}

.final-image-panel-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  padding-top: 2px;
}

.final-image-panel-footer-text {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-muted);
}

@media (max-width: 1200px) {
  .final-image-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 992px) {
  .final-image-panel-footer {
    align-items: stretch;
    flex-direction: column;
  }
}
</style>
