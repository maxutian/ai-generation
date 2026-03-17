<template>
  <div class="login-page">
    <div class="login-bg">
      <div class="bg-shape shape1"></div>
      <div class="bg-shape shape2"></div>
      <div class="bg-shape shape3"></div>
    </div>

    <div class="login-card">
      <div class="login-header">
        <div class="brand">
          <el-icon class="brand-icon"><Monitor /></el-icon>
          <span class="brand-name">Admin System</span>
        </div>
        <p class="subtitle">欢迎回来，请登录您的账号</p>
      </div>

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
          <!-- <a class="forgot-link" href="#">忘记密码？</a> -->
        </div>

        <el-button
          type="primary"
          :loading="loading"
          class="login-btn"
          @click="handleLogin"
        >
          {{ loading ? '登录中...' : '立即登录' }}
        </el-button>
      </el-form>

      <!-- <div class="demo-accounts">
        <p class="demo-title">演示账号</p>
        <div class="demo-list">
          <div
            v-for="acc in demoAccounts"
            :key="acc.username"
            class="demo-item"
            @click="fillAccount(acc)"
          >
            <el-tag :type="acc.type" size="small">{{ acc.role }}</el-tag>
            <span class="demo-user">{{ acc.username }} / {{ acc.password }}</span>
          </div>
        </div>
      </div> -->
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { User, Lock } from '@element-plus/icons-vue'
import { useAuthStore } from '@/store/auth'
import { ElMessage } from 'element-plus'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const formRef = ref()
const loading = ref(false)
const rememberMe = ref(false)

// 页面加载时读取记住的账号
onMounted(() => {
  const saved = localStorage.getItem('remembered_account')
  if (saved) {
    try {
      const { username, password } = JSON.parse(saved)
      form.username  = username || ''
      form.password  = password || ''
      rememberMe.value = true
    } catch {}
  }
})

const form = reactive({
  username: '',
  password: '',
})

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }, { min: 6, message: '密码至少6位', trigger: 'blur' }],
}

const demoAccounts = [
  { username: 'admin', password: '123456', role: '管理员', type: 'danger' },
  { username: 'editor', password: '123456', role: '编辑', type: 'warning' },
  { username: 'viewer', password: '123456', role: '只读', type: 'info' },
]

const fillAccount = (acc) => {
  form.username = acc.username
  form.password = acc.password
}

const handleLogin = async () => {
  await formRef.value.validate()
  loading.value = true
  try {
    await authStore.loginAction(form)

    // 记住我：勾选则存账号密码，否则清除
    if (rememberMe.value) {
      localStorage.setItem('remembered_account',
        JSON.stringify({ username: form.username, password: form.password }))
    } else {
      localStorage.removeItem('remembered_account')
    }

    await authStore.getUserInfoAction()
    ElMessage.success('登录成功')
    // 有 redirect 参数时跳回原页面，否则跳到该用户第一个有权限的菜单
    const redirect = route.query.redirect
    router.replace(redirect || authStore.homePath)
  } catch (e) {
    // 错误提示已由 request.js 拦截器统一处理，此处不重复弹窗
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #1e3a5f 0%, #1e293b 50%, #0f172a 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

.login-bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.bg-shape {
  position: absolute;
  border-radius: 50%;
  opacity: 0.08;
  background: #60a5fa;
  animation: float 8s ease-in-out infinite;
}
.shape1 { width: 500px; height: 500px; top: -200px; left: -100px; animation-delay: 0s; }
.shape2 { width: 300px; height: 300px; bottom: -100px; right: -50px; animation-delay: -3s; }
.shape3 { width: 200px; height: 200px; top: 50%; right: 20%; animation-delay: -5s; }

@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-30px); }
}

.login-card {
  background: rgba(255, 255, 255, 0.97);
  border-radius: 16px;
  padding: 40px;
  width: 420px;
  box-shadow: 0 25px 60px rgba(0, 0, 0, 0.4);
  position: relative;
  z-index: 1;
}

.login-header {
  text-align: center;
  margin-bottom: 32px;
}

.brand {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-bottom: 8px;
}

.brand-icon {
  font-size: 32px;
  color: #3b82f6;
}

.brand-name {
  font-size: 24px;
  font-weight: 800;
  color: #1e293b;
  letter-spacing: 1px;
}

.subtitle {
  color: #64748b;
  font-size: 14px;
}

.login-form {
  margin-bottom: 20px;
}

.form-extra {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.forgot-link {
  color: #3b82f6;
  font-size: 13px;
  text-decoration: none;
}
.forgot-link:hover { text-decoration: underline; }

.login-btn {
  width: 100%;
  height: 44px;
  font-size: 16px;
  font-weight: 600;
  background: linear-gradient(135deg, #3b82f6, #2563eb);
  border: none;
  border-radius: 8px;
}

.demo-accounts {
  background: #f8fafc;
  border-radius: 10px;
  padding: 16px;
}

.demo-title {
  font-size: 12px;
  color: #94a3b8;
  margin-bottom: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.demo-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.demo-item {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  padding: 6px 8px;
  border-radius: 6px;
  transition: background 0.2s;
}
.demo-item:hover { background: #e2e8f0; }

.demo-user {
  font-size: 13px;
  color: #475569;
  font-family: monospace;
}
</style>
