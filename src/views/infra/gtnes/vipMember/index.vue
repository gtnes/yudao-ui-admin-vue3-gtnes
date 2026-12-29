<!-- 会员管理页：查看各设备会员套餐、次数与到期时间；操作列"管理"弹窗修改总次数/已用次数/备注（原补次/重置已合并） -->
<script lang="ts" setup>
import type { FormInstance, FormRules } from 'element-plus'

import type { VipMemberManageReqVO, VipMemberPageReqVO, VipMemberRespVO } from '@/api/infra/gtnes/vipMember'
import { getVipMemberList, manageVipMember } from '@/api/infra/gtnes/vipMember'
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

/** 会员管理弹窗：修改总次数/已用次数/到期时间/备注（原补次/重置合并至此） */
const manageVisible = ref(false)
const manageLoading = ref(false)
const manageFormRef = ref<FormInstance>()
const manageBaseInfo = ref<VipMemberRespVO>()
const manageForm = reactive<VipMemberManageReqVO & { expireTimeLocal?: number }>({
  id: 0,
  totalQuota: 0,
  usedQuota: 0,
  expireTimeLocal: undefined,
  expireTimeCleared: false,
  remark: ''
})
const manageRules = reactive<FormRules>({
  totalQuota: [{ required: true, message: '总次数不能为空', trigger: 'blur' }],
  usedQuota: [{ required: true, message: '已用次数不能为空', trigger: 'blur' }]
})

/** 弹窗内实时计算剩余次数（总次数 -1 表示不限） */
const manageRemaining = computed(() => {
  if (manageForm.totalQuota === -1) return -1
  return Math.max(0, (manageForm.totalQuota ?? 0) - (manageForm.usedQuota ?? 0))
})

/** 打开会员管理弹窗 */
function handleManage(row: VipMemberRespVO) {
  manageBaseInfo.value = row
  manageForm.id = row.id
  manageForm.totalQuota = row.totalQuota
  manageForm.usedQuota = row.usedQuota
  manageForm.expireTimeLocal = row.expireTime ? new Date(row.expireTime).getTime() : undefined
  manageForm.expireTimeCleared = !row.expireTime
  manageForm.remark = row.remark ?? ''
  manageVisible.value = true
}

/** 保存会员管理修改 */
async function submitManage() {
  const valid = await manageFormRef.value?.validate(() => undefined)
  if (!valid) return
  manageLoading.value = true
  try {
    // 到期时间：勾选"长期有效"时清空；选了具体时间则按 epoch 毫秒提交；两者皆无则不修改
    const payload: VipMemberManageReqVO = {
      id: manageForm.id,
      totalQuota: manageForm.totalQuota,
      usedQuota: manageForm.usedQuota,
      remark: manageForm.remark
    }
    if (manageForm.expireTimeCleared) {
      payload.expireTimeCleared = true
    } else if (manageForm.expireTimeLocal != null) {
      // 日期选择器 value-format="x" 返回毫秒字符串，统一转为数字时间戳
      payload.expireTime = Number(manageForm.expireTimeLocal)
    }
    await manageVipMember(payload)
    message.success('保存成功')
    manageVisible.value = false
    await handleRefresh()
  } finally {
    manageLoading.value = false
  }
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
      <ElTableColumn
        align="center"
        label="备注"
        prop="remark"
        min-width="120"
        show-overflow-tooltip
      >
        <template #default="scope">{{ scope.row.remark || '-' }}</template>
      </ElTableColumn>
      <ElTableColumn align="center" fixed="right" label="操作" min-width="130">
        <template #default="scope">
          <ElButton
            v-hasPermi="['pay:vip-member:update']"
            link
            type="primary"
            @click="handleManage(scope.row)"
          >
            管理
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

  <!-- 会员管理弹窗：修改总次数/已用次数/备注（原补次/重置合并至此） -->
  <Dialog v-model="manageVisible" title="会员管理" width="560px">
    <ElForm ref="manageFormRef" :model="manageForm" :rules="manageRules" label-width="100px">
      <ElFormItem label="设备指纹">
        <span class="manage-readonly">{{ manageBaseInfo?.deviceFingerprint }}</span>
      </ElFormItem>
      <ElFormItem label="软件名称">
        <span class="manage-readonly">{{ manageBaseInfo?.appName || '-' }}</span>
      </ElFormItem>
      <ElFormItem label="套餐名称">
        <span class="manage-readonly">{{ manageBaseInfo?.packageName || '-' }}</span>
      </ElFormItem>
      <ElFormItem label="总次数" prop="totalQuota">
        <ElInputNumber v-model="manageForm.totalQuota" :min="-1" :step="1" controls-position="right" />
        <span class="manage-tip">-1 表示不限次数</span>
      </ElFormItem>
      <ElFormItem label="已用次数" prop="usedQuota">
        <ElInputNumber v-model="manageForm.usedQuota" :min="0" :step="1" controls-position="right" />
        <span class="manage-tip">改回 0 即"重置"</span>
      </ElFormItem>
      <ElFormItem label="剩余次数">
        <span class="manage-readonly">{{ formatQuota(manageRemaining) }}</span>
      </ElFormItem>
      <ElFormItem label="到期时间">
        <div class="manage-expire-row">
          <ElDatePicker
            v-model="manageForm.expireTimeLocal"
            :disabled="manageForm.expireTimeCleared"
            placeholder="选择到期时间"
            type="datetime"
            value-format="x"
          />
          <ElCheckbox v-model="manageForm.expireTimeCleared">长期有效</ElCheckbox>
        </div>
      </ElFormItem>
      <ElFormItem label="备注" prop="remark">
        <ElInput
          v-model="manageForm.remark"
          :rows="2"
          maxlength="200"
          placeholder="仅管理后台可见的备注信息"
          show-word-limit
          type="textarea"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton :disabled="manageLoading" type="primary" @click="submitManage">确 定</ElButton>
      <ElButton @click="manageVisible = false">取 消</ElButton>
    </template>
  </Dialog>

  <!-- 软件使用记录弹窗 -->
  <SoftwareUsageRecordModal ref="recordModalRef" />

  <!-- 订单记录弹窗 -->
  <VipOrderRecordModal ref="orderModalRef" />
</template>

<style scoped>
/* 弹窗内只读展示信息 */
.manage-readonly {
  color: var(--el-text-color-regular);
  font-size: 14px;
  word-break: break-all;
}

/* 输入框旁的辅助说明 */
.manage-tip {
  margin-left: 10px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

/* 到期时间行：日期选择器与"长期有效"勾选框同行 */
.manage-expire-row {
  display: flex;
  align-items: center;
  width: 100%;
}
</style>
