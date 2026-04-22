<template>
  <div v-if="loading" class="manual-result-upload-card manual-result-upload-card--loading">
    <div class="manual-result-upload-card-body">
      <div class="manual-result-upload-spinner"></div>
      <div class="manual-result-upload-title">{{ loadingTitle }}</div>
      <div class="manual-result-upload-desc">{{ loadingDescription }}</div>
    </div>
  </div>

  <el-upload
    v-else
    class="manual-result-upload-card"
    drag
    :multiple="multiple"
    :auto-upload="false"
    accept="image/*"
    :show-file-list="false"
    :disabled="disabled"
    :on-change="handleChange"
  >
    <div class="manual-result-upload-card-body">
      <div class="manual-result-upload-plus">+</div>
      <div class="manual-result-upload-title">{{ title }}</div>
      <div class="manual-result-upload-desc">{{ description }}</div>
    </div>
  </el-upload>
</template>

<script setup>
defineOptions({ name: 'DesignManualResultUploadCard' })

const emit = defineEmits(['change'])

defineProps({
  title: {
    type: String,
    default: '手动上传结果图',
  },
  description: {
    type: String,
    default: '支持 JPG、PNG、WEBP，上传后会直接回填到当前结果区',
  },
  loadingTitle: {
    type: String,
    default: '上传中...',
  },
  loadingDescription: {
    type: String,
    default: '结果图上传完成后会自动出现在当前模块中',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  multiple: {
    type: Boolean,
    default: true,
  },
})

function handleChange(file) {
  emit('change', file)
}
</script>

<style scoped>
.manual-result-upload-card {
  width: 100%;
  aspect-ratio: 1;
}

:deep(.manual-result-upload-card .el-upload) {
  display: block;
  width: 100%;
  height: 100%;
}

:deep(.manual-result-upload-card .el-upload-dragger) {
  width: 100%;
  height: 100%;
  padding: 0;
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-md);
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.14), transparent 46%),
    linear-gradient(180deg, rgba(248, 250, 252, 0.92), rgba(241, 245, 249, 0.98));
  transition: border-color var(--transition-base), transform var(--transition-base), box-shadow var(--transition-base);
  overflow: hidden;
}

:deep(.manual-result-upload-card .el-upload-dragger:hover) {
  border-color: var(--brand-accent);
  transform: translateY(-1px);
  box-shadow: var(--card-shadow-hover);
}

.manual-result-upload-card--loading {
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-md);
  background:
    radial-gradient(circle at top left, rgba(59, 130, 246, 0.14), transparent 46%),
    linear-gradient(180deg, rgba(248, 250, 252, 0.92), rgba(241, 245, 249, 0.98));
}

.manual-result-upload-card-body {
  width: 100%;
  height: 100%;
  padding: 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  text-align: center;
}

.manual-result-upload-plus {
  width: 42px;
  height: 42px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.12);
  color: var(--brand-accent);
  font-size: 28px;
  line-height: 42px;
  font-weight: 500;
}

.manual-result-upload-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.manual-result-upload-desc {
  max-width: 180px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.manual-result-upload-spinner {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  border: 3px solid rgba(14, 165, 233, 0.18);
  border-top-color: var(--brand-accent);
  animation: manual-result-upload-spin 0.9s linear infinite;
}

@keyframes manual-result-upload-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
