<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import * as echarts from 'echarts'
import { sewageApi } from '@/api/index'

// ---------- 数据 ----------
interface SewageRecord {
  id: number; inflowRate: number; outflowRate: number; dailyInflow: number; dailyOutflow: number
  cod: number; bod: number; ss: number; ph: number; nh3n: number; temperature: number; recordedAt: string
}
interface Equipment {
  id: number; name: string; equipNo: string; type: string; status: number
  ratedPower: number; currentPower: number; runHours: number; totalRunHours: number
  lastMaintenanceDate: string; nextMaintenanceDate: string
}

const stats = ref<any>({})
const trend = ref<SewageRecord[]>([])
const equipments = ref<Equipment[]>([])
const loading = ref(false)

const statusMap: Record<number, { text: string; type: string; icon: string }> = {
  0: { text: '停机', type: 'info', icon: '⏸️' },
  1: { text: '运行中', type: 'success', icon: '🟢' },
  2: { text: '故障', type: 'danger', icon: '🔴' },
  3: { text: '维保中', type: 'warning', icon: '🔧' },
}

const loadStats = async () => {
  try {
    const res: any = await sewageApi.getStats()
    if (res.code === 200) stats.value = res.data
  } catch { ElMessage.error('加载统计数据失败') }
}

const loadTrend = async () => {
  loading.value = true
  try {
    const res: any = await sewageApi.getTrend(24)
    if (res.code === 200) { trend.value = res.data; await nextTick(); renderCharts() }
  } catch { ElMessage.error('加载趋势数据失败') } finally { loading.value = false }
}

const loadEquipments = async () => {
  try {
    const res: any = await sewageApi.getEquipments()
    if (res.code === 200) equipments.value = res.data
  } catch { ElMessage.error('加载设备数据失败') }
}

// ---------- ECharts ----------
const flowChartRef = ref<HTMLElement>()
const qualityChartRef = ref<HTMLElement>()
let flowChart: echarts.ECharts | null = null
let qualityChart: echarts.ECharts | null = null
let resizeObserver: ResizeObserver | null = null

const renderCharts = () => {
  if (!flowChartRef.value || !qualityChartRef.value || trend.value.length === 0) return

  const times = trend.value.map(r => r.recordedAt?.substring(11, 16) || '')

  // 进出水量趋势图
  if (!flowChart) flowChart = echarts.init(flowChartRef.value)
  flowChart.setOption({
    title: { text: '进/出水量趋势 (m³/h)', left: 'center', textStyle: { fontSize: 14 } },
    tooltip: { trigger: 'axis' },
    legend: { data: ['进水量', '出水量'], bottom: 0 },
    grid: { top: 40, bottom: 40, left: 50, right: 20 },
    xAxis: { type: 'category', data: times, axisLabel: { fontSize: 10 } },
    yAxis: { type: 'value', name: 'm³/h' },
    series: [
      { name: '进水量', type: 'line', smooth: true, data: trend.value.map(r => r.inflowRate), areaStyle: { opacity: 0.15 }, lineStyle: { width: 2 }, itemStyle: { color: '#1677ff' } },
      { name: '出水量', type: 'line', smooth: true, data: trend.value.map(r => r.outflowRate), areaStyle: { opacity: 0.15 }, lineStyle: { width: 2 }, itemStyle: { color: '#52c41a' } },
    ]
  })

  // 水质指标趋势图
  if (!qualityChart) qualityChart = echarts.init(qualityChartRef.value)
  qualityChart.setOption({
    title: { text: '水质指标趋势', left: 'center', textStyle: { fontSize: 14 } },
    tooltip: { trigger: 'axis' },
    legend: { data: ['COD', 'BOD', 'SS', 'NH₃-N'], bottom: 0 },
    grid: { top: 40, bottom: 40, left: 50, right: 20 },
    xAxis: { type: 'category', data: times, axisLabel: { fontSize: 10 } },
    yAxis: { type: 'value', name: 'mg/L' },
    series: [
      { name: 'COD', type: 'line', smooth: true, data: trend.value.map(r => r.cod), lineStyle: { width: 2 }, itemStyle: { color: '#ff4d4f' } },
      { name: 'BOD', type: 'line', smooth: true, data: trend.value.map(r => r.bod), lineStyle: { width: 2 }, itemStyle: { color: '#faad14' } },
      { name: 'SS', type: 'line', smooth: true, data: trend.value.map(r => r.ss), lineStyle: { width: 2 }, itemStyle: { color: '#722ed1' } },
      { name: 'NH₃-N', type: 'line', smooth: true, data: trend.value.map(r => r.nh3n), lineStyle: { width: 2 }, itemStyle: { color: '#13c2c2' } },
    ]
  })
}

onMounted(() => {
  loadStats()
  loadTrend()
  loadEquipments()

  resizeObserver = new ResizeObserver(() => {
    flowChart?.resize()
    qualityChart?.resize()
  })
  if (flowChartRef.value) resizeObserver.observe(flowChartRef.value)
  if (qualityChartRef.value) resizeObserver.observe(qualityChartRef.value)
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  flowChart?.dispose()
  qualityChart?.dispose()
})
</script>

<template>
  <div class="sewage-view">
    <div class="page-header">
      <span class="page-title">💧 污水管理系统（渗滤液监管）</span>
      <div class="header-actions">
        <el-tag type="success" effect="dark" size="large">🏭 雁江渗滤液处理站</el-tag>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="stat-row">
      <div class="stat-card" style="--c:#1677ff">
        <div class="sc-val" style="color:#1677ff">{{ stats.latestInflow?.toFixed(1) || '--' }} <small>m³/h</small></div>
        <div class="sc-label">当前进水速率</div>
      </div>
      <div class="stat-card" style="--c:#52c41a">
        <div class="sc-val" style="color:#52c41a">{{ stats.latestOutflow?.toFixed(1) || '--' }} <small>m³/h</small></div>
        <div class="sc-label">当前出水速率</div>
      </div>
      <div class="stat-card" style="--c:#faad14">
        <div class="sc-val" style="color:#faad14">{{ stats.dailyInflow?.toFixed(0) || '--' }} <small>m³</small></div>
        <div class="sc-label">今日累计进水</div>
      </div>
      <div class="stat-card" style="--c:#13c2c2">
        <div class="sc-val" style="color:#13c2c2">{{ stats.latestCod?.toFixed(0) || '--' }} <small>mg/L</small></div>
        <div class="sc-label">当前 COD</div>
      </div>
      <div class="stat-card" style="--c:#722ed1">
        <div class="sc-val" style="color:#722ed1">{{ stats.latestPh?.toFixed(1) || '--' }}</div>
        <div class="sc-label">当前 pH 值</div>
      </div>
      <div class="stat-card" style="--c:#eb2f96">
        <div class="sc-val" style="color:#eb2f96">{{ stats.runningEquipments || 0 }}/{{ stats.totalEquipments || 0 }}</div>
        <div class="sc-label">运行设备/总设备</div>
      </div>
    </div>

    <!-- Charts Row -->
    <div class="chart-row">
      <div class="app-card chart-card">
        <div ref="flowChartRef" style="width:100%; height:280px"></div>
      </div>
      <div class="app-card chart-card">
        <div ref="qualityChartRef" style="width:100%; height:280px"></div>
      </div>
    </div>

    <!-- 处理工艺流程 -->
    <div class="app-card" style="margin-top:2px">
      <div class="card-title" style="margin-bottom:16px">🔄 渗滤液处理工艺流程</div>
      <el-steps :active="6" align-center>
        <el-step title="格栅拦截" description="去除大颗粒悬浮物" />
        <el-step title="调节均质" description="调节水量水质波动" />
        <el-step title="厌氧处理" description="UASB厌氧分解有机物" />
        <el-step title="MBR膜处理" description="好氧生物+膜过滤" />
        <el-step title="纳滤/反渗透" description="深度脱盐脱色" />
        <el-step title="消毒排放" description="紫外线消毒合格排放" />
      </el-steps>
    </div>

    <!-- 设备状态 -->
    <div class="app-card" style="margin-top:2px">
      <div class="card-title" style="margin-bottom:12px">⚙️ 处理设备运行状态</div>
      <el-table :data="equipments" stripe border size="small" row-key="id">
        <el-table-column prop="name" label="设备名称" min-width="150" />
        <el-table-column prop="equipNo" label="设备编号" width="90" />
        <el-table-column prop="type" label="类型" width="80" />
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="statusMap[row.status]" :type="statusMap[row.status].type as any" size="small">
              {{ statusMap[row.status].icon }} {{ statusMap[row.status].text }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="功率(kW)" width="120" align="center">
          <template #default="{ row }">
            <span :style="{ color: row.currentPower > 0 ? '#52c41a' : '#bbb' }">{{ row.currentPower }}</span>
            <span style="color:#8c8c8c"> / {{ row.ratedPower }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="runHours" label="今日运行(h)" width="110" align="center" />
        <el-table-column prop="totalRunHours" label="累计(h)" width="90" align="center" />
        <el-table-column prop="lastMaintenanceDate" label="上次维保" width="110" />
        <el-table-column prop="nextMaintenanceDate" label="下次维保" width="110" />
      </el-table>
    </div>
  </div>
</template>

<style scoped>
.sewage-view { display: flex; flex-direction: column; gap: 16px; height: 100%; }
.page-header { display: flex; justify-content: space-between; align-items: center; }
.page-title { font-size: 20px; font-weight: 700; }
.header-actions { display: flex; gap: 8px; }
.stat-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; }
.stat-card { background: #fff; border-radius: 8px; padding: 14px 18px; box-shadow: 0 1px 3px rgba(0,0,0,.08); border-top: 3px solid var(--c); }
.sc-val { font-size: 26px; font-weight: 700; line-height: 1.1; margin-bottom: 6px; }
.sc-val small { font-size: 14px; font-weight: 500; color: #8c8c8c; }
.sc-label { font-size: 14px; color: #8c8c8c; }
.chart-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.chart-card { padding: 16px; }
.app-card { background: #fff; border-radius: 8px; padding: 16px; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
.card-title { font-size: 16px; font-weight: 700; }
</style>
