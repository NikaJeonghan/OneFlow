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

export interface OneFlowSnapshot {
  version: 1
  exportedAt: string
  tasks: Task[]
  projects: Project[]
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