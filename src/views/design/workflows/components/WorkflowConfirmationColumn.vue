<template>
  <section class="workflow-confirmation-column">
    <div class="panel-shell">
      <header class="panel-header">
        <div class="header-copy">
          <span class="panel-eyebrow">Confirmation Column</span>
          <h2>{{ title }}</h2>
          <p>{{ description }}</p>
        </div>

        <div class="fixed-badge">
          <el-icon><CircleCheckFilled /></el-icon>
          <span>固定列</span>
        </div>
      </header>

      <div class="status-grid">
        <div class="status-card">
          <span>前置列</span>
          <strong>{{ preflightModules.length ? '显示' : '隐藏' }}</strong>
          <small>{{ preflightModules.length }} 个模块</small>
        </div>
        <div class="status-card">
          <span>自动化列</span>
          <strong>{{ automationModules.length ? '显示' : '隐藏' }}</strong>
          <small>{{ automationModules.length }} 个模块</small>
        </div>
        <div class="status-card is-primary">
          <span>确认列</span>
          <strong>固定显示</strong>
          <small>不进入 workflow 配置</small>
        </div>
      </div>

      <div class="confirmation-note">
        <div class="note-icon">
          <el-icon><Grid /></el-icon>
        </div>
        <div class="note-copy">
          <h3>右列只负责最终确认，不负责配置</h3>
          <p>这里固定承接所有 `includeInFinalConfirmation = true` 的自动化模块结果。用户能改的是左列和中列，右列始终由页面容器维护。</p>
        </div>
      </div>

      <div class="summary-strip">
        <div class="summary-pill">
          <span>汇入确认列</span>
          <strong>{{ confirmationModules.length }}</strong>
        </div>
        <div class="summary-pill">
          <span>可勾选任务</span>
          <strong>{{ selectableModules.length }}</strong>
        </div>
        <div class="summary-pill">
          <span>固定规则</span>
          <strong>3</strong>
        </div>
      </div>

      <div class="rules-panel">
        <div class="rules-head">
          <span>固定规则</span>
          <h3>确认列会遵循下面这些约束</h3>
        </div>

        <div class="rules-list">
          <div class="rule-item">
            <strong>只展示自动化结果</strong>
            <span>前置模块不会直接进入确认选图区，只有自动化模块的结果会在这里汇总。</span>
          </div>
          <div class="rule-item">
            <strong>按模块保留来源</strong>
            <span>确认列会保留来源模块信息，方便用户判断每张图是由哪个自动化任务产出的。</span>
          </div>
          <div class="rule-item">
            <strong>配置外壳固定</strong>
            <span>右列的布局、分组和确认动作不进入 workflow schema，避免把稳定容器配置成可变结构。</span>
          </div>
        </div>
      </div>

      <div class="source-panel">
        <div class="source-head">
          <span>来源模块</span>
          <h3>当前会进入确认列的自动化模块</h3>
        </div>

        <div v-if="!confirmationModules.length" class="source-empty">
          还没有自动化模块把结果汇入确认列。
        </div>

        <div v-else class="source-list">
          <article
            v-for="module in confirmationModules"
            :key="module.id"
            class="source-card"
          >
            <div class="source-main">
              <div>
                <div class="source-title-row">
                  <h4>{{ module.title }}</h4>
                  <el-tag size="small" effect="plain">{{ module.generate.aspectRatio }}</el-tag>
                </div>
                <p>{{ module.ui?.summary || module.ui?.description || '未填写来源摘要' }}</p>
              </div>

              <div class="source-flags">
                <el-tag
                  size="small"
                  :type="module.result.selectable ? 'success' : 'info'"
                >
                  {{ module.result.selectable ? '可勾选' : '只读' }}
                </el-tag>
                <el-tag size="small" type="warning">
                  {{ module.generate.count }} 张
                </el-tag>
              </div>
            </div>

            <div class="source-meta">
              <span>依赖 {{ module.bindings.length }} 个上游模块</span>
              <span>分辨率 {{ module.generate.resolution }}</span>
              <span>{{ module.enabled ? '已启用' : '已停用' }}</span>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { CircleCheckFilled, Grid } from '@element-plus/icons-vue'

import type { WorkflowModuleDefinition } from '../types/workflow'
import { isAutomationModule, isPreflightModule } from '../utils/editor'

defineOptions({ name: 'WorkflowConfirmationColumn' })

const props = withDefaults(defineProps<{
  modules?: WorkflowModuleDefinition[]
  title?: string
  description?: string
}>(), {
  title: '确认选图列',
  description: '固定展示自动化模块结果，承担最终选图和确认动作。',
  modules: () => [],
})

const preflightModules = computed(() => props.modules.filter(isPreflightModule))
const automationModules = computed(() => props.modules.filter(isAutomationModule))
const confirmationModules = computed(() =>
  automationModules.value.filter((module) => module.result.includeInFinalConfirmation),
)
const selectableModules = computed(() =>
  confirmationModules.value.filter((module) => module.result.selectable),
)
</script>

<style scoped>
.workflow-confirmation-column {
  min-height: 100%;
}

.panel-shell {
  padding: 24px;
  border-radius: 28px;
  border: 1px solid #d8e4dc;
  background:
    radial-gradient(circle at top right, rgba(112, 191, 139, 0.18), transparent 28%),
    linear-gradient(180deg, #f7fbf8 0%, #f0f7f2 100%);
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
  background: rgba(22, 101, 52, 0.08);
  color: #2f6a47;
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
  max-width: 520px;
  margin: 0;
  color: #617383;
  line-height: 1.7;
}

.fixed-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(172, 204, 181, 0.72);
  color: #2f6a47;
  font-weight: 600;
}

.status-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 20px;
}

.status-card {
  padding: 16px;
  border-radius: 18px;
  border: 1px solid #dde9e0;
  background: rgba(255, 255, 255, 0.82);
}

.status-card.is-primary {
  border-color: #8dc4a1;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.92), rgba(225, 245, 231, 0.92));
}

.status-card span,
.summary-pill span,
.rule-item span,
.source-meta span {
  color: #6a7c73;
}

.status-card span,
.summary-pill span {
  display: block;
  font-size: 12px;
}

.status-card strong,
.summary-pill strong {
  display: block;
  margin: 6px 0 4px;
  color: #122033;
  font-size: 20px;
}

.status-card small {
  color: #7f8f86;
}

.confirmation-note {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  margin-top: 18px;
  padding: 18px;
  border-radius: 22px;
  border: 1px solid #dde9e0;
  background: rgba(255, 255, 255, 0.82);
}

.note-icon {
  width: 50px;
  height: 50px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 22px;
  color: #2f6a47;
  background: rgba(96, 165, 120, 0.14);
}

.note-copy h3,
.rules-head h3,
.source-head h3 {
  margin: 0 0 8px;
  color: #122033;
}

.note-copy p {
  margin: 0;
  color: #617383;
  line-height: 1.7;
}

.summary-strip {
  display: flex;
  gap: 12px;
  margin-top: 18px;
}

.summary-pill {
  flex: 1;
  padding: 14px 16px;
  border-radius: 18px;
  border: 1px solid #dde9e0;
  background: rgba(255, 255, 255, 0.78);
}

.rules-panel,
.source-panel {
  margin-top: 18px;
  padding: 18px;
  border-radius: 22px;
  border: 1px solid #dde9e0;
  background: rgba(255, 255, 255, 0.8);
}

.rules-head span,
.source-head span,
.preview-kicker {
  display: inline-block;
  margin-bottom: 8px;
  font-size: 11px;
  color: #6a7c73;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.rules-list {
  display: grid;
  gap: 12px;
}

.rule-item {
  padding: 14px;
  border-radius: 16px;
  background: #f7fbf8;
  border: 1px solid #e4eee7;
}

.rule-item strong {
  display: block;
  margin-bottom: 8px;
  color: #22384d;
}

.rule-item span {
  line-height: 1.7;
}

.source-empty {
  padding: 18px;
  border-radius: 16px;
  background: #f7fbf8;
  border: 1px dashed #d6e4da;
  color: #7b8d83;
}

.source-list {
  display: grid;
  gap: 12px;
}

.source-card {
  padding: 16px;
  border-radius: 18px;
  border: 1px solid #e0ebe3;
  background: #f9fcf9;
}

.source-main {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
}

.source-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.source-title-row h4 {
  margin: 0;
  color: #122033;
}

.source-main p {
  margin: 8px 0 0;
  color: #617383;
  line-height: 1.65;
}

.source-flags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.source-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid #e4eee7;
  font-size: 12px;
}

@media (max-width: 960px) {
  .panel-header,
  .summary-strip,
  .source-main {
    flex-direction: column;
  }
}

@media (max-width: 720px) {
  .panel-shell {
    padding: 18px;
    border-radius: 22px;
  }

  .status-grid {
    grid-template-columns: 1fr;
  }

  .confirmation-note {
    flex-direction: column;
  }
}
</style>
