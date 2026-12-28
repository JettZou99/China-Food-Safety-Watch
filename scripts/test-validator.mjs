#!/usr/bin/env node
// 校验器自测：构造包含各类错误的临时数据集，断言校验器能逐项发现问题。
// 用法：npm test
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import { ROOT, computeIndex, writeJson } from './lib.mjs'
import { validateAll, titleSimilarity, checkLooseDate } from './validator.mjs'

const realData = path.join(ROOT, 'public', 'data')

function baseEvent(overrides = {}) {
  return {
    id: 'CFSW-2020-0001',
    title: '测试事件标题示例',
    date: '2020-05-01',
    firstReportedDate: null,
    location: {
      province: '广东省',
      city: '广州市',
      district: null,
      longitude: null,
      latitude: null,
      coordinateSystem: null,
      precision: 'city',
    },
    category: 'dairy',
    eventTypes: ['microbial'],
    severity: 'unknown',
    verificationStatus: 'media_reported',
    handlingStatus: 'unknown',
    summary: '这是一条用于校验器自测的事件摘要。',
    sources: [{ type: 'news', title: '测试报道', publisher: '测试媒体', url: 'https://news.test-site.cn/a/1' }],
    timeline: [],
    lastUpdated: '2024-01-01',
    ...overrides,
  }
}

/** 在临时目录中构建数据集并运行校验 */
function run(events, { rawFiles = {}, fixIndex = true, today = '2025-01-01' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cfsw-'))
  const dataRoot = path.join(dir, 'data')
  fs.mkdirSync(path.join(dataRoot, 'events'), { recursive: true })
  fs.copyFileSync(path.join(realData, 'categories.json'), path.join(dataRoot, 'categories.json'))
  fs.copyFileSync(path.join(realData, 'regions.json'), path.join(dataRoot, 'regions.json'))
  const byYear = {}
  for (const e of events) (byYear[e.__year ?? Number(String(e.date).slice(0, 4))] ??= []).push(e)
  const yearFiles = []
  for (const [y, list] of Object.entries(byYear)) {
    const data = { schemaVersion: 1, year: Number(y), events: list.map(({ __year, ...rest }) => rest) }
    writeJson(path.join(dataRoot, 'events', `${y}.json`), data)
    yearFiles.push({ year: Number(y), rel: `events/${y}.json`, data })
  }
  for (const [rel, text] of Object.entries(rawFiles)) fs.writeFileSync(path.join(dataRoot, rel), text, 'utf8')
  if (fixIndex) writeJson(path.join(dataRoot, 'data-index.json'), computeIndex('official', yearFiles.sort((a, b) => a.year - b.year)))
  const res = validateAll({ dataRoot, today })
  fs.rmSync(dir, { recursive: true, force: true })
  return res
}

const has = (res, re) => res.errors.some((e) => re.test(e.message))
let passed = 0
function test(name, fn) {
  try {
    fn()
    passed++
    console.log(`✔ ${name}`)
  } catch (err) {
    console.error(`✖ ${name}\n  ${err.message}`)
    process.exitCode = 1
  }
}

test('合法数据通过校验', () => {
  const res = run([baseEvent()])
  assert.deepEqual(res.errors, [])
})

test('1 JSON 格式错误', () => {
  const res = run([], { rawFiles: { 'events/2021.json': '{ "year": 2021, events: [' }, fixIndex: true })
  assert.ok(has(res, /\[1 JSON 格式\]/))
})

test('2 Schema：缺少必填字段 / 非法枚举', () => {
  const e = baseEvent({ verificationStatus: 'confirmed?' })
  delete e.summary
  const res = run([e])
  assert.ok(has(res, /\[2 Schema\].*summary/))
  assert.ok(has(res, /\[2 Schema\].*verificationStatus|allowed values/))
})

test('3 事件 ID 重复', () => {
  const res = run([baseEvent(), baseEvent({ title: '另一条完全不同的事件', sources: [{ type: 'news', title: 'x报道', publisher: '某媒体', url: 'https://b.test-site.cn/2' }] })])
  assert.ok(has(res, /\[3 ID 重复\]/))
})

test('3 ID 年份与文件年份不一致', () => {
  const res = run([baseEvent({ id: 'CFSW-2019-0001' })])
  assert.ok(has(res, /\[3 ID\].*不一致/))
})

test('4 日期不存在 / 晚于今天', () => {
  assert.ok(checkLooseDate('2021-02-29'))
  assert.equal(checkLooseDate('2020-02-29'), null)
  const res = run([baseEvent({ date: '2020-02-30' })])
  assert.ok(has(res, /\[4 日期\].*不存在/))
  const res2 = run([baseEvent({ id: 'CFSW-2025-0001', date: '2025-06-01' })], { today: '2025-01-01' })
  assert.ok(has(res2, /\[4 日期\].*晚于今天/))
})

test('5 URL 格式非法', () => {
  const res = run([baseEvent({ sources: [{ type: 'news', title: '报道', publisher: '媒体', url: 'ftp://bad/url' }] })])
  assert.ok(has(res, /\[2 Schema\].*url|\[5 URL\]/))
  const res2 = run([baseEvent({ sources: [{ type: 'news', title: '报道', publisher: '媒体', url: 'https://example.com/x' }] })])
  assert.ok(has(res2, /\[5 URL\].*示例域名/))
})

test('6 经纬度超出范围 / 城市级位置不得填写坐标', () => {
  const loc = { province: '广东省', city: '广州市', district: null, longitude: 10, latitude: 23, coordinateSystem: 'WGS84', precision: 'point' }
  const res = run([baseEvent({ location: loc })])
  assert.ok(has(res, /\[6 坐标\].*超出中国范围/))
  const res2 = run([baseEvent({ location: { ...loc, longitude: 113.2, precision: 'city' } })])
  assert.ok(has(res2, /\[6 坐标\].*不得填写坐标/))
  const res3 = run([baseEvent({ location: { ...loc, longitude: null, latitude: null, coordinateSystem: null, precision: 'point' } })])
  assert.ok(has(res3, /\[6 坐标\].*必须填写经纬度/))
})

test('7 分类 / 事件类型 / 省份不在预设枚举中', () => {
  const res = run([baseEvent({ category: 'unknown_cat', eventTypes: ['made_up'], location: { ...baseEvent().location, province: '广东' } })])
  assert.ok(has(res, /\[7 枚举\].*食品类别/))
  assert.ok(has(res, /\[7 枚举\].*事件类型/))
  assert.ok(has(res, /\[7 枚举\].*省份/))
})

test('8 缺少来源 / 官方证实缺少官方来源', () => {
  const res = run([baseEvent({ sources: [] })])
  assert.ok(has(res, /\[8 来源\]/))
  const res2 = run([baseEvent({ verificationStatus: 'officially_confirmed' })])
  assert.ok(has(res2, /\[8 来源\].*官方/))
})

test('8 官方证实：转述官方通报的报道仅产生警告', () => {
  const src = { type: 'news', title: '报道', publisher: '新华社', url: 'https://news.test-site.cn/r/1', officialIssuer: '某市市场监管局' }
  const res = run([baseEvent({ verificationStatus: 'officially_confirmed', sources: [src] })])
  assert.ok(!has(res, /\[8 来源\]/))
  assert.ok(res.warnings.some((w) => /官方原始发布链接/.test(w.message)))
  const res2 = run([baseEvent({ sources: [{ ...src, type: 'other' }] })])
  assert.ok(has(res2, /officialIssuer 只能用于/))
})

test('8 核实状态与时间线一致：媒体报道不得含官方环节，官方已介入必须含官方环节', () => {
  const step = { date: '2020-05-02', type: 'official_response', description: '官方介入', sources: [0] }
  const res = run([baseEvent({ verificationStatus: 'media_reported', timeline: [step] })])
  assert.ok(has(res, /\[8 状态\].*媒体报道/))
  const res2 = run([baseEvent({ verificationStatus: 'official_investigating', timeline: [] })])
  assert.ok(has(res2, /\[8 状态\].*官方已介入/))
  const res3 = run([baseEvent({ verificationStatus: 'official_investigating', timeline: [step] })])
  assert.deepEqual(res3.errors, [])
})

test('影响地区：省份枚举、来源引用、重复与事发地相同', () => {
  const ok = run([baseEvent({ impactAreas: [{ province: '吉林省', relation: 'distribution', sources: [0] }] })])
  assert.deepEqual(ok.errors, [])
  const res = run([
    baseEvent({
      impactAreas: [
        { province: '吉林', relation: 'distribution', sources: [0] },
        { province: '山东省', relation: 'distribution', sources: [3] },
        { province: '山东省', relation: 'distribution', sources: [0] },
        { province: '广东省', city: '广州市', relation: 'affected', sources: [0] },
      ],
    }),
  ])
  assert.ok(has(res, /impactAreas\[0\]\.province/))
  assert.ok(has(res, /impactAreas\[1\]\.sources 引用了不存在/))
  assert.ok(has(res, /impactAreas\[2\] 与前面的条目重复/))
  assert.ok(has(res, /impactAreas\[3\] 与事发地相同/))
  const res2 = run([baseEvent({ impactAreas: [{ province: '吉林省', relation: 'distribution', sources: [] }] })])
  assert.ok(has(res2, /\[2 Schema\].*sources/))
})

test('9 data-index.json 与实际数据不一致', () => {
  const stale = JSON.stringify({ schemaVersion: 1, dataset: 'official', lastUpdated: null, totalEvents: 0, years: [] })
  const res = run([baseEvent()], { rawFiles: { 'data-index.json': stale }, fixIndex: false })
  assert.ok(has(res, /\[9 索引\]/))
})

test('10 疑似重复：同一来源链接被两个事件引用', () => {
  const res = run([baseEvent(), baseEvent({ id: 'CFSW-2020-0002', title: '完全不同的另一个事件' })])
  assert.ok(has(res, /\[10 疑似重复\].*来源链接/))
})

test('10 疑似重复：标题高度相似且时间地点接近', () => {
  assert.ok(titleSimilarity('某市学校食堂集体腹泻事件', '某市学校食堂集体腹泻事件调查') >= 0.8)
  const b = baseEvent({
    id: 'CFSW-2020-0002',
    date: '2020-05-03',
    title: '测试事件标题示例。',
    sources: [{ type: 'news', title: 'y', publisher: '另一家媒体', url: 'https://other.test-site.cn/z' }],
  })
  const res = run([baseEvent(), b])
  assert.ok(has(res, /\[10 疑似重复\].*高度相似/))
  const res2 = run([baseEvent(), { ...b, notDuplicateOf: ['CFSW-2020-0001'] }])
  assert.ok(!has(res2, /\[10 疑似重复\]/), 'notDuplicateOf 应能消除误报')
})

test('仓库中的真实数据通过校验', () => {
  const res = validateAll()
  assert.deepEqual(res.errors, [])
})

console.log(`\n${passed} 项通过${process.exitCode ? '，存在失败项' : ''}`)
