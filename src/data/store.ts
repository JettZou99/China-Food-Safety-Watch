// 轻量全局状态（未引入 Pinia：状态仅有数据集切换与字典缓存，组合式 API 足够）
import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import type { CategoriesFile, DataIndex, DatasetId, FoodSafetyEvent, RegionsFile, YearSelection } from '@/types/event'
import { loadCategories, loadEvents, loadIndex, loadRegions, yearsWithData } from './loader'

const STORAGE_KEY = 'cfsw-dataset'

function initialDataset(): DatasetId {
  // 支持通过链接指定数据集：?dataset=demo 或 #/path?dataset=demo
  const hashQuery = location.hash.includes('?') ? location.hash.slice(location.hash.indexOf('?')) : ''
  const fromUrl = new URLSearchParams(location.search).get('dataset') ?? new URLSearchParams(hashQuery).get('dataset')
  if (fromUrl === 'demo' || fromUrl === 'official') return fromUrl
  try {
    return localStorage.getItem(STORAGE_KEY) === 'demo' ? 'demo' : 'official'
  } catch {
    return 'official'
  }
}

/** 当前数据集：official（正式数据）或 demo（DEMO 示例数据，单独存放、不计入正式统计） */
export const dataset = ref<DatasetId>(initialDataset())
watch(dataset, (v) => {
  try {
    localStorage.setItem(STORAGE_KEY, v)
  } catch {
    /* 隐私模式等情况下忽略 */
  }
})

// ---- 字典 ----
const categoriesFile = shallowRef<CategoriesFile | null>(null)
const regionsFile = shallowRef<RegionsFile | null>(null)
let dictPromise: Promise<void> | null = null

export function useDicts() {
  if (!dictPromise) {
    dictPromise = Promise.all([loadCategories(), loadRegions()])
      .then(([c, r]) => {
        categoriesFile.value = c
        regionsFile.value = r
      })
      .catch((err) => {
        dictPromise = null
        console.error(err)
      })
  }
  const categoryName = (id: string) => categoriesFile.value?.categories.find((c) => c.id === id)?.name ?? id
  const eventTypeName = (id: string) => categoriesFile.value?.eventTypes.find((c) => c.id === id)?.name ?? id
  const provinceShort = (name: string) => regionsFile.value?.provinces.find((p) => p.name === name)?.shortName ?? name
  return {
    categories: computed(() => categoriesFile.value?.categories ?? []),
    eventTypes: computed(() => categoriesFile.value?.eventTypes ?? []),
    provinces: computed(() => regionsFile.value?.provinces ?? []),
    categoryName,
    eventTypeName,
    provinceShort,
  }
}

// ---- 索引 ----
export function useIndex() {
  const index = shallowRef<DataIndex | null>(null)
  const error = ref<string | null>(null)
  const loading = ref(true)
  watch(
    dataset,
    async (ds) => {
      loading.value = true
      error.value = null
      try {
        const idx = await loadIndex(ds)
        if (ds === dataset.value) index.value = idx
      } catch (e) {
        error.value = (e as Error).message
        index.value = null
      } finally {
        loading.value = false
      }
    },
    { immediate: true },
  )
  return { index, error, loading }
}

/**
 * 年份选择：默认取最近一个有数据的年份（避免一次性加载全部历史数据）；
 * 无任何数据时为 'all'（此时不会发出事件文件请求）。切换数据集时重置。
 */
export function useYearSelection(index: Ref<DataIndex | null>, initial: YearSelection | null = null) {
  const year = ref<YearSelection | null>(initial)
  let lastDataset: DatasetId | null = null
  watch(
    index,
    (idx) => {
      if (!idx) return
      const switched = lastDataset !== null && lastDataset !== idx.dataset
      lastDataset = idx.dataset
      const invalid = typeof year.value === 'number' && !idx.years.some((y) => y.year === year.value)
      if (year.value === null || switched || invalid) year.value = yearsWithData(idx)[0] ?? 'all'
    },
    { immediate: true },
  )
  return year
}

// ---- 事件 ----
/** 根据年份选择加载事件；年份为 null 时（索引尚未就绪）不加载 */
export function useEvents(year: Ref<YearSelection | null>) {
  const events = shallowRef<FoodSafetyEvent[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  let token = 0
  watch(
    [dataset, year],
    async ([ds, y]) => {
      if (y === null) return
      const my = ++token
      loading.value = true
      error.value = null
      try {
        const list = await loadEvents(ds, y)
        if (my === token) events.value = list
      } catch (e) {
        if (my === token) {
          error.value = (e as Error).message
          events.value = []
        }
      } finally {
        if (my === token) loading.value = false
      }
    },
    { immediate: true },
  )
  return { events, loading, error }
}
