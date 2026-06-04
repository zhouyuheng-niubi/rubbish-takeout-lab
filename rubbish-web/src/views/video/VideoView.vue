<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { cameraApi } from '@/api'

interface Camera {
  id: string
  name: string
  location: string
  type: string
  status: 'online' | 'offline'
  resolution: string
  lastEvent: string
}

const loading = ref(true)
const cameras = ref<Camera[]>([])
const stats = ref({ total: 0, online: 0, offline: 0, fault: 0 })

const loadCameras = async () => {
  try {
    const res = await cameraApi.getPage({ current: 1, size: 100 })
    if (res.data?.records) {
      cameras.value = (res.data.records as any[]).map(c => ({
        id: c.deviceCode || String(c.id),
        name: c.name,
        location: c.location || '',
        type: c.cameraType || '固定摄像头',
        status: c.status === 1 ? 'online' : 'offline',
        resolution: c.resolution || '200万',
        lastEvent: '',
      }))
    }
  } catch { ElMessage.error('加载摄像头数据失败') }
}

const loadStats = async () => {
  try {
    const res = await cameraApi.getStats()
    if (res.data) stats.value = res.data
  } catch { /* keep defaults */ }
}

const selectedCamera = ref<Camera>({ id: '', name: '', location: '', type: '', status: 'offline', resolution: '', lastEvent: '' })

const previewColors = ['#1a1a2e', '#16213e', '#0f3460', '#533483', '#1a1a2e', '#16213e']

onMounted(async () => {
  try {
    await Promise.all([loadCameras(), loadStats()])
  } finally {
    loading.value = false
  }
  if (cameras.value.length > 0) selectedCamera.value = cameras.value[0]
})
</script>

<template>
  <div class="video-view">
    <div class="stat-row">
      <div class="stat-card" style="--c:#1677ff"><div class="sc-val">{{ stats.total }}</div><div class="sc-label">摄像头总数</div></div>
      <div class="stat-card" style="--c:#52c41a"><div class="sc-val" style="color:#52c41a">{{ stats.online }}</div><div class="sc-label">在线</div></div>
      <div class="stat-card" style="--c:#ff4d4f"><div class="sc-val" style="color:#ff4d4f">{{ stats.offline + stats.fault }}</div><div class="sc-label">离线</div></div>
      <div class="stat-card" style="--c:#faad14"><div class="sc-val" style="color:#faad14">{{ stats.fault || 0 }}</div><div class="sc-label">今日告警</div></div>
    </div>

    <div class="video-content">
      <!-- Camera grid preview -->
      <div class="app-card camera-grid-card">
        <div class="card-title">📹 实时监控画面（接入海康iVMS-8700平台）</div>
        <div class="camera-grid">
          <div
            v-for="(cam, i) in cameras.slice(0,6)"
            :key="cam.id"
            class="camera-cell"
            :class="{ selected: selectedCamera.id === cam.id, offline: cam.status === 'offline' }"
            :style="{ background: previewColors[i] }"
            @click="selectedCamera = cam"
          >
            <div class="cam-overlay">
              <div class="cam-name">{{ cam.name }}</div>
              <div class="cam-status-dot" :class="cam.status" />
            </div>
            <div class="cam-content">
              <div v-if="cam.status === 'offline'" class="cam-offline">📴 信号中断</div>
              <div v-else class="cam-live">
                <div class="cam-live-dot" />
                <span style="color:#52c41a;font-size:14px;font-weight:600">LIVE</span>
                <span style="color:#fff;font-size:13px;margin-left:8px">{{ cam.resolution }}像素</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Camera list & detail -->
      <div class="right-side">
        <div class="app-card">
          <div class="card-title">📋 摄像头管理列表</div>
          <el-table v-loading="loading" :data="cameras" size="small" stripe @row-click="(row: Camera) => selectedCamera = row" style="cursor:pointer">
            <el-table-column prop="name" label="名称" />
            <el-table-column prop="type" label="类型" width="90" />
            <el-table-column label="状态" width="70">
              <template #default="{ row }">
                <el-tag :type="row.status === 'online' ? 'success' : 'info'" size="small">
                  {{ row.status === 'online' ? '在线' : '离线' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="lastEvent" label="最近事件" />
          </el-table>
        </div>

        <div class="app-card detail-card">
          <div class="card-title">📌 设备详情</div>
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="设备编号">{{ selectedCamera.id }}</el-descriptions-item>
            <el-descriptions-item label="设备名称">{{ selectedCamera.name }}</el-descriptions-item>
            <el-descriptions-item label="安装位置">{{ selectedCamera.location }}</el-descriptions-item>
            <el-descriptions-item label="设备类型">{{ selectedCamera.type }}</el-descriptions-item>
            <el-descriptions-item label="分辨率">{{ selectedCamera.resolution }}像素</el-descriptions-item>
            <el-descriptions-item label="运行状态">
              <el-tag :type="selectedCamera.status === 'online' ? 'success' : 'danger'" size="small">
                {{ selectedCamera.status === 'online' ? '在线' : '离线' }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="最近事件">{{ selectedCamera.lastEvent }}</el-descriptions-item>
          </el-descriptions>
          <div style="margin-top:12px;display:flex;gap:8px">
            <el-button type="primary" size="small" disabled title="视频流对接开发中">实时查看</el-button>
            <el-button size="small" disabled title="视频流对接开发中">录像回放</el-button>
            <el-button size="small" type="warning" disabled title="AI分析模块开发中">AI分析</el-button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.video-view { display: flex; flex-direction: column; gap: 16px; }
.stat-row { display: grid; grid-template-columns: repeat(4,1fr); gap: 16px; }
.stat-card { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 3px rgba(0,0,0,.08); border-top: 3px solid var(--c); }
.sc-val { font-size: 30px; font-weight: 700; color: var(--c); }
.sc-label { font-size: 15px; color: #8c8c8c; margin-top: 4px; }
.card-title { font-size: 16px; font-weight: 700; margin-bottom: 12px; }
.video-content { display: grid; grid-template-columns: 1fr 380px; gap: 16px; align-items: start; }
.right-side { display: flex; flex-direction: column; gap: 16px; }

.camera-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.camera-cell {
  aspect-ratio: 16/9;
  border-radius: 6px;
  overflow: hidden;
  cursor: pointer;
  position: relative;
  transition: outline 0.2s;
  outline: 2px solid transparent;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.camera-cell.selected { outline: 2px solid #1677ff; }
.camera-cell.offline { opacity: 0.7; }

.cam-overlay {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 8px;
  background: linear-gradient(to bottom, rgba(0,0,0,0.6), transparent);
}
.cam-name { color: #fff; font-size: 13px; font-weight: 500; }
.cam-status-dot { width: 8px; height: 8px; border-radius: 50%; }
.cam-status-dot.online { background: #52c41a; box-shadow: 0 0 4px #52c41a; }
.cam-status-dot.offline { background: #8c8c8c; }
.cam-content { padding: 6px 8px; }
.cam-offline { color: #ff7875; font-size: 14px; }
.cam-live { display: flex; align-items: center; gap: 4px; }
.cam-live-dot { width: 6px; height: 6px; border-radius: 50%; background: #ff4d4f; animation: blink 1s infinite; }
@keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
</style>
