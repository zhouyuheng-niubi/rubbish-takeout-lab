<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import * as echarts from 'echarts'
import AMapLoader from '@amap/amap-jsapi-loader'
import { vehicleApi, kitchenApi, dashboardApi, incidentApi, binApi, staffApi, stationApi, toiletApi, patrolApi, envApi } from '@/api/index'

// ====================== 时钟 ======================
const now = ref(new Date())
const clockTimer = setInterval(() => now.value = new Date(), 1000)
const fmt = (d: Date) =>
  d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })

// ====================== KPI ======================
const kpis = ref([
  { label: '今日处理量', value: '0', unit: '吨', color: '#3b9eff', icon: '🗑️' },
  { label: '分类正确率', value: '0', unit: '%', color: '#52c41a', icon: '✅' },
  { label: '资源化利用率', value: '0', unit: '%', color: '#b37feb', icon: '♻️' },
  { label: '车辆在线', value: '0', unit: '辆', color: '#36cfc9', icon: '🚛' },
  { label: '碳减排', value: '0', unit: '吨CO₂', color: '#ffc53d', icon: '🌱' },
  { label: '今日工单', value: '0', unit: '件', color: '#ff7a45', icon: '📋' },
  { label: '满溢报警', value: '0', unit: '个', color: '#ff4d4f', icon: '⚠️' },
  { label: '巡查完成率', value: '89', unit: '%', color: '#36cfc9', icon: '📍' },
])

// ====================== 数据 ======================
const alerts = ref<any[]>([])
const incidents = ref<any[]>([])
const vehicleData = ref<any[]>([])
const kitchenEntData = ref<any[]>([])

// ====================== 地图 ======================
const mapRef = ref<HTMLDivElement>()
let map: any = null
let AMap: any = null
const CENTER: [number, number] = [104.6419, 30.1064]

const staffPois = ref<any[]>([])
const binPois = ref<any[]>([])
const stationPois = ref<any[]>([])
const toiletPois = ref<any[]>([])

const iconSvg = (type: string, color: string, fill = '#fff') => {
  const icons: Record<string, string> = {
    staff: `<circle cx="12" cy="8" r="5" fill="${fill}"/><path d="M4 22c0-5 3.5-8 8-8s8 3 8 8" fill="${fill}" opacity="0.7"/>`,
    vehicle: `<rect x="3" y="8" width="18" height="10" rx="2" fill="${fill}"/><circle cx="8" cy="20" r="2" fill="${fill}"/><circle cx="16" cy="20" r="2" fill="${fill}"/>`,
    bin: `<rect x="5" y="6" width="14" height="16" rx="2" fill="${fill}"/><rect x="3" y="4" width="18" height="3" rx="1" fill="${fill}" opacity="0.8"/>`,
    station: `<rect x="4" y="10" width="16" height="12" rx="1" fill="${fill}"/><polygon points="12,2 22,10 2,10" fill="${fill}" opacity="0.8"/>`,
    toilet: `<rect x="4" y="6" width="16" height="16" rx="2" fill="${fill}"/><circle cx="12" cy="14" r="4" fill="${color}" opacity="0.3"/>`,
    kitchen: `<ellipse cx="12" cy="14" rx="9" ry="7" fill="${fill}"/><path d="M6 10 Q12 4 18 10" fill="none" stroke="${fill}" stroke-width="2" opacity="0.7"/>`,
  }
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="${color}"/>${icons[type] || ''}</svg>`
  )}`
}

// 深色 InfoWindow — 使用 isCustom + 纯内联样式，彻底解决白色背景问题
const addMarker = (item: { lng: number; lat: number; iconType: string; color: string; tooltip: string; label?: string }) => {
  if (!map || !AMap) return
  const icon = new AMap.Icon({ size: new AMap.Size(28, 28), image: iconSvg(item.iconType, item.color), imageSize: new AMap.Size(28, 28) })
  const marker = new AMap.Marker({ position: new AMap.LngLat(item.lng, item.lat), icon, offset: new AMap.Pixel(-14, -14) })
  const darkContent = `<div style="background:rgba(0,14,28,0.95);border:1px solid rgba(22,119,255,0.5);border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,0.7);padding:14px 18px;font-size:13px;line-height:1.9;min-width:200px;max-width:340px;color:#ffffffd0;position:relative"><div style="position:absolute;top:8px;right:12px;cursor:pointer;color:#ffffff60;font-size:18px;font-weight:bold;line-height:1" onclick="this.parentElement.parentElement.style.display='none'">×</div>${item.tooltip}</div>`
  const info = new AMap.InfoWindow({
    isCustom: true,
    content: darkContent,
    offset: new AMap.Pixel(0, -18), autoMove: true, closeWhenClickMap: true,
  })
  marker.on('click', () => info.open(map, marker.getPosition()))
  map.add(marker)
}

const renderMapMarkers = () => {
  if (!map || !AMap) return
  staffPois.value.forEach(s => addMarker({ lng: s.lng, lat: s.lat, iconType: 'staff', color: s.status === '在岗' ? '#52c41a' : '#8c8c8c', tooltip: `<b style="color:#52c41a;font-size:14px">👷 ${s.name}</b><br/><span style="color:#ffffffb0">岗位：${s.role}</span><br/><span style="color:#ffffffb0">区域：${s.area}</span><br/><span style="color:${s.status === '在岗' ? '#52c41a' : '#ff4d4f'}">● ${s.status}</span>` }))
  vehicleData.value.forEach((v: any) => addMarker({ lng: v.lng || 104.640, lat: v.lat || 30.106, iconType: 'vehicle', color: v.status === 1 ? '#1677ff' : v.status === 2 ? '#faad14' : '#8c8c8c', tooltip: `<b style="color:#69b1ff;font-size:14px">🚛 ${v.plate}</b><br/><span style="color:#ffffffb0">类型：${v.vehicleType || '收运车'}</span><br/><span style="color:#ffffffb0">司机：${v.driver || '--'}</span><br/><span style="color:#ffffffb0">里程：${v.todayMileage}km | 收运：${v.todayWeight}吨</span><br/><span style="color:${v.status === 1 ? '#52c41a' : '#faad14'}">● ${v.status === 1 ? '作业中' : v.status === 2 ? '待命' : '离线'}</span>` }))
  binPois.value.forEach(b => addMarker({ lng: b.lng, lat: b.lat, iconType: 'bin', color: b.fullness >= 90 ? '#ff4d4f' : b.fullness >= 75 ? '#faad14' : '#52c41a', tooltip: `<b style="color:#faad14;font-size:14px">🗑️ ${b.name}</b><br/><span style="color:#ffffffb0">满溢度：</span><b style="color:${b.fullness >= 90 ? '#ff4d4f' : '#52c41a'};font-size:16px">${b.fullness}%</b>` }))
  stationPois.value.forEach(s => addMarker({ lng: s.lng, lat: s.lat, iconType: 'station', color: '#722ed1', tooltip: `<b style="color:#b37feb;font-size:14px">🏭 ${s.name}</b><br/><span style="color:#ffffffb0">类型：${s.type}</span><br/><span style="color:#ffffffb0">负载率：${s.load}</span><br/><span style="color:#52c41a">● 运行中</span>` }))
  toiletPois.value.forEach(t => addMarker({ lng: t.lng, lat: t.lat, iconType: 'toilet', color: t.odor > 35 ? '#ff4d4f' : '#13c2c2', tooltip: `<b style="color:#36cfc9;font-size:14px">🚻 ${t.name}</b><br/><span style="color:#ffffffb0">氨气浓度：${t.odor}ppb ${t.odor > 35 ? '<span style="color:#ff4d4f">⚠️超标</span>' : ''}</span><br/><span style="color:#ffffffb0">今日客流：${t.visitors}人次</span>` }))
  kitchenEntData.value.forEach((k: any) => {
    if (k.lng && k.lat) addMarker({ lng: k.lng, lat: k.lat, iconType: 'kitchen', color: '#eb2f96', tooltip: `<b style="color:#ff85c0;font-size:14px">🍽️ ${k.name}</b><br/><span style="color:#ffffffb0">类型：${k.type || '--'}</span><br/><span style="color:#ffffffb0">联系人：${k.contactPerson || '--'}</span><br/><span style="color:${k.contractStatus === 1 ? '#52c41a' : '#8c8c8c'}">● ${k.contractStatus === 1 ? '已签约' : '未签约'}</span>` })
  })
}

// ====================== ECharts ======================
let weekChart: echarts.ECharts | null = null; const weekRef = ref<HTMLDivElement>()
let typeChart: echarts.ECharts | null = null; const typeRef = ref<HTMLDivElement>()
let townChart: echarts.ECharts | null = null; const townRef = ref<HTMLDivElement>()
let vehicleChart: echarts.ECharts | null = null; const vehicleRef = ref<HTMLDivElement>()
let envChart: echarts.ECharts | null = null; const envRef = ref<HTMLDivElement>()
let progressChart: echarts.ECharts | null = null; const progressRef = ref<HTMLDivElement>()
let hourChart: echarts.ECharts | null = null; const hourRef = ref<HTMLDivElement>()

const dark = { backgroundColor: 'transparent', textStyle: { color: '#ffffffa0' } }
const dtt = { backgroundColor: 'rgba(0,21,41,0.95)', borderColor: '#1677ff60', textStyle: { color: '#fff', fontSize: 12 } }

const initCharts = () => {
  // 近7日趋势
  if (weekRef.value) {
    weekChart = echarts.init(weekRef.value)
    weekChart.setOption({ ...dark, tooltip: { trigger: 'axis', ...dtt },
      legend: { data: ['处理量(吨)', '分类率(%)'], textStyle: { color: '#ffffff60', fontSize: 11 }, top: 0 },
      grid: { left: 40, right: 35, top: 30, bottom: 20 },
      xAxis: { type: 'category', data: ['3/14', '3/15', '3/16', '3/17', '3/18', '3/19', '3/20'], axisLine: { lineStyle: { color: '#ffffff15' } }, axisLabel: { color: '#ffffff60', fontSize: 11 } },
      yAxis: [
        { type: 'value', name: '吨', nameTextStyle: { color: '#ffffff40' }, axisLabel: { color: '#ffffff60', fontSize: 11 }, splitLine: { lineStyle: { color: '#ffffff08' } } },
        { type: 'value', name: '%', min: 65, max: 85, nameTextStyle: { color: '#ffffff40' }, axisLabel: { color: '#ffffff60', fontSize: 11 }, splitLine: { show: false } },
      ],
      series: [
        { name: '处理量(吨)', type: 'bar', data: [242, 258, 249, 257, 263, 248, 257], itemStyle: { color: new echarts.graphic.LinearGradient(0,0,0,1,[{offset:0,color:'#1677ff'},{offset:1,color:'#1677ff30'}]), borderRadius: [3,3,0,0] }, barWidth: 18 },
        { name: '分类率(%)', type: 'line', smooth: true, yAxisIndex: 1, data: [76, 78, 78.3, 79.1, 79.6, 78.8, 79.6], itemStyle: { color: '#52c41a' }, lineStyle: { width: 2.5 }, symbol: 'circle', symbolSize: 7 },
      ],
    })
  }
  // 垃圾组成
  if (typeRef.value) {
    typeChart = echarts.init(typeRef.value)
    typeChart.setOption({ ...dark, tooltip: { trigger: 'item', ...dtt },
      series: [{ type: 'pie', radius: ['45%', '72%'], center: ['50%', '55%'],
        data: [
          { value: 38.4, name: '厨余垃圾', itemStyle: { color: '#faad14' } },
          { value: 19.0, name: '可回收物', itemStyle: { color: '#1677ff' } },
          { value: 33.2, name: '其他垃圾', itemStyle: { color: '#595959' } },
          { value: 9.4, name: '有害垃圾', itemStyle: { color: '#ff4d4f' } },
        ],
        label: { color: '#ffffffa0', fontSize: 12, formatter: '{b}\n{d}%' },
      }],
    })
  }
  // 镇街排名
  if (townRef.value) {
    townChart = echarts.init(townRef.value)
    townChart.setOption({ ...dark, tooltip: { trigger: 'axis', ...dtt },
      grid: { left: 65, right: 20, top: 8, bottom: 18 },
      xAxis: { type: 'value', axisLabel: { color: '#ffffff60', fontSize: 11 }, splitLine: { lineStyle: { color: '#ffffff08' } } },
      yAxis: { type: 'category', data: ['松涛镇', '东峰镇', '临江镇', '丰裕镇', '莲花街道', '资城街道', '雁江镇'], axisLabel: { color: '#ffffffa0', fontSize: 12 } },
      series: [{ type: 'bar', data: [19.7, 24.1, 28.9, 35.6, 41.2, 46.8, 52.3], itemStyle: { color: new echarts.graphic.LinearGradient(0,0,1,0,[{offset:0,color:'#003a75'},{offset:1,color:'#1677ff'}]), borderRadius: [0,4,4,0] }, barWidth: 14 }],
    })
  }
  // 车辆状态
  if (vehicleRef.value) {
    vehicleChart = echarts.init(vehicleRef.value)
    vehicleChart.setOption({ ...dark,
      series: [{ type: 'pie', radius: ['55%', '78%'], center: ['50%', '50%'],
        data: [
          { value: 42, name: '作业中', itemStyle: { color: '#52c41a' } },
          { value: 5, name: '待命', itemStyle: { color: '#faad14' } },
          { value: 3, name: '离线', itemStyle: { color: '#434343' } },
        ],
        label: { show: false }, emphasis: { label: { show: true, color: '#fff', fontSize: 13, fontWeight: 700 } },
      }],
    })
  }
  // 渗滤液
  if (envRef.value) {
    envChart = echarts.init(envRef.value)
    envChart.setOption({ ...dark, tooltip: { trigger: 'axis', ...dtt },
      grid: { left: 35, right: 30, top: 25, bottom: 20 },
      legend: { data: ['COD(mg/L)', 'pH值'], textStyle: { color: '#ffffff50', fontSize: 10 }, top: 0 },
      xAxis: { type: 'category', data: ['00:00','03:00','06:00','09:00','12:00','15:00'], axisLabel: { color: '#ffffff50', fontSize: 10 }, axisLine: { lineStyle: { color: '#ffffff15' } } },
      yAxis: [
        { type: 'value', axisLabel: { color: '#ffffff50', fontSize: 10 }, splitLine: { lineStyle: { color: '#ffffff08' } } },
        { type: 'value', min: 6, max: 8, axisLabel: { color: '#ffffff50', fontSize: 10 }, splitLine: { show: false } },
      ],
      series: [
        { name: 'COD(mg/L)', type: 'line', smooth: true, data: [850, 810, 880, 1020, 1050, 970], itemStyle: { color: '#ff4d4f' }, areaStyle: { color: 'rgba(255,77,79,0.1)' }, lineStyle: { width: 2 } },
        { name: 'pH值', type: 'line', smooth: true, yAxisIndex: 1, data: [7.2, 7.2, 7.0, 6.7, 6.6, 7.0], itemStyle: { color: '#36cfc9' }, lineStyle: { width: 2 } },
      ],
    })
  }
  // 收运完成率
  if (progressRef.value) {
    progressChart = echarts.init(progressRef.value)
    progressChart.setOption({ ...dark,
      series: [{
        type: 'gauge', startAngle: 200, endAngle: -20, min: 0, max: 100, center: ['50%', '65%'], radius: '92%',
        progress: { show: true, width: 14, itemStyle: { color: new echarts.graphic.LinearGradient(0,0,1,0,[{offset:0,color:'#1677ff'},{offset:1,color:'#52c41a'}]) } },
        pointer: { show: false }, axisLine: { lineStyle: { width: 14, color: [[1, '#ffffff10']] } },
        axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false },
        detail: { valueAnimation: true, fontSize: 28, fontWeight: 700, color: '#52c41a', formatter: '{value}%', offsetCenter: [0, '5%'] },
        title: { fontSize: 12, color: '#ffffff60', offsetCenter: [0, '35%'] },
        data: [{ value: 76, name: '今日收运完成率' }],
      }],
    })
  }
  // 24小时处理量趋势
  if (hourRef.value) {
    hourChart = echarts.init(hourRef.value)
    hourChart.setOption({ ...dark, tooltip: { trigger: 'axis', ...dtt },
      grid: { left: 35, right: 10, top: 10, bottom: 20 },
      xAxis: { type: 'category', data: ['0','2','4','6','8','10','12','14','16','18','20','22'], axisLabel: { color: '#ffffff50', fontSize: 10 }, axisLine: { lineStyle: { color: '#ffffff15' } } },
      yAxis: { type: 'value', axisLabel: { color: '#ffffff50', fontSize: 10 }, splitLine: { lineStyle: { color: '#ffffff08' } } },
      series: [{ type: 'line', smooth: true, data: [2.1,1.5,0.8,3.2,18.5,22.0,25.8,24.0,22.5,20.8,15.2,8.5], areaStyle: { color: new echarts.graphic.LinearGradient(0,0,0,1,[{offset:0,color:'rgba(22,119,255,0.3)'},{offset:1,color:'rgba(22,119,255,0)'}]) }, itemStyle: { color: '#3b9eff' }, lineStyle: { width: 2 } }],
    })
  }
}

const updateCharts = async () => {
  try {
    const trendRes: any = await dashboardApi.getTrend()
    if (trendRes.code === 200 && trendRes.data) {
      const d = trendRes.data
      const dates = d.dates || d.map?.((i: any) => i.date) || []
      const processed = d.processed || d.map?.((i: any) => i.processed) || []
      const classifyRate = d.classifyRate || d.map?.((i: any) => i.classifyRate) || []
      if (weekChart && dates.length) {
        weekChart.setOption({
          xAxis: { data: dates.map((s: string) => s.length > 5 ? s.substring(5) : s) },
          series: [
            { data: processed },
            { data: classifyRate },
          ],
        })
      }
    }
  } catch { /**/ }

  try {
    const townRes: any = await dashboardApi.getTownRank()
    if (townRes.code === 200 && townRes.data) {
      const names = townRes.data.map((t: any) => t.name || t.town)
      const values = townRes.data.map((t: any) => t.value || t.amount || t.weight)
      if (townChart && names.length) {
        townChart.setOption({
          yAxis: { data: names },
          series: [{ data: values }],
        })
      }
    }
  } catch { /**/ }

  // Vehicle chart from loaded vehicleData
  if (vehicleChart && vehicleData.value.length) {
    const working = vehicleData.value.filter((v: any) => v.status === 2).length
    const standby = vehicleData.value.filter((v: any) => v.status === 1).length
    const offline = vehicleData.value.filter((v: any) => v.status === 0).length
    vehicleChart.setOption({
      series: [{
        data: [
          { value: working, name: '作业中', itemStyle: { color: '#52c41a' } },
          { value: standby, name: '待命', itemStyle: { color: '#faad14' } },
          { value: offline, name: '离线', itemStyle: { color: '#434343' } },
        ],
      }],
    })
  }

  // Env chart — try real data from envApi
  try {
    const envRes: any = await envApi.getData()
    if ((envRes as any).code === 200 && (envRes as any).data) {
      const d = (envRes as any).data
      const times = d.times || d.map?.((i: any) => i.time) || []
      const cod = d.cod || d.map?.((i: any) => i.cod) || []
      const ph = d.ph || d.map?.((i: any) => i.ph) || []
      if (envChart && times.length) {
        envChart.setOption({
          xAxis: { data: times },
          series: [{ data: cod }, { data: ph }],
        })
      }
    }
  } catch { /**/ }

  // Progress gauge — use vehicle collection progress as proxy
  if (progressChart && vehicleData.value.length) {
    const totalWeight = vehicleData.value.reduce((s: number, v: any) => s + (v.todayWeight || 0), 0)
    const target = 257.9
    const pct = Math.min(100, Math.round((totalWeight / target) * 100))
    progressChart.setOption({ series: [{ data: [{ value: pct, name: '今日收运完成率' }] }] })
  }
}

// ====================== 数据加载 ======================
const loadData = async () => {
  try {
    const [vRes, kRes, dRes, iRes] = await Promise.all([
      vehicleApi.getPage({ current: 1, size: 50 }),
      kitchenApi.getAllEnterprises(),
      dashboardApi.getKpi(),
      incidentApi.getStats(),
    ])
    if ((vRes as any).code === 200) vehicleData.value = (vRes as any).data?.records || []
    if ((kRes as any).code === 200) kitchenEntData.value = (kRes as any).data || []
    if ((dRes as any).code === 200) {
      const d = (dRes as any).data
      kpis.value[0].value = String(d.dailyProcessed || 257.9)
      kpis.value[1].value = String(d.classifyRate || 79.6)
      kpis.value[2].value = String(d.recycleRate || 56.2)
      kpis.value[4].value = String(d.carbonReduction || 12.4)
    }
    if ((iRes as any).code === 200) kpis.value[5].value = String((iRes as any).data.total || 0)
    kpis.value[3].value = `${vehicleData.value.filter((v: any) => v.status === 1 || v.status === 2).length}/${vehicleData.value.length || 50}`
  } catch { /* silent */ }

  // 巡查完成率 — from patrol points if available
  try {
    const ptRes: any = await patrolApi.getPatrolPoints({})
    if (ptRes.code === 200 && ptRes.data?.length) {
      const total = ptRes.data.length
      const done = ptRes.data.filter((p: any) => p.lastPatrolTime).length
      kpis.value[7].value = total > 0 ? String(Math.round((done / total) * 100)) : '0'
    }
  } catch { /**/ }

  // 告警
  try {
    const aRes: any = await dashboardApi.getAlerts()
    if (aRes.code === 200 && aRes.data?.length) {
      alerts.value = aRes.data.slice(0, 8).map((a: any) => ({ type: a.alertType === 'error' ? '🔴' : '🟡', msg: a.content, time: a.createTime?.substring(11, 16) || '--' }))
    }
  } catch { /**/ }

  // 工单
  try {
    const pRes: any = await incidentApi.getPage({ current: 1, size: 6 })
    if (pRes.code === 200) incidents.value = pRes.data?.records?.slice(0, 6) || []
  } catch { /**/ }

  try {
    const [sRes, bRes, stRes, tRes] = await Promise.all([
      staffApi.getPage({ page: 1, size: 200 }),
      binApi.getAll(),
      stationApi.getAll(),
      toiletApi.getAll(),
    ])
    if ((sRes as any).code === 200 && (sRes as any).data?.records) {
      staffPois.value = (sRes as any).data.records.map((s: any) => ({
        name: s.name, role: s.role || s.workType || '', status: s.status === 1 ? '在岗' : '离岗',
        lng: 104.635 + Math.random() * 0.03, lat: 30.095 + Math.random() * 0.03, area: s.address || '',
      }))
    }
    if ((bRes as any).code === 200 && (bRes as any).data) {
      binPois.value = ((bRes as any).data as any[]).filter((b: any) => b.lat && b.lng).map((b: any) => ({
        name: b.name, fullness: b.fullness || 0, lng: b.lng, lat: b.lat,
      }))
    }
    if ((stRes as any).code === 200 && (stRes as any).data) {
      stationPois.value = ((stRes as any).data as any[]).filter((s: any) => s.lat && s.lng).map((s: any) => ({
        name: s.name, type: s.type || '中转站', load: '-', lng: s.lng, lat: s.lat,
      }))
    }
    if ((tRes as any).code === 200 && (tRes as any).data) {
      toiletPois.value = ((tRes as any).data as any[]).filter((t: any) => t.lat && t.lng).map((t: any) => ({
        name: t.name, odor: t.odorLevel || 0, visitors: t.todayVisitors || 0, lng: t.lng, lat: t.lat,
      }))
    }
  } catch { /* partial load ok */ }

  kpis.value[6].value = String(binPois.value.filter(b => b.fullness >= 90).length)
}

// ====================== 生命Maintainer期 ======================
onMounted(async () => {
  await loadData()
  ;(window as any)._AMapSecurityConfig = { securityJsCode: '' }
  try {
    AMap = await AMapLoader.load({ key: 'fbb2d0fb38fa42040e3d4277ceb9ef8d', version: '2.0', plugins: ['AMap.Scale', 'AMap.InfoWindow'] })
    map = new AMap.Map(mapRef.value, { zoom: 12.5, center: CENTER, mapStyle: 'amap://styles/dark', showLabel: true })
    map.addControl(new AMap.Scale())
    renderMapMarkers()
  } catch (e) { console.warn('AMap load error', e) }
  await nextTick()
  initCharts()
  updateCharts()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  clearInterval(clockTimer)
  window.removeEventListener('resize', handleResize)
  weekChart?.dispose(); typeChart?.dispose(); townChart?.dispose()
  vehicleChart?.dispose(); envChart?.dispose(); progressChart?.dispose()
  hourChart?.dispose(); map?.destroy(); map = null; AMap = null
})
const handleResize = () => { weekChart?.resize(); typeChart?.resize(); townChart?.resize(); vehicleChart?.resize(); envChart?.resize(); progressChart?.resize(); hourChart?.resize(); map?.resize() }

const statusMap: Record<number, { text: string; color: string }> = { 0: { text: '待分配', color: '#8c8c8c' }, 1: { text: '处理中', color: '#faad14' }, 2: { text: '待审核', color: '#1677ff' }, 3: { text: '已关闭', color: '#52c41a' } }

const scrollData = computed(() => {
  const items: { text: string; time: string }[] = []
  const now = new Date().toTimeString().substring(0, 5)
  vehicleData.value.slice(0, 3).forEach(v => {
    items.push({ text: `${v.plate} ${v.status === 2 ? '正在作业中' : '待命'} 里程${v.todayMileage}km`, time: now })
  })
  binPois.value.filter(b => b.fullness >= 75).slice(0, 2).forEach(b => {
    items.push({ text: `${b.name} 满溢度${b.fullness}%`, time: now })
  })
  toiletPois.value.filter(t => t.odor > 35).slice(0, 1).forEach(t => {
    items.push({ text: `${t.name} 氨气浓度${t.odor}ppb 超标`, time: now })
  })
  if (items.length === 0) {
    items.push({ text: '系统运行正常，暂无异常动态', time: now })
  }
  return items
})
</script>

<template>
  <div class="bigscreen">
    <!-- ========== Header ========== -->
    <header class="bs-header">
      <div class="bs-header-left">
        <span class="bs-tag">智慧环卫</span>
        <span class="bs-tag">数字政务</span>
        <span class="bs-tag tag-live">● LIVE</span>
      </div>
      <div class="bs-title">
        <div class="title-deco-left"></div>
        <h1>资阳市雁江区城镇垃圾处置体系建设信息化系统</h1>
        <div class="title-deco-right"></div>
      </div>
      <div class="bs-subtitle">实时监控大屏 · 综合数据驾驶舱</div>
      <div class="bs-header-right">
        <div class="bs-time">{{ fmt(now) }}</div>
      </div>
    </header>

    <!-- ========== KPI Row ========== -->
    <div class="kpi-row">
      <div v-for="k in kpis" :key="k.label" class="bs-kpi">
        <div class="bs-kpi-icon">{{ k.icon }}</div>
        <div>
          <div class="bs-kpi-val" :style="{ color: k.color }">{{ k.value }}<span class="bs-kpi-unit">{{ k.unit }}</span></div>
          <div class="bs-kpi-label">{{ k.label }}</div>
        </div>
      </div>
    </div>

    <!-- ========== 信息滚动条 ========== -->
    <div class="bs-scroll-bar">
      <span class="scroll-tag">📡 实时动态</span>
      <div class="scroll-track">
        <div class="scroll-content">
          <span v-for="(s, i) in scrollData" :key="i" class="scroll-item">
            <span class="scroll-time">{{ s.time }}</span> {{ s.text }}
          </span>
          <span v-for="(s, i) in scrollData" :key="'d'+i" class="scroll-item">
            <span class="scroll-time">{{ s.time }}</span> {{ s.text }}
          </span>
        </div>
      </div>
    </div>

    <!-- ========== Main 3-Column Layout ========== -->
    <div class="bs-main">
      <!-- LEFT -->
      <div class="bs-col">
        <div class="bs-card flex1">
          <div class="bs-card-title"><span class="ct-icon">📊</span>各镇街处理量排名（吨/日）</div>
          <div ref="townRef" class="chart-fill" />
        </div>
        <div class="bs-card flex1">
          <div class="bs-card-title"><span class="ct-icon">📈</span>近7日处理趋势</div>
          <div ref="weekRef" class="chart-fill" />
        </div>
        <div class="bs-card flex1">
          <div class="bs-card-title"><span class="ct-icon">🌡️</span>渗滤液处理实时监测</div>
          <div ref="envRef" class="chart-fill" />
        </div>
      </div>

      <!-- CENTER: GIS Map -->
      <div class="bs-center">
        <div class="bs-map-card">
          <div class="bs-map-header">
            <span class="bs-map-title">🗺️ GIS 综合态势一张图</span>
            <div class="bs-map-legend">
              <span><i class="legend-dot" style="background:#52c41a"></i>人员</span>
              <span><i class="legend-dot" style="background:#1677ff"></i>车辆</span>
              <span><i class="legend-dot" style="background:#faad14"></i>垃圾桶</span>
              <span><i class="legend-dot" style="background:#722ed1"></i>处理站</span>
              <span><i class="legend-dot" style="background:#13c2c2"></i>公厕</span>
              <span><i class="legend-dot" style="background:#eb2f96"></i>餐厨</span>
            </div>
          </div>
          <div ref="mapRef" class="bs-map" />
          <div class="bs-map-stats">
            <div class="map-stat"><span class="ms-val" style="color:#52c41a">{{ staffPois.filter(s => s.status === '在岗').length }}</span><span class="ms-label">在岗人员</span></div>
            <div class="map-stat"><span class="ms-val" style="color:#3b9eff">{{ vehicleData.filter((v: any) => v.status === 1 || v.status === 2).length }}</span><span class="ms-label">在线车辆</span></div>
            <div class="map-stat"><span class="ms-val" style="color:#ff4d4f">{{ binPois.filter(b => b.fullness >= 90).length }}</span><span class="ms-label">满溢报警</span></div>
            <div class="map-stat"><span class="ms-val" style="color:#b37feb">{{ stationPois.length }}</span><span class="ms-label">处理设施</span></div>
            <div class="map-stat"><span class="ms-val" style="color:#36cfc9">{{ toiletPois.length }}</span><span class="ms-label">智慧公厕</span></div>
            <div class="map-stat"><span class="ms-val" style="color:#ff85c0">{{ kitchenEntData.length }}</span><span class="ms-label">餐厨企业</span></div>
          </div>
        </div>
      </div>

      <!-- RIGHT -->
      <div class="bs-col">
        <div class="bs-card flex1">
          <div class="bs-card-title"><span class="ct-icon">📋</span>工单实时动态</div>
          <div class="bs-incidents">
            <template v-if="incidents.length">
              <div v-for="(inc, i) in incidents" :key="i" class="bs-inc-row">
                <span class="inc-no">{{ inc.incidentNo?.substring(4) || '--' }}</span>
                <span class="inc-title">{{ inc.title }}</span>
                <span class="inc-status" :style="{ background: (statusMap[inc.status]?.color || '#8c8c8c') + '30', color: statusMap[inc.status]?.color || '#8c8c8c' }">{{ statusMap[inc.status]?.text || '未知' }}</span>
              </div>
            </template>
            <div v-else class="bs-empty">暂无工单</div>
          </div>
        </div>
        <div class="bs-card bs-card-row flex1">
          <div class="bs-half">
            <div class="bs-card-title"><span class="ct-icon">🗑️</span>垃圾组成</div>
            <div ref="typeRef" class="chart-fill" />
          </div>
          <div class="bs-divider"></div>
          <div class="bs-half">
            <div class="bs-card-title"><span class="ct-icon">🚛</span>车辆状态</div>
            <div ref="vehicleRef" style="height:100px" />
            <div class="vehicle-legend">
              <span><i class="vl-dot" style="background:#52c41a"></i>作业 {{ vehicleData.filter((v: any) => v.status === 2).length }}</span>
              <span><i class="vl-dot" style="background:#faad14"></i>待命 {{ vehicleData.filter((v: any) => v.status === 1).length }}</span>
              <span><i class="vl-dot" style="background:#434343"></i>离线 {{ vehicleData.filter((v: any) => v.status === 0).length }}</span>
            </div>
          </div>
        </div>
        <div class="bs-card bs-card-row flex1">
          <div class="bs-half">
            <div class="bs-card-title"><span class="ct-icon">🎯</span>收运完成率</div>
            <div ref="progressRef" class="chart-fill" />
          </div>
          <div class="bs-divider"></div>
          <div class="bs-half">
            <div class="bs-card-title"><span class="ct-icon">🔔</span>实时告警</div>
            <div class="bs-alerts-list">
              <template v-if="alerts.length">
                <div v-for="(a, i) in alerts.slice(0, 5)" :key="i" class="bs-alert-row">
                  <span class="alert-icon">{{ a.type }}</span>
                  <span class="alert-msg">{{ a.msg }}</span>
                  <span class="alert-time">{{ a.time }}</span>
                </div>
              </template>
              <div v-else class="bs-empty">暂无告警</div>
            </div>
          </div>
        </div>
        <div class="bs-card flex07">
          <div class="bs-card-title"><span class="ct-icon">⏱️</span>今日24小时处理量曲线</div>
          <div ref="hourRef" class="chart-fill" />
        </div>
      </div>
    </div>

    <!-- ========== Footer ========== -->
    <footer class="bs-footer">
      资阳市雁江区城市管理局 · 城镇垃圾处置体系建设信息化系统 · 数据实时更新
    </footer>
  </div>
</template>

<style scoped>
.bigscreen {
  min-height: 100vh; background: #000a16; color: #fff;
  display: flex; flex-direction: column;
  font-family: 'Noto Sans SC', -apple-system, sans-serif;
  background-image:
    radial-gradient(ellipse at 15% 50%, rgba(22,119,255,0.07) 0%, transparent 55%),
    radial-gradient(ellipse at 85% 30%, rgba(114,46,209,0.06) 0%, transparent 50%),
    radial-gradient(ellipse at 50% 90%, rgba(22,119,255,0.04) 0%, transparent 40%);
}

/* ========== Header ========== */
.bs-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 30px 6px;
  background: linear-gradient(90deg, rgba(0,21,41,0.95), rgba(0,60,120,0.6), rgba(0,21,41,0.95));
  border-bottom: 2px solid; border-image: linear-gradient(90deg, transparent, #1677ff, transparent) 1;
  position: relative;
}
.bs-header-left { flex: 1; display: flex; gap: 6px; align-items: center; }
.bs-header-right { flex: 1; display: flex; justify-content: flex-end; align-items: center; }
.bs-tag { background: rgba(22,119,255,0.15); border: 1px solid #1677ff30; color: #69b1ff; padding: 3px 12px; border-radius: 20px; font-size: 14px; font-weight: 500; }
.tag-live { background: rgba(255,77,79,0.15); border-color: #ff4d4f40; color: #ff4d4f; animation: pulse-live 2s infinite; }
@keyframes pulse-live { 0%,100% { opacity: 1; } 50% { opacity: 0.4; } }

.bs-title {
  display: flex; align-items: center; justify-content: center; gap: 20px;
}
.bs-title h1 {
  font-size: 32px; font-weight: 700; letter-spacing: 4px; margin: 0;
  background: linear-gradient(90deg, #69b1ff 0%, #ffffff 30%, #ffffff 70%, #69b1ff 100%);
  -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  text-shadow: none; filter: drop-shadow(0 0 20px rgba(22,119,255,0.3));
}
.title-deco-left, .title-deco-right {
  width: 80px; height: 2px;
  background: linear-gradient(90deg, transparent, #1677ff);
}
.title-deco-right { background: linear-gradient(90deg, #1677ff, transparent); }
.bs-subtitle {
  position: absolute; bottom: 2px; left: 50%; transform: translateX(-50%);
  font-size: 14px; font-weight: 500; color: #ffffff35; letter-spacing: 3px;
}
.bs-time { font-size: 20px; color: #69b1ff; font-variant-numeric: tabular-nums; font-weight: 600; }

/* ========== KPI ========== */
.kpi-row {
  display: grid; grid-template-columns: repeat(8, 1fr); gap: 10px;
  padding: 10px 20px; background: rgba(0,21,41,0.35);
}
.bs-kpi {
  display: flex; align-items: center; gap: 10px; padding: 8px 12px;
  background: rgba(22,119,255,0.06); border: 1px solid #1677ff18; border-radius: 8px;
  transition: all 0.3s;
}
.bs-kpi:hover { background: rgba(22,119,255,0.12); border-color: #1677ff40; }
.bs-kpi-icon { font-size: 26px; }
.bs-kpi-val { font-size: 26px; font-weight: 700; line-height: 1.2; }
.bs-kpi-unit { font-size: 13px; font-weight: 500; margin-left: 2px; opacity: 0.5; }
.bs-kpi-label { font-size: 14px; font-weight: 500; color: #ffffff50; }

/* ========== Scroll Bar ========== */
.bs-scroll-bar {
  display: flex; align-items: center; padding: 0 20px; height: 28px;
  background: rgba(22,119,255,0.06); border-bottom: 1px solid #ffffff08; overflow: hidden;
}
.scroll-tag { color: #69b1ff; font-size: 14px; font-weight: 600; flex-shrink: 0; margin-right: 14px; }
.scroll-track { flex: 1; overflow: hidden; position: relative; }
.scroll-content { display: flex; gap: 50px; animation: scroll-left 40s linear infinite; white-space: nowrap; }
@keyframes scroll-left { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
.scroll-item { color: #ffffff70; font-size: 14px; font-weight: 500; }
.scroll-time { color: #1677ff; margin-right: 6px; }

/* ========== Main ========== */
.bs-main {
  flex: 1; display: grid;
  grid-template-columns: 320px 1fr 340px;
  gap: 10px; padding: 10px 16px; min-height: 0;
}
.bs-col { display: flex; flex-direction: column; gap: 8px; min-height: 0; }
.bs-center { display: flex; min-height: 0; }

/* ========== Cards ========== */
.bs-card {
  background: rgba(0,21,41,0.7); border: 1px solid #1677ff20;
  border-radius: 8px; padding: 12px 14px; backdrop-filter: blur(6px);
  display: flex; flex-direction: column;
}
.flex1 { flex: 1; }
.flex07 { flex: 0.7; }
.chart-fill { flex: 1; min-height: 0; }
.bs-card-title {
  font-size: 17px; font-weight: 700; color: #69b1ff;
  margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px solid #ffffff0a;
  display: flex; align-items: center; gap: 4px;
}
.ct-icon { font-size: 15px; }

.bs-card-row { flex-direction: row; gap: 0; }
.bs-half { flex: 1; display: flex; flex-direction: column; padding: 0 4px; }
.bs-divider { width: 1px; background: #ffffff0a; margin: 0 4px; flex-shrink: 0; }

/* ========== Map ========== */
.bs-map-card {
  flex: 1; display: flex; flex-direction: column;
  background: rgba(0,14,28,0.8); border: 1px solid #1677ff30;
  border-radius: 10px; overflow: hidden; position: relative;
}
.bs-map-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 16px; background: rgba(0,21,41,0.85);
  border-bottom: 1px solid #1677ff20; z-index: 10;
}
.bs-map-title { font-size: 17px; font-weight: 700; color: #69b1ff; }
.bs-map-legend { display: flex; gap: 12px; font-size: 14px; font-weight: 500; color: #ffffff70; }
.legend-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 4px; vertical-align: middle; }
.bs-map { flex: 1; min-height: 300px; }
.bs-map-stats {
  position: absolute; bottom: 12px; left: 12px; right: 12px; z-index: 10;
  display: flex; gap: 6px; justify-content: center;
}
.map-stat {
  background: rgba(0,14,28,0.88); backdrop-filter: blur(10px);
  border: 1px solid #1677ff30; border-radius: 8px; padding: 8px 12px;
  text-align: center; min-width: 70px;
}
.ms-val { font-size: 26px; font-weight: 700; display: block; line-height: 1.2; }
.ms-label { font-size: 12px; font-weight: 500; color: #ffffff50; }

/* ========== Incidents ========== */
.bs-incidents { display: flex; flex-direction: column; gap: 5px; flex: 1; overflow: hidden; }
.bs-inc-row { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 500; padding: 6px 8px; background: rgba(255,255,255,0.03); border-radius: 4px; }
.inc-no { color: #ffffff40; flex-shrink: 0; font-variant-numeric: tabular-nums; font-size: 13px; font-weight: 500; }
.inc-title { flex: 1; color: #ffffffc0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.inc-status { flex-shrink: 0; font-size: 13px; font-weight: 600; padding: 1px 8px; border-radius: 10px; }

/* ========== Alerts ========== */
.bs-alerts-list { display: flex; flex-direction: column; gap: 4px; flex: 1; overflow: hidden; }
.bs-alert-row { display: flex; align-items: flex-start; gap: 5px; font-size: 13px; font-weight: 500; padding: 4px 6px; background: rgba(255,255,255,0.03); border-radius: 3px; line-height: 1.5; }
.alert-icon { flex-shrink: 0; }
.alert-msg { flex: 1; color: #ffffffa0; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; font-weight: 500; }
.alert-time { color: #ffffff40; flex-shrink: 0; font-size: 12px; font-weight: 500; }

/* ========== Empty state ========== */
.bs-empty { flex: 1; display: flex; align-items: center; justify-content: center; color: #ffffff30; font-size: 15px; font-weight: 500; }

/* ========== Vehicle legend ========== */
.vehicle-legend { display: flex; gap: 10px; font-size: 13px; font-weight: 500; color: #ffffff70; justify-content: center; padding-top: 4px; }
.vl-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 4px; vertical-align: middle; }

/* ========== Footer ========== */
.bs-footer {
  text-align: center; padding: 8px; font-size: 14px; font-weight: 500; color: #ffffff20;
  border-top: 1px solid #ffffff08; background: rgba(0,0,0,0.3);
  letter-spacing: 2px;
}
</style>

<!-- 关键：全局样式覆盖AMap InfoWindow为深色 -->
<style>
.amap-info-content {
  background: rgba(0, 14, 28, 0.95) !important;
  border: 1px solid rgba(22, 119, 255, 0.5) !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.6) !important;
  padding: 0 !important;
}
.bs-info-win {
  padding: 12px 16px;
  font-size: 15px;
  font-weight: 500;
  line-height: 1.8;
  min-width: 180px;
  max-width: 320px;
  color: #ffffffd0;
}
.amap-info-close {
  color: #ffffff60 !important;
  font-size: 18px !important;
  right: 8px !important;
  top: 8px !important;
}
.amap-info-sharp { display: none !important; }
</style>
