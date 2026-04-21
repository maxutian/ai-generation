<template>
  <div class="page-container detail-assistant-page">
    <div class="top-bar">
      <div class="top-bar-left">
        <h2 class="page-title">详情图助手</h2>
        <span class="page-sub">用于详情页长图与卖点表达辅助的工作区</span>
      </div>
    </div>

    <div class="assistant-grid">
      <el-card
        v-for="stage in stageList"
        :key="stage.key"
        shadow="never"
        class="stage-card"
      >
        <div class="stage-card-head">
          <div class="stage-card-head-main">
            <span class="stage-order">{{ stage.order }}</span>
            <div class="stage-title-wrap">
              <div class="stage-title">{{ stage.title }}</div>
              <div class="stage-subtitle">{{ stage.subtitle }}</div>
            </div>
          </div>
          <span class="stage-status">占位中</span>
        </div>

        <div class="stage-card-body">
          <div class="stage-placeholder">
            <div class="stage-placeholder-title">内容占位</div>
            <p class="stage-placeholder-text">{{ stage.description }}</p>
          </div>
        </div>
      </el-card>
    </div>
  </div>
</template>

<script setup>
defineOptions({ name: 'DesignDetailAssistant' })

const stageList = [
  {
    key: 'precheck',
    order: '01',
    title: '前置图确认',
    subtitle: '确认输入素材与参考内容',
    description: '这里先预留前置图筛选、主图确认、参考图核对等内容区域。',
  },
  {
    key: 'auto-generate',
    order: '02',
    title: '自动化生图',
    subtitle: '承接批量生成与过程控制',
    description: '这里先预留自动提示词、批量任务、进度反馈与结果列表等内容区域。',
  },
  {
    key: 'detail-generate',
    order: '03',
    title: '详情图生成',
    subtitle: '输出详情页图文素材',
    description: '这里先预留详情页分镜、卖点图生成、文案配合与导出操作等内容区域。',
  },
]
</script>

<style scoped>
.detail-assistant-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.assistant-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  align-items: stretch;
}

.stage-card {
  border-radius: 12px;
  min-height: 420px;
  background: linear-gradient(180deg, #ffffff 0%, #fafbfc 100%);
}

.stage-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.stage-card-head-main {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}

.stage-order {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: #f2f6ff;
  color: #315efb;
  font-size: 13px;
  font-weight: 700;
  flex-shrink: 0;
}

.stage-title-wrap {
  min-width: 0;
}

.stage-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.4;
}

.stage-subtitle {
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-muted);
}

.stage-status {
  padding: 4px 10px;
  border-radius: 999px;
  background: #f5f7fa;
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
}

.stage-card-body {
  display: flex;
  min-height: 320px;
  padding-top: 18px;
}

.stage-placeholder {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  padding: 24px;
  border: 1px dashed var(--el-border-color);
  border-radius: 12px;
  background:
    linear-gradient(180deg, rgba(49, 94, 251, 0.04) 0%, rgba(49, 94, 251, 0.01) 100%),
    #ffffff;
}

.stage-placeholder-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 10px;
}

.stage-placeholder-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-muted);
}

@media (max-width: 1280px) {
  .assistant-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .assistant-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .stage-card {
    min-height: auto;
  }

  .stage-card-body {
    min-height: 220px;
  }
}
</style>
