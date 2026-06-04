<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { ElMessageBox } from 'element-plus'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const isCollapsed = ref(false)

const menuGroups = [
  {
    group: '核心业务',
    items: [
      { path: '/dashboard', title: '综合驾驶舱', icon: 'DataBoard' },
      { path: '/bins', title: '智能分类投放', icon: 'Box' },
      { path: '/vehicles', title: '智慧收运调度', icon: 'Van' },
      { path: '/disposal', title: '终端处置监管', icon: 'SetUp' },
      { path: '/toilet', title: '智慧公厕', icon: 'House' },
      { path: '/video', title: '视频监控', icon: 'VideoCamera' },
    ]
  },
  {
    group: '运营管理',
    items: [
      { path: '/staff', title: '人员管理', icon: 'User' },
      { path: '/patrol', title: '作业质量监督', icon: 'Finished' },
      { path: '/incident', title: '事件工单', icon: 'Tickets' },
      { path: '/assessment', title: '评价考核', icon: 'Trophy' },
      { path: '/kitchen', title: '餐厨收运', icon: 'Bowl' },
      { path: '/facility', title: '设施管理', icon: 'OfficeBuilding' },
    ]
  },
  {
    group: '数据分析',
    items: [
      { path: '/gis', title: 'GIS一张图', icon: 'MapLocation' },
      { path: '/stats', title: '数据统计', icon: 'TrendCharts' },
      { path: '/env', title: '环保数据监控', icon: 'Cloudy' },
      { path: '/sewage', title: '污水管理', icon: 'HotWater' },
      { path: '/integration', title: '接口对接中心', icon: 'Connection' },
    ]
  },
]

const allMenuItems = menuGroups.flatMap(g => g.items)

const currentTitle = computed(() => {
  const found = allMenuItems.find(m => route.path.startsWith(m.path))
  return found?.title || '综合管理平台'
})

const now = ref(new Date())
setInterval(() => { now.value = new Date() }, 1000)

const formatTime = (d: Date) =>
  d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })

const goToBigScreen = () => {
  window.open('/bigscreen', '_blank')
}

const handleLogout = async () => {
  await ElMessageBox.confirm('确定要退出登录吗？', '退出确认', { type: 'warning' })
  authStore.logout()
  router.push('/login')
}
</script>

<template>
  <el-container class="layout-root">
    <!-- Sidebar -->
    <el-aside :width="isCollapsed ? '64px' : '220px'" class="sidebar">
      <div class="sidebar-logo">
        <div class="logo-icon-wrap">
          <el-icon size="28" color="#fff"><Box /></el-icon>
        </div>
        <div v-if="!isCollapsed" class="logo-text-wrap">
          <div class="logo-line1">资阳市雁江区</div>
          <div class="logo-line2">城镇垃圾处置信息化系统</div>
        </div>
      </div>
      <el-menu
        :default-active="route.path"
        :collapse="isCollapsed"
        background-color="#001529"
        text-color="#ffffffa6"
        active-text-color="#1677ff"
        router
        class="sidebar-menu"
      >
        <el-menu-item-group
          v-for="group in menuGroups"
          :key="group.group"
          :title="isCollapsed ? '' : group.group"
        >
          <el-menu-item
            v-for="item in group.items"
            :key="item.path"
            :index="item.path"
          >
            <el-icon><component :is="item.icon" /></el-icon>
            <template #title>{{ item.title }}</template>
          </el-menu-item>
        </el-menu-item-group>
      </el-menu>
      <div class="sidebar-collapse-btn" @click="isCollapsed = !isCollapsed">
        <el-icon>
          <component :is="isCollapsed ? 'ArrowRight' : 'ArrowLeft'" />
        </el-icon>
      </div>
    </el-aside>

    <el-container class="main-container">
      <!-- Header -->
      <el-header class="app-header" height="60px">
        <div class="header-left">
          <el-icon class="collapse-btn" @click="isCollapsed = !isCollapsed"><Fold v-if="!isCollapsed" /><Expand v-else /></el-icon>
          <el-breadcrumb separator="/" style="font-size:15px">
            <el-breadcrumb-item :to="{ path: '/dashboard' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item>{{ currentTitle }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>
        <div class="header-right">
          <span class="header-time">⏰ {{ formatTime(now) }}</span>
          <el-badge value="4" :max="99">
            <el-button :icon="'Bell'" circle size="small" />
          </el-badge>
          <el-button type="primary" size="small" :icon="'Monitor'" @click="goToBigScreen">大屏</el-button>
          <el-divider direction="vertical" />
          <div class="user-block">
            <el-avatar size="small" style="background:linear-gradient(135deg,#1677ff,#0958d9)">{{ authStore.userInfo?.realName?.charAt(0) || '管' }}</el-avatar>
            <div class="user-info">
              <span class="user-name">{{ authStore.userInfo?.realName || '管理员' }}</span>
              <span class="user-dept">雁江区城市管理局</span>
            </div>
            <el-tooltip content="退出登录">
              <el-button :icon="'SwitchButton'" size="small" text @click="handleLogout" />
            </el-tooltip>
          </div>
        </div>
      </el-header>

      <!-- Main content -->
      <el-main class="app-main">
        <router-view v-slot="{ Component }">
          <transition name="slide" mode="out-in">
            <component :is="Component" :key="route.path" />
          </transition>
        </router-view>
      </el-main>

      <!-- Footer -->
      <el-footer height="32px" class="app-footer">
        资阳市雁江区城镇垃圾处置体系建设信息化系统 © 2026 雁江区城市管理局
      </el-footer>
    </el-container>
  </el-container>
</template>

<style scoped>
.layout-root {
  height: 100vh;
  overflow: hidden;
}

.sidebar {
  background: #001529;
  display: flex;
  flex-direction: column;
  transition: width 0.3s ease;
  overflow: hidden;
}

.sidebar-logo {
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  border-bottom: 1px solid #ffffff18;
  flex-shrink: 0;
  padding: 0 16px;
}

.logo-icon-wrap {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: linear-gradient(135deg, #1677ff, #0958d9);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 2px 8px rgba(22, 119, 255, 0.4);
}

.logo-text-wrap {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}
.logo-line1 {
  color: #fff;
  font-size: 16px;
  font-weight: 800;
  white-space: nowrap;
  letter-spacing: 1px;
}
.logo-line2 {
  color: #ffffffc0;
  font-size: 13px;
  white-space: nowrap;
  font-weight: 500;
  letter-spacing: 0.5px;
}

.sidebar-menu {
  flex: 1;
  border-right: none;
  overflow-y: auto;
  overflow-x: hidden;
}

.sidebar-collapse-btn {
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffffa0;
  cursor: pointer;
  border-top: 1px solid #ffffff18;
  transition: color 0.2s;
  flex-shrink: 0;
}

.sidebar-collapse-btn:hover { color: #fff; }

.main-container {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.app-header {
  background: var(--bg-card);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  box-shadow: 0 1px 0 var(--border-light), 0 2px 8px rgba(0,0,0,.03);
  z-index: 10;
  flex-shrink: 0;
  gap: 16px;
  height: var(--header-height);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.collapse-btn {
  font-size: 18px;
  cursor: pointer;
  color: #595959;
  flex-shrink: 0;
  transition: color 0.2s;
}
.collapse-btn:hover { color: #1677ff; }

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.header-time {
  font-size: 14px;
  color: #8c8c8c;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  font-weight: 500;
}

.user-block {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 12px;
  border-radius: 10px;
  background: linear-gradient(135deg, #f5f7fa, #eef1f5);
  transition: all var(--duration-fast) var(--ease-out);
  cursor: default;
}
.user-block:hover {
  background: linear-gradient(135deg, #e6f4ff, #dbeafe);
}
.user-info { display: flex; flex-direction: column; line-height: 1.3; }
.user-name { font-size: 14px; font-weight: 600; color: var(--text-primary); }
.user-dept { font-size: 13px; color: var(--text-tertiary); font-weight: 500; }

.app-main {
  flex: 1;
  overflow-y: auto;
  padding: 20px 24px;
  background: var(--bg-page);
}

.app-footer {
  background: var(--bg-card);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: var(--text-disabled);
  border-top: 1px solid var(--border-light);
  flex-shrink: 0;
  letter-spacing: 0.3px;
  font-weight: 500;
}
</style>
