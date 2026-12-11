import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { OneFlowSnapshot } from '../data/types'

const { replaceSnapshot } = vi.hoisted(() => ({ replaceSnapshot: vi.fn() }))

// 只替换落库相关的函数，保留真实的 parseSnapshot 以走完整升级逻辑
vi.mock('../data/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../data/db')>()
  return {
    ...actual,
    initialiseDatabase: async () => ({ tasks: [], projects: [], moments: [] }),
    saveTask: async () => {},
    removeTask: async () => {},
    saveProject: async () => {},
    saveMoment: async () => {},
    removeMoment: async () => {},
    replaceSnapshot: async (snapshot: unknown) => { replaceSnapshot(snapshot) },
    saveBackup: async () => {},
    readBackup: async () => undefined,
    removeBackup: async () => {},
  }
})

const { parseSnapshot } = await import('../data/db')
const { useOneFlowStore } = await import('./useOneFlowStore')

beforeEach(() => {
  replaceSnapshot.mockReset()
  useOneFlowStore.setState({ tasks: [], projects: [], moments: [], toast: undefined, appendMode: false })
})

describe('备份导入', () => {
  it('把旧版 v2 备份升级后写进空间，内容完好', async () => {
    const legacy = JSON.stringify({
      version: 2,
      exportedAt: '2026-12-09T10:00:00.000Z',
      tasks: [],
      projects: [],
      moments: [{
        id: 'legacy-1',
        note: '旧备份里的一句备注',
        capturedAt: '2026-12-09T10:00:00.000Z',
        createdAt: '2026-12-09T10:00:00.000Z',
        updatedAt: '2026-12-09T10:00:00.000Z',
      }],
    })

    const snapshot = parseSnapshot(legacy)
    expect(snapshot.version).toBe(4)
    expect(snapshot.moments[0].record).toBe('旧备份里的一句备注')
    expect(snapshot.moments[0].notes).toEqual([])

    await useOneFlowStore.getState().importSnapshot(snapshot)

    const written = replaceSnapshot.mock.calls[0][0] as OneFlowSnapshot
    expect(written.version).toBe(4)
    expect(written.moments[0].record).toBe('旧备份里的一句备注')
    expect((written.moments[0] as { note?: string }).note).toBeUndefined()

    expect(useOneFlowStore.getState().moments[0].record).toBe('旧备份里的一句备注')
  })

  it('不合法的备份不会动到现有数据', () => {
    expect(() => parseSnapshot(JSON.stringify({ version: 9, tasks: [], projects: [] }))).toThrow('不支持')
    expect(replaceSnapshot).not.toHaveBeenCalled()
  })
})
