<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import AmapView from '@/components/map/AmapView.vue'
import { vehicleApi, taskApi } from '@/api/index'

interface Vehicle {
  id: number
  deviceCode?: string
  plate: string
  vehicleType: string
  driver: string
  phone: string
  town: string
  status: number // 0-离线 1-待命 2-作业中
  todayMileage: number
  todayWeight: number
  fuelLevel: number
  lat: number
  lng: number
  updateTime: string
}

const vehicles = ref<Vehicle[]>([])

const tasks = ref<any[]>([])

const statusColorMap: Record<number, string> = {
  0: 'info', 1: 'warning', 2: 'success'
}

// ---- 车辆地图标记 ----
const vehicleMarkers = computed(() =>
  vehicles.value
    .filter(v => v.status !== 0) // 隐藏离线车辆
    .map(v => ({
      id: v.id,
      lng: v.lng || 104.642,
      lat: v.lat || 30.106,
      label: v.plate,
      color: v.status === 1 ? 'green' : 'orange',
      tooltip: `${v.plate} ${v.vehicleType}<br>驾驶员：${v.driver}<br>今日里程：${v.todayMileage}km<br>收运量：${v.todayWeight}吨`,
    }))
)
const statusLabelMap: Record<number, string> = {
  0: '离线', 1: '待命', 2: '作业中'
}

// Route mileage chart
let mileageChart: echarts.ECharts | null = null
const mileageRef = ref<HTMLDivElement>()

const loadData = async () => {
  try {
    const vRes: any = await vehicleApi.getAll()
    if (vRes.code === 200) {
      vehicles.value = vRes.data
      updateChart()
      
      stats.value.total = vehicles.value.length
      stats.value.online = vehicles.value.filter(v => v.status === 2).length
      stats.value.idle = vehicles.value.filter(v => v.status === 1).length
      stats.value.offline = vehicles.value.filter(v => v.status === 0).length
    }
  } catch (e) {
    ElMessage.error('加载车辆数据失败')
  }

  try {
    const tRes: any = await taskApi.getPage({ current: 1, size: 50 })
    if (tRes.code === 200) {
      tasks.value = tRes.data.records
    }
  } catch (e) {
    ElMessage.error('加载任务数据失败')
  }
}

const updateChart = () => {
  if (mileageChart && mileageRef.value) {
    mileageChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { top: 0, data: ['行驶里程(km)', '收运重量(吨)'] },
      grid: { left: 40, right: 40, top: 30, bottom: 20 },
      xAxis: { type: 'category', data: vehicles.value.filter(v => v.status !== 0).map(v => v.plate) },
      yAxis: [
        { type: 'value', name: 'km', max: 100 },
        { type: 'value', name: '吨', max: 12 },
      ],
      series: [
        { name: '行驶里程(km)', type: 'bar', data: vehicles.value.filter(v => v.status !== 0).map(v => v.todayMileage), itemStyle: { color: '#1677ff', borderRadius: [4,4,0,0] } },
        { name: '收运重量(吨)', type: 'line', smooth: true, yAxisIndex: 1, data: vehicles.value.filter(v => v.status !== 0).map(v => v.todayWeight), itemStyle: { color: '#52c41a' } },
      ],
    })
  }
}

onMounted(() => {
  if (mileageRef.value) {
    mileageChart = echarts.init(mileageRef.value)
    ro = new ResizeObserver(() => {
      if (mileageChart) mileageChart.resize()
    })
    ro.observe(mileageRef.value)
  }
  loadData()
  timer = setInterval(loadData, 30000)
})
onUnmounted(() => {
  mileageChart?.dispose()
  if (ro) ro.disconnect()
  if (timer) clearInterval(timer)
})

const stats = ref({ total: 0, online: 0, idle: 0, offline: 0 })
let timer: any = null
let ro: ResizeObserver | null = null

const taskStatusMap: Record<number, { text: string; type: string }> = { 
  2: { text: '已完成', type: 'success' }, 
  1: { text: '进行中', type: 'primary' }, 
  0: { text: '待派单', type: 'warning' } 
}

const handleAction = (action: string, row?: any) => {
  ElMessage.info(`[${action}] 功能建设中，敬请期待`)
}
</script>

<template>
  <div class="vehicles-view">
    <!-- Top stats -->
    <div class="stat-row">
      <div class="stat-card" style="--c:#1677ff"><div class="sc-val">{{ stats.total }}</div><div class="sc-label">车辆总数</div></div>
      <div class="stat-card" style="--c:#52c41a"><div class="sc-val" style="color:#52c41a">{{ stats.online }}</div><div class="sc-label">在线作业</div></div>
      <div class="stat-card" style="--c:#faad14"><div class="sc-val" style="color:#faad14">{{ stats.idle }}</div><div class="sc-label">待命车辆</div></div>
      <div class="stat-card" style="--c:#ff4d4f"><div class="sc-val" style="color:#ff4d4f">{{ stats.offline }}</div><div class="sc-label">离线车辆</div></div>
    </div>

    <!-- 车辆实时位置地图 -->
    <el-card shadow="hover">
      <template #header>
        <div class="card-title">🗺️ 车辆实时位置
          <span style="font-size:14px;font-weight:500;color:#8c8c8c;margin-left:12px">
            🟢 作业中 &nbsp;🟡 待命 &nbsp;（离线车辆不显示）
          </span>
        </div>
      </template>
      <AmapView :markers="vehicleMarkers" :zoom="12" :center="[104.6419, 30.1064]" height="320px" />
    </el-card>

    <div class="main-content">
      <!-- Vehicle table -->
      <el-card shadow="hover">
        <template #header><div class="card-title">🚛 车辆实时状态</div></template>
        <el-table :data="vehicles" stripe border size="small">
          <el-table-column prop="plate" label="车牌" width="100" />
          <el-table-column prop="vehicleType" label="类型" width="80" />
          <el-table-column prop="driver" label="司机" width="80" />
          <el-table-column prop="town" label="作业区域" width="90" />
          <el-table-column label="状态" width="80">
            <template #default="{ row }">
              <el-tag :type="statusColorMap[row.status] as any" size="small">{{ statusLabelMap[row.status] }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="todayMileage" label="今日里程(km)" width="115" />
          <el-table-column prop="todayWeight" label="收运量(吨)" width="100" />
          <el-table-column label="油量" width="110">
            <template #default="{ row }">
              <el-progress
                :percentage="row.fuelLevel || 0"
                :color="(row.fuelLevel || 0) < 30 ? '#ff4d4f' : '#52c41a'"
                :stroke-width="8"
                :show-text="false"
              />
              <span style="font-size:13px;color:#595959">{{ row.fuelLevel || 0 }}%</span>
            </template>
          </el-table-column>
          <el-table-column prop="updateTime" label="更新" min-width="90" show-overflow-tooltip>
            <template #default="{ row }">
              {{ row.updateTime ? row.updateTime.substring(11, 16) : '' }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="100">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="handleAction('轨迹回放', row)">轨迹</el-button>
              <el-button link type="warning" size="small" @click="handleAction('派单调度', row)">派单</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <!-- Mileage chart -->
      <el-card shadow="hover" style="margin-top:16px">
        <template #header><div class="card-title">📊 今日车辆作业数据</div></template>
        <div ref="mileageRef" style="height:250px" />
      </el-card>

      <!-- Task board -->
      <el-card shadow="hover" style="margin-top:16px">
        <template #header><div class="card-title">📋 作业任务看板</div></template>
        <el-table :data="tasks" stripe border size="small">
          <el-table-column prop="taskNo" label="任务号" width="100" />
          <el-table-column prop="vehiclePlate" label="分配车辆" width="100" />
          <el-table-column prop="taskType" label="任务类型" width="90" />
          <el-table-column prop="routeName" label="收运路线" show-overflow-tooltip />
          <el-table-column prop="scheduledTime" label="计划执行" width="80" />
          <el-table-column prop="startTime" label="实际开始" width="80" />
          <el-table-column label="任务进度" width="120">
            <template #default="{ row }">
              <el-progress :percentage="row.progress || 0" :stroke-width="8" :show-text="true" style="font-size:13px" />
            </template>
          </el-table-column>
          <el-table-column label="调度状态" width="80">
            <template #default="{ row }">
              <el-tag v-if="taskStatusMap[row.status]" :type="taskStatusMap[row.status].type as any" size="small">{{ taskStatusMap[row.status].text }}</el-tag>
              <el-tag v-else type="info" size="small">未知状态</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="监控" width="80">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="handleAction('任务跟踪', row)">跟踪</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </div>
  </div>
</template>

<style scoped>
.vehicles-view { display: flex; flex-direction: column; gap: 16px; }
.stat-row { display: grid; grid-template-columns: repeat(4,1fr); gap: 16px; }
.stat-card { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 3px rgba(0,0,0,.08); border-top: 3px solid var(--c); }
.sc-val { font-size: 29px; font-weight: 700; color: var(--c); }
.sc-label { font-size: 15px; font-weight: 500; color: #8c8c8c; margin-top: 4px; }
.card-title { font-size: 17px; font-weight: 700; margin: 0; }

/* Override inline legend subtitle (12px → 14px, 400 → 500) */
.vehicles-view :deep(.card-title span) {
  font-size: 14px !important;
  font-weight: 500 !important;
}

.vehicles-view :deep(.el-table .el-table__cell) {
  font-size: 14px;
}
.vehicles-view :deep(.el-table th.el-table__cell) {
  font-weight: 500;
}
.vehicles-view :deep(.el-table td .cell span) {
  font-size: 13px !important;
}
.vehicles-view :deep(.el-table td .cell .el-button > span) {
  font-size: 14px !important;
}
.vehicles-view :deep(.el-progress__text) {
  font-size: 13px !important;
  font-weight: 500;
}
.vehicles-view :deep(.el-button.is-link.el-button--small) {
  font-size: 14px;
  font-weight: 500;
}

:deep(.el-card__header) {
  padding: 12px 20px;
  border-bottom: 1px solid #f0f0f0;
  background: #fafafa;
}
:deep(.el-card__body) {
  padding: 20px;
}
</style>
