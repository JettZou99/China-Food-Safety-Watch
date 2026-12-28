// 食品安全事件数据校验器。由 validate-data.mjs（CLI / CI）与 test-validator.mjs（自测）调用。
//
// 检查项：
//  1. JSON 格式合法              6. 经纬度在合理范围（并符合位置精度规则）
//  2. JSON Schema 校验           7. 分类 / 事件类型 / 省份属于预设枚举
//  3. 事件 ID 唯一               8. 必要的信息来源（官方证实需有官方来源）
//  4. 日期格式与日历有效性        9. data-index.json 与实际数据一致
//  5. URL 格式合法              10. 疑似重复事件
//
// 自动校验只检查结构与一致性，不能替代人工核实。
import fs from 'node:fs'
import path from 'node:path'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { ROOT, computeIndex, getDatasets, listYearFiles, readText, todayCST } from './lib.mjs'

// 中国陆地及海域大致范围（含南海诸岛），用于排除明显错误的坐标
export const CHINA_BOUNDS = { minLon: 73, maxLon: 136, minLat: 3, maxLat: 54 }

const DATE_RE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/

/** 校验宽松日期（YYYY / YYYY-MM / YYYY-MM-DD）的日历有效性 */
export function checkLooseDate(value) {
  if (typeof value !== 'string') return '不是字符串'
  const m = DATE_RE.exec(value)
  if (!m) return `日期格式应为 YYYY、YYYY-MM 或 YYYY-MM-DD，实际为 "${value}"`
  const y = Number(m[1])
  if (y < 1949 || y > 2100) return `年份 ${y} 超出合理范围`
  if (m[2]) {
    const mo = Number(m[2])
    if (mo < 1 || mo > 12) return `月份 ${m[2]} 无效`
    if (m[3]) {
      const d = Number(m[3])
      const days = new Date(Date.UTC(y, mo, 0)).getUTCDate()
      if (d < 1 || d > days) return `日期 ${value} 不存在`
    }
  }
  return null
}

/** 比较宽松日期：仅比较双方共有的精度部分 */
function looseCompare(a, b) {
  const len = Math.min(a.length, b.length)
  return a.slice(0, len) < b.slice(0, len) ? -1 : a.slice(0, len) > b.slice(0, len) ? 1 : 0
}

function isHttpUrl(value) {
  try {
    const u = new URL(value)
    return (u.protocol === 'http:' || u.protocol === 'https:') && !!u.hostname && u.hostname.includes('.')
  } catch {
    return false
  }
}

export function normalizeUrl(value) {
  try {
    const u = new URL(value)
    u.hash = ''
    for (const k of [...u.searchParams.keys()]) {
      if (/^utm_|^spm$|^from$/i.test(k)) u.searchParams.delete(k)
    }
    return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/$/, '')}${u.search}`.toLowerCase()
  } catch {
    return String(value)
  }
}

function normalizeTitle(t) {
  return String(t)
    .replace(/【DEMO】|\[DEMO\]/gi, '')
    .replace(/[\s\p{P}\p{S}]/gu, '')
    .toLowerCase()
}

/** 中文友好的二元组 Jaccard 相似度 */
export function titleSimilarity(a, b) {
  const grams = (s) => {
    const n = normalizeTitle(s)
    const set = new Set()
    for (let i = 0; i < n.length - 1; i++) set.add(n.slice(i, i + 2))
    if (n.length === 1) set.add(n)
    return set
  }
  const A = grams(a)
  const B = grams(b)
  if (A.size === 0 || B.size === 0) return 0
  let inter = 0
  for (const g of A) if (B.has(g)) inter++
  return inter / (A.size + B.size - inter)
}

function dayDiff(a, b) {
  const pad = (s) => (s.length === 4 ? `${s}-07-01` : s.length === 7 ? `${s}-15` : s)
  return Math.abs(Date.parse(pad(a)) - Date.parse(pad(b))) / 86400000
}

function stableStringify(v) {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`
  if (v && typeof v === 'object') {
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(v[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(v)
}

function createAjv() {
  const ajv = new Ajv2020({ allErrors: true, strict: true, allowUnionTypes: true })
  addFormats(ajv)
  const schemaDir = path.join(ROOT, 'schemas')
  for (const f of ['event.schema.json', 'year-file.schema.json', 'data-index.schema.json']) {
    ajv.addSchema(JSON.parse(readText(path.join(schemaDir, f))), f)
  }
  return ajv
}

function formatAjvErrors(errors) {
  return (errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message}${e.params?.allowedValues ? `：${e.params.allowedValues.join(', ')}` : ''}`)
}

/**
 * 执行全部校验
 * @param {{dataRoot?: string, today?: string}} [opts]
 * @returns {{errors: Issue[], warnings: Issue[], stats: object}}
 * @typedef {{file: string, message: string, eventId?: string}} Issue
 */
export function validateAll(opts = {}) {
  const dataRoot = opts.dataRoot ?? path.join(ROOT, 'public', 'data')
  const today = opts.today ?? todayCST()
  const errors = []
  const warnings = []
  const rel = (f) => path.relative(opts.dataRoot ? path.dirname(dataRoot) : ROOT, f).replace(/\\/g, '/')
  const err = (file, message, eventId) => errors.push({ file: rel(file), message, eventId })
  const warn = (file, message, eventId) => warnings.push({ file: rel(file), message, eventId })

  const parse = (file) => {
    try {
      return { ok: true, data: JSON.parse(readText(file)) }
    } catch (e) {
      err(file, `[1 JSON 格式] 无法解析：${e.message}`)
      return { ok: false }
    }
  }

  const ajv = createAjv()
  const validateYear = ajv.getSchema('year-file.schema.json')
  const validateIndex = ajv.getSchema('data-index.schema.json')

  // ---- 字典 ----
  const categoriesFile = path.join(dataRoot, 'categories.json')
  const regionsFile = path.join(dataRoot, 'regions.json')
  const cat = parse(categoriesFile)
  const reg = parse(regionsFile)
  const categoryIds = new Set()
  const eventTypeIds = new Set()
  const provinceNames = new Set()
  if (cat.ok) {
    for (const key of ['categories', 'eventTypes']) {
      const list = cat.data[key]
      if (!Array.isArray(list)) {
        err(categoriesFile, `缺少数组字段 ${key}`)
        continue
      }
      const target = key === 'categories' ? categoryIds : eventTypeIds
      for (const item of list) {
        if (!item?.id || !item?.name) err(categoriesFile, `${key} 中存在缺少 id/name 的条目`)
        else if (target.has(item.id)) err(categoriesFile, `${key} 中 id "${item.id}" 重复`)
        else target.add(item.id)
      }
    }
  }
  if (reg.ok) {
    if (!Array.isArray(reg.data.provinces)) err(regionsFile, '缺少数组字段 provinces')
    else for (const p of reg.data.provinces) provinceNames.add(p.name)
  }

  const allIds = new Map() // id -> file
  const stats = { datasets: {} }

  for (const ds of getDatasets(dataRoot)) {
    if (!fs.existsSync(ds.dir)) continue
    const yearFiles = []
    const events = [] // {e, file}
    for (const yf of listYearFiles(ds.dir)) {
      const res = parse(yf.file)
      if (!res.ok) continue
      yearFiles.push({ ...yf, data: res.data })
      if (!validateYear(res.data)) {
        for (const m of formatAjvErrors(validateYear.errors)) err(yf.file, `[2 Schema] ${m}`)
      }
      if (res.data?.year !== yf.year) err(yf.file, `文件内 year=${res.data?.year} 与文件名年份 ${yf.year} 不一致`)
      for (const e of Array.isArray(res.data?.events) ? res.data.events : []) {
        if (e && typeof e === 'object') events.push({ e, file: yf.file, year: yf.year })
      }
    }

    // ---- 逐条事件的语义校验 ----
    for (const { e, file, year } of events) {
      const id = typeof e.id === 'string' ? e.id : '(无 ID)'
      const E = (m) => err(file, m, id)
      const W = (m) => warn(file, m, id)

      // 3. ID
      if (typeof e.id === 'string') {
        if (allIds.has(e.id)) E(`[3 ID 重复] 与 ${allIds.get(e.id)} 中的事件 ID 重复`)
        else allIds.set(e.id, rel(file))
        const m = /^(CFSW|DEMO)-(\d{4})-\d{4}$/.exec(e.id)
        if (m) {
          if (m[1] !== ds.idPrefix) E(`[3 ID] ${ds.id} 数据集的 ID 前缀必须为 ${ds.idPrefix}`)
          if (Number(m[2]) !== year) E(`[3 ID] ID 中的年份 ${m[2]} 与所在文件年份 ${year} 不一致`)
        }
      }

      // DEMO 隔离
      if (ds.id === 'demo' && e.demo !== true) E('DEMO 数据集中的事件必须设置 "demo": true')
      if (ds.id === 'official' && e.demo === true) E('正式数据中不得包含 DEMO 事件（demo: true）')
      if (ds.id === 'demo' && typeof e.title === 'string' && !e.title.startsWith('【DEMO】')) {
        E('DEMO 事件标题必须以 "【DEMO】" 开头')
      }

      // 4. 日期
      if (typeof e.date === 'string') {
        const de = checkLooseDate(e.date)
        if (de) E(`[4 日期] date：${de}`)
        else {
          if (Number(e.date.slice(0, 4)) !== year) E(`[4 日期] 发生日期 ${e.date} 与文件年份 ${year} 不一致`)
          if (looseCompare(e.date, today) > 0) E(`[4 日期] 发生日期 ${e.date} 晚于今天 ${today}`)
        }
      }
      if (typeof e.firstReportedDate === 'string') {
        const de = checkLooseDate(e.firstReportedDate)
        if (de) E(`[4 日期] firstReportedDate：${de}`)
        else if (typeof e.date === 'string' && !checkLooseDate(e.date) && looseCompare(e.firstReportedDate, e.date) < 0) {
          W(`首次报道日期 ${e.firstReportedDate} 早于发生日期 ${e.date}，请确认`)
        }
      }
      if (typeof e.lastUpdated === 'string') {
        const de = checkLooseDate(e.lastUpdated)
        if (de) E(`[4 日期] lastUpdated：${de}`)
        else if (e.lastUpdated > today) E(`[4 日期] lastUpdated ${e.lastUpdated} 晚于今天 ${today}`)
      }

      // 6. 位置与坐标
      const loc = e.location
      if (loc && typeof loc === 'object') {
        if (provinceNames.size && loc.province && !provinceNames.has(loc.province)) {
          E(`[7 枚举] 省份 "${loc.province}" 不在 regions.json 中（需使用全称，如 "广东省"）`)
        }
        const hasLon = typeof loc.longitude === 'number'
        const hasLat = typeof loc.latitude === 'number'
        if (hasLon !== hasLat) E('[6 坐标] 经度与纬度必须同时填写或同时为 null')
        if (hasLon && hasLat) {
          const { minLon, maxLon, minLat, maxLat } = CHINA_BOUNDS
          if (loc.longitude < minLon || loc.longitude > maxLon || loc.latitude < minLat || loc.latitude > maxLat) {
            E(`[6 坐标] (${loc.longitude}, ${loc.latitude}) 超出中国范围 经度 ${minLon}~${maxLon}、纬度 ${minLat}~${maxLat}`)
          }
          if (!loc.coordinateSystem) E('[6 坐标] 填写了坐标时必须注明 coordinateSystem（WGS84 / GCJ02 / BD09）')
          if (loc.precision === 'province' || loc.precision === 'city') {
            E(`[6 坐标] 位置精度为 ${loc.precision} 时不得填写坐标（禁止人为生成精确坐标）`)
          }
        } else {
          if (loc.coordinateSystem) E('[6 坐标] 未填写坐标时 coordinateSystem 应为 null')
          if (loc.precision === 'point') E('[6 坐标] 位置精度为 point 时必须填写经纬度')
        }
        if (loc.precision === 'city' && !loc.city) E('[6 位置] 位置精度为 city 时必须填写 city')
        if (loc.precision === 'district' && !loc.district) E('[6 位置] 位置精度为 district 时必须填写 district')
      }

      // 7. 分类
      if (categoryIds.size && typeof e.category === 'string' && !categoryIds.has(e.category)) {
        E(`[7 枚举] 食品类别 "${e.category}" 未在 categories.json 中定义`)
      }
      if (eventTypeIds.size && Array.isArray(e.eventTypes)) {
        for (const t of e.eventTypes) if (!eventTypeIds.has(t)) E(`[7 枚举] 事件类型 "${t}" 未在 categories.json 中定义`)
      }

      // 5 & 8. 来源
      const sources = Array.isArray(e.sources) ? e.sources : []
      if (sources.length === 0) E('[8 来源] 每条正式事件至少需要一个可核验的信息来源')
      sources.forEach((s, i) => {
        if (!s || typeof s !== 'object') return
        if (typeof s.url === 'string' && !isHttpUrl(s.url)) E(`[5 URL] sources[${i}].url 不是合法的 http(s) 网址：${s.url}`)
        if (typeof s.archiveUrl === 'string' && !isHttpUrl(s.archiveUrl)) {
          E(`[5 URL] sources[${i}].archiveUrl 不是合法的 http(s) 网址：${s.archiveUrl}`)
        }
        for (const k of ['publishedDate', 'accessedDate']) {
          if (typeof s[k] === 'string') {
            const de = checkLooseDate(s[k])
            if (de) E(`[4 日期] sources[${i}].${k}：${de}`)
          }
        }
        if (ds.id === 'official' && typeof s.url === 'string' && /(^|\.)example\.(com|org|net)$/i.test(safeHost(s.url))) {
          E(`[5 URL] 正式数据不得使用示例域名：${s.url}`)
        }
      })
      const seenUrls = new Set()
      sources.forEach((s, i) => {
        if (typeof s?.url !== 'string') return
        const n = normalizeUrl(s.url)
        if (seenUrls.has(n)) E(`[8 来源] sources[${i}] 与前面的来源链接重复`)
        seenUrls.add(n)
      })
      sources.forEach((s, i) => {
        if (s?.officialIssuer && s.type !== 'news') E(`[8 来源] sources[${i}].officialIssuer 只能用于 type 为 news 的来源`)
      })
      if (e.verificationStatus === 'officially_confirmed' && !sources.some((s) => s?.type === 'official')) {
        if (sources.some((s) => s?.type === 'news' && s.officialIssuer)) {
          W('核实状态为 "官方证实"，目前仅有转述官方通报的新闻报道，建议补充官方原始发布链接')
        } else {
          E('[8 来源] 核实状态为 "官方证实" 时，必须至少包含一条官方来源（type: official），或注明 officialIssuer 的权威媒体转述报道')
        }
      }
      // 核实状态与时间线一致性：官方环节类型
      const OFFICIAL_STEPS = ['official_response', 'investigation', 'penalty', 'judicial']
      const officialSteps = (Array.isArray(e.timeline) ? e.timeline : []).filter((t) => OFFICIAL_STEPS.includes(t?.type))
      if (e.verificationStatus === 'media_reported' && officialSteps.length > 0) {
        E('[8 状态] 核实状态为 "媒体报道"（尚未见官方介入），但时间线含官方环节；请改为 official_investigating 或 officially_confirmed')
      }
      if (e.verificationStatus === 'official_investigating' && officialSteps.length === 0) {
        E('[8 状态] 核实状态为 "官方已介入" 时，时间线必须包含至少一个官方环节（官方回应 / 调查 / 处罚 / 司法）')
      }
      if (e.verificationStatus === 'refuted' && !sources.some((s) => s?.type === 'official')) {
        W('核实状态为 "已辟谣"，建议附上官方辟谣来源')
      }

      // 影响地区
      if (Array.isArray(e.impactAreas)) {
        const seen = new Set()
        e.impactAreas.forEach((a, i) => {
          if (!a || typeof a !== 'object') return
          if (provinceNames.size && a.province && !provinceNames.has(a.province)) {
            E(`[7 枚举] impactAreas[${i}].province "${a.province}" 不在 regions.json 中（需使用全称）`)
          }
          for (const ref of Array.isArray(a.sources) ? a.sources : []) {
            if (typeof ref === 'number' && (ref < 0 || ref >= sources.length)) {
              E(`[8 来源] impactAreas[${i}].sources 引用了不存在的来源下标 ${ref}`)
            }
          }
          const key = `${a.relation}|${a.province}|${a.city ?? ''}`
          if (seen.has(key)) E(`impactAreas[${i}] 与前面的条目重复（${a.province}${a.city ?? ''}，${a.relation}）`)
          seen.add(key)
          if (loc && a.province === loc.province && (a.city ?? null) === (loc.city ?? null)) {
            E(`impactAreas[${i}] 与事发地相同，无需重复记录`)
          }
        })
      }

      // 时间线
      if (Array.isArray(e.timeline)) {
        e.timeline.forEach((t, i) => {
          if (typeof t?.date === 'string') {
            const de = checkLooseDate(t.date)
            if (de) E(`[4 日期] timeline[${i}].date：${de}`)
            else if (looseCompare(t.date, today) > 0) E(`[4 日期] timeline[${i}].date ${t.date} 晚于今天`)
          }
          for (const ref of Array.isArray(t?.sources) ? t.sources : []) {
            if (typeof ref === 'number' && (ref < 0 || ref >= sources.length)) {
              E(`timeline[${i}].sources 引用了不存在的来源下标 ${ref}`)
            }
          }
        })
      }
    }

    // 关联事件引用检查（同数据集内）
    const idsInDataset = new Set(events.map(({ e }) => e.id))
    for (const { e, file } of events) {
      for (const key of ['relatedEvents', 'notDuplicateOf']) {
        for (const ref of Array.isArray(e[key]) ? e[key] : []) {
          if (ref === e.id) err(file, `${key} 不能引用自身`, e.id)
          else if (!idsInDataset.has(ref)) warn(file, `${key} 引用的事件 ${ref} 不存在`, e.id)
        }
      }
    }

    // 10. 疑似重复事件
    const exempt = (a, b) =>
      (Array.isArray(a.notDuplicateOf) && a.notDuplicateOf.includes(b.id)) ||
      (Array.isArray(b.notDuplicateOf) && b.notDuplicateOf.includes(a.id))
    const urlOwner = new Map()
    for (const { e, file } of events) {
      for (const s of Array.isArray(e.sources) ? e.sources : []) {
        if (typeof s?.url !== 'string') continue
        const n = normalizeUrl(s.url)
        const prev = urlOwner.get(n)
        if (prev && prev.e.id !== e.id && !exempt(prev.e, e)) {
          err(
            file,
            `[10 疑似重复] 来源链接 ${s.url} 同时被 ${prev.e.id} 引用。同一报道通常对应同一事件，请合并；若确为不同事件，请在 notDuplicateOf 中声明`,
            e.id,
          )
        } else if (!prev) urlOwner.set(n, { e, file })
      }
    }
    for (let i = 0; i < events.length; i++) {
      for (let j = i + 1; j < events.length; j++) {
        const a = events[i].e
        const b = events[j].e
        if (typeof a.title !== 'string' || typeof b.title !== 'string' || exempt(a, b)) continue
        if (typeof a.date !== 'string' || typeof b.date !== 'string' || checkLooseDate(a.date) || checkLooseDate(b.date)) continue
        const days = dayDiff(a.date, b.date)
        if (days > 120) continue
        const sim = titleSimilarity(a.title, b.title)
        const sameProvince = a.location?.province === b.location?.province
        if (normalizeTitle(a.title) === normalizeTitle(b.title) || (sim >= 0.8 && sameProvince && days <= 30)) {
          err(events[j].file, `[10 疑似重复] 与 ${a.id}「${a.title}」高度相似（相似度 ${sim.toFixed(2)}）。如确认不是重复，请在 notDuplicateOf 中声明`, b.id)
        } else if (sim >= 0.5 && sameProvince) {
          warn(events[j].file, `[10 疑似重复] 与 ${a.id}「${a.title}」可能重复（相似度 ${sim.toFixed(2)}），请人工确认`, b.id)
        }
      }
    }

    // 9. data-index.json 一致性
    const indexFile = path.join(ds.dir, 'data-index.json')
    if (!fs.existsSync(indexFile)) {
      err(indexFile, '[9 索引] 缺少 data-index.json，请运行 npm run build:index')
    } else {
      const res = parse(indexFile)
      if (res.ok) {
        if (!validateIndex(res.data)) {
          for (const m of formatAjvErrors(validateIndex.errors)) err(indexFile, `[2 Schema] ${m}`)
        }
        const expected = computeIndex(ds.id, yearFiles)
        if (stableStringify(expected) !== stableStringify(res.data)) {
          const diffs = []
          if (res.data?.totalEvents !== expected.totalEvents) diffs.push(`totalEvents 应为 ${expected.totalEvents}`)
          if (res.data?.lastUpdated !== expected.lastUpdated) diffs.push(`lastUpdated 应为 ${expected.lastUpdated}`)
          const actualYears = new Map((res.data?.years ?? []).map((y) => [y.year, y]))
          for (const y of expected.years) {
            const a = actualYears.get(y.year)
            if (!a) diffs.push(`缺少 ${y.year} 年条目`)
            else if (stableStringify(a) !== stableStringify(y)) diffs.push(`${y.year} 年条目不一致（count 应为 ${y.count}）`)
            actualYears.delete(y.year)
          }
          for (const y of actualYears.keys()) diffs.push(`多余的 ${y} 年条目（无对应文件）`)
          err(indexFile, `[9 索引] data-index.json 与实际数据不一致：${diffs.join('；') || '字段内容不同'}。请运行 npm run build:index`)
        }
      }
    }

    stats.datasets[ds.id] = { files: yearFiles.length, events: events.length }
  }

  return { errors, warnings, stats }
}

function safeHost(u) {
  try {
    return new URL(u).hostname
  } catch {
    return ''
  }
}
