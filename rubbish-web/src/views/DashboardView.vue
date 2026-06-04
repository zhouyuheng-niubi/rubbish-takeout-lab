<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useDashboardStore } from '@/stores/dashboard'
import { dashboardApi, binApi, vehicleApi } from '@/api'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import AmapView from '@/components/map/AmapView.vue'
import type { MarkerData } from '@/components/map/AmapView.vue'

const store = useDashboardStore()
const loading = ref(true)

const mapMarkers = ref<MarkerData[]>([])

const kpiList = [
  {
    key: 'dailyProcessed',
    label: '今日处理量',
    unit: '吨',
    color: '#1677ff',
    icon: 'DataLine',
    bg: 'linear-gradient(135deg,#e8f4ff,#bdd9ff)',
  },
  {
    key: 'classifyRate',
    label: '分类正确率',
    unit: '%',
    color: '#52c41a',
    icon: 'CircleCheck',
    bg: 'linear-gradient(135deg,#f6ffed,#b7eb8f)',
  },
  {
    key: 'recycleRate',
    label: '资源化利用率',
    unit: '%',
    color: '#722ed1',
    icon: 'Refresh',
    bg: 'linear-gradient(135deg,#f9f0ff,#d3adf7)',
  },
  {
    key: 'carbonReduced',
    label: '碳减排量',
    unit: '吨CO₂',
    color: '#13c2c2',
    icon: 'Leaf',
    bg: 'linear-gradient(135deg,#e6fffb,#87e8de)',
  },
]

const extraKpi = [
  { label: '车辆在线', value: () => `${store.kpi.vehicleOnline}`, total: () => `/ ${store.kpi.vehicleTotal}`, color: '#1677ff', suffix: '辆', icon: 'Van', trend: '+2', up: true },
  { label: '满溢报警', value: () => `${store.kpi.binFull}`, total: () => `/ ${store.kpi.binTotal}`, color: '#ff4d4f', suffix: '个', icon: 'Warning', trend: '-3', up: false },
  { label: '今日告警', value: () => String(store.kpi.alertCount), total: () => '', color: '#faad14', suffix: '次', icon: 'Bell', trend: '+1', up: true },
]

// ---- 趋势图 ----
let trendChart: echarts.ECharts | null = null
const trendRef = ref<HTMLDivElement>()

const days = ['3/10', '3/11', '3/12', '3/13', '3/14', '3/15', '3/16']
const trendOption = {
  tooltip: { trigger: 'axis' },
  legend: { top: 0, data: ['生活垃圾处理量(吨)', '垃圾分类正确率(%)'] },
  grid: { left: 50, right: 40, top: 40, bottom: 20 },
  xAxis: { type: 'category', data: days, boundaryGap: false },
  yAxis: [
    { type: 'value', name: '吨', min: 200, max: 320 },
    { type: 'value', name: '%', min: 60, max: 95 },
  ],
  series: [
    {
      name: '生活垃圾处理量(吨)',
      type: 'line',
      smooth: true,
      data: [238, 251, 245, 267, 242, 258, 249],
      itemStyle: { color: '#1677ff' },
      areaStyle: { color: 'rgba(22,119,255,0.1)' },
    },
    {
      name: '垃圾分类正确率(%)',
      type: 'line',
      smooth: true,
      yAxisIndex: 1,
      data: [71, 73, 75, 74, 76, 78, 78.3],
      itemStyle: { color: '#52c41a' },
    },
  ],
}

// ---- 垃圾组成饼图 ----
let pieChart: echarts.ECharts | null = null
const pieRef = ref<HTMLDivElement>()

const pieOption = {
  tooltip: { trigger: 'item', formatter: '{b}: {c}吨 ({d}%)' },
  legend: { orient: 'vertical', right: 10, top: 'center', textStyle: { fontSize: 12 } },
  series: [{
    type: 'pie',
    radius: ['45%', '70%'],
    center: ['40%', '50%'],
    data: [
      { value: 98.4, name: '厨余垃圾', itemStyle: { color: '#faad14' } },
      { value: 47.2, name: '可回收物', itemStyle: { color: '#1677ff' } },
      { value: 82.6, name: '其他垃圾', itemStyle: { color: '#8c8c8c' } },
      { value: 20.4, name: '有害垃圾', itemStyle: { color: '#ff4d4f' } },
    ],
    label: { show: false },
    emphasis: { label: { show: true, fontSize: 14, fontWeight: 'bold' } },
  }],
}

// ---- 各镇街处理量 ----
let barChart: echarts.ECharts | null = null
const barRef = ref<HTMLDivElement>()

const barOption = {
  tooltip: { trigger: 'axis' },
  grid: { left: 70, right: 40, top: 20, bottom: 20 },
  xAxis: { type: 'value', name: '吨' },
  yAxis: {
    type: 'category',
    data: ['雁江镇', '资城街道', '莲花街道', '丰裕镇', '临江镇', '东峰镇', '松涛镇'],
  },
  series: [{
    type: 'bar',
    data: [52.3, 46.8, 41.2, 35.6, 28.9, 24.1, 19.7],
    itemStyle: {
      color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
        { offset: 0, color: '#bdd9ff' },
        { offset: 1, color: '#1677ff' },
      ]),
      borderRadius: [0, 4, 4, 0],
    },
    label: { show: true, position: 'right', formatter: '{c}吨' },
  }],
}

const alertTypeMap: Record<string, string> = { error: 'danger', warning: 'warning', info: 'info' }

let timer: ReturnType<typeof setInterval>

const loadMapMarkers = async () => {
  try {
    const [binRes, vehicleRes] = await Promise.all([binApi.getAll(), vehicleApi.getAll()])
    const markers: MarkerData[] = []
    if (binRes.data) {
      for (const b of binRes.data as any[]) {
        if (b.lat && b.lng) {
          markers.push({
            id: `bin-${b.id}`,
            lat: b.lat, lng: b.lng,
            label: b.name,
            color: b.status === 2 ? 'gray' : b.fullness >= 90 ? 'red' : b.fullness >= 75 ? 'orange' : 'green',
            tooltip: `${b.name}<br>满溢度：${b.fullness}%`,
          })
        }
      }
    }
    if (vehicleRes.data) {
      for (const v of vehicleRes.data as any[]) {
        if (v.lat && v.lng) {
          markers.push({
            id: `veh-${v.id}`,
            lat: v.lat, lng: v.lng,
            label: v.plate,
            color: 'blue',
            tooltip: `${v.plate} ${v.vehicleType}<br>驾驶员：${v.driver}`,
          })
        }
      }
    }
    mapMarkers.value = markers
  } catch {
    ElMessage.error('加载地图标注失败')
  }
}

const loadTrend = async () => {
  try {
    const res = await dashboardApi.getTrend()
    if (res.data && trendChart) {
      const d = res.data as any
      trendChart.setOption({
        xAxis: { data: d.days || days },
        series: [
          { data: d.processed || trendOption.series[0].data },
          { data: d.classifyRate || trendOption.series[1].data },
        ],
      })
    }
  } catch { /* keep default chart data */ }
}

const loadPie = async () => {
  try {
    const res = await binApi.getAll()
    if (res.data) {
      const bins = res.data as any[]
      const categoryMap: Record<string, number> = {}
      for (const b of bins) {
        const cat = b.category || '其他垃圾'
        categoryMap[cat] = (categoryMap[cat] || 0) + 1
      }
      const colorMap: Record<string, string> = {
        '厨余垃圾': '#faad14', '可回收物': '#1677ff', '其他垃圾': '#8c8c8c', '有害垃圾': '#ff4d4f'
      }
      const data = Object.entries(categoryMap).map(([name, value]) => ({
        value, name, itemStyle: { color: colorMap[name] || '#8c8c8c' }
      }))
      if (data.length && pieChart) {
        pieChart.setOption({ series: [{ data }] })
      }
    }
  } catch { /* keep default pie data */ }
}

const loadBar = async () => {
  try {
    const res = await dashboardApi.getTownRank()
    if (res.data) {
      const list = res.data as any[]
      const towns = list.map(t => t.town)
      const values = list.map(t => Number(t.value) || 0)
      if (barChart && towns.length) {
        barChart.setOption({
          yAxis: { data: towns },
          series: [{ data: values }]
        })
      }
    }
  } catch { /* keep default */ }
}

onMounted(async () => {
  if (trendRef.value) {
    trendChart = echarts.init(trendRef.value)
    trendChart.setOption(trendOption)
  }
  if (pieRef.value) {
    pieChart = echarts.init(pieRef.value)
    pieChart.setOption(pieOption)
  }
  if (barRef.value) {
    barChart = echarts.init(barRef.value)
    barChart.setOption(barOption)
  }
  window.addEventListener('resize', handleResize)

  try {
    await store.refresh()
    await Promise.all([loadMapMarkers(), loadTrend(), loadPie(), loadBar()])
  } finally {
    loading.value = false
  }
  timer = setInterval(() => store.refresh(), 30000)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  clearInterval(timer)
  trendChart?.dispose()
  pieChart?.dispose()
  barChart?.dispose()
})

function handleResize() {
  trendChart?.resize()
  pieChart?.resize()
  barChart?.resize()
}
</script>

<template>
  <div class="dashboard">
    <!-- KPI Cards -->
    <div class="kpi-grid" v-loading="loading">
      <div
        v-for="item in kpiList"
        :key="item.key"
        class="kpi-card"
        :style="{ background: item.bg }"
      >
        <div class="kpi-icon-wrap" :style="{ background: item.color + '22' }">
          <el-icon size="28" :style="{ color: item.color }"><component :is="item.icon" /></el-icon>
        </div>
        <div class="kpi-body">
          <div class="kpi-value" :style="{ color: item.color }">
            {{ (store.kpi as any)[item.key] }}
            <span class="kpi-unit">{{ item.unit }}</span>
          </div>
          <div class="kpi-label">{{ item.label }}</div>
        </div>
        <div class="kpi-trend up">↑ 较昨日+2.3%</div>
      </div>
    </div>

    <!-- Extra KPI row -->
    <div class="extra-kpi-row">
      <div v-for="e in extraKpi" :key="e.label" class="extra-kpi-item" :style="{'--ec': e.color}">
        <div class="eqi-left">
          <el-icon size="20" :style="{color: e.color}"><component :is="e.icon" /></el-icon>
          <span class="extra-kpi-label">{{ e.label }}</span>
        </div>
        <div class="eqi-right">
          <span class="extra-kpi-val" :style="{ color: e.color }">{{ e.value() }}</span>
          <span class="extra-kpi-suffix">{{ e.suffix }}</span>
          <el-tag :type="e.up ? 'success' : 'danger'" size="small" style="margin-left:6px">
            {{ e.trend }}
          </el-tag>
        </div>
      </div>
    </div>

    <!-- Charts row -->
    <div class="charts-row">
      <!-- Trend chart -->
      <el-card shadow="hover" class="chart-card chart-wide">
        <template #header><div class="card-title">📈 近7日处理趋势</div></template>
        <div ref="trendRef" style="height:250px" />
      </el-card>
      <!-- Pie chart -->
      <el-card shadow="hover" class="chart-card">
        <template #header><div class="card-title">🗑️ 今日垃圾组成</div></template>
        <div ref="pieRef" style="height:250px" />
      </el-card>
    </div>

    <!-- GIS一张图 -->
    <el-card shadow="hover">
      <template #header>
        <div class="card-title">🗺️ 雁江区垃圾处置设施 GIS 一张图
          <span style="font-size:14px;font-weight:500;color:#8c8c8c;margin-left:12px">
            🔵 中转站 &nbsp;🔴 焚烧厂 &nbsp;🟡 满溢告警 &nbsp;🟢 正常垃圾桶 &nbsp;🔵 收运车辆
          </span>
        </div>
      </template>
      <AmapView
        :markers="mapMarkers"
        :zoom="12"
        :center="[104.6419, 30.1064]"
        height="350px"
      />
    </el-card>

    <!-- Bottom row -->
    <div class="charts-row">
      <!-- Bar chart -->
      <el-card shadow="hover" class="chart-card chart-wide">
        <template #header><div class="card-title">📊 各镇街处理量排行（吨）</div></template>
        <div ref="barRef" style="height:250px" />
      </el-card>
      <!-- Alerts -->
      <el-card shadow="hover" class="chart-card alert-card">
        <template #header><div class="card-title">🔔 实时告警</div></template>
        <div class="alert-list">
          <div
            v-for="a in store.alerts"
            :key="a.id"
            class="alert-item"
          >
            <el-tag
              :type="alertTypeMap[a.type] as any"
              size="small"
              class="alert-tag"
            >
              {{ a.type === 'error' ? '紧急' : a.type === 'warning' ? '警告' : '信息' }}
            </el-tag>
            <div class="alert-body">
              <span class="alert-content">{{ a.content }}</span>
              <span class="alert-loc">📍{{ a.location }}</span>
            </div>
            <span class="alert-time">{{ a.time }}</span>
          </div>
        </div>
      </el-card>
    </div>
  </div>
</template>

<style scoped>
.dashboard { display: flex; flex-direction: column; gap: 16px; }

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.kpi-card {
  border-radius: 12px;
  padding: 18px 20px;
  display: flex;
  align-items: center;
  gap: 14px;
  box-shadow: 0 2px 10px rgba(0,0,0,.07);
  transition: transform 0.2s, box-shadow 0.2s;
  position: relative;
  overflow: hidden;
}
.kpi-card:hover { transform: translateY(-3px); box-shadow: 0 6px 20px rgba(0,0,0,.12); }
.kpi-icon-wrap {
  width: 52px; height: 52px;
  border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.kpi-body { flex: 1; }
.kpi-trend {
  position: absolute; top: 10px; right: 12px;
  font-size: 13px; font-weight: 600;
}
.kpi-trend.up { color: #52c41a; }
.kpi-trend.down { color: #ff4d4f; }

.kpi-value { font-size: 34px; font-weight: 700; line-height: 1.2; }
.kpi-unit { font-size: 15px; font-weight: 500; margin-left: 4px; }
.kpi-label { font-size: 15px; color: #595959; margin-top: 4px; font-weight: 500; }

.extra-kpi-row {
  display: flex;
  gap: 12px;
}
.extra-kpi-item {
  flex: 1;
  background: #fff;
  border-radius: 10px;
  padding: 14px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 1px 4px rgba(0,0,0,.08);
  border-left: 4px solid var(--ec, #1677ff);
}
.eqi-left { display: flex; align-items: center; gap: 8px; }
.eqi-right { display: flex; align-items: center; gap: 4px; }
.extra-kpi-val { font-size: 26px; font-weight: 700; }
.extra-kpi-label { font-size: 15px; color: #595959; font-weight: 500; }
.extra-kpi-suffix { font-size: 14px; color: #8c8c8c; margin-left: 2px; }

.charts-row {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 16px;
}
.chart-card { display: flex; flex-direction: column; }
.chart-wide { flex: 2; }
.alert-card { flex: 1; }
.card-title {
  font-size: 16px;
  font-weight: 700;
  margin: 0;
  color: #262626;
}

.alert-card { overflow: hidden; }
.alert-list { display: flex; flex-direction: column; gap: 10px; max-height: 220px; overflow-y: auto; }
.alert-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  background: #fafafa;
  border-left: 3px solid transparent;
  transition: background 0.2s;
}
.alert-item:hover { background: #f0f2f5; }
.alert-tag { flex-shrink: 0; }
.alert-body { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.alert-content { font-size: 14px; color: #333; font-weight: 500; }
.alert-loc { font-size: 13px; color: #8c8c8c; }
.alert-time { font-size: 13px; color: #bfbfbf; white-space: nowrap; margin-left: 12px; }

:deep(.el-card__header) {
  padding: 12px 20px;
  border-bottom: 1px solid #f0f0f0;
  background: #fafafa;
}
:deep(.el-card__body) {
  padding: 20px;
  display: flex;
  flex-direction: column;
}
</style>
