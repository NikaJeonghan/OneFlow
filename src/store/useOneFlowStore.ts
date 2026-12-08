import { create } from 'zustand'
import {
  DEFAULT_PROJECT_ID,
  initialiseDatabase,
  removeTask,
  replaceSnapshot,
  saveProject,
  saveTask,
} from '../data/db'
import type { NewTaskInput, OneFlowSnapshot, Project, Task, TaskStatus } from '../data/types'

interface ToastState {
  message: string
  actionLabel?: string
  onAction?: () => void
}

interface OneFlowState {
  tasks: Task[]
  projects: Project[]
  ready: boolean
  selectedTaskId?: string
  toast?: ToastState
  initialise: () => Promise<void>
  createTask: (input: NewTaskInput) => Promise<Task>
  updateTask: (id: string, patch: Partial<Task>) => Promise<void>
  completeTask: (id: string) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  createProject: (name: string, color: string, description?: string) => Promise<Project>
  selectTask: (id?: string) => void
  showToast: (toast: ToastState) => void
  clearToast: () => void
  snapshot: () => OneFlowSnapshot
  importSnapshot: (snapshot: OneFlowSnapshot) => Promise<void>
}

let initialising = false

function makeId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const useOneFlowStore = create<OneFlowState>((set, get) => ({
  tasks: [],
  projects: [],
  ready: false,
  selectedTaskId: undefined,
  toast: undefined,

  initialise: async () => {
    if (get().ready || initialising) return
    initialising = true
    try {
      const data = await initialiseDatabase()
      set({ ...data, ready: true })
    } finally {
      initialising = false
    }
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
    set((state) => ({
      tasks: state.tasks.filter((task) => task.id !== id),
      selectedTaskId: state.selectedTaskId === id ? undefined : state.selectedTaskId,
      toast: {
        message: '任务已删除',
        actionLabel: '撤销',
        onAction: async () => {
          await saveTask(current)
          set((state) => ({ tasks: [current, ...state.tasks] }))
        },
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

  selectTask: (id) => set({ selectedTaskId: id }),
  showToast: (toast) => set({ toast }),
  clearToast: () => set({ toast: undefined }),
  snapshot: () => ({
    version: 1,
    exportedAt: new Date().toISOString(),
    tasks: get().tasks,
    projects: get().projects,
  }),
  importSnapshot: async (snapshot) => {
    await replaceSnapshot(snapshot)
    set({ tasks: snapshot.tasks, projects: snapshot.projects, selectedTaskId: undefined })
  },
}))

export const defaultProjectId = DEFAULT_PROJECT_ID