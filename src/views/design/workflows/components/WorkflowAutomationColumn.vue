<template>
  <section class="workflow-automation-column">
    <div class="panel-shell">
      <header class="panel-header">
        <div class="header-copy">
          <span class="panel-eyebrow">Automation Modules</span>
          <h2>{{ title }}</h2>
          <p>{{ description }}</p>
        </div>

        <div class="header-actions">
          <div class="header-metrics">
            <div class="metric-block">
              <strong>{{ automationModules.length }}</strong>
              <span>任务总数</span>
            </div>
            <div class="metric-block">
              <strong>{{ confirmationCount }}</strong>
              <span>进入确认列</span>
            </div>
          </div>

          <el-button
            type="primary"
            size="large"
            :icon="Plus"
            :disabled="isAtCapacity"
            @click="openCreateDialog"
          >
            新增自动化模块
          </el-button>
        </div>
      </header>

      <div class="panel-subline">
        <span class="subline-pill">自动化列</span>
        <span class="subline-pill">依赖前置模块</span>
        <span class="subline-pill">结果汇入确认列</span>
        <span class="subline-pill" :class="{ 'is-muted': !preflightModules.length }">
          {{ preflightModules.length ? `可引用 ${preflightModules.length} 个前置模块` : '当前没有可引用的前置模块' }}
        </span>
      </div>

      <div v-if="!automationModules.length" class="empty-state">
        <div class="empty-orb">
          <el-icon><MagicStick /></el-icon>
        </div>
        <div class="empty-copy">
          <h3>让中列开始扇出自动任务</h3>
          <p>从左列选择一个或多个前置模块作为依赖，再补上 prompt 和生成参数，就能形成固定确认列的上游来源。</p>
        </div>
        <el-button type="primary" :icon="Plus" @click="openCreateDialog">
          创建第一个自动化模块
        </el-button>
      </div>

      <transition-group v-else name="automation-card" tag="div" class="module-list">
        <article
          v-for="module in automationModules"
          :key="module.id"
          class="module-card"
          :class="{ 'is-disabled': !module.enabled }"
        >
          <div class="module-top">
            <div class="module-headline">
              <div class="module-title-row">
                <h3>{{ module.title }}</h3>
                <el-tag size="small" effect="plain">automation</el-tag>
                <el-tag size="small" type="warning">
                  {{ module.generate.aspectRatio }}
                </el-tag>
              </div>
              <p>{{ module.ui?.description || module.ui?.summary || '未填写模块说明，建议补充任务目标。' }}</p>
            </div>

            <el-switch
              :model-value="module.enabled"
              inline-prompt
              active-text="开"
              inactive-text="关"
              @change="toggleModule(module.id, $event)"
            />
          </div>

          <div class="binding-row">
            <span class="binding-label">依赖模块</span>
            <div v-if="module.bindings.length" class="binding-tags">
              <el-tag
                v-for="binding in module.bindings"
                :key="`${module.id}-${binding.key}`"
                size="small"
                effect="plain"
              >
                {{ binding.label }}
              </el-tag>
            </div>
            <span v-else class="binding-empty">暂未绑定前置模块</span>
          </div>

          <div class="module-insights">
            <div class="insight-chip">
              <span class="chip-label">生成张数</span>
              <strong>{{ module.generate.count }}</strong>
            </div>
            <div class="insight-chip">
              <span class="chip-label">分辨率</span>
              <strong>{{ module.generate.resolution }}</strong>
            </div>
            <div class="insight-chip">
              <span class="chip-label">继续生成</span>
              <strong>{{ module.generate.continueGenerate ? '开启' : '关闭' }}</strong>
            </div>
            <div class="insight-chip">
              <span class="chip-label">确认列</span>
              <strong>{{ module.result.includeInFinalConfirmation ? '汇入' : '忽略' }}</strong>
            </div>
          </div>

          <div class="module-footer">
            <div class="footer-meta">
              <span>排序 {{ module.order }}</span>
              <span>依赖 {{ module.bindings.length }}</span>
              <span>可选 {{ module.result.selectable ? '是' : '否' }}</span>
            </div>

            <div class="footer-actions">
              <el-button text type="primary" :icon="Edit" @click="openEditDialog(module)">
                编辑
              </el-button>

              <el-popconfirm
                width="220"
                title="删除后不会保留当前自动化模块配置，确定继续吗？"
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
      :title="editingModuleId ? '编辑自动化模块' : '新增自动化模块'"
      width="860px"
      destroy-on-close
      :close-on-click-modal="false"
      @closed="resetDialog"
    >
      <div class="dialog-hero">
        <div class="hero-copy">
          <span>Automation Fan-out</span>
          <h3>配置一个会进入确认列的自动任务</h3>
          <p>自动化模块默认消费左列结果，统一在右侧确认选图列汇总。这里先覆盖依赖选择、prompt 和基础生图参数。</p>
        </div>

        <div class="hero-badges">
          <span>{{ dialogForm.count }} 张</span>
          <span>{{ dialogForm.aspectRatio }}</span>
          <span>{{ dialogForm.includeInFinalConfirmation ? '进入确认列' : '不进确认列' }}</span>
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
              placeholder="例如：盒装场景图"
            />
          </el-form-item>

          <el-form-item label="模块说明">
            <el-input
              v-model="dialogForm.description"
              maxlength="120"
              show-word-limit
              placeholder="简短描述任务目标和生成场景"
            />
          </el-form-item>
        </div>

        <el-form-item label="依赖前置模块">
          <el-select
            v-model="dialogForm.dependencyIds"
            multiple
            collapse-tags
            collapse-tags-tooltip
            placeholder="选择左列模块作为自动化任务输入"
            style="width: 100%"
          >
            <el-option
              v-for="module in preflightModules"
              :key="module.id"
              :label="module.title"
              :value="module.id"
            >
              <div class="dependency-option">
                <span>{{ module.title }}</span>
                <small>{{ getValueTypeLabel(module.output.valueType) }}</small>
              </div>
            </el-option>
          </el-select>
          <div class="form-tip">当前为最小自动化模块编辑器，依赖会自动绑定到所选前置模块的首个可用输出。</div>
        </el-form-item>

        <el-form-item label="Prompt 模板" prop="prompt">
          <el-input
            v-model="dialogForm.prompt"
            type="textarea"
            :rows="6"
            resize="vertical"
            placeholder="描述自动化模块如何使用依赖结果完成场景图生成"
          />
        </el-form-item>

        <div class="form-grid form-grid--triple">
          <el-form-item label="生成张数">
            <el-input-number
              v-model="dialogForm.count"
              :min="1"
              :max="20"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>

          <el-form-item label="宽高比">
            <el-select v-model="dialogForm.aspectRatio" style="width: 100%">
              <el-option
                v-for="ratio in aspectRatioOptions"
                :key="ratio"
                :label="ratio"
                :value="ratio"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="分辨率">
            <el-select v-model="dialogForm.resolution" style="width: 100%">
              <el-option
                v-for="resolution in resolutionOptions"
                :key="resolution"
                :label="resolution"
                :value="resolution"
              />
            </el-select>
          </el-form-item>
        </div>

        <div class="form-grid form-grid--triple">
          <el-form-item label="创建后立即启用">
            <el-switch v-model="dialogForm.enabled" />
          </el-form-item>

          <el-form-item label="支持继续生成">
            <el-switch v-model="dialogForm.continueGenerate" />
          </el-form-item>

          <el-form-item label="重新生成时清空旧结果">
            <el-switch v-model="dialogForm.resetOnRegenerate" />
          </el-form-item>
        </div>

        <div class="form-grid">
          <el-form-item label="结果可勾选">
            <el-switch v-model="dialogForm.selectable" />
          </el-form-item>

          <el-form-item label="进入确认选图列">
            <el-switch v-model="dialogForm.includeInFinalConfirmation" />
          </el-form-item>
        </div>
      </el-form>

      <div class="dialog-preview">
        <div class="preview-head">
          <div>
            <span class="preview-kicker">固定确认列预览</span>
            <h4>{{ dialogForm.title || '未命名自动化模块' }}</h4>
          </div>
          <div class="preview-tags">
            <el-tag effect="plain">automation</el-tag>
            <el-tag type="warning">{{ dialogForm.aspectRatio }}</el-tag>
          </div>
        </div>

        <div class="preview-grid">
          <div class="preview-item">
            <span>引用依赖</span>
            <strong>{{ dialogForm.dependencyIds.length ? dialogForm.dependencyIds.length : 0 }} 个</strong>
          </div>
          <div class="preview-item">
            <span>结果行为</span>
            <strong>{{ dialogForm.selectable ? '可选图' : '只读结果' }}</strong>
          </div>
          <div class="preview-item">
            <span>确认列汇总</span>
            <strong>{{ dialogForm.includeInFinalConfirmation ? '会展示' : '不会展示' }}</strong>
          </div>
          <div class="preview-item">
            <span>继续生成</span>
            <strong>{{ dialogForm.continueGenerate ? '保留入口' : '单次生成' }}</strong>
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
  Delete,
  Edit,
  MagicStick,
  Plus,
} from '@element-plus/icons-vue'

import type {
  AutomationModuleDefinition,
  PreflightModuleDefinition,
  WorkflowModuleDefinition,
  WorkflowValueType,
} from '../types/workflow'
import {
  buildAutomationBinding,
  createUuid,
  isAutomationModule,
} from '../utils/editor'

defineOptions({ name: 'WorkflowAutomationColumn' })

interface DialogFormState {
  title: string
  description: string
  dependencyIds: string[]
  prompt: string
  count: number
  aspectRatio: string
  resolution: string
  enabled: boolean
  continueGenerate: boolean
  resetOnRegenerate: boolean
  selectable: boolean
  includeInFinalConfirmation: boolean
}

const props = withDefaults(defineProps<{
  modelValue?: WorkflowModuleDefinition[]
  preflightModules?: PreflightModuleDefinition[]
  title?: string
  description?: string
  maxModules?: number
}>(), {
  title: '自动化模块列',
  description: '把左列结果扇出成批量生图任务，统一汇入右侧确认选图列。',
  preflightModules: () => [],
  maxModules: 24,
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: WorkflowModuleDefinition[]): void
}>()

const aspectRatioOptions = ['1:1', '3:4', '4:5', '9:16', '16:9']
const resolutionOptions = ['1K', '2K', '4K']

const valueTypeLabelMap: Record<WorkflowValueType, string> = {
  image: '单图输出',
  image_list: '多图输出',
  text: '文本输出',
}

const allModules = computed(() => props.modelValue ?? [])

const automationModules = computed(() =>
  allModules.value
    .filter(isAutomationModule)
    .slice()
    .sort((left, right) => left.order - right.order),
)

const confirmationCount = computed(
  () => automationModules.value.filter((module) => module.result.includeInFinalConfirmation).length,
)

const isAtCapacity = computed(
  () => automationModules.value.length >= props.maxModules,
)

const dialogVisible = ref(false)
const editingModuleId = ref<string | null>(null)
const formRef = ref<FormInstance>()

const createDefaultDialogForm = (): DialogFormState => ({
  title: '',
  description: '',
  dependencyIds: [],
  prompt: '',
  count: 4,
  aspectRatio: '3:4',
  resolution: '2K',
  enabled: true,
  continueGenerate: true,
  resetOnRegenerate: true,
  selectable: true,
  includeInFinalConfirmation: true,
})

const dialogForm = reactive<DialogFormState>(createDefaultDialogForm())

const rules: FormRules = {
  title: [{ required: true, message: '请输入模块名称', trigger: 'blur' }],
  prompt: [{ required: true, message: '请输入 prompt 模板', trigger: 'blur' }],
}

const getValueTypeLabel = (valueType: WorkflowValueType) => valueTypeLabelMap[valueType]

const mergeModules = (nextAutomationModules: AutomationModuleDefinition[]) => {
  const otherModules = allModules.value.filter((module) => !isAutomationModule(module))
  emit('update:modelValue', [...otherModules, ...nextAutomationModules])
}

const getNextOrder = () =>
  automationModules.value.reduce((max, module) => Math.max(max, module.order), 0) + 10

const resetDialog = () => {
  Object.assign(dialogForm, createDefaultDialogForm())
  editingModuleId.value = null
  formRef.value?.clearValidate()
}

const openCreateDialog = () => {
  if (isAtCapacity.value) {
    ElMessage.warning(`自动化模块最多创建 ${props.maxModules} 个`)
    return
  }

  resetDialog()
  dialogVisible.value = true
}

const openEditDialog = (module: AutomationModuleDefinition) => {
  editingModuleId.value = module.id

  Object.assign(dialogForm, {
    title: module.title,
    description: module.ui?.description || module.ui?.summary || '',
    dependencyIds: module.bindings.map((binding) => binding.sourceModuleId),
    prompt: module.prompt.template,
    count: module.generate.count,
    aspectRatio: module.generate.aspectRatio,
    resolution: module.generate.resolution,
    enabled: module.enabled,
    continueGenerate: module.generate.continueGenerate,
    resetOnRegenerate: module.generate.resetOnRegenerate,
    selectable: module.result.selectable,
    includeInFinalConfirmation: module.result.includeInFinalConfirmation,
  })

  dialogVisible.value = true
}

const buildBindings = () =>
  dialogForm.dependencyIds
    .map((moduleId) => props.preflightModules.find((module) => module.id === moduleId))
    .filter((module): module is PreflightModuleDefinition => Boolean(module))
    .map((module, index) => buildAutomationBinding(module, index))

const toggleModule = (moduleId: string, enabled: boolean | string | number) => {
  const nextAutomationModules = automationModules.value.map((module) =>
    module.id === moduleId
      ? {
          ...module,
          enabled: Boolean(enabled),
        }
      : module,
  )

  mergeModules(nextAutomationModules)
}

const removeModule = (moduleId: string) => {
  const nextAutomationModules = automationModules.value.filter((module) => module.id !== moduleId)
  mergeModules(nextAutomationModules)
  ElMessage.success('已删除自动化模块')
}

const handleSubmitModule = async () => {
  await formRef.value?.validate()

  const nextPayload = {
    title: dialogForm.title.trim(),
    enabled: dialogForm.enabled,
    bindings: buildBindings(),
    prompt: {
      template: dialogForm.prompt.trim(),
    },
    generate: {
      count: dialogForm.count,
      aspectRatio: dialogForm.aspectRatio,
      resolution: dialogForm.resolution,
      continueGenerate: dialogForm.continueGenerate,
      resetOnRegenerate: dialogForm.resetOnRegenerate,
    },
    result: {
      selectable: dialogForm.selectable,
      includeInFinalConfirmation: dialogForm.includeInFinalConfirmation,
    },
    ui: {
      description: dialogForm.description.trim() || undefined,
      summary: dialogForm.description.trim() || dialogForm.title.trim(),
      badges: [String(dialogForm.count), dialogForm.aspectRatio, dialogForm.resolution],
    },
  }

  if (editingModuleId.value) {
    const nextAutomationModules = automationModules.value.map((module) =>
      module.id === editingModuleId.value
        ? {
            ...module,
            ...nextPayload,
          }
        : module,
    )

    mergeModules(nextAutomationModules)
    dialogVisible.value = false
    ElMessage.success('自动化模块已更新')
    return
  }

  const nextModule: AutomationModuleDefinition = {
    id: createUuid(),
    type: 'automation',
    order: getNextOrder(),
    ...nextPayload,
  }

  mergeModules([...automationModules.value, nextModule])
  dialogVisible.value = false
  ElMessage.success('自动化模块已创建')
}
</script>

<style scoped>
.workflow-automation-column {
  min-height: 100%;
}

.panel-shell {
  padding: 24px;
  border-radius: 28px;
  border: 1px solid #eadfcc;
  background:
    radial-gradient(circle at top right, rgba(255, 177, 92, 0.18), transparent 30%),
    linear-gradient(180deg, #fffaf3 0%, #fdf6ea 100%);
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
  background: rgba(180, 83, 9, 0.09);
  color: #9a5b16;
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
  max-width: 560px;
  margin: 0;
  color: #6a7686;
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
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(226, 200, 162, 0.6);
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
  border: 1px solid rgba(225, 214, 194, 0.78);
  color: #7c6545;
  font-size: 12px;
}

.subline-pill.is-muted {
  color: #9c8a72;
}

.empty-state {
  margin-top: 18px;
  padding: 38px 24px;
  border-radius: 24px;
  border: 1px dashed #dfcfb2;
  background: rgba(255, 255, 255, 0.8);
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
  color: #b2671b;
  background: linear-gradient(135deg, rgba(255, 198, 120, 0.22), rgba(255, 255, 255, 0.94));
}

.empty-copy h3 {
  margin: 0 0 8px;
  font-size: 20px;
  color: #122033;
}

.empty-copy p {
  max-width: 520px;
  margin: 0;
  color: #6a7686;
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
  border: 1px solid #eadfcd;
  background: rgba(255, 255, 255, 0.84);
  box-shadow: 0 14px 32px rgba(15, 23, 42, 0.06);
  transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
}

.module-card:hover {
  transform: translateY(-2px);
  border-color: #dca966;
  box-shadow: 0 18px 40px rgba(180, 111, 39, 0.08);
}

.module-card.is-disabled {
  opacity: 0.7;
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
  color: #6a7686;
  line-height: 1.65;
}

.binding-row {
  margin-top: 16px;
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.binding-label {
  min-width: 60px;
  padding-top: 4px;
  font-size: 12px;
  color: #88745a;
}

.binding-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.binding-empty {
  font-size: 13px;
  color: #9c8a72;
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
  background: #fff8ef;
  border: 1px solid #f0e3d1;
}

.chip-label {
  font-size: 12px;
  color: #8f775b;
}

.insight-chip strong {
  font-size: 13px;
  color: #2a3c54;
}

.module-footer {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #efe5d6;
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
}

.footer-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  color: #7d6f5d;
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
  background: linear-gradient(135deg, #3f2a16 0%, #7a4615 100%);
  color: #fdf7ef;
}

.hero-copy span {
  display: inline-block;
  margin-bottom: 10px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(254, 240, 214, 0.8);
}

.hero-copy h3 {
  margin: 0 0 8px;
  font-size: 22px;
}

.hero-copy p {
  max-width: 500px;
  margin: 0;
  color: rgba(255, 244, 226, 0.86);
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
  border: 1px solid rgba(255, 255, 255, 0.15);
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

.form-grid--triple {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.form-tip {
  margin-top: 8px;
  font-size: 12px;
  color: #8f775b;
  line-height: 1.6;
}

.dependency-option {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
}

.dependency-option small {
  color: #8f775b;
}

.dialog-preview {
  padding: 16px;
  border-radius: 20px;
  border: 1px solid #efe0ce;
  background: #fffbf5;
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
  color: #8f775b;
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
  border: 1px solid #efe5d7;
}

.preview-item span {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: #8f775b;
}

.preview-item strong {
  color: #24364d;
}

.automation-card-enter-active,
.automation-card-leave-active {
  transition: all 0.22s ease;
}

.automation-card-enter-from,
.automation-card-leave-to {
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
  .form-grid--triple,
  .preview-grid {
    grid-template-columns: 1fr;
  }

  .binding-row,
  .module-footer {
    flex-direction: column;
    align-items: flex-start;
  }

  .footer-actions {
    margin-left: -12px;
  }
}
</style>
