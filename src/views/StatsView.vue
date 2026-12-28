<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import type { EventFilter, YearSelection } from '@/types/event'
import BaseChart from '@/components/BaseChart.vue'
import ChinaMap from '@/components/ChinaMap.vue'
import EmptyState from '@/components/EmptyState.vue'
import YearSelect from '@/components/YearSelect.vue'
import { useDicts, useEvents, useIndex } from '@/data/store'
import { filterEvents } from '@/data/filters'
import { byCategory, byEventType, byHandling, byMonth, byProvince, byVerification, byYear, type Pair } from '@/data/stats'
import { HANDLING, VERIFICATION } from '@/data/labels'
import { COLORS, baseTooltip } from '@/charts/echarts'

const { index } = useIndex()
const { categories, provinces, categoryName, eventTypeName, provinceShort } = useDicts()
// 统计页默认展示全部年份（仅在进入本页时并行加载非空年份文件，带缓存）
const year = ref<YearSelection | null>('all')
const { events, loading, error } = useEvents(year)

const f = reactive({ province: '', category: '', verification: '' })
const base = (omit: keyof typeof f | null = null): EventFilter => ({
  province: omit !== 'province' && f.province ? f.province : undefined,
  category: omit !== 'category' && f.category ? f.category : undefined,
  verification: omit !== 'verification' && f.verification ? f.verification : undefined,
})
// 交叉筛选：每个图表忽略自身维度的筛选，以便看到对比，同时高亮已选项
const filtered = computed(() => filterEvents(events.value, base()))
const exceptProvince = computed(() => filterEvents(events.value, base('province')))
const exceptCategory = computed(() => filterEvents(events.value, base('category')))

const axis = {
  axisLine: { lineStyle: { color: COLORS.grid } },
  axisLabel: { color: COLORS.muted },
  splitLine: { lineStyle: { color: COLORS.grid } },
}

function barOption(data: Pair[], opts: { horizontal?: boolean; highlight?: string; name?: (k: string) => string } = {}): EChartsCoreOption {
  const names = data.map(([k]) => (opts.name ? opts.name(k) : k))
  const values = data.map(([k, v]) => ({
    value: v,
    itemStyle: { color: opts.highlight && k === opts.highlight ? '#ffd166' : COLORS.red, borderRadius: opts.horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0] },
  }))
  const cat = { type: 'category', data: names, ...axis, splitLine: { show: false }, inverse: !!opts.horizontal }
  const val = { type: 'value', minInterval: 1, ...axis }
  return {
    tooltip: { ...baseTooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: opts.horizontal ? 70 : 36, right: 16, top: 16, bottom: opts.horizontal ? 20 : 40, containLabel: false },
    xAxis: opts.horizontal ? val : { ...cat, axisLabel: { ...axis.axisLabel, interval: 0, rotate: names.length > 8 ? 35 : 0 } },
    yAxis: opts.horizontal ? cat : val,
    series: [{ type: 'bar', data: values, barMaxWidth: 22, name: '事件数' }],
  }
}

function pieOption(data: Pair[], name: (k: string) => string, highlight?: string): EChartsCoreOption {
  return {
    color: COLORS.palette,
    tooltip: { ...baseTooltip, trigger: 'item', formatter: '{b}：{c} 条（{d}%）' },
    legend: { type: 'scroll', orient: 'vertical', right: 0, top: 'middle', textStyle: { color: COLORS.text } },
    series: [
      {
        type: 'pie',
        radius: ['42%', '70%'],
        center: ['34%', '50%'],
        itemStyle: { borderColor: '#1e2025', borderWidth: 2 },
        label: { show: false },
        data: data.map(([k, v]) => ({ name: name(k), value: v, id: k, selected: k === highlight })),
        selectedMode: 'single',
        selectedOffset: 8,
      },
    ],
  }
}

const trend = computed(() => {
  if (year.value === 'all') {
    const all = index.value?.years ?? []
    const range: [number, number] | undefined = all.length ? [all[0].year, all[all.length - 1].year] : undefined
    return { title: '年度事件趋势', data: byYear(filtered.value, range), unknown: 0 }
  }
  const m = byMonth(filtered.value)
  return { title: `${year.value} 年月度分布`, data: m.months, unknown: m.unknown }
})
const trendOption = computed<EChartsCoreOption>(() => ({
  ...barOption(trend.value.data),
  series: [
    {
      type: 'line',
      name: '事件数',
      data: trend.value.data.map((d) => d[1]),
      smooth: false,
      symbolSize: 6,
      lineStyle: { color: COLORS.red, width: 2 },
      itemStyle: { color: COLORS.red },
      areaStyle: { color: 'rgba(229,72,77,0.12)' },
    },
  ],
}))
const provinceData = computed(() => byProvince(exceptProvince.value))
const provinceOption = computed(() =>
  barOption(provinceData.value, { horizontal: true, highlight: f.province, name: provinceShort }),
)
const categoryOption = computed(() => pieOption(byCategory(exceptCategory.value), categoryName, f.category))
const typeOption = computed(() => barOption(byEventType(filtered.value), { name: eventTypeName }))
const handlingOption = computed(() => pieOption(byHandling(filtered.value), (k) => HANDLING[k as keyof typeof HANDLING] ?? k))
const verificationOption = computed(() =>
  pieOption(byVerification(filtered.value), (k) => VERIFICATION[k as keyof typeof VERIFICATION]?.label ?? k),
)

function toggle<K extends keyof typeof f>(key: K, value: string) {
  f[key] = f[key] === value ? '' : value
}
function onProvinceBar(p: { dataIndex: number }) {
  const row = provinceData.value[p.dataIndex]
  if (row) toggle('province', row[0])
}
function onCategoryPie(p: { name: string }) {
  const c = categories.value.find((x) => x.name === p.name)
  if (c) toggle('category', c.id)
}
const chartHeight = computed(() => `${Math.max(260, provinceData.value.length * 24 + 40)}px`)
</script>

<template>
  <div class="page container">
    <h1 class="page-title">数据统计</h1>
    <p class="page-desc">全部图表根据已加载的 JSON 事件数据实时计算。点击省份或类别可联动筛选其他图表。</p>

    <section class="panel">
      <div class="filters">
        <YearSelect v-model="year" :index="index" />
        <label class="field">
          <span>省份</span>
          <select v-model="f.province">
            <option value="">全部省份</option>
            <option v-for="p in provinces" :key="p.code" :value="p.name">{{ p.name }}</option>
          </select>
        </label>
        <label class="field">
          <span>食品类别</span>
          <select v-model="f.category">
            <option value="">全部类别</option>
            <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </label>
        <label class="field">
          <span>核实状态</span>
          <select v-model="f.verification">
            <option value="">全部状态</option>
            <option v-for="(v, k) in VERIFICATION" :key="k" :value="k">{{ v.label }}</option>
          </select>
        </label>
        <span class="count">当前口径共 <b>{{ filtered.length }}</b> 条事件</span>
      </div>
    </section>

    <div v-if="loading" class="loading">加载中…</div>
    <p v-else-if="error" class="error-box">{{ error }}</p>
    <EmptyState v-else-if="events.length === 0" />
    <template v-else>
      <section class="grid-2 block">
        <div class="panel">
          <h2>全国事件分布（热力）</h2>
          <ChinaMap
            :events="exceptProvince"
            :show-markers="false"
            :selected-province="f.province || null"
            height="400px"
            @province-click="f.province = $event ?? ''"
          />
        </div>
        <div class="panel">
          <h2>{{ trend.title }}</h2>
          <BaseChart :option="trendOption" height="400px" :aria-label="trend.title" />
          <p v-if="trend.unknown" class="notice">另有 {{ trend.unknown }} 条事件仅有年份精度，未计入月度分布。</p>
        </div>
      </section>

      <section class="grid-2 block">
        <div class="panel">
          <h2>各省事件数量排名</h2>
          <BaseChart :option="provinceOption" :height="chartHeight" aria-label="各省事件数量排名" @chart-click="onProvinceBar" />
        </div>
        <div class="panel">
          <h2>食品类别分布</h2>
          <BaseChart :option="categoryOption" height="320px" aria-label="食品类别分布" @chart-click="onCategoryPie" />
          <h2 class="sub-title">事件类型分布</h2>
          <BaseChart :option="typeOption" height="280px" aria-label="事件类型分布" />
        </div>
      </section>

      <section class="grid-2 block">
        <div class="panel">
          <h2>处理状态分布</h2>
          <BaseChart :option="handlingOption" height="280px" aria-label="处理状态分布" />
        </div>
        <div class="panel">
          <h2>核实状态分布</h2>
          <BaseChart :option="verificationOption" height="280px" aria-label="核实状态分布" />
        </div>
      </section>
    </template>

    <section class="panel block caliber">
      <h2>统计口径说明</h2>
      <ul>
        <li><b>计数单位</b>：以“事件”为单位。同一事件的多篇新闻报道、多份官方通报只计 1 次。</li>
        <li><b>时间</b>：按事件<b>发生日期</b>归属年份/月份，不按报道日期。仅有年份精度的事件不计入月度分布。</li>
        <li><b>地区</b>：按事件发生地所在省级行政区统计，不按企业注册地。跨省事件按主要发生地记录。</li>
        <li><b>影响地区</b>：事件的产品流向地、原料来源地等影响地区<b>不计入</b>各省事件数，只在地图飞线和事件详情中展示。</li>
        <li><b>食品类别</b>：每个事件只归入一个主要类别。</li>
        <li><b>事件类型</b>：可多选，一个事件可能同时计入多个类型，因此各类型之和可能大于事件总数。</li>
        <li><b>核实状态</b>：统计包含所有核实状态（含“已辟谣”），可通过筛选只看“官方证实”。</li>
        <li><b>交叉筛选</b>：省份图表不受省份筛选影响、类别图表不受类别筛选影响（已选项以黄色高亮），其余图表应用全部筛选条件。</li>
        <li><b>覆盖范围</b>：数据仅包含本项目已收录的公开报道事件，<b>不代表</b>全国食品安全事件的实际数量或各地食品安全水平。</li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.block {
  margin-top: 16px;
}
.count {
  margin-left: auto;
  color: var(--text-2);
  align-self: center;
}
.sub-title {
  margin-top: 12px !important;
}
.caliber ul {
  margin: 0;
  padding-left: 20px;
  line-height: 1.9;
  color: var(--text-2);
}
</style>
