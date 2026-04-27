<template>
  <article
    class="workflow-module-field-card"
    :class="{ 'workflow-module-field-card--image': isImageField }"
  >
    <div class="workflow-module-field-head">
      <div class="workflow-module-field-title">
        <span>{{ field.label }}</span>
      </div>

      <span
        v-if="isImageField"
        class="workflow-module-field-count"
      >
        {{ imageList.length }} / {{ maxItems }}
      </span>
    </div>

    <div v-if="isImageField" class="workflow-upload-field">
      <div class="workflow-upload-gallery">
        <div
          v-for="(image, index) in imageList"
          :key="image.id"
          class="workflow-upload-thumb"
          :class="{ 'workflow-upload-thumb--uploading': isImageUploading(image) }"
          @click="emit('open-image-preview', { list: imageList, targetId: image.id })"
        >
          <img :src="image.url" :alt="image.name" loading="lazy" />
          <div
            v-if="isImageUploading(image)"
            class="workflow-image-upload-mask"
          >
            <div class="workflow-image-upload-spinner"></div>
            <span>上传中</span>
          </div>
          <div class="workflow-thumb-index">{{ index + 1 }}</div>
          <button
            v-if="!readonly"
            type="button"
            class="workflow-thumb-remove"
            :disabled="uploadBusy"
            @click.stop="emit('remove-image', image.id)"
          >
            <el-icon><Close /></el-icon>
          </button>
        </div>

        <el-upload
          v-if="!readonly && canAppendImages && !uploadBusy"
          class="workflow-upload-add"
          :auto-upload="false"
          accept="image/*"
          :multiple="isMultiImageField"
          :show-file-list="false"
          @click="emit('remember-paste-target')"
          :on-change="file => emit('upload-image', file)"
        >
          <div class="workflow-upload-add-inner">
            <el-icon><Plus /></el-icon>
            <span>添加</span>
          </div>
        </el-upload>

        <div
          v-else-if="canAppendImages"
          class="workflow-upload-add workflow-upload-add--disabled"
        >
          <div class="workflow-upload-add-inner">
            <template v-if="uploadBusy">
              <div class="workflow-upload-add-spinner"></div>
              <span>上传中</span>
            </template>
            <template v-else>
              <el-icon><Plus /></el-icon>
              <span>添加</span>
            </template>
          </div>
        </div>
      </div>

      <div class="workflow-upload-caption">
        {{ field.description || `支持图片上传，最多 ${maxItems} 张` }}
      </div>
    </div>

    <el-input
      v-else-if="field.type === 'text_input'"
      :model-value="modelValue"
      :disabled="readonly"
      :placeholder="field.placeholder || `请输入${field.label}`"
      @update:model-value="value => emit('update:modelValue', value)"
    />

    <WorkflowRichTextEditor
      v-else-if="field.type === 'textarea'"
      :model-value="textValue"
      :mention-items="mentionItems"
      :readonly="readonly"
      :rows="4"
      :placeholder="field.placeholder || `请输入${field.label}`"
      @update:model-value="value => emit('update:textValue', value)"
    />

    <el-input-number
      v-else-if="field.type === 'number_input'"
      :model-value="modelValue"
      :disabled="readonly"
      :min="0"
      :step="1"
      controls-position="right"
      class="workflow-number-field"
      @update:model-value="value => emit('update:modelValue', value)"
    />

    <el-switch
      v-else-if="field.type === 'switch'"
      :model-value="modelValue"
      :disabled="readonly"
      inline-prompt
      active-text="开"
      inactive-text="关"
      @update:model-value="value => emit('update:modelValue', value)"
    />

    <el-select
      v-else-if="field.type === 'select'"
      :model-value="modelValue"
      :disabled="readonly"
      class="workflow-select-field"
      :placeholder="field.placeholder || `请选择${field.label}`"
      @update:model-value="value => emit('update:modelValue', value)"
    >
      <el-option
        v-for="option in field.options || []"
        :key="option.value"
        :label="option.label"
        :value="option.value"
      />
    </el-select>

    <el-select
      v-else-if="field.type === 'multi_select'"
      :model-value="modelValue"
      :disabled="readonly"
      multiple
      collapse-tags
      collapse-tags-tooltip
      class="workflow-select-field"
      :placeholder="field.placeholder || `请选择${field.label}`"
      @update:model-value="value => emit('update:modelValue', value)"
    >
      <el-option
        v-for="option in field.options || []"
        :key="option.value"
        :label="option.label"
        :value="option.value"
      />
    </el-select>

    <div v-else class="workflow-field-unsupported">
      当前字段类型暂未适配：{{ field.type }}
    </div>
  </article>
</template>

<script setup>
import {
  Close,
  Plus,
} from '@element-plus/icons-vue'
import WorkflowRichTextEditor from '../workflow-rich-text-editor.vue'

defineOptions({ name: 'PreflightModuleFieldCard' })

const props = defineProps({
  field: {
    type: Object,
    required: true,
  },
  modelValue: {
    type: [String, Number, Boolean, Array, Object],
    default: undefined,
  },
  textValue: {
    type: String,
    default: '',
  },
  mentionItems: {
    type: Array,
    default: () => [],
  },
  imageList: {
    type: Array,
    default: () => [],
  },
  maxItems: {
    type: Number,
    default: 1,
  },
  canAppendImages: {
    type: Boolean,
    default: false,
  },
  uploadBusy: {
    type: Boolean,
    default: false,
  },
  readonly: {
    type: Boolean,
    default: false,
  },
  isImageUploading: {
    type: Function,
    required: true,
  },
})

const emit = defineEmits([
  'open-image-preview',
  'remove-image',
  'remember-paste-target',
  'upload-image',
  'update:modelValue',
  'update:textValue',
])

const isImageField = props.field.type === 'image_upload' || props.field.type === 'image_list_upload'
const isMultiImageField = props.field.type === 'image_list_upload' || props.maxItems > 1
</script>

<style scoped>
.workflow-module-field-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 0;
  border: 0;
  background: transparent;
}

.workflow-module-field-card--image {
  gap: 8px;
}

.workflow-module-field-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.workflow-module-field-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.workflow-module-field-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-secondary);
  font-size: 11px;
  line-height: 1.4;
}

.workflow-upload-field {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.workflow-upload-gallery {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.workflow-upload-thumb {
  width: 88px;
  flex: 0 0 88px;
  position: relative;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border-radius: var(--radius-sm);
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: var(--card-border);
  cursor: pointer;
  transition: border-color var(--transition-base), transform var(--transition-base);
}

.workflow-upload-thumb:hover {
  border-color: rgba(59, 130, 246, 0.42);
  transform: translateY(-1px);
}

.workflow-upload-thumb--uploading {
  cursor: progress;
}

.workflow-upload-thumb--uploading:hover {
  transform: none;
}

.workflow-upload-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.workflow-thumb-index {
  position: absolute;
  top: 4px;
  left: 4px;
  padding: 3px 5px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.workflow-thumb-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(15, 23, 42, 0.72);
  color: #fff;
  cursor: pointer;
}

.workflow-thumb-remove:hover {
  background: rgba(220, 38, 38, 0.86);
}

.workflow-thumb-remove:disabled {
  cursor: not-allowed;
  opacity: 0.52;
}

.workflow-upload-add {
  width: 88px;
  flex: 0 0 88px;
  aspect-ratio: 1 / 1;
}

.workflow-upload-add :deep(.el-upload) {
  width: 100%;
  height: 100%;
}

.workflow-upload-add--disabled {
  pointer-events: none;
}

.workflow-upload-add-inner {
  width: 100%;
  height: 100%;
  border: 1px dashed rgba(148, 163, 184, 0.4);
  border-radius: var(--radius-sm);
  background: linear-gradient(180deg, rgba(248, 250, 252, 0.9) 0%, rgba(241, 245, 249, 0.95) 100%);
  color: var(--text-placeholder);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: border-color var(--transition-base), color var(--transition-base), transform var(--transition-base);
}

.workflow-upload-add:hover .workflow-upload-add-inner {
  border-color: rgba(59, 130, 246, 0.5);
  color: var(--brand-primary, var(--el-color-primary));
  transform: translateY(-1px);
}

.workflow-upload-add--disabled .workflow-upload-add-inner {
  background: rgba(248, 250, 252, 0.9);
  color: var(--text-disabled, #c0c4cc);
  cursor: not-allowed;
  transform: none;
}

.workflow-upload-add-spinner,
.workflow-image-upload-spinner {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid rgba(14, 165, 233, 0.18);
  border-top-color: var(--brand-accent);
  animation: workflow-field-spin 1s linear infinite;
}

.workflow-upload-add-inner .el-icon {
  font-size: 18px;
}

.workflow-upload-add-inner span {
  font-size: 12px;
  font-weight: 500;
}

.workflow-upload-caption {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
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

.workflow-field-unsupported {
  padding: 14px;
  border-radius: 14px;
  border: 1px dashed rgba(148, 163, 184, 0.28);
  color: var(--text-muted);
  font-size: 13px;
  line-height: 1.7;
  background: rgba(255, 255, 255, 0.66);
  word-break: break-word;
}

.workflow-select-field,
.workflow-number-field {
  width: 100%;
}

:deep(.el-input.is-disabled .el-input__wrapper),
:deep(.el-textarea.is-disabled .el-textarea__inner),
:deep(.el-select .el-select__wrapper.is-disabled),
:deep(.el-input-number.is-disabled .el-input__wrapper) {
  background: #fff;
  box-shadow: 0 0 0 1px rgba(148, 163, 184, 0.2) inset;
  color: var(--text-secondary);
  opacity: 1;
}

:deep(.el-input-number.is-disabled) {
  width: 100%;
}

:deep(.el-switch.is-disabled) {
  opacity: 0.75;
}

@keyframes workflow-field-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
