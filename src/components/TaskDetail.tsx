import { CalendarDays, Clock3, FolderKanban, ListChecks, Tag, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PRIORITY_LABELS, STATUS_LABELS, type Task, type TaskPriority, type TaskStatus } from '../data/types'
import { useOneFlowStore } from '../store/useOneFlowStore'

export function TaskDetail() {
  const selectedTaskId = useOneFlowStore((state) => state.selectedTaskId)
  const tasks = useOneFlowStore((state) => state.tasks)
  const projects = useOneFlowStore((state) => state.projects)
  const selectTask = useOneFlowStore((state) => state.selectTask)
  const updateTask = useOneFlowStore((state) => state.updateTask)
  const deleteTask = useOneFlowStore((state) => state.deleteTask)
  const showToast = useOneFlowStore((state) => state.showToast)
  const task = tasks.find((item) => item.id === selectedTaskId)
  const [draft, setDraft] = useState<Task | undefined>(task)
  const [tagText, setTagText] = useState(task?.tags.join(', ') ?? '')

  useEffect(() => {
    setDraft(task)
    setTagText(task?.tags.join(', ') ?? '')
  }, [task?.id])

  useEffect(() => {
    if (!selectedTaskId) return
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') selectTask(undefined)
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [selectedTaskId, selectTask])

  if (!task || !draft) return null

  function change(patch: Partial<Task>) {
    const next = { ...draft!, ...patch }
    setDraft(next)
    void updateTask(task!.id, patch)
  }

  function saveTags() {
    const tags = tagText
      .split(/[,，\s]+/)
      .map((tag) => tag.trim().replace(/^#/, ''))
      .filter(Boolean)
      .slice(0, 8)
    const unique = [...new Set(tags)]
    setTagText(unique.join(', '))
    change({ tags: unique })
  }

  return (
    <div className="task-detail-layer" onMouseDown={() => selectTask(undefined)}>
      <aside
        className="task-detail"
        role="dialog"
        aria-modal="true"
        aria-label="任务详情"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="detail-header">
          <span className="eyebrow">任务详情</span>
          <button className="icon-button" onClick={() => selectTask(undefined)} aria-label="关闭任务详情">
            <X size={19} />
          </button>
        </header>

        <main className="detail-body">
          <textarea
            className="detail-title"
            value={draft.title}
            rows={2}
            aria-label="任务标题"
            onChange={(event) => change({ title: event.target.value })}
          />

          <div className="detail-grid">
            <label>
              <span><ListChecks size={15} /> 状态</span>
              <select value={draft.status} onChange={(event) => change({ status: event.target.value as TaskStatus })}>
                {Object.entries(STATUS_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
              </select>
            </label>
            <label>
              <span><Tag size={15} /> 优先级</span>
              <select value={draft.priority} onChange={(event) => change({ priority: event.target.value as TaskPriority })}>
                {Object.entries(PRIORITY_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
              </select>
            </label>
            <label className="field-wide">
              <span><FolderKanban size={15} /> 项目</span>
              <select
                value={draft.projectId ?? ''}
                onChange={(event) => {
                  const projectId = event.target.value || undefined
                  change({ projectId, status: projectId && draft.status === 'inbox' ? 'todo' : draft.status })
                }}
              >
                <option value="">不归属项目</option>
                {projects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}
              </select>
            </label>
            <label>
              <span><CalendarDays size={15} /> 执行日期</span>
              <input type="date" value={draft.plannedDate ?? ''} onChange={(event) => change({ plannedDate: event.target.value || undefined })} />
            </label>
            <label>
              <span><Clock3 size={15} /> 开始时间</span>
              <input type="time" value={draft.plannedTime ?? ''} onChange={(event) => change({ plannedTime: event.target.value || undefined })} />
            </label>
            <label>
              <span>截止日期</span>
              <input type="date" value={draft.dueDate ?? ''} onChange={(event) => change({ dueDate: event.target.value || undefined })} />
            </label>
            <label>
              <span>预计耗时</span>
              <input
                type="number"
                min="5"
                step="5"
                placeholder="分钟"
                value={draft.estimateMinutes ?? ''}
                onChange={(event) => change({ estimateMinutes: event.target.value ? Number(event.target.value) : undefined })}
              />
            </label>
          </div>

          <label className="detail-field">
            <span>标签</span>
            <input
              value={tagText}
              placeholder="沟通, 深度工作"
              onChange={(event) => setTagText(event.target.value)}
              onBlur={saveTags}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  event.currentTarget.blur()
                }
              }}
            />
          </label>

          <label className="detail-field detail-notes">
            <span>备注与上下文</span>
            <textarea
              rows={6}
              value={draft.notes}
              placeholder="补充背景、下一步或需要记住的信息…"
              onChange={(event) => change({ notes: event.target.value })}
            />
          </label>

          <div className="detail-timestamp">
            创建于 {new Date(task.createdAt).toLocaleString('zh-CN')} · 更新于 {new Date(task.updatedAt).toLocaleString('zh-CN')}
          </div>
        </main>

        <footer className="detail-footer">
          <button
            className="button button-primary"
            onClick={() => {
              void useOneFlowStore.getState().completeTask(task.id)
              selectTask(undefined)
            }}
          >
            {task.status === 'done' ? '重新打开' : '完成任务'}
          </button>
          <button
            className="button button-danger-ghost"
            onClick={() => {
              void deleteTask(task.id)
              showToast({ message: '任务已删除', actionLabel: '可在提示中撤销' })
            }}
          >
            <Trash2 size={16} /> 删除
          </button>
        </footer>
      </aside>
    </div>
  )
}