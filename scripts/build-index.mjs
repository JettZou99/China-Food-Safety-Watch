#!/usr/bin/env node
// 根据 events/*.json 重新生成 data-index.json（正式数据与 DEMO 数据分别生成）。
// 用法：npm run build:index
import fs from 'node:fs'
import path from 'node:path'
import { computeIndex, getDatasets, listYearFiles, readText, writeJson, ROOT } from './lib.mjs'

let failed = false
for (const ds of getDatasets()) {
  if (!fs.existsSync(ds.dir)) continue
  const yearFiles = []
  for (const yf of listYearFiles(ds.dir)) {
    try {
      yearFiles.push({ ...yf, data: JSON.parse(readText(yf.file)) })
    } catch (err) {
      console.error(`✖ 无法解析 ${path.relative(ROOT, yf.file)}：${err.message}`)
      failed = true
    }
  }
  if (failed) continue
  const index = computeIndex(ds.id, yearFiles)
  const out = path.join(ds.dir, 'data-index.json')
  writeJson(out, index)
  console.log(`✔ ${path.relative(ROOT, out)}：${index.years.length} 个年份文件，${index.totalEvents} 条事件`)
}
process.exit(failed ? 1 : 0)
