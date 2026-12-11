import { CalendarDays, Clock3, FolderKanban, Link2Off, ListChecks, Tag, Timer, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { PRIORITY_LABELS, STATUS_LABELS, type Task, type TaskPriority, type TaskStatus } from '../data/types'
import { formatMomentTime } from '../lib/clock'
import { useOneFlowStore } from '../store/useOneFlowStore'

export function TaskDetail() {
  const selectedTaskId = useOneFlowStore((state) => state.selectedTaskId)
  const tasks = useOneFlowStore((state) => state.tasks)
  const projects = useOneFlowStore((state) => state.projects)
  const selectTask = useOneFlowStore((state) => state.selectTask)
  const updateTask = useOneFlowStore((state) => state.updateTask)
  const deleteTask = useOneFlowStore((state) => state.deleteTask)
  const moments = useOneFlowStore((state) => state.moments)
  const createMoment = useOneFlowStore((state) => state.createMoment)
  const linkMoment = useOneFlowStore((state) => state.linkMoment)
  const task = tasks.find((item) => item.id === selectedTaskId)
  const [draft, setDraft] = useState<Task | undefined>(task)
  const [tagText, setTagText] = useState(task?.tags.join(', ') ?? '')
  const [capturing, setCapturing] = useState(false)
  const [captureText, setCaptureText] = useState('')

  const linkedMoments = useMemo(
    () =>
      moments
        .filter((moment) => moment.taskId === selectedTaskId)
        .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt)),
    [moments, selectedTaskId],
  )
  const linkCandidates = useMemo(
    () =>
      moments
        .filter((moment) => !moment.taskId)
        .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))
        .slice(0, 8),
    [moments],
  )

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

  async function captureMoment() {
    const capturedAt = new Date().toISOString()
    await createMoment({ text: captureText.trim(), capturedAt, taskId: task!.id })
    setCaptureText('')
    setCapturing(false)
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

          <section className="detail-moments">
            <div className="detail-moments-head">
              <span><Timer size={15} /> 时刻记录</span>
              <button className="text-button" onClick={() => setCapturing((value) => !value)}>
                {capturing ? '取消' : '+ 记录此刻'}
              </button>
            </div>

            {capturing && (
              <div className="detail-moment-capture">
                <input
                  value={captureText}
                  autoFocus
                  placeholder="这一刻发生了什么？"
                  aria-label="记录此刻的内容"
                  onChange={(event) => setCaptureText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      void captureMoment()
                    }
                    if (event.key === 'Escape') setCapturing(false)
                  }}
                />
                <button className="button button-small button-primary" onClick={() => void captureMoment()}>保存</button>
              </div>
            )}

            {linkedMoments.length === 0 && !capturing ? (
              <p className="detail-moments-empty">还没有关联的时刻。点「记录此刻」把这个任务的时间点钉下来。</p>
            ) : (
              <ul className="detail-moment-list">
                {linkedMoments.map((moment) => (
                  <li key={moment.id}>
                    <time>{formatMomentTime(moment.capturedAt)}</time>
                    <span>{moment.record || '（只有时间点）'}</span>
                    <button
                      className="icon-button subtle"
                      onClick={() => void linkMoment(moment.id, undefined)}
                      aria-label="取消关联这条时刻"
                      title="取消关联"
                    >
                      <Link2Off size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {linkCandidates.length > 0 && (
              <select
                className="detail-moment-picker"
                value=""
                aria-label="关联已有时刻"
                onChange={(event) => {
                  if (event.target.value) void linkMoment(event.target.value, task!.id)
                }}
              >
                <option value="">关联已有时刻…</option>
                {linkCandidates.map((moment) => (
                  <option key={moment.id} value={moment.id}>
                    {formatMomentTime(moment.capturedAt)} {moment.record || '（只有时间点）'}
                  </option>
                ))}
              </select>
            )}
          </section>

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
              // 删除后的撤销提示由 store 统一提供，这里不再重复弹一次
              void deleteTask(task.id)
            }}
          >
            <Trash2 size={16} /> 删除
          </button>
        </footer>
      </aside>
    </div>
  )
}