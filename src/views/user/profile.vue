<template>
  <div class="profile-page">
    <el-row :gutter="20">
      <el-col :span="8">
        <el-card shadow="never">
          <div class="avatar-section">
            <div class="avatar-wrap" @click="triggerAvatarUpload" :title="uploadingAvatar ? '上传中…' : '点击更换头像'">
              <el-avatar :src="authStore.avatar" :size="90" />
              <div class="avatar-overlay">
                <el-icon v-if="!uploadingAvatar"><Camera /></el-icon>
                <el-icon v-else class="rotating"><Loading /></el-icon>
              </div>
            </div>
            <input ref="avatarInput" type="file" accept="image/*" style="display:none" @change="handleAvatarChange" />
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
            <!-- <div class="info-item">
              <el-icon><Calendar /></el-icon>
              <span>加入于 2024-01-01</span>
            </div> -->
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
            <el-form-item>
              <el-button type="primary" :loading="savingProfile" @click="handleSaveProfile">保存修改</el-button>
            </el-form-item>
          </el-form>
        </el-card>

        <el-card shadow="never" style="margin-top: 20px">
          <template #header><span class="card-title">修改密码</span></template>
          <el-form :model="pwdForm" label-width="80px">
            <el-form-item label="原密码">
              <el-input v-model="pwdForm.oldPassword" type="password" show-password placeholder="请输入原密码" style="width: 300px" />
            </el-form-item>
            <el-form-item label="新密码">
              <el-input v-model="pwdForm.newPassword" type="password" show-password placeholder="请输入新密码（至少6位）" style="width: 300px" />
            </el-form-item>
            <el-form-item label="确认密码">
              <el-input v-model="pwdForm.confirmPassword" type="password" show-password placeholder="请再次输入新密码" style="width: 300px" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="savingPwd" @click="handleChangePassword">修改密码</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
defineOptions({ name: 'UserProfile' })
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Camera, Loading } from '@element-plus/icons-vue'
import { useAuthStore } from '@/store/auth'
import { updateMyProfile, changeMyPassword, uploadAvatar } from '@/api/user'

const authStore = useAuthStore()

const form = reactive({
  nickname: authStore.userInfo?.nickname || '',
  email:    authStore.userInfo?.email    || '',
})

const pwdForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
const savingProfile   = ref(false)
const savingPwd       = ref(false)
const uploadingAvatar = ref(false)
const avatarInput     = ref(null)

function triggerAvatarUpload() {
  if (!uploadingAvatar.value) avatarInput.value?.click()
}

async function handleAvatarChange(e) {
  const file = e.target.files?.[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    ElMessage.warning('头像图片不能超过 5MB')
    return
  }
  uploadingAvatar.value = true
  try {
    const res = await uploadAvatar(file)
    if (authStore.userInfo) authStore.userInfo.avatar = res.data.avatar
    ElMessage.success('头像更新成功')
  } catch (e) {
    ElMessage.error(e.message || '头像上传失败')
  } finally {
    uploadingAvatar.value = false
    e.target.value = ''
  }
}

async function handleSaveProfile() {
  savingProfile.value = true
  try {
    await updateMyProfile({ nickname: form.nickname, email: form.email })
    // 同步到 store，让头部昵称立刻刷新
    if (authStore.userInfo) {
      authStore.userInfo.nickname = form.nickname
      authStore.userInfo.email    = form.email
    }
    ElMessage.success('保存成功')
  } catch (e) {
    ElMessage.error(e.message || '保存失败')
  } finally {
    savingProfile.value = false
  }
}

async function handleChangePassword() {
  if (!pwdForm.oldPassword) return ElMessage.warning('请输入原密码')
  if (!pwdForm.newPassword) return ElMessage.warning('请输入新密码')
  if (pwdForm.newPassword !== pwdForm.confirmPassword) return ElMessage.warning('两次密码输入不一致')
  savingPwd.value = true
  try {
    await changeMyPassword({ oldPassword: pwdForm.oldPassword, newPassword: pwdForm.newPassword })
    ElMessage.success('密码修改成功')
    pwdForm.oldPassword = ''
    pwdForm.newPassword = ''
    pwdForm.confirmPassword = ''
  } catch (e) {
    ElMessage.error(e.message || '密码修改失败')
  } finally {
    savingPwd.value = false
  }
}
</script>

<style scoped>
.avatar-section { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 16px 0; }
.avatar-wrap {
  position: relative; cursor: pointer; border-radius: 50%;
  width: 90px; height: 90px;
}
.avatar-overlay {
  position: absolute; inset: 0; border-radius: 50%;
  background: rgba(0,0,0,.4); color: #fff;
  display: flex; align-items: center; justify-content: center;
  font-size: 22px; opacity: 0; transition: opacity .2s;
}
.avatar-wrap:hover .avatar-overlay { opacity: 1; }
@keyframes spin { to { transform: rotate(360deg); } }
.rotating { animation: spin 1s linear infinite; }
.user-meta { text-align: center; }
.user-meta h3 { font-size: 18px; color: #1e293b; margin-bottom: 4px; }
.user-meta p { color: #94a3b8; font-size: 13px; margin-bottom: 8px; }
.info-list { display: flex; flex-direction: column; gap: 12px; }
.info-item { display: flex; align-items: center; gap: 10px; color: #475569; font-size: 14px; }
.card-title { font-weight: 600; color: #1e293b; }
</style>
