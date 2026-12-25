import request from '@/config/axios'

/** 会员订单记录分页查询参数（按设备） */
export interface VipOrderRecordPageReqVO {
  pageNo: number
  pageSize: number
  deviceFingerprint: string
}

/** 会员订单记录项 */
export interface VipOrderRecordVO {
  id: number
  merchantOrderId: string
  deviceFingerprint: string
  appName?: string
  appType?: number
  packageName: string
  price: number // 支付金额，单位：分
  payChannel?: string
  status: number
  payOrderId?: number
  payTime?: string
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
