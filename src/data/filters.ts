import type { EventFilter, FoodSafetyEvent } from '@/types/event'
import { SEVERITY_ORDER } from './labels'
import { referenceDate } from './format'

export function matchEvent(e: FoodSafetyEvent, f: EventFilter): boolean {
  if (f.province && e.location.province !== f.province) return false
  if (f.city && e.location.city !== f.city) return false
  if (f.category && e.category !== f.category) return false
  if (f.eventType && !e.eventTypes.includes(f.eventType)) return false
  if (f.verification && e.verificationStatus !== f.verification) return false
  if (f.handling && e.handlingStatus !== f.handling) return false
  if (f.keyword) {
    const k = f.keyword.trim().toLowerCase()
    if (k) {
      const hay = [
        e.id,
        e.title,
        e.summary,
        e.location.province,
        e.location.city ?? '',
        e.location.district ?? '',
        ...e.sources.map((s) => `${s.title} ${s.publisher}`),
      ]
        .join(' ')
        .toLowerCase()
      if (!hay.includes(k)) return false
    }
  }
  return true
}

export function filterEvents(list: FoodSafetyEvent[], f: EventFilter): FoodSafetyEvent[] {
  return list.filter((e) => matchEvent(e, f))
}

export type SortKey = 'date_desc' | 'date_asc' | 'updated_desc' | 'severity_desc'

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'date_desc', label: '发生日期（新→旧）' },
  { value: 'date_asc', label: '发生日期（旧→新）' },
  { value: 'updated_desc', label: '最近更新' },
  { value: 'severity_desc', label: '官方分级（高→低）' },
]

export function sortEvents(list: FoodSafetyEvent[], key: SortKey): FoodSafetyEvent[] {
  const arr = [...list]
  // 按参考日期排序：只有年份的事件使用同年的首次报道日期，避免排在同年所有精确日期事件之后
  const refKey = (e: FoodSafetyEvent) => referenceDate(e).date
  const byDate = (a: FoodSafetyEvent, b: FoodSafetyEvent) => {
    const ka = refKey(a)
    const kb = refKey(b)
    return ka < kb ? -1 : ka > kb ? 1 : a.id < b.id ? -1 : 1
  }
  switch (key) {
    case 'date_asc':
      return arr.sort(byDate)
    case 'updated_desc':
      return arr.sort((a, b) => (a.lastUpdated < b.lastUpdated ? 1 : a.lastUpdated > b.lastUpdated ? -1 : -byDate(a, b)))
    case 'severity_desc':
      return arr.sort((a, b) => SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity] || -byDate(a, b))
    default:
      return arr.sort((a, b) => -byDate(a, b))
  }
}

/** 将 URL query 转换为过滤条件（仅保留字符串值） */
export function filterFromQuery(q: Record<string, unknown>): EventFilter {
  const pick = (k: string) => (typeof q[k] === 'string' && q[k] ? (q[k] as string) : undefined)
  return {
    province: pick('province'),
    city: pick('city'),
    category: pick('category'),
    eventType: pick('type'),
    verification: pick('verification'),
    handling: pick('handling'),
    keyword: pick('q'),
  }
}
