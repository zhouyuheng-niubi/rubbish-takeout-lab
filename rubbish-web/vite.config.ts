import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  server: {
    host: true,       // 监听所有网络接口，支持局域网访问
    port: 37251,
    proxy: {
      '/api': {
        target: 'http://localhost:37252',
        changeOrigin: true
      },
    },
  },
})
