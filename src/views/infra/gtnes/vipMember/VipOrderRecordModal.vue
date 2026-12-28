<!-- 订单记录弹窗：查看某设备的会员开通/支付流水，顶部统计已支付金额 -->
<script lang="ts" setup>
import { getIntDictOptions } from '@/utils/dict'
import { DICT_TYPE } from '@/utils/constants/dict-enum'
import { formatDateTime } from '@/utils/date'
import { formatFenToYuan } from '@/utils'
import {
  getVipOrderRecordPage,
  getVipOrderRecordStatistics,
  refundVipOrderRecord,
  syncVipOrderStatus,
  VipOrderRecordVO,
  VipOrderRecordStatisticsVO
} from '@/api/infra/gtnes/vipOrder'

defineOptions({ name: 'VipOrderRecordModal' })

const message = useMessage()

const visible = ref(false)
const loading = ref(false)
const list = ref<VipOrderRecordVO[]>([])
const total = ref(0)
const deviceFingerprint = ref('')
const statistics = ref<VipOrderRecordStatisticsVO>({ paidOrderCount: 0, paidTotalAmount: 0 })

const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  deviceFingerprint: ''
})

/** 打开弹窗：查看某设备的订单记录 */
const open = (params: { deviceFingerprint: string }) => {
  deviceFingerprint.value = params.deviceFingerprint
  queryParams.deviceFingerprint = params.deviceFingerprint
  visible.value = true
  getStatistics()
  handleQuery()
}

/** 查询已支付统计 */
const getStatistics = async () => {
  try {
    const data = await getVipOrderRecordStatistics({ deviceFingerprint: queryParams.deviceFingerprint })
    if (data) {
      statistics.value = data
    }
  } catch {
    // 统计失败不阻塞列表展示
  }
}

/** 查询列表 */
const getList = async () => {
  loading.value = true
  try {
    const data = await getVipOrderRecordPage(queryParams)
    list.value = data.list || []
    total.value = data.total || 0
  } catch {
    message.error('查询订单记录失败')
  } finally {
    loading.value = false
  }
}

const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}

/** 刷新：重新拉取统计与当前列表（不重置页码） */
const refreshing = ref(false)
const handleRefresh = async () => {
  if (refreshing.value) return
  refreshing.value = true
  try {
    getStatistics()
    await getList()
  } finally {
    refreshing.value = false
  }
}

/** 发起退款（仅已支付且未退款过的订单），退款成功后会员权益需人工调整到期时间 */
const refundingId = ref<number>()
const handleRefund = async (row: VipOrderRecordVO) => {
  if (refundingId.value) return // 防重复点击：上一次退款请求未结束时忽略
  try {
    const { value } = await ElMessageBox.prompt('请输入退款原因', `发起退款（全额 ${formatFenToYuan(row.price)}）`, {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputPattern: /\S/,
      inputPlaceholder: '退款原因（必填）',
      inputValue: '管理后台会员订单退款'
    })
    refundingId.value = row.id
    await refundVipOrderRecord({ id: row.id, reason: value })
    message.success('退款发起成功，退款到账后订单状态将自动更新为已退款')
    getStatistics()
    await getList()
  } catch {
    // 用户取消或输入为空
  } finally {
    refundingId.value = undefined
  }
}

/** 同步支付状态：等待支付的订单主动向渠道查单，支付成功则补单开通会员（幂等） */
const syncingId = ref<number>()
const handleSync = async (row: VipOrderRecordVO) => {
  syncingId.value = row.id
  try {
    const data = await syncVipOrderStatus(row.merchantOrderId)
    if (data?.paid) {
      message.success('同步成功：订单已支付，会员权益已开通')
    } else if (data?.status === 30) {
      message.warning('同步完成：支付单已关闭，订单未支付')
    } else {
      message.info('同步完成：渠道侧暂未查到支付结果，请稍后再试')
    }
  } catch {
    message.error('同步支付状态失败')
  } finally {
    syncingId.value = undefined
  }
  getStatistics()
  await getList()
}

defineExpose({ open })
</script>

<template>
  <Dialog v-model="visible" width="1000px">
    <!-- 标题 + 刷新按钮 -->
    <template #title>
      <div class="flex items-center">
        <span>订单记录</span>
        <el-tooltip content="刷新" placement="top">
          <el-button
            class="ml-6px !h-20px !w-20px !p-0"
            circle
            :loading="refreshing"
            @click="handleRefresh"
          >
            <Icon v-if="!refreshing" icon="ep:refresh" :size="12" />
          </el-button>
        </el-tooltip>
      </div>
    </template>
    <!-- 设备与已支付统计 -->
    <div class="mb-10px flex items-center">
      <span class="text-14px font-bold">设备指纹：{{ deviceFingerprint }}</span>
      <el-divider direction="vertical" />
      <span class="text-13px">
        已支付订单：
        <span class="font-bold text-green-600">{{ statistics.paidOrderCount }}</span>
        笔
      </span>
      <el-divider direction="vertical" />
      <span class="text-13px">
        已支付总金额：
        <span class="font-bold text-green-600">
          {{ formatFenToYuan(statistics.paidTotalAmount) }}
        </span>
      </span>
    </div>
    <el-table v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="商户订单号" align="center" prop="merchantOrderId" min-width="200" />
      <el-table-column label="套餐名称" align="center" prop="packageName" min-width="110" />
      <el-table-column label="支付金额" align="center" min-width="100">
        <template #default="scope">{{ formatFenToYuan(scope.row.price) }}</template>
      </el-table-column>
      <el-table-column label="订单状态" align="center" prop="status">
        <template #default="scope">
          <dict-tag :type="DICT_TYPE.PAY_ORDER_STATUS" :value="scope.row.status" />
        </template>
      </el-table-column>
      <el-table-column label="支付时间" align="center" prop="payTime" min-width="160">
        <template #default="scope">
          {{ scope.row.payTime ? formatDateTime(scope.row.payTime) : '-' }}
        </template>
      </el-table-column>
      <el-table-column label="退款时间" align="center" prop="refundTime" min-width="160">
        <template #default="scope">
          {{ scope.row.refundTime ? formatDateTime(scope.row.refundTime) : '-' }}
        </template>
      </el-table-column>
      <el-table-column label="下单时间" align="center" prop="createTime" min-width="160">
        <template #default="scope">
          {{ scope.row.createTime ? formatDateTime(scope.row.createTime) : '-' }}
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" width="100" fixed="right">
        <template #default="scope">
          <el-button
            v-if="scope.row.status === 10 && !scope.row.refundOrderId"
            v-hasPermi="['pay:vip-order:refund']"
            link
            type="danger"
            :loading="refundingId === scope.row.id"
            @click="handleRefund(scope.row)"
          >
            退款
          </el-button>
          <el-button
            v-if="scope.row.status === 0"
            v-hasPermi="['pay:vip-order:query']"
            link
            type="primary"
            :loading="syncingId === scope.row.id"
            @click="handleSync(scope.row)"
          >
            同步状态
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <!-- 分页 -->
    <Pagination
      :total="total"
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />
  </Dialog>
</template>
