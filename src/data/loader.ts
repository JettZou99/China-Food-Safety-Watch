// 统一数据加载模块：所有事件数据均从 public/data 下的 JSON 文件读取。
// - 按年份按需加载，不一次性加载全部历史数据
// - 基于 URL 的 Promise 缓存，避免重复请求（失败时自动清除缓存以便重试）
import type {
  CategoriesFile,
  DataIndex,
  DatasetId,
  FoodSafetyEvent,
  RegionsFile,
  YearEventFile,
  YearSelection,
} from '@/types/event'

const BASE = import.meta.env.BASE_URL
const cache = new Map<string, Promise<unknown>>()

export class DataLoadError extends Error {
  constructor(
    message: string,
    public readonly url: string,
  ) {
    super(message)
  }
}

function fetchJson<T>(path: string): Promise<T> {
  const url = `${BASE}${path}`
  const hit = cache.get(url)
  if (hit) return hit as Promise<T>
  const p = fetch(url, { headers: { Accept: 'application/json' } })
    .then(async (res) => {
      if (!res.ok) throw new DataLoadError(`加载 ${path} 失败（HTTP ${res.status}）`, url)
      return (await res.json()) as T
    })
    .catch((err) => {
      cache.delete(url)
      throw err instanceof DataLoadError ? err : new DataLoadError(`加载 ${path} 失败：${String(err?.message ?? err)}`, url)
    })
  cache.set(url, p)
  return p
}

export function datasetBase(ds: DatasetId): string {
  return ds === 'demo' ? 'data/demo/' : 'data/'
}

export function loadIndex(ds: DatasetId): Promise<DataIndex> {
  return fetchJson<DataIndex>(`${datasetBase(ds)}data-index.json`)
}

export function loadCategories(): Promise<CategoriesFile> {
  return fetchJson<CategoriesFile>('data/categories.json')
}

export function loadRegions(): Promise<RegionsFile> {
  return fetchJson<RegionsFile>('data/regions.json')
}

/** 加载单个年份；索引中事件数为 0 的年份不发请求 */
export async function loadYear(ds: DatasetId, year: number): Promise<FoodSafetyEvent[]> {
  const index = await loadIndex(ds)
  const entry = index.years.find((y) => y.year === year)
  if (!entry || entry.count === 0) return []
  const file = await fetchJson<YearEventFile>(`${datasetBase(ds)}${entry.file}`)
  return file.events
}

/** 加载年份选择对应的事件（'all' 时并行加载所有非空年份文件） */
export async function loadEvents(ds: DatasetId, sel: YearSelection): Promise<FoodSafetyEvent[]> {
  const index = await loadIndex(ds)
  const years = sel === 'all' ? index.years.filter((y) => y.count > 0).map((y) => y.year) : [sel]
  const lists = await Promise.all(years.map((y) => loadYear(ds, y)))
  return lists.flat()
}

/** 按 ID 查找事件：根据前缀确定数据集、根据 ID 中的年份只加载一个文件 */
export async function findEvent(id: string): Promise<FoodSafetyEvent | null> {
  const m = /^(CFSW|DEMO)-(\d{4})-\d{4}$/.exec(id)
  if (!m) return null
  const ds: DatasetId = m[1] === 'DEMO' ? 'demo' : 'official'
  const events = await loadYear(ds, Number(m[2]))
  return events.find((e) => e.id === id) ?? null
}

export function datasetOfId(id: string): DatasetId {
  return id.startsWith('DEMO-') ? 'demo' : 'official'
}

/** 最近有数据的年份（降序） */
export function yearsWithData(index: DataIndex): number[] {
  return index.years
    .filter((y) => y.count > 0)
    .map((y) => y.year)
    .sort((a, b) => b - a)
}
