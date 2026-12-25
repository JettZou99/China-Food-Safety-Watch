// 中国省级底图加载与注册。
// 底图来源：阿里云 DataV.GeoAtlas（https://datav.aliyun.com/portal/school/atlas/area_selector），
// 详见 docs/DATA_SOURCES.md 中的来源、许可与坐标系说明。
import { echarts } from './echarts'

export const MAP_NAME = 'china'

interface GeoFeature {
  properties: { name: string; adcode?: number | string; center?: [number, number]; centroid?: [number, number] }
}
interface GeoJson {
  type: 'FeatureCollection'
  features: GeoFeature[]
}

let promise: Promise<Map<string, [number, number]>> | null = null

/** 加载并注册中国地图，返回 省名 → 区域代表点（质心）的映射 */
export function ensureChinaMap(): Promise<Map<string, [number, number]>> {
  if (!promise) {
    promise = fetch(`${import.meta.env.BASE_URL}geo/china.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`地图底图加载失败（HTTP ${r.status}）`)
        return r.json() as Promise<GeoJson>
      })
      .then((geo) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        echarts.registerMap(MAP_NAME, geo as any)
        const anchors = new Map<string, [number, number]>()
        for (const f of geo.features) {
          const p = f.properties
          const pt = p.centroid ?? p.center
          if (p.name && pt) anchors.set(p.name, pt)
        }
        return anchors
      })
      .catch((err) => {
        promise = null
        throw err
      })
  }
  return promise
}
