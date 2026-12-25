<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { YearSelection } from '@/types/event'
import EventCard from '@/components/EventCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import YearSelect from '@/components/YearSelect.vue'
import { dataset, useDicts, useEvents, useIndex, useYearSelection } from '@/data/store'
import { SORT_OPTIONS, filterEvents, filterFromQuery, sortEvents, type SortKey } from '@/data/filters'
import { HANDLING, VERIFICATION } from '@/data/labels'

const PAGE_SIZE = 20
const route = useRoute()
const router = useRouter()

const qYear = route.query.year
const initialYear: YearSelection | null = qYear === 'all' ? 'all' : typeof qYear === 'string' && /^\d{4}$/.test(qYear) ? Number(qYear) : null

const { index } = useIndex()
const { categories, eventTypes, provinces } = useDicts()
const year = useYearSelection(index, initialYear)
const { events, loading, error } = useEvents(year)

const f = reactive({
  province: '',
  city: '',
  category: '',
  eventType: '',
  verification: '',
  handling: '',
  keyword: '',
  ...Object.fromEntries(Object.entries(filterFromQuery(route.query)).filter(([, v]) => v)),
})
const sort = ref<SortKey>(SORT_OPTIONS.some((o) => o.value === route.query.sort) ? (route.query.sort as SortKey) : 'date_desc')
const page = ref(Math.max(1, Number(route.query.page) || 1))

const cityOptions = computed(() => {
  const set = new Set<string>()
  for (const e of events.value) {
    if ((!f.province || e.location.province === f.province) && e.location.city) set.add(e.location.city)
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'zh-CN'))
})
watch(
  () => f.province,
  () => {
    if (f.city && !cityOptions.value.includes(f.city)) f.city = ''
  },
)

const filtered = computed(() =>
  sortEvents(
    filterEvents(events.value, {
      province: f.province || undefined,
      city: f.city || undefined,
      category: f.category || undefined,
      eventType: f.eventType || undefined,
      verification: f.verification || undefined,
      handling: f.handling || undefined,
      keyword: f.keyword || undefined,
    }),
    sort.value,
  ),
)
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)))
const pageItems = computed(() => filtered.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))

// 条件变化时回到第一页
watch(
  () => [{ ...f }, sort.value, year.value, dataset.value],
  (_n, o) => {
    if (o) page.value = 1
  },
  { deep: true },
)
watch(pageCount, (n) => {
  if (page.value > n) page.value = n
})

// 同步到 URL，便于分享与地图联动
watch(
  () => [{ ...f }, sort.value, page.value, year.value],
  () => {
    const query: Record<string, string> = {}
    if (year.value !== null) query.year = String(year.value)
    if (f.province) query.province = f.province
    if (f.city) query.city = f.city
    if (f.category) query.category = f.category
    if (f.eventType) query.type = f.eventType
    if (f.verification) query.verification = f.verification
    if (f.handling) query.handling = f.handling
    if (f.keyword) query.q = f.keyword
    if (sort.value !== 'date_desc') query.sort = sort.value
    if (page.value > 1) query.page = String(page.value)
    router.replace({ query })
  },
  { deep: true },
)

// 外部修改 URL（如手动编辑地址、浏览器前进后退）时同步回筛选条件
watch(
  () => route.query,
  (q) => {
    const next = filterFromQuery(q)
    const keys = ['province', 'city', 'category', 'eventType', 'verification', 'handling', 'keyword'] as const
    for (const k of keys) {
      const v = next[k] ?? ''
      if (f[k] !== v) f[k] = v
    }
    const y = q.year === 'all' ? 'all' : typeof q.year === 'string' && /^\d{4}$/.test(q.year) ? Number(q.year) : null
    if (y !== null && y !== year.value) year.value = y
    const s = SORT_OPTIONS.some((o) => o.value === q.sort) ? (q.sort as SortKey) : 'date_desc'
    if (s !== sort.value) sort.value = s
    const p = Math.max(1, Number(q.page) || 1)
    if (p !== page.value) page.value = p
  },
)

function reset() {
  Object.assign(f, { province: '', city: '', category: '', eventType: '', verification: '', handling: '', keyword: '' })
  sort.value = 'date_desc'
}
const hasFilters = computed(() => Object.values(f).some(Boolean))
</script>

<template>
  <div class="page container">
    <h1 class="page-title">事件列表</h1>
    <p class="page-desc">按年份加载数据；可组合筛选、搜索与排序。每条事件均标注核实状态。</p>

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
          <span>城市</span>
          <select v-model="f.city" :disabled="cityOptions.length === 0">
            <option value="">全部城市</option>
            <option v-for="c in cityOptions" :key="c" :value="c">{{ c }}</option>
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
          <span>事件类型</span>
          <select v-model="f.eventType">
            <option value="">全部类型</option>
            <option v-for="t in eventTypes" :key="t.id" :value="t.id">{{ t.name }}</option>
          </select>
        </label>
        <label class="field">
          <span>核实状态</span>
          <select v-model="f.verification">
            <option value="">全部状态</option>
            <option v-for="(v, k) in VERIFICATION" :key="k" :value="k">{{ v.label }}</option>
          </select>
        </label>
        <label class="field">
          <span>处理进展</span>
          <select v-model="f.handling">
            <option value="">全部</option>
            <option v-for="(v, k) in HANDLING" :key="k" :value="k">{{ v }}</option>
          </select>
        </label>
        <label class="field grow">
          <span>关键词</span>
          <input v-model.trim="f.keyword" type="search" placeholder="标题、摘要、地点、来源…" />
        </label>
        <label class="field">
          <span>排序</span>
          <select v-model="sort">
            <option v-for="o in SORT_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
        </label>
        <button v-if="hasFilters" type="button" class="btn small" @click="reset">清除筛选</button>
      </div>
    </section>

    <div class="result-bar">
      <span>共 <b>{{ filtered.length }}</b> 条事件</span>
      <span v-if="year === 'all'" class="muted">· 已加载全部年份</span>
    </div>

    <div v-if="loading" class="loading">加载中…</div>
    <p v-else-if="error" class="error-box">{{ error }}</p>
    <EmptyState v-else-if="(index?.totalEvents ?? 0) === 0" />
    <EmptyState v-else-if="filtered.length === 0" title="没有符合条件的事件" hint="请调整筛选条件，或切换到其他年份。" :show-actions="false" />
    <div v-else class="list">
      <EventCard v-for="e in pageItems" :key="e.id" :event="e" />
    </div>

    <nav v-if="pageCount > 1" class="pager" aria-label="分页">
      <button class="btn small" :disabled="page <= 1" @click="page--">上一页</button>
      <span>第 {{ page }} / {{ pageCount }} 页</span>
      <button class="btn small" :disabled="page >= pageCount" @click="page++">下一页</button>
    </nav>
  </div>
</template>

<style scoped>
.grow {
  flex: 1 1 200px;
}
.grow input {
  width: 100%;
}
.result-bar {
  margin: 14px 0 10px;
  color: var(--text-2);
  display: flex;
  gap: 6px;
}
.list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
@media (max-width: 860px) {
  .list {
    grid-template-columns: minmax(0, 1fr);
  }
}
.pager {
  margin-top: 18px;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 14px;
  color: var(--text-2);
}
</style>
