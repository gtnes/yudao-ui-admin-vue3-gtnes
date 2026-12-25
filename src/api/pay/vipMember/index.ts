import request from '@/config/axios'

/** 会员列表查询参数 */
export interface VipMemberPageReqVO {
  deviceFingerprint?: string // 设备指纹（模糊）
  packageName?: string // 套餐名称（模糊）
  appName?: string // 软件名称（模糊）
}

/** 会员列表项 */
export interface VipMemberRespVO {
  id: number
  deviceFingerprint: string
  ip?: string // 最近上报的 IP 地址（来自软件使用记录）
  platform?: number // 软件平台: 1=win, 3=macOS, 5=Linux（来自软件使用记录）
  appName?: string
  appType?: number
  packageId: number
  packageName: string
  totalQuota: number // 总次数；-1 表示不限次数
  usedQuota: number // 已用次数
  remainingQuota: number // 剩余次数；-1 表示不限次数
  expireTime?: Date
  payOrderId?: number
  createTime?: Date
}

/** 手动调整会员次数请求 */
export interface VipMemberQuotaAdjustReqVO {
  id: number
  mode: 'add' | 'reset' // add=补次（总次数+N），reset=重置已用次数为 0
  addCount?: number // 补次数量，mode=add 时必填
}

/** 查询会员列表 */
export const getVipMemberList = async (params: VipMemberPageReqVO) => {
  return await request.get<VipMemberRespVO[]>({ url: '/pay/vip/admin/members', params })
}

/** 手动补次或重置已用次数 */
export const adjustVipMemberQuota = async (data: VipMemberQuotaAdjustReqVO) => {
  return await request.post<boolean>({ url: '/pay/vip/admin/member/quota-adjust', data })
}
