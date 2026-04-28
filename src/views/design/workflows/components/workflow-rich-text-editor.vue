<template>
  <div
    class="workflow-rich-text-editor"
    :class="{
      'workflow-rich-text-editor--readonly': !isEditable,
      'workflow-rich-text-editor--focused': isFocused,
      'workflow-rich-text-editor--empty': isEmpty,
    }"
    :style="editorStyle"
  >
    <EditorContent v-if="editor" :editor="editor" class="workflow-rich-text-editor__body" />

    <div v-if="showPlaceholder" class="workflow-rich-text-editor__placeholder">
      {{ placeholder }}
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { EditorContent, VueRenderer, useEditor } from '@tiptap/vue-3'
import Mention from '@tiptap/extension-mention'
import StarterKit from '@tiptap/starter-kit'
import { useZIndex } from 'element-plus'

import WorkflowRichTextMentionList from './workflow-rich-text-mention-list.vue'
import {
  buildRichTextDocumentFromTemplate,
  serializeRichTextDocumentToTemplate,
} from '../utils/workflow-rich-text-utils'

defineOptions({ name: 'WorkflowRichTextEditor' })

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
  mentionItems: {
    type: Array,
    default: () => [],
  },
  placeholder: {
    type: String,
    default: '',
  },
  readonly: {
    type: Boolean,
    default: false,
  },
  rows: {
    type: Number,
    default: 4,
  },
})

const emit = defineEmits(['update:modelValue'])

const isFocused = ref(false)
const applyingExternalUpdate = ref(false)
const { nextZIndex } = useZIndex()
let suggestionPopupElement = null
let suggestionRenderer = null
let suggestionClientRect = null
let popupRafId = 0

const isEditable = computed(() => !props.readonly)
const mentionItemsSignature = computed(() =>
  props.mentionItems
    .map(item => `${item.id}:${item.label}:${item.missing ? '1' : '0'}`)
    .join('|'),
)

const editorStyle = computed(() => ({
  '--workflow-rich-text-min-height': `${Math.max(Number(props.rows) || 4, 2) * 24 + 18}px`,
}))

const editor = useEditor({
  content: buildRichTextDocumentFromTemplate(props.modelValue, props.mentionItems),
  editable: isEditable.value,
  extensions: [
    StarterKit.configure({
      blockquote: false,
      bold: false,
      bulletList: false,
      code: false,
      codeBlock: false,
      dropcursor: false,
      gapcursor: false,
      heading: false,
      horizontalRule: false,
      italic: false,
      listItem: false,
      orderedList: false,
      strike: false,
    }),
    Mention.configure({
      HTMLAttributes: {
        class: 'workflow-rich-text-editor__mention',
      },
      renderText({ node }) {
        return `@${node.attrs.label ?? node.attrs.id ?? ''}`
      },
      suggestion: {
        char: '@',
        allow: () => isEditable.value && props.mentionItems.length > 0,
        items: ({ query }) => filterMentionItems(query, props.mentionItems),
        render: () => {
          return {
            onStart: suggestionProps => {
              mountSuggestionPopup(suggestionProps)
            },
            onUpdate: suggestionProps => {
              updateSuggestionPopup(suggestionProps)
            },
            onKeyDown: suggestionProps => {
              if (suggestionProps.event.key === 'Escape') {
                destroySuggestionPopup()
                return true
              }

              const mentionList = suggestionRenderer?.ref
              return mentionList?.onKeyDown?.({ event: suggestionProps.event }) ?? false
            },
            onExit: () => {
              destroySuggestionPopup()
            },
          }
        },
      },
    }),
  ],
  editorProps: {
    attributes: {
      class: 'workflow-rich-text-editor__content',
    },
  },
  onUpdate: ({ editor: currentEditor }) => {
    if (applyingExternalUpdate.value) return

    const nextValue = serializeRichTextDocumentToTemplate(currentEditor.getJSON())
    if (nextValue === String(props.modelValue || '')) return

    emit('update:modelValue', nextValue)
  },
  onFocus: () => {
    isFocused.value = true
  },
  onBlur: () => {
    isFocused.value = false
  },
})

const isEmpty = computed(() => {
  if (!editor.value) {
    return !String(props.modelValue || '').trim()
  }

  return editor.value.isEmpty
})

const showPlaceholder = computed(() =>
  Boolean(props.placeholder && isEmpty.value),
)

watch(isEditable, value => {
  editor.value?.setEditable(value)
})

watch(
  () => [props.modelValue, mentionItemsSignature.value],
  () => {
    const currentEditor = editor.value
    if (!currentEditor) return

    const nextContent = buildRichTextDocumentFromTemplate(props.modelValue, props.mentionItems)
    const currentContent = currentEditor.getJSON()

    if (JSON.stringify(currentContent) === JSON.stringify(nextContent)) {
      return
    }

    applyingExternalUpdate.value = true
    currentEditor.commands.setContent(nextContent, {
      emitUpdate: false,
    })
    applyingExternalUpdate.value = false
  },
)

onBeforeUnmount(() => {
  destroySuggestionPopup()
})

function mountSuggestionPopup(suggestionProps) {
  destroySuggestionPopup()

  suggestionRenderer = new VueRenderer(WorkflowRichTextMentionList, {
    editor: suggestionProps.editor,
    props: buildSuggestionRendererProps(suggestionProps),
  })

  suggestionPopupElement = document.createElement('div')
  suggestionPopupElement.className = 'workflow-rich-text-editor__suggestion-popup'
  suggestionPopupElement.style.position = 'fixed'
  suggestionPopupElement.style.top = '0'
  suggestionPopupElement.style.left = '0'
  suggestionPopupElement.style.zIndex = String(nextZIndex())

  if (suggestionRenderer.element) {
    suggestionPopupElement.appendChild(suggestionRenderer.element)
  }

  document.body.appendChild(suggestionPopupElement)
  attachSuggestionPopupListeners()
  updatePopupPosition(suggestionProps.clientRect)
}

function updateSuggestionPopup(suggestionProps) {
  suggestionRenderer?.updateProps(buildSuggestionRendererProps(suggestionProps))
  updatePopupPosition(suggestionProps.clientRect)
}

function destroySuggestionPopup() {
  if (popupRafId) {
    window.cancelAnimationFrame(popupRafId)
    popupRafId = 0
  }

  suggestionRenderer?.destroy()
  suggestionRenderer = null
  suggestionClientRect = null
  detachSuggestionPopupListeners()

  if (suggestionPopupElement?.parentNode) {
    suggestionPopupElement.parentNode.removeChild(suggestionPopupElement)
  }

  suggestionPopupElement = null
}

function updatePopupPosition(clientRect) {
  if (!suggestionPopupElement) return

  suggestionClientRect = clientRect
  const rect = resolveClientRect(clientRect)
  if (!rect) return

  if (popupRafId) {
    window.cancelAnimationFrame(popupRafId)
  }

  popupRafId = window.requestAnimationFrame(() => {
    if (!suggestionPopupElement) return

    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    const popupWidth = suggestionPopupElement.offsetWidth || 280
    const popupHeight = suggestionPopupElement.offsetHeight || 0
    const horizontalPadding = 12
    const verticalPadding = 12
    const left = Math.min(
      Math.max(rect.left, horizontalPadding),
      viewportWidth - popupWidth - horizontalPadding,
    )
    const bottomTop = rect.bottom + 8
    const top = bottomTop + popupHeight + verticalPadding > viewportHeight
      ? Math.max(rect.top - popupHeight - 8, verticalPadding)
      : bottomTop

    suggestionPopupElement.style.left = `${left}px`
    suggestionPopupElement.style.top = `${top}px`
    popupRafId = 0
  })
}

function attachSuggestionPopupListeners() {
  window.addEventListener('resize', syncSuggestionPopupPosition)
  window.addEventListener('scroll', syncSuggestionPopupPosition, true)
}

function detachSuggestionPopupListeners() {
  window.removeEventListener('resize', syncSuggestionPopupPosition)
  window.removeEventListener('scroll', syncSuggestionPopupPosition, true)
}

function syncSuggestionPopupPosition() {
  if (!suggestionClientRect) return
  updatePopupPosition(suggestionClientRect)
}

function buildSuggestionRendererProps(suggestionProps) {
  return {
    items: suggestionProps.items,
    command: item => suggestionProps.command({
      id: item.id,
      label: item.label,
    }),
  }
}

function filterMentionItems(query, mentionItems = []) {
  const normalizedQuery = String(query || '').trim().toLowerCase()
  if (!normalizedQuery) {
    return mentionItems.slice(0, 8)
  }

  return mentionItems
    .filter(item => {
      const haystack = [
        item.label,
        item.id,
        item.description || '',
      ]
        .join(' ')
        .toLowerCase()

      return haystack.includes(normalizedQuery)
    })
    .slice(0, 8)
}

function resolveClientRect(clientRect) {
  if (typeof clientRect === 'function') {
    return clientRect()
  }

  return clientRect || null
}
</script>

<style scoped>
.workflow-rich-text-editor {
  position: relative;
  width: 100%;
  min-height: var(--workflow-rich-text-min-height);
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: #fff;
  transition: border-color var(--transition-base), box-shadow var(--transition-base);
}

.workflow-rich-text-editor--focused {
  border-color: rgba(14, 165, 233, 0.48);
  box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.12);
}

.workflow-rich-text-editor--readonly {
  background: rgba(255, 255, 255, 0.82);
}

.workflow-rich-text-editor__body {
  position: relative;
  z-index: 1;
}

.workflow-rich-text-editor__placeholder {
  position: absolute;
  top: 12px;
  left: 14px;
  right: 14px;
  pointer-events: none;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-placeholder);
}

.workflow-rich-text-editor :deep(.workflow-rich-text-editor__content) {
  min-height: var(--workflow-rich-text-min-height);
  padding: 12px 14px;
  outline: none;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-secondary);
  white-space: pre-wrap;
  word-break: break-word;
}

.workflow-rich-text-editor :deep(.workflow-rich-text-editor__content p) {
  margin: 0;
}

.workflow-rich-text-editor :deep(.workflow-rich-text-editor__content p + p) {
  margin-top: 6px;
}

.workflow-rich-text-editor :deep(.workflow-rich-text-editor__content .workflow-rich-text-editor__mention) {
  display: inline-flex;
  align-items: center;
  padding: 0 6px;
  margin: 0 2px;
  border-radius: 8px;
  background: rgba(14, 165, 233, 0.12);
  color: #0369a1;
  font-weight: 600;
}

.workflow-rich-text-editor--readonly :deep(.workflow-rich-text-editor__content) {
  color: var(--text-secondary);
}

.workflow-rich-text-editor--readonly :deep(.workflow-rich-text-editor__content .workflow-rich-text-editor__mention) {
  background: rgba(14, 165, 233, 0.1);
}
</style>
