export type TaskStatus = 'inbox' | 'todo' | 'doing' | 'waiting' | 'done'
export type TaskPriority = 'none' | 'low' | 'medium' | 'high'

export interface Task {
  id: string
  title: string
  notes: string
  status: TaskStatus
  priority: TaskPriority
  projectId?: string
  tags: string[]
  dueDate?: string
  plannedDate?: string
  plannedTime?: string
  estimateMinutes?: number
  createdAt: string
  updatedAt: string
  completedAt?: string
}

export interface Project {
  id: string
  name: string
  description: string
  color: string
  createdAt: string
  updatedAt: string
}

/**
 * 时刻下面的一条备注。
 * createdAt 是这条备注被写入的那一刻，精确到毫秒，展示时精确到秒。
 */
export interface MomentNote {
  id: string
  text: string
  createdAt: string
}

/**
 * 时刻：一个时间锚点 + 一条记录 + 若干条备注。
 *
 * record 是按下「记录此刻」时留下的正文，允许为空 —— 先占住时间点，内容之后回来补。
 * notes 是之后陆续追加的备注，每条各自保留自己的写入时刻。
 * capturedAt 是锚点时刻，record 与它同刻；后续备注的时间各自独立。
 */
export interface Moment {
  id: string
  record: string
  notes: MomentNote[]
  /** 归属的任务。一条时刻只属于一个任务，任务被删掉后这里会清空而不是留下悬空引用。 */
  taskId?: string
  capturedAt: string
  createdAt: string
  updatedAt: string
}

export const SNAPSHOT_VERSION = 4 as const

export interface OneFlowSnapshot {
  version: typeof SNAPSHOT_VERSION
  exportedAt: string
  tasks: Task[]
  projects: Project[]
  moments: Moment[]
}

export type TrashKind = 'task' | 'moment' | 'momentNote'

/**
 * 回收站里的一条记录。
 *
 * 删除只是标记，数据还在，于是可以随时放回去 ——
 * toast 上的撤销只有几秒，这里才是长期的后悔药。
 */
export interface TrashEntry {
  id: string
  kind: TrashKind
  deletedAt: string
  /** 删的是时刻下的备注时，记下它原来属于哪条时刻 */
  parentId?: string
  task?: Task
  moment?: Moment
  note?: MomentNote
}

/**
 * 某次危险操作（目前是整体导入）之前自动留存的快照。
 * 放在独立的表里，所以即使数据表被清空，它也还在。
 */
export interface SnapshotBackup {
  id: string
  savedAt: string
  snapshot: OneFlowSnapshot
}

export interface NewTaskInput {
  title: string
  notes?: string
  status?: TaskStatus
  priority?: TaskPriority
  projectId?: string
  tags?: string[]
  dueDate?: string
  plannedDate?: string
  plannedTime?: string
  estimateMinutes?: number
}

export interface NewMomentInput {
  /** 允许省略或留空，得到一个只含时间点的时刻 */
  text?: string
  /** 省略时由数据层取当前时刻 */
  capturedAt?: string
  /** 关联到某个任务 */
  taskId?: string
}

export const STATUS_LABELS: Record<TaskStatus, string> = {
  inbox: '收件箱',
  todo: '待处理',
  doing: '进行中',
  waiting: '等待他人',
  done: '已完成',
}

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  none: '无优先级',
  low: '低',
  medium: '中',
  high: '高',
}
