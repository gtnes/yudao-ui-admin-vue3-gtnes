import request from '@/config/axios'

/** 会员订单记录分页查询参数（按设备） */
export interface VipOrderRecordPageReqVO {
  pageNo: number
  pageSize: number
  deviceFingerprint: string
}

/** 会员订单记录项（status/payTime/refundTime 由后端实时关联 pay_order/pay_refund 返回） */
export interface VipOrderRecordVO {
  id: number
  merchantOrderId: string
  deviceFingerprint: string
  appName?: string
  appType?: number
  packageName: string
  price: number // 支付金额，单位：分
  status: number // 订单状态：实时关联 pay_order.status
  payOrderId?: number
  refundOrderId?: number // 支付退款单编号；非空表示已发起退款
  refundPrice?: number // 退款金额，单位：分（实时关联 pay_refund）
  refundTime?: string // 退款成功时间（实时关联 pay_refund）
  payTime?: string // 支付成功时间（实时关联 pay_order.successTime）
  expireTime?: string
  createTime?: string
}

/** 会员订单记录统计（已支付） */
export interface VipOrderRecordStatisticsVO {
  paidOrderCount: number
  paidTotalAmount: number // 单位：分
}

/** 分页查询某设备的 PC 软件会员订单记录（管理后台） */
export const getVipOrderRecordPage = async (params: VipOrderRecordPageReqVO) => {
  return await request.get({ url: '/pay/vip/admin/order-records', params })
}

/** 统计某设备的已支付订单数与已支付总金额（管理后台） */
export const getVipOrderRecordStatistics = async (params: { deviceFingerprint: string }) => {
  return await request.get<VipOrderRecordStatisticsVO>({
    url: '/pay/vip/admin/order-records/statistics',
    params
  })
}

/** 发起会员订单全额退款（管理后台，会员权益需人工调整） */
export const refundVipOrderRecord = async (data: { id: number; reason?: string }) => {
  return await request.post({ url: '/pay/vip/admin/order/refund', data })
}

/** 会员订单状态同步响应 */
export interface VipOrderStatusRespVO {
  merchantOrderId: string
  status: number // 支付状态，参见 PayOrderStatusEnum 枚举
  paid: boolean // 是否已支付
  isMember: boolean // 当前设备是否会员有效
  expireTime?: string // 会员到期时间
}

/** 主动同步会员订单支付状态（等待支付订单向渠道查单补单，幂等） */
export const syncVipOrderStatus = async (merchantOrderId: string) => {
  return await request.get<VipOrderStatusRespVO>({
    url: '/pay/vip/order/status',
    params: { merchantOrderId }
  })
}
