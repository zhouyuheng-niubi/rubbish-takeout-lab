import request from './request'

export interface PatrolPoint {
  id?: number
  name: string
  category: string
  address?: string
  town?: string
  lng?: number
  lat?: number
  managerId?: number
  qrCode?: string
  requiredFrequency: number
  createTime?: string
}

export interface PatrolRecord {
  id?: number
  pointId: number
  staffId: number
  staffName: string
  status: number
  issueDesc?: string
  photos?: string
  checkLng?: number
  checkLat?: number
  distance?: number
  createTime?: string
}

export const getPatrolPoints = (params: any) => {
  return request.get('/patrol/points', { params })
}

export const addPatrolPoint = (data: PatrolPoint) => {
  return request.post('/patrol/points', data)
}

export const updatePatrolPoint = (data: PatrolPoint) => {
  return request.put('/patrol/points', data)
}

export const deletePatrolPoint = (id: number) => {
  return request.delete(`/patrol/points/${id}`)
}

export const getPatrolRecords = (params: any) => {
  return request.get('/patrol/records', { params })
}

export const addPatrolRecord = (data: PatrolRecord) => {
  return request.post('/patrol/records', data)
}
