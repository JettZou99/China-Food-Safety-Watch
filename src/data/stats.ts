// 统计计算：全部基于已加载的 JSON 数据实时计算。
// 统计口径：一条事件计 1 次（多篇报道已归并到同一事件，不重复计数）；
// 事件类型为多选，按类型统计时一条事件可能计入多个类型。
import type { DataIndex, FoodSafetyEvent } from '@/types/event'

export type Pair = [string, number]

export function countBy(list: FoodSafetyEvent[], key: (e: FoodSafetyEvent) => string | string[] | null | undefined): Pair[] {
  const m = new Map<string, number>()
  for (const e of list) {
    const k = key(e)
    const keys = Array.isArray(k) ? k : k ? [k] : []
    for (const x of keys) m.set(x, (m.get(x) ?? 0) + 1)
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1])
}

export const byProvince = (l: FoodSafetyEvent[]) => countBy(l, (e) => e.location.province)
export const byCategory = (l: FoodSafetyEvent[]) => countBy(l, (e) => e.category)
export const byEventType = (l: FoodSafetyEvent[]) => countBy(l, (e) => e.eventTypes)
export const byHandling = (l: FoodSafetyEvent[]) => countBy(l, (e) => e.handlingStatus)
export const byVerification = (l: FoodSafetyEvent[]) => countBy(l, (e) => e.verificationStatus)

/** 年度趋势（连续年份，缺失年份补 0） */
export function byYear(l: FoodSafetyEvent[], range?: [number, number]): Pair[] {
  const m = new Map<number, number>()
  for (const e of l) {
    const y = Number(e.date.slice(0, 4))
    m.set(y, (m.get(y) ?? 0) + 1)
  }
  const years = [...m.keys()]
  const lo = range?.[0] ?? Math.min(...years)
  const hi = range?.[1] ?? Math.max(...years)
  const out: Pair[] = []
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return out
  for (let y = lo; y <= hi; y++) out.push([String(y), m.get(y) ?? 0])
  return out
}

/** 月度分布（单一年份时使用）；仅有年份精度的事件计入「月份未知」 */
export function byMonth(l: FoodSafetyEvent[]): { months: Pair[]; unknown: number } {
  const counts = new Array(12).fill(0) as number[]
  let unknown = 0
  for (const e of l) {
    if (e.date.length >= 7) counts[Number(e.date.slice(5, 7)) - 1]++
    else unknown++
  }
  return { months: counts.map((c, i) => [`${i + 1}月`, c]), unknown }
}

/** 基于索引的总览（不需要加载事件文件） */
export function indexOverview(index: DataIndex) {
  const provinces = new Map<string, number>()
  const categories = new Map<string, number>()
  for (const y of index.years) {
    for (const [k, v] of Object.entries(y.provinces)) provinces.set(k, (provinces.get(k) ?? 0) + v)
    for (const [k, v] of Object.entries(y.categories)) categories.set(k, (categories.get(k) ?? 0) + v)
  }
  const sortDesc = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]) as Pair[]
  const withData = index.years.filter((y) => y.count > 0)
  return {
    total: index.totalEvents,
    provinceCount: provinces.size,
    provinces: sortDesc(provinces),
    categories: sortDesc(categories),
    trend: index.years.map((y) => [String(y.year), y.count]) as Pair[],
    firstYear: withData[0]?.year ?? null,
    lastYear: withData[withData.length - 1]?.year ?? null,
  }
}
