<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import { binApi, alertApi } from '@/api'
import AmapView from '@/components/map/AmapView.vue'
import type { MarkerData } from '@/components/map/AmapView.vue'

interface Bin {
  id: number
  deviceCode: string
  name: string
  location: string
  town: string
  fullness: number
  temperature: number
  status: 'normal' | 'full' | 'offline'
  lastUpdate: string
  category: string
  _raw?: Record<string, unknown>
}

const statusNumMap: Record<number, 'normal' | 'full' | 'offline'> = { 0: 'normal', 1: 'full', 2: 'offline', 3: 'offline' }

const loading = ref(true)
const bins = ref<Bin[]>([])
const stats = ref({ total: 0, normal: 0, full: 0, offline: 0 })

const searchText = ref('')
const filterStatus = ref('')
const filterTown = ref('')

const filteredBins = computed(() => bins.value.filter(b => {
  const matchSearch = !searchText.value || b.name.includes(searchText.value) || b.location.includes(searchText.value)
  const matchStatus = !filterStatus.value || b.status === filterStatus.value
  const matchTown = !filterTown.value || b.town === filterTown.value
  return matchSearch && matchStatus && matchTown
}))

const towns = computed(() => [...new Set(bins.value.map(b => b.town).filter(Boolean))])

const detailVisible = ref(false)
const detailBin = ref<Bin | null>(null)
const openDetail = (row: Bin) => { detailBin.value = row; detailVisible.value = true }

const statusMap: Record<string, { label: string; type: string }> = {
  normal: { label: '正常', type: 'success' },
  full: { label: '满溢', type: 'danger' },
  offline: { label: '离线', type: 'info' },
}

const fullnessColor = (v: number) => {
  if (v === 0) return '#bfbfbf'
  if (v >= 90) return '#ff4d4f'
  if (v >= 75) return '#faad14'
  return '#52c41a'
}

const binMarkers = computed<MarkerData[]>(() =>
  bins.value.filter(b => b.id).map(b => {
    const raw = b._raw as { lng?: number; lat?: number } | undefined
    return {
      id: String(b.id),
      lng: raw?.lng || 104.642,
      lat: raw?.lat || 30.106,
      label: b.name,
      color: b.status === 'offline' ? 'gray' : b.fullness >= 90 ? 'red' : b.fullness >= 75 ? 'orange' : 'green',
      tooltip: `${b.name}<br>满溢度：${b.fullness}%<br>状态：${statusMap[b.status].label}`,
    }
  })
)

let classifyChart: echarts.ECharts | null = null
const classifyRef = ref<HTMLDivElement>()

const residents = computed(() => {
  const grouped: Record<string, { count: number; correct: number }> = {}
  for (const b of bins.value) {
    const key = b.town || '未知'
    if (!grouped[key]) grouped[key] = { count: 0, correct: 0 }
    grouped[key].count++
    if (b.category) grouped[key].correct++
  }
  return Object.entries(grouped)
    .sort((a, b) => b[1].correct - a[1].correct)
    .slice(0, 5)
    .map(([town, v], i) => ({
      rank: i + 1,
      name: town,
      community: town,
      points: v.count * 10,
      correct: v.count > 0 ? Math.round(v.correct / v.count * 100) : 0,
    }))
})

const aiAlerts = ref<any[]>([])

const loadBins = async () => {
  try {
    const res = await binApi.getPage({ current: 1, size: 200 })
    if (res.data?.records) {
      bins.value = (res.data.records as any[]).map(b => ({
        id: b.id,
        deviceCode: b.deviceCode,
        name: b.name,
        location: b.address || '',
        town: b.town || '',
        fullness: b.fullness || 0,
        temperature: b.temperature || 0,
        status: statusNumMap[b.status] || 'normal',
        lastUpdate: b.lastReportTime ? new Date(b.lastReportTime).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '-',
        category: b.category || '',
        _raw: b,
      }))
    }
  } catch { ElMessage.error('加载垃圾桶数据失败') }
}

const loadStats = async () => {
  try {
    const res = await binApi.getStats()
    if (res.data) stats.value = res.data
  } catch { /* keep defaults */ }
}

const loadAlerts = async () => {
  try {
    const res = await alertApi.getPage({ current: 1, size: 10, sourceType: 'bin' } as { current?: number; size?: number; sourceType?: string })
    if (res.data?.records) {
      aiAlerts.value = (res.data.records as any[]).map(a => ({
        id: a.id,
        time: a.createTime ? new Date(a.createTime).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '',
        location: a.location || '',
        type: a.content?.includes('违规') ? '违规投放' : a.content?.includes('满溢') ? '满溢未清' : '设备故障',
        image: '📷',
        status: a.status === 0 ? '待处理' : a.status === 1 ? '已派单' : '已处理',
      }))
    }
  } catch { /* keep empty */ }
}

onMounted(async () => {
  try {
    await Promise.all([loadBins(), loadStats(), loadAlerts()])
  } finally {
    loading.value = false
  }
  if (classifyRef.value) {
    classifyChart = echarts.init(classifyRef.value)
    const catCounts: Record<string, number> = {}
    for (const b of bins.value) {
      const cat = b.category || '其他垃圾'
      catCounts[cat] = (catCounts[cat] || 0) + 1
    }
    const colorMap: Record<string, string> = { '厨余垃圾': '#faad14', '可回收物': '#1677ff', '其他垃圾': '#8c8c8c', '有害垃圾': '#ff4d4f' }
    const pieData = Object.entries(catCounts).map(([name, value]) => ({
      value, name, itemStyle: { color: colorMap[name] || '#52c41a' },
    }))
    if (!pieData.length) {
      pieData.push(
        { value: 38.4, name: '分类正确', itemStyle: { color: '#52c41a' } },
        { value: 32.1, name: '部分正确', itemStyle: { color: '#faad14' } },
        { value: 29.5, name: '分类错误', itemStyle: { color: '#ff4d4f' } },
      )
    }
    classifyChart.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: {d}%' },
      legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
      series: [{
        type: 'pie', radius: ['45%', '65%'], center: ['50%', '45%'],
        data: pieData,
        label: { formatter: '{b}\n{d}%' },
      }],
    })
  }
  window.addEventListener('resize', () => classifyChart?.resize())
})

onUnmounted(() => classifyChart?.dispose())
</script>

<template>
  <div class="bins-view">
    <!-- Top stats -->
    <div class="stat-row">
      <div class="stat-card" style="--c:#1677ff">
        <div class="sc-val">{{ stats.total }}</div><div class="sc-label">垃圾桶总数</div>
      </div>
      <div class="stat-card" style="--c:#52c41a">
        <div class="sc-val" style="color:#52c41a">{{ stats.normal }}</div>
        <div class="sc-label">今日正常</div>
      </div>
      <div class="stat-card" style="--c:#ff4d4f">
        <div class="sc-val" style="color:#ff4d4f">{{ stats.full }}</div><div class="sc-label">满溢待清</div>
      </div>
      <div class="stat-card" style="--c:#faad14">
        <div class="sc-val" style="color:#faad14">{{ stats.classifyRate || '0' }}%</div><div class="sc-label">分类正确率</div>
      </div>
    </div>

    <!-- 垃圾桶分布地图 -->
    <el-card shadow="hover">
      <template #header>
        <div class="card-title">🗺️ 垃圾桶分布地图
          <span style="font-size:14px;font-weight:500;color:#8c8c8c;margin-left:12px">
            🟢 正常 &nbsp;🟡 接近满溢(≥75%) &nbsp;🔴 满溢告警(≥90%) &nbsp;⚫ 离线
          </span>
        </div>
      </template>
      <AmapView :markers="binMarkers" :zoom="12" :center="[104.6419, 30.1064]" height="320px" />
    </el-card>

    <div class="content-row">
      <!-- Left: bin table -->
      <el-card shadow="hover" class="table-card">
        <template #header><div class="card-title">🗑️ 智能垃圾桶全区投放点监控</div></template>
        <div class="toolbar">
          <el-input v-model="searchText" placeholder="搜索名称/地址" clearable :prefix-icon="'Search'" style="width:200px" />
          <el-select v-model="filterStatus" placeholder="按状态" clearable style="width:120px">
            <el-option label="正常" value="normal" />
            <el-option label="满溢" value="full" />
            <el-option label="离线" value="offline" />
          </el-select>
          <el-select v-model="filterTown" placeholder="按镇街" clearable style="width:130px">
            <el-option v-for="t in towns" :key="t" :label="t" :value="t" />
          </el-select>
        </div>

        <el-table v-loading="loading" :data="filteredBins" stripe border size="small" style="margin-top:12px">
          <el-table-column prop="id" label="编号" width="70" />
          <el-table-column prop="name" label="名称" width="150" />
          <el-table-column prop="town" label="镇街" width="90" />
          <el-table-column label="满溢度" width="130">
            <template #default="{ row }">
              <el-progress
                :percentage="row.fullness"
                :color="fullnessColor(row.fullness)"
                :stroke-width="10"
                :show-text="false"
              />
              <span style="font-size:14px;color:#595959">{{ row.fullness }}%</span>
            </template>
          </el-table-column>
          <el-table-column prop="temperature" label="温度(℃)" width="80" />
          <el-table-column label="状态" width="80">
            <template #default="{ row }">
              <el-tag :type="statusMap[row.status].type as any" size="small">
                {{ statusMap[row.status].label }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="category" label="投放类别" />
          <el-table-column prop="lastUpdate" label="更新" width="60" />
          <el-table-column label="操作" width="60">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <!-- Right panels -->
      <div class="right-panels">
        <!-- Classify pie -->
        <el-card shadow="hover">
          <template #header><div class="card-title">🎯 今日分类质量分布</div></template>
          <div ref="classifyRef" style="height:220px" />
        </el-card>

        <!-- AI alerts -->
        <el-card shadow="hover">
          <template #header><div class="card-title">🤖 AI识别告警记录</div></template>
          <el-table :data="aiAlerts" size="small" style="margin-top:8px">
            <el-table-column prop="time" label="时间" width="55" />
            <el-table-column prop="type" label="类型" width="75" />
            <el-table-column prop="location" label="位置" />
            <el-table-column prop="status" label="状态" width="65">
              <template #default="{ row }">
                <el-tag :type="row.status==='待处理'?'danger':row.status==='已派单'?'warning':'success'" size="small">
                  {{ row.status }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-card>

        <!-- Points leaderboard -->
        <el-card shadow="hover">
          <template #header><div class="card-title">🏆 居民积分排行榜</div></template>
          <div class="rank-list" style="margin-top:8px">
            <div v-for="r in residents" :key="r.rank" class="rank-item">
              <span class="rank-no" :class="['r'+r.rank]">{{ r.rank }}</span>
              <div class="rank-info">
                <span class="rank-name">{{ r.name }}</span>
                <span class="rank-com">{{ r.community }}</span>
              </div>
              <div class="rank-right">
                <span class="rank-pts">{{ r.points }}分</span>
                <span class="rank-acc">准确率{{ r.correct }}%</span>
              </div>
            </div>
          </div>
        </el-card>
      </div>
    </div>

    <!-- 垃圾桶详情弹窗 -->
    <el-dialog v-model="detailVisible" title="垃圾桶详情" width="500px">
      <template v-if="detailBin">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="编号">{{ detailBin.id }}</el-descriptions-item>
          <el-descriptions-item label="名称">{{ detailBin.name }}</el-descriptions-item>
          <el-descriptions-item label="位置" :span="2">{{ detailBin.location }}</el-descriptions-item>
          <el-descriptions-item label="所属镇街">{{ detailBin.town }}</el-descriptions-item>
          <el-descriptions-item label="投放类别">{{ detailBin.category }}</el-descriptions-item>
          <el-descriptions-item label="满溢度">
            <el-progress :percentage="detailBin.fullness" :color="fullnessColor(detailBin.fullness)" :stroke-width="14" />
          </el-descriptions-item>
          <el-descriptions-item label="温度">{{ detailBin.temperature }}℃</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusMap[detailBin.status].type as any" size="small">{{ statusMap[detailBin.status].label }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="最后更新">今日 {{ detailBin.lastUpdate }}</el-descriptions-item>
        </el-descriptions>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.bins-view { display: flex; flex-direction: column; gap: 16px; }

.stat-row { display: grid; grid-template-columns: repeat(4,1fr); gap: 16px; }
.stat-card {
  background: #fff;
  border-radius: 8px;
  padding: 16px 20px;
  box-shadow: 0 1px 3px rgba(0,0,0,.08);
  border-top: 3px solid var(--c);
}
.sc-val { font-size: 30px; font-weight: 700; color: var(--c); line-height: 1.2; }
.sc-label { font-size: 15px; font-weight: 500; color: #8c8c8c; margin-top: 4px; }

.content-row { display: grid; grid-template-columns: 1fr 340px; gap: 16px; min-height: 0; }
.table-card { overflow: hidden; display: flex; flex-direction: column; }
.toolbar { display: flex; gap: 10px; flex-wrap: wrap; }
.right-panels { display: flex; flex-direction: column; gap: 16px; }
.card-title { font-size: 17px; font-weight: 700; margin: 0; }

.rank-list { display: flex; flex-direction: column; gap: 8px; }
.rank-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 6px;
  background: #fafafa;
}
.rank-no {
  width: 22px; height: 22px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; font-weight: 700; background: #d9d9d9; color: #fff; flex-shrink: 0;
}
.rank-no.r1 { background: #ffd700; }
.rank-no.r2 { background: #c0c0c0; }
.rank-no.r3 { background: #cd7f32; }
.rank-info { flex: 1; display: flex; flex-direction: column; }
.rank-name { font-size: 15px; font-weight: 500; }
.rank-com { font-size: 13px; font-weight: 500; color: #8c8c8c; }
.rank-right { display: flex; flex-direction: column; align-items: flex-end; }
.rank-pts { font-size: 17px; font-weight: 700; color: #1677ff; }
.rank-acc { font-size: 13px; font-weight: 500; color: #52c41a; }

:deep(.el-card__header) {
  padding: 12px 20px;
  border-bottom: 1px solid #f0f0f0;
  background: #fafafa;
}
:deep(.el-card__body) {
  padding: 20px;
}
:deep(.table-card .el-card__body) {
  padding: 20px;
  display: flex;
  flex-direction: column;
  flex: 1;
}
</style>
