<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import AMapLoader from '@amap/amap-jsapi-loader'

export interface MarkerData {
  id: string | number
  lat: number
  lng: number
  label?: string
  color?: string   // 'red' | 'green' | 'orange' | 'blue' | 'gray'
  tooltip?: string
  onClick?: (id: string | number) => void
}

const props = withDefaults(defineProps<{
  height?: string
  zoom?: number
  center?: [number, number]   // [lng, lat]
  markers?: MarkerData[]
  showTraffic?: boolean
}>(), {
  height: '400px',
  zoom: 13,
  center: () => [104.6419, 30.1064],
  markers: () => [],
  showTraffic: false,
})

const mapContainer = ref<HTMLDivElement>()
let map: any = null
let mapMarkers: any[] = []
let AMapRef: any = null  // 缓存 AMap 避免重复加载

// 用 SVG 内联圆点替代已废弃的图片图标
const colorHexMap: Record<string, string> = {
  red:    '#ff4d4f',
  green:  '#52c41a',
  blue:   '#1677ff',
  orange: '#faad14',
  gray:   '#8c8c8c',
}

function makeSvgIcon(color: string): string {
  const hex = colorHexMap[color] || colorHexMap.blue
  // SVG 地图定位针
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="34" viewBox="0 0 24 34">
    <path d="M12 0C5.373 0 0 5.373 0 12c0 9 12 22 12 22s12-13 12-22C24 5.373 18.627 0 12 0z"
      fill="${hex}" stroke="white" stroke-width="2"/>
    <circle cx="12" cy="12" r="4" fill="white"/>
  </svg>`
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg)
}

const addMarkers = (AMap: any) => {
  mapMarkers.forEach(m => map.remove(m))
  mapMarkers = []

  props.markers.forEach(item => {
    const icon = new AMap.Icon({
      size: new AMap.Size(24, 34),
      image: makeSvgIcon(item.color || 'blue'),
      imageSize: new AMap.Size(24, 34),
    })

    const marker = new AMap.Marker({
      position: new AMap.LngLat(item.lng, item.lat),
      icon,
      title: item.label || '',
      offset: new AMap.Pixel(-12, -34),
      label: item.label ? {
        content: `<div class="amap-marker-label-custom">${item.label}</div>`,
        direction: 'top',
      } : undefined,
    })

    if (item.tooltip) {
      const info = new AMap.InfoWindow({
        content: `<div style="padding:8px 12px;font-size:13px;line-height:1.7;min-width:160px">${item.tooltip}</div>`,
        offset: new AMap.Pixel(0, -36),
        autoMove: true,
      })
      marker.on('click', () => {
        info.open(map, marker.getPosition())
        item.onClick?.(item.id)
      })
    } else if (item.onClick) {
      marker.on('click', () => item.onClick!(item.id))
    }

    map.add(marker)
    mapMarkers.push(marker)
  })
}

onMounted(async () => {
  ;(window as any)._AMapSecurityConfig = { securityJsCode: '' }
  AMapRef = await AMapLoader.load({
    key: 'fbb2d0fb38fa42040e3d4277ceb9ef8d',
    version: '2.0',
    plugins: ['AMap.Scale', 'AMap.ToolBar', 'AMap.InfoWindow'],
  })

  map = new AMapRef.Map(mapContainer.value, {
    zoom: props.zoom,
    center: props.center,
    mapStyle: 'amap://styles/fresh',
    showLabel: true,
  })

  map.addControl(new AMapRef.Scale())
  map.addControl(new AMapRef.ToolBar({ position: { right: '10px', top: '10px' } }))

  addMarkers(AMapRef)
})

watch(() => props.markers, () => {
  if (!map || !AMapRef) return
  addMarkers(AMapRef)
}, { deep: true })

onUnmounted(() => {
  map?.destroy()
  map = null
  AMapRef = null
})
</script>

<template>
  <div ref="mapContainer" :style="{ height, width: '100%', borderRadius: '8px', overflow: 'hidden' }" />
</template>

<style>
.amap-marker-label-custom {
  background: rgba(0, 21, 41, 0.88);
  color: #fff;
  padding: 3px 8px;
  border-radius: 4px;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  border: 1px solid rgba(22,119,255,0.6);
  box-shadow: 0 2px 6px rgba(0,0,0,0.3);
}
.amap-marker-label {
  border: none !important;
  background: transparent !important;
}
</style>
