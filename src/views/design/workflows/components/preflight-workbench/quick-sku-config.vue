<template>
    <div class="workflow-quick-sku-head">
      <div>
        <h4>颜色组合</h4>
        <p>第一行可手动修正基准色值，下面每一行按序号选择要套用的商品颜色位置。</p>
      </div>

      <div class="workflow-quick-sku-actions">
        <el-button
          plain
          :icon="Refresh"
          :loading="understanding"
          :disabled="readonly || generating || !canUnderstand"
          @click="emit('reunderstand')"
        >
          重新识别
        </el-button>
        <el-button
          type="primary"
          plain
          :icon="Plus"
          :disabled="readonly || batchGenerating || !colorColumns.length"
          @click="emit('add-row')"
        >
          添加组合
        </el-button>
      </div>
    </div>

    <div
      class="workflow-quick-sku-understand"
      :class="{
        'workflow-quick-sku-understand--loading': understanding,
        'workflow-quick-sku-understand--success': Boolean(colors.length),
        'workflow-quick-sku-understand--error': Boolean(understandError) && !colors.length,
      }"
    >
      <span v-if="understanding">正在识别平铺图颜色...</span>
      <span v-else-if="colors.length">已识别 {{ colors.length }} 个颜色</span>
      <span v-else-if="understandError">{{ understandError }}</span>
      <span v-else>上传平铺图后自动识别颜色</span>
      <p v-if="understandText && !understanding">识别结果：{{ understandText }}</p>
    </div>

    <div class="workflow-quick-sku-extra">
      <div class="workflow-quick-sku-extra-head">
        <span>追加要求</span>
      </div>
      <el-input
        :model-value="promptAppend"
        :disabled="readonly || generating"
        type="textarea"
        :rows="3"
        resize
        placeholder="补充这次 SKU 组合额外强调的要求"
        @update:model-value="value => emit('update:prompt-append', value)"
      />
    </div>

    <div
      v-if="colorColumns.length"
      class="workflow-quick-sku-table-wrap"
    >
      <el-table
        :data="rows"
        border
        size="small"
        empty-text="上传平铺图并识别颜色后，可在这里组合 SKU"
      >
        <el-table-column
          label="颜色组合"
          width="92"
          fixed="left"
          align="center"
        >
          <template #default="{ $index }">
            {{ $index === 0 ? '基准' : $index + 1 }}
          </template>
        </el-table-column>

        <el-table-column
          v-for="(_, columnIndex) in colorColumns"
          :key="`quick-sku-color-${columnIndex}`"
          :label="`序号 ${columnIndex + 1}`"
          min-width="128"
        >
          <template #default="{ row, $index }">
            <el-input
              v-if="$index === 0"
              :model-value="row.values?.[columnIndex] || ''"
              :disabled="isBaseRowCellDisabled()"
              placeholder="请输入色值"
              @update:model-value="value => emit('update-cell', { rowId: row.id, columnIndex, value })"
            />
            <el-select
              v-else
              :model-value="row.values?.[columnIndex] || ''"
              :disabled="isCellDisabled(row, $index)"
              clearable
              filterable
              placeholder="可留空"
              @update:model-value="value => emit('update-cell', { rowId: row.id, columnIndex, value })"
            >
              <el-option
                v-for="option in referenceOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </template>
        </el-table-column>

        <el-table-column
          label="操作"
          width="132"
          fixed="right"
          align="center"
        >
          <template #default="{ row, $index }">
            <div class="workflow-quick-sku-row-actions">
              <el-button
                text
                type="primary"
                :loading="isRowGenerating(row.id)"
                :disabled="isGenerateDisabled(row, $index)"
                @click="emit('generate-row', row.id)"
              >
                生成
              </el-button>
              <el-button
                text
                type="danger"
                :disabled="isRemoveDisabled(row, $index)"
                @click="emit('remove-row', row.id)"
              >
                删除
              </el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </div>
    <div
      v-else
      class="workflow-quick-sku-empty"
    >
      上传平铺图并识别颜色后，可在这里组合 SKU
    </div>

    <div
      v-if="colorColumns.length"
      class="workflow-quick-sku-batch"
    >
      <el-button
        type="primary"
        plain
        class="workflow-quick-sku-batch-btn"
        :loading="batchGenerating"
        :disabled="isBatchGenerateDisabled"
        @click="emit('generate-all')"
      >
        一次性生成 {{ batchCount }} 种组合
      </el-button>
    </div>
</template>

<script setup>
import { computed } from 'vue'
import {
  Plus,
  Refresh,
} from '@element-plus/icons-vue'

defineOptions({ name: 'QuickSkuConfig' })

const props = defineProps({
  colors: {
    type: Array,
    default: () => [],
  },
  rows: {
    type: Array,
    default: () => [],
  },
  promptAppend: {
    type: String,
    default: '',
  },
  understanding: {
    type: Boolean,
    default: false,
  },
  understandText: {
    type: String,
    default: '',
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
  batchGenerating: {
    type: Boolean,
    default: false,
  },
  generatingRowIds: {
    type: Array,
    default: () => [],
  },
  batchCount: {
    type: Number,
    default: 0,
  },
})

const emit = defineEmits([
  'reunderstand',
  'add-row',
  'remove-row',
  'update:prompt-append',
  'update-cell',
  'generate-row',
  'generate-all',
])

const colorColumns = computed(() => props.colors.map((_, index) => index))
const referenceOptions = computed(() =>
  props.colors.map((color, index) => {
    const labelText = String(color || '').trim()
    return {
      value: String(index + 1),
      label: labelText ? `序号 ${index + 1} · ${labelText}` : `序号 ${index + 1}`,
    }
  }),
)
const hasSingleRowGenerating = computed(() => props.generatingRowIds.length > 0)
const isBatchGenerateDisabled = computed(() =>
  props.readonly
  || props.understanding
  || props.batchGenerating
  || hasSingleRowGenerating.value
  || props.batchCount < 1,
)

function isRowGenerating(rowId) {
  return Boolean(rowId && props.generatingRowIds.includes(rowId))
}

function isBaseRowCellDisabled() {
  return props.readonly || props.understanding || props.generating
}

function isCellDisabled(row, rowIndex) {
  return props.readonly
    || props.batchGenerating
    || isRowGenerating(row?.id)
    || !referenceOptions.value.length
}

function isGenerateDisabled(row, rowIndex) {
  return rowIndex === 0
    || props.readonly
    || props.understanding
    || props.batchGenerating
    || isRowGenerating(row?.id)
    || !hasRowValue(row)
}

function isRemoveDisabled(row, rowIndex) {
  return rowIndex === 0
    || props.readonly
    || props.batchGenerating
    || isRowGenerating(row?.id)
}

function hasRowValue(row) {
  return Array.isArray(row?.values) && row.values.some(value => String(value || '').trim())
}
</script>

<style scoped>
.workflow-quick-sku-config {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  border-radius: var(--radius-md);
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(248, 250, 252, 0.74);
}

.workflow-quick-sku-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.workflow-quick-sku-head h4 {
  margin: 0;
  font-size: 14px;
  color: var(--text-primary);
}

.workflow-quick-sku-head p {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.workflow-quick-sku-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.workflow-quick-sku-understand {
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background: #fff;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.6;
}

.workflow-quick-sku-understand--loading {
  color: var(--text-secondary);
}

.workflow-quick-sku-understand--success {
  color: #047857;
  background: rgba(16, 185, 129, 0.1);
}

.workflow-quick-sku-understand--error {
  color: #b45309;
  background: rgba(245, 158, 11, 0.1);
}

.workflow-quick-sku-understand p {
  margin: 2px 0 0;
  color: var(--text-muted);
}

.workflow-quick-sku-extra {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.workflow-quick-sku-extra-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.workflow-quick-sku-extra-head span {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.workflow-quick-sku-extra-head p {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-muted);
}

.workflow-quick-sku-table-wrap {
  width: 100%;
  overflow: hidden;
}

.workflow-quick-sku-empty {
  min-height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  border-radius: var(--radius-sm);
  background: #f8fafc;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
}

.workflow-quick-sku-table-wrap :deep(.el-select) {
  width: 100%;
}

.workflow-quick-sku-row-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.workflow-quick-sku-batch {
  display: flex;
  justify-content: flex-end;
}

.workflow-quick-sku-batch-btn {
  min-width: 180px;
}

@media (max-width: 640px) {
  .workflow-quick-sku-head {
    flex-direction: column;
  }

  .workflow-quick-sku-actions {
    width: 100%;
    justify-content: flex-start;
  }

  .workflow-quick-sku-extra-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }

  .workflow-quick-sku-batch,
  .workflow-quick-sku-batch-btn {
    width: 100%;
  }
}
</style>
