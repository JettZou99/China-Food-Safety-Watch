<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import type { FoodSafetyEvent } from '@/types/event'
import ChinaMap from '@/components/ChinaMap.vue'
import EventDrawer from '@/components/EventDrawer.vue'
import EventCard from '@/components/EventCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import YearSelect from '@/components/YearSelect.vue'
import BaseChart from '@/components/BaseChart.vue'
import { LINKS } from '@/config'
import { dataset, useDicts, useEvents, useIndex, useYearSelection } from '@/data/store'
import { filterEvents, sortEvents } from '@/data/filters'
import { indexOverview } from '@/data/stats'
import { loadYear, yearsWithData } from '@/data/loader'
import { formatDate } from '@/data/format'
import { COLORS, baseTooltip } from '@/charts/echarts'
import { hasImpact } from '@/charts/flows'

const { index, error: indexError } = useIndex()
const { categories, categoryName } = useDicts()
const year = useYearSelection(index)
const { events, loading, error } = useEvents(year)

const category = ref('')
const province = ref<string | null>(null)
watch(dataset, () => {
  province.value = null
  category.value = ''
})

const overview = computed(() => (index.value ? indexOverview(index.value) : null))
const mapEvents = computed(() => filterEvents(events.value, { category: category.value || undefined }))
const panelEvents = computed(() =>
  sortEvents(
    province.value ? mapEvents.value.filter((e) => e.location.province === province.value) : mapEvents.value,
    'date_desc',
  ),
)
// 事发地在外省、但影响地包含所选省份的事件（不计入该省事件数）
const inboundEvents = computed(() =>
  province.value
    ? sortEvents(
        mapEvents.value.filter(
          (e) => e.location.province !== province.value && e.impactAreas?.some((a) => a.province === province.value),
        ),
        'date_desc',
      )
    : [],
)

// 地图聚焦：悬停列表中的事件时只显示该事件的影响范围；选中省份时显示与该省相关的流入、流出
const hovered = shallowRef<FoodSafetyEvent | null>(null)
let hoverTimer: number | undefined
function hoverEvent(e: FoodSafetyEvent | null) {
  window.clearTimeout(hoverTimer)
  // 轻微延迟，避免鼠标划过列表时地图频繁重绘
  hoverTimer = window.setTimeout(() => (hovered.value = e), e ? 80 : 150)
}
const focusEvents = computed<FoodSafetyEvent[]>(() => {
  if (hovered.value) return [hovered.value]
  if (province.value) return [...panelEvents.value.filter(hasImpact), ...inboundEvents.value]
  return []
})
const listQuery = computed(() => ({
  year: year.value === null ? undefined : String(year.value),
  category: category.value || undefined,
  province: province.value || undefined,
}))

// 抽屉
const drawer = ref<{ open: boolean; title: string; subtitle: string; events: FoodSafetyEvent[] }>({
  open: false,
  title: '',
  subtitle: '',
  events: [],
})
function onCluster(p: { events: FoodSafetyEvent[]; label: string; precise: boolean }) {
  drawer.value = {
    open: true,
    title: `${p.label} · ${p.events.length} 条事件`,
    subtitle: p.precise ? '按具体地点聚合' : '这些事件仅有省级或城市级位置，统一显示在省份代表点，不代表具体发生地',
    events: p.events,
  }
}

// 最新事件：只加载最近两个有数据的年份
const latest = shallowRef<FoodSafetyEvent[]>([])
watch(
  index,
  async (idx) => {
    latest.value = []
    if (!idx) return
    const ds = idx.dataset
    const ys = yearsWithData(idx).slice(0, 2)
    const lists = await Promise.all(ys.map((y) => loadYear(ds, y)))
    if (ds === dataset.value) latest.value = sortEvents(lists.flat(), 'date_desc').slice(0, 6)
  },
  { immediate: true },
)

const trendOption = computed<EChartsCoreOption>(() => {
  const t = overview.value?.trend ?? []
  return {
    tooltip: { ...baseTooltip, trigger: 'axis' },
    grid: { left: 36, right: 12, top: 20, bottom: 28 },
    xAxis: { type: 'category', data: t.map((d) => d[0]), axisLine: { lineStyle: { color: COLORS.grid } }, axisLabel: { color: COLORS.muted } },
    yAxis: { type: 'value', minInterval: 1, splitLine: { lineStyle: { color: COLORS.grid } }, axisLabel: { color: COLORS.muted } },
    series: [
      {
        type: 'bar',
        name: '事件数',
        data: t.map((d) => d[1]),
        itemStyle: { color: COLORS.red, borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 22,
      },
    ],
  }
})
const categoryOption = computed<EChartsCoreOption>(() => {
  const c = overview.value?.categories ?? []
  return {
    color: COLORS.palette,
    tooltip: { ...baseTooltip, trigger: 'item', formatter: '{b}：{c} 条（{d}%）' },
    legend: { type: 'scroll', orient: 'vertical', right: 0, top: 'middle', textStyle: { color: COLORS.text } },
    series: [
      {
        type: 'pie',
        radius: ['45%', '72%'],
        center: ['36%', '50%'],
        itemStyle: { borderColor: '#1e2025', borderWidth: 2 },
        label: { show: false },
        data: c.map(([id, v]) => ({ name: categoryName(id), value: v })),
      },
    ],
  }
})
</script>

<template>
  <div class="home">
    <section class="hero container">
      <div>
        <h1>中国食品安全事件地图</h1>
        <p>
          以地图方式记录 2000 年以来公开报道的食品安全事件，追踪媒体报道、官方调查、行政处理与整改进展。数据全部公开在 GitHub，由社区共同维护与核验。
        </p>
      </div>
      <div class="hero-actions">
        <a class="btn primary" :href="LINKS.submitEvent" target="_blank" rel="noopener">＋ 贡献食品安全事件</a>
        <RouterLink class="btn" to="/about">了解项目</RouterLink>
      </div>
    </section>

    <section class="container stats-row" aria-label="数据概览">
      <div class="stat">
        <span class="label">累计收录事件</span>
        <strong>{{ overview?.total ?? '—' }}</strong>
        <span class="sub">{{ dataset === 'demo' ? 'DEMO 示例数据' : '正式数据' }}</span>
      </div>
      <div class="stat">
        <span class="label">涉及省级行政区</span>
        <strong>{{ overview?.provinceCount ?? '—' }}</strong>
        <span class="sub">按事件发生地统计</span>
      </div>
      <div class="stat">
        <span class="label">收录年份</span>
        <strong>{{ overview?.firstYear ? `${overview.firstYear}–${overview.lastYear}` : '—' }}</strong>
        <span class="sub">按发生日期统计</span>
      </div>
      <div class="stat">
        <span class="label">数据更新时间</span>
        <strong class="date">{{ index?.lastUpdated ? formatDate(index.lastUpdated) : '暂无' }}</strong>
        <span class="sub">取各事件最后更新时间的最大值</span>
      </div>
    </section>

    <p v-if="indexError" class="container error-box">{{ indexError }}</p>

    <section class="container map-section">
      <div class="map-panel panel">
        <div class="map-head">
          <h2 class="panel-title">事件分布地图</h2>
          <div class="filters">
            <YearSelect v-model="year" :index="index" />
            <label class="field">
              <span>食品类别</span>
              <select v-model="category">
                <option value="">全部类别</option>
                <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
            </label>
            <span v-if="province" class="chip removable" title="清除省份筛选" @click="province = null">{{ province }} ✕</span>
          </div>
        </div>
        <ChinaMap
          :events="mapEvents"
          :selected-province="province"
          :focus-events="focusEvents"
          height="clamp(380px, 62vh, 620px)"
          @province-click="province = $event"
          @cluster-click="onCluster"
        />
        <p v-if="year === 'all' && (overview?.total ?? 0) > 0" class="notice">已加载全部年份数据。</p>
      </div>

      <aside class="side panel" aria-label="地图联动事件列表">
        <div class="side-head">
          <h2 class="panel-title">
            {{ province ?? '全国' }} · {{ year === 'all' ? '全部年份' : `${year ?? ''} 年` }}
          </h2>
          <span class="muted">{{ panelEvents.length }} 条</span>
        </div>
        <div v-if="loading" class="loading">加载中…</div>
        <p v-else-if="error" class="error-box">{{ error }}</p>
        <EmptyState
          v-else-if="(overview?.total ?? 0) === 0"
          :show-actions="true"
        />
        <EmptyState v-else-if="panelEvents.length === 0 && inboundEvents.length === 0" title="当前筛选条件下没有事件" hint="可尝试切换年份、类别或清除省份筛选。" :show-actions="false" />
        <div v-else class="side-list" @mouseleave="hoverEvent(null)">
          <div
            v-for="e in panelEvents.slice(0, 30)"
            :key="e.id"
            @mouseenter="hoverEvent(e)"
            @focusin="hoverEvent(e)"
            @focusout="hoverEvent(null)"
          >
            <EventCard :event="e" compact />
          </div>
          <template v-if="inboundEvents.length">
            <h3 class="inbound-title">外省事件涉及{{ province }}（{{ inboundEvents.length }}）</h3>
            <p class="inbound-hint muted">事发地在外省，影响地包含本省；不计入本省事件数。</p>
            <div
              v-for="e in inboundEvents"
              :key="`in-${e.id}`"
              @mouseenter="hoverEvent(e)"
              @focusin="hoverEvent(e)"
              @focusout="hoverEvent(null)"
            >
              <EventCard :event="e" compact />
            </div>
          </template>
        </div>
        <p v-if="panelEvents.length" class="hover-hint muted">悬停事件可在地图上查看其影响范围</p>
        <RouterLink v-if="panelEvents.length" class="btn small more" :to="{ name: 'events', query: listQuery }">
          在事件列表中查看{{ panelEvents.length > 30 ? `全部 ${panelEvents.length} 条` : '' }} →
        </RouterLink>
      </aside>
    </section>

    <section class="container grid-2 charts" v-if="(overview?.total ?? 0) > 0">
      <div class="panel">
        <h2>年度事件趋势</h2>
        <BaseChart :option="trendOption" height="260px" aria-label="年度事件趋势柱状图" />
        <p class="notice">口径：按事件发生日期所在年份计数，一个事件计 1 次（多篇报道不重复计数）。</p>
      </div>
      <div class="panel">
        <h2>食品类别分布</h2>
        <BaseChart :option="categoryOption" height="260px" aria-label="食品类别分布饼图" />
        <p class="notice">口径：全部年份，每个事件归入一个主要食品类别。</p>
      </div>
    </section>

    <section class="container latest" v-if="latest.length">
      <div class="section-head">
        <h2 class="panel-title">最新事件</h2>
        <RouterLink to="/events">查看全部 →</RouterLink>
      </div>
      <div class="grid-3">
        <EventCard v-for="e in latest" :key="e.id" :event="e" />
      </div>
    </section>

    <section class="container intro grid-2">
      <div class="panel">
        <h2>关于本项目</h2>
        <p>
          China Food Safety Watch 是一个公益开源项目，整理公开报道的食品安全事件，将每个事件的发生经过、媒体报道、官方通报、处理结果与整改进展归档在一起。
        </p>
        <p>
          每条事件都标注 <b>核实状态</b>，并附上原始报道与官方通报链接。本站不复制新闻全文，不编造任何信息，不把未经核实的线索当作事实。
        </p>
        <RouterLink to="/about">数据来源与可信度说明 →</RouterLink>
      </div>
      <div class="panel contribute">
        <h2>一起维护这份档案</h2>
        <p>不需要会编程：通过 GitHub Issue 表单提交事件线索，维护者核验来源后再收录为正式事件。熟悉 Git 的贡献者也可以直接提交 Pull Request 修改 JSON 数据。</p>
        <div class="row">
          <a class="btn primary" :href="LINKS.submitEvent" target="_blank" rel="noopener">提交事件线索</a>
          <a class="btn" :href="LINKS.correction" target="_blank" rel="noopener">数据纠错</a>
          <a class="btn" :href="LINKS.contributing" target="_blank" rel="noopener">贡献指南</a>
        </div>
      </div>
    </section>

    <EventDrawer
      :open="drawer.open"
      :title="drawer.title"
      :subtitle="drawer.subtitle"
      :events="drawer.events"
      @close="drawer.open = false"
    />
  </div>
</template>

<style scoped>
.hero {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 24px;
  padding: 28px 0 18px;
}
.hero h1 {
  margin: 0 0 8px;
  font-size: 26px;
}
.hero p {
  margin: 0;
  max-width: 760px;
  color: var(--text-2);
}
.hero-actions {
  display: flex;
  gap: 10px;
  flex-shrink: 0;
}
.stats-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.stat {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
}
.stat .label {
  font-size: 12px;
  color: var(--muted);
}
.stat strong {
  font-size: 26px;
  font-variant-numeric: tabular-nums;
  margin: 2px 0;
}
.stat strong.date {
  font-size: 18px;
  line-height: 39px;
}
.stat .sub {
  font-size: 11px;
  color: var(--muted);
}
.map-section {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  gap: 16px;
  align-items: start;
}
.map-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 8px;
}
.map-head .panel-title {
  margin: 0;
}
.side {
  display: flex;
  flex-direction: column;
  max-height: calc(clamp(380px, 62vh, 620px) + 70px);
}
.side-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}
.side-list {
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 4px;
  min-height: 0;
}
.more {
  margin-top: 10px;
}
.inbound-title {
  margin: 10px 0 0;
  font-size: 13px;
  color: #5b9cf2;
}
.inbound-hint,
.hover-hint {
  margin: 0;
  font-size: 11px;
}
.hover-hint {
  margin-top: 8px;
}
.charts,
.latest,
.intro {
  margin-top: 16px;
}
.section-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}
.intro p {
  color: var(--text-2);
  line-height: 1.8;
}
.contribute {
  border-color: #5a2a2d;
  background: linear-gradient(180deg, #24191b, var(--panel));
}
.row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
@media (max-width: 1100px) {
  .map-section {
    grid-template-columns: minmax(0, 1fr);
  }
  .side {
    max-height: 520px;
  }
}
@media (max-width: 720px) {
  .hero {
    flex-direction: column;
    align-items: flex-start;
  }
  .stats-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
