<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getPatrolPoints, addPatrolPoint, updatePatrolPoint, deletePatrolPoint,
  getPatrolRecords, addPatrolRecord, type PatrolPoint, type PatrolRecord
} from '@/api/patrol'
import { patrolApi } from '@/api/index'

// 12 类监管场景 (Static demo data for overview KPI)
const patrolScenes = [
  { id: 1, name: '主干道监管', icon: '🛣️', desc: '道路整洁度、垃圾桶状态', count: 32, done: 28 },
  { id: 2, name: '社区城中村', icon: '🏘️', desc: '绿化带垃圾、暴露垃圾', count: 18, done: 15 },
  { id: 3, name: '集贸市场', icon: '🏪', desc: '高台摆卖、四害滋生地', count: 8, done: 7 },
  { id: 4, name: '广场公园', icon: '🌳', desc: '乱贴广告、违规涂写', count: 12, done: 12 },
  { id: 5, name: '商业街区', icon: '🏬', desc: '暴露垃圾、夜间保洁', count: 15, done: 11 },
  { id: 6, name: '垃圾收集点', icon: '🗑️', desc: '3米范围整洁、桶满溢', count: 52, done: 48 },
  { id: 7, name: '压缩/转运站', icon: '🏭', desc: '密闭性、污水外溢、除臭', count: 6, done: 6 },
  { id: 8, name: '天桥监管', icon: '🌉', desc: '环卫设施破损、垃圾满溢', count: 4, done: 3 },
  { id: 9, name: '公厕监管', icon: '🚻', desc: '免费开放、异味达标', count: 49, done: 45 },
  { id: 10, name: '其余设施', icon: '🚦', desc: '配电箱、路灯杆、指示牌', count: 22, done: 18 },
  { id: 11, name: '视频监管', icon: '📹', desc: '固定摄像头违规倾倒监管', count: 8, done: 8 },
  { id: 12, name: '必巡点巡查', icon: '📍', desc: '二维码扫码打卡核验', count: 25, done: 22 },
]

const categories = patrolScenes.map(s => s.name)

const activeTab = ref('overview')
const selectedScene = ref<number | null>(null)

const totalDone = patrolScenes.reduce((a, b) => a + b.done, 0)
const totalCount = patrolScenes.reduce((a, b) => a + b.count, 0)
const rate = Math.round(totalDone / totalCount * 100)

// --- 巡查记录详情弹窗 ---
const recordDetailVisible = ref(false)
const recordDetail = ref<PatrolRecord | null>(null)
const openRecordDetail = (row: PatrolRecord) => { recordDetail.value = row; recordDetailVisible.value = true }

// --- Points Management (API Driven) ---
const points = ref<PatrolPoint[]>([])
const pointTotal = ref(0)
const pointQuery = ref({ page: 1, size: 10, name: '', category: '' })
const pointLoading = ref(false)

const pointDialogTitle = ref('新增点位')
const pointDialogVisible = ref(false)
const pointForm = ref<PatrolPoint>({
  name: '',
  category: '',
  town: '',
  requiredFrequency: 1,
})

const loadPoints = async () => {
  pointLoading.value = true
  try {
    const res: any = await getPatrolPoints(pointQuery.value)
    if (res.code === 200) {
      points.value = res.data.records
      pointTotal.value = res.data.total
    }
  } catch (err) {
    ElMessage.error('加载必巡点失败')
  } finally {
    pointLoading.value = false
  }
}

const handlePointAdd = () => {
  pointDialogTitle.value = '新增必巡点'
  pointForm.value = { name: '', category: '', town: '', requiredFrequency: 1 }
  pointDialogVisible.value = true
}

const handlePointEdit = (row: PatrolPoint) => {
  pointDialogTitle.value = '编辑必巡点'
  pointForm.value = { ...row }
  pointDialogVisible.value = true
}

const handlePointSave = async () => {
  if (!pointForm.value.name || !pointForm.value.category) {
    ElMessage.warning('名称和场景分类不能为空')
    return
  }
  try {
    if (pointForm.value.id) {
      await updatePatrolPoint(pointForm.value)
      ElMessage.success('更新成功')
    } else {
      await addPatrolPoint(pointForm.value)
      ElMessage.success('添加成功')
    }
    pointDialogVisible.value = false
    loadPoints()
  } catch (err) {
    ElMessage.error('保存失败')
  }
}

const handlePointDelete = async (id: number) => {
  try {
    await ElMessageBox.confirm('确认删除该必巡点吗？', '提示', { type: 'warning' })
    await deletePatrolPoint(id)
    ElMessage.success('删除成功')
    loadPoints()
  } catch (e: any) {
    if (e !== 'cancel') ElMessage.error('删除失败')
  }
}

// --- Records Management (API Driven) ---
const records = ref<PatrolRecord[]>([])
const recordTotal = ref(0)
const recordQuery = ref({ page: 1, size: 10, staffName: '', status: undefined })
const recordLoading = ref(false)

const loadRecords = async () => {
  recordLoading.value = true
  try {
    const res: any = await getPatrolRecords(recordQuery.value)
    if (res.code === 200) {
      records.value = res.data.records
      recordTotal.value = res.data.total
    }
  } catch (err) {
    ElMessage.error('加载巡查记录失败')
  } finally {
    recordLoading.value = false
  }
}

// 模拟打卡
const handleMockCheckin = async (row: PatrolPoint) => {
  try {
    const res = await patrolApi.scanQrCode(row.qrCode || `QR-${row.id}`, 1, 30.106, 104.642)
    if ((res as any).data?.code === 200) {
      ElMessage.success(`对 [${row.name}] 扫码打卡成功！`)
    } else {
      ElMessage.warning((res as any).data?.msg || '打卡返回异常')
    }
    loadRecords()
  } catch (e) {
    ElMessage.error('打卡失败')
  }
}

onMounted(() => {
  loadPoints()
  loadRecords()
})
</script>

<template>
  <div class="patrol-view">
    <div class="page-header">
      <span class="page-title">✅ 作业质量监督</span>
      <div class="header-actions">
        <el-button type="primary" :icon="'Plus'">新建巡查任务</el-button>
        <el-button :icon="'QrCode'">生成必巡点二维码</el-button>
        <el-button :icon="'Download'">导出巡查报表</el-button>
      </div>
    </div>

    <!-- 今日总览 KPI -->
    <div class="stat-row">
      <div class="stat-card" style="--c:#1677ff">
        <div class="sc-val">{{ totalCount }}</div><div class="sc-label">今日计划巡查任务</div>
      </div>
      <div class="stat-card" style="--c:#52c41a">
        <div class="sc-val" style="color:#52c41a">{{ totalDone }}</div>
        <div class="sc-label">已完成</div>
      </div>
      <div class="stat-card" style="--c:#ff4d4f">
        <div class="sc-val" style="color:#ff4d4f">{{ totalCount - totalDone }}</div>
        <div class="sc-label">未完成</div>
      </div>
      <div class="stat-card" style="--c:#722ed1">
        <div class="sc-val" style="color:#722ed1">{{ rate }}%</div>
        <div class="sc-label">完成率</div>
      </div>
      <div class="stat-card" style="--c:#fa8c16">
        <div class="sc-val" style="color:#fa8c16">4</div>
        <div class="sc-label">发现问题</div>
      </div>
    </div>

    <el-tabs v-model="activeTab" class="patrol-tabs">
      <el-tab-pane label="🗂️ 12类场景总览" name="overview">
        <div class="scenes-grid">
          <div
            v-for="s in patrolScenes"
            :key="s.id"
            class="scene-card"
            :class="{ selected: selectedScene === s.id }"
            @click="selectedScene = s.id"
          >
            <div class="sc-header">
              <span class="sc-icon">{{ s.icon }}</span>
              <span class="sc-name">{{ s.name }}</span>
              <el-tag :type="s.done === s.count ? 'success' : 'warning'" size="small">
                {{ s.done }}/{{ s.count }}
              </el-tag>
            </div>
            <div class="sc-desc">{{ s.desc }}</div>
            <el-progress
              :percentage="Math.round(s.done / s.count * 100)"
              :color="s.done === s.count ? '#52c41a' : '#faad14'"
              :stroke-width="6"
              :show-text="false"
              style="margin-top:8px"
            />
          </div>
        </div>
      </el-tab-pane>

      <el-tab-pane label="📍 必巡点管理" name="points">
        <el-card class="app-sub-card">
          <div class="toolbar">
            <el-form :inline="true" :model="pointQuery">
              <el-form-item label="点位名称">
                <el-input v-model="pointQuery.name" placeholder="请输入名称" clearable style="width:160px" />
              </el-form-item>
              <el-form-item label="场景分类">
                <el-select v-model="pointQuery.category" placeholder="全部" clearable style="width:140px">
                  <el-option v-for="c in categories" :key="c" :label="c" :value="c" />
                </el-select>
              </el-form-item>
              <el-form-item>
                <el-button type="primary" icon="Search" @click="loadPoints">查询</el-button>
                <el-button type="success" icon="Plus" @click="handlePointAdd">新增点位</el-button>
              </el-form-item>
            </el-form>
          </div>

          <el-table :data="points" v-loading="pointLoading" border stripe size="small" style="width: 100%;">
            <el-table-column prop="id" label="ID" width="60" align="center" />
            <el-table-column prop="name" label="点位名称" min-width="150" />
            <el-table-column prop="category" label="所属场景" width="120">
              <template #default="{ row }">
                <el-tag size="small" type="info">{{ row.category }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="town" label="镇街" width="100" />
            <el-table-column prop="address" label="详细地址" min-width="180" show-overflow-tooltip />
            <el-table-column prop="requiredFrequency" label="频次要求" width="90" align="center">
              <template #default="{ row }">{{ row.requiredFrequency }} 次/天</template>
            </el-table-column>
            <el-table-column label="操作" width="220" fixed="right" align="center">
              <template #default="{ row }">
                <el-button type="success" link icon="Scan" @click="handleMockCheckin(row)">模拟打卡</el-button>
                <el-divider direction="vertical" />
                <el-button type="primary" link icon="Edit" @click="handlePointEdit(row)">编辑</el-button>
                <el-button type="danger" link icon="Delete" @click="handlePointDelete(row.id)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pagination-wrapper">
            <el-pagination
              v-model:current-page="pointQuery.page"
              v-model:page-size="pointQuery.size"
              :total="pointTotal"
              layout="total, prev, pager, next"
              @current-change="loadPoints"
            />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="📋 巡查记录台账" name="records">
        <el-card class="app-sub-card">
          <div class="toolbar">
            <el-form :inline="true" :model="recordQuery">
              <el-form-item label="巡查员">
                <el-input v-model="recordQuery.staffName" placeholder="姓名" clearable style="width:140px" />
              </el-form-item>
              <el-form-item label="状态">
                <el-select v-model="recordQuery.status" placeholder="全部" clearable style="width:120px">
                  <el-option label="正常" :value="1" />
                  <el-option label="异常" :value="0" />
                </el-select>
              </el-form-item>
              <el-form-item>
                <el-button type="primary" icon="Search" @click="loadRecords">查询</el-button>
              </el-form-item>
            </el-form>
          </div>

          <el-table :data="records" v-loading="recordLoading" border stripe size="small" style="width: 100%;">
            <el-table-column prop="id" label="记录号" width="80" align="center" />
            <el-table-column prop="pointId" label="所属点位ID" width="100" align="center" />
            <el-table-column prop="staffName" label="巡查人" width="120" />
            <el-table-column prop="createTime" label="时间" width="140">
              <template #default="{ row }">
                {{ row.createTime?.substring(11, 16) || '-' }}
              </template>
            </el-table-column>
            <el-table-column prop="status" label="巡查状态" width="100" align="center">
              <template #default="{ row }">
                <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
                  {{ row.status === 1 ? '正常' : '异常' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="issueDesc" label="问题描述" min-width="150" show-overflow-tooltip>
              <template #default="{ row }">
                <span v-if="row.issueDesc" style="color:#ff4d4f">{{ row.issueDesc }}</span>
                <span v-else style="color:#a8abb2">无异常</span>
              </template>
            </el-table-column>
            <el-table-column prop="distance" label="位置偏差" width="100" align="center">
              <template #default="{ row }">
                <span :class="{'danger-text': row.distance > 50}">{{ row.distance || 0 }} 米</span>
              </template>
            </el-table-column>
            <el-table-column label="照片证据" width="80" align="center">
              <template #default="{ row }">
                <el-button v-if="row.status === 0" link type="primary" icon="Picture">1张</el-button>
                <span v-else style="color:#ccc;font-size:14px;">无</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="120" align="center" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openRecordDetail(row)">详情</el-button>
                <el-button link type="warning" size="small" v-if="row.status === 0">转工单</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pagination-wrapper">
            <el-pagination
              v-model:current-page="recordQuery.page"
              v-model:page-size="recordQuery.size"
              :total="recordTotal"
              layout="total, prev, pager, next"
              @current-change="loadRecords"
            />
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 弹窗 -->
    <el-dialog :title="pointDialogTitle" v-model="pointDialogVisible" width="500px">
      <el-form :model="pointForm" label-width="100px">
        <el-form-item label="点位名称" required>
          <el-input v-model="pointForm.name" placeholder="请输入名称" />
        </el-form-item>
        <el-form-item label="场景分类" required>
          <el-select v-model="pointForm.category" placeholder="请选择场景" style="width:100%">
            <el-option v-for="c in categories" :key="c" :label="c" :value="c" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属镇街">
          <el-input v-model="pointForm.town" placeholder="如：雁江街道" />
        </el-form-item>
        <el-form-item label="详细地址">
          <el-input v-model="pointForm.address" placeholder="详细地址位置" />
        </el-form-item>
        <el-form-item label="每日频次检查">
          <el-input-number v-model="pointForm.requiredFrequency" :min="1" :max="10" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pointDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handlePointSave">确定</el-button>
      </template>
    </el-dialog>

    <!-- 巡查记录详情弹窗 -->
    <el-dialog v-model="recordDetailVisible" title="巡查记录详情" width="560px">
      <template v-if="recordDetail">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="巡查员">{{ recordDetail.staffName || '--' }}</el-descriptions-item>
          <el-descriptions-item label="巡查时间">{{ recordDetail.createTime || '--' }}</el-descriptions-item>
          <el-descriptions-item label="必巡点ID" :span="2">{{ recordDetail.pointId || '--' }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="recordDetail.status === 0 ? 'danger' : 'success'" size="small">
              {{ recordDetail.status === 0 ? '有异常' : '正常' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="位置偏差">
            <span :class="{'danger-text': (recordDetail.distance || 0) > 50}">{{ recordDetail.distance || 0 }} 米</span>
          </el-descriptions-item>
          <el-descriptions-item label="问题描述" :span="2">
            <span v-if="recordDetail.issueDesc" style="color:#ff4d4f">{{ recordDetail.issueDesc }}</span>
            <span v-else style="color:#52c41a">无异常</span>
          </el-descriptions-item>
        </el-descriptions>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.patrol-view { display: flex; flex-direction: column; gap: 16px; height: 100%; }
.page-header { display: flex; justify-content: space-between; align-items: center; }
.page-title { font-size: 20px; font-weight: 700; }
.header-actions { display: flex; gap: 8px; }

.stat-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
.stat-card { background: #fff; border-radius: 8px; padding: 14px 18px; box-shadow: 0 1px 3px rgba(0,0,0,.08); border-top: 3px solid var(--c); }
.sc-val { font-size: 28px; font-weight: 700; color: var(--c); line-height: 1.1; }
.sc-label { font-size: 14px; color: #8c8c8c; margin-top: 6px; }

.patrol-tabs { flex: 1; display: flex; flex-direction: column; }
:deep(.el-tabs__content) { flex: 1; overflow: auto; padding-right: 4px; }

.scenes-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.scene-card {
  background: #fff;
  border-radius: 10px;
  padding: 14px 16px;
  box-shadow: 0 1px 4px rgba(0,0,0,.08);
  cursor: pointer;
  border: 2px solid transparent;
  transition: all 0.2s;
}
.scene-card:hover { border-color: #1677ff30; transform: translateY(-1px); }
.scene-card.selected { border-color: #1677ff; }
.sc-header { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.sc-icon { font-size: 20px; }
.sc-name { font-size: 16px; font-weight: 700; flex: 1; }
.sc-desc { font-size: 14px; color: #8c8c8c; }

.app-sub-card { border: none; box-shadow: 0 1px 4px rgba(0,0,0,.05); border-radius: 8px; margin-bottom: 2px; }
.toolbar { margin-bottom: 0; }
.pagination-wrapper { margin-top: 16px; display: flex; justify-content: flex-end; }
.danger-text { color: #f5222d; font-weight: bold; }
</style>
