#!/usr/bin/env node
/**
 * 安装 git 钩子。
 *
 * pnpm install 之后会自动跑一次，这样新克隆的仓库也带着隐私检查，
 * 不依赖某台机器上的本地配置。
 */
import { execFileSync } from 'node:child_process'

try {
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' })
  console.log('✓ 已安装 git 钩子（提交前自动做隐私扫描）')
} catch {
  console.log('· 跳过钩子安装：当前目录不是 git 仓库')
}
