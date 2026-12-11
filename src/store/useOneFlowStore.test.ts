import { beforeEach, describe, expect, it, vi } from 'vitest'

const { saveBackup } = vi.hoisted(() => ({ saveBackup: vi.fn() }))

vi.mock('../data/db', () => ({
  DEFAULT_PROJECT_ID: 'personal-plan',
  initialiseDatabase: async () => ({ tasks: [], projects: [], moments: [] }),
  saveTask: async () => {},
  removeTask: async () => {},
  saveProject: async () => {},
  saveMoment: async () => {},
  removeMoment: async () => {},
  replaceSnapshot: async () => {},
  saveBackup: async (backup: unknown) => { saveBackup(backup) },
  readBackup: async () => undefined,
  removeBackup: async () => {},
}))

const { useOneFlowStore } = await import('./useOneFlowStore')

beforeEach(() => {
  saveBackup.mockReset()
  useOneFlowStore.setState({ tasks: [], moments: [], toast: undefined, appendMode: false })
})

describe('时刻与记录', () => {
  it('记录可以留空，先占住时间点', async () => {
    const capturedAt = '2026-12-09T10:00:00.000Z'
    const moment = await useOneFlowStore.getState().createMoment({ capturedAt })

    expect(moment.record).toBe('')
    expect(moment.notes).toEqual([])
    expect(moment.capturedAt).toBe(capturedAt)
  })

  it('带着内容记录时，内容落在 record 上', async () => {
    const moment = await useOneFlowStore.getState().createMoment({ text: '  开会开始  ', capturedAt: '2026-12-09T10:00:00.000Z' })

    expect(moment.record).toBe('开会开始')
    expect(moment.notes).toEqual([])
  })

  it('之后回来补内容', async () => {
    const moment = await useFlowCreate()
    await useOneFlowStore.getState().updateMomentRecord(moment.id, '  补上的内容  ')

    const updated = useOneFlowStore.getState().moments[0]
    expect(updated.record).toBe('补上的内容')
    expect(updated.capturedAt).toBe(moment.capturedAt)
  })

  it('追加备注并带上自己的时刻', async () => {
    const moment = await useFlowCreate()
    await useOneFlowStore.getState().addMomentNote(moment.id, '  第二条  ')

    const updated = useOneFlowStore.getState().moments[0]
    expect(updated.notes).toHaveLength(1)
    expect(updated.notes[0].text).toBe('第二条')
    expect(updated.notes[0].createdAt).not.toBe(updated.capturedAt)
  })

  it('追加到锚点最晚的那一刻，而不是数组里最后的那条', async () => {
    const store = useOneFlowStore.getState()
    const older = await store.createMoment({ text: '早的那条', capturedAt: '2026-12-09T09:00:00.000Z' })
    const newer = await store.createMoment({ text: '晚的那条', capturedAt: '2026-12-09T11:00:00.000Z' })

    useOneFlowStore.setState({ moments: [newer, older] })
    const result = await useOneFlowStore.getState().appendNoteToLatest('补充一句')

    expect(result.id).toBe(newer.id)
    expect(result.notes).toHaveLength(1)
    expect(result.notes[0].text).toBe('补充一句')
    expect(result.record).toBe('晚的那条')
    expect(result.capturedAt).toBe('2026-12-09T11:00:00.000Z')
  })

  it('没有可追加的时刻时，新建一条', async () => {
    const moment = await useOneFlowStore.getState().appendNoteToLatest('第一条')
    expect(moment.record).toBe('第一条')
    expect(moment.notes).toEqual([])
  })

  it('改备注的文字不会动它的时刻', async () => {
    const moment = await useFlowCreate()
    await useOneFlowStore.getState().addMomentNote(moment.id, '备注原文')
    const note = useOneFlowStore.getState().moments[0].notes[0]

    await useOneFlowStore.getState().updateMomentNote(moment.id, note.id, '改过的备注')

    const updated = useOneFlowStore.getState().moments[0]
    expect(updated.notes[0].text).toBe('改过的备注')
    expect(updated.notes[0].createdAt).toBe(note.createdAt)
  })

  it('删掉一条备注，其余留下', async () => {
    const moment = await useFlowCreate()
    await useOneFlowStore.getState().addMomentNote(moment.id, '备注一')
    await useOneFlowStore.getState().addMomentNote(moment.id, '备注二')
    const second = useOneFlowStore.getState().moments[0].notes[1]

    await useOneFlowStore.getState().deleteMomentNote(moment.id, second.id)

    const updated = useOneFlowStore.getState().moments[0]
    expect(updated.notes).toHaveLength(1)
    expect(updated.notes[0].text).toBe('备注一')
    expect(useOneFlowStore.getState().toast?.actionLabel).toBe('撤销')
  })

  it('删掉最后一条备注，时刻本身仍然留着', async () => {
    const moment = await useFlowCreate()
    await useOneFlowStore.getState().addMomentNote(moment.id, '唯一的备注')
    const note = useOneFlowStore.getState().moments[0].notes[0]

    await useOneFlowStore.getState().deleteMomentNote(moment.id, note.id)

    const updated = useOneFlowStore.getState().moments[0]
    expect(updated.notes).toEqual([])
    expect(updated.record).toBe('')
    expect(useOneFlowStore.getState().moments).toHaveLength(1)
  })

  it('删除备注后可以撤销', async () => {
    const moment = await useFlowCreate()
    await useOneFlowStore.getState().addMomentNote(moment.id, '备注一')
    const note = useOneFlowStore.getState().moments[0].notes[0]

    await useOneFlowStore.getState().deleteMomentNote(moment.id, note.id)
    await useOneFlowStore.getState().toast?.onAction?.()

    expect(useOneFlowStore.getState().moments[0].notes).toHaveLength(1)
  })
})

async function useFlowCreate() {
  return useOneFlowStore.getState().createMoment({ capturedAt: '2026-12-09T10:00:00.000Z' })
}

describe('整体导入', () => {
  const incoming = {
    version: 4 as const,
    exportedAt: '2026-12-11T10:00:00.000Z',
    tasks: [],
    projects: [],
    moments: [],
  }

  it('导入前先留存一份当前数据', async () => {
    await useOneFlowStore.getState().createTask({ title: '导入前的任务' })

    await useOneFlowStore.getState().importSnapshot(incoming)

    expect(saveBackup).toHaveBeenCalledTimes(1)
    const backup = saveBackup.mock.calls[0][0] as { snapshot: { tasks: { title: string }[] } }
    expect(backup.snapshot.tasks).toHaveLength(1)
    expect(backup.snapshot.tasks[0].title).toBe('导入前的任务')
    // 备份里必须是被替换掉的那一份，而不是导入进来的
    expect(useOneFlowStore.getState().tasks).toHaveLength(0)
  })

  it('导入后可以一键撤销', async () => {
    await useOneFlowStore.getState().createTask({ title: '导入前的任务' })
    await useOneFlowStore.getState().importSnapshot(incoming)
    expect(useOneFlowStore.getState().tasks).toHaveLength(0)

    await useOneFlowStore.getState().toast?.onAction?.()

    expect(useOneFlowStore.getState().tasks).toHaveLength(1)
    expect(useOneFlowStore.getState().tasks[0].title).toBe('导入前的任务')
  })

  it('可以从备份直接恢复', async () => {
    const backup = { version: 4 as const, exportedAt: 'x', tasks: [], projects: [], moments: [] }
    await useOneFlowStore.getState().restoreSnapshot(backup)
    expect(useOneFlowStore.getState().tasks).toHaveLength(0)
  })
})