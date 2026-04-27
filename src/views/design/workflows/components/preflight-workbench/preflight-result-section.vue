<template>
  <div class="workflow-module-result-section">
    <div class="workflow-module-result-head">
      <div class="workflow-module-result-title">
        {{ title }}
      </div>
      <div v-if="uploadCount" class="workflow-module-result-meta">
        上传中 {{ uploadCount }} 张
      </div>
    </div>

    <div
      v-if="showUnsupportedGenerationHint"
      class="workflow-module-result-hint"
    >
      当前模块不支持手动生成结果图
    </div>

    <div
      v-if="showGrid"
      class="workflow-module-result-grid"
    >
      <div
        v-for="(image, index) in images"
        :key="image.id"
        class="workflow-module-result-card"
        :class="{
          'workflow-module-result-card--selected': isSelected(image.id),
          'workflow-module-result-card--uploading': isImageUploading(image),
        }"
      >
        <div
          class="workflow-module-result-wrap"
          @click="emit('open-preview', image.id)"
        >
          <img :src="image.url" :alt="image.name || image.description || module.title" loading="lazy" />
          <div
            v-if="isImageUploading(image)"
            class="workflow-image-upload-mask"
          >
            <div class="workflow-image-upload-spinner"></div>
            <span>上传中</span>
          </div>
          <div class="workflow-module-result-badge">
            {{ getBadge(image, index) }}
          </div>
          <div class="workflow-module-result-overlay">
            <div class="workflow-module-result-actions">
              <button
                v-if="module.output.selectionMode !== 'none'"
                type="button"
                class="workflow-module-result-action"
                :class="{ 'workflow-module-result-action--active': isSelected(image.id) }"
                :disabled="outputUploadBusy"
                @click.stop="emit('toggle-selection', image.id)"
              >
                {{ getSelectionActionText(image.id) }}
              </button>
              <button
                type="button"
                class="workflow-module-result-action"
                @click.stop="emit('open-preview', image.id)"
              >
                查看
              </button>
              <button
                v-if="!readonly"
                type="button"
                class="workflow-module-result-action workflow-module-result-action--danger"
                :disabled="outputUploadBusy"
                @click.stop="emit('remove-output', image.id)"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      </div>

      <div
        v-for="i in remainingLoadingCount"
        :key="`workflow-result-loading-${module.id}-${i}`"
        class="workflow-module-result-card workflow-module-result-card--loading"
      >
        <div class="workflow-module-result-skeleton">
          <div class="workflow-module-result-spinner">
            <div class="workflow-module-result-spinner-ring"></div>
            <el-icon class="workflow-module-result-spinner-icon"><Picture /></el-icon>
          </div>
          <p class="workflow-module-result-skeleton-text">生成中...</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { Picture } from '@element-plus/icons-vue'

defineOptions({ name: 'PreflightResultSection' })

defineProps({
  module: {
    type: Object,
    required: true,
  },
  title: {
    type: String,
    default: '',
  },
  uploadCount: {
    type: Number,
    default: 0,
  },
  images: {
    type: Array,
    default: () => [],
  },
  remainingLoadingCount: {
    type: Number,
    default: 0,
  },
  showGrid: {
    type: Boolean,
    default: false,
  },
  showUnsupportedGenerationHint: {
    type: Boolean,
    default: false,
  },
  readonly: {
    type: Boolean,
    default: false,
  },
  outputUploadBusy: {
    type: Boolean,
    default: false,
  },
  isImageUploading: {
    type: Function,
    required: true,
  },
  isSelected: {
    type: Function,
    required: true,
  },
  getSelectionActionText: {
    type: Function,
    required: true,
  },
  getBadge: {
    type: Function,
    required: true,
  },
})

const emit = defineEmits([
  'open-preview',
  'toggle-selection',
  'remove-output',
])
</script>

<style scoped>
.workflow-module-result-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.workflow-module-result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.workflow-module-result-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.workflow-module-result-meta {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-secondary);
  font-size: 11px;
  line-height: 1.4;
}

.workflow-module-result-hint {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.workflow-module-result-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.workflow-module-result-card {
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--page-bg);
  border: 1px solid var(--card-border);
  transition: transform var(--transition-base), box-shadow var(--transition-base), border-color var(--transition-base);
}

.workflow-module-result-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--card-shadow-hover);
}

.workflow-module-result-card--selected {
  border-color: var(--brand-accent);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.2), var(--card-shadow-hover);
}

.workflow-module-result-card--loading {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  background: linear-gradient(135deg, #f0f9ff 0%, #f5f3ff 100%);
}

.workflow-module-result-card--loading:hover {
  transform: none;
  box-shadow: none;
}

.workflow-module-result-card--uploading:hover {
  transform: none;
}

.workflow-module-result-wrap {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  cursor: pointer;
}

.workflow-module-result-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--transition-slow);
}

.workflow-module-result-wrap:hover img {
  transform: scale(1.05);
}

.workflow-module-result-badge {
  position: absolute;
  bottom: 6px;
  left: 6px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 4px;
}

.workflow-module-result-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity var(--transition-base);
}

.workflow-module-result-wrap:hover .workflow-module-result-overlay {
  opacity: 1;
}

.workflow-module-result-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding: 0 12px;
}

.workflow-module-result-action {
  min-width: 52px;
  height: 30px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.62);
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  padding: 0 12px;
  cursor: pointer;
  transition: all var(--transition-base);
  backdrop-filter: blur(4px);
}

.workflow-module-result-action:hover {
  background: rgba(255, 255, 255, 0.3);
  border-color: #fff;
}

.workflow-module-result-action:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.workflow-module-result-action--active {
  background: rgba(34, 197, 94, 0.32);
  border-color: rgba(187, 247, 208, 0.95);
}

.workflow-module-result-action--active:hover {
  background: rgba(34, 197, 94, 0.42);
  border-color: #dcfce7;
}

.workflow-module-result-action--danger:hover {
  background: rgba(239, 68, 68, 0.5);
  border-color: #fca5a5;
}

.workflow-module-result-skeleton {
  text-align: center;
}

.workflow-module-result-spinner {
  position: relative;
  width: 48px;
  height: 48px;
  margin: 0 auto 10px;
}

.workflow-module-result-spinner-ring {
  position: absolute;
  top: 0;
  left: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 3px solid #e0f2fe;
  border-top-color: var(--brand-accent);
  animation: workflow-result-spin 1s linear infinite;
}

.workflow-module-result-spinner-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  font-size: 20px;
  color: var(--brand-accent);
  transform: translate(-50%, -50%);
}

.workflow-module-result-skeleton-text {
  margin: 0;
  font-size: 11px;
  color: var(--text-placeholder);
}

.workflow-image-upload-mask {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(15, 23, 42, 0.52);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  pointer-events: none;
}

.workflow-image-upload-spinner {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid rgba(14, 165, 233, 0.18);
  border-top-color: var(--brand-accent);
  animation: workflow-result-spin 1s linear infinite;
}

@keyframes workflow-result-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 960px) {
  .workflow-module-result-grid {
    grid-template-columns: 1fr;
  }
}
</style>
