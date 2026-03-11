<template>
  <div class="error-page">
    <div class="error-content">
      <div class="error-code">404</div>
      <h2 class="error-title">页面不存在</h2>
      <p class="error-desc">抱歉，您访问的页面不存在或已被删除</p>
      <el-button type="primary" @click="$router.push('/')">返回首页</el-button>
    </div>
  </div>
</template>

<style scoped>
.error-page {
  height: 100vh; display: flex; align-items: center; justify-content: center;
  background: #f8fafc;
}
.error-content { text-align: center; }
.error-code { font-size: 120px; font-weight: 900; color: #e2e8f0; line-height: 1; }
.error-title { font-size: 24px; color: #1e293b; margin: 8px 0; }
.error-desc { color: #94a3b8; margin-bottom: 24px; }
</style>
