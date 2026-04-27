<template>
  <div class="workflow-builtin-config">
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
          按平铺图从左到右拆分，生成 {{ count }} 张结果图。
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
            <p>输入平铺图中从左到右的目标序号，结果会追加到当前结果中。</p>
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
  </div>
</template>

<script setup>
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
