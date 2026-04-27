<template>
  <div class="workflow-detail-selected-row">
    <div
      v-for="module in modules"
      :key="module.id"
      class="workflow-detail-selected-card"
      :class="{
        'workflow-detail-selected-card--active': activeModuleId === module.id,
        'workflow-detail-selected-card--invalid': hasInvalidDependencies(module),
      }"
      @click="emit('update:activeModuleId', module.id)"
    >
      <div class="workflow-detail-selected-head">
        <div class="workflow-detail-selected-name">{{ module.title }}</div>

        <div v-if="readonly" class="workflow-detail-selected-actions">
          <el-button
            text
            size="small"
            :icon="Edit"
            class="workflow-detail-selected-action"
            :disabled="isModuleUploadBusy(module)"
            @click.stop="emit('edit-module', module)"
          />
          <el-button
            text
            size="small"
            :icon="Delete"
            class="workflow-detail-selected-action workflow-detail-selected-action--danger"
            :disabled="isModuleUploadBusy(module)"
            @click.stop="emit('delete-module', module)"
          />
        </div>
      </div>

      <div
        v-if="module.output.valueType === 'text'"
        class="workflow-detail-selected-prompt"
        :class="{ 'workflow-detail-selected-prompt--ready': Boolean(getModuleTextOutput(module).trim()) }"
      >
        <div class="workflow-detail-selected-prompt-status">
          {{ getModuleTextOutput(module).trim() ? '已生成' : '未生成' }}
        </div>
        <div class="workflow-detail-selected-prompt-text">
          {{ getModuleTextOutputSummary(module) }}
        </div>
      </div>

      <div
        v-else-if="getModuleOutputPreview(module)"
        class="workflow-detail-selected-preview"
        :class="{ 'workflow-detail-selected-preview--uploading': isImageUploading(getModuleOutputPreview(module)) }"
        @click.stop="emit('open-preview', { module, imageId: getModuleOutputPreview(module)?.id })"
      >
        <img :src="getModuleOutputPreview(module)?.url" loading="lazy" />
        <div
          v-if="isImageUploading(getModuleOutputPreview(module))"
          class="workflow-image-upload-mask"
        >
          <div class="workflow-image-upload-spinner"></div>
          <span>上传中</span>
        </div>
        <div
          v-if="!readonly"
          class="workflow-detail-selected-preview-overlay"
        >
          <button
            type="button"
            class="workflow-detail-selected-preview-action"
            :disabled="isModuleOutputUploadBusy(module)"
            @click.stop="emit('add-to-confirmation', module)"
          >
            <el-icon><Plus /></el-icon>
          </button>
          <button
            type="button"
            class="workflow-detail-selected-preview-action workflow-detail-selected-preview-action--danger"
            :disabled="isModuleOutputUploadBusy(module)"
            @click.stop="emit('remove-preview-image', module)"
          >
            <el-icon><Delete /></el-icon>
          </button>
        </div>
        <div
          v-if="getModuleOutputExtraCount(module) > 0"
          class="workflow-detail-selected-more"
        >
          +{{ getModuleOutputExtraCount(module) }}
        </div>
      </div>

      <div
        v-else-if="hasModulePendingSelection(module)"
        class="workflow-detail-selected-preview workflow-detail-selected-preview--empty workflow-detail-selected-preview--pending"
      >
        <el-icon><Picture /></el-icon>
        <span>{{ getModuleOutputUploadingCount(module) ? '上传中' : '待选择' }}</span>
        <span class="workflow-detail-selected-upload-hint">
          {{ getModuleOutputUploadingCount(module) ? `上传中 ${getModuleOutputUploadingCount(module)} 张` : '请在下方结果区手动选择' }}
        </span>
      </div>

      <el-upload
        v-else-if="module.output.allowManualUpload && !readonly"
        class="workflow-detail-selected-preview workflow-detail-upload"
        :auto-upload="false"
        accept="image/*"
        :multiple="resolveOutputMaxItems(module) > 1"
        :disabled="isModuleOutputUploadBusy(module)"
        :show-file-list="false"
        @click="emit('remember-output-paste-target', module)"
        :on-change="file => emit('upload-output-image', { module, file })"
      >
        <div class="workflow-detail-selected-upload-body">
          <el-icon><Picture /></el-icon>
          <span>未选中</span>
          <span class="workflow-detail-selected-upload-hint">点击上传</span>
        </div>
      </el-upload>

      <div
        v-else-if="module.output.allowManualUpload"
        class="workflow-detail-selected-preview workflow-detail-upload"
      >
        <div class="workflow-detail-selected-upload-body">
          <el-icon><Picture /></el-icon>
          <span>未选中</span>
          <span class="workflow-detail-selected-upload-hint">编辑态禁用</span>
        </div>
      </div>

      <div v-else class="workflow-detail-selected-preview workflow-detail-selected-preview--empty">
        <el-icon><Picture /></el-icon>
        <span>未选中</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import {
  Delete,
  Edit,
  Picture,
  Plus,
} from '@element-plus/icons-vue'

defineOptions({ name: 'PreflightModuleTabs' })

defineProps({
  modules: {
    type: Array,
    default: () => [],
  },
  activeModuleId: {
    type: String,
    default: '',
  },
  readonly: {
    type: Boolean,
    default: false,
  },
  hasInvalidDependencies: {
    type: Function,
    required: true,
  },
  isModuleUploadBusy: {
    type: Function,
    required: true,
  },
  getModuleTextOutput: {
    type: Function,
    required: true,
  },
  getModuleTextOutputSummary: {
    type: Function,
    required: true,
  },
  getModuleOutputPreview: {
    type: Function,
    required: true,
  },
  getModuleOutputExtraCount: {
    type: Function,
    required: true,
  },
  getModuleOutputUploadingCount: {
    type: Function,
    required: true,
  },
  hasModulePendingSelection: {
    type: Function,
    required: true,
  },
  isImageUploading: {
    type: Function,
    required: true,
  },
  isModuleOutputUploadBusy: {
    type: Function,
    required: true,
  },
  resolveOutputMaxItems: {
    type: Function,
    required: true,
  },
})

const emit = defineEmits([
  'update:activeModuleId',
  'edit-module',
  'delete-module',
  'open-preview',
  'add-to-confirmation',
  'remove-preview-image',
  'remember-output-paste-target',
  'upload-output-image',
])
</script>

<style scoped>
.workflow-detail-selected-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  width: 100%;
}

.workflow-detail-selected-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  overflow: hidden;
  border-radius: var(--radius-md);
  border: 1px solid var(--card-border);
  background: var(--page-bg);
  cursor: pointer;
  transition: border-color var(--transition-base), box-shadow var(--transition-base);
}

.workflow-detail-selected-card--active {
  border-color: var(--brand-accent);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.15);
}

.workflow-detail-selected-card--invalid {
  border-color: rgba(239, 68, 68, 0.72);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.14);
}

.workflow-detail-selected-card--active.workflow-detail-selected-card--invalid {
  border-color: rgba(239, 68, 68, 0.88);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.18);
}

.workflow-detail-selected-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.workflow-detail-selected-name {
  min-width: 0;
  flex: 1;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  line-height: 1.4;
}

.workflow-detail-selected-actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.workflow-detail-selected-action {
  padding: 0;
  font-size: 12px;
}

.workflow-detail-selected-action--danger {
  color: var(--el-color-danger);
}

.workflow-detail-selected-preview {
  width: min(90px, 100%);
  aspect-ratio: 1 / 1;
  height: auto;
  border-radius: var(--radius-md);
  border: 1px solid var(--card-border);
  background: #fff;
  overflow: hidden;
  cursor: pointer;
  position: relative;
}

.workflow-detail-selected-preview--uploading {
  cursor: progress;
}

.workflow-detail-selected-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.workflow-detail-selected-preview-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(15, 23, 42, 0.18);
  opacity: 0;
  transition: opacity var(--transition-base);
}

.workflow-detail-selected-preview:hover .workflow-detail-selected-preview-overlay {
  opacity: 1;
}

.workflow-detail-selected-preview-action {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.94);
  color: var(--brand-accent);
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.16);
  transition: transform var(--transition-base), background var(--transition-base), color var(--transition-base);
}

.workflow-detail-selected-preview-action:hover {
  transform: translateY(-1px);
  background: #fff;
}

.workflow-detail-selected-preview-action:disabled {
  cursor: not-allowed;
  opacity: 0.58;
  transform: none;
}

.workflow-detail-selected-preview-action--danger {
  color: #dc2626;
}

.workflow-detail-selected-preview-action--danger:hover {
  background: rgba(254, 242, 242, 0.98);
}

.workflow-detail-selected-preview--empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--text-placeholder);
  font-size: 11px;
  cursor: default;
}

.workflow-detail-selected-preview--pending {
  gap: 6px;
}

.workflow-detail-selected-preview--empty .el-icon {
  font-size: 18px;
}

.workflow-detail-selected-more {
  position: absolute;
  right: 6px;
  bottom: 6px;
  min-width: 28px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.76);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(4px);
}

.workflow-detail-selected-prompt {
  width: min(90px, 100%);
  aspect-ratio: 1 / 1;
  height: auto;
  padding: 8px;
  border-radius: var(--radius-md);
  border: 1px solid rgba(148, 163, 184, 0.22);
  background:
    linear-gradient(160deg, rgba(14, 165, 233, 0.16) 0%, rgba(236, 72, 153, 0.12) 100%),
    #f8fafc;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
}

.workflow-detail-selected-prompt-status {
  align-self: flex-start;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.08);
  color: var(--text-secondary);
  font-size: 10px;
  font-weight: 700;
  line-height: 1.2;
}

.workflow-detail-selected-prompt-text {
  color: var(--text-primary);
  font-size: 11px;
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

.workflow-detail-selected-prompt--ready {
  background:
    linear-gradient(160deg, rgba(16, 185, 129, 0.16) 0%, rgba(59, 130, 246, 0.14) 100%),
    #f8fafc;
}

.workflow-detail-upload {
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.12), transparent 48%),
    linear-gradient(180deg, rgba(248, 250, 252, 0.96), rgba(241, 245, 249, 1));
  cursor: default;
}

.workflow-detail-selected-upload-body {
  width: 100%;
  height: 100%;
  padding: 10px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
  color: var(--text-placeholder);
  font-size: 11px;
}

.workflow-detail-selected-upload-body .el-icon {
  font-size: 18px;
}

.workflow-detail-selected-upload-hint {
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.12);
  color: var(--brand-accent);
  font-size: 10px;
  font-weight: 600;
  line-height: 1.2;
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
  animation: workflow-tab-spin 1s linear infinite;
}

@keyframes workflow-tab-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 960px) {
  .workflow-detail-selected-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .workflow-detail-selected-row {
    grid-template-columns: 1fr;
  }
}
</style>
