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

        <section class="workflow-dialog-section">
          <div class="workflow-dialog-section-head">
            <div>
              <h3>输入信息</h3>
            </div>

            <div class="workflow-field-add-actions">
              <el-button plain :icon="CirclePlus" @click="addPreflightField('image')">
                图片字段
              </el-button>
              <el-button plain :icon="CirclePlus" @click="addPreflightField('number')">
                数字字段
              </el-button>
              <el-button plain :icon="CirclePlus" @click="addPreflightField('text')">
                文本字段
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
                  <span>字段 {{ index + 1 }}</span>
                </div>

                <div class="workflow-field-card-actions">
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
            当前可以不添加输入项，直接配置输出信息。
          </div>

          <div class="workflow-dialog-field workflow-dialog-field--full">
            <label>内置 Prompt</label>
            <el-input
              v-model="preflightForm.prompt"
              type="textarea"
              :rows="5"
              resize="none"
              maxlength="4000"
              show-word-limit
              placeholder="填写内置 prompt，用于提取文字或生成图片。"
            />
          </div>
        </section>

        <section class="workflow-dialog-section">
          <div class="workflow-dialog-section-head">
            <h3>输出信息</h3>
          </div>

          <div class="workflow-dialog-grid">
            <div class="workflow-dialog-field workflow-dialog-field--full">
              <label>输出类型</label>
              <el-radio-group v-model="preflightForm.outputType" class="workflow-output-type-group">
                <el-radio-button label="image">图片</el-radio-button>
                <el-radio-button label="text">文字</el-radio-button>
              </el-radio-group>
            </div>

            <template v-if="preflightForm.outputType === 'image'">
              <div class="workflow-dialog-field workflow-dialog-field--full">
                <label>是否支持直接上传输出图</label>
                <el-switch
                  v-model="preflightForm.allowManualUpload"
                  inline-prompt
                  active-text="支持"
                  inactive-text="关闭"
                />
              </div>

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

              <div class="workflow-dialog-field">
                <label>图片数量</label>
                <el-input-number
                  v-model="preflightForm.count"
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
              <el-input
                type="textarea"
                :rows="4"
                resize="none"
                placeholder="运行时用户在这里输入的内容，会直接作为当前模块的文字输出值"
              />
            </div>
          </div>
        </section>
      </div>
    </template>

    <div v-else class="workflow-dialog-empty">
      自动化模块弹窗待接入。
    </div>

    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button
        v-if="isPreflight"
        type="primary"
        @click="handleConfirm"
      >
        {{ confirmButtonText }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  CirclePlus,
  Delete,
} from '@element-plus/icons-vue'
import type {
  BindingDefinition,
  ModuleFormDefinition,
  ModuleOutputDefinition,
  PreflightModuleDefinition,
  PromptDefinition,
  WorkflowModuleDefinition,
  WorkflowModuleType,
} from '../types/workflow'

defineOptions({ name: 'WorkflowAddModuleDialog' })

type PreflightFieldType = 'image' | 'number' | 'text'
type PreflightOutputType = 'image' | 'text'

interface PreflightFieldDraft {
  clientId: string
  type: PreflightFieldType
  key: string
  label: string
  maxItems: number
}

interface PreflightDialogState {
  title: string
  dependencyIds: string[]
  prompt: string
  fields: PreflightFieldDraft[]
  outputType: PreflightOutputType
  allowManualUpload: boolean
  aspectRatio: string
  resolution: string
  count: number
}

interface PreflightDependencyOption {
  id: string
  label: string
}

const props = withDefaults(defineProps<{
  modelValue: boolean
  moduleType: WorkflowModuleType
  modules: WorkflowModuleDefinition[]
  editingModule?: WorkflowModuleDefinition | null
}>(), {
  moduleType: 'preflight',
  editingModule: null,
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: boolean): void
  (event: 'submit', module: WorkflowModuleDefinition): void
}>()

const aspectRatioOptions = ['1:1', '3:4', '4:3', '9:16', '16:9']
const resolutionOptions = ['1K', '2K', '4K']

const preflightFieldTypeLabelMap: Record<PreflightFieldType, string> = {
  image: '图片',
  number: '数字',
  text: '文本',
}

const preflightForm = reactive<PreflightDialogState>(createEmptyPreflightDialogState())

const dialogVisible = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value),
})

const isPreflight = computed(() => props.moduleType === 'preflight')
const editingPreflightModule = computed(() =>
  props.editingModule && isPreflightModule(props.editingModule) ? props.editingModule : null,
)
const isEditing = computed(() => Boolean(editingPreflightModule.value))
const dialogTitle = computed(() =>
  props.moduleType === 'preflight'
    ? (isEditing.value ? '编辑前置模块' : '添加前置模块')
    : '添加自动化模块',
)
const confirmButtonText = computed(() => (isEditing.value ? '保存修改' : '确认添加'))

const preflightModules = computed(() =>
  props.modules
    .filter(isPreflightModule)
    .slice()
    .sort((left, right) => left.order - right.order),
)

const preflightDependencyOptions = computed<PreflightDependencyOption[]>(() => {
  const currentEditingModuleId = editingPreflightModule.value?.id || ''
  const optionMap = new Map<string, PreflightDependencyOption>()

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

function isPreflightModule(module: WorkflowModuleDefinition): module is PreflightModuleDefinition {
  return module.type === 'preflight'
}

function handleConfirm() {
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

function addPreflightField(type: PreflightFieldType) {
  const generatedKey = createModuleId()
  preflightForm.fields.push({
    clientId: generatedKey,
    type,
    key: generatedKey,
    label: '',
    maxItems: 1,
  })
}

function movePreflightField(index: number, step: -1 | 1) {
  const targetIndex = index + step
  if (targetIndex < 0 || targetIndex >= preflightForm.fields.length) return

  const [targetField] = preflightForm.fields.splice(index, 1)
  preflightForm.fields.splice(targetIndex, 0, targetField)
}

function removePreflightField(clientId: string) {
  const index = preflightForm.fields.findIndex(field => field.clientId === clientId)
  if (index < 0) return

  preflightForm.fields.splice(index, 1)
}

function buildPreflightModuleDefinition(): PreflightModuleDefinition {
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
    generate: preflightForm.outputType === 'image'
      ? {
          count: preflightForm.count,
          aspectRatio: preflightForm.aspectRatio,
          resolution: preflightForm.resolution,
          modelSelectable: baseModule?.generate?.modelSelectable ?? true,
        }
      : undefined,
    output,
    ui: baseModule?.ui,
  }
}

function buildPreflightPromptDefinition(): PromptDefinition | undefined {
  const template = preflightForm.prompt.trim()
  if (!template) return undefined

  return {
    template,
    appendPrompt: false,
  }
}

function buildPreflightBindings(): BindingDefinition[] {
  const moduleMap = new Map(preflightModules.value.map(module => [module.id, module]))
  const preservedBindingMap = new Map(
    (editingPreflightModule.value?.bindings || []).map(binding => [binding.sourceModuleId, binding]),
  )

  return preflightForm.dependencyIds.flatMap((moduleId, index) => {
    const module = moduleMap.get(moduleId)
    if (!module) {
      const preservedBinding = preservedBindingMap.get(moduleId)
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
      key: buildBindingKey(module, index),
      label: module.title,
      sourceModuleId: module.id,
      sourceOutputKey: preferredOutputKey,
      valueType: module.output.valueType,
      required: true,
      description: `依赖前置模块「${module.title}」的输出`,
    }]
  })
}

function buildBindingKey(module: PreflightModuleDefinition, index: number) {
  return `${sanitizeIdentifier(module.title || module.id)}_${index + 1}`
}

function buildPreflightFormDefinitions() {
  const forms = preflightForm.fields.map(buildPreflightFieldDefinition)

  if (preflightForm.outputType === 'text') {
    forms.push(buildTextOutputFieldDefinition())
  }

  return forms
}

function buildPreflightFieldDefinition(field: PreflightFieldDraft): ModuleFormDefinition {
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

function buildTextOutputFieldDefinition(): ModuleFormDefinition {
  return {
    id: createModuleId(),
    type: 'textarea',
    label: '输出文本',
    bindKey: 'output_text',
    valueType: 'string',
    required: true,
    placeholder: '请输入输出文本',
    description: '该输入框的值会直接作为当前模块的文字输出',
  }
}

function buildPreflightOutputDefinition(): ModuleOutputDefinition {
  if (preflightForm.outputType === 'text') {
    return {
      valueType: 'text',
      selectionMode: 'none',
      allowManualUpload: false,
      exposeOutputs: ['text'],
    }
  }

  const isSingle = preflightForm.count === 1
  return {
    valueType: 'image_list',
    selectionMode: isSingle ? 'single' : 'multi',
    allowManualUpload: preflightForm.allowManualUpload,
    exposeOutputs: isSingle
      ? ['selected', 'selected_list', 'all_results']
      : ['selected_list', 'all_results'],
  }
}

function validatePreflightForm() {
  if (!preflightForm.title.trim()) {
    return '请输入模块名称'
  }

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

  if (preflightForm.outputType === 'image') {
    if (!preflightForm.aspectRatio) {
      return '请选择图片比例'
    }

    if (!preflightForm.resolution) {
      return '请选择图片分辨率'
    }

    if (!Number.isFinite(Number(preflightForm.count)) || Number(preflightForm.count) < 1) {
      return '图片数量至少为 1'
    }
  }

  return ''
}

function getNextModuleOrder(type: WorkflowModuleType) {
  const orders = props.modules
    .filter(module => module.type === type)
    .map(module => Number(module.order) || 0)

  return (orders.length ? Math.max(...orders) : 0) + 1
}

function createEmptyPreflightDialogState(): PreflightDialogState {
  return {
    title: '',
    dependencyIds: [],
    prompt: '',
    fields: [],
    outputType: 'image',
    allowManualUpload: true,
    aspectRatio: '1:1',
    resolution: '1K',
    count: 1,
  }
}

function resetForm() {
  applyPreflightDialogState(createEmptyPreflightDialogState())
}

function applyPreflightDialogState(nextState: PreflightDialogState) {
  preflightForm.title = nextState.title
  preflightForm.dependencyIds = [...nextState.dependencyIds]
  preflightForm.prompt = nextState.prompt
  preflightForm.fields = nextState.fields.map(field => ({ ...field }))
  preflightForm.outputType = nextState.outputType
  preflightForm.allowManualUpload = nextState.allowManualUpload
  preflightForm.aspectRatio = nextState.aspectRatio
  preflightForm.resolution = nextState.resolution
  preflightForm.count = nextState.count
}

function createPreflightDialogStateFromModule(module: PreflightModuleDefinition): PreflightDialogState {
  return {
    title: module.title || '',
    dependencyIds: Array.from(new Set(module.bindings.map(binding => binding.sourceModuleId).filter(Boolean))),
    prompt: module.prompt?.template || '',
    fields: module.forms
      .filter(field => !isTextOutputField(field))
      .map((field, index) => ({
        clientId: field.id || `${field.bindKey}-${index + 1}`,
        key: field.bindKey,
        label: field.label || '',
        maxItems: getDraftFieldMaxItems(field),
        type: resolvePreflightFieldType(field),
      })),
    outputType: module.output.valueType === 'text' ? 'text' : 'image',
    allowManualUpload: Boolean(module.output.allowManualUpload),
    aspectRatio: module.generate?.aspectRatio || '1:1',
    resolution: module.generate?.resolution || '1K',
    count: Math.max(1, Number(module.generate?.count) || 1),
  }
}

function isTextOutputField(field: ModuleFormDefinition) {
  return field.type === 'textarea' && field.bindKey === 'output_text'
}

function resolvePreflightFieldType(field: ModuleFormDefinition): PreflightFieldType {
  if (field.type === 'image_upload' || field.type === 'image_list_upload') return 'image'
  if (field.type === 'number_input') return 'number'
  return 'text'
}

function getDraftFieldMaxItems(field: ModuleFormDefinition) {
  if (field.type === 'image_list_upload') {
    return Math.max(1, Number(field.maxItems) || 1)
  }

  return field.type === 'image_upload' ? 1 : Math.max(1, Number(field.maxItems) || 1)
}

function createModuleId() {
  return crypto.randomUUID()
}

function sanitizeIdentifier(value: string) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'binding'
}

watch(
  () => preflightForm.outputType,
  value => {
    if (value !== 'image') {
      preflightForm.allowManualUpload = false
    }
  },
)

watch(
  () => [props.modelValue, props.moduleType, props.editingModule] as const,
  ([visible]) => {
    if (!visible || !isPreflight.value) return

    if (editingPreflightModule.value) {
      applyPreflightDialogState(createPreflightDialogStateFromModule(editingPreflightModule.value))
      return
    }

    resetForm()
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

.workflow-output-type-group {
  display: inline-flex;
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
