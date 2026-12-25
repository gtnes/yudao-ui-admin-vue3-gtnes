<!-- 软件使用记录弹窗：按设备指纹或 IP 查询软件使用记录列表，支持展开行查看详情 -->
<script lang="ts" setup>
import { getIntDictOptions } from '@/utils/dict'
import { DICT_TYPE } from '@/utils/constants/dict-enum'
import { dateTimeColumnFormatter } from '@/utils/date'
import { SoftwareRecordApi } from '@/api/infra/gtnes/softwarerecord'

defineOptions({ name: 'SoftwareUsageRecordModal' })

const message = useMessage()

const visible = ref(false)
const loading = ref(false)
const list = ref<any[]>([])
const total = ref(0)

/** 弹窗标题中展示的查询条件说明 */
const queryCondition = ref('')

const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  deviceFingerprint: undefined as string | undefined,
  ip: undefined as string | undefined
})

/** 打开弹窗：按设备指纹或 IP 查询软件使用记录 */
const open = (params: { deviceFingerprint?: string; ip?: string }) => {
  queryParams.deviceFingerprint = params.deviceFingerprint
  queryParams.ip = params.ip
  queryCondition.value = params.deviceFingerprint
    ? `设备指纹：${params.deviceFingerprint}`
    : `IP：${params.ip}`
  visible.value = true
  handleQuery()
}

/** 搜索按钮操作 */
const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}

/** 查询列表 */
const getList = async () => {
  loading.value = true
  try {
    const data = await SoftwareRecordApi.getSoftwareRecordPage(queryParams)
    list.value = data.list
    total.value = data.total
  } catch {
    message.error('查询软件使用记录失败')
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>

<template>
  <Dialog v-model="visible" title="软件使用记录" width="1200px">
    <div class="mb-10px flex items-center">
      <span class="text-14px font-bold">{{ queryCondition }}</span>
      <span class="ml-10px text-13px text-gray-400">共 {{ total }} 条记录</span>
    </div>
    <el-table v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <!-- 展开行：软件记录详情 -->
      <el-table-column type="expand">
        <template #default="scope">
          <el-descriptions :column="2" border class="expand-descriptions" size="small" title="记录详情">
            <el-descriptions-item label="设备指纹">
              {{ scope.row.deviceFingerprint }}
            </el-descriptions-item>
            <el-descriptions-item label="IP">
              {{ scope.row.ip ?? '-' }}
            </el-descriptions-item>
            <el-descriptions-item label="IP归属地">
              {{ scope.row.ipHomeLocation ?? '-' }}
            </el-descriptions-item>
            <el-descriptions-item label="软件类别">
              <dict-tag :type="DICT_TYPE.SOFTWARE_TYPE" :value="scope.row.appType" />
            </el-descriptions-item>
            <el-descriptions-item label="App版本">
              {{ scope.row.version ?? '-' }}
            </el-descriptions-item>
            <el-descriptions-item label="软件平台">
              <dict-tag :type="DICT_TYPE.SOFTWARE_PLATFORM" :value="scope.row.platform" />
            </el-descriptions-item>
            <el-descriptions-item label="位版本">
              <dict-tag :type="DICT_TYPE.SOFTWARE_BIT" :value="scope.row.bit" />
            </el-descriptions-item>
            <el-descriptions-item label="系统版本">
              {{ scope.row.osRelease ?? '-' }}
            </el-descriptions-item>
            <el-descriptions-item label="总更新次数">
              {{ scope.row.totalUpdateCount ?? 0 }}
            </el-descriptions-item>
            <el-descriptions-item label="描述">
              {{ scope.row.description ?? '-' }}
            </el-descriptions-item>
          </el-descriptions>
        </template>
      </el-table-column>
      <el-table-column label="设备指纹" align="center" prop="deviceFingerprint" min-width="220" />
      <el-table-column label="IP" align="center" prop="ip" min-width="120" />
      <el-table-column label="IP归属地" align="center" prop="ipHomeLocation" min-width="140" />
      <el-table-column label="软件类别" align="center" prop="appType">
        <template #default="scope">
          <dict-tag :type="DICT_TYPE.SOFTWARE_TYPE" :value="scope.row.appType" />
        </template>
      </el-table-column>
      <el-table-column label="App版本" align="center" prop="version" min-width="90" />
      <el-table-column label="软件平台" align="center" prop="platform">
        <template #default="scope">
          <dict-tag :type="DICT_TYPE.SOFTWARE_PLATFORM" :value="scope.row.platform" />
        </template>
      </el-table-column>
      <el-table-column label="位版本" align="center" prop="bit">
        <template #default="scope">
          <dict-tag :type="DICT_TYPE.SOFTWARE_BIT" :value="scope.row.bit" />
        </template>
      </el-table-column>
      <el-table-column label="系统版本" align="center" prop="osRelease" min-width="120" />
      <el-table-column
        label="更新时间"
        align="center"
        prop="updateTime"
        :formatter="dateTimeColumnFormatter"
        width="170px"
      />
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

<style scoped>
.expand-descriptions {
  margin: 8px 24px 16px;
}
</style>
