<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { ElMessage } from 'element-plus'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const form = reactive({ username: 'admin', password: '' })
const loading = ref(false)
const errorMsg = ref('')

const handleLogin = async () => {
  if (!form.username) { errorMsg.value = '请输入用户名'; return }
  if (!form.password) { errorMsg.value = '请输入密码'; return }
  errorMsg.value = ''
  loading.value = true
  try {
    await authStore.login(form.username, form.password)
    ElMessage.success('登录成功！')
    const redirect = route.query.redirect as string
    router.push(redirect || '/dashboard')
  } catch {
    errorMsg.value = '用户名或密码错误'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <div class="login-bg">
      <div class="bg-circle c1" /><div class="bg-circle c2" /><div class="bg-circle c3" />
    </div>
    <div class="login-box">
      <div class="login-header">
        <div class="login-logo">🗂️</div>
        <h1 class="login-title">资阳市雁江区</h1>
        <h2 class="login-subtitle">城镇垃圾处置信息化系统</h2>
        <p class="login-desc">智慧环卫 · 绿色雁江</p>
      </div>
      <el-form :model="form" class="login-form" @submit.prevent="handleLogin">
        <el-form-item>
          <el-input
            v-model="form.username"
            placeholder="用户名"
            size="large"
            :prefix-icon="'User'"
            @keyup.enter="handleLogin"
          />
        </el-form-item>
        <el-form-item>
          <el-input
            v-model="form.password"
            placeholder="密码"
            size="large"
            type="password"
            :prefix-icon="'Lock'"
            show-password
            @keyup.enter="handleLogin"
          />
        </el-form-item>
        <div v-if="errorMsg" class="error-msg">⚠️ {{ errorMsg }}</div>
        <el-button
          type="primary"
          size="large"
          :loading="loading"
          style="width:100%;font-size:16px;height:46px;border-radius:8px;margin-top:8px"
          @click="handleLogin"
        >
          {{ loading ? '登录中...' : '登 录' }}
        </el-button>
      </el-form>
      <p class="login-footer">雁江区城市管理局 · 技术支持：智慧环卫平台团队</p>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #001529 0%, #003a70 40%, #0a6ebd 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}
.login-bg { position: absolute; inset: 0; pointer-events: none; }
.bg-circle {
  position: absolute;
  border-radius: 50%;
  background: rgba(22,119,255,0.15);
  animation: float 8s ease-in-out infinite;
}
.c1 { width: 400px; height: 400px; top: -100px; left: -100px; animation-delay: 0s; }
.c2 { width: 300px; height: 300px; bottom: -80px; right: -80px; animation-delay: 3s; }
.c3 { width: 200px; height: 200px; top: 50%; left: 60%; animation-delay: 1.5s; }
@keyframes float {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-20px) scale(1.05); }
}
.login-box {
  background: rgba(255,255,255,0.95);
  border-radius: 16px;
  padding: 48px 40px;
  width: 420px;
  box-shadow: 0 20px 60px rgba(0,0,0,0.3);
  backdrop-filter: blur(10px);
  position: relative;
  z-index: 10;
}
.login-header { text-align: center; margin-bottom: 32px; }
.login-logo { font-size: 52px; margin-bottom: 12px; }
.login-title { font-size: 26px; font-weight: 700; color: #001529; margin: 0; }
.login-subtitle { font-size: 17px; font-weight: 600; color: #1677ff; margin: 6px 0 0; }
.login-desc { font-size: 15px; color: #8c8c8c; margin: 8px 0 0; font-weight: 500; }
.login-form { display: flex; flex-direction: column; gap: 16px; }
.error-msg { color: #ff4d4f; font-size: 14px; font-weight: 500; margin-top: -8px; }
.login-footer { text-align: center; font-size: 14px; color: #bfbfbf; margin-top: 24px; margin-bottom: 0; }
</style>
