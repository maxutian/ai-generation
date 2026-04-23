<template>
  <div class="workflow-mention-list">
    <button
      v-for="(item, index) in items"
      :key="item.id"
      type="button"
      class="workflow-mention-item"
      :class="{
        'workflow-mention-item--active': index === selectedIndex,
        'workflow-mention-item--missing': item.missing,
      }"
      @mousedown.prevent
      @click="selectItem(index)"
    >
      <div class="workflow-mention-item-head">
        <span class="workflow-mention-item-label">@{{ item.label }}</span>
        <span v-if="item.missing" class="workflow-mention-item-tag">已删除</span>
      </div>
      <div v-if="item.description" class="workflow-mention-item-desc">
        {{ item.description }}
      </div>
    </button>

    <div v-if="!items.length" class="workflow-mention-empty">
      没有匹配的依赖项
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

import type { WorkflowMentionItem } from './workflow-rich-text-utils'

defineOptions({ name: 'WorkflowRichTextMentionList' })

const props = defineProps<{
  items: WorkflowMentionItem[]
  command: (item: WorkflowMentionItem) => void
}>()

const selectedIndex = ref(0)

watch(
  () => props.items,
  items => {
    if (!items.length) {
      selectedIndex.value = 0
      return
    }

    selectedIndex.value = Math.min(selectedIndex.value, items.length - 1)
  },
  { immediate: true },
)

function selectItem(index: number) {
  const item = props.items[index]
  if (!item) return

  props.command(item)
}

function onKeyDown({ event }: { event: KeyboardEvent }) {
  if (!props.items.length) {
    return false
  }

  if (event.key === 'ArrowUp') {
    selectedIndex.value = (selectedIndex.value + props.items.length - 1) % props.items.length
    return true
  }

  if (event.key === 'ArrowDown') {
    selectedIndex.value = (selectedIndex.value + 1) % props.items.length
    return true
  }

  if (event.key === 'Enter') {
    selectItem(selectedIndex.value)
    return true
  }

  return false
}

defineExpose({
  onKeyDown,
})
</script>

<style scoped>
.workflow-mention-list {
  width: 280px;
  max-width: min(320px, calc(100vw - 24px));
  max-height: 280px;
  overflow: auto;
  padding: 6px;
  border-radius: 14px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.14);
  backdrop-filter: blur(12px);
}

.workflow-mention-item {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: none;
  border-radius: 10px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--transition-base), transform var(--transition-base);
}

.workflow-mention-item:hover,
.workflow-mention-item--active {
  background: rgba(14, 165, 233, 0.1);
}

.workflow-mention-item--missing:hover,
.workflow-mention-item--missing.workflow-mention-item--active {
  background: rgba(239, 68, 68, 0.08);
}

.workflow-mention-item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.workflow-mention-item-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.workflow-mention-item-tag {
  flex: none;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(239, 68, 68, 0.1);
  color: #dc2626;
  font-size: 11px;
  font-weight: 600;
}

.workflow-mention-item-desc {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-muted);
}

.workflow-mention-empty {
  padding: 12px;
  text-align: center;
  font-size: 12px;
  color: var(--text-placeholder);
}
</style>
