<template>
  <Dialog title="软件地图" v-model="dialogVisible" :close-on-click-modal="false" width="1080px">
    <!-- 工具栏：按软件类别筛选 -->
    <div class="map-toolbar">
      <span class="map-toolbar-label">软件类别：</span>
      <el-select
        v-model="appType"
        placeholder="全部软件类别"
        clearable
        class="!w-220px"
        @change="loadStats"
      >
        <el-option
          v-for="dict in getIntDictOptions(DICT_TYPE.SOFTWARE_TYPE)"
          :key="dict.value"
          :label="dict.label"
          :value="dict.value"
        />
      </el-select>
      <span class="map-toolbar-summary">
        共 {{ totalCount }} 条记录，覆盖 {{ stats.length }} 个国家/地区
      </span>
    </div>

    <!-- 主体：左侧世界地图 + 右侧国家排行 -->
    <div v-loading="loading" class="map-body">
      <div ref="chartRef" class="map-chart"></div>
      <div class="rank-panel">
        <div class="rank-title">国家/地区分布</div>
        <el-scrollbar class="rank-list">
          <div v-if="stats.length === 0 && !loading" class="rank-empty">暂无数据</div>
          <div v-for="item in stats" :key="item.country" class="rank-item">
            <div class="rank-item-top">
              <span class="rank-name">{{ item.country }}</span>
              <span class="rank-count">{{ item.count }}</span>
            </div>
            <div class="rank-bar">
              <div class="rank-bar-inner" :style="{ width: barWidth(item.count) }"></div>
            </div>
          </div>
        </el-scrollbar>
      </div>
    </div>

    <template #footer>
      <el-button @click="dialogVisible = false">关闭</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import echarts from '@/plugins/echarts'
import { getIntDictOptions } from '@/utils/dict'
import { DICT_TYPE } from '@/utils/constants/dict-enum'
import { SoftwareRecordApi } from '@/api/infra/gtnes/softwarerecord'
// 复用 ajreport 大屏模块的世界地图数据与国家名映射（均为稳定数据，不改其代码）
import { loadMap } from '@/views/report/ajreport/dashboard/components/core/maps/map-loader'
import { nameMap } from '@/views/report/ajreport/dashboard/components/core/maps/world-name-map'

/** 软件使用记录国家分布统计 */
interface CountryStats {
  country: string // 国家/地区中文名（取 IP 归属地第一个空格前的内容）
  count: number // 记录条数
}

defineOptions({ name: 'SoftwareRecordMapModal' })

const message = useMessage()

const dialogVisible = ref(false)
const loading = ref(false)
const appType = ref<number | undefined>(undefined) // 软件类别，空为全部
const stats = ref<CountryStats[]>([])

const chartRef = ref<HTMLElement>() // 地图容器
let chartInstance: echarts.ECharts | null = null
let resizeObserver: ResizeObserver | null = null
let registeredMapName: string | undefined // 当前注册的世界地图名

// 世界地图 world.json 的国家英文名 -> 中文名映射反过来用：IP 归属地中文名 -> 地图区域英文名
const chineseToEnglish: Record<string, string> = Object.fromEntries(
  Object.entries(nameMap).map(([en, cn]) => [cn, en])
)
// 补充映射：world.json 为中国视角（台湾在 China 内不单列），且 IP 库中文名与 nameMap 中文显示名存在差异
Object.assign(chineseToEnglish, {
  台湾: 'China',
  香港: 'Hong Kong',
  中国香港: 'Hong Kong',
  澳门: 'Macao',
  中国澳门: 'Macao',
  韩国: 'Republic of Korea',
  朝鲜: 'Dem. Rep. Korea',
  刚果金: 'Democratic Republic of the Congo',
  刚果布: 'Republic of the Congo',
  捷克: 'Czechia',
  阿联酋: 'United Arab Emirates',
  英国: 'United Kingdom',
  波黑: 'Bosnia and Herz.',
  科特迪瓦: "Côte d'Ivoire",
  多米尼加: 'Dominican Rep.',
  印尼: 'Indonesia',
  埃塞俄比亚: 'Ethiopia'
})

const totalCount = computed(() => stats.value.reduce((sum, item) => sum + item.count, 0))
const maxCount = computed(() =>
  stats.value.length ? Math.max(...stats.value.map((item) => item.count)) : 0
)

/** 排行条宽度：用对数比例，避免头部国家把长尾压成不可见 */
function barWidth(count: number): string {
  if (maxCount.value <= 0 || count <= 0) return '0%'
  const ratio = Math.log10(count + 1) / Math.log10(maxCount.value + 1)
  return `${Math.max(4, ratio * 100).toFixed(1)}%`
}

/** 打开弹窗，可传入页面当前选中的软件类别作为默认筛选 */
async function open(defaultAppType?: number) {
  dialogVisible.value = true
  appType.value = defaultAppType
  await nextTick()
  await renderMap()
  loadStats()
}

defineExpose({ open })

/** 拉取统计数据并刷新地图 */
async function loadStats() {
  loading.value = true
  try {
    stats.value = await SoftwareRecordApi.getSoftwareRecordCountryStats(appType.value)
    updateChart()
  } catch {
    message.error('获取国家分布统计失败')
  } finally {
    loading.value = false
  }
}

/** 初始化地图：加载 world.json 并渲染 */
async function renderMap() {
  const el = chartRef.value
  if (!el) return
  registeredMapName = await loadMap('world')
  chartInstance?.dispose()
  chartInstance = echarts.init(el)
  updateChart()
  observeResize()
}

/** 组装 ECharts 配置并渲染 */
function updateChart() {
  if (!chartInstance || !registeredMapName) return
  // IP 归属地中文名 -> 地图区域英文名，匹配不到的国家不上色（仍出现在右侧排行中）
  const mapData = stats.value
    .filter((item) => chineseToEnglish[item.country])
    .map((item) => ({
      name: chineseToEnglish[item.country],
      value: item.count,
      cnName: item.country
    }))
  const cnNameByEn: Record<string, string> = {}
  mapData.forEach((item: any) => {
    cnNameByEn[item.name] = item.cnName
  })
  chartInstance.setOption(
    {
      tooltip: {
        trigger: 'item',
        formatter: (params: any) => {
          // 有数据的国家用 IP 归属地中文名；无数据的国家用 nameMap 反查中文，反查不到才显示英文
          const cn = cnNameByEn[params.name] || nameMap[params.name] || params.name
          // ECharts 对无数据的地图区域 value 为 NaN（非 null），需一并拦截
          if (params.value == null || Number.isNaN(Number(params.value))) return `${cn}：暂无数据`
          return `${cn}：${params.value} 条`
        }
      },
      visualMap: {
        min: 0,
        max: maxCount.value || 1,
        left: 16,
        bottom: 16,
        text: ['多', '少'],
        calculable: false,
        inRange: { color: ['#cfe0f2', '#8ab3d8', '#4d7db2', '#1d4f91', '#12365f'] },
        textStyle: { color: '#606266' }
      },
      series: [
        {
          type: 'map',
          map: registeredMapName,
          roam: true,
          selectedMode: false,
          itemStyle: { areaColor: '#e4e4e4', borderColor: '#ffffff', borderWidth: 0.6 },
          emphasis: { label: { show: false }, itemStyle: { areaColor: '#f5b352' } },
          data: mapData
        }
      ]
    },
    { notMerge: false }
  )
}

/** 地图容器尺寸自适应 */
function observeResize() {
  resizeObserver?.disconnect()
  if (!chartRef.value) return
  resizeObserver = new ResizeObserver(() => chartInstance?.resize())
  resizeObserver.observe(chartRef.value)
}

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  chartInstance?.dispose()
  chartInstance = null
})
</script>

<style scoped>
.map-toolbar {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.map-toolbar-label {
  font-size: 14px;
  color: #606266;
}

.map-toolbar-summary {
  margin-left: auto;
  font-size: 13px;
  color: #909399;
}

.map-body {
  display: flex;
  gap: 16px;
  height: 520px;
}

.map-chart {
  flex: 1;
  height: 100%;
  min-width: 0;
}

.rank-panel {
  display: flex;
  flex-direction: column;
  width: 260px;
  flex-shrink: 0;
}

.rank-title {
  padding-bottom: 8px;
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: bold;
  color: #303133;
  border-bottom: 1px solid #ebeef5;
}

.rank-list {
  flex: 1;
}

.rank-empty {
  padding: 24px 0;
  font-size: 13px;
  color: #909399;
  text-align: center;
}

.rank-item {
  margin-bottom: 10px;
}

.rank-item-top {
  display: flex;
  justify-content: space-between;
  margin-bottom: 3px;
  font-size: 13px;
}

.rank-name {
  max-width: 180px;
  overflow: hidden;
  color: #303133;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-count {
  color: #909399;
}

.rank-bar {
  height: 4px;
  overflow: hidden;
  background: #f0f2f5;
  border-radius: 2px;
}

.rank-bar-inner {
  height: 100%;
  background: #1d4f91;
  border-radius: 2px;
  transition: width 0.3s;
}
</style>
