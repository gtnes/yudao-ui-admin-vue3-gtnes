<!-- 会员套餐管理页：配置桌面端「选择套餐」弹窗中展示的套餐 -->
<script lang="ts" setup>
import type { FormInstance, FormRules } from 'element-plus'

import type { VipPackageRespVO, VipPackageSaveReqVO } from '@/api/infra/gtnes/vipPackage'
import { deleteVipPackage, getVipPackageList, saveVipPackage } from '@/api/infra/gtnes/vipPackage'
import { formatFenToYuan } from '@/utils'

defineOptions({ name: 'VipPackage' })

const message = useMessage()

const loading = ref(true)
const list = ref<VipPackageRespVO[]>([])
const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref<FormInstance>()
/** 表单模型：价格按「元」输入（priceYuan），提交时换算为「分」（price） */
type VipPackageFormVO = VipPackageSaveReqVO & { priceYuan?: number }
const formData = ref<VipPackageFormVO>({})
const formRules = reactive<FormRules<VipPackageFormVO>>({
  name: [{ required: true, message: '套餐名称不能为空', trigger: 'blur' }],
  category: [{ required: true, message: '分类不能为空', trigger: 'blur' }],
  priceYuan: [{ required: true, message: '价格不能为空', trigger: 'blur' }],
  quota: [{ required: true, message: '可用次数不能为空', trigger: 'blur' }],
  validDays: [{ required: true, message: '有效天数不能为空', trigger: 'blur' }]
})

/** 刷新列表 */
async function handleRefresh() {
  loading.value = true
  try {
    list.value = await getVipPackageList()
  } finally {
    loading.value = false
  }
}

/** 打开新增/编辑弹窗 */
function handleForm(row?: VipPackageRespVO) {
  formData.value = row
    ? { ...row, priceYuan: row.price / 100 }
    : { name: undefined, category: 'Documentlayout', priceYuan: 9.9, quota: 3, validDays: 7, description: '', recommended: false, sort: 0, status: 0 }
  dialogVisible.value = true
}

/** 提交表单 */
async function submitForm() {
  const valid = await formRef.value?.validate(() => undefined)
  if (!valid) return
  formLoading.value = true
  try {
    const { priceYuan, ...payload } = formData.value
    payload.price = Math.round((priceYuan ?? 0) * 100)
    await saveVipPackage(payload)
    message.success('操作成功')
    dialogVisible.value = false
    await handleRefresh()
  } finally {
    formLoading.value = false
  }
}

/** 删除套餐 */
async function handleDelete(id: number) {
  try {
    await message.delConfirm()
  } catch {
    return
  }
  await deleteVipPackage(id)
  message.success('删除成功')
  await handleRefresh()
}

/** 格式化次数/有效期展示 */
function formatQuota(quota?: number) {
  return quota === -1 ? '不限次数' : `${quota} 次`
}
function formatValidDays(days?: number) {
  return days === -1 ? '长期有效' : `${days} 天`
}

onMounted(handleRefresh)
</script>

<template>
  <ContentWrap>
    <ElButton v-hasPermi="['pay:vip-package:save']" plain type="primary" @click="handleForm()">
      <Icon class="mr-5px" icon="ep:plus" />
      新增套餐
    </ElButton>
    <ElTable v-loading="loading" :data="list" class="mt-15px">
      <ElTableColumn align="center" label="套餐名称" prop="name" />
      <ElTableColumn align="center" label="分类" prop="category" />
      <ElTableColumn align="center" label="价格">
        <template #default="scope">¥{{ formatFenToYuan(scope.row.price) }}</template>
      </ElTableColumn>
      <ElTableColumn align="center" label="可用次数">
        <template #default="scope">{{ formatQuota(scope.row.quota) }}</template>
      </ElTableColumn>
      <ElTableColumn align="center" label="有效天数">
        <template #default="scope">{{ formatValidDays(scope.row.validDays) }}</template>
      </ElTableColumn>
      <ElTableColumn align="center" label="权益描述" prop="description" min-width="200" />
      <ElTableColumn align="center" label="推荐" prop="recommended">
        <template #default="scope">
          <ElTag v-if="scope.row.recommended" type="success">推荐</ElTag>
          <span v-else class="text-[var(--el-text-color-secondary)]">-</span>
        </template>
      </ElTableColumn>
      <ElTableColumn align="center" label="状态" prop="status">
        <template #default="scope">
          <ElTag :type="scope.row.status === 0 ? 'success' : 'danger'">
            {{ scope.row.status === 0 ? '开启' : '禁用' }}
          </ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn align="center" fixed="right" label="操作" min-width="130">
        <template #default="scope">
          <ElButton v-hasPermi="['pay:vip-package:save']" link type="primary" @click="handleForm(scope.row)">
            编辑
          </ElButton>
          <ElButton v-hasPermi="['pay:vip-package:delete']" link type="danger" @click="handleDelete(scope.row.id)">
            删除
          </ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
  </ContentWrap>

  <Dialog v-model="dialogVisible" :title="formData.id ? '编辑会员套餐' : '新增会员套餐'">
    <ElForm ref="formRef" v-loading="formLoading" :model="formData" :rules="formRules" label-width="110px">
      <ElFormItem label="套餐名称" prop="name">
        <ElInput v-model="formData.name" placeholder="如：标准版" />
      </ElFormItem>
      <ElFormItem label="分类" prop="category">
        <ElInput v-model="formData.category" placeholder="如：Documentlayout" />
      </ElFormItem>
      <ElFormItem label="价格（元）" prop="priceYuan">
        <ElInputNumber v-model="formData.priceYuan" :min="0.01" :precision="2" :step="1" placeholder="单位：元，自动换算为分" />
      </ElFormItem>
      <ElFormItem label="可用次数" prop="quota">
        <div class="w-full">
          <ElInputNumber v-model="formData.quota" :min="-1" placeholder="-1 表示不限次数" />
          <div class="text-12px text-[var(--el-text-color-secondary)]">-1 表示不限次数</div>
        </div>
      </ElFormItem>
      <ElFormItem label="有效天数" prop="validDays">
        <div class="w-full">
          <ElInputNumber v-model="formData.validDays" :min="-1" placeholder="-1 表示长期有效" />
          <div class="text-12px text-[var(--el-text-color-secondary)]">-1 表示长期有效</div>
        </div>
      </ElFormItem>
      <ElFormItem label="权益描述" prop="description">
        <ElInput v-model="formData.description" placeholder="展示在套餐卡片上的说明" />
      </ElFormItem>
      <ElFormItem label="是否推荐" prop="recommended">
        <ElSwitch v-model="formData.recommended" />
      </ElFormItem>
      <ElFormItem label="排序" prop="sort">
        <ElInputNumber v-model="formData.sort" :min="0" />
      </ElFormItem>
      <ElFormItem label="开启状态" prop="status">
        <ElRadioGroup v-model="formData.status">
          <ElRadio :value="0">开启</ElRadio>
          <ElRadio :value="1">禁用</ElRadio>
        </ElRadioGroup>
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton :disabled="formLoading" type="primary" @click="submitForm">确 定</ElButton>
      <ElButton @click="dialogVisible = false">取 消</ElButton>
    </template>
  </Dialog>
</template>
