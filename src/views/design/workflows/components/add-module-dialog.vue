<template>
  <el-dialog
    v-model="dialogVisible"
    :title="dialogTitle"
    width="900px"
    destroy-on-close
    :close-on-click-modal="false"
    @closed="resetForm"
  >
    <template v-if="isPreflight">
      <div class="workflow-dialog-body">
        <section class="workflow-dialog-section">
          <div class="workflow-dialog-section-head">
            <h3>基本信息</h3>
          </div>

          <div class="workflow-dialog-grid">
            <div class="workflow-dialog-field workflow-dialog-field--full">
              <label>模块名称</label>
              <el-input
                v-model="preflightForm.title"
                maxlength="100"
                placeholder="如：背景词提取"
              />
            </div>

            <div class="workflow-dialog-field workflow-dialog-field--full">
              <label>模块类型</label>
              <el-select
                v-model="preflightForm.outputType"
                placeholder="请选择模块类型"
              >
                <el-option
                  v-for="option in preflightModuleTypeOptions"
                  :key="option.value"
                  :label="option.label"
                  :value="option.value"
                />
              </el-select>
            </div>

            <div
              v-if="!isPreflightBuiltinMode"
              class="workflow-dialog-field workflow-dialog-field--full"
            >
              <label>依赖项选择</label>
              <el-select
                v-model="preflightForm.dependencyIds"
                multiple
                filterable
                collapse-tags
                collapse-tags-tooltip
                placeholder="选择当前 flow 中的其它前置模块"
                no-data-text="当前没有可依赖的前置模块"
              >
                <el-option
                  v-for="module in preflightDependencyOptions"
                  :key="module.id"
                  :label="module.label"
                  :value="module.id"
                />
              </el-select>
            </div>
          </div>
        </section>

        <section v-if="isPreflightImageMode" class="workflow-dialog-section">
          <div class="workflow-dialog-section-head">
            <div>
              <h3>输入信息</h3>
            </div>

            <div
              v-if="isCustomPreflightImageMode"
              class="workflow-field-add-actions"
            >
              <el-button plain :icon="CirclePlus" @click="addPreflightField('image')">
                图片输入
              </el-button>
              <el-button plain :icon="CirclePlus" @click="addPreflightField('number')">
                数字输入
              </el-button>
              <el-button plain :icon="CirclePlus" @click="addPreflightField('text')">
                文本输入
              </el-button>
            </div>
          </div>

          <div v-if="preflightForm.fields.length" class="workflow-field-list">
            <div
              v-for="(field, index) in preflightForm.fields"
              :key="field.clientId"
              class="workflow-field-card"
            >
              <div class="workflow-field-card-head">
                <div class="workflow-field-card-title">
                  <span class="workflow-field-type-badge">
                    {{ preflightFieldTypeLabelMap[field.type] }}
                  </span>
                  <span>{{ isPreflightBuiltinMode ? field.label : `字段 ${index + 1}` }}</span>
                </div>

                <div
                  v-if="!isPreflightBuiltinMode"
                  class="workflow-field-card-actions"
                >
                  <el-button
                    text
                    :disabled="index === 0"
                    @click="movePreflightField(index, -1)"
                  >
                    上移
                  </el-button>
                  <el-button
                    text
                    :disabled="index === preflightForm.fields.length - 1"
                    @click="movePreflightField(index, 1)"
                  >
                    下移
                  </el-button>
                  <el-button
                    text
                    type="danger"
                    :icon="Delete"
                    @click="removePreflightField(field.clientId)"
                  >
                    删除
                  </el-button>
                </div>
              </div>

              <div class="workflow-dialog-grid">
                <div class="workflow-dialog-field">
                  <label>标题</label>
                  <el-input
                    v-model="field.label"
                    :disabled="isPreflightBuiltinMode"
                    maxlength="60"
                    placeholder="如：参考图"
                  />
                </div>

                <div
                  v-if="field.type === 'image'"
                  class="workflow-dialog-field"
                >
                  <label>可上传图片数量</label>
                  <el-input-number
                    v-model="field.maxItems"
                    :disabled="isPreflightBuiltinMode"
                    :min="1"
                    :step="1"
                    step-strictly
                    controls-position="right"
                  />
                </div>
              </div>
            </div>
          </div>

          <div v-else class="workflow-field-empty">
            如果生成的图片不需要参考图，可以不设置输入项
          </div>

          <div
            v-if="isCustomPreflightImageMode"
            class="workflow-dialog-field workflow-dialog-field--full"
          >
            <label>内置提示词</label>
            <WorkflowRichTextEditor
              v-model="preflightForm.prompt"
              :rows="5"
              :mention-items="preflightPromptMentionItems"
              placeholder="填写内置提示词，用于辅助AI生成图片。"
            />
            <div v-if="preflightPromptMentionItems.length" class="workflow-dialog-field-hint">
              输入 `@` 可插入依赖项或输入字段
            </div>
          </div>
        </section>

        <section class="workflow-dialog-section">
          <div class="workflow-dialog-section-head">
            <h3>输出信息</h3>
          </div>

          <div class="workflow-dialog-grid">
            <template v-if="isPreflightImageMode">
              <div class="workflow-dialog-field">
                <label>图片比例</label>
                <el-select v-model="preflightForm.aspectRatio">
                  <el-option
                    v-for="option in aspectRatioOptions"
                    :key="option"
                    :label="option"
                    :value="option"
                  />
                </el-select>
              </div>

              <div class="workflow-dialog-field">
                <label>图片分辨率</label>
                <el-select v-model="preflightForm.resolution">
                  <el-option
                    v-for="option in resolutionOptions"
                    :key="option"
                    :label="option"
                    :value="option"
                  />
                </el-select>
              </div>

              <div
                v-if="!isPreflightBuiltinMode"
                class="workflow-dialog-field"
              >
                <label>一次性生成图片数量</label>
                <el-input-number
                  v-model="preflightForm.count"
                  :min="1"
                  :step="1"
                  step-strictly
                  controls-position="right"
                />
              </div>

              <div
                v-if="!isPreflightBuiltinMode"
                class="workflow-dialog-field"
              >
                <label>用户可选图片数量</label>
                <el-input-number
                  v-model="preflightForm.selectableCount"
                  :min="1"
                  :step="1"
                  step-strictly
                  controls-position="right"
                />
              </div>
            </template>

            <div
              v-else
              class="workflow-dialog-field workflow-dialog-field--full"
            >
              <label>文字输出框</label>
              <WorkflowRichTextEditor
                v-model="preflightForm.textOutputDefault"
                :rows="4"
                placeholder="管理员可在这里预填默认输出，运行时会默认回填，用户仍可继续修改"
              />
            </div>
          </div>
        </section>
      </div>
    </template>

    <template v-else>
      <div class="workflow-dialog-body">
        <section class="workflow-dialog-section">
          <div class="workflow-dialog-section-head">
            <h3>基本信息</h3>
          </div>

          <div class="workflow-dialog-grid">
            <div class="workflow-dialog-field workflow-dialog-field--full">
              <label>模块名称</label>
              <el-input
                v-model="automationForm.title"
                maxlength="100"
                placeholder="如：场景图批量生成"
              />
            </div>

            <div class="workflow-dialog-field workflow-dialog-field--full">
              <label>依赖项选择</label>
              <el-select
                v-model="automationForm.dependencyIds"
                multiple
                filterable
                collapse-tags
                collapse-tags-tooltip
                placeholder="选择当前 flow 中的前置模块"
                no-data-text="当前没有可依赖的前置模块"
              >
                <el-option
                  v-for="module in automationDependencyOptions"
                  :key="module.id"
                  :label="module.label"
                  :value="module.id"
                />
              </el-select>
            </div>

            <div class="workflow-dialog-field workflow-dialog-field--full">
              <label>内置 Prompt</label>
              <WorkflowRichTextEditor
                v-model="automationForm.prompt"
                :rows="6"
                :mention-items="automationPromptMentionItems"
                placeholder="填写当前自动化模块的生成 Prompt。"
              />
              <div v-if="automationPromptMentionItems.length" class="workflow-dialog-field-hint">
                输入 `@` 可插入依赖项引用
              </div>
            </div>
          </div>
        </section>

        <section class="workflow-dialog-section">
          <div class="workflow-dialog-section-head">
            <h3>输出信息</h3>
          </div>

          <div class="workflow-dialog-grid">
            <div class="workflow-dialog-field">
              <label>图片比例</label>
              <el-select v-model="automationForm.aspectRatio">
                <el-option
                  v-for="option in aspectRatioOptions"
                  :key="option"
                  :label="option"
                  :value="option"
                />
              </el-select>
            </div>

            <div class="workflow-dialog-field">
              <label>图片分辨率</label>
              <el-select v-model="automationForm.resolution">
                <el-option
                  v-for="option in resolutionOptions"
                  :key="option"
                  :label="option"
                  :value="option"
                />
              </el-select>
            </div>

            <div class="workflow-dialog-field">
              <label>图片数量</label>
              <el-input-number
                v-model="automationForm.count"
                :min="1"
                :step="1"
                step-strictly
                controls-position="right"
              />
            </div>
          </div>
        </section>

      </div>
    </template>

    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button
        type="primary"
        @click="handleConfirm"
      >
        {{ confirmButtonText }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/store/auth'
import {
  CirclePlus,
  Delete,
} from '@element-plus/icons-vue'
import WorkflowRichTextEditor from './workflow-rich-text-editor.vue'
import {
  buildMentionItemsFromBindings,
  buildMentionItemsFromFormFields,
} from '../utils/workflow-rich-text-utils'
import {
  BUILTIN_PREFLIGHT_SELECTABLE_COUNT_DEFAULT,
  BUILTIN_PREFLIGHT_MODULE_TYPE_OPTIONS,
  canUseBuiltinPreflightModules,
  createBuiltinPreflightDraftFields,
  createBuiltinPreflightFormDefinitions,
  getBuiltinPreflightModuleTypeFromModule,
  getBuiltinPreflightPromptStrategy,
  getBuiltinPreflightPromptTemplate,
  getBuiltinPreflightTemplateKey,
  isBuiltinPreflightModuleType,
} from '../builtin-preflight-modules'

defineOptions({ name: 'WorkflowAddModuleDialog' })

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  moduleType: {
    type: String,
    default: 'preflight',
  },
  modules: {
    type: Array,
    default: () => [],
  },
  editingModule: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['update:modelValue', 'submit'])
const authStore = useAuthStore()

const aspectRatioOptions = ['1:1', '3:4', '4:3', '9:16', '16:9']
const resolutionOptions = ['1K', '2K', '4K']
const preflightBaseModuleTypeOptions = [
  { label: '图片', value: 'image' },
  { label: '文字', value: 'text' },
]
const DEFAULT_AUTOMATION_CONTINUE_GENERATE = true
const DEFAULT_AUTOMATION_RESET_ON_REGENERATE = false
const DEFAULT_AUTOMATION_SELECTABLE = true
const DEFAULT_AUTOMATION_INCLUDE_IN_FINAL_CONFIRMATION = true

const preflightFieldTypeLabelMap = {
  image: '图片',
  number: '数字',
  text: '文本',
}

const preflightForm = reactive(createEmptyPreflightDialogState())
const automationForm = reactive(createEmptyAutomationDialogState())

const dialogVisible = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value),
})

const isPreflight = computed(() => props.moduleType === 'preflight')
const isAutomation = computed(() => props.moduleType === 'automation')
const editingPreflightModule = computed(() =>
  props.editingModule && isPreflightModule(props.editingModule) ? props.editingModule : null,
)
const editingAutomationModule = computed(() =>
  props.editingModule && isAutomationModule(props.editingModule) ? props.editingModule : null,
)
const canSelectBuiltinPreflightModules = computed(() =>
  canUseBuiltinPreflightModules(authStore.userInfo?.id),
)
const editingBuiltinPreflightType = computed(() =>
  editingPreflightModule.value
    ? getBuiltinPreflightModuleTypeFromModule(editingPreflightModule.value)
    : '',
)
const preflightBuiltinModuleTypeOptions = computed(() => {
  if (canSelectBuiltinPreflightModules.value) {
    return BUILTIN_PREFLIGHT_MODULE_TYPE_OPTIONS
  }

  if (!editingBuiltinPreflightType.value) {
    return []
  }

  const currentOption = BUILTIN_PREFLIGHT_MODULE_TYPE_OPTIONS.find(
    option => option.value === editingBuiltinPreflightType.value,
  )

  return currentOption ? [currentOption] : []
})
const preflightModuleTypeOptions = computed(() => [
  ...preflightBaseModuleTypeOptions,
  ...preflightBuiltinModuleTypeOptions.value,
])
const isEditing = computed(() => Boolean(editingPreflightModule.value || editingAutomationModule.value))
const dialogTitle = computed(() =>
  props.moduleType === 'preflight'
    ? (isEditing.value ? '编辑前置模块' : '添加前置模块')
    : (isEditing.value ? '编辑自动化模块' : '添加自动化模块'),
)
const confirmButtonText = computed(() => (isEditing.value ? '保存修改' : '确认添加'))
const isPreflightBuiltinMode = computed(() => isBuiltinPreflightModuleType(preflightForm.outputType))
const isCustomPreflightImageMode = computed(() => preflightForm.outputType === 'image')
const isPreflightImageMode = computed(() => preflightForm.outputType !== 'text')

const preflightModules = computed(() =>
  props.modules
    .filter(isPreflightModule)
    .slice()
    .sort((left, right) => left.order - right.order),
)

const preflightDependencyOptions = computed(() => {
  const currentEditingModuleId = editingPreflightModule.value?.id || ''
  const optionMap = new Map()

  preflightModules.value
    .filter(module => module.id !== currentEditingModuleId)
    .forEach(module => {
      optionMap.set(module.id, {
        id: module.id,
        label: module.title,
      })
    })

  editingPreflightModule.value?.bindings.forEach(binding => {
    if (!binding.sourceModuleId || binding.sourceModuleId === currentEditingModuleId) return
    if (optionMap.has(binding.sourceModuleId)) return

    optionMap.set(binding.sourceModuleId, {
      id: binding.sourceModuleId,
      label: `${binding.label || binding.key}（已删除）`,
    })
  })

  return Array.from(optionMap.values())
})

const automationDependencyOptions = computed(() => {
  const optionMap = new Map()

  preflightModules.value.forEach(module => {
    optionMap.set(module.id, {
      id: module.id,
      label: module.title,
    })
  })

  editingAutomationModule.value?.bindings.forEach(binding => {
    if (!binding.sourceModuleId || optionMap.has(binding.sourceModuleId)) return

    optionMap.set(binding.sourceModuleId, {
      id: binding.sourceModuleId,
      label: `${binding.label || binding.key}（已删除）`,
    })
  })

  return Array.from(optionMap.values())
})

const preflightPromptMentionItems = computed(() => [
  ...buildMentionItemsFromBindings(buildPreflightBindings(), props.modules, { expandIndexedImages: true }),
  ...buildMentionItemsFromFormFields(buildPreflightFieldMentionDefinitions()),
])

const automationPromptMentionItems = computed(() =>
  buildMentionItemsFromBindings(buildAutomationBindings(), props.modules, { expandIndexedImages: true }),
)

function isPreflightModule(module) {
  return module.type === 'preflight'
}

function isAutomationModule(module) {
  return module.type === 'automation'
}

function canUseBuiltinPreflightType(value) {
  if (!isBuiltinPreflightModuleType(value)) return true
  if (canSelectBuiltinPreflightModules.value) return true
  return editingBuiltinPreflightType.value === value
}

function handleConfirm() {
  if (isAutomation.value) {
    const errorMessage = validateAutomationForm()
    if (errorMessage) {
      ElMessage.warning(errorMessage)
      return
    }

    emit('submit', buildAutomationModuleDefinition())
    dialogVisible.value = false
    return
  }

  if (!isPreflight.value) {
    dialogVisible.value = false
    return
  }

  const errorMessage = validatePreflightForm()
  if (errorMessage) {
    ElMessage.warning(errorMessage)
    return
  }

  emit('submit', buildPreflightModuleDefinition())
  dialogVisible.value = false
}

function addPreflightField(type) {
  if (isPreflightBuiltinMode.value) return

  const generatedKey = createModuleId()
  preflightForm.fields.push({
    clientId: generatedKey,
    type,
    key: generatedKey,
    label: '',
    maxItems: 1,
  })
}

function movePreflightField(index, step) {
  const targetIndex = index + step
  if (targetIndex < 0 || targetIndex >= preflightForm.fields.length) return

  const [targetField] = preflightForm.fields.splice(index, 1)
  preflightForm.fields.splice(targetIndex, 0, targetField)
}

function removePreflightField(clientId) {
  const index = preflightForm.fields.findIndex(field => field.clientId === clientId)
  if (index < 0) return

  preflightForm.fields.splice(index, 1)
}

function buildPreflightModuleDefinition() {
  const baseModule = editingPreflightModule.value
  const output = buildPreflightOutputDefinition()
  const prompt = buildPreflightPromptDefinition()

  return {
    id: baseModule?.id || createModuleId(),
    type: 'preflight',
    title: preflightForm.title.trim(),
    enabled: baseModule?.enabled ?? true,
    order: baseModule?.order ?? getNextModuleOrder('preflight'),
    bindings: buildPreflightBindings(),
    forms: buildPreflightFormDefinitions(),
    prompt,
    generate: (
      preflightForm.outputType === 'image'
      || isPreflightBuiltinMode.value
    )
      ? {
          count: resolvePreflightGenerateCount(),
          aspectRatio: preflightForm.aspectRatio,
          resolution: preflightForm.resolution,
          modelSelectable: baseModule?.generate?.modelSelectable ?? true,
        }
      : undefined,
    output,
    ui: buildPreflightUiDefinition(),
  }
}

function buildPreflightPromptDefinition() {
  if (!isPreflightImageMode.value) return undefined

  if (isPreflightBuiltinMode.value) {
    const strategy = getBuiltinPreflightPromptStrategy(preflightForm.outputType)
    return {
      template: getBuiltinPreflightPromptTemplate(preflightForm.outputType),
      appendPrompt: false,
      ...(strategy ? { strategy } : {}),
    }
  }

  const template = preflightForm.prompt.trim()
  if (!template) return undefined

  return {
    template,
    appendPrompt: false,
  }
}

function buildPreflightBindings() {
  if (isPreflightBuiltinMode.value) return []

  const moduleMap = new Map(preflightModules.value.map(module => [module.id, module]))
  const preservedBindingMap = new Map(
    (editingPreflightModule.value?.bindings || []).map(binding => [binding.sourceModuleId, binding]),
  )

  return preflightForm.dependencyIds.flatMap((moduleId, index) => {
    const module = moduleMap.get(moduleId)
    const preservedBinding = preservedBindingMap.get(moduleId)
    if (!module) {
      return preservedBinding ? [{ ...preservedBinding }] : []
    }

    const isTextOutput = module.output.valueType === 'text'
    const preferredOutputKey = isTextOutput
      ? 'text'
      : module.output.exposeOutputs.includes('selected_list')
        ? 'selected_list'
        : module.output.exposeOutputs.includes('selected')
          ? 'selected'
          : 'all_results'

    return [{
      key: preservedBinding?.key || buildBindingKey(module, index),
      label: module.title,
      sourceModuleId: module.id,
      sourceOutputKey: preferredOutputKey,
      valueType: module.output.valueType,
      required: true,
      description: `依赖前置模块「${module.title}」的输出`,
    }]
  })
}

function buildBindingKey(module, index) {
  return `${sanitizeIdentifier(module.title || module.id)}_${index + 1}`
}

function buildPreflightFieldMentionDefinitions() {
  if (!isPreflightImageMode.value) return []

  return preflightForm.fields
    .map((field, index) => ({
      bindKey: field.key.trim(),
      label: field.label.trim() || `字段 ${index + 1}`,
      type: resolveDraftFieldFormType(field),
      valueType: resolveDraftFieldValueType(field),
      maxItems: Math.max(1, Number(field.maxItems) || 1),
      description: `引用当前模块输入项「${field.label.trim() || `字段 ${index + 1}`}」`,
    }))
    .filter(field => field.bindKey)
}

function resolveDraftFieldFormType(field) {
  if (field.type === 'image') {
    return Math.max(1, Number(field.maxItems) || 1) > 1
      ? 'image_list_upload'
      : 'image_upload'
  }

  if (field.type === 'number') return 'number_input'
  return 'text_input'
}

function resolveDraftFieldValueType(field) {
  if (field.type === 'image') {
    return Math.max(1, Number(field.maxItems) || 1) > 1
      ? 'image_list'
      : 'image'
  }

  if (field.type === 'number') return 'number'
  return 'string'
}

function buildPreflightFormDefinitions() {
  if (!isPreflightImageMode.value) {
    return [buildTextOutputFieldDefinition()]
  }

  if (isPreflightBuiltinMode.value) {
    return createBuiltinPreflightFormDefinitions(preflightForm.outputType, createModuleId)
  }

  return preflightForm.fields.map(buildPreflightFieldDefinition)
}

function buildPreflightFieldDefinition(field) {
  const label = field.label.trim()
  const bindKey = field.key.trim()

  if (field.type === 'image') {
    const maxItems = Math.max(1, Number(field.maxItems) || 1)
    return {
      id: createModuleId(),
      type: maxItems > 1 ? 'image_list_upload' : 'image_upload',
      label,
      bindKey,
      valueType: maxItems > 1 ? 'image_list' : 'image',
      required: true,
      placeholder: `请上传${label}`,
      maxItems,
    }
  }

  if (field.type === 'number') {
    return {
      id: createModuleId(),
      type: 'number_input',
      label,
      bindKey,
      valueType: 'number',
      required: true,
      placeholder: `请输入${label}`,
    }
  }

  return {
    id: createModuleId(),
    type: 'text_input',
    label,
    bindKey,
    valueType: 'string',
    required: true,
    placeholder: `请输入${label}`,
  }
}

function buildTextOutputFieldDefinition() {
  return {
    id: createModuleId(),
    type: 'textarea',
    label: '输出文本',
    bindKey: 'output_text',
    valueType: 'string',
    required: true,
    placeholder: '请输入输出文本',
    description: '该输入框的值会直接作为当前模块的文字输出',
    defaultValue: preflightForm.textOutputDefault,
  }
}

function buildPreflightOutputDefinition() {
  if (preflightForm.outputType === 'text') {
    return {
      valueType: 'text',
      selectionMode: 'none',
      supportsGeneration: false,
      allowManualUpload: false,
      exposeOutputs: ['text'],
    }
  }

  const selectableCount = resolvePreflightSelectableCountForSave()
  const isSingle = !isPreflightBuiltinMode.value && selectableCount === 1
  return {
    valueType: 'image_list',
    selectionMode: isSingle ? 'single' : 'multi',
    selectableCount,
    supportsGeneration: true,
    allowManualUpload: true,
    exposeOutputs: isSingle
      ? ['selected', 'selected_list', 'all_results']
      : ['selected_list', 'all_results'],
  }
}

function buildPreflightUiDefinition() {
  const ui = { ...(editingPreflightModule.value?.ui || {}) }

  if (isPreflightBuiltinMode.value) {
    return {
      ...ui,
      builtinTemplateKey: getBuiltinPreflightTemplateKey(preflightForm.outputType),
    }
  }

  delete ui.builtinTemplateKey
  return Object.keys(ui).length ? ui : undefined
}

function resolvePreflightGenerateCount() {
  if (isPreflightBuiltinMode.value) return 1
  return Math.max(1, Number(preflightForm.count) || 1)
}

function resolvePreflightSelectableCountForSave() {
  if (isPreflightBuiltinMode.value) return BUILTIN_PREFLIGHT_SELECTABLE_COUNT_DEFAULT
  return normalizePreflightSelectableCount(preflightForm.selectableCount)
}

function buildAutomationModuleDefinition() {
  const baseModule = editingAutomationModule.value

  return {
    id: baseModule?.id || createModuleId(),
    type: 'automation',
    title: automationForm.title.trim(),
    enabled: baseModule?.enabled ?? true,
    order: baseModule?.order ?? getNextModuleOrder('automation'),
    bindings: buildAutomationBindings(),
    prompt: buildAutomationPromptDefinition(),
    generate: {
      count: automationForm.count,
      aspectRatio: automationForm.aspectRatio,
      resolution: automationForm.resolution,
      continueGenerate: DEFAULT_AUTOMATION_CONTINUE_GENERATE,
      resetOnRegenerate: DEFAULT_AUTOMATION_RESET_ON_REGENERATE,
    },
    result: {
      selectable: DEFAULT_AUTOMATION_SELECTABLE,
      includeInFinalConfirmation: DEFAULT_AUTOMATION_INCLUDE_IN_FINAL_CONFIRMATION,
    },
    ui: baseModule?.ui,
  }
}

function buildAutomationPromptDefinition() {
  return {
    template: automationForm.prompt.trim(),
    appendPrompt: false,
  }
}

function buildAutomationBindings() {
  const moduleMap = new Map(preflightModules.value.map(module => [module.id, module]))
  const preservedBindingMap = new Map(
    (editingAutomationModule.value?.bindings || []).map(binding => [binding.sourceModuleId, binding]),
  )

  return automationForm.dependencyIds.flatMap((moduleId, index) => {
    const module = moduleMap.get(moduleId)
    const preservedBinding = preservedBindingMap.get(moduleId)
    if (!module) {
      return preservedBinding ? [{ ...preservedBinding }] : []
    }

    const isTextOutput = module.output.valueType === 'text'
    const preferredOutputKey = isTextOutput
      ? 'text'
      : module.output.exposeOutputs.includes('selected_list')
        ? 'selected_list'
        : module.output.exposeOutputs.includes('selected')
          ? 'selected'
          : 'all_results'

    return [{
      key: preservedBinding?.key || buildBindingKey(module, index),
      label: module.title,
      sourceModuleId: module.id,
      sourceOutputKey: preferredOutputKey,
      valueType: module.output.valueType,
      required: true,
      description: `依赖前置模块「${module.title}」的输出`,
    }]
  })
}

function validatePreflightForm() {
  if (!preflightForm.title.trim()) {
    return '请输入模块名称'
  }

  if (!canUseBuiltinPreflightType(preflightForm.outputType)) {
    return '当前账号暂无权限使用该内置模块'
  }

  if (isPreflightImageMode.value) {
    for (let index = 0; index < preflightForm.fields.length; index += 1) {
      const field = preflightForm.fields[index]
      const fieldIndex = index + 1
      const label = field.label.trim()

      if (!label) {
        return `请输入第 ${fieldIndex} 个输入项的标题`
      }

      if (field.type === 'image' && (!Number.isFinite(Number(field.maxItems)) || Number(field.maxItems) < 1)) {
        return `第 ${fieldIndex} 个图片字段的上传数量至少为 1`
      }
    }
  }

  if (isPreflightImageMode.value) {
    if (!preflightForm.aspectRatio) {
      return '请选择图片比例'
    }

    if (!preflightForm.resolution) {
      return '请选择图片分辨率'
    }

    if (!Number.isFinite(Number(preflightForm.count)) || Number(preflightForm.count) < 1) {
      return '图片数量至少为 1'
    }

    if (!Number.isFinite(Number(preflightForm.selectableCount)) || Number(preflightForm.selectableCount) < 1) {
      return '用户可选图片数量至少为 1'
    }
  }

  return ''
}

function validateAutomationForm() {
  if (!automationForm.title.trim()) {
    return '请输入模块名称'
  }

  if (!automationForm.prompt.trim()) {
    return '请输入内置 Prompt'
  }

  if (!automationForm.aspectRatio) {
    return '请选择图片比例'
  }

  if (!automationForm.resolution) {
    return '请选择图片分辨率'
  }

  if (!Number.isFinite(Number(automationForm.count)) || Number(automationForm.count) < 1) {
    return '图片数量至少为 1'
  }

  return ''
}

function getNextModuleOrder(type) {
  const orders = props.modules
    .filter(module => module.type === type)
    .map(module => Number(module.order) || 0)

  return (orders.length ? Math.max(...orders) : 0) + 1
}

function createEmptyPreflightDialogState() {
  return {
    title: '',
    dependencyIds: [],
    prompt: '',
    fields: [],
    outputType: 'image',
    textOutputDefault: '',
    supportsGeneration: true,
    allowManualUpload: true,
    aspectRatio: '1:1',
    resolution: '1K',
    count: 1,
    selectableCount: 1,
  }
}

function createEmptyAutomationDialogState() {
  return {
    title: '',
    dependencyIds: [],
    prompt: '',
    aspectRatio: '3:4',
    resolution: '2K',
    count: 4,
  }
}

function resetForm() {
  applyPreflightDialogState(createEmptyPreflightDialogState())
  applyAutomationDialogState(createEmptyAutomationDialogState())
}

function applyPreflightDialogState(nextState) {
  preflightForm.title = nextState.title
  preflightForm.dependencyIds = [...nextState.dependencyIds]
  preflightForm.prompt = nextState.prompt
  preflightForm.fields = nextState.fields.map(field => ({ ...field }))
  preflightForm.outputType = nextState.outputType
  preflightForm.textOutputDefault = nextState.textOutputDefault
  preflightForm.supportsGeneration = nextState.supportsGeneration
  preflightForm.allowManualUpload = nextState.allowManualUpload
  preflightForm.aspectRatio = nextState.aspectRatio
  preflightForm.resolution = nextState.resolution
  preflightForm.count = nextState.count
  preflightForm.selectableCount = nextState.selectableCount
}

function applyAutomationDialogState(nextState) {
  automationForm.title = nextState.title
  automationForm.dependencyIds = [...nextState.dependencyIds]
  automationForm.prompt = nextState.prompt
  automationForm.aspectRatio = nextState.aspectRatio
  automationForm.resolution = nextState.resolution
  automationForm.count = nextState.count
}

function createPreflightDialogStateFromModule(module) {
  const textOutputField = module.forms.find(isTextOutputField)
  const builtinModuleType = getBuiltinPreflightModuleTypeFromModule(module)
  const isBuiltinModule = Boolean(builtinModuleType)

  return {
    title: module.title || '',
    dependencyIds: isBuiltinModule
      ? []
      : Array.from(new Set(module.bindings.map(binding => binding.sourceModuleId).filter(Boolean))),
    prompt: isBuiltinModule ? getBuiltinPreflightPromptTemplate(builtinModuleType) : module.prompt?.template || '',
    fields: isBuiltinModule
      ? createBuiltinPreflightDraftFields(builtinModuleType)
      : module.forms
          .filter(field => !isTextOutputField(field))
          .map((field, index) => ({
            clientId: field.id || `${field.bindKey}-${index + 1}`,
            key: field.bindKey,
            label: field.label || '',
            maxItems: getDraftFieldMaxItems(field),
            type: resolvePreflightFieldType(field),
          })),
    outputType: isBuiltinModule
      ? builtinModuleType
      : module.output.valueType === 'text' ? 'text' : 'image',
    textOutputDefault: typeof textOutputField?.defaultValue === 'string' ? textOutputField.defaultValue : '',
    supportsGeneration: module.output.supportsGeneration !== false,
    allowManualUpload: module.output.allowManualUpload !== false,
    aspectRatio: module.generate?.aspectRatio || '1:1',
    resolution: module.generate?.resolution || '1K',
    count: isBuiltinModule ? 1 : Math.max(1, Number(module.generate?.count) || 1),
    selectableCount: isBuiltinModule
      ? BUILTIN_PREFLIGHT_SELECTABLE_COUNT_DEFAULT
      : resolvePreflightSelectableCountFromModule(module),
  }
}

function createAutomationDialogStateFromModule(module) {
  return {
    title: module.title || '',
    dependencyIds: Array.from(new Set(module.bindings.map(binding => binding.sourceModuleId).filter(Boolean))),
    prompt: module.prompt?.template || '',
    aspectRatio: module.generate?.aspectRatio || '3:4',
    resolution: module.generate?.resolution || '2K',
    count: Math.max(1, Number(module.generate?.count) || 1),
  }
}

function isTextOutputField(field) {
  return field.type === 'textarea' && field.bindKey === 'output_text'
}

function resolvePreflightFieldType(field) {
  if (field.type === 'image_upload' || field.type === 'image_list_upload') return 'image'
  if (field.type === 'number_input') return 'number'
  return 'text'
}

function getDraftFieldMaxItems(field) {
  if (field.type === 'image_list_upload') {
    return Math.max(1, Number(field.maxItems) || 1)
  }

  return field.type === 'image_upload' ? 1 : Math.max(1, Number(field.maxItems) || 1)
}

function normalizePreflightSelectableCount(value) {
  const numeric = Number(value)

  if (!Number.isFinite(numeric) || numeric < 1) {
    return 1
  }

  return Math.max(1, numeric)
}

function resolvePreflightSelectableCountFromModule(module) {
  const configuredCount = Number(module.output?.selectableCount)

  if (Number.isFinite(configuredCount) && configuredCount >= 1) {
    return normalizePreflightSelectableCount(configuredCount)
  }

  if (module.output?.selectionMode === 'single') {
    return 1
  }

  return Math.max(1, Number(module.generate?.count) || 1)
}

function createModuleId() {
  return crypto.randomUUID()
}

function sanitizeIdentifier(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'binding'
}

watch(
  () => preflightForm.outputType,
  (value, previousValue) => {
    if (isBuiltinPreflightModuleType(value)) {
      preflightForm.supportsGeneration = true
      preflightForm.allowManualUpload = true
      preflightForm.dependencyIds = []
      preflightForm.prompt = getBuiltinPreflightPromptTemplate(value)
      preflightForm.fields = createBuiltinPreflightDraftFields(value)
      preflightForm.count = 1
      preflightForm.selectableCount = BUILTIN_PREFLIGHT_SELECTABLE_COUNT_DEFAULT
      return
    }

    if (isBuiltinPreflightModuleType(previousValue)) {
      preflightForm.prompt = ''
      preflightForm.fields = []
      preflightForm.selectableCount = Math.max(1, Number(preflightForm.count) || 1)
    }

    if (value === 'image') {
      preflightForm.supportsGeneration = true
      preflightForm.allowManualUpload = true
      return
    }

    preflightForm.supportsGeneration = false
    preflightForm.allowManualUpload = false
  },
)

watch(
  () => preflightForm.count,
  (value, previousValue) => {
    if (!isPreflightImageMode.value) return

    const nextCount = Math.max(1, Number(value) || 1)
    const currentSelectableCount = Number(preflightForm.selectableCount)
    const previousCount = Math.max(1, Number(previousValue) || 1)

    if (
      !Number.isFinite(currentSelectableCount)
      || currentSelectableCount < 1
      || currentSelectableCount === previousCount
    ) {
      preflightForm.selectableCount = nextCount
    }
  },
)

watch(
  () => [props.modelValue, props.moduleType, props.editingModule],
  ([visible]) => {
    if (!visible) return

    if (isPreflight.value) {
      if (editingPreflightModule.value) {
        applyPreflightDialogState(createPreflightDialogStateFromModule(editingPreflightModule.value))
        return
      }

      applyPreflightDialogState(createEmptyPreflightDialogState())
      return
    }

    if (isAutomation.value) {
      if (editingAutomationModule.value) {
        applyAutomationDialogState(createAutomationDialogStateFromModule(editingAutomationModule.value))
        return
      }

      applyAutomationDialogState(createEmptyAutomationDialogState())
    }
  },
  { immediate: true },
)
</script>

<style scoped>
.workflow-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.workflow-dialog-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  border-radius: 16px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(248, 250, 252, 0.72);
}

.workflow-dialog-section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.workflow-dialog-section-head h3 {
  margin: 0;
  font-size: 15px;
  color: var(--text-primary);
}

.workflow-dialog-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.workflow-dialog-field {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 8px;
}

.workflow-dialog-field label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.workflow-dialog-field-hint {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-muted);
}

.workflow-dialog-field--full {
  grid-column: 1 / -1;
}

.workflow-field-add-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.workflow-field-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.workflow-field-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 14px;
  border-radius: 14px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: #fff;
}

.workflow-field-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.workflow-field-card-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.workflow-field-card-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-primary);
}

.workflow-field-type-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.1);
  color: #0369a1;
  font-size: 12px;
  font-weight: 600;
}

.workflow-field-empty,
.workflow-dialog-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 120px;
  border-radius: 14px;
  border: 1px dashed rgba(148, 163, 184, 0.28);
  color: var(--text-muted);
  font-size: 13px;
  text-align: center;
}

.workflow-dialog-field :deep(.el-input-number),
.workflow-dialog-field :deep(.el-select) {
  width: 100%;
}

@media (max-width: 960px) {
  .workflow-dialog-section-head {
    flex-direction: column;
    align-items: stretch;
  }

  .workflow-dialog-grid {
    grid-template-columns: 1fr;
  }
}
</style>
