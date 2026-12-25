#!/usr/bin/env node
// 生成新事件模板并追加到对应年份文件，自动分配下一个可用 ID。
// 用法：npm run new:event -- 2008
// 生成后请手动填写全部字段（不得编造），然后运行 npm run build:index 与 npm run validate:data。
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, readText, todayCST, writeJson } from './lib.mjs'

const year = Number(process.argv[2])
if (!Number.isInteger(year) || year < 1949 || year > 2100) {
  console.error('用法：npm run new:event -- <年份>，例如 npm run new:event -- 2008')
  process.exit(1)
}
const file = path.join(ROOT, 'public', 'data', 'events', `${year}.json`)
const data = fs.existsSync(file) ? JSON.parse(readText(file)) : { schemaVersion: 1, year, events: [] }
const max = data.events.reduce((m, e) => Math.max(m, Number(String(e.id).slice(-4)) || 0), 0)
const id = `CFSW-${year}-${String(max + 1).padStart(4, '0')}`

data.events.push({
  id,
  title: '待填写：事件名称',
  date: `${year}`,
  firstReportedDate: null,
  location: {
    province: '待填写：省级行政区全称，如 广东省',
    city: null,
    district: null,
    longitude: null,
    latitude: null,
    coordinateSystem: null,
    precision: 'province',
  },
  category: 'other',
  eventTypes: ['other'],
  severity: 'unknown',
  verificationStatus: 'media_reported',
  handlingStatus: 'unknown',
  summary: '待填写：用自己的话撰写简短摘要，不要复制新闻全文。',
  handling: { result: null, rectification: null },
  sources: [
    {
      type: 'news',
      title: '待填写：报道标题',
      publisher: '待填写：媒体名称',
      url: 'https://',
      publishedDate: null,
      accessedDate: todayCST(),
      archiveUrl: null,
    },
  ],
  timeline: [],
  lastUpdated: todayCST(),
})
writeJson(file, data)
console.log(`已在 ${path.relative(ROOT, file)} 中追加事件模板 ${id}。填写完成后运行：npm run build:index && npm run validate:data`)
