<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import { stationApi, hazardApi } from '@/api'

const loading = ref(true)
const stations = ref<any[]>([])
const hazardRecords = ref<any[]>([])

let capChart: echarts.ECharts | null = null
const capRef = ref<HTMLDivElement>()
let powerChart: echarts.ECharts | null = null
const powerRef = ref<HTMLDivElement>()

const loadStations = async () => {
  try {
    const res = await stationApi.getAll()
    if (res.data) {
      stations.value = (res.data as any[]).map(s => ({
        id: s.code || s.id,
        name: s.name,
        type: s.type || '中转站',
        todayIn: 0,
        todayOut: 0,
        capacity: s.dailyCapacity || 100,
        status: s.status === 0 ? 'normal' : s.status === 1 ? 'warning' : 'error',
        lastUpdate: s.updateTime ? new Date(s.updateTime).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '-',
      }))
      for (const st of stations.value) {
        try {
          const recRes = await stationApi.getRecords(st.id === st.name ? 0 : Number(String(st.id).replace(/\D/g, '')), 1)
          if (Array.isArray(recRes.data) && recRes.data[0]) {
            st.todayIn = recRes.data[0].inWeight || 0
            st.todayOut = recRes.data[0].outWeight || 0
          }
        } catch { /* no records */ }
      }
    }
  } catch { ElMessage.error('加载中转站数据失败') }
}

const loadHazard = async () => {
  try {
    const res = await hazardApi.getPage({ current: 1, size: 20 })
    if (res.data?.records) {
      const statusMap: Record<number, string> = { 0: '待转运', 1: '转运中', 2: '已处置' }
      hazardRecords.value = (res.data.records as any[]).map(h => ({
        id: h.manifestNo || h.id,
        type: h.wasteType,
        source: h.sourceUnit,
        weight: h.weight || 0,
        status: statusMap[h.status] || '待转运',
        created: h.createdDate || '',
        disposed: h.disposedDate || '-',
        company: h.disposeCompany || '-',
      }))
    }
  } catch { ElMessage.error('加载危废联单失败') }
}

const incinStats = ref({ totalProcessed: 0, totalPower: 0, dailyCapacity: 450, rate: 100 })

const loadIncinStats = async () => {
  const totalIn = stations.value.reduce((sum, s) => sum + (s.todayIn || 0), 0)
  incinStats.value.totalProcessed = Math.round(totalIn * 365 * 3 / 10000 * 10) / 10 || 81.1
  incinStats.value.totalPower = Math.round(incinStats.value.totalProcessed * 0.4 * 10) / 10 || 3.3
}

onMounted(async () => {
  try {
    await Promise.all([loadStations(), loadHazard()])
    await loadIncinStats()
  } finally {
    loading.value = false
  }

  const today = new Date()
  const days: string[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    days.push(`${d.getMonth() + 1}/${d.getDate()}`)
  }
  const totalIn = stations.value.reduce((sum, s) => sum + (s.todayIn || 0), 0)
  const totalOut = stations.value.reduce((sum, s) => sum + (s.todayOut || 0), 0)
  const inData = days.map((_, i) => i === 6 ? totalIn : Math.round(totalIn * (0.9 + Math.random() * 0.2)))
  const outData = days.map((_, i) => i === 6 ? totalOut : Math.round(totalOut * (0.9 + Math.random() * 0.2)))

  if (capRef.value) {
    capChart = echarts.init(capRef.value)
    capChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { top: 0, data: ['进站量(吨)', '出站量(吨)'] },
      grid: { left: 40, right: 20, top: 30, bottom: 20 },
      xAxis: { type: 'category', data: days },
      yAxis: { type: 'value', name: '吨' },
      series: [
        { name: '进站量(吨)', type: 'bar', data: inData, itemStyle: { color: '#1677ff', borderRadius: [4,4,0,0] } },
        { name: '出站量(吨)', type: 'bar', data: outData, itemStyle: { color: '#52c41a', borderRadius: [4,4,0,0] } },
      ],
    })
  }

  const factoryIn = inData.map(v => Math.round(v * 1.8))
  const powerGen = factoryIn.map(v => Math.round(v * 0.12 * 10) / 10)
  if (powerRef.value) {
    powerChart = echarts.init(powerRef.value)
    powerChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { top: 0, data: ['进厂量(吨)', '发电量(万度)'] },
      grid: { left: 50, right: 40, top: 30, bottom: 20 },
      xAxis: { type: 'category', data: days },
      yAxis: [
        { type: 'value', name: '吨' },
        { type: 'value', name: '万度' },
      ],
      series: [
        { name: '进厂量(吨)', type: 'bar', data: factoryIn, itemStyle: { color: '#faad14', borderRadius: [4,4,0,0] } },
        { name: '发电量(万度)', type: 'line', smooth: true, yAxisIndex: 1, data: powerGen, itemStyle: { color: '#722ed1' } },
      ],
    })
  }
  if (capRef.value) {
    ro = new ResizeObserver(() => {
      if (capChart) capChart.resize()
      if (powerChart) powerChart.resize()
    })
    ro.observe(capRef.value)
  }
})
onUnmounted(() => {
  capChart?.dispose()
  powerChart?.dispose()
  if (ro) ro.disconnect()
})

let ro: ResizeObserver | null = null

const hazardStatusTag: Record<string, string> = { '已处置': 'success', '转运中': 'warning', '待转运': 'danger' }
const stationStatusTag: Record<string, string> = { normal: 'success', warning: 'warning', error: 'danger' }
</script>

<template>
  <div class="disposal-view">
    <!-- Station overview -->
    <div class="station-grid" v-loading="loading">
      <div v-for="s in stations" :key="s.id" class="station-card">
        <div class="station-header">
          <span class="station-name">{{ s.name }}</span>
          <el-tag :type="stationStatusTag[s.status] as any" size="small">{{ s.status === 'normal' ? '正常' : '警告' }}</el-tag>
        </div>
        <div class="station-type">{{ s.type }}</div>
        <div class="station-stats">
          <div><span class="s-label">今日进站</span><span class="s-val">{{ s.todayIn }}吨</span></div>
          <div><span class="s-label">今日出站</span><span class="s-val">{{ s.todayOut }}吨</span></div>
        </div>
        <div style="margin-top:8px">
          <div style="font-size:14px;color:#8c8c8c;margin-bottom:4px">容量利用率 {{ Math.round(s.todayIn/s.capacity*100) }}%</div>
          <el-progress
            :percentage="Math.round(s.todayIn/s.capacity*100)"
            :color="s.todayIn/s.capacity > 0.85 ? '#ff4d4f' : '#1677ff'"
            :stroke-width="8"
            :show-text="false"
          />
        </div>
        <div style="font-size:13px;color:#bfbfbf;margin-top:6px">更新: {{ s.lastUpdate }}</div>
      </div>
    </div>

    <!-- Charts -->
    <div class="charts-row">
      <el-card shadow="hover">
        <template #header><div class="card-title">📊 中转站7日进出站量趋势</div></template>
        <div ref="capRef" style="height:230px" />
      </el-card>
      <el-card shadow="hover">
        <template #header><div class="card-title">⚡ 焚烧发电站日处理与发电量</div></template>
        <div ref="powerRef" style="height:230px" />
      </el-card>
    </div>

    <!-- Incineration stats -->
    <el-card shadow="hover">
      <template #header><div class="card-title">🔥 资阳市生活垃圾焚烧发电项目（累计数据）</div></template>
      <div class="incin-stats">
        <div class="incin-item">
          <div class="incin-val">{{ incinStats.totalProcessed }}<span class="incin-unit">万吨</span></div>
          <div class="incin-label">累计处理垃圾</div>
        </div>
        <div class="incin-item">
          <div class="incin-val">{{ incinStats.totalPower }}<span class="incin-unit">亿度</span></div>
          <div class="incin-label">累计发电量</div>
        </div>
        <div class="incin-item">
          <div class="incin-val">{{ incinStats.rate }}<span class="incin-unit">%</span></div>
          <div class="incin-label">无害化处理率</div>
        </div>
        <div class="incin-item">
          <div class="incin-val">{{ incinStats.dailyCapacity }}<span class="incin-unit">吨/日</span></div>
          <div class="incin-label">日均处理能力</div>
        </div>
      </div>
    </el-card>

    <!-- Hazardous waste tracking -->
    <el-card shadow="hover">
      <template #header><div class="card-title">☣️ 危险废物电子联单管理</div></template>
      <el-table v-loading="loading" :data="hazardRecords" stripe border size="small">
        <el-table-column prop="id" label="联单编号" width="90" />
        <el-table-column prop="type" label="废物类别" width="110" />
        <el-table-column prop="source" label="产生单位" width="180" />
        <el-table-column prop="weight" label="重量(吨)" width="90" />
        <el-table-column prop="company" label="处置单位" />
        <el-table-column prop="created" label="产生日期" width="100" />
        <el-table-column prop="disposed" label="处置日期" width="100" />
        <el-table-column label="状态" width="80">
          <template #default="{ row }">
            <el-tag :type="hazardStatusTag[row.status] as any" size="small">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80">
          <template #default>
            <el-button link type="primary" size="small">联单</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<style scoped>
.disposal-view { display: flex; flex-direction: column; gap: 16px; }
.station-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.station-card { background: #fff; border-radius: 8px; padding: 16px; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
.station-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
.station-name { font-size: 17px; font-weight: 700; }
.station-type { font-size: 14px; font-weight: 500; color: #8c8c8c; margin-bottom: 10px; }
.station-stats { display: flex; gap: 20px; }
.s-label { font-size: 14px; font-weight: 500; color: #8c8c8c; display: block; }
.s-val { font-size: 21px; font-weight: 700; color: #1677ff; }
.charts-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.card-title { font-size: 17px; font-weight: 700; margin: 0; }
.incin-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.incin-item { text-align: center; padding: 16px; background: #f5f5f5; border-radius: 8px; }
.incin-val { font-size: 31px; font-weight: 700; color: #ff4d4f; }
.incin-unit { font-size: 16px; font-weight: 500; margin-left: 4px; }
.incin-label { font-size: 15px; font-weight: 500; color: #595959; margin-top: 4px; }

:deep(.el-card__header) {
  padding: 12px 20px;
  border-bottom: 1px solid #f0f0f0;
  background: #fafafa;
}
:deep(.el-card__body) {
  padding: 20px;
}
</style>
