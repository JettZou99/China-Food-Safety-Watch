import type { EventLocation } from '@/types/event'

/** 格式化宽松日期：2008-09-11 → 2008年9月11日；2008-09 → 2008年9月；2008 → 2008年 */
export function formatDate(d: string | null | undefined): string {
  if (!d) return '未知'
  const [y, m, day] = d.split('-')
  if (day) return `${y}年${Number(m)}月${Number(day)}日`
  if (m) return `${y}年${Number(m)}月`
  return `${y}年`
}

export function formatLocation(loc: EventLocation): string {
  const parts = [loc.province]
  if (loc.city && loc.city !== loc.province) parts.push(loc.city)
  if (loc.district) parts.push(loc.district)
  return parts.join(' · ')
}
