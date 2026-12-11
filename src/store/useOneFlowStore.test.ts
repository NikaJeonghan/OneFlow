import { beforeEach, describe, expect, it, vi } from 'vitest'

const { saveBackup, trashStore } = vi.hoisted(() => ({
  saveBackup: vi.fn(),
  trashStore: new Map<string, { id: string; deletedAt: string }>(),
}))

vi.mock('../data/db', () => ({
  DEFAULT_PROJECT_ID: 'personal-plan',
  initialiseDatabase: async () => ({ tasks: [], projects: [], moments: [], trash: [] }),
  saveTask: async () => {},
  removeTask: async () => {},
  saveProject: async () => {},
  saveMoment: async () => {},
  removeMoment: async () => {},
  replaceSnapshot: async () => {},
  saveBackup: async (backup: unknown) => { saveBackup(backup) },
  readBackup: async () => undefined,
  removeBackup: async () => {},
  saveTrash: async (entry: { id: string; deletedAt: string }) => { trashStore.set(entry.id, entry) },
  readTrash: async (id: string) => trashStore.get(id),
  readAllTrash: async () => [...trashStore.values()].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt)),
  removeTrash: async (id: string) => { trashStore.delete(id) },
  clearTrash: async () => { trashStore.clear() },
  readMeta: async () => undefined,
  writeMeta: async () => {},
  removeMeta: async () => {},
}))

const { useOneFlowStore } = await import('./useOneFlowStore')

beforeEach(() => {
  saveBackup.mockReset()
  trashStore.clear()
  useOneFlowStore.setState({ tasks: [], moments: [], trash: [], toast: undefined, appendMode: false })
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
describe('回收站', () => {
  it('删除的任务进入回收站，而不是直接消失', async () => {
    const task = await useOneFlowStore.getState().createTask({ title: '误删的任务' })
    await useOneFlowStore.getState().deleteTask(task.id)

    expect(useOneFlowStore.getState().tasks).toHaveLength(0)
    expect(useOneFlowStore.getState().trash).toHaveLength(1)
    expect(useOneFlowStore.getState().trash[0].kind).toBe('task')
    expect(useOneFlowStore.getState().trash[0].task?.title).toBe('误删的任务')
  })

  it('很久之后仍然能把回收站里的任务放回去', async () => {
    const task = await useOneFlowStore.getState().createTask({ title: '误删的任务' })
    await useOneFlowStore.getState().deleteTask(task.id)

    const entryId = useOneFlowStore.getState().trash[0].id
    await useOneFlowStore.getState().restoreTrash(entryId)

    expect(useOneFlowStore.getState().tasks).toHaveLength(1)
    expect(useOneFlowStore.getState().tasks[0].title).toBe('误删的任务')
    expect(useOneFlowStore.getState().trash).toHaveLength(0)
  })

  it('toast 上的撤销与回收站恢复走同一条路径', async () => {
    const task = await useOneFlowStore.getState().createTask({ title: '撤销用' })
    await useOneFlowStore.getState().deleteTask(task.id)

    await useOneFlowStore.getState().toast?.onAction?.()

    expect(useOneFlowStore.getState().tasks).toHaveLength(1)
    expect(useOneFlowStore.getState().trash).toHaveLength(0)
  })

  it('删除的时刻可以放回去', async () => {
    const moment = await useOneFlowStore.getState().createMoment({ text: '误删的时刻' })
    await useOneFlowStore.getState().deleteMoment(moment.id)

    expect(useOneFlowStore.getState().moments).toHaveLength(0)
    expect(useOneFlowStore.getState().trash[0].kind).toBe('moment')

    await useOneFlowStore.getState().restoreTrash(useOneFlowStore.getState().trash[0].id)
    expect(useOneFlowStore.getState().moments).toHaveLength(1)
    expect(useOneFlowStore.getState().moments[0].record).toBe('误删的时刻')
  })

  it('删除的备注会回到它原来的时刻下', async () => {
    const moment = await useOneFlowStore.getState().createMoment({ text: '一条时刻' })
    await useOneFlowStore.getState().addMomentNote(moment.id, '被删的备注')
    const note = useOneFlowStore.getState().moments[0].notes[0]

    await useOneFlowStore.getState().deleteMomentNote(moment.id, note.id)
    expect(useOneFlowStore.getState().moments[0].notes).toHaveLength(0)
    expect(useOneFlowStore.getState().trash[0].kind).toBe('momentNote')

    await useOneFlowStore.getState().restoreTrash(useOneFlowStore.getState().trash[0].id)
    expect(useOneFlowStore.getState().moments[0].notes).toHaveLength(1)
    expect(useOneFlowStore.getState().moments[0].notes[0].text).toBe('被删的备注')
  })

  it('清空回收站', async () => {
    const task = await useOneFlowStore.getState().createTask({ title: '待清空' })
    await useOneFlowStore.getState().deleteTask(task.id)
    expect(useOneFlowStore.getState().trash).toHaveLength(1)

    await useOneFlowStore.getState().emptyTrash()
    expect(useOneFlowStore.getState().trash).toHaveLength(0)
  })
})
describe('任务与时刻的关联', () => {
  it('记录时刻时可以带上任务', async () => {
    const task = await useOneFlowStore.getState().createTask({ title: '重构登录' })
    const moment = await useOneFlowStore.getState().createMoment({ text: '开始改', taskId: task.id })
    expect(moment.taskId).toBe(task.id)
  })

  it('可以随时把时刻挂到任务上，也可以解开', async () => {
    const task = await useOneFlowStore.getState().createTask({ title: '重构登录' })
    const moment = await useOneFlowStore.getState().createMoment({ text: '开始改' })

    await useOneFlowStore.getState().linkMoment(moment.id, task.id)
    expect(useOneFlowStore.getState().moments[0].taskId).toBe(task.id)

    await useOneFlowStore.getState().linkMoment(moment.id, undefined)
    expect(useOneFlowStore.getState().moments[0].taskId).toBeUndefined()
  })

  it('任务被删掉后时刻只是解绑，不会一起消失', async () => {
    const task = await useOneFlowStore.getState().createTask({ title: '重构登录' })
    await useOneFlowStore.getState().createMoment({ text: '开始改', taskId: task.id })

    await useOneFlowStore.getState().deleteTask(task.id)

    expect(useOneFlowStore.getState().moments).toHaveLength(1)
    expect(useOneFlowStore.getState().moments[0].taskId).toBeUndefined()
  })
})