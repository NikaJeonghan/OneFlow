import { create } from 'zustand'
import {
  DEFAULT_PROJECT_ID,
  initialiseDatabase,
  clearTrash,
  readAllTrash,
  readMeta,
  readTrash,
  removeMeta,
  writeMeta,
  removeMoment,
  removeTask,
  removeTrash,
  replaceSnapshot,
  saveBackup,
  saveMoment,
  saveTrash,
  saveProject,
  saveTask,
} from '../data/db'
import { SNAPSHOT_VERSION } from '../data/types'
import type { Moment, MomentNote, NewMomentInput, NewTaskInput, OneFlowSnapshot, Project, SnapshotBackup, Task, TaskStatus, TrashEntry } from '../data/types'
import { makeId } from '../lib/id'
import {
  canPersistHandle,
  checkPermission,
  isFileBackupSupported,
  pickBackupDirectory,
  requestPermission,
  writeSnapshotToDirectory,
  type BackupDirectoryHandle,
} from '../lib/fileBackup'

interface ToastState {
  message: string
  actionLabel?: string
  onAction?: () => void
}

interface OneFlowState {
  tasks: Task[]
  projects: Project[]
  moments: Moment[]
  trash: TrashEntry[]
  ready: boolean
  /** 本地数据读取失败时的原因，用于给用户一个可操作的提示 */
  error?: string
  selectedTaskId?: string
  toast?: ToastState
  /** 记录时把内容追加到最近一条时刻，而不是新建一条时刻 */
  appendMode: boolean
  initialise: () => Promise<void>
  retryInitialise: () => Promise<void>
  createTask: (input: NewTaskInput) => Promise<Task>
  updateTask: (id: string, patch: Partial<Task>) => Promise<void>
  completeTask: (id: string) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  createProject: (name: string, color: string, description?: string) => Promise<Project>
  createMoment: (input: NewMomentInput) => Promise<Moment>
  updateMomentRecord: (momentId: string, text: string) => Promise<void>
  appendNoteToLatest: (text: string) => Promise<Moment>
  addMomentNote: (momentId: string, text: string) => Promise<void>
  linkMoment: (momentId: string, taskId?: string) => Promise<void>
  updateMomentNote: (momentId: string, noteId: string, text: string) => Promise<void>
  deleteMomentNote: (momentId: string, noteId: string) => Promise<void>
  deleteMoment: (id: string) => Promise<void>
  restoreTrash: (entryId: string) => Promise<void>
  emptyTrash: () => Promise<void>
  toggleAppendMode: () => void
  backupState: BackupState
  backupDirName?: string
  lastBackupAt?: string
  initBackup: () => Promise<void>
  chooseBackupDir: () => Promise<void>
  grantBackupPermission: () => Promise<void>
  disableBackup: () => Promise<void>
  writeBackupNow: () => Promise<void>
  selectTask: (id?: string) => void
  showToast: (toast: ToastState) => void
  clearToast: () => void
  snapshot: () => OneFlowSnapshot
  importSnapshot: (snapshot: OneFlowSnapshot) => Promise<void>
  restoreSnapshot: (snapshot: OneFlowSnapshot) => Promise<void>
}

let initialising = false

export type BackupState = 'unsupported' | 'off' | 'needs-permission' | 'active'

/** 备份目录句柄存在 meta 表里，键名固定 */
const BACKUP_DIR_META_KEY = 'backup-directory'

let backupHandle: BackupDirectoryHandle | undefined
/** 上一次写出去的内容，用来跳过没有实际变化的重复写入 */
let lastWrittenPayload = ''

/** 回收站最多保留的条数 */
const TRASH_LIMIT = 100
/** 回收站条目的保留天数 */
const TRASH_TTL_DAYS = 30

/**
 * 写入回收站并顺手清理：超出条数上限或过期的条目直接丢弃。
 * 返回清理后仍然保留的条目。
 */
async function pushTrash(entry: TrashEntry): Promise<TrashEntry[]> {
  await saveTrash(entry)
  const all = await readAllTrash()
  const cutoff = Date.now() - TRASH_TTL_DAYS * 86_400_000
  const kept: TrashEntry[] = []
  for (const item of all) {
    if (kept.length >= TRASH_LIMIT || Date.parse(item.deletedAt) < cutoff) {
      await removeTrash(item.id)
    } else {
      kept.push(item)
    }
  }
  return kept
}

/** 找到时间锚点最晚的一条时刻 */
export function pickLatestMoment(moments: Moment[]): Moment | undefined {
  let latest: Moment | undefined
  for (const moment of moments) {
    if (!latest || new Date(moment.capturedAt).getTime() > new Date(latest.capturedAt).getTime()) {
      latest = moment
    }
  }
  return latest
}

export const useOneFlowStore = create<OneFlowState>((set, get) => ({
  tasks: [],
  projects: [],
  moments: [],
  trash: [],
  ready: false,
  backupState: 'off',
  selectedTaskId: undefined,
  toast: undefined,
  appendMode: false,

  initialise: async () => {
    if (get().ready || initialising) return
    initialising = true
    try {
      const data = await initialiseDatabase()
      set({ ...data, ready: true, error: undefined })
      await get().initBackup()
    } catch (error) {
      // 读取失败必须落到一个可见状态，否则界面会永远停在启动页
      set({ error: error instanceof Error ? error.message : '本地数据读取失败' })
    } finally {
      initialising = false
    }
  },

  retryInitialise: async () => {
    set({ error: undefined })
    await get().initialise()
  },

  createTask: async (input) => {
    const now = new Date().toISOString()
    const task: Task = {
      id: makeId(),
      title: input.title.trim(),
      notes: input.notes ?? '',
      status: input.status ?? 'inbox',
      priority: input.priority ?? 'none',
      projectId: input.projectId,
      tags: input.tags ?? [],
      dueDate: input.dueDate,
      plannedDate: input.plannedDate,
      plannedTime: input.plannedTime,
      estimateMinutes: input.estimateMinutes,
      createdAt: now,
      updatedAt: now,
    }
    await saveTask(task)
    set((state) => ({ tasks: [task, ...state.tasks] }))
    return task
  },

  updateTask: async (id, patch) => {
    const current = get().tasks.find((task) => task.id === id)
    if (!current) return
    const now = new Date().toISOString()
    const next = { ...current, ...patch, updatedAt: now }
    if (next.status === 'done' && current.status !== 'done') next.completedAt = now
    if (next.status !== 'done') next.completedAt = undefined
    await saveTask(next)
    set((state) => ({ tasks: state.tasks.map((task) => (task.id === id ? next : task)) }))
  },

  completeTask: async (id) => {
    const current = get().tasks.find((task) => task.id === id)
    if (!current) return
    const reopening = current.status === 'done'
    const nextStatus: TaskStatus = reopening ? 'todo' : 'done'
    const next: Task = {
      ...current,
      status: nextStatus,
      completedAt: reopening ? undefined : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    await saveTask(next)
    set((state) => ({
      tasks: state.tasks.map((task) => (task.id === id ? next : task)),
      toast: {
        message: reopening ? '任务已重新打开' : '任务已完成',
        actionLabel: '撤销',
        onAction: async () => {
          await saveTask(current)
          set((state) => ({ tasks: state.tasks.map((task) => (task.id === id ? current : task)) }))
        },
      },
    }))
  },

  deleteTask: async (id) => {
    const current = get().tasks.find((task) => task.id === id)
    if (!current) return
    await removeTask(id)
    // 时刻是独立的记录，任务没了只解绑，不跟着删；同时清掉悬空引用
    const linked = get().moments.filter((moment) => moment.taskId === id)
    const unlinked: Moment[] = []
    for (const moment of linked) {
      const next: Moment = { ...moment, updatedAt: new Date().toISOString() }
      delete next.taskId
      await saveMoment(next)
      unlinked.push(next)
    }
    const entry: TrashEntry = {
      id: makeId(),
      kind: 'task',
      deletedAt: new Date().toISOString(),
      task: current,
    }
    const trash = await pushTrash(entry)
    set((state) => ({
      tasks: state.tasks.filter((task) => task.id !== id),
      moments: state.moments.map((moment) => {
        const replacement = unlinked.find((item) => item.id === moment.id)
        return replacement ?? moment
      }),
      trash,
      selectedTaskId: state.selectedTaskId === id ? undefined : state.selectedTaskId,
      toast: {
        message: '任务已删除',
        actionLabel: '撤销',
        onAction: async () => { await get().restoreTrash(entry.id) },
      },
    }))
  },

  createProject: async (name, color, description = '') => {
    const now = new Date().toISOString()
    const project: Project = {
      id: makeId(),
      name: name.trim(),
      description: description.trim(),
      color,
      createdAt: now,
      updatedAt: now,
    }
    await saveProject(project)
    set((state) => ({ projects: [project, ...state.projects] }))
    return project
  },

  createMoment: async (input) => {
    const now = new Date().toISOString()
    const capturedAt = input.capturedAt ?? now
    // 记录允许留空：先占住时间点，内容之后回来补
    const moment: Moment = {
      id: makeId(),
      record: input.text?.trim() ?? '',
      notes: [],
      ...(input.taskId ? { taskId: input.taskId } : {}),
      capturedAt,
      createdAt: now,
      updatedAt: now,
    }
    await saveMoment(moment)
    set((state) => ({ moments: [moment, ...state.moments] }))
    return moment
  },

  updateMomentRecord: async (momentId, text) => {
    const current = get().moments.find((moment) => moment.id === momentId)
    if (!current) return
    const next: Moment = {
      ...current,
      record: text.trim(),
      updatedAt: new Date().toISOString(),
    }
    await saveMoment(next)
    set((state) => ({ moments: state.moments.map((moment) => (moment.id === momentId ? next : moment)) }))
  },

  appendNoteToLatest: async (text) => {
    const trimmed = text.trim()
    if (!trimmed) {
      const target = pickLatestMoment(get().moments)
      if (!target) throw new Error('还没有可以追加的时刻')
      return target
    }
    const target = pickLatestMoment(get().moments)
    if (!target) return get().createMoment({ text: trimmed })

    const note: MomentNote = { id: makeId(), text: trimmed, createdAt: new Date().toISOString() }
    const next: Moment = {
      ...target,
      notes: [...target.notes, note],
      updatedAt: new Date().toISOString(),
    }
    await saveMoment(next)
    const targetId = target.id
    set((state) => ({ moments: state.moments.map((moment) => (moment.id === targetId ? next : moment)) }))
    return next
  },

  addMomentNote: async (momentId, text) => {
    const current = get().moments.find((moment) => moment.id === momentId)
    if (!current) return
    const trimmed = text.trim()
    if (!trimmed) return
    const note: MomentNote = { id: makeId(), text: trimmed, createdAt: new Date().toISOString() }
    const next: Moment = {
      ...current,
      notes: [...current.notes, note],
      updatedAt: new Date().toISOString(),
    }
    await saveMoment(next)
    set((state) => ({ moments: state.moments.map((moment) => (moment.id === momentId ? next : moment)) }))
  },

  linkMoment: async (momentId, taskId) => {
    const current = get().moments.find((moment) => moment.id === momentId)
    if (!current) return
    const next: Moment = { ...current, updatedAt: new Date().toISOString() }
    if (taskId) next.taskId = taskId
    else delete next.taskId
    await saveMoment(next)
    set((state) => ({ moments: state.moments.map((moment) => (moment.id === momentId ? next : moment)) }))
  },

  updateMomentNote: async (momentId, noteId, text) => {
    const current = get().moments.find((moment) => moment.id === momentId)
    if (!current) return
    const trimmed = text.trim()
    const note = current.notes.find((item) => item.id === noteId)
    if (!note || !trimmed) return
    const next: Moment = {
      ...current,
      notes: current.notes.map((item) => (item.id === noteId ? { ...item, text: trimmed } : item)),
      updatedAt: new Date().toISOString(),
    }
    await saveMoment(next)
    set((state) => ({ moments: state.moments.map((moment) => (moment.id === momentId ? next : moment)) }))
  },

  deleteMomentNote: async (momentId, noteId) => {
    const current = get().moments.find((moment) => moment.id === momentId)
    if (!current) return
    const note = current.notes.find((item) => item.id === noteId)
    if (!note) return

    // 只剩最后一条备注的时刻依旧保留：时刻本身就是一个时间锚点
    const next: Moment = {
      ...current,
      notes: current.notes.filter((item) => item.id !== noteId),
      updatedAt: new Date().toISOString(),
    }
    await saveMoment(next)
    const entry: TrashEntry = {
      id: makeId(),
      kind: 'momentNote',
      deletedAt: new Date().toISOString(),
      parentId: momentId,
      note,
    }
    const trash = await pushTrash(entry)
    set((state) => ({
      moments: state.moments.map((moment) => (moment.id === momentId ? next : moment)),
      trash,
      toast: {
        message: '备注已删除',
        actionLabel: '撤销',
        onAction: async () => { await get().restoreTrash(entry.id) },
      },
    }))
  },

  deleteMoment: async (id) => {
    const current = get().moments.find((moment) => moment.id === id)
    if (!current) return
    await removeMoment(id)
    const entry: TrashEntry = {
      id: makeId(),
      kind: 'moment',
      deletedAt: new Date().toISOString(),
      moment: current,
    }
    const trash = await pushTrash(entry)
    set((state) => ({
      moments: state.moments.filter((moment) => moment.id !== id),
      trash,
      toast: {
        message: '时刻已删除',
        actionLabel: '撤销',
        onAction: async () => { await get().restoreTrash(entry.id) },
      },
    }))
  },

  restoreTrash: async (entryId) => {
    const entry = await readTrash(entryId)
    if (!entry) return

    if (entry.kind === 'task' && entry.task) {
      const task = entry.task
      await saveTask(task)
      set((state) => ({ tasks: [task, ...state.tasks] }))
    } else if (entry.kind === 'moment' && entry.moment) {
      const moment = entry.moment
      await saveMoment(moment)
      set((state) => ({ moments: [moment, ...state.moments] }))
    } else if (entry.kind === 'momentNote' && entry.note && entry.parentId) {
      const parentId = entry.parentId
      const note = entry.note
      const parent = get().moments.find((moment) => moment.id === parentId)
      // 原时刻已经不在了，这条备注就无处可归
      if (parent) {
        const next: Moment = { ...parent, notes: [...parent.notes, note] }
        await saveMoment(next)
        set((state) => ({ moments: state.moments.map((moment) => (moment.id === parentId ? next : moment)) }))
      }
    }

    await removeTrash(entryId)
    set((state) => ({ trash: state.trash.filter((item) => item.id !== entryId) }))
  },

  emptyTrash: async () => {
    await clearTrash()
    set({ trash: [] })
  },

  toggleAppendMode: () => set((state) => ({ appendMode: !state.appendMode })),

  initBackup: async () => {
    if (!isFileBackupSupported()) {
      set({ backupState: 'unsupported' })
      return
    }
    const handle = await readMeta<BackupDirectoryHandle>(BACKUP_DIR_META_KEY)
    if (!handle) {
      set({ backupState: 'off' })
      return
    }
    backupHandle = handle
    const permission = await checkPermission(handle)
    if (permission !== 'granted') {
      set({ backupState: 'needs-permission', backupDirName: handle.name })
      return
    }
    set({ backupState: 'active', backupDirName: handle.name })
  },

  chooseBackupDir: async () => {
    if (!isFileBackupSupported()) {
      set({ backupState: 'unsupported' })
      return
    }
    const handle = await pickBackupDirectory()
    if (!handle) return
    backupHandle = handle
    if (canPersistHandle(handle)) {
      await writeMeta(BACKUP_DIR_META_KEY, handle)
    }
    set({ backupState: 'active', backupDirName: handle.name })
    get().showToast({ message: `自动备份已开启：${handle.name}` })
    await get().writeBackupNow()
  },

  grantBackupPermission: async () => {
    if (!backupHandle) return
    const permission = await requestPermission(backupHandle)
    if (permission === 'granted') {
      set({ backupState: 'active' })
      await get().writeBackupNow()
      return
    }
    get().showToast({ message: '没有拿到写入权限，自动备份保持暂停' })
  },

  disableBackup: async () => {
    await removeMeta(BACKUP_DIR_META_KEY)
    backupHandle = undefined
    lastWrittenPayload = ''
    set({ backupState: 'off', backupDirName: undefined, lastBackupAt: undefined })
  },

  writeBackupNow: async () => {
    const handle = backupHandle
    if (!handle || get().backupState !== 'active') return
    const payload = JSON.stringify(get().snapshot(), null, 2)
    if (payload === lastWrittenPayload) return
    try {
      await writeSnapshotToDirectory(handle, payload)
      lastWrittenPayload = payload
      set({ lastBackupAt: new Date().toISOString() })
    } catch (error) {
      console.error('自动备份失败', error)
      set({ backupState: 'needs-permission' })
      get().showToast({ message: '自动备份失败，请检查文件夹权限' })
    }
  },

  selectTask: (id) => set({ selectedTaskId: id }),
  showToast: (toast) => set({ toast }),
  clearToast: () => set({ toast: undefined }),
  snapshot: () => ({
    version: SNAPSHOT_VERSION,
    exportedAt: new Date().toISOString(),
    tasks: get().tasks,
    projects: get().projects,
    moments: get().moments,
  }),
  importSnapshot: async (snapshot) => {
    // 导入是整体替换，没有后悔药。先把当前数据存一份，导错了还能退回来
    const now = new Date().toISOString()
    const before: OneFlowSnapshot = {
      version: SNAPSHOT_VERSION,
      exportedAt: now,
      tasks: get().tasks,
      projects: get().projects,
      moments: get().moments,
    }
    await saveBackup({ id: PREIMPORT_BACKUP_ID, savedAt: now, snapshot: before })

    await replaceSnapshot(snapshot)
    set({
      tasks: snapshot.tasks,
      projects: snapshot.projects,
      moments: snapshot.moments,
      selectedTaskId: undefined,
    })
    set({
      toast: {
        message: '数据已导入',
        actionLabel: '撤销',
        onAction: async () => {
          await replaceSnapshot(before)
          set({
            tasks: before.tasks,
            projects: before.projects,
            moments: before.moments,
            selectedTaskId: undefined,
          })
        },
      },
    })
  },
  restoreSnapshot: async (snapshot) => {
    await replaceSnapshot(snapshot)
    set({
      tasks: snapshot.tasks,
      projects: snapshot.projects,
      moments: snapshot.moments,
      selectedTaskId: undefined,
    })
  },
}))

export const defaultProjectId = DEFAULT_PROJECT_ID

/** 整体导入前自动留存快照用的备份槽位 */
export const PREIMPORT_BACKUP_ID = 'pre-import'
