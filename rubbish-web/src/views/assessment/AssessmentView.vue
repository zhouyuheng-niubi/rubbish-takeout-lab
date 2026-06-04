<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as echarts from 'echarts'
import { assessmentApi, staffApi } from '@/api/index'

// ========== 统计 KPI ==========
const stats = ref({ excellent: 0, good: 0, qualified: 0, unqualified: 0 })

// ========== 列表数据 ==========
const loading = ref(false)
const list = ref<any[]>([])
const total = ref(0)
const query = ref({ current: 1, size: 10, targetType: '', period: '' })

// ========== 图表 ==========
let scoreChart: echarts.ECharts | null = null
const scoreRef = ref<HTMLDivElement>()
let trendChart: echarts.ECharts | null = null
const trendRef = ref<HTMLDivElement>()

// ========== 新建对话框 ==========
const dialogVisible = ref(false)
const submitForm = ref<any>({
  targetType: 'dept',
  targetName: '',
  period: '',
  autoScore: null,
  manualScore: null,
  evaluator: '',
})

const totalScore = computed(() => {
  const a = Number(submitForm.value.autoScore) || 0
  const m = Number(submitForm.value.manualScore) || 0
  return parseFloat(((a * 0.7) + (m * 0.3)).toFixed(2))
})

const periods = [
  '2026-01', '2026-02', '2026-03'
]

const levelColor: Record<string, string> = {
  '优秀': 'success', '良好': 'primary', '合格': 'warning', '不合格': 'danger'
}

const loadList = async () => {
  loading.value = true
  try {
    const res: any = await assessmentApi.getPage(query.value)
    if (res.code === 200) {
      list.value = res.data.records
      total.value = res.data.total
    }
  } finally {
    loading.value = false
  }
}

const loadStats = async () => {
  try {
    const res: any = await assessmentApi.getStats()
    if (res.code === 200) stats.value = res.data
  } catch { ElMessage.error('加载考核统计失败') }
}

const submitAssessment = async () => {
  if (!submitForm.value.targetName || !submitForm.value.period) {
    ElMessage.warning('请完整填写考核对象和Maintainer期')
    return
  }
  const payload = { ...submitForm.value, score: totalScore.value }
  try {
    const res: any = await assessmentApi.create(payload)
    if (res.code === 200) {
      ElMessage.success('考核记录已保存')
      dialogVisible.value = false
      loadList()
      loadStats()
      updateCharts()
    }
  } catch {
    ElMessage.error('保存失败，请重试')
  }
}

const updateCharts = () => {
  if (scoreChart) {
    scoreChart.setOption({
      tooltip: { trigger: 'item' },
      legend: { bottom: 0, itemWidth: 10, itemHeight: 10 },
      series: [{
        type: 'pie',
        radius: ['45%', '75%'],
        center: ['50%', '45%'],
        data: [
          { value: stats.value.excellent, name: '优秀', itemStyle: { color: '#52c41a' } },
          { value: stats.value.good, name: '良好', itemStyle: { color: '#1677ff' } },
          { value: stats.value.qualified, name: '合格', itemStyle: { color: '#faad14' } },
          { value: stats.value.unqualified, name: '不合格', itemStyle: { color: '#ff4d4f' } },
        ],
        label: { formatter: '{b}\n{c}个' },
      }],
    })
  }
  if (trendChart) {
    const monthLabels = periods.map(p => p.replace('2026-', '') + '月')
    const deptAvg = periods.map(p => {
      const items = list.value.filter(r => r.period === p && r.targetType === 'dept')
      if (!items.length) return null
      return Math.round(items.reduce((s: number, r: any) => s + (r.score || 0), 0) / items.length)
    })
    const staffAvg = periods.map(p => {
      const items = list.value.filter(r => r.period === p && r.targetType === 'staff')
      if (!items.length) return null
      return Math.round(items.reduce((s: number, r: any) => s + (r.score || 0), 0) / items.length)
    })
    trendChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { top: 0, data: ['部门平均分', '人员平均分'] },
      grid: { left: 40, right: 20, top: 35, bottom: 20 },
      xAxis: { type: 'category', data: monthLabels },
      yAxis: { type: 'value', min: 50, max: 100 },
      series: [
        { name: '部门平均分', type: 'line', smooth: true, data: deptAvg, itemStyle: { color: '#1677ff' }, areaStyle: { opacity: 0.1 } },
        { name: '人员平均分', type: 'line', smooth: true, data: staffAvg, itemStyle: { color: '#52c41a' }, areaStyle: { opacity: 0.1 } },
      ],
    })
  }
}

onMounted(() => {
  if (scoreRef.value) scoreChart = echarts.init(scoreRef.value)
  if (trendRef.value) trendChart = echarts.init(trendRef.value)
  loadList()
  loadStats()
  updateCharts()
  window.addEventListener('resize', handleResize)
})
onUnmounted(() => {
  scoreChart?.dispose()
  trendChart?.dispose()
  window.removeEventListener('resize', handleResize)
})
const handleResize = () => { scoreChart?.resize(); trendChart?.resize() }
</script>

<template>
  <div class="assessment-view">
    <!-- KPI 统计 -->
    <div class="stat-row">
      <div class="stat-card" style="--c:#52c41a">
        <div class="sc-val" style="color:#52c41a">{{ stats.excellent }}</div>
        <div class="sc-label">优秀</div>
      </div>
      <div class="stat-card" style="--c:#1677ff">
        <div class="sc-val" style="color:#1677ff">{{ stats.good }}</div>
        <div class="sc-label">良好</div>
      </div>
      <div class="stat-card" style="--c:#faad14">
        <div class="sc-val" style="color:#faad14">{{ stats.qualified }}</div>
        <div class="sc-label">合格</div>
      </div>
      <div class="stat-card" style="--c:#ff4d4f">
        <div class="sc-val" style="color:#ff4d4f">{{ stats.unqualified }}</div>
        <div class="sc-label">不合格</div>
      </div>
    </div>

    <!-- 图表区 -->
    <div class="charts-row">
      <el-card shadow="hover">
        <template #header><div class="card-title">📊 等级分布</div></template>
        <div ref="scoreRef" style="height:220px" />
      </el-card>
      <el-card shadow="hover">
        <template #header><div class="card-title">📈 月度考核趋势</div></template>
        <div ref="trendRef" style="height:220px" />
      </el-card>
    </div>

    <!-- 考核指标说明 -->
    <el-card shadow="hover">
      <template #header>
        <div class="card-title">📋 考核指标体系（自动计分 70% + 人工打分 30%）</div>
      </template>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-descriptions title="自动采集指标（系统自动计算）" :column="1" border size="small">
            <el-descriptions-item label="出勤率">按GPS签到记录自动统计，每月出勤率满100%得满分</el-descriptions-item>
            <el-descriptions-item label="巡查完成率">必巡点二维码扫码到达率，完成率100%为满分</el-descriptions-item>
            <el-descriptions-item label="工单及时处理率">被分配工单在规定时限内处理完成的比例</el-descriptions-item>
            <el-descriptions-item label="收运里程达标率">实际收运里程与计划里程的比值</el-descriptions-item>
          </el-descriptions>
        </el-col>
        <el-col :span="12">
          <el-descriptions title="人工评分指标（管理人员现场打分）" :column="1" border size="small">
            <el-descriptions-item label="作业规范性">操作规范、安全生产、设备使用</el-descriptions-item>
            <el-descriptions-item label="服务态度">居民投诉率、服务质量评价</el-descriptions-item>
            <el-descriptions-item label="车辆保养">日常保养是否到位、车况整洁度</el-descriptions-item>
            <el-descriptions-item label="团队协作">与调度、同事协作配合情况</el-descriptions-item>
          </el-descriptions>
        </el-col>
      </el-row>
    </el-card>

    <!-- 考核记录列表 -->
    <el-card shadow="hover">
      <template #header>
        <div class="list-header">
          <div class="card-title">📁 考核记录台账</div>
          <div style="display:flex;gap:8px">
            <el-select v-model="query.targetType" placeholder="对象类型" size="small" style="width:110px" clearable @change="loadList">
              <el-option label="部门/镇街" value="dept" />
              <el-option label="个人" value="staff" />
            </el-select>
            <el-select v-model="query.period" placeholder="考核Maintainer期" size="small" style="width:110px" clearable @change="loadList">
              <el-option v-for="p in periods" :key="p" :label="p" :value="p" />
            </el-select>
            <el-button type="primary" size="small" @click="dialogVisible = true">+ 录入考核</el-button>
          </div>
        </div>
      </template>

      <el-table :data="list" v-loading="loading" stripe border size="small">
        <el-table-column prop="targetType" label="类型" width="80">
          <template #default="{ row }">
            <el-tag size="small" :type="row.targetType === 'dept' ? 'primary' : 'info'">
              {{ row.targetType === 'dept' ? '部门' : '个人' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="targetName" label="考核对象" width="120" />
        <el-table-column prop="period" label="考核Maintainer期" width="90" />
        <el-table-column prop="autoScore" label="自动分" width="80" />
        <el-table-column prop="manualScore" label="人工分" width="80" />
        <el-table-column prop="score" label="综合得分" width="90">
          <template #default="{ row }">
            <strong :style="{ color: Number(row.score) >= 90 ? '#52c41a' : Number(row.score) >= 60 ? '#faad14' : '#ff4d4f' }">
              {{ row.score }}
            </strong>
          </template>
        </el-table-column>
        <el-table-column prop="level" label="等级" width="80">
          <template #default="{ row }">
            <el-tag :type="levelColor[row.level] as any" size="small">{{ row.level }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="evaluator" label="考核人" width="90" />
        <el-table-column prop="createTime" label="录入时间" show-overflow-tooltip>
          <template #default="{ row }">{{ row.createTime?.substring(0, 10) }}</template>
        </el-table-column>
      </el-table>

      <div style="margin-top:12px;display:flex;justify-content:flex-end">
        <el-pagination
          v-model:current-page="query.current"
          v-model:page-size="query.size"
          :total="total"
          layout="total, prev, pager, next"
          @change="loadList"
          size="small"
        />
      </div>
    </el-card>

    <!-- 新建考核对话框 -->
    <el-dialog v-model="dialogVisible" title="录入考核结果" width="520px">
      <el-form :model="submitForm" label-width="90px" size="default">
        <el-form-item label="考核对象">
          <el-select v-model="submitForm.targetType" style="width:110px;margin-right:8px">
            <el-option label="部门/镇街" value="dept" />
            <el-option label="个人" value="staff" />
          </el-select>
          <el-input v-model="submitForm.targetName" placeholder="名称" style="width:220px" />
        </el-form-item>
        <el-form-item label="考核Maintainer期">
          <el-select v-model="submitForm.period" style="width:160px">
            <el-option v-for="p in periods" :key="p" :label="p" :value="p" />
          </el-select>
        </el-form-item>
        <el-form-item label="系统自动分">
          <el-input-number v-model="submitForm.autoScore" :min="0" :max="100" :precision="1" />
          <span style="margin-left:8px;color:#8c8c8c;font-size:14px">（权重 70%）</span>
        </el-form-item>
        <el-form-item label="人工打分">
          <el-input-number v-model="submitForm.manualScore" :min="0" :max="100" :precision="1" />
          <span style="margin-left:8px;color:#8c8c8c;font-size:14px">（权重 30%）</span>
        </el-form-item>
        <el-form-item label="综合得分">
          <el-statistic :value="totalScore" :precision="2" style="display:inline-block" />
          <el-tag style="margin-left:12px" :type="totalScore >= 90 ? 'success' : totalScore >= 80 ? 'primary' : totalScore >= 60 ? 'warning' : 'danger'">
            {{ totalScore >= 90 ? '优秀' : totalScore >= 80 ? '良好' : totalScore >= 60 ? '合格' : '不合格' }}
          </el-tag>
        </el-form-item>
        <el-form-item label="考核人">
          <el-input v-model="submitForm.evaluator" placeholder="填写考核人姓名" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitAssessment">保存结果</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.assessment-view { display: flex; flex-direction: column; gap: 16px; }
.stat-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.stat-card { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 3px rgba(0,0,0,.08); border-top: 3px solid var(--c); }
.sc-val { font-size: 30px; font-weight: 700; color: var(--c); }
.sc-label { font-size: 15px; color: #8c8c8c; margin-top: 4px; }
.charts-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.card-title { font-size: 16px; font-weight: 700; margin: 0; }
.list-header { display: flex; justify-content: space-between; align-items: center; }
:deep(.el-card__header) { padding: 12px 20px; border-bottom: 1px solid #f0f0f0; background: #fafafa; }
:deep(.el-card__body) { padding: 20px; }
</style>
