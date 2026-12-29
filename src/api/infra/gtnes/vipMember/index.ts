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
  remark?: string // 备注（管理后台维护）
  expireTime?: Date
  payOrderId?: number
  createTime?: Date
}

/** 会员管理请求（总次数/已用次数/到期时间/备注，未传字段不修改） */
export interface VipMemberManageReqVO {
  id: number
  totalQuota?: number // 总次数；-1 表示不限次数
  usedQuota?: number // 已用次数
  expireTime?: number // 到期时间（epoch 毫秒）；不传不修改
  expireTimeCleared?: boolean // 是否清空到期时间（true = 恢复为长期有效）
  remark?: string // 备注
}

/** 查询会员列表 */
export const getVipMemberList = async (params: VipMemberPageReqVO) => {
  return await request.get<VipMemberRespVO[]>({ url: '/pay/vip/admin/members', params })
}

/** 会员管理：修改总次数/已用次数/备注（原补次/重置接口已合并至此） */
export const manageVipMember = async (data: VipMemberManageReqVO) => {
  return await request.post<boolean>({ url: '/pay/vip/admin/member/manage', data })
}
