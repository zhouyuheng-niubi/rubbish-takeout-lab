<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { incidentApi, staffApi } from '@/api/index'

interface Incident {
  id: number
  incidentNo: string
  title: string
  description?: string
  source: number
  priority: number
  status: number
  location: string
  reporterName: string
  assigneeId?: number
  assigneeName: string
  deadline?: string
  createTime: string
  updateTime?: string
}

interface IncidentFlow {
  id: number
  incidentId: number
  actionType: string
  remark: string
  attachment?: string
  operatorName: string
  createTime: string
}

// 字典映射
const getSourceText = (source: number) => {
  return { 1: '人工上报', 2: 'AI抓拍', 3: '物联告警' }[source] || '未知'
}

const statusMap: Record<number, any> = {
  0: { text: '待分配', color: 'info', icon: '⏳' },
  1: { text: '处理中', color: 'warning', icon: '🔄' },
  2: { text: '待审核', color: 'primary', icon: '🔍' },
  3: { text: '已关闭', color: 'success', icon: '✅' },
}

const priorityMap: Record<number, { label: string; type: string }> = {
  4: { label: '紧急', type: 'danger' },
  3: { label: '高', type: 'warning' },
  2: { label: '中', type: 'primary' },
  1: { label: '低', type: 'info' },
}

const incidents = ref<Incident[]>([])
const loading = ref(false)
const total = ref(0)
const query = ref({ current: 1, size: 10, keyword: '', status: undefined as number | undefined })

const stats = ref([
  { label: '今日工单', val: 0, color: '#1677ff', key: 'total' },
  { label: '待分配', val: 0, color: '#8c8c8c', key: 'pending' },
  { label: '处理中', val: 0, color: '#faad14', key: 'processing' },
  { label: '待审核', val: 0, color: '#1677ff', key: 'review' },
  { label: '已关闭', val: 0, color: '#52c41a', key: 'closed' },
])

const loadStats = async () => {
  try {
    const res: any = await incidentApi.getStats()
    if (res.code === 200) {
      stats.value[0].val = res.data.total || 0
      stats.value[1].val = res.data.pending || 0
      stats.value[2].val = res.data.processing || 0
    }
  } catch (err) { ElMessage.error('加载统计数据失败') }
}

const loadPage = async () => {
  loading.value = true
  try {
    const res: any = await incidentApi.getPage(query.value)
    if (res.code === 200) {
      incidents.value = res.data.records
      total.value = res.data.total
    }
  } catch (e) {
    ElMessage.error('加载工单列表失败')
  } finally {
    loading.value = false
  }
}

// --- 查看详情 ---
const detailVisible = ref(false)
const selectedIncident = ref<Incident | null>(null)
const selectedFlows = ref<IncidentFlow[]>([])

const handleView = async (row: Incident) => {
  try {
    const res: any = await incidentApi.getById(row.id)
    if (res.code === 200) {
      selectedIncident.value = res.data.incident
      selectedFlows.value = res.data.flows
      detailVisible.value = true
    }
  } catch (e) {
    ElMessage.error('获取详情失败')
  }
}

// --- 新建工单 ---
const createVisible = ref(false)
const createForm = ref({
  title: '',
  description: '',
  source: 1,
  priority: 2,
  location: ''
})

const handleCreate = async () => {
  if (!createForm.value.title) return ElMessage.warning('请输入标题')
  try {
    const res: any = await incidentApi.create(createForm.value)
    if (res.code === 200) {
      ElMessage.success('工单创建成功')
      createVisible.value = false
      loadPage()
      loadStats()
    }
  } catch (e) {
    ElMessage.error('创建失败')
  }
}

const openCreate = () => {
  createForm.value = { title: '', description: '', source: 1, priority: 2, location: '' }
  createVisible.value = true
}

// --- 派单 ---
const assignVisible = ref(false)
const staffList = ref<any[]>([])
const selectedStaffId = ref<number | undefined>(undefined)
const currentOperateId = ref<number>(0)

const openAssign = async (row: Incident) => {
  currentOperateId.value = row.id
  try {
    const res: any = await staffApi.getPage({ current: 1, size: 100 })
    if (res.code === 200) {
      staffList.value = res.data.records
    }
  } catch (e) { ElMessage.error('加载人员列表失败') }
  selectedStaffId.value = undefined
  assignVisible.value = true
}

const handleAssignConfirm = async () => {
  if (!selectedStaffId.value) return ElMessage.warning('请选择处理人')
  const staff = staffList.value.find(s => s.id === selectedStaffId.value)
  try {
    const res: any = await incidentApi.assign(currentOperateId.value, selectedStaffId.value!)
    if (res.code === 200) {
      ElMessage.success('指派成功')
      assignVisible.value = false
      if (detailVisible.value) handleView(selectedIncident.value!)
      loadPage()
      loadStats()
    }
  } catch (e) {
    ElMessage.error('指派失败')
  }
}

// --- 处理/反馈 ---
const handleVisible = ref(false)
const handleForm = ref({ remark: '' })

const openHandle = (row: Incident) => {
  currentOperateId.value = row.id
  handleForm.value.remark = ''
  handleVisible.value = true
}

const handleConfirm = async () => {
  if (!handleForm.value.remark) return ElMessage.warning('请输入处理说明')
  try {
    const res: any = await incidentApi.handle(currentOperateId.value, { remark: handleForm.value.remark })
    if (res.code === 200) {
      ElMessage.success('处理提交成功')
      handleVisible.value = false
      if (detailVisible.value) handleView(selectedIncident.value!)
      loadPage()
      loadStats()
    }
  } catch (e) {
    ElMessage.error('处理提交失败')
  }
}

// --- 关闭 ---
const closeVisible = ref(false)
const closeRemark = ref('')

const openClose = (row: Incident) => {
  currentOperateId.value = row.id
  closeRemark.value = '处理合格，同意结案。'
  closeVisible.value = true
}

const handleCloseConfirm = async () => {
  try {
    const res: any = await incidentApi.close(currentOperateId.value, closeRemark.value)
    if (res.code === 200) {
      ElMessage.success('工单已关闭')
      closeVisible.value = false
      if (detailVisible.value) handleView(selectedIncident.value!)
      loadPage()
      loadStats()
    }
  } catch (e) {
    ElMessage.error('关闭失败')
  }
}

onMounted(() => {
  loadStats()
  loadPage()
})
</script>

<template>
  <div class="incident-view">
    <div class="page-header">
      <span class="page-title">🎫 事件工单管理</span>
      <div class="header-actions">
        <el-button type="primary" :icon="'Plus'" @click="openCreate">新建工单</el-button>
        <el-button :icon="'Download'">导出报表</el-button>
      </div>
    </div>

    <!-- KPI -->
    <div class="stat-row">
      <div v-for="s in stats" :key="s.label" class="stat-card" :style="{ '--c': s.color }">
        <div class="sc-val" :style="{ color: s.color }">{{ s.val }}</div>
        <div class="sc-label">{{ s.label }}</div>
      </div>
    </div>

    <!-- 工单看板 + 列表 -->
    <div class="app-card">
      <div class="toolbar" style="margin-bottom:12px; display: flex; gap: 10px;">
        <el-input v-model="query.keyword" placeholder="搜索工单标题/编号" clearable style="width:200px" />
        <el-select v-model="query.status" placeholder="按状态筛选" clearable style="width:130px">
          <el-option label="待分配" :value="0" />
          <el-option label="处理中" :value="1" />
          <el-option label="待审核" :value="2" />
          <el-option label="已关闭" :value="3" />
        </el-select>
        <el-button type="primary" icon="Search" @click="loadPage">查询</el-button>
      </div>

      <el-table :data="incidents" v-loading="loading" stripe border size="small" row-key="id">
        <el-table-column prop="incidentNo" label="工单编号" width="160" />
        <el-table-column prop="title" label="工单标题" min-width="180" show-overflow-tooltip />
        <el-table-column label="优先级" width="80" align="center">
          <template #default="{ row }">
            <el-tag v-if="priorityMap[row.priority]" :type="priorityMap[row.priority].type as any" size="small">
              {{ priorityMap[row.priority].label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="来源" width="90" align="center">
          <template #default="{ row }">{{ getSourceText(row.source) }}</template>
        </el-table-column>
        <el-table-column prop="location" label="位置" min-width="150" show-overflow-tooltip />
        <el-table-column prop="createTime" label="上报时间" width="140">
          <template #default="{ row }">{{ row.createTime?.substring(5, 16) }}</template>
        </el-table-column>
        <el-table-column prop="assigneeName" label="处理人" width="100" />
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="statusMap[row.status]" :type="statusMap[row.status].color" size="small">
              {{ statusMap[row.status].icon }} {{ statusMap[row.status].text }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="快捷操作" width="220" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="handleView(row)">详情/跟踪</el-button>
            <el-divider direction="vertical" />
            <el-button v-if="row.status === 0" link type="warning" size="small" @click="openAssign(row)">指派</el-button>
            <el-button v-if="row.status === 1" link type="success" size="small" @click="openHandle(row)">处理</el-button>
            <el-button v-if="row.status === 2" link type="primary" size="small" @click="openClose(row)">审核结案</el-button>
          </template>
        </el-table-column>
      </el-table>
      
      <div style="margin-top: 16px; display: flex; justify-content: flex-end;">
        <el-pagination
          v-model:current-page="query.current"
          v-model:page-size="query.size"
          :total="total"
          layout="total, prev, pager, next"
          @current-change="loadPage"
        />
      </div>
    </div>

    <!-- 流程引导图 -->
    <div class="app-card" style="margin-top: 2px;">
      <div class="card-title" style="margin-bottom: 20px;">🔄 工单流转标准化流程 (BPMN)</div>
      <el-steps :active="4" align-center>
        <el-step title="触发上报" description="IOT告警/AI抓拍/人工上报" />
        <el-step title="立项分派" description="调度中心指派给网格人员" />
        <el-step title="现场处置" description="环卫工人现场清理并拍照反馈" />
        <el-step title="复核结案" description="管理员审核照片后关闭" />
        <el-step title="考核评价" description="按处理时效计入绩效系统" />
      </el-steps>
    </div>

    <!-- 工单详情对话框 -->
    <el-dialog v-model="detailVisible" title="工单流转详情与跟踪" width="800px">
      <template v-if="selectedIncident">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="工单编号">{{ selectedIncident.incidentNo }}</el-descriptions-item>
          <el-descriptions-item label="工单标题"><b>{{ selectedIncident.title }}</b></el-descriptions-item>
          <el-descriptions-item label="来源">{{ getSourceText(selectedIncident.source) }}</el-descriptions-item>
          <el-descriptions-item label="优先级">
             <el-tag v-if="priorityMap[selectedIncident.priority]" :type="priorityMap[selectedIncident.priority].type as any" size="small">
              {{ priorityMap[selectedIncident.priority].label }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="异常位置" :span="2">{{ selectedIncident.location }}</el-descriptions-item>
          <el-descriptions-item label="问题描述" :span="2">{{ selectedIncident.description || '无详细描述' }}</el-descriptions-item>
          
          <el-descriptions-item label="上报人员">{{ selectedIncident.reporterName }}</el-descriptions-item>
          <el-descriptions-item label="上报时间">{{ selectedIncident.createTime }}</el-descriptions-item>
          
          <el-descriptions-item label="当前处理人">{{ selectedIncident.assigneeName || '暂无' }}</el-descriptions-item>
          <el-descriptions-item label="当前状态">
            <el-tag v-if="statusMap[selectedIncident.status]" :type="statusMap[selectedIncident.status].color">
              {{ statusMap[selectedIncident.status].text }}
            </el-tag>
          </el-descriptions-item>
        </el-descriptions>
        
        <div style="margin-top:24px; padding-left: 20px;">
          <div class="card-title" style="margin-bottom:20px">⏱️ 流转时间轴</div>
          <el-timeline>
            <el-timeline-item 
              v-for="flow in selectedFlows" 
              :key="flow.id"
              :timestamp="flow.createTime" 
              placement="top" 
              :type="flow.actionType === 'CREATE' ? 'danger' : flow.actionType === 'CLOSE' ? 'success' : 'primary'"
            >
              <el-card shadow="hover" style="margin-bottom:4px">
                <div style="font-weight:600; margin-bottom:4px">
                  {{ flow.operatorName }} 
                  <span style="color:#8c8c8c; font-size:14px; margin-left: 8px">执行了</span> 
                  <el-tag size="small">{{ flow.actionType }}</el-tag>
                </div>
                <div style="color:#595959">{{ flow.remark }}</div>
              </el-card>
            </el-timeline-item>
          </el-timeline>
        </div>
        
        <!-- 详情内的快捷操作 -->
        <div style="text-align: right; margin-top: 10px;">
          <el-button v-if="selectedIncident.status === 0" type="warning" @click="openAssign(selectedIncident)">指派工单</el-button>
          <el-button v-if="selectedIncident.status === 1" type="success" @click="openHandle(selectedIncident)">现场处理</el-button>
          <el-button v-if="selectedIncident.status === 2" type="primary" @click="openClose(selectedIncident)">验收并关闭</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 新建表单 -->
    <el-dialog v-model="createVisible" title="新建事件工单" width="540px">
      <el-form :model="createForm" label-width="90px">
        <el-form-item label="工单标题" required>
          <el-input v-model="createForm.title" placeholder="如：雁江东路绿化带大件垃圾" />
        </el-form-item>
        <el-form-item label="事件来源">
          <el-select v-model="createForm.source" style="width:100%">
            <el-option label="人工上报" :value="1" />
            <el-option label="AI抓拍" :value="2" />
            <el-option label="物联告警" :value="3" />
          </el-select>
        </el-form-item>
        <el-form-item label="优先级">
          <el-radio-group v-model="createForm.priority">
            <el-radio :value="4">紧急</el-radio>
            <el-radio :value="3">高</el-radio>
            <el-radio :value="2">中</el-radio>
            <el-radio :value="1">低</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="事件位置">
          <el-input v-model="createForm.location" placeholder="详细地址" />
        </el-form-item>
        <el-form-item label="详细说明">
          <el-input v-model="createForm.description" type="textarea" rows="3" placeholder="问题详情..." />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" @click="handleCreate">提交建单</el-button>
      </template>
    </el-dialog>

    <!-- 指派弹窗 -->
    <el-dialog v-model="assignVisible" title="指派处理人" width="400px">
      <el-form label-width="80px">
        <el-form-item label="处理人员" required>
          <el-select v-model="selectedStaffId" placeholder="选择处理人员" style="width:100%" filterable>
            <el-option v-for="s in staffList" :key="s.id" :label="s.name + ' (' + (s.role || s.workType || '人员') + ')'" :value="s.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignVisible = false">取消</el-button>
        <el-button type="primary" @click="handleAssignConfirm">确认指派</el-button>
      </template>
    </el-dialog>

    <!-- 处理/反馈弹窗 -->
    <el-dialog v-model="handleVisible" title="现场处理反馈" width="450px">
      <el-alert title="请确保现场问题已完全处理，并附带处理说明。" type="warning" show-icon style="margin-bottom:15px"/>
      <el-form label-width="80px">
        <el-form-item label="处理说明" required>
          <el-input v-model="handleForm.remark" type="textarea" rows="3" placeholder="描述清理/修复的过程..." />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="handleVisible = false">取消</el-button>
        <el-button type="success" @click="handleConfirm">提交审核</el-button>
      </template>
    </el-dialog>

    <!-- 关闭验收弹窗 -->
    <el-dialog v-model="closeVisible" title="审核验收结案" width="400px">
      <el-form label-width="80px">
        <el-form-item label="审核意见">
          <el-input v-model="closeRemark" type="textarea" rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="closeVisible = false">取消</el-button>
        <el-button type="primary" @click="handleCloseConfirm">同意结案</el-button>
      </template>
    </el-dialog>

  </div>
</template>

<style scoped>
.incident-view { display: flex; flex-direction: column; gap: 16px; height: 100%;}
.page-header { display: flex; justify-content: space-between; align-items: center; }
.page-title { font-size: 20px; font-weight: 700; }
.header-actions { display: flex; gap: 8px; }
.stat-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
.stat-card { background: #fff; border-radius: 8px; padding: 14px 18px; box-shadow: 0 1px 3px rgba(0,0,0,.08); border-top: 3px solid var(--c); }
.sc-val { font-size: 28px; font-weight: 700; line-height: 1.1; margin-bottom: 6px;}
.sc-label { font-size: 14px; color: #8c8c8c; }
.card-title { font-size: 16px; font-weight: 700; }
.app-card { background: #fff; border-radius: 8px; padding: 16px; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
</style>
