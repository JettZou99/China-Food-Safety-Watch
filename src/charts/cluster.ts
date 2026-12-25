// 地图标记聚合。
// - 有坐标（point / district 精度且填写了经纬度）的事件，按真实坐标绘制；
// - 仅有省级或城市级位置的事件，不生成虚假坐标，而是统一绘制在所属省份的区域代表点（底图质心），
//   并以空心样式区分。
// - 按当前缩放级别做网格聚合：缩放越大，网格越小，标记逐步展开。
import type { FoodSafetyEvent } from '@/types/event'

export interface Cluster {
  key: string
  coord: [number, number]
  events: FoodSafetyEvent[]
  precise: boolean
  label: string
}

export function plotPoint(e: FoodSafetyEvent, anchors: Map<string, [number, number]>): { coord: [number, number]; precise: boolean } | null {
  const { longitude, latitude, province } = e.location
  if (typeof longitude === 'number' && typeof latitude === 'number') return { coord: [longitude, latitude], precise: true }
  const a = anchors.get(province)
  return a ? { coord: a, precise: false } : null
}

export function clusterEvents(events: FoodSafetyEvent[], anchors: Map<string, [number, number]>, zoom: number): Cluster[] {
  const cell = 3.2 / Math.max(zoom, 0.5)
  const groups = new Map<string, { sum: [number, number]; events: FoodSafetyEvent[]; precise: boolean }>()
  for (const e of events) {
    const p = plotPoint(e, anchors)
    if (!p) continue
    // 区域级事件按省份聚合（同一代表点），具体地点按网格聚合
    const key = p.precise
      ? `p:${Math.floor(p.coord[0] / cell)}:${Math.floor(p.coord[1] / cell)}`
      : `r:${e.location.province}`
    let g = groups.get(key)
    if (!g) {
      g = { sum: [0, 0], events: [], precise: p.precise }
      groups.set(key, g)
    }
    g.sum[0] += p.coord[0]
    g.sum[1] += p.coord[1]
    g.events.push(e)
  }
  return [...groups.entries()].map(([key, g]) => {
    const n = g.events.length
    const places = [...new Set(g.events.map((e) => (g.precise ? e.location.city || e.location.province : e.location.province)))]
    return {
      key,
      coord: [g.sum[0] / n, g.sum[1] / n],
      events: g.events,
      precise: g.precise,
      label: places.slice(0, 3).join('、') + (places.length > 3 ? ` 等${places.length}地` : ''),
    }
  })
}
