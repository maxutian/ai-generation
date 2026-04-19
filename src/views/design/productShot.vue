<template>
  <div class="page-container design-page">
    <div class="top-bar">
      <div class="top-bar-left">
        <h2 class="page-title">AI产品图</h2>
        <span class="page-sub">用于商品图生成与产品表现优化的工作区</span>
      </div>
    </div>

    <el-card shadow="never" class="placeholder-card">
      <div class="placeholder-title">页面建设中</div>
      <div class="placeholder-text">
        后续可在这里承接主体图生成、构图控制、风格切换与结果历史管理。
      </div>
    </el-card>
  </div>
</template>

<script setup>
defineOptions({ name: 'DesignProductShot' })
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
