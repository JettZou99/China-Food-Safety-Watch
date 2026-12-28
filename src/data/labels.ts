import type {
  HandlingStatus,
  LocationPrecision,
  Severity,
  SourceType,
  TimelineType,
  VerificationStatus,
} from '@/types/event'

export const VERIFICATION: Record<VerificationStatus, { label: string; tone: string; desc: string }> = {
  officially_confirmed: { label: '官方证实', tone: 'confirmed', desc: '有政府、监管或司法机关的公开通报证实' },
  official_investigating: { label: '官方已介入', tone: 'investigating', desc: '官方已介入调查或采取措施，但尚未公布事实认定结论' },
  media_reported: { label: '媒体报道', tone: 'reported', desc: '有可靠媒体公开报道，尚未见官方介入或通报' },
  disputed: { label: '存在争议', tone: 'disputed', desc: '各方说法不一或关键事实存疑' },
  refuted: { label: '已辟谣', tone: 'refuted', desc: '官方或权威机构已澄清为不实信息' },
}

export const HANDLING: Record<HandlingStatus, string> = {
  unknown: '处理情况未知',
  under_investigation: '调查中',
  penalized: '已行政处罚',
  judicial: '已移送司法 / 已判决',
  rectifying: '整改中',
  closed: '已结案',
}

export const SEVERITY: Record<Severity, string> = {
  general: '一般（Ⅳ级）',
  larger: '较大（Ⅲ级）',
  major: '重大（Ⅱ级）',
  especially_major: '特别重大（Ⅰ级）',
  unknown: '未见官方分级',
}

export const PRECISION: Record<LocationPrecision, string> = {
  province: '省级',
  city: '市级',
  district: '区县级',
  point: '具体地点',
}

export const SOURCE_TYPE: Record<SourceType, string> = {
  official: '官方通报',
  news: '新闻报道',
  other: '其他资料',
}

export const TIMELINE_TYPE: Record<TimelineType, string> = {
  occurrence: '事件发生',
  exposure: '公开报道',
  official_response: '官方回应',
  investigation: '调查',
  penalty: '行政处罚',
  judicial: '司法程序',
  rectification: '整改',
  follow_up: '后续进展',
  other: '其他',
}

export const SEVERITY_ORDER: Record<Severity, number> = {
  especially_major: 4,
  major: 3,
  larger: 2,
  general: 1,
  unknown: 0,
}
