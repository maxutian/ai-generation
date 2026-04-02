<template>
  <div class="login-page">

    <!-- 动态背景光晕 -->
    <div class="bg-orb orb-1"></div>
    <div class="bg-orb orb-2"></div>
    <div class="bg-orb orb-3"></div>
    <div class="bg-orb orb-4"></div>
    <div class="bg-grid"></div>

    <!-- 居中卡片 -->
    <div class="login-card">

      <!-- 品牌 -->
      <div class="brand">
        <div class="brand-logo">
          <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
            <rect width="36" height="36" rx="10" fill="url(#lg)"/>
            <path d="M18 8 L26 14 L26 22 L18 28 L10 22 L10 14 Z" stroke="white" stroke-width="1.5" fill="none" stroke-linejoin="round"/>
            <circle cx="18" cy="18" r="3" fill="white"/>
            <path d="M18 8 L18 15" stroke="white" stroke-width="1.5"/>
            <path d="M18 21 L18 28" stroke="white" stroke-width="1.5"/>
            <path d="M10 14 L16.2 17.5" stroke="white" stroke-width="1.5"/>
            <path d="M19.8 18.5 L26 22" stroke="white" stroke-width="1.5"/>
            <path d="M10 22 L16.2 18.5" stroke="white" stroke-width="1.5"/>
            <path d="M19.8 17.5 L26 14" stroke="white" stroke-width="1.5"/>
            <defs>
              <linearGradient id="lg" x1="0" y1="0" x2="36" y2="36">
                <stop offset="0%" stop-color="#3b82f6"/>
                <stop offset="100%" stop-color="#8b5cf6"/>
              </linearGradient>
            </defs>
          </svg>
          <span class="brand-name">AI Studio</span>
        </div>
        <h1 class="brand-headline">用 AI 创作无限可能</h1>
        <p class="brand-sub">文字描述即可生成高质量图片</p>
      </div>

      <!-- 功能标签 -->

      <!-- 分隔线 -->
      <div class="divider"></div>

      <!-- 登录表单 -->
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        size="large"
        class="login-form"
        @keyup.enter="handleLogin"
      >
        <el-form-item prop="username">
          <el-input
            v-model="form.username"
            placeholder="用户名"
            :prefix-icon="User"
            clearable
          />
        </el-form-item>

        <el-form-item prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="密码"
            :prefix-icon="Lock"
            show-password
            clearable
          />
        </el-form-item>

        <div class="form-extra">
          <el-checkbox v-model="rememberMe">记住我</el-checkbox>
        </div>

        <el-button
          type="primary"
          :loading="loading"
          class="login-btn"
          @click="handleLogin"
        >
          {{ loading ? '登录中...' : '开始创作' }}
        </el-button>
      </el-form>

    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { User, Lock } from '@element-plus/icons-vue'
import { useAuthStore } from '@/store/auth'
import { ElMessage } from 'element-plus'

const router    = useRouter()
const route     = useRoute()
const authStore = useAuthStore()

const formRef    = ref()
const loading    = ref(false)
const rememberMe = ref(false)

onMounted(() => {
  const saved = localStorage.getItem('remembered_account')
  if (saved) {
    try {
      const { username, password } = JSON.parse(saved)
      form.username    = username || ''
      form.password    = password || ''
      rememberMe.value = true
    } catch {}
  }
})

const form = reactive({ username: '', password: '' })

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码至少 6 位', trigger: 'blur' },
  ],
}

const handleLogin = async () => {
  await formRef.value.validate()
  loading.value = true
  try {
    await authStore.loginAction(form)
    if (rememberMe.value) {
      localStorage.setItem('remembered_account',
        JSON.stringify({ username: form.username, password: form.password }))
    } else {
      localStorage.removeItem('remembered_account')
    }
    await authStore.getUserInfoAction()
    ElMessage.success('登录成功')
    const redirect = route.query.redirect
    router.replace(redirect || authStore.homePath)
  } catch {}
  finally { loading.value = false }
}
</script>

<style scoped>
/* ── 页面底层 ─────────────────────────────────────────── */
.login-page {
  min-height: 100vh;
  background: #07071a;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-sans);
  overflow: hidden;
  position: relative;
}

/* ── 动态光晕 ─────────────────────────────────────────── */
.bg-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(100px);
  pointer-events: none;
  will-change: transform;
}

.orb-1 {
  width: 600px; height: 600px;
  background: rgba(99, 102, 241, 0.22);
  top: -160px; left: -120px;
  animation: drift1 18s ease-in-out infinite;
}
.orb-2 {
  width: 500px; height: 500px;
  background: rgba(59, 130, 246, 0.18);
  bottom: -140px; right: -100px;
  animation: drift2 22s ease-in-out infinite;
}
.orb-3 {
  width: 360px; height: 360px;
  background: rgba(139, 92, 246, 0.15);
  top: 40%; left: 50%;
  transform: translate(-50%, -50%);
  animation: drift3 16s ease-in-out infinite;
}
.orb-4 {
  width: 280px; height: 280px;
  background: rgba(236, 72, 153, 0.1);
  bottom: 10%; left: 8%;
  animation: drift4 20s ease-in-out infinite;
}

@keyframes drift1 {
  0%, 100% { transform: translate(0, 0); }
  40%       { transform: translate(60px, 40px); }
  70%       { transform: translate(-30px, 60px); }
}
@keyframes drift2 {
  0%, 100% { transform: translate(0, 0); }
  35%       { transform: translate(-50px, -40px); }
  65%       { transform: translate(30px, -60px); }
}
@keyframes drift3 {
  0%, 100% { transform: translate(-50%, -50%) scale(1); }
  50%       { transform: translate(-50%, -50%) scale(1.15); }
}
@keyframes drift4 {
  0%, 100% { transform: translate(0, 0); }
  50%       { transform: translate(40px, -50px); }
}

/* ── 背景网格 ─────────────────────────────────────────── */
.bg-grid {
  position: absolute; inset: 0;
  background-image:
    radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px);
  background-size: 28px 28px;
  pointer-events: none;
}

/* ── 登录卡片 ─────────────────────────────────────────── */
.login-card {
  position: relative;
  z-index: 10;
  width: 420px;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(28px) saturate(160%);
  -webkit-backdrop-filter: blur(28px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 24px;
  padding: 40px 40px 36px;
  box-shadow:
    0 0 0 1px rgba(255,255,255,0.04),
    0 32px 64px rgba(0,0,0,0.5),
    0 8px 24px rgba(0,0,0,0.3);
}

/* ── 品牌区 ───────────────────────────────────────────── */
.brand {
  text-align: center;
  margin-bottom: 24px;
}

.brand-logo {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 20px;
}

.brand-name {
  font-size: 18px;
  font-weight: 800;
  color: #f1f5f9;
  letter-spacing: 0.3px;
}

.brand-headline {
  font-size: 26px;
  font-weight: 800;
  line-height: 1.25;
  margin: 0 0 8px;
  letter-spacing: -0.4px;
  background: linear-gradient(135deg, #e0f2fe 0%, #c4b5fd 50%, #fbcfe8 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.brand-sub {
  font-size: 13px;
  color: rgba(148, 163, 184, 0.8);
  margin: 0;
}

/* ── 功能标签 ─────────────────────────────────────────── */
.feature-pills {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 24px;
}

.pill {
  font-size: 11px;
  font-weight: 500;
  color: rgba(148, 163, 184, 0.9);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 20px;
  padding: 4px 12px;
  letter-spacing: 0.2px;
}

/* ── 分隔线 ───────────────────────────────────────────── */
.divider {
  height: 1px;
  background: rgba(255,255,255,0.06);
  margin-bottom: 28px;
}

/* ── 表单 ─────────────────────────────────────────────── */
.login-form :deep(.el-form-item) {
  margin-bottom: 16px;
}

.login-form :deep(.el-input__wrapper) {
  background: rgba(255, 255, 255, 0.05) !important;
  box-shadow: 0 0 0 1px rgba(255,255,255,0.1) !important;
  border-radius: var(--radius-md) !important;
  transition: box-shadow var(--transition-base);
}
.login-form :deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px rgba(255,255,255,0.2) !important;
}
.login-form :deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.6) !important;
}
.login-form :deep(.el-input__inner) {
  color: #f1f5f9 !important;
}
.login-form :deep(.el-input__inner::placeholder) {
  color: rgba(148, 163, 184, 0.5) !important;
}
.login-form :deep(.el-input__prefix .el-icon) {
  color: rgba(148, 163, 184, 0.6);
}
.login-form :deep(.el-input__suffix .el-icon) {
  color: rgba(148, 163, 184, 0.5);
}
.login-form :deep(.el-form-item__error) {
  color: #f87171;
}

.form-extra {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
}
.form-extra :deep(.el-checkbox__label) {
  color: rgba(148, 163, 184, 0.8);
  font-size: 13px;
}
.form-extra :deep(.el-checkbox__inner) {
  background: rgba(255,255,255,0.06);
  border-color: rgba(255,255,255,0.15);
}

.login-btn {
  width: 100%;
  height: 46px;
  font-size: 15px;
  font-weight: 600;
  background: linear-gradient(135deg, #3b82f6, #8b5cf6) !important;
  border: none !important;
  border-radius: var(--radius-md) !important;
  letter-spacing: 0.5px;
  transition: opacity var(--transition-base), transform var(--transition-base), box-shadow var(--transition-base) !important;
}
.login-btn:hover {
  opacity: 0.92;
  transform: translateY(-1px);
  box-shadow: 0 8px 24px rgba(99, 102, 241, 0.4) !important;
}
.login-btn:active {
  transform: translateY(0);
}
</style>
