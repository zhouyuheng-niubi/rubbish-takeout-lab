import request from './request'

// ======== 认证接口 ========
export const authApi = {
  login: (username: string, password: string) =>
    request.post('/auth/login', { username, password }),
  getUserInfo: () =>
    request.get('/auth/info'),
}

// ======== 驾驶舱接口 ========
export const dashboardApi = {
  getKpi: () => request.get('/dashboard/kpi'),
  getTrend: () => request.get('/dashboard/trend'),
  getTownRank: () => request.get('/dashboard/town-rank'),
  getAlerts: () => request.get('/dashboard/alerts'),
}

// ======== 垃圾桶接口 ========
export const binApi = {
  getAll: () => request.get('/bins/all'),
  getPage: (params: { current?: number; size?: number; town?: string; status?: number }) =>
    request.get('/bins/page', { params }),
  getFull: () => request.get('/bins/full'),
  getStats: () => request.get('/bins/stats'),
  getById: (id: number) => request.get(`/bins/${id}`),
  add: (data: any) => request.post('/bins', data),
  update: (id: number, data: any) => request.put(`/bins/${id}`, data),
  report: (payload: any) => request.post('/bins/report', payload),
}

// ======== 车辆接口 ========
export const vehicleApi = {
  getAll: () => request.get('/vehicles/all'),
  getOnline: () => request.get('/vehicles/online'),
  getPage: (params: { current?: number; size?: number; status?: number }) =>
    request.get('/vehicles/page', { params }),
  getStats: () => request.get('/vehicles/stats'),
  updateGps: (payload: any) => request.post('/vehicles/gps', payload),
}

// ======== 告警接口 ========
export const alertApi = {
  getPending: () => request.get('/alerts/pending'),
  countToday: () => request.get('/alerts/count-today'),
  getPage: (params?: { current?: number; size?: number }) =>
    request.get('/alerts/page', { params }),
  getStats: () => request.get('/alerts/stats'),
  add: (data: any) => request.post('/alerts', data),
  handle: (id: number, status: number, handler: string) =>
    request.put(`/alerts/${id}/handle`, { status, handler }),
}

// ======== 人员管理接口 ========
export const staffApi = {
  getDepts: () => request.get('/staff/dept-tree'),
  getPage: (params: { page?: number; size?: number; deptId?: number; name?: string }) =>
    request.get('/staff/page', { params }),
  getById: (id: number) => request.get(`/staff/${id}`),
  add: (data: any) => request.post('/staff', data),
  update: (id: number, data: any) => request.put(`/staff/${id}`, data),
  delete: (id: number) => request.delete(`/staff/${id}`),
  getAttendance: (params: { staffId?: number; date?: string }) =>
    request.get('/staff/attendance', { params }),
}

// ======== 作业质量监督接口 ========
export const patrolApi = {
  getPatrolPoints: (params?: any) => request.get('/patrol/points', { params }),
  addPatrolPoint: (data: any) => request.post('/patrol/points', data),
  getRecords: (params?: any) => request.get('/patrol/records', { params }),
  addRecord: (data: any) => request.post('/patrol/records', data),
  scanQrCode: (pointCode: string, staffId: number, lat: number, lng: number) =>
    request.post('/patrol/scan', { pointCode, staffId, lat, lng }),
}

// ======== 事件工单接口 ========
export const incidentApi = {
  getPage: (params?: any) => request.get('/incidents/page', { params }),
  getById: (id: number) => request.get(`/incidents/${id}`),
  create: (data: any) => request.post('/incidents', data),
  assign: (id: number, assigneeId: number) =>
    request.put(`/incidents/${id}/assign`, { assigneeId }),
  handle: (id: number, data: any) =>
    request.put(`/incidents/${id}/handle`, data),
  close: (id: number, remark: string) =>
    request.put(`/incidents/${id}/close`, { remark }),
  getStats: () => request.get('/incidents/stats'),
}

// ======== 收运任务接口 ========
export const taskApi = {
  getPage: (params?: any) => request.get('/tasks/page', { params }),
  create: (data: any) => request.post('/tasks', data),
  start: (id: number) => request.put(`/tasks/${id}/start`),
  updateProgress: (id: number, progress: number) => request.put(`/tasks/${id}/progress`, { progress }),
  assign: (id: number, vehicleId: number, vehiclePlate: string) => 
    request.put(`/tasks/${id}/assign`, { vehicleId, vehiclePlate })
}

// ======== 评价考核接口 ========
export const assessmentApi = {
  getPage: (params?: any) => request.get('/assessments/page', { params }),
  create: (data: any) => request.post('/assessments', data),
  getStats: () => request.get('/assessments/stats'),
}

// ======== 餐厨收运接口 ========
export const kitchenApi = {
  // 企业管理
  getEnterprisePage: (params?: any) => request.get('/kitchen/enterprises/page', { params }),
  getAllEnterprises: () => request.get('/kitchen/enterprises/all'),
  addEnterprise: (data: any) => request.post('/kitchen/enterprises', data),
  updateEnterprise: (id: number, data: any) => request.put(`/kitchen/enterprises/${id}`, data),
  deleteEnterprise: (id: number) => request.delete(`/kitchen/enterprises/${id}`),
  // 预约收运单
  getOrderPage: (params?: any) => request.get('/kitchen/orders/page', { params }),
  createOrder: (data: any) => request.post('/kitchen/orders', data),
  confirmOrder: (id: number, data: any) => request.put(`/kitchen/orders/${id}/confirm`, data),
  startCollection: (id: number) => request.put(`/kitchen/orders/${id}/start`),
  completeOrder: (id: number, data: any) => request.put(`/kitchen/orders/${id}/complete`, data),
  cancelOrder: (id: number) => request.put(`/kitchen/orders/${id}/cancel`),
  // 统计
  getStats: () => request.get('/kitchen/stats'),
}

// ======== 环保监测接口 ========
export const envApi = {
  getData: (params?: any) => request.get('/env/latest', { params }),
  getAlerts: (params?: any) => request.get('/env/alerts', { params }),
}

// ======== 公厕接口 ========
export const toiletApi = {
  getPage: (params?: any) => request.get('/toilets/page', { params }),
  getAll: () => request.get('/toilets/all'),
  getById: (id: number) => request.get(`/toilets/${id}`),
  add: (data: any) => request.post('/toilets', data),
  update: (id: number, data: any) => request.put(`/toilets/${id}`, data),
  report: (payload: any) => request.post('/toilets/report', payload),
  getStats: () => request.get('/toilets/stats'),
}

// ======== 中转站接口 ========
export const stationApi = {
  getPage: (params?: any) => request.get('/stations/page', { params }),
  getAll: () => request.get('/stations/all'),
  getById: (id: number) => request.get(`/stations/${id}`),
  add: (data: any) => request.post('/stations', data),
  update: (id: number, data: any) => request.put(`/stations/${id}`, data),
  getRecords: (id: number, limit?: number) => request.get(`/stations/${id}/records`, { params: { limit } }),
  addRecord: (id: number, data: any) => request.post(`/stations/${id}/records`, data),
  getStats: () => request.get('/stations/stats'),
}

// ======== 危废联单接口 ========
export const hazardApi = {
  getPage: (params?: any) => request.get('/hazard/page', { params }),
  add: (data: any) => request.post('/hazard', data),
  update: (id: number, data: any) => request.put(`/hazard/${id}`, data),
  getStats: () => request.get('/hazard/stats'),
}

// ======== 摄像头接口 ========
export const cameraApi = {
  getPage: (params?: any) => request.get('/cameras/page', { params }),
  getAll: () => request.get('/cameras/all'),
  add: (data: any) => request.post('/cameras', data),
  update: (id: number, data: any) => request.put(`/cameras/${id}`, data),
  delete: (id: number) => request.delete(`/cameras/${id}`),
  getStats: () => request.get('/cameras/stats'),
}

// ======== 污水管理接口 ========
export const sewageApi = {
  getRealtime: () => request.get('/sewage/realtime'),
  getTrend: (limit?: number) => request.get('/sewage/trend', { params: { limit } }),
  getRecordPage: (params?: any) => request.get('/sewage/records/page', { params }),
  getEquipments: () => request.get('/sewage/equipments'),
  updateEquipmentStatus: (id: number, data: any) => request.put(`/sewage/equipments/${id}/status`, data),
  getStats: () => request.get('/sewage/stats'),
}
