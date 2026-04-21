<template>
  <el-card shadow="never" class="result-panel result-panel--detail">
    <div class="result-head">
      <div class="result-head-left">
        <span class="panel-title">详情图生成</span>
      </div>
      <div class="result-head-right">
        <el-tag size="small" :type="hasMaterials ? 'success' : 'info'">
          {{ materialList.length }} 张
        </el-tag>
      </div>
    </div>

    <div class="detail-result-body detail-result-body--workbench">
      <div class="detail-workbench">
        <div class="detail-workbench-summary">
          <div class="detail-workbench-summary-title">导出前可在此调整素材顺序</div>
          <div class="detail-workbench-summary-text">
            支持左侧前置素材与自动化结果混排，最终按当前顺序导出为一张竖向长图。
          </div>
        </div>

        <div class="detail-workbench-config">
          <div class="detail-workbench-config-head">
            <span>背景色</span>
            <strong>{{ backgroundColorText }}</strong>
          </div>
          <div class="detail-workbench-config-body">
            <el-color-picker
              v-model="backgroundColorModel"
              color-format="hex"
            />
            <div class="detail-color-value">
              <span
                class="detail-color-swatch"
                :style="{ backgroundColor: backgroundColorModel }"
              ></span>
              <span>{{ backgroundColorText }}</span>
            </div>
          </div>
        </div>

        <div v-if="hasMaterials" class="detail-material-panel">
          <draggable
            v-model="materialList"
            item-key="detailKey"
            tag="div"
            class="detail-material-list"
            handle=".detail-sort-handle"
            :animation="180"
            ghost-class="detail-drag-ghost"
            chosen-class="detail-drag-chosen"
          >
            <template #item="{ element: material, index }">
              <div class="detail-material-card">
                <div class="detail-material-rank">
                  <button
                    type="button"
                    class="detail-sort-handle"
                    title="拖拽排序"
                  >
                    ⋮⋮
                  </button>
                  <span class="detail-material-order">{{ index + 1 }}</span>
                </div>

                <div
                  class="detail-material-thumb"
                  @click="handlePreview(material)"
                >
                  <img :src="material.url" loading="lazy" />
                </div>

                <div class="detail-material-content">
                  <div class="detail-material-source">{{ material.sourceTitle }}</div>
                  <div class="detail-material-meta">
                    {{
                      material.variantIndex != null
                        ? `变体 ${material.variantIndex}`
                        : '前置素材'
                    }}
                  </div>
                </div>

                <div class="detail-material-actions">
                  <el-button
                    size="small"
                    plain
                    @click="handlePreview(material)"
                  >
                    预览
                  </el-button>
                  <el-button
                    size="small"
                    plain
                    type="danger"
                    @click="handleRemove(material)"
                  >
                    移出
                  </el-button>
                </div>
              </div>
            </template>
          </draggable>
        </div>

        <div v-else class="detail-image-empty detail-image-empty--workbench">
          请在左侧前置素材模块或中间结果区点击“选中图片”
        </div>

        <div class="detail-workbench-footer">
          <el-button
            plain
            :disabled="!hasMaterials"
            @click="emit('clear')"
          >
            清空素材
          </el-button>
          <el-button
            type="primary"
            :loading="exporting"
            :disabled="!hasMaterials || exporting"
            @click="emit('export')"
          >
            导出详情图
          </el-button>
        </div>
      </div>
    </div>
  </el-card>
</template>

<script setup>
defineOptions({ name: 'DesignDetailImageWorkbench' })

import { computed } from 'vue'
import draggable from 'vuedraggable'

const props = defineProps({
  materials: {
    type: Array,
    default: () => [],
  },
  backgroundColor: {
    type: String,
    default: '#FFFFFF',
  },
  exporting: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits([
  'update:materials',
  'update:backgroundColor',
  'preview',
  'remove',
  'clear',
  'export',
])

const materialList = computed({
  get: () => (Array.isArray(props.materials) ? props.materials : []),
  set: value => {
    emit('update:materials', Array.isArray(value) ? value : [])
  },
})

const backgroundColorModel = computed({
  get: () => sanitizeBackgroundColor(props.backgroundColor),
  set: value => {
    emit('update:backgroundColor', sanitizeBackgroundColor(value))
  },
})

const hasMaterials = computed(() => materialList.value.length > 0)
const backgroundColorText = computed(() => backgroundColorModel.value.toUpperCase())

function sanitizeBackgroundColor(value) {
  const normalized = String(value || '').trim()
  if (/^#[0-9a-fA-F]{6}$/.test(normalized)) return normalized
  if (/^#[0-9a-fA-F]{3}$/.test(normalized)) {
    return `#${normalized.slice(1).split('').map(char => `${char}${char}`).join('')}`
  }
  return '#FFFFFF'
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
.detail-result-body--workbench {
  padding-right: 0;
}

.detail-workbench {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 100%;
}

.detail-workbench-summary,
.detail-workbench-config,
.detail-material-panel {
  border: 1px solid var(--card-border);
  border-radius: var(--radius-md);
  background: var(--page-bg);
}

.detail-workbench-summary,
.detail-workbench-config {
  padding: 12px;
}

.detail-workbench-summary-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.detail-workbench-summary-text {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-muted);
}

.detail-workbench-config-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--text-secondary);
}

.detail-workbench-config-head strong {
  font-size: 13px;
  color: var(--text-primary);
}

.detail-workbench-config-body {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

.detail-color-value {
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 999px;
  border: 1px solid var(--card-border);
  background: #fff;
  font-size: 12px;
  color: var(--text-secondary);
}

.detail-color-swatch {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1px solid rgba(15, 23, 42, 0.12);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
}

.detail-material-panel {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.detail-material-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 100%;
  padding: 12px;
}

.detail-material-card {
  display: grid;
  grid-template-columns: auto 78px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border-radius: var(--radius-md);
  border: 1px solid var(--card-border);
  background: #fff;
}

.detail-material-rank {
  display: flex;
  align-items: center;
  gap: 10px;
}

.detail-sort-handle {
  width: 32px;
  height: 32px;
  border: 1px dashed var(--card-border);
  border-radius: 10px;
  background: var(--page-bg);
  color: var(--text-placeholder);
  font-size: 14px;
  letter-spacing: 1px;
  cursor: grab;
}

.detail-sort-handle:active {
  cursor: grabbing;
}

.detail-material-order {
  min-width: 18px;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-secondary);
  text-align: center;
}

.detail-material-thumb {
  width: 78px;
  height: 104px;
  overflow: hidden;
  border-radius: 12px;
  border: 1px solid var(--card-border);
  background: var(--page-bg);
  cursor: pointer;
}

.detail-material-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.detail-material-content {
  min-width: 0;
}

.detail-material-source {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--text-primary);
}

.detail-material-meta {
  margin-top: 4px;
  font-size: 11px;
  color: var(--text-placeholder);
}

.detail-material-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.detail-drag-ghost {
  opacity: 0.55;
}

.detail-drag-chosen {
  box-shadow: 0 12px 24px rgba(15, 23, 42, 0.12);
}

.detail-image-empty {
  min-height: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  color: var(--text-placeholder);
  font-size: 12px;
  text-align: center;
}

.detail-image-empty--workbench {
  min-height: 240px;
}

.detail-workbench-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

@media (max-width: 992px) {
  .detail-workbench-config-body,
  .detail-workbench-footer {
    align-items: stretch;
    flex-direction: column;
  }

  .detail-material-card {
    grid-template-columns: 1fr;
  }

  .detail-material-rank,
  .detail-material-actions {
    width: 100%;
    justify-content: space-between;
  }

  .detail-material-actions {
    flex-direction: row;
  }

  .detail-material-thumb {
    width: 100%;
    height: 180px;
  }
}
</style>
