// 与 schemas/*.schema.json 保持一致的 TypeScript 类型定义

export type DatasetId = 'official' | 'demo'

/** YYYY | YYYY-MM | YYYY-MM-DD */
export type LooseDate = string

export type Severity = 'general' | 'larger' | 'major' | 'especially_major' | 'unknown'
export type VerificationStatus = 'officially_confirmed' | 'official_investigating' | 'media_reported' | 'disputed' | 'refuted'
export type HandlingStatus = 'unknown' | 'under_investigation' | 'penalized' | 'judicial' | 'rectifying' | 'closed'
export type LocationPrecision = 'province' | 'city' | 'district' | 'point'
export type CoordinateSystem = 'WGS84' | 'GCJ02' | 'BD09'
export type SourceType = 'official' | 'news' | 'other'
export type TimelineType =
  | 'occurrence'
  | 'exposure'
  | 'official_response'
  | 'investigation'
  | 'penalty'
  | 'judicial'
  | 'rectification'
  | 'follow_up'
  | 'other'

export interface EventLocation {
  province: string
  city: string | null
  district: string | null
  longitude: number | null
  latitude: number | null
  coordinateSystem: CoordinateSystem | null
  precision: LocationPrecision
  note?: string | null
}

export interface EventSource {
  type: SourceType
  title: string
  publisher: string
  url: string
  publishedDate?: LooseDate | null
  accessedDate?: LooseDate | null
  archiveUrl?: string | null
  /** 该新闻报道转述的官方通报发布机构 */
  officialIssuer?: string | null
  note?: string | null
}

export interface TimelineItem {
  date: LooseDate
  type: TimelineType
  description: string
  sources?: number[]
}

/** distribution：产品流向地；origin：原料/问题产品来源地；affected：其他涉及地区 */
export type ImpactRelation = 'distribution' | 'origin' | 'affected'

export interface ImpactArea {
  province: string
  city?: string | null
  relation: ImpactRelation
  sources: number[]
  note?: string | null
}

export interface FoodSafetyEvent {
  id: string
  demo?: boolean
  title: string
  date: LooseDate
  firstReportedDate?: LooseDate | null
  location: EventLocation
  category: string
  eventTypes: string[]
  severity: Severity
  verificationStatus: VerificationStatus
  handlingStatus: HandlingStatus
  summary: string
  handling?: { result?: string | null; rectification?: string | null }
  sources: EventSource[]
  timeline: TimelineItem[]
  relatedEvents?: string[]
  notDuplicateOf?: string[]
  /** 事发地以外的影响地区，不计入“各省事件数” */
  impactAreas?: ImpactArea[]
  /** 来源表明影响范围为全国 */
  nationwide?: boolean
  lastUpdated: string
}

export interface YearEventFile {
  schemaVersion: 1
  year: number
  events: FoodSafetyEvent[]
}

export interface YearIndexEntry {
  year: number
  file: string
  count: number
  lastUpdated: string | null
  provinces: Record<string, number>
  categories: Record<string, number>
}

export interface DataIndex {
  schemaVersion: 1
  dataset: DatasetId
  lastUpdated: string | null
  totalEvents: number
  years: YearIndexEntry[]
}

export interface DictItem {
  id: string
  name: string
  description?: string
}

export interface CategoriesFile {
  schemaVersion: 1
  categories: DictItem[]
  eventTypes: DictItem[]
}

export interface Province {
  code: string
  name: string
  shortName: string
}

export interface RegionsFile {
  schemaVersion: 1
  provinces: Province[]
}

/** 年份选择：具体年份或全部 */
export type YearSelection = number | 'all'

export interface EventFilter {
  province?: string
  city?: string
  category?: string
  eventType?: string
  verification?: string
  handling?: string
  keyword?: string
}
