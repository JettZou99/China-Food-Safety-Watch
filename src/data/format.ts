import type { EventLocation } from '@/types/event'

/** 格式化宽松日期：2008-09-11 → 2008年9月11日；2008-09 → 2008年9月；2008 → 2008年 */
export function formatDate(d: string | null | undefined): string {
  if (!d) return '未知'
  const [y, m, day] = d.split('-')
  if (day) return `${y}年${Number(m)}月${Number(day)}日`
  if (m) return `${y}年${Number(m)}月`
  return `${y}年`
}

interface DatedEvent {
  date: string
  firstReportedDate?: string | null
}

/**
 * 用于排序和列表展示的“参考日期”：
 * 发生日期精确到月或日时直接使用；只有年份时，若首次报道日期在同一年且更精确，则用首次报道日期。
 */
export function referenceDate(e: DatedEvent): { date: string; kind: 'occurred' | 'reported' } {
  if (e.date.length >= 7) return { date: e.date, kind: 'occurred' }
  const r = e.firstReportedDate
  if (r && r.length > e.date.length && r.startsWith(e.date)) return { date: r, kind: 'reported' }
  return { date: e.date, kind: 'occurred' }
}

/** 列表卡片统一显示到“月”：2026年8月；只有年份时显示首次报道月份并注明“曝光”，仍无月份则注明“月份不详” */
export function cardDate(e: DatedEvent): { text: string; title: string } {
  const ref = referenceDate(e)
  const [y, m] = ref.date.split('-')
  const occurred = `发生日期：${formatDate(e.date)}`
  const reported = e.firstReportedDate ? `；首次报道：${formatDate(e.firstReportedDate)}` : ''
  if (!m) return { text: `${y}年 · 月份不详`, title: occurred + reported }
  return { text: `${y}年${Number(m)}月${ref.kind === 'reported' ? ' 曝光' : ''}`, title: occurred + reported }
}

export function formatLocation(loc: EventLocation): string {
  const parts = [loc.province]
  if (loc.city && loc.city !== loc.province) parts.push(loc.city)
  if (loc.district) parts.push(loc.district)
  return parts.join(' · ')
}
