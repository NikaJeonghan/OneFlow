import Dexie, { type EntityTable } from 'dexie'
import type { OneFlowSnapshot, Project, Task } from './types'

interface AppMeta {
  key: string
  value: string
}

class OneFlowDatabase extends Dexie {
  tasks!: EntityTable<Task, 'id'>
  projects!: EntityTable<Project, 'id'>
  meta!: EntityTable<AppMeta, 'key'>

  constructor() {
    super('oneflow-db')
    this.version(1).stores({
      tasks: 'id,status,projectId,plannedDate,dueDate,updatedAt',
      projects: 'id,updatedAt',
      meta: 'key',
    })
  }
}

export const db = new OneFlowDatabase()

export const DEFAULT_PROJECT_ID = 'personal-plan'

export async function initialiseDatabase(): Promise<{ tasks: Task[]; projects: Project[] }> {
  const initialised = await db.meta.get('initialised')
  if (!initialised) {
    const now = new Date().toISOString()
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
    await db.meta.put({ key: 'initialised', value: '1' })
  }

  const [tasks, projects] = await Promise.all([
    db.tasks.orderBy('updatedAt').reverse().toArray(),
    db.projects.orderBy('updatedAt').reverse().toArray(),
  ])
  return { tasks, projects }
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

export async function replaceSnapshot(snapshot: OneFlowSnapshot): Promise<void> {
  await db.transaction('rw', db.tasks, db.projects, async () => {
    await db.tasks.clear()
    await db.projects.clear()
    if (snapshot.tasks.length) await db.tasks.bulkPut(snapshot.tasks)
    if (snapshot.projects.length) await db.projects.bulkPut(snapshot.projects)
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

export function parseSnapshot(raw: string): OneFlowSnapshot {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('文件不是有效的 JSON')
  }

  if (!parsed || typeof parsed !== 'object') throw new Error('文件结构不正确')
  const candidate = parsed as Partial<OneFlowSnapshot>
  if (candidate.version !== 1) throw new Error('不支持该 OneFlow 数据版本')
  if (!Array.isArray(candidate.tasks) || !candidate.tasks.every(isTask)) throw new Error('任务数据格式不正确')
  if (!Array.isArray(candidate.projects) || !candidate.projects.every(isProject)) throw new Error('项目数据格式不正确')

  return candidate as OneFlowSnapshot
}