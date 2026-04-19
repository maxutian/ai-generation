<template>
  <div class="page-container design-page">
    <div class="top-bar">
      <div class="top-bar-left">
        <h2 class="page-title">AI开款</h2>
        <span class="page-sub">用于服饰开款与方向探索的设计工作区</span>
      </div>
    </div>

    <el-card shadow="never" class="placeholder-card">
      <div class="placeholder-title">页面建设中</div>
      <div class="placeholder-text">
        后续可在这里承接款式参考图上传、设计方向描述、风格扩写与生成结果管理。
      </div>
    </el-card>
  </div>
</template>

<script setup>
defineOptions({ name: 'DesignStyleLaunch' })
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
