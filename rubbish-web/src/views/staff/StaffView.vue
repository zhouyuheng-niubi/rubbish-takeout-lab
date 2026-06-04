<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { staffApi } from '@/api'

interface Dept {
  id: number
  name: string
  children?: Dept[]
}

interface Staff {
  id: number
  name: string
  gender: string
  phone: string
  idCard: string
  dept: string
  deptId: number
  role: string
  workType: string
  status: string
  entryDate: string
  address: string
}

const loading = ref(true)
const deptTree = ref<Dept[]>([])
const staffList = ref<Staff[]>([])

const currentDeptId = ref<number | null>(null)
const searchKeyword = ref('')
const filterStatus = ref('')
const selectedStaff = ref<Staff | null>(null)
const drawerVisible = ref(false)
const isEdit = ref(false)

const formData = reactive<Partial<Staff>>({})

const workTypes = ['道路清扫', '压缩车驾驶', '餐厨车驾驶', '洒水清扫', '作业质量巡查', '公厕保洁', '垃圾分拣']
const roles = ['清洁工人', '收运司机', '巡查员', '站长', '调度员', '管理员']

const statusNumMap: Record<number, string> = { 0: '离职', 1: '在职', 2: '请假' }

const filteredList = () => staffList.value.filter(s => {
  const kw = searchKeyword.value
  const match = !kw || s.name.includes(kw) || s.phone.includes(kw)
  const deptMatch = !currentDeptId.value || s.deptId === currentDeptId.value
  const statusMatch = !filterStatus.value || s.status === filterStatus.value
  return match && deptMatch && statusMatch
})

const loadDepts = async () => {
  try {
    const res = await staffApi.getDepts()
    if (res.data) {
      deptTree.value = res.data
    }
  } catch { ElMessage.error('加载部门数据失败') }
}

const loadStaff = async () => {
  try {
    const params: any = { page: 1, size: 200 }
    if (currentDeptId.value) params.deptId = currentDeptId.value
    if (searchKeyword.value) params.name = searchKeyword.value
    const res = await staffApi.getPage(params)
    if (res.data?.records) {
      staffList.value = (res.data.records as any[]).map(s => ({
        id: s.id,
        name: s.name,
        gender: s.gender || '男',
        phone: s.phone || '',
        idCard: s.idCard || '',
        dept: '',
        deptId: s.deptId || 0,
        role: s.role || '',
        workType: s.workType || '',
        status: statusNumMap[s.status] || '在职',
        entryDate: s.entryDate || '',
        address: s.address || '',
      }))
    }
  } catch { ElMessage.error('加载人员数据失败') }
}

const handleAdd = () => {
  isEdit.value = false
  Object.assign(formData, { name: '', gender: '男', phone: '', dept: '', role: '清洁工人', workType: '道路清扫', status: '在职' })
  drawerVisible.value = true
}

const handleEdit = (row: Staff) => {
  isEdit.value = true
  Object.assign(formData, { ...row })
  drawerVisible.value = true
}

const handleSave = async () => {
  if (!formData.name || !formData.phone) {
    ElMessage.warning('请填写必填项')
    return
  }
  try {
    const statusRev: Record<string, number> = { '在职': 1, '请假': 2, '离职': 0 }
    const payload: any = { ...formData, status: statusRev[formData.status || '在职'] ?? 1 }
    if (isEdit.value && formData.id) {
      await staffApi.update(formData.id, payload)
      ElMessage.success('更新成功')
    } else {
      await staffApi.add(payload)
      ElMessage.success('新增成功')
    }
    drawerVisible.value = false
    await loadStaff()
  } catch { ElMessage.error('保存失败') }
}

const handleDelete = async (row: Staff) => {
  await ElMessageBox.confirm(`确定删除人员「${row.name}」？`, '提示', { type: 'warning' })
  try {
    await staffApi.delete(row.id)
    ElMessage.success('已删除')
    await loadStaff()
  } catch { ElMessage.error('删除失败') }
}

const attendanceRecords = ref<any[]>([])

const loadAttendance = async () => {
  try {
    const res = await staffApi.getAttendance({})
    if (res.data) {
      attendanceRecords.value = (res.data as any[]).map(a => ({
        date: a.workDate || '',
        name: a.staffId || '',
        type: a.attendType === 'normal' ? '正常上班' : a.attendType === 'leave' ? '请假' : '缺勤',
        checkIn: a.checkInTime ? new Date(a.checkInTime).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '-',
        checkOut: a.checkOutTime ? new Date(a.checkOutTime).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '-',
        mileage: a.workMileage || 0,
        status: a.status === 0 ? '正常' : a.status === 1 ? '迟到' : a.status === 2 ? '早退' : '缺勤',
      }))
    }
  } catch { /* keep empty */ }
}

const activeTab = ref('list')

onMounted(async () => {
  try {
    await Promise.all([loadDepts(), loadStaff(), loadAttendance()])
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="staff-view">
    <div class="page-header">
      <span class="page-title">👷 环卫人员管理</span>
      <div class="header-actions">
        <el-button type="primary" :icon="'Plus'" @click="handleAdd">新增人员</el-button>
        <el-button :icon="'Download'">导出名册</el-button>
      </div>
    </div>

    <!-- KPI 统计 -->
    <div class="stat-row">
      <div class="stat-card" style="--c:#1677ff">
        <div class="sc-val">{{ staffList.length }}</div><div class="sc-label">在册总人数</div>
      </div>
      <div class="stat-card" style="--c:#52c41a">
        <div class="sc-val" style="color:#52c41a">{{ staffList.filter(s=>s.status==='在职').length }}</div>
        <div class="sc-label">今日在岗</div>
      </div>
      <div class="stat-card" style="--c:#faad14">
        <div class="sc-val" style="color:#faad14">{{ staffList.filter(s=>s.status==='请假').length }}</div>
        <div class="sc-label">请假人数</div>
      </div>
      <div class="stat-card" style="--c:#13c2c2">
        <div class="sc-val" style="color:#13c2c2">4</div>
        <div class="sc-label">今日收运司机</div>
      </div>
      <div class="stat-card" style="--c:#722ed1">
        <div class="sc-val" style="color:#722ed1">2</div>
        <div class="sc-label">巡查人员</div>
      </div>
    </div>

    <el-tabs v-model="activeTab" style="margin-top:4px">
      <el-tab-pane label="👷 人员台账" name="list">
        <div class="content-row">
          <!-- 部门树 -->
          <div class="app-card dept-tree-card">
            <div class="card-title">🏢 组织架构</div>
            <el-tree
              :data="deptTree"
              node-key="id"
              :props="{ label: 'name', children: 'children' }"
              default-expand-all
              highlight-current
              @node-click="(node: Dept) => currentDeptId = node.id === 1 ? null : node.id"
            />
          </div>

          <!-- 人员表格 -->
          <div class="app-card flex-1">
            <div class="toolbar">
              <el-input v-model="searchKeyword" placeholder="姓名/手机号搜索" clearable :prefix-icon="'Search'" style="width:200px" />
              <el-select v-model="filterStatus" placeholder="状态" clearable style="width:110px">
                <el-option label="在职" value="在职" />
                <el-option label="请假" value="请假" />
                <el-option label="离职" value="离职" />
              </el-select>
              <el-tag v-if="currentDeptId" type="info" closable @close="currentDeptId = null">
                {{ staffList.find(s=>s.deptId===currentDeptId)?.dept }}
              </el-tag>
            </div>
            <el-table v-loading="loading" :data="filteredList()" stripe border size="small" style="margin-top:12px" @row-click="(r: Staff) => selectedStaff = r">
              <el-table-column prop="name" label="姓名" width="80" />
              <el-table-column prop="gender" label="性别" width="55" />
              <el-table-column prop="phone" label="手机号" width="120" />
              <el-table-column prop="dept" label="所属队伍" />
              <el-table-column prop="role" label="岗位" width="90" />
              <el-table-column prop="workType" label="工种" />
              <el-table-column label="状态" width="70">
                <template #default="{ row }">
                  <el-tag :type="row.status==='在职'?'success':row.status==='请假'?'warning':'info'" size="small">{{ row.status }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="entryDate" label="入职日期" width="100" />
              <el-table-column label="操作" width="120" fixed="right">
                <template #default="{ row }">
                  <el-button link type="primary" size="small" @click.stop="handleEdit(row)">编辑</el-button>
                  <el-button link type="danger" size="small" @click.stop="handleDelete(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </div>
      </el-tab-pane>

      <el-tab-pane label="📋 今日考勤" name="attendance">
        <div class="app-card">
          <div class="card-title">📍 今日考勤记录（北斗GPS签到）</div>
          <el-table :data="attendanceRecords" stripe border size="small">
            <el-table-column prop="date" label="日期" width="110" />
            <el-table-column prop="name" label="姓名" width="80" />
            <el-table-column prop="type" label="类型" width="90" />
            <el-table-column prop="checkIn" label="签到时间" width="90" />
            <el-table-column prop="checkOut" label="签退时间" width="90" />
            <el-table-column prop="mileage" label="作业里程(km)" width="110">
              <template #default="{ row }">
                <span :style="{ color: row.mileage > 0 ? '#1677ff' : '#8c8c8c' }">{{ row.mileage }}</span>
              </template>
            </el-table-column>
            <el-table-column label="考勤状态" width="90">
              <template #default="{ row }">
                <el-tag :type="row.status==='正常'?'success':'warning'" size="small">{{ row.status }}</el-tag>
              </template>
            </el-table-column>
          </el-table>
          <div style="margin-top:12px;display:flex;gap:10px;align-items:center">
            <el-tag type="info">今日总出勤: 5人</el-tag>
            <el-tag type="warning">请假: 1人</el-tag>
            <el-tag type="success">总作业里程: 136.5km</el-tag>
            <el-button size="small" style="margin-left:auto" :icon="'Download'">导出考勤表</el-button>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 新增/编辑抽屉 -->
    <el-drawer v-model="drawerVisible" :title="isEdit ? '编辑人员信息' : '新增人员'" size="440px">
      <el-form :model="formData" label-width="90px" style="padding: 0 12px">
        <el-form-item label="姓名" required>
          <el-input v-model="formData.name" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="性别">
          <el-radio-group v-model="formData.gender">
            <el-radio value="男">男</el-radio>
            <el-radio value="女">女</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="手机号" required>
          <el-input v-model="formData.phone" placeholder="请输入手机号" />
        </el-form-item>
        <el-form-item label="所属队伍">
          <el-input v-model="formData.dept" placeholder="所属环卫队" />
        </el-form-item>
        <el-form-item label="岗位">
          <el-select v-model="formData.role" style="width:100%">
            <el-option v-for="r in roles" :key="r" :label="r" :value="r" />
          </el-select>
        </el-form-item>
        <el-form-item label="工种">
          <el-select v-model="formData.workType" style="width:100%">
            <el-option v-for="w in workTypes" :key="w" :label="w" :value="w" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="formData.status" style="width:100%">
            <el-option label="在职" value="在职" />
            <el-option label="请假" value="请假" />
            <el-option label="离职" value="离职" />
          </el-select>
        </el-form-item>
        <el-form-item label="入职日期">
          <el-date-picker v-model="formData.entryDate" type="date" value-format="YYYY-MM-DD" style="width:100%" />
        </el-form-item>
        <el-form-item label="家庭地址">
          <el-input v-model="formData.address" placeholder="家庭住址" />
        </el-form-item>
        <div style="display:flex;justify-content:flex-end;gap:12px;margin-top:24px">
          <el-button @click="drawerVisible = false">取消</el-button>
          <el-button type="primary" @click="handleSave">保存</el-button>
        </div>
      </el-form>
    </el-drawer>
  </div>
</template>

<style scoped>
.staff-view { display: flex; flex-direction: column; gap: 16px; }
.page-header { display: flex; justify-content: space-between; align-items: center; }
.page-title { font-size: 20px; font-weight: 700; }
.header-actions { display: flex; gap: 10px; }
.stat-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
.stat-card { background: #fff; border-radius: 8px; padding: 14px 18px; box-shadow: 0 1px 3px rgba(0,0,0,.08); border-top: 3px solid var(--c); }
.sc-val { font-size: 28px; font-weight: 700; color: var(--c); }
.sc-label { font-size: 14px; color: #8c8c8c; margin-top: 4px; }
.card-title { font-size: 16px; font-weight: 700; margin-bottom: 12px; }
.content-row { display: flex; gap: 16px; align-items: flex-start; }
.dept-tree-card { width: 200px; flex-shrink: 0; }
.flex-1 { flex: 1; min-width: 0; }
.toolbar { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
</style>
