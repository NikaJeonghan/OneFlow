import { Check, Clock3, Flag } from 'lucide-react'
import { PRIORITY_LABELS, type Project, type Task } from '../data/types'
import { useOneFlowStore } from '../store/useOneFlowStore'
import { formatEstimate, isOverdue } from '../lib/date'

interface TaskRowProps {
  task: Task
  project?: Project
  onOpen: () => void
  compact?: boolean
}

export function TaskRow({ task, project, onOpen, compact = false }: TaskRowProps) {
  const completed = task.status === 'done'
  const overdue = !completed && isOverdue(task.dueDate)

  return (
    <article
      className={`task-row ${completed ? 'is-completed' : ''} ${compact ? 'is-compact' : ''}`}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onOpen()
      }}
      role="button"
      tabIndex={0}
    >
      <button
        className={`task-check ${completed ? 'is-checked' : ''}`}
        aria-label={completed ? '重新打开任务' : '完成任务'}
        onClick={(event) => {
          event.stopPropagation()
          void useOneFlowStore.getState().completeTask(task.id)
        }}
      >
        {completed && <Check size={14} strokeWidth={3} />}
      </button>
      <div className="task-row-main">
        <div className="task-title-line">
          <span className="task-title">{task.title}</span>
          {task.priority !== 'none' && (
            <span className={`priority-mark priority-${task.priority}`} title={`优先级：${PRIORITY_LABELS[task.priority]}`}>
              <Flag size={12} fill="currentColor" />
              {PRIORITY_LABELS[task.priority]}
            </span>
          )}
        </div>
        <div className="task-meta">
          {project && (
            <span className="project-meta">
              <i style={{ backgroundColor: project.color }} />
              {project.name}
            </span>
          )}
          {task.plannedTime && (
            <span>
              <Clock3 size={12} /> {task.plannedTime}
            </span>
          )}
          {task.estimateMinutes && (
            <span>
              <Clock3 size={12} /> {formatEstimate(task.estimateMinutes)}
            </span>
          )}
          {task.dueDate && (
            <span className={overdue ? 'is-overdue' : ''}>截止 {task.dueDate.slice(5).replace('-', '/')}</span>
          )}
          {task.tags.slice(0, 2).map((tag) => (
            <span className="tag" key={tag}>#{tag}</span>
          ))}
        </div>
      </div>
      {task.status === 'doing' && <span className="status-dot is-doing">进行中</span>}
      {task.status === 'waiting' && <span className="status-dot is-waiting">等待</span>}
    </article>
  )
}