<!-- 会员管理页：查看各设备会员套餐、次数与到期时间，支持手动补次/重置 -->
<script lang="ts" setup>
import type { FormInstance, FormRules } from 'element-plus'

import type {
  VipMemberPageReqVO,
  VipMemberRespVO,
  VipMemberQuotaAdjustReqVO
} from '@/api/infra/gtnes/vipMember'
import { adjustVipMemberQuota, getVipMemberList } from '@/api/infra/gtnes/vipMember'
import { DICT_TYPE } from '@/utils/constants/dict-enum'
import { formatDateTime } from '@/utils/date'
import SoftwareUsageRecordModal from './SoftwareUsageRecordModal.vue'
import VipOrderRecordModal from './VipOrderRecordModal.vue'

defineOptions({ name: 'VipMember' })

const message = useMessage()

/** PC 平台集合：1=win, 3=macOS, 5=Linux（这三个平台均视为 PC，指纹/IP 可点击查看使用记录） */
const PC_PLATFORMS = [1, 3, 5]
const isPcPlatform = (row: VipMemberRespVO) => PC_PLATFORMS.includes(row.platform ?? -1)

/** 软件使用记录弹窗 */
const recordModalRef = ref<InstanceType<typeof SoftwareUsageRecordModal>>()
/** 按设备指纹查看软件使用记录 */
const showRecordsByFingerprint = (row: VipMemberRespVO) => {
  recordModalRef.value?.open({ deviceFingerprint: row.deviceFingerprint })
}
/** 按 IP 查看软件使用记录（同一 IP 可能对应多台设备，弹窗内保留设备指纹列区分） */
const showRecordsByIp = (row: VipMemberRespVO) => {
  if (!row.ip) return
  recordModalRef.value?.open({ ip: row.ip })
}

/** 订单记录弹窗（查看该设备的开通/支付流水） */
const orderModalRef = ref<InstanceType<typeof VipOrderRecordModal>>()
const showOrderRecords = (row: VipMemberRespVO) => {
  orderModalRef.value?.open({ deviceFingerprint: row.deviceFingerprint })
}

const loading = ref(true)
const list = ref<VipMemberRespVO[]>([])
const queryParams = reactive<VipMemberPageReqVO>({
  deviceFingerprint: undefined,
  packageName: undefined,
  appName: undefined
})
const queryFormRef = ref<FormInstance>()

/** 补次弹窗 */
const adjustVisible = ref(false)
const adjustLoading = ref(false)
const adjustFormRef = ref<FormInstance>()
const adjustForm = ref<VipMemberQuotaAdjustReqVO>({ id: 0, mode: 'add', addCount: 1 })
const adjustRules = reactive<FormRules<VipMemberQuotaAdjustReqVO>>({
  addCount: [{ required: true, message: '补次数量不能为空', trigger: 'blur' }]
})

/** 刷新列表 */
async function handleRefresh() {
  loading.value = true
  try {
    list.value = (await getVipMemberList(queryParams)) || []
  } finally {
    loading.value = false
  }
}

/** 重置搜索条件 */
function handleQueryReset() {
  queryParams.deviceFingerprint = undefined
  queryParams.packageName = undefined
  queryParams.appName = undefined
  handleRefresh()
}

/** 打开补次弹窗 */
function handleAdd(row: VipMemberRespVO) {
  adjustForm.value = { id: row.id, mode: 'add', addCount: 1 }
  adjustVisible.value = true
}

/** 确认补次 */
async function submitAdd() {
  const valid = await adjustFormRef.value?.validate(() => undefined)
  if (!valid) return
  adjustLoading.value = true
  try {
    await adjustVipMemberQuota(adjustForm.value)
    message.success('补次成功')
    adjustVisible.value = false
    await handleRefresh()
  } finally {
    adjustLoading.value = false
  }
}

/** 重置已用次数 */
async function handleReset(row: VipMemberRespVO) {
  try {
    await message.delConfirm('确认将该会员的已用次数重置为 0 吗？')
  } catch {
    return
  }
  await adjustVipMemberQuota({ id: row.id, mode: 'reset' })
  message.success('重置成功')
  await handleRefresh()
}

/** 格式化次数展示 */
function formatQuota(quota?: number) {
  return quota === -1 ? '不限次数' : `${quota ?? 0} 次`
}

onMounted(handleRefresh)
</script>

<template>
  <ContentWrap>
    <ElForm
      ref="queryFormRef"
      :model="queryParams"
      class="-mb-15px"
      :inline="true"
      label-width="85px"
    >
      <ElFormItem label="设备指纹" prop="deviceFingerprint">
        <ElInput
          v-model="queryParams.deviceFingerprint"
          class="!w-240px"
          clearable
          placeholder="请输入设备指纹"
          @keyup.enter="handleRefresh"
        />
      </ElFormItem>
      <ElFormItem label="套餐名称" prop="packageName">
        <ElInput
          v-model="queryParams.packageName"
          class="!w-200px"
          clearable
          placeholder="请输入套餐名称"
          @keyup.enter="handleRefresh"
        />
      </ElFormItem>
      <ElFormItem label="软件名称" prop="appName">
        <ElInput
          v-model="queryParams.appName"
          class="!w-200px"
          clearable
          placeholder="请输入软件名称"
          @keyup.enter="handleRefresh"
        />
      </ElFormItem>
      <ElFormItem>
        <ElButton type="primary" @click="handleRefresh">
          <Icon class="mr-5px" icon="ep:search" />
          搜索
        </ElButton>
        <ElButton @click="handleQueryReset">重置</ElButton>
      </ElFormItem>
    </ElForm>
  </ContentWrap>

  <ContentWrap>
    <ElTable v-loading="loading" :data="list">
      <ElTableColumn align="center" label="编号" prop="id" />
      <ElTableColumn align="center" label="IP" min-width="120">
        <template #default="scope">
          <ElLink
            v-if="scope.row.ip && isPcPlatform(scope.row)"
            type="primary"
            @click="showRecordsByIp(scope.row)"
          >
            {{ scope.row.ip }}
          </ElLink>
          <span v-else>{{ scope.row.ip ?? '-' }}</span>
        </template>
      </ElTableColumn>
      <ElTableColumn align="center" label="软件平台" prop="platform">
        <template #default="scope">
          <dict-tag :type="DICT_TYPE.SOFTWARE_PLATFORM" :value="scope.row.platform" />
        </template>
      </ElTableColumn>
      <ElTableColumn
        align="center"
        label="设备指纹"
        prop="deviceFingerprint"
        min-width="220"
        show-overflow-tooltip
      >
        <template #default="scope">
          <ElLink
            v-if="isPcPlatform(scope.row)"
            type="primary"
            @click="showRecordsByFingerprint(scope.row)"
          >
            {{ scope.row.deviceFingerprint }}
          </ElLink>
          <span v-else>{{ scope.row.deviceFingerprint }}</span>
        </template>
      </ElTableColumn>
      <ElTableColumn align="center" label="软件名称" prop="appName" />
      <ElTableColumn align="center" label="套餐名称" prop="packageName" />
      <ElTableColumn align="center" label="总次数">
        <template #default="scope">{{ formatQuota(scope.row.totalQuota) }}</template>
      </ElTableColumn>
      <ElTableColumn align="center" label="已用次数" prop="usedQuota" />
      <ElTableColumn align="center" label="剩余次数">
        <template #default="scope">{{ formatQuota(scope.row.remainingQuota) }}</template>
      </ElTableColumn>
      <ElTableColumn align="center" label="到期时间" prop="expireTime" min-width="160">
        <template #default="scope">{{
          scope.row.expireTime ? formatDateTime(scope.row.expireTime) : '长期有效'
        }}</template>
      </ElTableColumn>
      <ElTableColumn align="center" label="状态">
        <template #default="scope">
          <ElTag :type="scope.row.isMember ? 'success' : 'info'">
            {{ scope.row.isMember ? '有效' : '已失效' }}
          </ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn align="center" fixed="right" label="操作" min-width="190">
        <template #default="scope">
          <ElButton
            v-hasPermi="['pay:vip-member:update']"
            link
            type="primary"
            @click="handleAdd(scope.row)"
          >
            补次
          </ElButton>
          <ElButton
            v-hasPermi="['pay:vip-member:update']"
            link
            type="warning"
            @click="handleReset(scope.row)"
          >
            重置
          </ElButton>
          <ElButton
            v-hasPermi="['pay:vip-order:query']"
            link
            type="info"
            @click="showOrderRecords(scope.row)"
          >
            订单
          </ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
  </ContentWrap>

  <Dialog v-model="adjustVisible" title="补次">
    <ElForm ref="adjustFormRef" :model="adjustForm" :rules="adjustRules" label-width="110px">
      <ElFormItem label="补次数量" prop="addCount">
        <ElInputNumber
          v-model="adjustForm.addCount"
          :min="1"
          :step="1"
          placeholder="在总次数上增加"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton :disabled="adjustLoading" type="primary" @click="submitAdd">确 定</ElButton>
      <ElButton @click="adjustVisible = false">取 消</ElButton>
    </template>
  </Dialog>

  <!-- 软件使用记录弹窗 -->
  <SoftwareUsageRecordModal ref="recordModalRef" />

  <!-- 订单记录弹窗 -->
  <VipOrderRecordModal ref="orderModalRef" />
</template>
