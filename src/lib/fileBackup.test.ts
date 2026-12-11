import { describe, expect, it } from 'vitest'
import {
  canPersistHandle,
  checkPermission,
  isFileBackupSupported,
  requestPermission,
  writeSnapshotToDirectory,
  type BackupDirectoryHandle,
} from './fileBackup'

function fakeDirectory(permission: PermissionState = 'granted') {
  const files = new Map<string, string>()
  const handle: BackupDirectoryHandle = {
    kind: 'directory',
    name: '备份目录',
    async getFileHandle(name: string) {
      return {
        kind: 'file',
        name,
        async createWritable() {
          return {
            async write(data: string) {
              files.set(name, data)
            },
            async close() {},
          }
        },
      }
    },
    async queryPermission() {
      return permission
    },
    async requestPermission() {
      return 'granted'
    },
  }
  return { handle, files }
}

describe('文件级备份', () => {
  it('当前环境不支持时如实报告', () => {
    // jsdom 里没有 showDirectoryPicker
    expect(isFileBackupSupported()).toBe(false)
  })

  it('同时写一份当天的和一份固定名字的', async () => {
    const { handle, files } = fakeDirectory()
    const name = await writeSnapshotToDirectory(handle, '{"tasks":[]}')

    expect(name).toMatch(/^oneflow-\d{4}-\d{2}-\d{2}\.json$/)
    expect(files.has('oneflow-latest.json')).toBe(true)
    expect(files.get('oneflow-latest.json')).toBe('{"tasks":[]}')
  })

  it('权限不足时报告出来，而不是假装成功', async () => {
    const { handle } = fakeDirectory('prompt')
    expect(await checkPermission(handle)).toBe('prompt')
  })

  it('重新授权后拿到写入权限', async () => {
    const { handle } = fakeDirectory('prompt')
    expect(await requestPermission(handle)).toBe('granted')
  })

  it('纯数据的目录句柄可以跨会话保存', () => {
    // 真实的目录句柄由浏览器特殊序列化，本身是可以结构化克隆的
    const cloneable = { kind: 'directory', name: '备份目录' } as unknown as BackupDirectoryHandle
    expect(canPersistHandle(cloneable)).toBe(true)
  })

  it('带函数属性的句柄存不住，如实报告而不是假装可以', () => {
    const { handle } = fakeDirectory()
    expect(canPersistHandle(handle)).toBe(false)
  })
})
