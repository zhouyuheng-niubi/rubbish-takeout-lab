import { defineStore } from 'pinia'
import { ref } from 'vue'
import { dashboardApi, alertApi } from '@/api'

export interface KpiData {
  dailyProcessed: number
  classifyRate: number
  recycleRate: number
  carbonReduced: number
  vehicleOnline: number
  vehicleTotal: number
  binFull: number
  binTotal: number
  alertCount: number
}

export interface AlertItem {
  id: number
  type: 'error' | 'warning' | 'info'
  content: string
  location: string
  time: string
}

export const useDashboardStore = defineStore('dashboard', () => {
  const kpi = ref<KpiData>({
    dailyProcessed: 0,
    classifyRate: 0,
    recycleRate: 0,
    carbonReduced: 0,
    vehicleOnline: 0,
    vehicleTotal: 0,
    binFull: 0,
    binTotal: 0,
    alertCount: 0,
  })

  const alerts = ref<AlertItem[]>([])

  const fetchKpi = async () => {
    try {
      const res = await dashboardApi.getKpi()
      if (res.data) Object.assign(kpi.value, res.data)
    } catch { /* API unavailable, keep defaults */ }
  }

  const fetchAlerts = async () => {
    try {
      const res = await alertApi.getPending()
      if (res.data) {
        alerts.value = (res.data as any[]).slice(0, 10).map((a: any) => ({
          id: a.id,
          type: a.alertType === 'error' ? 'error' : a.alertType === 'warning' ? 'warning' : 'info',
          content: a.content,
          location: a.location || '',
          time: a.createTime ? new Date(a.createTime).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '',
        }))
      }
    } catch { /* keep empty */ }
  }

  const refresh = async () => {
    await Promise.all([fetchKpi(), fetchAlerts()])
  }

  return { kpi, alerts, refresh, fetchKpi, fetchAlerts }
})
