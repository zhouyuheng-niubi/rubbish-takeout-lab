import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: () => import('@/layouts/MainLayout.vue'),
      redirect: '/dashboard',
      meta: { requiresAuth: true },
      children: [
        {
          path: 'dashboard',
          name: 'Dashboard',
          component: () => import('@/views/DashboardView.vue'),
          meta: { title: '综合驾驶舱', icon: 'DataBoard' },
        },
        {
          path: 'bins',
          name: 'Bins',
          component: () => import('@/views/bins/BinsView.vue'),
          meta: { title: '智能分类投放', icon: 'Box' },
        },
        {
          path: 'vehicles',
          name: 'Vehicles',
          component: () => import('@/views/vehicles/VehiclesView.vue'),
          meta: { title: '智慧收运调度', icon: 'Van' },
        },
        {
          path: 'disposal',
          name: 'Disposal',
          component: () => import('@/views/disposal/DisposalView.vue'),
          meta: { title: '终端处置监管', icon: 'SetUp' },
        },
        {
          path: 'toilet',
          name: 'Toilet',
          component: () => import('@/views/toilet/ToiletView.vue'),
          meta: { title: '智慧公厕', icon: 'House' },
        },
        {
          path: 'video',
          name: 'Video',
          component: () => import('@/views/video/VideoView.vue'),
          meta: { title: '视频监控', icon: 'VideoCamera' },
        },
        {
          path: 'stats',
          name: 'Stats',
          component: () => import('@/views/stats/StatsView.vue'),
          meta: { title: '数据统计', icon: 'TrendCharts' },
        },
        // ======== V2 新增页面 ========
        {
          path: 'staff',
          name: 'Staff',
          component: () => import('@/views/staff/StaffView.vue'),
          meta: { title: '人员管理', icon: 'User' },
        },
        {
          path: 'patrol',
          name: 'Patrol',
          component: () => import('@/views/patrol/PatrolView.vue'),
          meta: { title: '作业质量监督', icon: 'Finished' },
        },
        {
          path: 'incident',
          name: 'Incident',
          component: () => import('@/views/incident/IncidentView.vue'),
          meta: { title: '事件工单', icon: 'Tickets' },
        },
        {
          path: 'assessment',
          name: 'Assessment',
          component: () => import('@/views/assessment/AssessmentView.vue'),
          meta: { title: '评价考核', icon: 'Trophy' },
        },
        {
          path: 'env',
          name: 'EnvMonitor',
          component: () => import('@/views/env/EnvMonitorView.vue'),
          meta: { title: '环保数据监控', icon: 'Cloudy' },
        },
        {
          path: 'kitchen',
          name: 'Kitchen',
          component: () => import('@/views/kitchen/KitchenView.vue'),
          meta: { title: '餐厨收运', icon: 'Bowl' },
        },
        {
          path: 'sewage',
          name: 'Sewage',
          component: () => import('@/views/sewage/SewageView.vue'),
          meta: { title: '污水管理', icon: 'HotWater' },
        },
        {
          path: 'gis',
          name: 'Gis',
          component: () => import('@/views/gis/GisView.vue'),
          meta: { title: 'GIS一张图', icon: 'MapLocation' },
        },
        {
          path: 'facility',
          name: 'Facility',
          component: () => import('@/views/facility/FacilityView.vue'),
          meta: { title: '设施管理', icon: 'OfficeBuilding' },
        },
        {
          path: 'integration',
          name: 'Integration',
          component: () => import('@/views/integration/IntegrationView.vue'),
          meta: { title: '接口对接中心', icon: 'Connection' },
        },
      ],
    },
    {
      path: '/login',
      name: 'Login',
      component: () => import('@/views/LoginView.vue'),
    },
    {
      path: '/bigscreen',
      name: 'BigScreen',
      component: () => import('@/views/BigScreenView.vue'),
      meta: { title: '大屏展示' },
    },
  ],
})

// -------- 全局前置路由守卫 --------
router.beforeEach((to, _from) => {
  const authStore = useAuthStore()
  authStore.loadFromStorage()

  if (to.meta.requiresAuth && !authStore.isLoggedIn()) {
    return { name: 'Login', query: { redirect: to.fullPath } }
  }
  if (to.name === 'Login' && authStore.isLoggedIn()) {
    return { name: 'Dashboard' }
  }
  return true
})

export default router
