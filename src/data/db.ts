import Dexie, { type EntityTable } from 'dexie'
import type { Moment, MomentNote, OneFlowSnapshot, Project, SnapshotBackup, Task, TrashEntry } from './types'

interface AppMeta {
  key: string
  /** 目录句柄这类对象也能存，IndexedDB 接受任何可结构化克隆的值 */
  value: unknown
}

class OneFlowDatabase extends Dexie {
  tasks!: EntityTable<Task, 'id'>
  projects!: EntityTable<Project, 'id'>
  moments!: EntityTable<Moment, 'id'>
  backups!: EntityTable<SnapshotBackup, 'id'>
  trash!: EntityTable<TrashEntry, 'id'>
  meta!: EntityTable<AppMeta, 'key'>

  constructor() {
    super('oneflow-db')
    this.version(1).stores({
      tasks: 'id,status,projectId,plannedDate,dueDate,updatedAt',
      projects: 'id,updatedAt',
      meta: 'key',
    })
    this.version(2).stores({
      moments: 'id,capturedAt',
    })
    // 时刻升级为「一个锚点 + 多条备注」：旧的 note 字符串变成第一条备注
    this.version(3).stores({ moments: 'id,capturedAt' }).upgrade(async (tx) => {
      await tx.table('moments').toCollection().modify((raw: unknown) => {
        const record = raw as { note?: string; capturedAt: string; notes?: MomentNote[] }
        if (!record.notes && typeof record.note === 'string') {
          record.notes = [{ id: makeNoteId(), text: record.note, createdAt: record.capturedAt }]
          delete record.note
        }
      })
    })
    // 记录与备注拆开：原来第一条备注就是记录本身，其余备注原样保留
    this.version(4).stores({ moments: 'id,capturedAt' }).upgrade(async (tx) => {
      await tx.table('moments').toCollection().modify((raw: unknown) => {
        const record = raw as { record?: string; note?: string; notes?: MomentNote[] }
        if (typeof record.record === 'string') return
        if (Array.isArray(record.notes)) {
          record.record = record.notes[0]?.text ?? ''
          record.notes = record.notes.slice(1)
          delete record.note
          return
        }
        if (typeof record.note === 'string') {
          record.record = record.note
          record.notes = []
          delete record.note
        }
      })
    })
    // 自动备份单独放一张表：整体导入会清空数据表，但备份表不受影响
    this.version(5).stores({ backups: 'id,savedAt' })
    // 回收站同理：删除只是标记，数据仍在，随时可以放回去
    this.version(6).stores({ trash: 'id,kind,deletedAt' })
    // 时刻可以归属到某个任务，给 taskId 建索引方便查
    this.version(7).stores({ moments: 'id,capturedAt,taskId' })
  }
}

function makeNoteId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const db = new OneFlowDatabase()

export const DEFAULT_PROJECT_ID = 'personal-plan'

export async function initialiseDatabase(): Promise<{ tasks: Task[]; projects: Project[]; moments: Moment[]; trash: TrashEntry[] }> {
  const initialised = await db.meta.get('initialised')
  const now = new Date().toISOString()
  // 默认项目缺失就补回来：导入过空快照之后，空间里至少要有一个可用项目
  if ((await db.projects.count()) === 0) {
    await db.projects.add({
      id: DEFAULT_PROJECT_ID,
      name: '个人事务',
      description: '日常计划、学习与生活事项',
      color: '#2F7C65',
      createdAt: now,
      updatedAt: now,
    })
  }
  if (!initialised) {
    await db.meta.put({ key: 'initialised', value: '1' })
  }

  const [tasks, projects, moments, trash] = await Promise.all([
    db.tasks.orderBy('updatedAt').reverse().toArray(),
    db.projects.orderBy('updatedAt').reverse().toArray(),
    db.moments.orderBy('capturedAt').reverse().toArray(),
    db.trash.orderBy('deletedAt').reverse().toArray(),
  ])
  return { tasks, projects, moments, trash }
}

export async function saveTask(task: Task): Promise<void> {
  await db.tasks.put(task)
}

export async function removeTask(taskId: string): Promise<void> {
  await db.tasks.delete(taskId)
}

export async function saveProject(project: Project): Promise<void> {
  await db.projects.put(project)
}

export async function saveBackup(backup: SnapshotBackup): Promise<void> {
  await db.backups.put(backup)
}

export async function readBackup(id: string): Promise<SnapshotBackup | undefined> {
  return db.backups.get(id)
}

export async function removeBackup(id: string): Promise<void> {
  await db.backups.delete(id)
}

export async function readMeta<T>(key: string): Promise<T | undefined> {
  const row = await db.meta.get(key)
  return row?.value as T | undefined
}

export async function writeMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value })
}

export async function removeMeta(key: string): Promise<void> {
  await db.meta.delete(key)
}

export async function saveTrash(entry: TrashEntry): Promise<void> {
  await db.trash.put(entry)
}

export async function readTrash(id: string): Promise<TrashEntry | undefined> {
  return db.trash.get(id)
}

export async function readAllTrash(): Promise<TrashEntry[]> {
  return db.trash.orderBy('deletedAt').reverse().toArray()
}

export async function removeTrash(id: string): Promise<void> {
  await db.trash.delete(id)
}

export async function clearTrash(): Promise<void> {
  await db.trash.clear()
}

export async function saveMoment(moment: Moment): Promise<void> {
  await db.moments.put(moment)
}

export async function removeMoment(momentId: string): Promise<void> {
  await db.moments.delete(momentId)
}

export async function replaceSnapshot(snapshot: OneFlowSnapshot): Promise<void> {
  await db.transaction('rw', db.tasks, db.projects, db.moments, db.trash, async () => {
    await db.tasks.clear()
    await db.projects.clear()
    await db.moments.clear()
    // 回收站里的条目指向旧数据，整体替换后已经没有意义
    await db.trash.clear()
    if (snapshot.tasks.length) await db.tasks.bulkPut(snapshot.tasks)
    if (snapshot.projects.length) await db.projects.bulkPut(snapshot.projects)
    if (snapshot.moments.length) await db.moments.bulkPut(snapshot.moments)
  })
}

function isTask(value: unknown): value is Task {
  if (!value || typeof value !== 'object') return false
  const task = value as Partial<Task>
  return (
    typeof task.id === 'string' &&
    typeof task.title === 'string' &&
    task.title.trim().length > 0 &&
    typeof task.notes === 'string' &&
    typeof task.status === 'string' &&
    ['inbox', 'todo', 'doing', 'waiting', 'done'].includes(task.status) &&
    typeof task.priority === 'string' &&
    ['none', 'low', 'medium', 'high'].includes(task.priority) &&
    Array.isArray(task.tags) &&
    task.tags.every((tag) => typeof tag === 'string') &&
    typeof task.createdAt === 'string' &&
    typeof task.updatedAt === 'string'
  )
}

function isProject(value: unknown): value is Project {
  if (!value || typeof value !== 'object') return false
  const project = value as Partial<Project>
  return (
    typeof project.id === 'string' &&
    typeof project.name === 'string' &&
    project.name.trim().length > 0 &&
    typeof project.description === 'string' &&
    typeof project.color === 'string' &&
    typeof project.createdAt === 'string' &&
    typeof project.updatedAt === 'string'
  )
}

function isMomentNote(value: unknown): value is MomentNote {
  if (!value || typeof value !== 'object') return false
  const note = value as Partial<MomentNote>
  return (
    typeof note.id === 'string' &&
    typeof note.text === 'string' &&
    note.text.trim().length > 0 &&
    typeof note.createdAt === 'string' &&
    !Number.isNaN(Date.parse(note.createdAt))
  )
}

function isMoment(value: unknown): value is Moment {
  if (!value || typeof value !== 'object') return false
  const moment = value as Partial<Moment>
  return (
    typeof moment.id === 'string' &&
    typeof moment.record === 'string' &&
    Array.isArray(moment.notes) &&
    moment.notes.every(isMomentNote) &&
    (moment.taskId === undefined || typeof moment.taskId === 'string') &&
    typeof moment.capturedAt === 'string' &&
    !Number.isNaN(Date.parse(moment.capturedAt)) &&
    typeof moment.createdAt === 'string' &&
    typeof moment.updatedAt === 'string'
  )
}

/**
 * 把历史快照里的时刻升级成当前的「锚点 + 记录 + 备注」结构。
 * 版本 2 只有一句 note，版本 3 的第一条备注就是记录本身。
 *
 * 按快照版本号判断，而不是靠字段是否齐全来猜，
 * 否则版本 4 里 record 写错类型的记录会被悄悄当成版本 3 吞掉。
 */
function upgradeMoment(value: unknown, version: number): Moment {
  const raw = value as {
    id: string
    record?: unknown
    note?: unknown
    notes?: unknown
    taskId?: unknown
    capturedAt: string
    createdAt: string
    updatedAt: string
  }
  const base = { id: raw.id, capturedAt: raw.capturedAt, createdAt: raw.createdAt, updatedAt: raw.updatedAt }

  if (version >= 4) {
    // 保持原样交给校验，record 类型不对时直接判为不合法
    return {
      ...base,
      record: raw.record as string,
      notes: (Array.isArray(raw.notes) ? raw.notes : []) as MomentNote[],
      ...(typeof raw.taskId === 'string' ? { taskId: raw.taskId } : {}),
    }
  }
  if (version === 3) {
    const notes = Array.isArray(raw.notes) ? (raw.notes as MomentNote[]) : []
    return { ...base, record: notes[0]?.text ?? '', notes: notes.slice(1) }
  }
  return { ...base, record: typeof raw.note === 'string' ? raw.note : '', notes: [] }
}

export function parseSnapshot(raw: string): OneFlowSnapshot {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('文件不是有效的 JSON')
  }

  if (!parsed || typeof parsed !== 'object') throw new Error('文件结构不正确')
  const candidate = parsed as {
    version?: number
    exportedAt?: string
    tasks?: unknown
    projects?: unknown
    moments?: unknown
  }
  // 版本 1 没有时刻，版本 2 的一句 note 和版本 3 的第一条备注都要往上升级
  if (candidate.version !== 1 && candidate.version !== 2 && candidate.version !== 3 && candidate.version !== 4) {
    throw new Error('不支持该 OneFlow 数据版本')
  }
  if (!Array.isArray(candidate.tasks) || !candidate.tasks.every(isTask)) throw new Error('任务数据格式不正确')
  if (!Array.isArray(candidate.projects) || !candidate.projects.every(isProject)) throw new Error('项目数据格式不正确')

  const rawMoments = candidate.version === 1 ? [] : candidate.moments ?? []
  if (!Array.isArray(rawMoments)) throw new Error('时刻数据格式不正确')
  const moments = rawMoments.map((raw) => upgradeMoment(raw, candidate.version as number))
  if (!moments.every(isMoment)) throw new Error('时刻数据格式不正确')

  return {
    version: 4,
    exportedAt: candidate.exportedAt ?? new Date().toISOString(),
    tasks: candidate.tasks as Task[],
    projects: candidate.projects as Project[],
    moments,
  }
}
