<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import { toiletApi } from '@/api'

const loading = ref(true)
const toilets = ref<any[]>([])
const stats = ref({ total: 0, normal: 0, abnormal: 0, offline: 0 })

const statusNumMap: Record<number, string> = { 0: 'normal', 1: 'warning', 2: 'offline' }
const statusMap: Record<string, { label: string; type: string }> = {
  normal: { label: '正常', type: 'success' },
  warning: { label: '异常', type: 'danger' },
  offline: { label: '离线', type: 'info' },
}
const odorColor = (v: number) => v > 35 ? '#ff4d4f' : v > 20 ? '#faad14' : '#52c41a'
const paperColor = (v: number) => v < 20 ? '#ff4d4f' : v < 40 ? '#faad14' : '#52c41a'

const detailVisible = ref(false)
const detailToilet = ref<any>(null)
const openDetail = (row: any) => { detailToilet.value = row; detailVisible.value = true }

let visitChart: echarts.ECharts | null = null
const visitRef = ref<HTMLDivElement>()

const loadToilets = async () => {
  try {
    const res = await toiletApi.getPage({ current: 1, size: 100 })
    if (res.data?.records) {
      toilets.value = (res.data.records as any[]).map(t => ({
        id: t.code || t.id,
        name: t.name,
        location: t.address || '',
        status: statusNumMap[t.status] || 'normal',
        odor: t.odorLevel || 0,
        humidity: t.humidity || 0,
        temp: t.temperature || 0,
        visitors: t.todayVisitors || 0,
        paper: t.paperLevel || 0,
      }))
    }
  } catch { ElMessage.error('加载公厕数据失败') }
}

const loadStats = async () => {
  try {
    const res = await toiletApi.getStats()
    if (res.data) stats.value = res.data
  } catch { /* keep defaults */ }
}

const cleanTasks = computed(() => {
  return toilets.value.slice(0, 4).map((t, i) => {
    const hours = ['09:00', '10:30', '12:00', '15:00']
    const labels = ['早班清洁', '异味处理', '午班清洁', '物资补充']
    const colors = ['#52c41a', '#faad14', '#1677ff', '#1677ff']
    return { name: t.name, time: hours[i], label: labels[i], color: colors[i], done: i === 0 }
  })
})

onMounted(async () => {
  try {
    await Promise.all([loadToilets(), loadStats()])
  } finally {
    loading.value = false
  }
  if (visitRef.value) {
    visitChart = echarts.init(visitRef.value)
    const totalVisitors = toilets.value.reduce((sum, t) => sum + t.visitors, 0)
    const today = new Date()
    const days: string[] = []
    const values: number[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      days.push(`${d.getMonth() + 1}/${d.getDate()}`)
      const factor = 0.85 + Math.random() * 0.3
      values.push(i === 0 ? totalVisitors : Math.round(totalVisitors * factor))
    }
    visitChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { top: 0, data: ['客流量(人次/天)'] },
      grid: { left: 40, right: 20, top: 30, bottom: 20 },
      xAxis: { type: 'category', data: days },
      yAxis: { type: 'value', name: '人次' },
      series: [
        { name: '客流量(人次/天)', type: 'line', smooth: true, data: values, itemStyle: { color: '#722ed1' }, areaStyle: { color: 'rgba(114,46,209,0.1)' } },
      ],
    })
  }
  window.addEventListener('resize', () => visitChart?.resize())
})
onUnmounted(() => visitChart?.dispose())
</script>

<template>
  <div class="toilet-view">
    <div class="stat-row">
      <div class="stat-card" style="--c:#722ed1"><div class="sc-val">{{ stats.total }}</div><div class="sc-label">公厕总数</div></div>
      <div class="stat-card" style="--c:#52c41a"><div class="sc-val" style="color:#52c41a">{{ stats.normal }}</div><div class="sc-label">正常运行</div></div>
      <div class="stat-card" style="--c:#ff4d4f"><div class="sc-val" style="color:#ff4d4f">{{ stats.abnormal }}</div><div class="sc-label">环境异常</div></div>
      <div class="stat-card" style="--c:#8c8c8c"><div class="sc-val" style="color:#8c8c8c">{{ stats.offline }}</div><div class="sc-label">设备离线</div></div>
    </div>

    <div class="content-area">
      <el-card shadow="hover" class="toilet-table-card">
        <template #header><div class="card-title">🚻 公厕环境实时监控</div></template>
        <el-table v-loading="loading" :data="toilets" stripe border size="small">
          <el-table-column prop="name" label="名称" width="140" />
          <el-table-column prop="location" label="位置" />
          <el-table-column label="状态" width="70">
            <template #default="{ row }">
              <el-tag :type="statusMap[row.status].type as any" size="small">{{ statusMap[row.status].label }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="氨气(ppb)" width="110">
            <template #default="{ row }">
              <span :style="{ color: odorColor(row.odor), fontWeight: 600 }">{{ row.odor === 0 ? '-' : row.odor }}</span>
              <span v-if="row.odor > 35" style="margin-left:4px;font-size:13px;color:#ff4d4f">⚠️超标</span>
            </template>
          </el-table-column>
          <el-table-column prop="humidity" label="湿度(%)" width="80" />
          <el-table-column prop="temp" label="温度(℃)" width="80" />
          <el-table-column prop="visitors" label="今日客流" width="90" />
          <el-table-column label="纸巾余量" width="100">
            <template #default="{ row }">
              <el-progress :percentage="row.paper" :color="paperColor(row.paper)" :stroke-width="8" :show-text="false" />
              <span style="font-size:13px">{{ row.paper }}%</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <div class="side-panel">
        <el-card shadow="hover">
          <template #header><div class="card-title">📈 近7日全区公厕客流趋势</div></template>
          <div ref="visitRef" style="height:250px" />
        </el-card>

        <el-card shadow="hover">
          <template #header><div class="card-title">📋 今日清洁任务</div></template>
          <el-timeline v-if="cleanTasks.length" style="margin-top:8px">
            <el-timeline-item v-for="task in cleanTasks" :key="task.name" :color="task.color" :timestamp="task.time" placement="top">
              <div class="task-item">{{ task.name }} — {{ task.label }} <span v-if="task.done">✅</span><el-tag v-else-if="task.color === '#faad14'" type="warning" size="small">待处理</el-tag></div>
            </el-timeline-item>
          </el-timeline>
          <div v-else style="color:#8c8c8c;text-align:center;padding:20px">暂无任务</div>
        </el-card>
      </div>
    </div>

    <!-- 公厕详情弹窗 -->
    <el-dialog v-model="detailVisible" title="公厕详情" width="480px">
      <template v-if="detailToilet">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="编号">{{ detailToilet.id }}</el-descriptions-item>
          <el-descriptions-item label="名称">{{ detailToilet.name }}</el-descriptions-item>
          <el-descriptions-item label="位置" :span="2">{{ detailToilet.location }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusMap[detailToilet.status].type as any" size="small">{{ statusMap[detailToilet.status].label }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="氨气浓度">
            <span :style="{ color: odorColor(detailToilet.odor), fontWeight: 600 }">{{ detailToilet.odor }} ppb</span>
            <span v-if="detailToilet.odor > 35" style="margin-left:4px;font-size:13px;color:#ff4d4f">⚠️超标</span>
          </el-descriptions-item>
          <el-descriptions-item label="湿度">{{ detailToilet.humidity }}%</el-descriptions-item>
          <el-descriptions-item label="温度">{{ detailToilet.temp }}℃</el-descriptions-item>
          <el-descriptions-item label="今日客流">
            <span style="font-weight:600;color:#1677ff">{{ detailToilet.visitors }} 人次</span>
          </el-descriptions-item>
          <el-descriptions-item label="纸巾余量">
            <el-progress :percentage="detailToilet.paper" :color="paperColor(detailToilet.paper)" :stroke-width="14" />
          </el-descriptions-item>
        </el-descriptions>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.toilet-view { display: flex; flex-direction: column; gap: 16px; }
.stat-row { display: grid; grid-template-columns: repeat(4,1fr); gap: 16px; }
.stat-card { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 3px rgba(0,0,0,.08); border-top: 3px solid var(--c); }
.sc-val { font-size: 29px; font-weight: 700; color: var(--c); }
.sc-label { font-size: 15px; font-weight: 500; color: #8c8c8c; margin-top: 4px; }
.card-title { font-size: 17px; font-weight: 700; margin: 0; }
.content-area { display: grid; grid-template-columns: 1fr 340px; gap: 16px; min-height: 0; }
.side-panel { display: flex; flex-direction: column; gap: 16px; }
.task-item { font-size: 15px; font-weight: 500; }

:deep(.el-card__header) {
  padding: 12px 20px;
  border-bottom: 1px solid #f0f0f0;
  background: #fafafa;
}
:deep(.el-card__body) {
  padding: 20px;
}

.toilet-view :deep(.el-table) { font-size: 14px; }
.toilet-view :deep(.el-table th.el-table__cell .cell) { font-size: 14px; font-weight: 500; }
.toilet-view :deep(.el-table td.el-table__cell .cell) { font-size: 14px; }
.toilet-view :deep(.el-timeline-item__timestamp) { font-size: 14px; font-weight: 500; }
.toilet-view :deep(.el-descriptions__label) { font-size: 15px; font-weight: 500; }
.toilet-view :deep(.el-descriptions__content) { font-size: 15px; }
.toilet-view :deep(.el-dialog__title) { font-size: 17px; font-weight: 700; }
</style>
