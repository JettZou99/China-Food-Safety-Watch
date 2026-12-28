// 事件影响范围飞线。
// - 起点为事件在地图上的绘制点（具体坐标或省份代表点），终点为影响地所在省份的代表点；
// - origin（来源地）方向相反：来源地 → 事发地；
// - 影响地与事发地同省时不画线（线长为 0），只高亮省份；
// - 影响地只有省/市级位置，终点一律使用省份代表点，不生成虚假坐标。
import type { FoodSafetyEvent, ImpactArea, ImpactRelation } from '@/types/event'
import { plotPoint } from './cluster'

export interface FlowLine {
  coords: [[number, number], [number, number]]
  event: FoodSafetyEvent
  area: ImpactArea
}

export interface FlowResult {
  lines: FlowLine[]
  /** 影响地省份 → 关系类型（同一省份多种关系时取第一个） */
  provinces: Map<string, ImpactRelation>
  /** 影响范围为全国的事件 */
  nationwide: FoodSafetyEvent[]
}

export function buildFlows(events: FoodSafetyEvent[], anchors: Map<string, [number, number]>): FlowResult {
  const lines: FlowLine[] = []
  const provinces = new Map<string, ImpactRelation>()
  const nationwide: FoodSafetyEvent[] = []
  for (const e of events) {
    if (e.nationwide) nationwide.push(e)
    const areas = e.impactAreas ?? []
    if (!areas.length) continue
    const from = plotPoint(e, anchors)?.coord
    for (const a of areas) {
      if (!provinces.has(a.province)) provinces.set(a.province, a.relation)
      if (a.province === e.location.province) continue
      const to = anchors.get(a.province)
      if (!from || !to) continue
      lines.push({ coords: a.relation === 'origin' ? [to, from] : [from, to], event: e, area: a })
    }
  }
  return { lines, provinces, nationwide }
}

export function hasImpact(e: FoodSafetyEvent): boolean {
  return !!e.nationwide || (e.impactAreas?.length ?? 0) > 0
}
