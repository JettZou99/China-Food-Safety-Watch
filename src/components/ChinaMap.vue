<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { ECharts } from 'echarts/core'
import type { FoodSafetyEvent } from '@/types/event'
import { COLORS, baseTooltip, echarts } from '@/charts/echarts'
import { MAP_NAME, ensureChinaMap } from '@/charts/geo'
import { clusterEvents, type Cluster } from '@/charts/cluster'
import { buildFlows, type FlowLine } from '@/charts/flows'
import { IMPACT_RELATION } from '@/data/labels'

const props = withDefaults(
  defineProps<{
    events: FoodSafetyEvent[]
    selectedProvince?: string | null
    /** 是否显示事件标记（统计页热力图可关闭） */
    showMarkers?: boolean
    /** 聚焦的事件：只为这些事件绘制影响范围飞线，其余标记变淡 */
    focusEvents?: FoodSafetyEvent[]
    height?: string
  }>(),
  { selectedProvince: null, showMarkers: true, focusEvents: () => [], height: '560px' },
)

const emit = defineEmits<{
  (e: 'province-click', province: string | null): void
  (e: 'cluster-click', payload: { events: FoodSafetyEvent[]; label: string; precise: boolean }): void
}>()

const el = ref<HTMLDivElement | null>(null)
const chart = shallowRef<ECharts | null>(null)
const loadError = ref<string | null>(null)
const ready = ref(false)
let anchors = new Map<string, [number, number]>()
let clusters: { point: Cluster[]; region: Cluster[] } = { point: [], region: [] }
let zoom = 1
let ro: ResizeObserver | null = null
let roamTimer: number | undefined
let flowLines: FlowLine[] = []
const flowInfo = ref<{ lines: number; relations: string[]; nationwide: string[] }>({ lines: 0, relations: [], nationwide: [] })

function focusSet() {
  return new Set(props.focusEvents.map((e) => e.id))
}

/** 影响范围飞线与影响地标注 */
function flowSeries() {
  const flows = buildFlows(props.focusEvents, anchors)
  flowLines = flows.lines
  flowInfo.value = {
    lines: flows.lines.length,
    relations: [...new Set([...flows.provinces.values()])],
    nationwide: flows.nationwide.map((e) => e.title),
  }
  const targets = new Map<string, { coord: [number, number]; color: string }>()
  for (const [province, relation] of flows.provinces) {
    const a = anchors.get(province)
    if (a) targets.set(province, { coord: a, color: IMPACT_RELATION[relation].color })
  }
  return {
    regions: [...flows.provinces.entries()].map(([name, relation]) => ({
      name,
      itemStyle: { borderColor: IMPACT_RELATION[relation].color, borderWidth: 1.6 },
      label: { show: true, color: IMPACT_RELATION[relation].color, fontSize: 11 },
    })),
    series: [
      {
        id: 'impact-lines',
        name: '影响范围',
        type: 'lines',
        coordinateSystem: 'geo',
        geoIndex: 0,
        zlevel: 3,
        silent: false,
        symbol: ['none', 'arrow'],
        symbolSize: 9,
        data: flows.lines.map((l) => ({
          coords: l.coords,
          lineStyle: { color: IMPACT_RELATION[l.area.relation].color },
        })),
        lineStyle: { width: 1.8, type: 'dashed', curveness: 0.25, opacity: 0.95 },
        emphasis: { lineStyle: { width: 3 } },
      },
      {
        id: 'impact-points',
        name: '影响地',
        type: 'scatter',
        coordinateSystem: 'geo',
        geoIndex: 0,
        zlevel: 3,
        silent: true,
        symbolSize: 7,
        data: [...targets.entries()].map(([name, t]) => ({
          name,
          value: t.coord,
          itemStyle: { color: 'rgba(20,21,24,0.9)', borderColor: t.color, borderWidth: 2 },
        })),
      },
    ],
  }
}

function provinceCounts() {
  const m = new Map<string, number>()
  for (const e of props.events) m.set(e.location.province, (m.get(e.location.province) ?? 0) + 1)
  return m
}

function symbolSize(n: number) {
  return Math.min(12 + Math.sqrt(n) * 7, 52)
}

function markerSeries() {
  if (!props.showMarkers) return [] as object[]
  const all = clusterEvents(props.events, anchors, zoom)
  clusters = { point: all.filter((c) => c.precise), region: all.filter((c) => !c.precise) }
  const focus = focusSet()
  const dim = focus.size > 0
  const toData = (list: Cluster[]) =>
    list.map((c) => ({
      name: c.label,
      value: [c.coord[0], c.coord[1], c.events.length],
      itemStyle: { opacity: dim && !c.events.some((e) => focus.has(e.id)) ? 0.28 : 1 },
      label: { opacity: dim && !c.events.some((e) => focus.has(e.id)) ? 0.4 : 1 },
    }))
  const label = {
    show: true,
    formatter: (p: { value: number[] }) => String(p.value[2]),
    color: '#fff',
    fontSize: 11,
    fontWeight: 600,
  }
  return [
    {
      id: 'region-markers',
      name: '区域级位置',
      type: 'scatter',
      coordinateSystem: 'geo',
      geoIndex: 0,
      zlevel: 1,
      data: toData(clusters.region),
      symbolSize: (v: number[]) => symbolSize(v[2]) + 4,
      itemStyle: { color: 'rgba(20,21,24,0.78)', borderColor: '#ffb1b3', borderWidth: 2, borderType: 'dashed' },
      emphasis: { scale: 1.15, itemStyle: { color: 'rgba(60,24,26,0.9)' } },
      label,
    },
    {
      id: 'point-markers',
      name: '具体地点',
      type: 'scatter',
      coordinateSystem: 'geo',
      geoIndex: 0,
      zlevel: 2,
      data: toData(clusters.point),
      symbolSize: (v: number[]) => symbolSize(v[2]),
      itemStyle: { color: COLORS.red, borderColor: '#2a0d0e', borderWidth: 1, shadowBlur: 8, shadowColor: 'rgba(229,72,77,0.6)' },
      emphasis: { scale: 1.2 },
      label,
    },
  ]
}

function render(keepView = true) {
  const c = chart.value
  if (!c || !ready.value) return
  const counts = provinceCounts()
  const max = Math.max(1, ...counts.values())
  const prevGeo = keepView ? ((c.getOption()?.geo as any[]) ?? [])[0] : null
  const flows = flowSeries()
  const selectedRegion = props.selectedProvince
    ? [{ name: props.selectedProvince, itemStyle: { borderColor: '#ffd166', borderWidth: 2 }, label: { show: true, color: '#ffd166' } }]
    : []
  c.setOption(
    {
      backgroundColor: 'transparent',
      tooltip: {
        ...baseTooltip,
        trigger: 'item',
        formatter: (p: { seriesType: string; seriesId?: string; name: string; value: unknown; seriesName: string; dataIndex: number }) => {
          if (p.seriesType === 'lines') {
            const l = flowLines[p.dataIndex]
            if (!l) return ''
            const r = IMPACT_RELATION[l.area.relation]
            const place = `${l.area.province}${l.area.city ? ` · ${l.area.city}` : ''}`
            return `<b>${l.event.title}</b><br/>${r.label}：${place}${l.area.note ? `<br/><span style="color:${COLORS.muted}">${l.area.note}</span>` : ''}`
          }
          if (p.seriesType === 'map' || !p.seriesType) {
            if (!p.name) return ''
            return `<b>${p.name}</b><br/>事件：${counts.get(p.name) ?? 0} 条`
          }
          const v = p.value as number[]
          return `<b>${p.name}</b><br/>${p.seriesName}：${v[2]} 条事件<br/><span style="color:${COLORS.muted}">点击查看事件列表</span>`
        },
      },
      visualMap: {
        type: 'continuous',
        min: 0,
        max,
        seriesIndex: 0,
        left: 12,
        bottom: 12,
        itemHeight: 90,
        itemWidth: 10,
        text: ['多', '少'],
        textStyle: { color: COLORS.muted, fontSize: 11 },
        calculable: false,
        inRange: { color: ['#262a31', '#4a2a2d', '#7a2f33', '#b23a3f', '#e5484d'] },
        outOfRange: { color: '#262a31' },
      },
      geo: {
        map: MAP_NAME,
        roam: true,
        zoom: prevGeo?.zoom ?? 1.15,
        center: prevGeo?.center,
        layoutCenter: ['50%', '56%'],
        layoutSize: '108%',
        scaleLimit: { min: 0.8, max: 14 },
        selectedMode: false,
        label: { show: false },
        itemStyle: { areaColor: '#262a31', borderColor: '#4a505b', borderWidth: 0.8 },
        emphasis: {
          label: { show: true, color: '#fff', fontSize: 11 },
          itemStyle: { areaColor: '#3a3f48', borderColor: COLORS.redSoft },
        },
        regions: [...flows.regions.filter((r) => r.name !== props.selectedProvince), ...selectedRegion],
      },
      series: [
        {
          id: 'province-counts',
          type: 'map',
          geoIndex: 0,
          data: [...counts.entries()].map(([name, value]) => ({ name, value })),
        },
        ...markerSeries(),
        ...flows.series,
      ],
    },
    { replaceMerge: ['series'] },
  )
}

function refreshMarkers() {
  const c = chart.value
  if (!c) return
  const g = ((c.getOption()?.geo as any[]) ?? [])[0]
  const z = g?.zoom ?? 1
  if (Math.abs(z - zoom) / zoom < 0.15) return
  zoom = z
  c.setOption({ series: markerSeries() })
}

function zoomBy(f: number) {
  const c = chart.value
  if (!c) return
  const g = ((c.getOption()?.geo as any[]) ?? [])[0]
  const next = Math.min(14, Math.max(0.8, (g?.zoom ?? 1) * f))
  c.setOption({ geo: { zoom: next } })
  refreshMarkers()
}

function resetView() {
  const c = chart.value
  if (!c) return
  zoom = 1
  c.setOption({ geo: { zoom: 1.15, center: null } })
  render(false)
}

onMounted(async () => {
  try {
    anchors = await ensureChinaMap()
  } catch (e) {
    loadError.value = (e as Error).message
    return
  }
  if (!el.value) return
  const c = echarts.init(el.value, undefined, { renderer: 'canvas' })
  chart.value = c
  ready.value = true
  // 仅开发模式：供端到端测试定位地图标记，生产构建中会被移除
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__cfswMapChart = c
  c.on('click', (p) => {
    const params = p as unknown as { componentType: string; seriesType?: string; seriesId?: string; name: string; dataIndex: number }
    if (params.seriesType === 'lines' || params.seriesId === 'impact-points') return
    if (params.seriesType === 'scatter') {
      const list = params.seriesId === 'point-markers' ? clusters.point : clusters.region
      const cl = list[params.dataIndex]
      if (cl) emit('cluster-click', { events: cl.events, label: cl.label, precise: cl.precise })
      return
    }
    if ((params.componentType === 'geo' || params.seriesType === 'map') && params.name) {
      emit('province-click', params.name === props.selectedProvince ? null : params.name)
    }
  })
  c.on('georoam', () => {
    window.clearTimeout(roamTimer)
    roamTimer = window.setTimeout(refreshMarkers, 120)
  })
  render(false)
  ro = new ResizeObserver(() => c.resize())
  ro.observe(el.value)
})

watch(
  () => [props.events, props.selectedProvince, props.showMarkers, props.focusEvents],
  () => render(true),
)

onBeforeUnmount(() => {
  window.clearTimeout(roamTimer)
  ro?.disconnect()
  chart.value?.dispose()
})

</script>

<template>
  <div class="china-map" :style="{ height }">
    <div ref="el" class="canvas" role="img" aria-label="中国省级食品安全事件分布地图"></div>
    <div v-if="loadError" class="map-error">
      <p>{{ loadError }}</p>
      <p class="muted">事件数据仍可在「事件列表」页面浏览。</p>
    </div>
    <div class="tools" v-if="!loadError">
      <button type="button" title="放大" aria-label="放大地图" @click="zoomBy(1.6)">＋</button>
      <button type="button" title="缩小" aria-label="缩小地图" @click="zoomBy(1 / 1.6)">－</button>
      <button type="button" title="复位" aria-label="复位地图" @click="resetView">⟲</button>
    </div>
    <div class="legend" v-if="showMarkers && !loadError">
      <span><i class="dot solid"></i>具体地点</span>
      <span><i class="dot ring"></i>区域代表点（仅有省/市级位置）</span>
      <span class="muted">数字为聚合事件数 · 滚轮缩放 · 点击省份筛选</span>
    </div>
    <div class="flow-legend" v-if="!loadError && (flowInfo.relations.length || flowInfo.nationwide.length)">
      <span v-for="r in flowInfo.relations" :key="r">
        <i class="line" :style="{ borderColor: IMPACT_RELATION[r as keyof typeof IMPACT_RELATION].color }"></i>
        {{ IMPACT_RELATION[r as keyof typeof IMPACT_RELATION].label }}
      </span>
      <span v-if="flowInfo.nationwide.length" class="nationwide">影响范围：全国</span>
      <span class="muted">影响地仅到省级代表点，不代表具体地点</span>
    </div>
    <p class="attribution">底图：DataV.GeoAtlas · 省级行政区划</p>
  </div>
</template>

<style scoped>
.china-map {
  position: relative;
  width: 100%;
  min-height: 320px;
}
.canvas {
  position: absolute;
  inset: 0;
}
.tools {
  position: absolute;
  right: 12px;
  top: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.tools button {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  color: var(--text);
  font-size: 16px;
  cursor: pointer;
}
.tools button:hover {
  border-color: var(--red);
}
.legend {
  position: absolute;
  right: 12px;
  bottom: 28px;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px 14px;
  max-width: 70%;
  font-size: 12px;
  color: var(--text-2);
  pointer-events: none;
}
.legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
}
.dot.solid {
  background: var(--red);
}
.dot.ring {
  border: 2px dashed var(--red);
  background: rgba(229, 72, 77, 0.18);
}
.flow-legend {
  position: absolute;
  left: 12px;
  top: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  max-width: 70%;
  padding: 6px 10px;
  border-radius: 6px;
  background: rgba(20, 21, 24, 0.82);
  border: 1px solid var(--border);
  font-size: 12px;
  color: var(--text-2);
  pointer-events: none;
}
.flow-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.flow-legend .line {
  width: 18px;
  border-top: 2px dashed;
}
.flow-legend .nationwide {
  color: #ffd166;
  font-weight: 600;
}
.attribution {
  position: absolute;
  right: 12px;
  bottom: 6px;
  margin: 0;
  font-size: 11px;
  color: var(--muted);
  pointer-events: none;
}
.map-error {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  text-align: center;
  color: var(--text-2);
}
@media (max-width: 720px) {
  .legend {
    display: none;
  }
}
</style>
