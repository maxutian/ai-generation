<template>
  <div class="profile-page">
    <el-row :gutter="20">
      <el-col :span="8">
        <el-card shadow="never">
          <div class="avatar-section">
            <el-avatar :src="authStore.avatar" :size="90" />
            <div class="user-meta">
              <h3>{{ authStore.userInfo?.nickname }}</h3>
              <p>@{{ authStore.userInfo?.username }}</p>
              <el-tag type="danger" size="small">{{ authStore.roles[0] }}</el-tag>
            </div>
          </div>
          <el-divider />
          <div class="info-list">
            <div class="info-item">
              <el-icon><Message /></el-icon>
              <span>{{ authStore.userInfo?.email || 'admin@example.com' }}</span>
            </div>
            <div class="info-item">
              <el-icon><Calendar /></el-icon>
              <span>加入于 2024-01-01</span>
            </div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="16">
        <el-card shadow="never">
          <template #header><span class="card-title">修改个人信息</span></template>
          <el-form :model="form" label-width="80px">
            <el-form-item label="昵称">
              <el-input v-model="form.nickname" />
            </el-form-item>
            <el-form-item label="邮箱">
              <el-input v-model="form.email" />
            </el-form-item>
            <el-form-item label="手机">
              <el-input v-model="form.phone" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="ElMessage.success('保存成功')">保存修改</el-button>
            </el-form-item>
          </el-form>
        </el-card>

        <el-card shadow="never" style="margin-top: 20px">
          <template #header><span class="card-title">修改密码</span></template>
          <el-form label-width="80px">
            <el-form-item label="原密码">
              <el-input type="password" show-password placeholder="请输入原密码" style="width: 300px" />
            </el-form-item>
            <el-form-item label="新密码">
              <el-input type="password" show-password placeholder="请输入新密码" style="width: 300px" />
            </el-form-item>
            <el-form-item label="确认密码">
              <el-input type="password" show-password placeholder="请再次输入新密码" style="width: 300px" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="ElMessage.success('密码修改成功')">修改密码</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
defineOptions({ name: 'UserProfile' })
import { reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/store/auth'

const authStore = useAuthStore()
const form = reactive({
  nickname: authStore.userInfo?.nickname || '',
  email: authStore.userInfo?.email || '',
  phone: '',
})
</script>

<style scoped>
.avatar-section { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 16px 0; }
.user-meta { text-align: center; }
.user-meta h3 { font-size: 18px; color: #1e293b; margin-bottom: 4px; }
.user-meta p { color: #94a3b8; font-size: 13px; margin-bottom: 8px; }
.info-list { display: flex; flex-direction: column; gap: 12px; }
.info-item { display: flex; align-items: center; gap: 10px; color: #475569; font-size: 14px; }
.card-title { font-weight: 600; color: #1e293b; }
</style>
