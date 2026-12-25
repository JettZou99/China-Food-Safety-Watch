#!/usr/bin/env node
// 数据校验 CLI。用法：
//   npm run validate:data            # 错误导致退出码 1
//   npm run validate:data -- --strict  # 警告也视为错误
import fs from 'node:fs'
import { validateAll } from './validator.mjs'

const strict = process.argv.includes('--strict')
const inCI = process.env.GITHUB_ACTIONS === 'true'
const { errors, warnings, stats } = validateAll()

const fmt = (i) => `${i.file}${i.eventId ? ` [${i.eventId}]` : ''}：${i.message}`
const esc = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')

for (const w of warnings) {
  console.warn(`⚠ ${fmt(w)}`)
  if (inCI) console.log(`::warning file=${w.file}::${esc((w.eventId ? `[${w.eventId}] ` : '') + w.message)}`)
}
for (const e of errors) {
  console.error(`✖ ${fmt(e)}`)
  if (inCI) console.log(`::error file=${e.file}::${esc((e.eventId ? `[${e.eventId}] ` : '') + e.message)}`)
}

const summaryLines = Object.entries(stats.datasets).map(
  ([id, s]) => `- ${id === 'official' ? '正式数据' : 'DEMO 示例数据'}：${s.files} 个年份文件，${s.events} 条事件`,
)
const failed = errors.length > 0 || (strict && warnings.length > 0)

console.log('')
console.log(summaryLines.join('\n'))
console.log(`${failed ? '✖ 校验未通过' : '✔ 校验通过'}：${errors.length} 个错误，${warnings.length} 个警告`)
console.log('提示：自动校验只检查格式与一致性，不能替代对来源真实性的人工核实。')

if (inCI && process.env.GITHUB_STEP_SUMMARY) {
  const md = [
    `## 数据校验${failed ? '未通过 ❌' : '通过 ✅'}`,
    '',
    ...summaryLines,
    '',
    `错误 ${errors.length} 个，警告 ${warnings.length} 个。`,
    '',
    ...(errors.length ? ['### 错误', '', ...errors.map((e) => `- \`${e.file}\` ${e.eventId ? `**${e.eventId}** ` : ''}${e.message}`), ''] : []),
    ...(warnings.length ? ['### 警告', '', ...warnings.map((w) => `- \`${w.file}\` ${w.eventId ? `**${w.eventId}** ` : ''}${w.message}`), ''] : []),
    '> 自动校验不能替代人工核实。维护者合并前仍需逐条核对信息来源。',
    '',
  ].join('\n')
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md, 'utf8')
}

process.exit(failed ? 1 : 0)
