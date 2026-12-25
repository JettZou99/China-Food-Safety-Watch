// 数据脚本共享工具（纯 Node.js，无第三方依赖）
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** 数据集定义：正式数据与 DEMO 示例数据物理隔离，互不混入统计。 */
export function getDatasets(dataRoot = path.join(ROOT, 'public', 'data')) {
  return [
    { id: 'official', dir: dataRoot, idPrefix: 'CFSW' },
    { id: 'demo', dir: path.join(dataRoot, 'demo'), idPrefix: 'DEMO' },
  ]
}

export function readText(file) {
  return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
}

export function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8')
}

/** 列出某数据集下的年份文件（按年份升序） */
export function listYearFiles(datasetDir) {
  const dir = path.join(datasetDir, 'events')
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((f) => /^\d{4}\.json$/.test(f))
    .sort()
    .map((f) => ({ year: Number(f.slice(0, 4)), file: path.join(dir, f), rel: `events/${f}` }))
}

function maxDate(a, b) {
  if (!a) return b ?? null
  if (!b) return a
  return a > b ? a : b
}

function sortKeys(obj) {
  return Object.fromEntries(Object.entries(obj).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
}

/**
 * 根据年份文件内容计算 data-index.json。
 * @param {string} datasetId
 * @param {{year:number, rel:string, data:{events:any[]}}[]} yearFiles
 */
export function computeIndex(datasetId, yearFiles) {
  let lastUpdated = null
  let total = 0
  const years = yearFiles.map(({ year, rel, data }) => {
    const events = Array.isArray(data?.events) ? data.events : []
    const provinces = {}
    const categories = {}
    let yearUpdated = null
    for (const e of events) {
      const p = e?.location?.province
      if (p) provinces[p] = (provinces[p] ?? 0) + 1
      if (e?.category) categories[e.category] = (categories[e.category] ?? 0) + 1
      yearUpdated = maxDate(yearUpdated, e?.lastUpdated ?? null)
    }
    total += events.length
    lastUpdated = maxDate(lastUpdated, yearUpdated)
    return {
      year,
      file: rel,
      count: events.length,
      lastUpdated: yearUpdated,
      provinces: sortKeys(provinces),
      categories: sortKeys(categories),
    }
  })
  return { schemaVersion: 1, dataset: datasetId, lastUpdated, totalEvents: total, years }
}

/** 今天的日期（北京时间）YYYY-MM-DD */
export function todayCST() {
  const d = new Date(Date.now() + 8 * 3600 * 1000)
  return d.toISOString().slice(0, 10)
}
