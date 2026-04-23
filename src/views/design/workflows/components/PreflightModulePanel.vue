<template>
  <section class="preflight-module-panel">
    <div class="panel-shell">
      <header class="panel-header">
        <div class="header-copy">
          <span class="panel-eyebrow">Preflight Modules</span>
          <h2>{{ title }}</h2>
          <p>{{ description }}</p>
        </div>

        <div class="header-actions">
          <div class="header-metrics">
            <div class="metric-block">
              <strong>{{ preflightModules.length }}</strong>
              <span>模块总数</span>
            </div>
            <div class="metric-block">
              <strong>{{ enabledCount }}</strong>
              <span>已启用</span>
            </div>
          </div>

          <el-button
            type="primary"
            size="large"
            :icon="Plus"
            :disabled="isAtCapacity"
            @click="openCreateDialog"
          >
            新增前置模块
          </el-button>
        </div>
      </header>

      <div class="panel-subline">
        <span class="subline-pill">单 workflow</span>
        <span class="subline-pill">左列模块</span>
        <span class="subline-pill">UUID 自动建 id</span>
        <span class="subline-pill" :class="{ 'is-muted': !preflightModules.length }">
          {{ preflightModules.length ? '已进入可编辑状态' : '等待第一块模块' }}
        </span>
      </div>

      <div v-if="!preflightModules.length" class="empty-state">
        <div class="empty-orb">
          <el-icon><Box /></el-icon>
        </div>
        <div class="empty-copy">
          <h3>先放入一个最小前置模块</h3>
          <p>从单图上传、批量上传或文本输入开始，把左列先搭出一个可运行的基础骨架。</p>
        </div>
        <el-button type="primary" :icon="Plus" @click="openCreateDialog">
          创建第一个模块
        </el-button>
      </div>

      <transition-group v-else name="module-card" tag="div" class="module-list">
        <article
          v-for="module in preflightModules"
          :key="module.id"
          class="module-card"
          :class="{ 'is-disabled': !module.enabled }"
        >
          <div class="module-top">
            <div class="module-headline">
              <div class="module-title-row">
                <h3>{{ module.title }}</h3>
                <el-tag size="small" effect="plain">preflight</el-tag>
                <el-tag size="small" :type="valueTypeTagMap[module.output.valueType]">
                  {{ valueTypeLabelMap[module.output.valueType] }}
                </el-tag>
              </div>
              <p>{{ module.ui?.description || '未填写模块说明，建议补充该模块用途。' }}</p>
            </div>

            <el-switch
              :model-value="module.enabled"
              inline-prompt
              active-text="开"
              inactive-text="关"
              @change="toggleModule(module.id, $event)"
            />
          </div>

          <div class="module-insights">
            <div class="insight-chip">
              <span class="chip-label">字段类型</span>
              <strong>{{ getFormTypeLabel(module.forms[0]?.type) }}</strong>
            </div>
            <div class="insight-chip">
              <span class="chip-label">绑定键</span>
              <code>{{ module.forms[0]?.bindKey || '未生成' }}</code>
            </div>
            <div class="insight-chip">
              <span class="chip-label">输出方式</span>
              <strong>{{ selectionModeLabelMap[module.output.selectionMode] }}</strong>
            </div>
          </div>

          <div class="module-footer">
            <div class="footer-meta">
              <span>排序 {{ module.order }}</span>
              <span>字段 {{ module.forms.length }}</span>
              <span>依赖 {{ module.bindings.length }}</span>
            </div>

            <div class="footer-actions">
              <el-button
                text
                type="primary"
                :icon="Edit"
                :disabled="!isEditableMinimalModule(module)"
                @click="openEditDialog(module)"
              >
                编辑
              </el-button>

              <el-popconfirm
                width="220"
                title="删除后不会保留当前模块配置，确定继续吗？"
                @confirm="removeModule(module.id)"
              >
                <template #reference>
                  <el-button text type="danger" :icon="Delete">删除</el-button>
                </template>
              </el-popconfirm>
            </div>
          </div>
        </article>
      </transition-group>
    </div>

    <el-dialog
      v-model="dialogVisible"
      :title="editingModuleId ? '编辑前置模块' : '新增前置模块'"
      width="760px"
      destroy-on-close
      :close-on-click-modal="false"
      @closed="resetDialog"
    >
      <div class="dialog-hero">
        <div class="hero-copy">
          <span>Minimal Preflight</span>
          <h3>先建一块可落地的输入模块</h3>
          <p>本次只创建最小可运行结构：一个 preflight module，内含一个表单字段，自动写好 output，并为 id 字段生成 UUID。</p>
        </div>

        <div class="hero-badges">
          <span>{{ selectedFieldPreset.label }}</span>
          <span>{{ valueTypeLabelMap[selectedFieldPreset.outputValueType] }}</span>
          <span>{{ selectionModeLabelMap[selectedFieldPreset.selectionMode] }}</span>
        </div>
      </div>

      <el-form
        ref="formRef"
        :model="dialogForm"
        :rules="rules"
        label-position="top"
        class="dialog-form"
      >
        <div class="form-grid">
          <el-form-item label="模块名称" prop="title">
            <el-input
              v-model="dialogForm.title"
              maxlength="40"
              show-word-limit
              placeholder="例如：产品主参考图"
            />
          </el-form-item>

          <el-form-item label="字段标题" prop="fieldLabel">
            <el-input
              v-model="dialogForm.fieldLabel"
              maxlength="40"
              show-word-limit
              placeholder="例如：上传主图"
            />
          </el-form-item>
        </div>

        <el-form-item label="模块说明">
          <el-input
            v-model="dialogForm.description"
            maxlength="120"
            show-word-limit
            placeholder="简短描述这个模块负责什么"
          />
        </el-form-item>

        <el-form-item label="字段类型" prop="fieldType">
          <div class="type-grid">
            <button
              v-for="option in fieldTypeOptions"
              :key="option.value"
              type="button"
              class="type-card"
              :class="{ 'is-active': dialogForm.fieldType === option.value }"
              @click="selectFieldType(option.value)"
            >
              <div class="type-icon">
                <el-icon>
                  <component :is="option.icon" />
                </el-icon>
              </div>
              <div class="type-body">
                <strong>{{ option.label }}</strong>
                <span>{{ option.description }}</span>
              </div>
            </button>
          </div>
        </el-form-item>

        <div class="form-grid">
          <el-form-item label="绑定键">
            <el-input
              v-model="dialogForm.bindKey"
              placeholder="不填则自动生成，例如 field_3a92b7c1"
            />
            <div class="form-tip">module id 和 field id 会在创建时使用 UUID 自动生成。</div>
          </el-form-item>

          <el-form-item label="占位文案">
            <el-input
              v-model="dialogForm.placeholder"
              :disabled="!selectedFieldPreset.supportsPlaceholder"
              placeholder="适用于文本类字段"
            />
          </el-form-item>
        </div>

        <div class="form-grid">
          <el-form-item label="是否必填">
            <el-switch v-model="dialogForm.required" />
          </el-form-item>

          <el-form-item label="创建后立即启用">
            <el-switch v-model="dialogForm.enabled" />
          </el-form-item>
        </div>
      </el-form>

      <div class="dialog-preview">
        <div class="preview-head">
          <div>
            <span class="preview-kicker">结构预览</span>
            <h4>{{ dialogForm.title || selectedFieldPreset.defaultModuleTitle }}</h4>
          </div>
          <div class="preview-tags">
            <el-tag effect="plain">preflight</el-tag>
            <el-tag :type="valueTypeTagMap[selectedFieldPreset.outputValueType]">
              {{ valueTypeLabelMap[selectedFieldPreset.outputValueType] }}
            </el-tag>
          </div>
        </div>

        <div class="preview-grid">
          <div class="preview-item">
            <span>表单字段</span>
            <strong>{{ dialogForm.fieldLabel || selectedFieldPreset.defaultFieldLabel }}</strong>
          </div>
          <div class="preview-item">
            <span>字段类型</span>
            <strong>{{ selectedFieldPreset.label }}</strong>
          </div>
          <div class="preview-item">
            <span>输出通道</span>
            <strong>{{ selectedFieldPreset.exposeOutputs.join(' / ') }}</strong>
          </div>
          <div class="preview-item">
            <span>结果选择</span>
            <strong>{{ selectionModeLabelMap[selectedFieldPreset.selectionMode] }}</strong>
          </div>
        </div>
      </div>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmitModule">
          {{ editingModuleId ? '保存模块' : '创建模块' }}
        </el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage } from 'element-plus'
import {
  Box,
  Delete,
  Document,
  Edit,
  EditPen,
  Plus,
  UploadFilled,
} from '@element-plus/icons-vue'

import type {
  BindingOutputKey,
  ModuleFormDefinition,
  ModuleFormType,
  PreflightModuleDefinition,
  ResultSelectionMode,
  WorkflowModuleDefinition,
  WorkflowValueType,
} from '../types/workflow'
import { createUuid } from '../utils/editor'

defineOptions({ name: 'PreflightModulePanel' })

type MinimalFieldType = Extract<
  ModuleFormType,
  'image_upload' | 'image_list_upload' | 'text_input' | 'textarea'
>

interface FieldTypePreset {
  value: MinimalFieldType
  label: string
  description: string
  icon: typeof UploadFilled
  outputValueType: WorkflowValueType
  selectionMode: ResultSelectionMode
  exposeOutputs: BindingOutputKey[]
  allowManualUpload: boolean
  formValueType: WorkflowValueType
  supportsPlaceholder: boolean
  defaultModuleTitle: string
  defaultFieldLabel: string
}

interface DialogFormState {
  title: string
  description: string
  fieldType: MinimalFieldType
  fieldLabel: string
  bindKey: string
  placeholder: string
  required: boolean
  enabled: boolean
}

const props = withDefaults(defineProps<{
  modelValue?: WorkflowModuleDefinition[]
  title?: string
  description?: string
  maxModules?: number
}>(), {
  title: '前置模块列',
  description: '用最小模块把输入、文本提取和中间结果生成先搭起来。',
  maxModules: 24,
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: WorkflowModuleDefinition[]): void
}>()

const fieldTypeOptions: FieldTypePreset[] = [
  {
    value: 'image_upload',
    label: '单图上传',
    description: '适合作为产品主图、包装样图等单图入口。',
    icon: UploadFilled,
    outputValueType: 'image',
    selectionMode: 'single',
    exposeOutputs: ['selected'],
    allowManualUpload: true,
    formValueType: 'image',
    supportsPlaceholder: false,
    defaultModuleTitle: '单图输入模块',
    defaultFieldLabel: '上传图片',
  },
  {
    value: 'image_list_upload',
    label: '多图上传',
    description: '适合一次采集多张参考图或批量色卡。',
    icon: UploadFilled,
    outputValueType: 'image_list',
    selectionMode: 'multi',
    exposeOutputs: ['selected_list'],
    allowManualUpload: true,
    formValueType: 'image_list',
    supportsPlaceholder: false,
    defaultModuleTitle: '多图输入模块',
    defaultFieldLabel: '上传多张图片',
  },
  {
    value: 'text_input',
    label: '单行文本',
    description: '适合简短补充说明、口令或命名输入。',
    icon: EditPen,
    outputValueType: 'text',
    selectionMode: 'none',
    exposeOutputs: ['text'],
    allowManualUpload: false,
    formValueType: 'text',
    supportsPlaceholder: true,
    defaultModuleTitle: '文本输入模块',
    defaultFieldLabel: '补充说明',
  },
  {
    value: 'textarea',
    label: '多行文本',
    description: '适合较长的背景词、补充要求或描述采集。',
    icon: Document,
    outputValueType: 'text',
    selectionMode: 'none',
    exposeOutputs: ['text'],
    allowManualUpload: false,
    formValueType: 'text',
    supportsPlaceholder: true,
    defaultModuleTitle: '长文本输入模块',
    defaultFieldLabel: '详细描述',
  },
]

const valueTypeLabelMap: Record<WorkflowValueType, string> = {
  image: '单图输出',
  image_list: '多图输出',
  text: '文本输出',
}

const valueTypeTagMap: Record<WorkflowValueType, 'primary' | 'success' | 'warning'> = {
  image: 'primary',
  image_list: 'warning',
  text: 'success',
}

const selectionModeLabelMap: Record<ResultSelectionMode, string> = {
  single: '单选结果',
  multi: '多选结果',
  none: '无需选择',
}

const formTypeLabelMap: Record<MinimalFieldType, string> = {
  image_upload: '单图上传',
  image_list_upload: '多图上传',
  text_input: '单行文本',
  textarea: '多行文本',
}

const allModules = computed(() => props.modelValue ?? [])

const isPreflightModule = (
  module: WorkflowModuleDefinition,
): module is PreflightModuleDefinition => module.type === 'preflight'

const preflightModules = computed(() =>
  allModules.value
    .filter(isPreflightModule)
    .slice()
    .sort((left, right) => left.order - right.order),
)

const enabledCount = computed(
  () => preflightModules.value.filter((module) => module.enabled).length,
)

const isAtCapacity = computed(
  () => preflightModules.value.length >= props.maxModules,
)

const dialogVisible = ref(false)
const formRef = ref<FormInstance>()
const editingModuleId = ref<string | null>(null)
const editingFieldId = ref<string | null>(null)

const createDefaultDialogForm = (): DialogFormState => ({
  title: '',
  description: '',
  fieldType: 'image_upload',
  fieldLabel: '',
  bindKey: '',
  placeholder: '',
  required: true,
  enabled: true,
})

const dialogForm = reactive<DialogFormState>(createDefaultDialogForm())

const rules: FormRules = {
  title: [{ required: true, message: '请输入模块名称', trigger: 'blur' }],
  fieldType: [{ required: true, message: '请选择字段类型', trigger: 'change' }],
  fieldLabel: [{ required: true, message: '请输入字段标题', trigger: 'blur' }],
}

const selectedFieldPreset = computed(
  () => fieldTypeOptions.find((option) => option.value === dialogForm.fieldType) ?? fieldTypeOptions[0],
)

const getFormTypeLabel = (type?: ModuleFormType) => {
  if (!type || !(type in formTypeLabelMap)) return '待补充'
  return formTypeLabelMap[type as MinimalFieldType]
}

const isEditableMinimalModule = (module: PreflightModuleDefinition) =>
  module.bindings.length === 0 &&
  !module.prompt &&
  !module.generate &&
  module.forms.length === 1 &&
  fieldTypeOptions.some((option) => option.value === module.forms[0]?.type)

const mergeModules = (nextPreflightModules: PreflightModuleDefinition[]) => {
  const otherModules = allModules.value.filter((module) => !isPreflightModule(module))
  emit('update:modelValue', [...nextPreflightModules, ...otherModules])
}

const getNextOrder = () =>
  preflightModules.value.reduce((max, module) => Math.max(max, module.order), 0) + 10

const resetDialog = () => {
  Object.assign(dialogForm, createDefaultDialogForm())
  editingModuleId.value = null
  editingFieldId.value = null
  formRef.value?.clearValidate()
}

const openCreateDialog = () => {
  if (isAtCapacity.value) {
    ElMessage.warning(`前置模块最多创建 ${props.maxModules} 个`)
    return
  }

  resetDialog()
  dialogVisible.value = true
}

const openEditDialog = (module: PreflightModuleDefinition) => {
  if (!isEditableMinimalModule(module)) {
    ElMessage.warning('当前仅支持编辑最小输入模块')
    return
  }

  const field = module.forms[0]

  editingModuleId.value = module.id
  editingFieldId.value = field.id

  Object.assign(dialogForm, {
    title: module.title,
    description: module.ui?.description || '',
    fieldType: field.type,
    fieldLabel: field.label,
    bindKey: field.bindKey,
    placeholder: field.placeholder || '',
    required: field.required,
    enabled: module.enabled,
  })

  dialogVisible.value = true
}

const selectFieldType = (type: MinimalFieldType) => {
  dialogForm.fieldType = type

  if (!dialogForm.fieldLabel.trim()) {
    dialogForm.fieldLabel = fieldTypeOptions.find((option) => option.value === type)?.defaultFieldLabel ?? ''
  }

  if (!dialogForm.title.trim()) {
    dialogForm.title = fieldTypeOptions.find((option) => option.value === type)?.defaultModuleTitle ?? ''
  }

  if (!selectedFieldPreset.value.supportsPlaceholder) {
    dialogForm.placeholder = ''
  }
}

const toggleModule = (moduleId: string, enabled: boolean | string | number) => {
  const nextPreflightModules = preflightModules.value.map((module) =>
    module.id === moduleId
      ? {
          ...module,
          enabled: Boolean(enabled),
        }
      : module,
  )

  mergeModules(nextPreflightModules)
}

const removeModule = (moduleId: string) => {
  const nextPreflightModules = preflightModules.value.filter((module) => module.id !== moduleId)
  mergeModules(nextPreflightModules)
  ElMessage.success('已删除前置模块')
}

const buildFieldDefinition = (): ModuleFormDefinition => {
  const fieldId = createUuid()
  const bindKey = dialogForm.bindKey.trim() || `field_${fieldId.slice(0, 8)}`

  return {
    id: fieldId,
    type: dialogForm.fieldType,
    label: dialogForm.fieldLabel.trim() || selectedFieldPreset.value.defaultFieldLabel,
    bindKey,
    valueType: selectedFieldPreset.value.formValueType,
    required: dialogForm.required,
    placeholder:
      selectedFieldPreset.value.supportsPlaceholder && dialogForm.placeholder.trim()
        ? dialogForm.placeholder.trim()
        : undefined,
  }
}

const handleSubmitModule = async () => {
  await formRef.value?.validate()

  if (editingModuleId.value) {
    const nextPreflightModules = preflightModules.value.map((module) => {
      if (module.id !== editingModuleId.value) return module

      return {
        ...module,
        title: dialogForm.title.trim() || selectedFieldPreset.value.defaultModuleTitle,
        enabled: dialogForm.enabled,
        forms: [
          {
            ...buildFieldDefinition(),
            id: editingFieldId.value || module.forms[0]?.id || createUuid(),
          },
        ],
        output: {
          valueType: selectedFieldPreset.value.outputValueType,
          selectionMode: selectedFieldPreset.value.selectionMode,
          allowManualUpload: selectedFieldPreset.value.allowManualUpload,
          exposeOutputs: selectedFieldPreset.value.exposeOutputs,
        },
        ui: {
          ...module.ui,
          group: module.ui?.group || '最小模块',
          description: dialogForm.description.trim() || selectedFieldPreset.value.description,
        },
      }
    })

    mergeModules(nextPreflightModules)
    dialogVisible.value = false
    ElMessage.success('前置模块已更新')
    return
  }

  const nextModule: PreflightModuleDefinition = {
    id: createUuid(),
    type: 'preflight',
    title: dialogForm.title.trim() || selectedFieldPreset.value.defaultModuleTitle,
    enabled: dialogForm.enabled,
    order: getNextOrder(),
    bindings: [],
    forms: [buildFieldDefinition()],
    output: {
      valueType: selectedFieldPreset.value.outputValueType,
      selectionMode: selectedFieldPreset.value.selectionMode,
      allowManualUpload: selectedFieldPreset.value.allowManualUpload,
      exposeOutputs: selectedFieldPreset.value.exposeOutputs,
    },
    ui: {
      group: '最小模块',
      description: dialogForm.description.trim() || selectedFieldPreset.value.description,
    },
  }

  mergeModules([...preflightModules.value, nextModule])
  dialogVisible.value = false
  ElMessage.success('前置模块已创建')
}
</script>

<style scoped>
.preflight-module-panel {
  min-height: 100%;
}

.panel-shell {
  padding: 24px;
  border-radius: 28px;
  border: 1px solid #dce5f0;
  background:
    radial-gradient(circle at top right, rgba(80, 146, 255, 0.18), transparent 28%),
    linear-gradient(180deg, #f9fbff 0%, #f4f7fb 100%);
  box-shadow: 0 22px 60px rgba(15, 23, 42, 0.08);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  align-items: flex-start;
}

.panel-eyebrow {
  display: inline-flex;
  align-items: center;
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(30, 64, 175, 0.08);
  color: #31558d;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.header-copy h2 {
  margin: 12px 0 8px;
  font-size: 28px;
  line-height: 1.12;
  color: #122033;
}

.header-copy p {
  max-width: 580px;
  margin: 0;
  color: #54657d;
  line-height: 1.7;
}

.header-actions {
  display: flex;
  gap: 16px;
  align-items: center;
}

.header-metrics {
  display: flex;
  gap: 10px;
}

.metric-block {
  min-width: 92px;
  padding: 12px 14px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.75);
  border: 1px solid rgba(148, 163, 184, 0.22);
  text-align: center;
}

.metric-block strong {
  display: block;
  font-size: 20px;
  color: #122033;
}

.metric-block span {
  font-size: 12px;
  color: #6b7c93;
}

.panel-subline {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}

.subline-pill {
  padding: 8px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(191, 201, 215, 0.42);
  color: #4b617d;
  font-size: 12px;
}

.subline-pill.is-muted {
  color: #8392a6;
}

.empty-state {
  margin-top: 18px;
  padding: 38px 24px;
  border-radius: 24px;
  border: 1px dashed #c7d5e5;
  background: rgba(255, 255, 255, 0.78);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  text-align: center;
}

.empty-orb {
  width: 72px;
  height: 72px;
  border-radius: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30px;
  color: #2b5daa;
  background: linear-gradient(135deg, rgba(129, 171, 255, 0.22), rgba(255, 255, 255, 0.94));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72);
}

.empty-copy h3 {
  margin: 0 0 8px;
  font-size: 20px;
  color: #122033;
}

.empty-copy p {
  max-width: 500px;
  margin: 0;
  color: #5f7087;
  line-height: 1.7;
}

.module-list {
  display: grid;
  gap: 14px;
  margin-top: 18px;
}

.module-card {
  padding: 18px;
  border-radius: 22px;
  border: 1px solid #dbe5f0;
  background: rgba(255, 255, 255, 0.82);
  box-shadow: 0 14px 32px rgba(15, 23, 42, 0.06);
  transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
}

.module-card:hover {
  transform: translateY(-2px);
  border-color: #9bb8ea;
  box-shadow: 0 18px 40px rgba(37, 99, 235, 0.08);
}

.module-card.is-disabled {
  opacity: 0.68;
}

.module-top {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
}

.module-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.module-title-row h3 {
  margin: 0;
  font-size: 18px;
  color: #122033;
}

.module-headline p {
  margin: 8px 0 0;
  color: #5f7087;
  line-height: 1.65;
}

.module-insights {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

.insight-chip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 16px;
  background: #f5f8fc;
  border: 1px solid #e5ecf5;
}

.chip-label {
  font-size: 12px;
  color: #7b8ca2;
}

.insight-chip strong,
.insight-chip code {
  font-size: 13px;
  color: #2a3c54;
}

.insight-chip code {
  padding: 3px 8px;
  border-radius: 999px;
  background: #edf3fb;
}

.module-footer {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #e7edf4;
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
}

.footer-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  color: #6d7d92;
  font-size: 12px;
}

.footer-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.dialog-hero {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 18px 20px;
  margin-bottom: 18px;
  border-radius: 22px;
  background: linear-gradient(135deg, #0f1d33 0%, #17375f 100%);
  color: #f8fbff;
}

.hero-copy span {
  display: inline-block;
  margin-bottom: 10px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(226, 232, 240, 0.76);
}

.hero-copy h3 {
  margin: 0 0 8px;
  font-size: 22px;
}

.hero-copy p {
  max-width: 480px;
  margin: 0;
  color: rgba(226, 232, 240, 0.82);
  line-height: 1.7;
}

.hero-badges {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.hero-badges span {
  padding: 8px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.14);
  font-size: 12px;
  white-space: nowrap;
}

.dialog-form {
  margin-bottom: 18px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.form-tip {
  margin-top: 8px;
  font-size: 12px;
  color: #7b8ca2;
  line-height: 1.6;
}

.type-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.type-card {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px;
  border: 1px solid #dbe4ef;
  border-radius: 18px;
  background: #f8fbff;
  cursor: pointer;
  text-align: left;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.type-card:hover {
  transform: translateY(-1px);
  border-color: #93b1e6;
  box-shadow: 0 12px 26px rgba(59, 130, 246, 0.08);
}

.type-card.is-active {
  border-color: #4c88dc;
  background: #eef5ff;
  box-shadow: inset 0 0 0 1px rgba(76, 136, 220, 0.16);
}

.type-icon {
  width: 40px;
  height: 40px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 18px;
  color: #3463ad;
  background: rgba(117, 164, 246, 0.14);
}

.type-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.type-body strong {
  color: #122033;
}

.type-body span {
  color: #65768b;
  font-size: 12px;
  line-height: 1.6;
}

.dialog-preview {
  padding: 16px;
  border-radius: 20px;
  border: 1px solid #e2e9f3;
  background: #f8fafc;
}

.preview-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.preview-kicker {
  display: inline-block;
  margin-bottom: 8px;
  font-size: 11px;
  color: #70829a;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.preview-head h4 {
  margin: 0;
  font-size: 18px;
  color: #122033;
}

.preview-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 16px;
}

.preview-item {
  padding: 14px;
  border-radius: 16px;
  background: #fff;
  border: 1px solid #e7edf4;
}

.preview-item span {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: #7b8ca2;
}

.preview-item strong {
  color: #24364d;
  word-break: break-word;
}

.module-card-enter-active,
.module-card-leave-active {
  transition: all 0.22s ease;
}

.module-card-enter-from,
.module-card-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 960px) {
  .panel-header,
  .header-actions,
  .dialog-hero,
  .preview-head {
    flex-direction: column;
  }

  .header-actions {
    align-items: stretch;
  }

  .header-metrics {
    width: 100%;
  }

  .metric-block {
    flex: 1;
  }
}

@media (max-width: 720px) {
  .panel-shell {
    padding: 18px;
    border-radius: 22px;
  }

  .form-grid,
  .type-grid,
  .preview-grid {
    grid-template-columns: 1fr;
  }

  .module-footer {
    flex-direction: column;
    align-items: flex-start;
  }

  .footer-actions {
    margin-left: -12px;
  }
}
</style>
