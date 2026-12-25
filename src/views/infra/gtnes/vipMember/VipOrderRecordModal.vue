<!-- 订单记录弹窗：查看某设备的会员开通/支付流水，顶部统计已支付金额 -->
<script lang="ts" setup>
import { getIntDictOptions } from '@/utils/dict'
import { DICT_TYPE } from '@/utils/constants/dict-enum'
import { formatDateTime } from '@/utils/date'
import { formatFenToYuan } from '@/utils'
import {
  getVipOrderRecordPage,
  getVipOrderRecordStatistics,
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

defineExpose({ open })
</script>

<template>
  <Dialog v-model="visible" title="订单记录" width="1000px">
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
      <el-table-column label="下单时间" align="center" prop="createTime" min-width="160">
        <template #default="scope">
          {{ scope.row.createTime ? formatDateTime(scope.row.createTime) : '-' }}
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
