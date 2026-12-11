#!/usr/bin/env node
/**
 * 提交前的隐私扫描。
 *
 * 检查暂存区里有没有会泄露本地私人信息的东西：
 * 私钥、本机家目录路径、导出的应用数据、邮箱等等。
 *
 * 用法：
 *   node scripts/privacy-scan.mjs --staged     扫描暂存区
 *   node scripts/privacy-scan.mjs --head       扫描最近一次提交
 */

import { execFileSync } from 'node:child_process'

/** 明确允许出现的邮箱 —— 需要时在这里加，并写明原因 */
const ALLOWED_EMAILS = []

/** 允许出现邮箱的文件（公开联系方式等） */
const EMAIL_ALLOWED_PATHS = []

const BLOCKING = [
  {
    id: 'private-key',
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
    hint: '私钥或证书私钥内容',
  },
  {
    // 路径段里必须真的有字母数字，这样文档里写的 C:\Users\... 这类占位符不会误报
    id: 'home-path',
    pattern: /[A-Za-z]:\\Users\\[^\\/\s"']*[A-Za-z0-9][^\\/\s"']*|\/(?:home|Users)\/[^/\s"']*[A-Za-z0-9][^/\s"']*/g,
    hint: '本机用户目录的绝对路径',
  },
  {
    id: 'aws-key',
    pattern: /\bAKIA[0-9A-Z]{16}\b/g,
    hint: 'AWS 访问密钥',
  },
]

/** 取出暂存区里新增或修改的文件的内容 */
function stagedContent() {
  const out = execFileSync('git', ['diff', '--cached', '--unified=0', '--no-color'], { encoding: 'utf8' })
  const files = []
  let current = null
  for (const line of out.split('\n')) {
    const header = line.match(/^\+\+\+ b\/(.+)$/)
    if (header) {
      current = { path: header[1], lines: [] }
      files.push(current)
      continue
    }
    if (!current) continue
    // 只看新增的行；删除的行里出现私人路径不算泄露
    if (line.startsWith('+') && !line.startsWith('+++')) current.lines.push(line.slice(1))
  }
  return files
}

function scan(files) {
  const problems = []

  for (const file of files) {
    const text = file.lines.join('\n')
    if (!text.trim()) continue

    for (const rule of BLOCKING) {
      const matches = text.match(rule.pattern)
      if (matches) {
        problems.push({
          kind: 'block',
          path: file.path,
          rule: rule.id,
          hint: rule.hint,
          sample: matches[0].slice(0, 60),
        })
      }
    }

    // 导出的应用数据整份都是私人内容
    if (/^oneflow-.*\.(json|txt)$/i.test(file.path) || /日志|备份/.test(file.path)) {
      problems.push({
        kind: 'block',
        path: file.path,
        rule: 'app-export',
        hint: '疑似应用导出的数据文件',
        sample: file.path,
      })
    }

    // 换个文件名也躲不掉：应用快照有固定的结构特征
    if (/"exportedAt"\s*:/.test(text) && /"(tasks|moments|projects)"\s*:/.test(text)) {
      problems.push({
        kind: 'block',
        path: file.path,
        rule: 'app-snapshot',
        hint: '内容像是 OneFlow 导出的快照，里面通常是你的私人数据',
        sample: 'exportedAt + tasks/moments/projects',
      })
    }

    // 邮箱
    if (!EMAIL_ALLOWED_PATHS.includes(file.path)) {
      const emails = [...new Set(text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? [])]
      for (const email of emails) {
        if (ALLOWED_EMAILS.includes(email)) continue
        problems.push({
          kind: 'block',
          path: file.path,
          rule: 'email',
          hint: '邮箱地址；如果是公开联系方式，请加进 ALLOWED_EMAILS',
          sample: email,
        })
      }
    }
  }

  return problems
}

const mode = process.argv.includes('--head') ? 'head' : 'staged'
let files
if (mode === 'head') {
  const out = execFileSync('git', ['show', '--unified=0', '--no-color', 'HEAD'], { encoding: 'utf8' })
  const current = { path: '(HEAD)', lines: [] }
  files = [current]
  for (const line of out.split('\n')) {
    if (line.startsWith('+') && !line.startsWith('+++')) current.lines.push(line.slice(1))
  }
} else {
  const paths = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR'], { encoding: 'utf8' })
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  if (paths.length === 0) {
    console.log('· 没有暂存内容，跳过隐私扫描')
    process.exit(0)
  }
  files = stagedContent()
}

const blocking = scan(files).filter((problem) => problem.kind === 'block')

if (blocking.length === 0) {
  console.log(`✓ 隐私扫描通过（检查了 ${files.length} 个文件的新增内容）`)
  process.exit(0)
}

console.error('\n✗ 隐私扫描没通过，以下内容可能不该进仓库：\n')
for (const problem of blocking) {
  console.error(`  ${problem.path}`)
  console.error(`    规则 ${problem.rule}：${problem.hint}`)
  console.error(`    命中：${problem.sample}\n`)
}
console.error('如果确实需要保留，请先确认它不包含私人信息，再调整 scripts/privacy-scan.mjs 的白名单。\n')
process.exit(1)
