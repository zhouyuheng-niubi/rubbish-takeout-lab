<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { stationApi, toiletApi, binApi, cameraApi } from '@/api'

interface Facility {
  id: string; name: string; type: string; address: string; town: string
  status: string; manager: string; phone: string; createDate: string
  lat?: number; lng?: number; extra?: string
}

const loading = ref(true)
const activeTab = ref('station')
const searchText = ref('')

const facilities = ref<Facility[]>([])

const tabs = [
  { key: 'station', label: '🏭 中转/压缩站', filter: '中转站' },
  { key: 'collect', label: '📦 收集点', filter: '收集点' },
  { key: 'incin', label: '🔥 焚烧/处理厂', filter: ['焚烧厂', '处理厂'] },
  { key: 'rest', label: '🏠 休息室', filter: '休息室' },
  { key: 'parking', label: '🅿️ 停车场', filter: '停车场' },
  { key: 'bin', label: '🗑️ 垃圾桶', filter: '垃圾桶' },
]

const filteredFacilities = computed(() => {
  const tab = tabs.find(t => t.key === activeTab.value)
  const typeFilter = tab?.filter
  return facilities.value.filter(f => {
    const matchType = Array.isArray(typeFilter) ? typeFilter.includes(f.type) : f.type === typeFilter
    const matchSearch = !searchText.value || f.name.includes(searchText.value) || f.address.includes(searchText.value)
    return matchType && matchSearch
  })
})

const facilityStats = computed(() => ({
  total: facilities.value.length,
  station: facilities.value.filter(f => f.type === '中转站').length,
  collect: facilities.value.filter(f => f.type === '收集点').length,
  factory: facilities.value.filter(f => f.type === '焚烧厂' || f.type === '处理厂').length,
  bins: facilities.value.filter(f => f.type === '垃圾桶').length || 0,
}))

const detailVisible = ref(false)
const detailItem = ref<Facility | null>(null)
const openDetail = (row: Facility) => { detailItem.value = row; detailVisible.value = true }

const loadFacilities = async () => {
  const all: Facility[] = []
  try {
    const stRes = await stationApi.getAll()
    if (stRes.data) {
      for (const s of stRes.data as any[]) {
        const tp = s.type === '末端处置' ? '焚烧厂' : '中转站'
        all.push({
          id: s.code || String(s.id), name: s.name, type: tp,
          address: s.address || '', town: '', status: s.status === 0 ? '运行中' : '警告',
          manager: '', phone: '', createDate: '',
          lat: s.lat, lng: s.lng, extra: `日处理能力${s.dailyCapacity || '-'}吨`,
        })
      }
    }
  } catch { /* partial load ok */ }

  try {
    const tRes = await toiletApi.getAll()
    if (tRes.data) {
      for (const t of tRes.data as any[]) {
        all.push({
          id: t.code || String(t.id), name: t.name, type: '收集点',
          address: t.address || '', town: t.town || '', status: t.status === 0 ? '正常' : '异常',
          manager: '', phone: '', createDate: '',
          lat: t.lat, lng: t.lng, extra: `智慧公厕`,
        })
      }
    }
  } catch { /* partial load ok */ }

  try {
    const bRes = await binApi.getStats()
    if (bRes.data) {
      all.push({
        id: 'BINS', name: '智能四分类桶组(全区)', type: '垃圾桶',
        address: '全区分布', town: '全区', status: '正常',
        manager: '--', phone: '--', createDate: '',
        extra: `共计 ${(bRes.data as any).total || 0} 组，含智能称重和满溢检测`,
      })
    }
  } catch { /* partial load ok */ }

  // Static entries that have no specific backend
  all.push(
    { id: 'F008', name: '雁江渗滤液处理站', type: '处理厂', address: '雁江南郊', town: '雁江镇', status: '运行中', manager: '吴涛', phone: '10000000000', createDate: '2018-10-01', extra: '日处理渗滤液300m³' },
    { id: 'F009', name: '雁江大道环卫休息室', type: '休息室', address: '雁江大道南段公园旁', town: '雁江镇', status: '正常', manager: '王美', phone: '10000000000', createDate: '2021-06-01', extra: '含饮水、休憩、充电设施' },
    { id: 'F010', name: '东城新区休息室', type: '休息室', address: '东城大道环卫工人之家', town: '莲花街道', status: '正常', manager: '李芳', phone: '10000000000', createDate: '2022-01-15', extra: '含微波炉、空调' },
    { id: 'F011', name: '雁江环卫停车场', type: '停车场', address: '雁江南路环卫基地', town: '雁江镇', status: '运行中', manager: '张强', phone: '10000000000', createDate: '2019-04-01', extra: '可停放50辆环卫车辆' },
  )

  facilities.value = all
}

onMounted(async () => {
  try {
    await loadFacilities()
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="facility-view">
    <div class="page-header">
      <span class="page-title">🏗️ 设施管理</span>
      <div style="display:flex;gap:12px;align-items:center">
        <el-tag type="primary" effect="dark">总设施：{{ facilityStats.total }}处</el-tag>
        <el-tag>中转站：{{ facilityStats.station }}</el-tag>
        <el-tag type="success">收集点：{{ facilityStats.collect }}</el-tag>
        <el-tag type="warning">处理设施：{{ facilityStats.factory }}</el-tag>
        <el-tag type="info">垃圾桶组：{{ facilityStats.bins }}</el-tag>
      </div>
    </div>

    <el-card shadow="hover">
      <el-tabs v-model="activeTab" type="border-card">
        <el-tab-pane v-for="tab in tabs" :key="tab.key" :name="tab.key" :label="tab.label">
          <div class="toolbar">
            <el-input v-model="searchText" placeholder="搜索设施名称/地址" clearable style="width:260px" />
            <el-button type="primary" size="small" icon="Plus">新增设施</el-button>
          </div>
          <el-table v-loading="loading" :data="filteredFacilities" stripe border size="small" style="margin-top:12px;">
            <el-table-column prop="id" label="编号" width="70" />
            <el-table-column prop="name" label="名称" min-width="160" />
            <el-table-column prop="address" label="地址" min-width="160" />
            <el-table-column prop="town" label="镇街" width="90" />
            <el-table-column label="状态" width="90" align="center">
              <template #default="{ row }">
                <el-tag :type="row.status === '运行中' || row.status === '正常' ? 'success' : 'info'" size="small">{{ row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="manager" label="管理人" width="80" />
            <el-table-column prop="createDate" label="建成日期" width="100" />
            <el-table-column label="操作" width="120" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
                <el-button link type="warning" size="small" disabled>编辑</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <!-- 详情弹窗 -->
    <el-dialog v-model="detailVisible" title="设施详情" width="520px">
      <template v-if="detailItem">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="编号">{{ detailItem.id }}</el-descriptions-item>
          <el-descriptions-item label="类型">{{ detailItem.type }}</el-descriptions-item>
          <el-descriptions-item label="名称" :span="2">{{ detailItem.name }}</el-descriptions-item>
          <el-descriptions-item label="地址" :span="2">{{ detailItem.address }}</el-descriptions-item>
          <el-descriptions-item label="所属镇街">{{ detailItem.town }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="detailItem.status === '运行中' || detailItem.status === '正常' ? 'success' : 'info'" size="small">{{ detailItem.status }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="管理人">{{ detailItem.manager }}</el-descriptions-item>
          <el-descriptions-item label="联系电话">{{ detailItem.phone }}</el-descriptions-item>
          <el-descriptions-item label="建成日期">{{ detailItem.createDate }}</el-descriptions-item>
          <el-descriptions-item label="备注" :span="2">{{ detailItem.extra }}</el-descriptions-item>
        </el-descriptions>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.facility-view { display: flex; flex-direction: column; gap: 16px; }
.page-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
.page-title { font-size: 20px; font-weight: 700; }
.toolbar { display: flex; gap: 10px; align-items: center; }
</style>
