import request from '@/config/axios'

/** 会员套餐信息 */
export interface VipPackageRespVO {
  id: number
  name: string
  category?: string // 分类（对应客户端标识）
  price: number // 价格，单位：分
  quota: number // 可用次数；-1 表示不限次数
  validDays: number // 有效天数；-1 表示长期有效
  description?: string
  recommended?: boolean
  sort?: number
  status?: number // 0=开启，1=禁用
  createTime?: Date
}

/** 会员套餐新增/修改 Request VO */
export interface VipPackageSaveReqVO {
  id?: number
  name: string
  category?: string
  price: number
  quota: number
  validDays: number
  description?: string
  recommended?: boolean
  sort?: number
  status?: number
}

/** 获得全部会员套餐（管理后台） */
export const getVipPackageList = async () => {
  return await request.get<VipPackageRespVO[]>({ url: '/pay/vip/admin/packages' })
}

/** 新增或更新会员套餐 */
export const saveVipPackage = async (data: VipPackageSaveReqVO) => {
  return await request.post<number>({ url: '/pay/vip/admin/package/save', data })
}

/** 删除会员套餐 */
export const deleteVipPackage = async (id: number) => {
  return await request.delete<boolean>({ url: '/pay/vip/admin/package/delete?id=' + id })
}
