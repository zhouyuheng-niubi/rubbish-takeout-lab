<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, watch, nextTick } from 'vue'
import AMapLoader from '@amap/amap-jsapi-loader'
import { vehicleApi, kitchenApi, staffApi, binApi, stationApi, toiletApi } from '@/api/index'
import { ElMessage } from 'element-plus'

// ====================== 状态 ======================
const mapEl = ref<HTMLDivElement>()
const isFullscreen = ref(false)
const loading = ref(true)

// 图层开关
const layers = ref({
  staff: true,
  vehicles: true,
  bins: true,
  stations: true,
  toilets: true,
  kitchen: true,
})

let map: any = null
let AMap: any = null
let allMarkersGroup: any[] = []

// ====================== POI数据 ======================
// 雁江区实际坐标范围
const CENTER: [number, number] = [104.6419, 30.1064]

const staffData = ref<any[]>([])

const vehicleData = ref<any[]>([])
const kitchenEntData = ref<any[]>([])

const binData = ref<any[]>([])

const stationData = ref<any[]>([])

const toiletData = ref<any[]>([])

// 统计计算
const statsData = computed(() => {
  const onDutyStaff = staffData.value.filter(s => s.status === '在岗').length
  const onlineVehicles = vehicleData.value.filter((v: any) => v.status === 1 || v.status === '作业中').length
  const fullBins = binData.value.filter(b => b.fullness >= 90).length
  const abnormalToilets = toiletData.value.filter(t => t.status === 'warning').length
  const kitchenCount = kitchenEntData.value.length
  return {
    totalStaff: staffData.value.length, onDutyStaff,
    totalVehicles: vehicleData.value.length, onlineVehicles,
    totalBins: binData.value.length, fullBins,
    totalStations: stationData.value.length,
    totalToilets: toiletData.value.length, abnormalToilets,
    kitchenCount,
  }
})

// ====================== SVG图标工厂 ======================
const iconSvg = (type: string, color: string, fill = '#fff') => {
  const icons: Record<string, string> = {
    staff: `<circle cx="12" cy="8" r="5" fill="${fill}"/><path d="M4 22c0-5 3.5-8 8-8s8 3 8 8" fill="${fill}" opacity="0.7"/>`,
    vehicle: `<rect x="3" y="8" width="18" height="10" rx="2" fill="${fill}"/><circle cx="8" cy="20" r="2" fill="${fill}"/><circle cx="16" cy="20" r="2" fill="${fill}"/><rect x="5" y="5" width="14" height="5" rx="1" fill="${fill}" opacity="0.7"/>`,
    bin: `<rect x="5" y="6" width="14" height="16" rx="2" fill="${fill}"/><rect x="3" y="4" width="18" height="3" rx="1" fill="${fill}" opacity="0.8"/><line x1="9" y1="9" x2="9" y2="19" stroke="${color}" stroke-width="1.5"/><line x1="15" y1="9" x2="15" y2="19" stroke="${color}" stroke-width="1.5"/>`,
    station: `<rect x="4" y="10" width="16" height="12" rx="1" fill="${fill}"/><polygon points="12,2 22,10 2,10" fill="${fill}" opacity="0.8"/><rect x="9" y="14" width="6" height="8" fill="${color}" opacity="0.3"/>`,
    toilet: `<rect x="4" y="6" width="16" height="16" rx="2" fill="${fill}"/><circle cx="12" cy="14" r="4" fill="${color}" opacity="0.3"/><rect x="10" y="2" width="4" height="5" rx="1" fill="${fill}" opacity="0.8"/>`,
    kitchen: `<ellipse cx="12" cy="14" rx="9" ry="7" fill="${fill}"/><path d="M6 10 Q12 4 18 10" fill="none" stroke="${fill}" stroke-width="2" opacity="0.7"/>`,
  }
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="${color}"/>${icons[type] || ''}</svg>`
  )}`
}

// ====================== 地图初始化 & 标记管理 ======================
const clearMarkers = () => {
  allMarkersGroup.forEach(m => map?.remove(m))
  allMarkersGroup = []
}

const addMarker = (item: { lng: number; lat: number; iconType: string; color: string; tooltipHtml: string; label?: string }) => {
  if (!map || !AMap) return
  const icon = new AMap.Icon({ size: new AMap.Size(28, 28), image: iconSvg(item.iconType, item.color), imageSize: new AMap.Size(28, 28) })
  const marker = new AMap.Marker({
    position: new AMap.LngLat(item.lng, item.lat),
    icon, offset: new AMap.Pixel(-14, -14),
    label: item.label ? { content: `<div class="gis-marker-label">${item.label}</div>`, direction: 'top' } : undefined,
  })
  const info = new AMap.InfoWindow({
    content: `<div style="padding:10px 14px;font-size:13px;line-height:1.8;min-width:180px;max-width:300px">${item.tooltipHtml}</div>`,
    offset: new AMap.Pixel(0, -16), autoMove: true, closeWhenClickMap: true,
  })
  marker.on('click', () => info.open(map, marker.getPosition()))
  map.add(marker)
  allMarkersGroup.push(marker)
}

const renderAllMarkers = () => {
  if (!map || !AMap) return
  clearMarkers()

  // 人员
  if (layers.value.staff) {
    staffData.value.forEach(s => addMarker({
      lng: s.lng, lat: s.lat, iconType: 'staff',
      color: s.status === '在岗' ? '#52c41a' : '#8c8c8c',
      label: s.name,
      tooltipHtml: `<b>👷 ${s.name}</b><br/>岗位：${s.role}<br/>状态：<span style="color:${s.status === '在岗' ? '#52c41a' : '#ff4d4f'}">${s.status}</span><br/>作业区域：${s.area}`,
    }))
  }

  // 车辆
  if (layers.value.vehicles) {
    vehicleData.value.forEach((v: any) => addMarker({
      lng: v.lng || 104.640 + Math.random() * 0.03 - 0.015,
      lat: v.lat || 30.100 + Math.random() * 0.02 - 0.01,
      iconType: 'vehicle',
      color: v.status === 1 ? '#1677ff' : v.status === 2 ? '#faad14' : '#8c8c8c',
      label: v.plate,
      tooltipHtml: `<b>🚛 ${v.plate}</b><br/>类型：${v.vehicleType || '收运车'}<br/>司机：${v.driver || '--'}<br/>状态：${v.status === 1 ? '🟢 作业中' : v.status === 2 ? '🟡 待命' : '⚫ 离线'}`,
    }))
  }

  // 垃圾桶
  if (layers.value.bins) {
    binData.value.forEach(b => addMarker({
      lng: b.lng, lat: b.lat, iconType: 'bin',
      color: b.fullness >= 90 ? '#ff4d4f' : b.fullness >= 75 ? '#faad14' : b.status === 'offline' ? '#8c8c8c' : '#52c41a',
      tooltipHtml: `<b>🗑️ ${b.name}</b><br/>满溢度：<span style="color:${b.fullness >= 90 ? '#ff4d4f' : '#52c41a'};font-weight:700">${b.fullness}%</span><br/>类别：${b.category}<br/>状态：${b.status === 'offline' ? '⚫ 离线' : b.fullness >= 90 ? '🔴 满溢' : '🟢 正常'}`,
    }))
  }

  // 中转站/处理站
  if (layers.value.stations) {
    stationData.value.forEach(s => addMarker({
      lng: s.lng, lat: s.lat, iconType: 'station',
      color: '#722ed1',
      label: s.name.length > 4 ? s.name.substring(0, 4) : s.name,
      tooltipHtml: `<b>🏭 ${s.name}</b><br/>类型：${s.type}<br/>状态：🟢 ${s.status}<br/>负载率：${s.load}`,
    }))
  }

  // 公厕
  if (layers.value.toilets) {
    toiletData.value.forEach(t => addMarker({
      lng: t.lng, lat: t.lat, iconType: 'toilet',
      color: t.status === 'offline' ? '#8c8c8c' : t.status === 'warning' ? '#ff4d4f' : '#13c2c2',
      tooltipHtml: `<b>🚻 ${t.name}</b><br/>氨气：${t.odor} ppb ${t.odor > 35 ? '⚠️超标' : ''}<br/>今日客流：${t.visitors}人次<br/>纸巾余量：${t.paper}%`,
    }))
  }

  // 餐厨企业
  if (layers.value.kitchen) {
    kitchenEntData.value.forEach((k: any) => addMarker({
      lng: k.lng || 104.640 + Math.random() * 0.03,
      lat: k.lat || 30.100 + Math.random() * 0.02,
      iconType: 'kitchen',
      color: '#eb2f96',
      tooltipHtml: `<b>🍽️ ${k.name}</b><br/>类型：${k.type || '--'}<br/>联系人：${k.contactPerson || '--'}<br/>签约状态：${k.contractStatus === 1 ? '✅ 有效' : '⚫ 未签约'}`,
    }))
  }
}

watch(layers, () => nextTick(renderAllMarkers), { deep: true })

// ====================== 数据加载 ======================
const loadApiData = async () => {
  try {
    const [vRes, kRes, sRes, bRes, stRes, tRes] = await Promise.all([
      vehicleApi.getPage({ current: 1, size: 50 }),
      kitchenApi.getAllEnterprises(),
      staffApi.getPage({ page: 1, size: 200 }),
      binApi.getAll(),
      stationApi.getAll(),
      toiletApi.getAll(),
    ])
    if ((vRes as any).code === 200) vehicleData.value = (vRes as any).data?.records || []
    if ((kRes as any).code === 200) kitchenEntData.value = (kRes as any).data || []
    if ((sRes as any).code === 200 && (sRes as any).data?.records) {
      staffData.value = (sRes as any).data.records.map((s: any) => ({
        id: s.id, name: s.name, role: s.role || s.workType || '', status: s.status === 1 ? '在岗' : s.status === 2 ? '请假' : '离岗',
        lng: 104.635 + Math.random() * 0.03, lat: 30.095 + Math.random() * 0.03, area: s.address || '',
      }))
    }
    if ((bRes as any).code === 200 && (bRes as any).data) {
      binData.value = ((bRes as any).data as any[]).map((b: any) => ({
        id: b.deviceCode || b.id, name: b.name, fullness: b.fullness || 0,
        status: b.status === 0 ? 'normal' : b.status === 1 ? 'full' : 'offline',
        lng: b.lng || 104.642, lat: b.lat || 30.106, category: b.category || '',
      }))
    }
    if ((stRes as any).code === 200 && (stRes as any).data) {
      stationData.value = ((stRes as any).data as any[]).map((s: any) => ({
        id: s.code || s.id, name: s.name, type: s.type || '中转站',
        status: s.status === 0 ? '运行中' : '警告',
        lng: s.lng || 104.640, lat: s.lat || 30.105, load: '-',
      }))
    }
    if ((tRes as any).code === 200 && (tRes as any).data) {
      toiletData.value = ((tRes as any).data as any[]).map((t: any) => ({
        id: t.code || t.id, name: t.name,
        status: t.status === 0 ? 'normal' : t.status === 1 ? 'warning' : 'offline',
        odor: t.odorLevel || 0, visitors: t.todayVisitors || 0,
        lng: t.lng || 104.642, lat: t.lat || 30.106, paper: t.paperLevel || 0,
      }))
    }
  } catch { /* ignore */ }
}

// ====================== 全屏切换 ======================
const gisRoot = ref<HTMLElement>()
const toggleFullscreen = () => {
  if (!document.fullscreenElement) {
    gisRoot.value?.requestFullscreen()
    isFullscreen.value = true
  } else {
    document.exitFullscreen()
    isFullscreen.value = false
  }
}
const onFullscreenChange = () => {
  isFullscreen.value = !!document.fullscreenElement
  nextTick(() => map?.resize())
}

// ====================== 生命Maintainer期 ======================
onMounted(async () => {
  loading.value = true
  await loadApiData()
  ;(window as any)._AMapSecurityConfig = { securityJsCode: '' }
  AMap = await AMapLoader.load({
    key: 'fbb2d0fb38fa42040e3d4277ceb9ef8d',
    version: '2.0',
    plugins: ['AMap.Scale', 'AMap.ToolBar', 'AMap.InfoWindow', 'AMap.MapType'],
  })
  map = new AMap.Map(mapEl.value, {
    zoom: 13, center: CENTER,
    mapStyle: 'amap://styles/fresh', showLabel: true,
  })
  map.addControl(new AMap.Scale())
  map.addControl(new AMap.ToolBar({ position: { right: '10px', top: '10px' } }))
  map.addControl(new AMap.MapType({ defaultType: 0 }))
  renderAllMarkers()
  loading.value = false
  document.addEventListener('fullscreenchange', onFullscreenChange)
})

onUnmounted(() => {
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  map?.destroy(); map = null; AMap = null
})
</script>

<template>
  <div ref="gisRoot" class="gis-view" :class="{ 'gis-fullscreen': isFullscreen }">
    <!-- 地图容器 -->
    <div ref="mapEl" class="gis-map" />

    <!-- 悬浮标题栏 -->
    <div class="gis-header">
      <div class="gis-title">
        <span class="gis-icon">🗺️</span>
        <span>GIS 综合一张图</span>
        <span class="gis-subtitle">· 雁江区城镇垃圾处置信息化系统</span>
      </div>
      <div class="gis-header-right">
        <el-button :icon="isFullscreen ? 'CloseBold' : 'FullScreen'" circle @click="toggleFullscreen" size="small"
          :title="isFullscreen ? '退出全屏' : '全屏查看'" />
      </div>
    </div>

    <!-- 悬浮KPI统计面板 -->
    <div class="gis-kpi-bar">
      <div class="kpi-item" style="--c:#52c41a">
        <div class="kpi-val">{{ statsData.onDutyStaff }}<small>/{{ statsData.totalStaff }}</small></div>
        <div class="kpi-label">在岗人员</div>
      </div>
      <div class="kpi-item" style="--c:#1677ff">
        <div class="kpi-val">{{ statsData.onlineVehicles }}<small>/{{ statsData.totalVehicles }}</small></div>
        <div class="kpi-label">在线车辆</div>
      </div>
      <div class="kpi-item" style="--c:#ff4d4f">
        <div class="kpi-val">{{ statsData.fullBins }}<small>/{{ statsData.totalBins }}</small></div>
        <div class="kpi-label">满溢垃圾桶</div>
      </div>
      <div class="kpi-item" style="--c:#722ed1">
        <div class="kpi-val">{{ statsData.totalStations }}</div>
        <div class="kpi-label">处理设施</div>
      </div>
      <div class="kpi-item" style="--c:#13c2c2">
        <div class="kpi-val">{{ statsData.abnormalToilets }}<small>/{{ statsData.totalToilets }}</small></div>
        <div class="kpi-label">异常公厕</div>
      </div>
      <div class="kpi-item" style="--c:#eb2f96">
        <div class="kpi-val">{{ statsData.kitchenCount }}</div>
        <div class="kpi-label">餐厨企业</div>
      </div>
    </div>

    <!-- 悬浮图层控制面板 -->
    <div class="gis-layer-panel">
      <div class="panel-title">📊 图层控制</div>
      <label class="layer-switch">
        <el-switch v-model="layers.staff" size="small" active-color="#52c41a" />
        <span class="dot" style="background:#52c41a"></span> 人员 ({{ statsData.onDutyStaff }})
      </label>
      <label class="layer-switch">
        <el-switch v-model="layers.vehicles" size="small" active-color="#1677ff" />
        <span class="dot" style="background:#1677ff"></span> 车辆 ({{ statsData.totalVehicles }})
      </label>
      <label class="layer-switch">
        <el-switch v-model="layers.bins" size="small" active-color="#faad14" />
        <span class="dot" style="background:#faad14"></span> 垃圾桶 ({{ statsData.totalBins }})
      </label>
      <label class="layer-switch">
        <el-switch v-model="layers.stations" size="small" active-color="#722ed1" />
        <span class="dot" style="background:#722ed1"></span> 中转/处理站 ({{ statsData.totalStations }})
      </label>
      <label class="layer-switch">
        <el-switch v-model="layers.toilets" size="small" active-color="#13c2c2" />
        <span class="dot" style="background:#13c2c2"></span> 公厕 ({{ statsData.totalToilets }})
      </label>
      <label class="layer-switch">
        <el-switch v-model="layers.kitchen" size="small" active-color="#eb2f96" />
        <span class="dot" style="background:#eb2f96"></span> 餐厨企业 ({{ statsData.kitchenCount }})
      </label>
    </div>

    <!-- 图例 -->
    <div class="gis-legend">
      <div class="legend-title">图例</div>
      <div class="legend-row"><span class="legend-dot" style="background:#52c41a"></span> 人员在岗</div>
      <div class="legend-row"><span class="legend-dot" style="background:#1677ff"></span> 车辆作业中</div>
      <div class="legend-row"><span class="legend-dot" style="background:#ff4d4f"></span> 垃圾桶满溢</div>
      <div class="legend-row"><span class="legend-dot" style="background:#faad14"></span> 垃圾桶接近满</div>
      <div class="legend-row"><span class="legend-dot" style="background:#722ed1"></span> 处理设施</div>
      <div class="legend-row"><span class="legend-dot" style="background:#13c2c2"></span> 公厕正常</div>
      <div class="legend-row"><span class="legend-dot" style="background:#eb2f96"></span> 餐厨企业</div>
      <div class="legend-row"><span class="legend-dot" style="background:#8c8c8c"></span> 离线/停用</div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="gis-loading">
      <el-icon class="is-loading" :size="32" color="#1677ff"><Loading /></el-icon>
      <div style="margin-top:8px;color:#595959">加载地图数据中...</div>
    </div>
  </div>
</template>

<style scoped>
.gis-view {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 500px;
  overflow: hidden;
  border-radius: 8px;
  background: #f0f2f5;
}
.gis-fullscreen {
  border-radius: 0;
  background: #000;
}
.gis-map {
  width: 100%;
  height: 100%;
  position: absolute;
  inset: 0;
}

/* 标题栏 */
.gis-header {
  position: absolute;
  top: 0; left: 0; right: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 20px;
  background: linear-gradient(180deg, rgba(0,21,41,0.85), rgba(0,21,41,0));
  pointer-events: none;
}
.gis-header-right {
  pointer-events: auto;
}
.gis-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #fff;
  font-size: 20px;
  font-weight: 700;
  text-shadow: 0 1px 4px rgba(0,0,0,0.5);
}
.gis-icon { font-size: 22px; }
.gis-subtitle {
  font-size: 15px;
  font-weight: 500;
  color: #ffffffa0;
}

/* KPI统计条 */
.gis-kpi-bar {
  position: absolute;
  bottom: 16px; left: 50%;
  transform: translateX(-50%);
  z-index: 100;
  display: flex;
  gap: 8px;
  background: rgba(0, 21, 41, 0.88);
  backdrop-filter: blur(12px);
  border-radius: 12px;
  padding: 10px 20px;
  box-shadow: 0 4px 16px rgba(0,0,0,0.3);
}
.kpi-item {
  text-align: center;
  min-width: 72px;
  padding: 0 6px;
}
.kpi-val {
  font-size: 24px;
  font-weight: 700;
  color: var(--c);
  line-height: 1.2;
}
.kpi-val small {
  font-size: 14px;
  font-weight: 500;
  color: #ffffffa0;
}
.kpi-label {
  font-size: 13px;
  color: #ffffffa0;
  margin-top: 2px;
}

/* 图层面板 */
.gis-layer-panel {
  position: absolute;
  top: 60px; right: 16px;
  z-index: 100;
  background: rgba(255,255,255,0.95);
  backdrop-filter: blur(12px);
  border-radius: 10px;
  padding: 14px 16px;
  box-shadow: 0 2px 12px rgba(0,0,0,0.15);
  min-width: 180px;
}
.panel-title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 10px;
  color: #262626;
}
.layer-switch {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  font-size: 15px;
  color: #595959;
  cursor: pointer;
}
.dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  display: inline-block;
}

/* 图例 */
.gis-legend {
  position: absolute;
  bottom: 80px; right: 16px;
  z-index: 100;
  background: rgba(255,255,255,0.92);
  backdrop-filter: blur(12px);
  border-radius: 8px;
  padding: 10px 14px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.12);
  min-width: 120px;
}
.legend-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 6px;
  color: #262626;
}
.legend-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #595959;
  padding: 2px 0;
}
.legend-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  display: inline-block;
  flex-shrink: 0;
}

/* Loading */
.gis-loading {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(255,255,255,0.8);
  z-index: 200;
}
</style>

<style>
.gis-marker-label {
  background: rgba(0, 21, 41, 0.88);
  color: #fff;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 13px;
  white-space: nowrap;
  border: 1px solid rgba(22,119,255,0.5);
  box-shadow: 0 2px 6px rgba(0,0,0,0.3);
}
.amap-marker-label {
  border: none !important;
  background: transparent !important;
}
</style>
