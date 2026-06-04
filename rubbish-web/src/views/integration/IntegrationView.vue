<script setup lang="ts">
import { ref } from 'vue'

// 接口对接服务 — 来自需求文档 "接口对接服务" 表
interface Integration {
  id: number; name: string; direction: string; desc: string
  status: 'connected' | 'testing' | 'pending'
  protocol: string; lastSync: string; dataCount: number
}

const integrations = ref<Integration[]>([
  { id: 1, name: '市级运管服系统', direction: '数据推送', desc: '基础信息、人员基础数据、车辆基础数据、人员实时位置数据、人员历史轨迹数据、车辆实时位置数据、车辆历史轨迹数据、车辆作业数据、人员车辆报警数据、统计数据等', status: 'connected', protocol: 'REST API / WebSocket', lastSync: '2026-03-17 14:30:00', dataCount: 12580 },
  { id: 2, name: '市物联感知平台', direction: '数据推送', desc: '基础信息、人员基础数据、车辆基础数据、人员实时位置数据、人员历史轨迹数据、车辆实时位置数据、车辆历史轨迹数据、车辆作业数据、人员车辆报警数据、统计数据等', status: 'connected', protocol: 'MQTT / REST API', lastSync: '2026-03-17 14:28:00', dataCount: 9870 },
  { id: 3, name: '停车系统', direction: '数据接收', desc: '基础数据、车辆进出数据', status: 'testing', protocol: 'REST API', lastSync: '2026-03-17 13:00:00', dataCount: 356 },
  { id: 4, name: '称重系统', direction: '数据接收', desc: '车辆毛重数据、垃圾净重数据、误差数据等', status: 'connected', protocol: 'Modbus TCP / REST API', lastSync: '2026-03-17 14:25:00', dataCount: 4520 },
  { id: 5, name: '渗滤液系统', direction: '数据接收', desc: '渗滤液基础数据、实时监测数据、历史数据、报警数据等', status: 'connected', protocol: 'MQTT / OPC-UA', lastSync: '2026-03-17 14:32:00', dataCount: 15600 },
  { id: 6, name: '视频系统', direction: '数据接收', desc: '视频基础数据、实时视频流', status: 'connected', protocol: 'GB/T28181 / RTSP', lastSync: '2026-03-17 14:33:00', dataCount: 840 },
])

const statusMap: Record<string, { text: string; type: string; icon: string }> = {
  connected: { text: '已对接', type: 'success', icon: '🟢' },
  testing: { text: '调试中', type: 'warning', icon: '🟡' },
  pending: { text: '待对接', type: 'info', icon: '⚫' },
}

const stats = {
  total: 6,
  connected: 5,
  testing: 1,
  pending: 0,
  totalData: '43,766',
}

// 详情
const detailVisible = ref(false)
const detail = ref<Integration | null>(null)
const openDetail = (row: Integration) => { detail.value = row; detailVisible.value = true }
</script>

<template>
  <div class="integration-view">
    <div class="page-header">
      <span class="page-title">🔗 接口对接中心</span>
      <div style="display:flex;gap:12px;align-items:center">
        <el-tag type="success" effect="dark">已对接：{{ stats.connected }}路</el-tag>
        <el-tag type="warning">调试中：{{ stats.testing }}路</el-tag>
        <el-tag type="info">累计同步数据：{{ stats.totalData }}条</el-tag>
      </div>
    </div>

    <!-- 拓扑图示意 -->
    <el-card shadow="hover">
      <template #header><div class="card-title">📡 系统对接拓扑</div></template>
      <div class="topo">
        <div class="topo-center">
          <div class="topo-hub">
            <div class="hub-icon">🏛️</div>
            <div class="hub-label">雁江区垃圾处置<br/>信息化系统</div>
          </div>
        </div>
        <div class="topo-nodes">
          <div v-for="item in integrations" :key="item.id" class="topo-node" @click="openDetail(item)">
            <div class="node-arrow" :class="item.direction === '数据推送' ? 'out' : 'in'">
              {{ item.direction === '数据推送' ? '→' : '←' }}
            </div>
            <div class="node-card">
              <div class="node-status">{{ statusMap[item.status].icon }}</div>
              <div class="node-name">{{ item.name }}</div>
              <div class="node-dir" :class="item.direction === '数据推送' ? 'push' : 'pull'">{{ item.direction }}</div>
            </div>
          </div>
        </div>
      </div>
    </el-card>

    <!-- 详细列表 -->
    <el-card shadow="hover">
      <template #header><div class="card-title">📋 对接接口清单</div></template>
      <el-table :data="integrations" stripe border size="small">
        <el-table-column prop="name" label="对接系统" min-width="140" />
        <el-table-column label="方向" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.direction === '数据推送' ? 'warning' : 'primary'" size="small">{{ row.direction }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="statusMap[row.status].type as any" size="small">{{ statusMap[row.status].icon }} {{ statusMap[row.status].text }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="protocol" label="通信协议" width="160" />
        <el-table-column prop="lastSync" label="最后同步" width="160" />
        <el-table-column prop="dataCount" label="同步数据量" width="100" align="right">
          <template #default="{ row }">
            <span style="font-weight:600;color:#1677ff">{{ row.dataCount.toLocaleString() }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
            <el-button link type="success" size="small">同步</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 详情弹窗 -->
    <el-dialog v-model="detailVisible" title="接口对接详情" width="560px">
      <template v-if="detail">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="对接系统">{{ detail.name }}</el-descriptions-item>
          <el-descriptions-item label="数据方向">
            <el-tag :type="detail.direction === '数据推送' ? 'warning' : 'primary'" size="small">{{ detail.direction }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="对接状态">
            <el-tag :type="statusMap[detail.status].type as any" size="small">{{ statusMap[detail.status].icon }} {{ statusMap[detail.status].text }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="通信协议">{{ detail.protocol }}</el-descriptions-item>
          <el-descriptions-item label="最后同步">{{ detail.lastSync }}</el-descriptions-item>
          <el-descriptions-item label="累计数据">{{ detail.dataCount.toLocaleString() }} 条</el-descriptions-item>
          <el-descriptions-item label="对接内容" :span="2">{{ detail.desc }}</el-descriptions-item>
        </el-descriptions>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.integration-view { display: flex; flex-direction: column; gap: 16px; }
.page-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
.page-title { font-size: 20px; font-weight: 700; }
.card-title { font-size: 16px; font-weight: 700; margin: 0; }

.topo { display: flex; align-items: center; gap: 24px; padding: 20px 0; overflow-x: auto; }
.topo-center { flex-shrink: 0; }
.topo-hub {
  width: 160px; height: 100px;
  border-radius: 16px;
  background: linear-gradient(135deg, #1677ff, #0958d9);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  color: #fff; text-align: center; font-size: 15px; font-weight: 600;
  box-shadow: 0 4px 16px rgba(22, 119, 255, 0.4);
}
.hub-icon { font-size: 28px; margin-bottom: 4px; }
.hub-label { line-height: 1.4; }
.topo-nodes { display: flex; flex-direction: column; gap: 10px; flex: 1; }
.topo-node { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.node-arrow { font-size: 18px; width: 24px; text-align: center; font-weight: 700; }
.node-arrow.out { color: #faad14; }
.node-arrow.in { color: #1677ff; }
.node-card {
  display: flex; align-items: center; gap: 10px;
  background: #f6f8fa; border-radius: 8px; padding: 8px 16px;
  border: 1px solid #e8e8e8; transition: all 0.2s; flex: 1;
}
.node-card:hover { border-color: #1677ff; background: #e6f4ff; }
.node-status { font-size: 14px; }
.node-name { font-size: 15px; font-weight: 600; flex: 1; }
.node-dir { font-size: 13px; border-radius: 4px; padding: 2px 8px; }
.node-dir.push { background: #fff7e6; color: #d48806; }
.node-dir.pull { background: #e6f4ff; color: #0958d9; }

:deep(.el-card__header) {
  padding: 12px 20px;
  border-bottom: 1px solid #f0f0f0;
  background: #fafafa;
}
</style>
