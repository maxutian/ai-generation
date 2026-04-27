<template>
    <el-tabs
      :model-value="mode"
      class="workflow-builtin-mode-tabs"
      stretch
      @update:model-value="value => emit('update:mode', value)"
    >
      <el-tab-pane
        label="批量生成"
        name="batch"
        :disabled="readonly || generating"
      >
        <div class="workflow-builtin-tip">
          按平铺图从左到右，从上到下拆分，生成 {{ count }} 张结果图。
        </div>

        <div class="workflow-builtin-count-tools">
          <label class="workflow-builtin-count-field">
            <span>颜色数量</span>
            <el-input-number
              :model-value="manualCount || undefined"
              :disabled="readonly || generating || understanding"
              :min="1"
              :step="1"
              controls-position="right"
              placeholder="请输入数量"
              @update:model-value="value => emit('update:manualCount', value)"
            />
          </label>

          <el-button
            plain
            :icon="Refresh"
            :loading="understanding"
            :disabled="readonly || generating || !canUnderstand"
            @click="emit('reunderstand')"
          >
            重新识别
          </el-button>
        </div>

        <div
          class="workflow-builtin-understand"
          :class="{
            'workflow-builtin-understand--loading': understanding,
            'workflow-builtin-understand--success': Boolean(detectedCount),
            'workflow-builtin-understand--error': Boolean(understandError) && !detectedCount,
          }"
        >
          <span v-if="understanding">正在识别平铺图数量...</span>
          <span v-else-if="detectedCount">已识别 {{ detectedCount }} 个商品</span>
          <span v-else-if="understandError">{{ understandError }}，可手动输入数量</span>
          <span v-else>上传平铺图后自动识别商品数量</span>
          <p v-if="understandText && !understanding">识别结果：{{ understandText }}</p>
        </div>
      </el-tab-pane>

      <el-tab-pane
        label="重新生成单张"
        name="single"
        :disabled="readonly || generating"
      >
        <div class="workflow-builtin-form">
          <div class="workflow-builtin-field">
            <label>重新生成第几个</label>
            <el-input
              :model-value="indexInput"
              :disabled="readonly || generating"
              placeholder="请输入序号"
              inputmode="numeric"
              clearable
              @update:model-value="value => emit('update:indexInput', value)"
              @blur="emit('index-blur')"
            />
            <p>输入平铺图中从左到右，从上到下的目标序号，结果会追加到当前结果中。</p>
          </div>

          <div class="workflow-builtin-field">
            <label>追加 Prompt</label>
            <el-input
              :model-value="promptAppend"
              :disabled="readonly || generating"
              type="textarea"
              :rows="3"
              resize="none"
              placeholder="补充这次重生成额外强调的要求"
              @update:model-value="value => emit('update:promptAppend', value)"
            />
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>
</template>

<script setup>
import { Refresh } from '@element-plus/icons-vue'

defineOptions({ name: 'TileSplitConfig' })

defineProps({
  mode: {
    type: String,
    default: 'batch',
  },
  indexInput: {
    type: String,
    default: '',
  },
  promptAppend: {
    type: String,
    default: '',
  },
  count: {
    type: Number,
    default: 1,
  },
  understanding: {
    type: Boolean,
    default: false,
  },
  understandText: {
    type: String,
    default: '',
  },
  detectedCount: {
    type: Number,
    default: 0,
  },
  manualCount: {
    type: Number,
    default: 0,
  },
  understandError: {
    type: String,
    default: '',
  },
  canUnderstand: {
    type: Boolean,
    default: false,
  },
  readonly: {
    type: Boolean,
    default: false,
  },
  generating: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits([
  'update:mode',
  'update:indexInput',
  'index-blur',
  'update:promptAppend',
  'update:manualCount',
  'reunderstand',
])
</script>

<style scoped>
.workflow-builtin-config {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: var(--radius-md);
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(248, 250, 252, 0.74);
}

.workflow-builtin-mode-tabs :deep(.el-tabs__header) {
  margin-bottom: 12px;
}

.workflow-builtin-tip {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.workflow-builtin-count-tools {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  margin-top: 10px;
}

.workflow-builtin-count-field {
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
}

.workflow-builtin-count-field span {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.workflow-builtin-count-field :deep(.el-input-number) {
  width: 100%;
}

.workflow-builtin-understand {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background: #fff;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.6;
}

.workflow-builtin-understand--loading {
  color: var(--text-secondary);
}

.workflow-builtin-understand--success {
  color: #047857;
  background: rgba(16, 185, 129, 0.1);
}

.workflow-builtin-understand--error {
  color: #b45309;
  background: rgba(245, 158, 11, 0.1);
}

.workflow-builtin-understand p {
  margin: 2px 0 0;
  color: var(--text-muted);
}

@media (max-width: 520px) {
  .workflow-builtin-count-tools {
    align-items: stretch;
    flex-direction: column;
  }
}

.workflow-builtin-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.workflow-builtin-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.workflow-builtin-field label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.workflow-builtin-field p {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-muted);
}
</style>
