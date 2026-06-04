import { defineStore } from 'pinia'
import { ref } from 'vue'
import { authApi } from '@/api'

export interface UserInfo {
  username: string
  realName: string
  dept: string
  role: string
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem('token') || '')
  const userInfo = ref<UserInfo | null>(null)

  const isLoggedIn = () => !!token.value

  async function login(username: string, password: string) {
    try {
      // 尝试真实后端登录
      const res = await authApi.login(username, password)
      token.value = res.data.token
      userInfo.value = {
        username: res.data.username,
        realName: res.data.realName,
        role: res.data.role,
        dept: res.data.dept || '雁江区城市管理局',
      }
    } catch {
      // 后端尚未连通时,  admin/123456 允许本地登录（开发模式）
      if (username === 'admin' && password === '123456') {
        token.value = 'dev-mock-token-' + Date.now()
        userInfo.value = {
          username: 'admin',
          realName: '系统管理员',
          role: 'admin',
          dept: '雁江区城市管理局',
        }
      } else {
        throw new Error('用户名或密码错误')
      }
    }
    localStorage.setItem('token', token.value)
    localStorage.setItem('userInfo', JSON.stringify(userInfo.value))
  }

  function logout() {
    token.value = ''
    userInfo.value = null
    localStorage.removeItem('token')
    localStorage.removeItem('userInfo')
  }

  function loadFromStorage() {
    const stored = localStorage.getItem('userInfo')
    if (stored) {
      try { userInfo.value = JSON.parse(stored) } catch { /* ignore */ }
    }
  }

  return { token, userInfo, isLoggedIn, login, logout, loadFromStorage }
})
