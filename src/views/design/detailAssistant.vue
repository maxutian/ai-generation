<template>
  <div class="page-container design-page">
    <div class="top-bar">
      <div class="top-bar-left">
        <h2 class="page-title">详情图助手</h2>
        <span class="page-sub">用于详情页长图与卖点表达辅助的工作区</span>
      </div>
    </div>

    <el-card shadow="never" class="placeholder-card">
      <div class="placeholder-title">页面建设中</div>
      <div class="placeholder-text">
        后续可在这里承接详情图文案拆解、卖点分镜、版式建议与出图协同。
      </div>
    </el-card>
  </div>
</template>

<script setup>
defineOptions({ name: 'DesignDetailAssistant' })
</script>

<style scoped>
.design-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.placeholder-card {
  border-radius: 12px;
}

.placeholder-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.placeholder-text {
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-muted);
}
</style>
