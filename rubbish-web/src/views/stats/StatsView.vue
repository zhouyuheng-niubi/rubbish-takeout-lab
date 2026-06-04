<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import { dashboardApi } from '@/api'
import request from '@/api/request'

const loading = ref(true)
let monthChart: echarts.ECharts | null = null
let typeChart: echarts.ECharts | null = null
let townChart: echarts.ECharts | null = null
const monthRef = ref<HTMLDivElement>()
const typeRef = ref<HTMLDivElement>()
const townRef = ref<HTMLDivElement>()

const months = ['1月', '2月', '3月']

const detailVisible = ref(false)
const detailMonth = ref<any>(null)
const openMonthDetail = (row: any) => { detailMonth.value = row; detailVisible.value = true }

const tableData = ref([
  { month: '1月', total: 7240, recyclable: 1380, kitchen: 2890, hazard: 42, rate: 56.2, incin: 4810 },
  { month: '2月', total: 6830, recyclable: 1250, kitchen: 2730, hazard: 38, rate: 54.8, incin: 4560 },
  { month: '3月(截至16日)', total: 2481, recyclable: 445, kitchen: 980, hazard: 15, rate: 57.1, incin: 1680 },
])

const loadStats = async () => {
  try {
    const res = await request.get('/stats/monthly')
    if (Array.isArray(res.data)) {
      tableData.value = res.data
    }
  } catch { ElMessage.error('加载统计数据失败') }
}

const loadTownCompare = async () => {
  try {
    const res = await request.get('/stats/town-compare')
    if (res.data && townChart) {
      const d = res.data
      const towns = d.towns || []
      const colorMap = ['#bdd9ff', '#1677ff', '#69b1ff', '#91caff', '#40a9ff', '#096dd9']
      const keys = Object.keys(d).filter(k => k !== 'towns')
      const series = keys.map((k, i) => ({
        name: k === 'jan' ? '1月' : k === 'feb' ? '2月' : k === 'mar' ? '3月(截至)' : k,
        type: 'bar' as const,
        data: d[k],
        itemStyle: { color: colorMap[i % colorMap.length], borderRadius: [0, 4, 4, 0] },
      }))
      townChart.setOption({
        legend: { data: series.map(s => s.name) },
        yAxis: { data: towns },
        series,
      })
    }
  } catch { /* keep defaults */ }
}

onMounted(async () => {
  try {
    await loadStats()
  } finally {
    loading.value = false
  }
  if (monthRef.value) {
    monthChart = echarts.init(monthRef.value)
    monthChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { top: 0, data: ['生活垃圾处理(吨)', '可回收物(吨)', '餐厨垃圾(吨)'] },
      grid: { left: 50, right: 20, top: 40, bottom: 20 },
      xAxis: { type: 'category', data: tableData.value.map(r => r.month) },
      yAxis: { type: 'value', name: '吨' },
      series: [
        { name: '生活垃圾处理(吨)', type: 'bar', stack: 'total', barWidth: '40%', data: tableData.value.map(r => r.total), itemStyle: { color: '#1677ff', borderRadius: [0, 0, 4, 4] } },
        { name: '可回收物(吨)', type: 'bar', stack: 'total', data: tableData.value.map(r => r.recyclable), itemStyle: { color: '#52c41a' } },
        { name: '餐厨垃圾(吨)', type: 'bar', stack: 'total', data: tableData.value.map(r => r.kitchen), itemStyle: { color: '#faad14', borderRadius: [4, 4, 0, 0] } },
      ],
    })
  }
  if (typeRef.value) {
    typeChart = echarts.init(typeRef.value)
    const totalRec = tableData.value.reduce((s, r) => s + (Number(r.recyclable) || 0), 0)
    const totalIncin = tableData.value.reduce((s, r) => s + (Number(r.incin) || 0), 0)
    const totalAll = tableData.value.reduce((s, r) => s + (Number(r.total) || 0), 0)
    const landfill = Math.max(0, totalAll - totalRec - totalIncin)
    typeChart.setOption({
      tooltip: { trigger: 'item' },
      legend: { bottom: 0, itemWidth: 10, itemHeight: 10 },
      series: [{
        type: 'pie', radius: ['45%', '70%'], center: ['50%', '45%'],
        data: [
          { value: totalRec || 56.2, name: '资源化利用', itemStyle: { color: '#52c41a' } },
          { value: totalIncin || 38.4, name: '焚烧处理', itemStyle: { color: '#ff4d4f' } },
          { value: landfill || 5.4, name: '填埋处置', itemStyle: { color: '#8c8c8c' } },
        ],
        label: { formatter: '{b}\n{d}%' },
      }],
    })
  }
  if (townRef.value) {
    townChart = echarts.init(townRef.value)
    townChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { top: 0 },
      grid: { left: 70, right: 20, top: 30, bottom: 20 },
      xAxis: { type: 'value', name: '吨' },
      yAxis: { type: 'category', data: [] },
      series: [],
    })
    await loadTownCompare()
  }
  window.addEventListener('resize', handleResize)
})
onUnmounted(() => { monthChart?.dispose(); typeChart?.dispose(); townChart?.dispose() })
const handleResize = () => { monthChart?.resize(); typeChart?.resize(); townChart?.resize() }
</script>

<template>
  <div class="stats-view">
    <div class="header-bar">
      <span class="page-title">📊 数据统计中心</span>
      <div style="display:flex;gap:10px">
        <el-date-picker type="year" placeholder="选择年份" size="small" />
        <el-button type="primary" size="small" :icon="'Download'">导出报表</el-button>
        <el-button size="small" :icon="'Upload'">省级上报</el-button>
      </div>
    </div>

    <div class="charts-grid">
      <el-card shadow="hover" style="grid-column:span 2">
        <template #header>
          <div class="card-title">📅 2026年月度垃圾处理量统计</div>
        </template>
        <div ref="monthRef" style="height:250px" />
      </el-card>
      <el-card shadow="hover">
        <template #header>
          <div class="card-title">♻️ 处置方式占比（2026年至今）</div>
        </template>
        <div ref="typeRef" style="height:250px" />
      </el-card>
    </div>

    <el-card shadow="hover">
      <template #header>
        <div class="card-title">🏙️ 各镇街月度处理量对比</div>
      </template>
      <div ref="townRef" style="height:280px" />
    </el-card>

    <el-card shadow="hover">
      <template #header>
        <div class="card-title">📋 月度汇总数据表</div>
      </template>
      <el-table v-loading="loading" :data="tableData" stripe border size="small">
        <el-table-column prop="month" label="月份" width="110" />
        <el-table-column prop="total" label="总处理量(吨)" width="120" />
        <el-table-column prop="recyclable" label="可回收物(吨)" width="120" />
        <el-table-column prop="kitchen" label="餐厨垃圾(吨)" width="120" />
        <el-table-column prop="hazard" label="危险废物(吨)" width="120" />
        <el-table-column prop="incin" label="焚烧处理(吨)" width="120" />
        <el-table-column prop="rate" label="资源化率(%)" width="120" >
          <template #default="{ row }">
            <el-tag type="success" size="small">{{ row.rate }}%</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openMonthDetail(row)">查看详情</el-button>
            <el-button link size="small">下载</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- Province report panel -->
    <el-card shadow="hover">
      <template #header>
        <div class="card-title">🏛️ 省级数据上报（示例地区省垃圾分类智慧监管平台）</div>
      </template>
      <el-steps :active="2" align-center finish-status="success">
        <el-step title="数据采集" description="本地系统实时数据采集" icon="DataLine" />
        <el-step title="数据校验" description="自动校验数据完整性" icon="CircleCheck" />
        <el-step title="上报审核" description="区级责任人审核确认" icon="User" />
        <el-step title="正式上报" description="提交省级监管平台" icon="Upload" />
      </el-steps>
      <div style="margin-top:24px;display:flex;gap:12px;align-items:center;padding:16px;background:#f5f7fa;border-radius:8px;">
        <el-icon size="24" color="#faad14"><WarningFilled /></el-icon>
        <span style="font-size:14px;color:#595959">本月上报截止日期：<strong>2026-04-05</strong></span>
        <el-divider direction="vertical" />
        <span style="font-size:14px;color:#595959">上月状态：<el-tag type="success">已完成</el-tag></span>
        <el-button type="primary" style="margin-left:auto" :icon="'Upload'">一键上报本月数据</el-button>
      </div>
    </el-card>

    <!-- 月度详情弹窗 -->
    <el-dialog v-model="detailVisible" title="月度详情报告" width="500px">
      <template v-if="detailMonth">
        <el-descriptions :column="2" border size="small" title="">
          <el-descriptions-item label="月份">{{ detailMonth.month }}</el-descriptions-item>
          <el-descriptions-item label="总处理量">
            <span style="font-weight:700;color:#1677ff">{{ detailMonth.total }} 吨</span>
          </el-descriptions-item>
          <el-descriptions-item label="可回收物">{{ detailMonth.recyclable }} 吨</el-descriptions-item>
          <el-descriptions-item label="餐厨垃圾">{{ detailMonth.kitchen }} 吨</el-descriptions-item>
          <el-descriptions-item label="危险废物">{{ detailMonth.hazard }} 吨</el-descriptions-item>
          <el-descriptions-item label="焚烧处理">{{ detailMonth.incin }} 吨</el-descriptions-item>
          <el-descriptions-item label="资源化率">
            <el-tag type="success" size="small">{{ detailMonth.rate }}%</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="填埋量">
            {{ (detailMonth.total - detailMonth.recyclable - detailMonth.kitchen - detailMonth.hazard - detailMonth.incin).toFixed(0) }} 吨
          </el-descriptions-item>
        </el-descriptions>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.stats-view { display: flex; flex-direction: column; gap: 16px; }
.header-bar { display: flex; justify-content: space-between; align-items: center; }
.page-title { font-size: 20px; font-weight: 700; }
.card-title { font-size: 16px; font-weight: 700; margin: 0; }
.charts-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; }

:deep(.el-card__header) {
  padding: 12px 20px;
  border-bottom: 1px solid #f0f0f0;
  background: #fafafa;
}
:deep(.el-card__body) {
  padding: 20px;
}
</style>
