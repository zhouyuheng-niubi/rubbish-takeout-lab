<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { kitchenApi, vehicleApi } from '@/api/index'

// ---------- 数据类型 ----------
interface Enterprise {
  id: number; name: string; type: string; contactPerson: string; contactPhone: string
  address: string; town: string; contractStatus: number; dailyWaste: number
  collectFrequency: number; status: number
}
interface Order {
  id: number; orderNo: string; enterpriseId: number; enterpriseName: string
  scheduledDate: string; timePeriod: string; estimatedWeight: number
  actualWeight?: number; vehiclePlate?: string; driver?: string; status: number; remark?: string
  createTime: string
}

// ---------- Tab ----------
const activeTab = ref('orders')

// ---------- 统计 ----------
const stats = ref({ totalEnterprises: 0, contractedEnterprises: 0, totalOrders: 0, pendingOrders: 0, collectingOrders: 0, completedOrders: 0 })
const loadStats = async () => {
  try {
    const res: any = await kitchenApi.getStats()
    if (res.code === 200) stats.value = res.data
  } catch { ElMessage.error('加载统计数据失败') }
}

// ---------- 企业列表 ----------
const enterprises = ref<Enterprise[]>([])
const entTotal = ref(0)
const entLoading = ref(false)
const entQuery = ref({ current: 1, size: 10, keyword: '', type: '' })

const loadEnterprises = async () => {
  entLoading.value = true
  try {
    const res: any = await kitchenApi.getEnterprisePage(entQuery.value)
    if (res.code === 200) { enterprises.value = res.data.records; entTotal.value = res.data.total }
  } catch { ElMessage.error('加载企业列表失败') } finally { entLoading.value = false }
}

const contractStatusMap: Record<number, { text: string; type: string }> = {
  0: { text: '未签约', type: 'info' },
  1: { text: '已签约', type: 'success' },
  2: { text: '已到期', type: 'danger' },
}

// ---------- 新增/编辑企业 ----------
const entDialogVisible = ref(false)
const entForm = ref<Partial<Enterprise>>({})
const isEditEnt = ref(false)

const openAddEnt = () => {
  isEditEnt.value = false
  entForm.value = { type: '餐饮', collectFrequency: 1, dailyWaste: 0 }
  entDialogVisible.value = true
}
const openEditEnt = (row: Enterprise) => {
  isEditEnt.value = true
  entForm.value = { ...row }
  entDialogVisible.value = true
}
const saveEnterprise = async () => {
  if (!entForm.value.name) return ElMessage.warning('请输入企业名称')
  try {
    if (isEditEnt.value) {
      await kitchenApi.updateEnterprise(entForm.value.id!, entForm.value)
    } else {
      await kitchenApi.addEnterprise(entForm.value)
    }
    ElMessage.success(isEditEnt.value ? '更新成功' : '新增成功')
    entDialogVisible.value = false
    loadEnterprises(); loadStats()
  } catch { ElMessage.error('操作失败') }
}

const deleteEnterprise = async (id: number) => {
  await ElMessageBox.confirm('确认删除该企业？', '提示', { type: 'warning' })
  try {
    await kitchenApi.deleteEnterprise(id)
    ElMessage.success('已删除')
    loadEnterprises(); loadStats()
  } catch { ElMessage.error('删除失败') }
}

// ---------- 预约单列表 ----------
const orders = ref<Order[]>([])
const orderTotal = ref(0)
const orderLoading = ref(false)
const orderQuery = ref({ current: 1, size: 10, keyword: '', status: undefined as number | undefined })

const loadOrders = async () => {
  orderLoading.value = true
  try {
    const res: any = await kitchenApi.getOrderPage(orderQuery.value)
    if (res.code === 200) { orders.value = res.data.records; orderTotal.value = res.data.total }
  } catch { ElMessage.error('加载预约单失败') } finally { orderLoading.value = false }
}

const orderStatusMap: Record<number, { text: string; type: string; icon: string }> = {
  0: { text: '待确认', type: 'info', icon: '⏳' },
  1: { text: '已排单', type: 'warning', icon: '📋' },
  2: { text: '收运中', type: 'primary', icon: '🚛' },
  3: { text: '已完成', type: 'success', icon: '✅' },
  4: { text: '已取消', type: 'danger', icon: '❌' },
}

// ---------- 新建预约 ----------
const orderDialogVisible = ref(false)
const allEnterprises = ref<Enterprise[]>([])
const orderForm = ref<any>({ enterpriseId: undefined, scheduledDate: '', timePeriod: '上午', estimatedWeight: 0, remark: '' })

const openNewOrder = async () => {
  try {
    const res: any = await kitchenApi.getAllEnterprises()
    if (res.code === 200) allEnterprises.value = res.data
  } catch { ElMessage.error('加载企业列表失败') }
  orderForm.value = { enterpriseId: undefined, scheduledDate: '', timePeriod: '上午', estimatedWeight: 0, remark: '' }
  orderDialogVisible.value = true
}

const submitOrder = async () => {
  if (!orderForm.value.enterpriseId) return ElMessage.warning('请选择企业')
  const ent = allEnterprises.value.find(e => e.id === orderForm.value.enterpriseId)
  const payload = { ...orderForm.value, enterpriseName: ent?.name || '' }
  try {
    const res: any = await kitchenApi.createOrder(payload)
    if (res.code === 200) {
      ElMessage.success('预约已提交')
      orderDialogVisible.value = false
      loadOrders(); loadStats()
    }
  } catch { ElMessage.error('提交失败') }
}

// ---------- 排单确认 ----------
const confirmDialogVisible = ref(false)
const confirmForm = ref<any>({ vehiclePlate: '', driver: '' })
const currentOrderId = ref(0)

const openConfirm = (row: Order) => {
  currentOrderId.value = row.id
  confirmForm.value = { vehiclePlate: '', driver: '' }
  confirmDialogVisible.value = true
}
const doConfirm = async () => {
  try {
    const res: any = await kitchenApi.confirmOrder(currentOrderId.value, confirmForm.value)
    if (res.code === 200) { ElMessage.success('排单成功'); confirmDialogVisible.value = false; loadOrders(); loadStats() }
  } catch { ElMessage.error('排单失败') }
}

// ---------- 开始收运 ----------
const startCollection = async (row: Order) => {
  try {
    const res: any = await kitchenApi.startCollection(row.id)
    if (res.code === 200) { ElMessage.success('已开始收运'); loadOrders(); loadStats() }
  } catch { ElMessage.error('操作失败') }
}

// ---------- 完成收运 ----------
const completeDialogVisible = ref(false)
const completeWeight = ref(0)

const openComplete = (row: Order) => {
  currentOrderId.value = row.id
  completeWeight.value = row.estimatedWeight
  completeDialogVisible.value = true
}
const doComplete = async () => {
  try {
    const res: any = await kitchenApi.completeOrder(currentOrderId.value, { actualWeight: completeWeight.value })
    if (res.code === 200) { ElMessage.success('收运完成'); completeDialogVisible.value = false; loadOrders(); loadStats() }
  } catch { ElMessage.error('操作失败') }
}

// ---------- 取消预约 ----------
const cancelOrder = async (row: Order) => {
  await ElMessageBox.confirm('确认取消该预约单？', '提示', { type: 'warning' })
  try {
    const res: any = await kitchenApi.cancelOrder(row.id)
    if (res.code === 200) { ElMessage.success('已取消'); loadOrders(); loadStats() }
  } catch { ElMessage.error('操作失败') }
}

// ---------- 今日收运摘要 ----------
const todayWeight = computed(() => {
  return orders.value.filter(o => o.status === 3).reduce((sum, o) => sum + (o.actualWeight || 0), 0)
})

onMounted(() => {
  loadStats()
  loadOrders()
  loadEnterprises()
})
</script>

<template>
  <div class="kitchen-view">
    <div class="page-header">
      <span class="page-title">🍽️ 餐厨收运管理</span>
      <div class="header-actions">
        <el-button type="primary" @click="openNewOrder">+ 新建预约</el-button>
        <el-button @click="openAddEnt">+ 新增企业</el-button>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="stat-row">
      <div class="stat-card" style="--c:#1677ff">
        <div class="sc-val" style="color:#1677ff">{{ stats.totalEnterprises }}</div>
        <div class="sc-label">签约企业总数</div>
      </div>
      <div class="stat-card" style="--c:#52c41a">
        <div class="sc-val" style="color:#52c41a">{{ stats.contractedEnterprises }}</div>
        <div class="sc-label">有效签约</div>
      </div>
      <div class="stat-card" style="--c:#faad14">
        <div class="sc-val" style="color:#faad14">{{ stats.pendingOrders }}</div>
        <div class="sc-label">待确认预约</div>
      </div>
      <div class="stat-card" style="--c:#13c2c2">
        <div class="sc-val" style="color:#13c2c2">{{ stats.collectingOrders }}</div>
        <div class="sc-label">收运中</div>
      </div>
      <div class="stat-card" style="--c:#722ed1">
        <div class="sc-val" style="color:#722ed1">{{ todayWeight.toFixed(0) }} kg</div>
        <div class="sc-label">今日已收运重量</div>
      </div>
    </div>

    <!-- Tabs -->
    <el-tabs v-model="activeTab" class="app-card" style="margin-top:2px">
      <!-- ===== 预约收运单 ===== -->
      <el-tab-pane label="📦 预约收运单" name="orders">
        <div class="toolbar">
          <el-input v-model="orderQuery.keyword" placeholder="搜索单号/企业名" clearable style="width:200px" />
          <el-select v-model="orderQuery.status" placeholder="按状态" clearable style="width:120px">
            <el-option label="待确认" :value="0" />
            <el-option label="已排单" :value="1" />
            <el-option label="收运中" :value="2" />
            <el-option label="已完成" :value="3" />
            <el-option label="已取消" :value="4" />
          </el-select>
          <el-button type="primary" icon="Search" @click="loadOrders">查询</el-button>
        </div>
        <el-table :data="orders" v-loading="orderLoading" stripe border size="small" row-key="id">
          <el-table-column prop="orderNo" label="预约单号" width="170" />
          <el-table-column prop="enterpriseName" label="企业名称" min-width="160" show-overflow-tooltip />
          <el-table-column prop="scheduledDate" label="预约日期" width="110" />
          <el-table-column prop="timePeriod" label="时段" width="70" align="center" />
          <el-table-column label="预估/实际(kg)" width="130" align="center">
            <template #default="{ row }">
              {{ row.estimatedWeight }}
              <template v-if="row.actualWeight"> / <b style="color:#52c41a">{{ row.actualWeight }}</b></template>
            </template>
          </el-table-column>
          <el-table-column prop="vehiclePlate" label="车辆" width="100" />
          <el-table-column prop="driver" label="司机" width="80" />
          <el-table-column label="状态" width="100" align="center">
            <template #default="{ row }">
              <el-tag v-if="orderStatusMap[row.status]" :type="orderStatusMap[row.status].type as any" size="small">
                {{ orderStatusMap[row.status].icon }} {{ orderStatusMap[row.status].text }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="200" fixed="right" align="center">
            <template #default="{ row }">
              <el-button v-if="row.status === 0" link type="warning" size="small" @click="openConfirm(row)">排单</el-button>
              <el-button v-if="row.status === 1" link type="primary" size="small" @click="startCollection(row)">开始收运</el-button>
              <el-button v-if="row.status === 2" link type="success" size="small" @click="openComplete(row)">回单确认</el-button>
              <el-button v-if="row.status <= 1" link type="danger" size="small" @click="cancelOrder(row)">取消</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div style="margin-top:12px; display:flex; justify-content:flex-end">
          <el-pagination v-model:current-page="orderQuery.current" v-model:page-size="orderQuery.size" :total="orderTotal" layout="total, prev, pager, next" @current-change="loadOrders" />
        </div>
      </el-tab-pane>

      <!-- ===== 签约企业管理 ===== -->
      <el-tab-pane label="🏢 签约企业管理" name="enterprises">
        <div class="toolbar">
          <el-input v-model="entQuery.keyword" placeholder="搜索企业名/联系人" clearable style="width:200px" />
          <el-select v-model="entQuery.type" placeholder="企业类型" clearable style="width:120px">
            <el-option label="餐饮" value="餐饮" />
            <el-option label="酒店" value="酒店" />
            <el-option label="学校" value="学校" />
            <el-option label="机关食堂" value="机关食堂" />
            <el-option label="其他" value="其他" />
          </el-select>
          <el-button type="primary" icon="Search" @click="loadEnterprises">查询</el-button>
        </div>
        <el-table :data="enterprises" v-loading="entLoading" stripe border size="small" row-key="id">
          <el-table-column prop="name" label="企业名称" min-width="160" show-overflow-tooltip />
          <el-table-column prop="type" label="类型" width="90" align="center" />
          <el-table-column prop="contactPerson" label="联系人" width="80" />
          <el-table-column prop="contactPhone" label="联系电话" width="130" />
          <el-table-column prop="address" label="地址" min-width="180" show-overflow-tooltip />
          <el-table-column prop="town" label="镇街" width="80" />
          <el-table-column label="签约状态" width="90" align="center">
            <template #default="{ row }">
              <el-tag v-if="contractStatusMap[row.contractStatus]" :type="contractStatusMap[row.contractStatus].type as any" size="small">
                {{ contractStatusMap[row.contractStatus].text }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="dailyWaste" label="日均产废(kg)" width="110" align="center" />
          <el-table-column prop="collectFrequency" label="频次/日" width="70" align="center" />
          <el-table-column label="操作" width="130" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openEditEnt(row)">编辑</el-button>
              <el-button link type="danger" size="small" @click="deleteEnterprise(row.id)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div style="margin-top:12px; display:flex; justify-content:flex-end">
          <el-pagination v-model:current-page="entQuery.current" v-model:page-size="entQuery.size" :total="entTotal" layout="total, prev, pager, next" @current-change="loadEnterprises" />
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 收运流程引导 -->
    <div class="app-card" style="margin-top:2px">
      <div class="card-title" style="margin-bottom:16px">🔄 餐厨收运标准化流程</div>
      <el-steps :active="5" align-center>
        <el-step title="企业预约" description="签约单位通过系统/微信预约收运" />
        <el-step title="调度排单" description="调度中心确认并分配车辆司机" />
        <el-step title="上门收运" description="司机到达企业门口收运餐厨垃圾" />
        <el-step title="称重回单" description="运回中转站称重，录入实际重量" />
        <el-step title="台账归档" description="电子联单归档，数据进入考核系统" />
      </el-steps>
    </div>

    <!-- ===== 新建预约Dialog ===== -->
    <el-dialog v-model="orderDialogVisible" title="新建餐厨收运预约" width="500px">
      <el-form :model="orderForm" label-width="90px">
        <el-form-item label="预约企业" required>
          <el-select v-model="orderForm.enterpriseId" placeholder="选择企业" style="width:100%" filterable>
            <el-option v-for="e in allEnterprises" :key="e.id" :label="e.name + ' (' + e.type + ')'" :value="e.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="预约日期" required>
          <el-input v-model="orderForm.scheduledDate" placeholder="如 2026-03-17" />
        </el-form-item>
        <el-form-item label="收运时段">
          <el-radio-group v-model="orderForm.timePeriod">
            <el-radio value="上午">上午</el-radio>
            <el-radio value="下午">下午</el-radio>
            <el-radio value="晚上">晚上</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="预估重量">
          <el-input-number v-model="orderForm.estimatedWeight" :min="0" :step="10" />
          <span style="margin-left:8px; color:#8c8c8c">kg</span>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="orderForm.remark" type="textarea" :rows="2" placeholder="特殊注意事项..." />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="orderDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitOrder">提交预约</el-button>
      </template>
    </el-dialog>

    <!-- ===== 排单确认Dialog ===== -->
    <el-dialog v-model="confirmDialogVisible" title="确认排单" width="400px">
      <el-form :model="confirmForm" label-width="80px">
        <el-form-item label="车牌号">
          <el-input v-model="confirmForm.vehiclePlate" placeholder="如 川DA0004" />
        </el-form-item>
        <el-form-item label="司机">
          <el-input v-model="confirmForm.driver" placeholder="收运司机姓名" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="confirmDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="doConfirm">确认排单</el-button>
      </template>
    </el-dialog>

    <!-- ===== 完成收运Dialog ===== -->
    <el-dialog v-model="completeDialogVisible" title="回单确认 - 录入实际重量" width="380px">
      <el-form label-width="90px">
        <el-form-item label="实际重量">
          <el-input-number v-model="completeWeight" :min="0" :step="5" />
          <span style="margin-left:8px; color:#8c8c8c">kg</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="completeDialogVisible = false">取消</el-button>
        <el-button type="success" @click="doComplete">确认完成</el-button>
      </template>
    </el-dialog>

    <!-- ===== 企业新增/编辑Dialog ===== -->
    <el-dialog v-model="entDialogVisible" :title="isEditEnt ? '编辑企业' : '新增签约企业'" width="540px">
      <el-form :model="entForm" label-width="90px">
        <el-form-item label="企业名称" required>
          <el-input v-model="entForm.name" placeholder="企业全称" />
        </el-form-item>
        <el-form-item label="企业类型">
          <el-select v-model="entForm.type" style="width:100%">
            <el-option label="餐饮" value="餐饮" />
            <el-option label="酒店" value="酒店" />
            <el-option label="学校" value="学校" />
            <el-option label="机关食堂" value="机关食堂" />
            <el-option label="其他" value="其他" />
          </el-select>
        </el-form-item>
        <el-form-item label="联系人">
          <el-input v-model="entForm.contactPerson" />
        </el-form-item>
        <el-form-item label="联系电话">
          <el-input v-model="entForm.contactPhone" />
        </el-form-item>
        <el-form-item label="详细地址">
          <el-input v-model="entForm.address" />
        </el-form-item>
        <el-form-item label="所属镇街">
          <el-input v-model="entForm.town" placeholder="如：雁江镇/资城街道" />
        </el-form-item>
        <el-form-item label="日均产废量">
          <el-input-number v-model="entForm.dailyWaste" :min="0" :step="10" />
          <span style="margin-left:8px; color:#8c8c8c">kg</span>
        </el-form-item>
        <el-form-item label="收运频次">
          <el-input-number v-model="entForm.collectFrequency" :min="1" :max="5" />
          <span style="margin-left:8px; color:#8c8c8c">次/日</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="entDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveEnterprise">{{ isEditEnt ? '保存' : '新增' }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.kitchen-view { display: flex; flex-direction: column; gap: 16px; height: 100%; }
.page-header { display: flex; justify-content: space-between; align-items: center; }
.page-title { font-size: 20px; font-weight: 700; }
.header-actions { display: flex; gap: 8px; }
.stat-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
.stat-card { background: #fff; border-radius: 8px; padding: 14px 18px; box-shadow: 0 1px 3px rgba(0,0,0,.08); border-top: 3px solid var(--c); }
.sc-val { font-size: 28px; font-weight: 700; line-height: 1.1; margin-bottom: 6px; }
.sc-label { font-size: 14px; color: #8c8c8c; }
.app-card { background: #fff; border-radius: 8px; padding: 16px; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
.card-title { font-size: 16px; font-weight: 700; }
.toolbar { display: flex; gap: 10px; margin-bottom: 12px; }
</style>
