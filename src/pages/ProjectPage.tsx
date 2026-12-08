import { ArrowLeft, Columns3, List, Plus, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { QuickCapture } from '../components/QuickCapture'
import { TaskRow } from '../components/TaskRow'
import { STATUS_LABELS, type Task, type TaskStatus } from '../data/types'
import { useOneFlowStore } from '../store/useOneFlowStore'

const boardColumns: Array<{ status: TaskStatus; hint: string }> = [
  { status: 'todo', hint: '已经清楚，等待开始' },
  { status: 'doing', hint: '正在推进' },
  { status: 'waiting', hint: '等待反馈或外部条件' },
  { status: 'done', hint: '已经产生结果' },
]

export function ProjectPage() {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const projects = useOneFlowStore((state) => state.projects)
  const tasks = useOneFlowStore((state) => state.tasks)
  const selectTask = useOneFlowStore((state) => state.selectTask)
  const [view, setView] = useState<'list' | 'board'>('list')
  const project = projects.find((item) => item.id === projectId)
  const projectTasks = useMemo(() => tasks.filter((task) => task.projectId === projectId), [tasks, projectId])

  if (!project) {
    return <div className="page"><div className="empty-state"><h1>没有找到这个项目</h1><button className="button" onClick={() => navigate('/projects')}>返回项目列表</button></div></div>
  }

  const done = projectTasks.filter((task) => task.status === 'done').length
  const progress = projectTasks.length ? Math.round((done / projectTasks.length) * 100) : 0

  function cardsFor(status: TaskStatus) {
    return projectTasks.filter((task) => task.status === status || (status === 'todo' && task.status === 'inbox'))
  }

  return (
    <div className="page project-detail-page" style={{ '--project-color': project.color } as React.CSSProperties}>
      <button className="back-link" onClick={() => navigate('/projects')}><ArrowLeft size={16} /> 所有项目</button>

      <section className="project-hero">
        <div className="project-hero-copy">
          <span className="project-dot" />
          <span className="eyebrow">PROJECT · {projectTasks.length} 项行动</span>
          <h1>{project.name}</h1>
          <p>{project.description || '给这个项目添加一段清晰的完成定义。'}</p>
        </div>
        <div className="project-progress-panel">
          <strong>{progress}%</strong><span>整体进度</span>
          <div className="progress-track"><i style={{ width: `${progress}%` }} /></div>
          <small>{done} 已完成 · {projectTasks.length - done} 待推进</small>
        </div>
      </section>

      <QuickCapture mode="project" projectId={project.id} placeholder="为这个项目添加下一步行动…" />

      <div className="content-toolbar">
        <div className="segmented">
          <button className={view === 'list' ? 'is-active' : ''} onClick={() => setView('list')}><List size={16} /> 列表</button>
          <button className={view === 'board' ? 'is-active' : ''} onClick={() => setView('board')}><Columns3 size={16} /> 看板</button>
        </div>
        <span className="toolbar-note"><Sparkles size={15} /> 下一步要足够具体</span>
      </div>

      {view === 'list' ? (
        <section className="list-card project-task-list">
          {projectTasks.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon"><Plus size={27} /></span>
              <h2>这个项目还没有任务</h2>
              <p>从上面的输入框写下第一个具体的下一步。</p>
            </div>
          ) : projectTasks.map((task) => <TaskRow key={task.id} task={task} project={project} onOpen={() => selectTask(task.id)} />)}
        </section>
      ) : (
        <section className="kanban-board">
          {boardColumns.map((column) => {
            const items = cardsFor(column.status)
            return (
              <div className="kanban-column" key={column.status}>
                <header><span>{STATUS_LABELS[column.status]}</span><em>{items.length}</em></header>
                <p>{column.hint}</p>
                <div className="kanban-cards">
                  {items.map((task: Task) => (
                    <button className="kanban-card" key={task.id} onClick={() => selectTask(task.id)}>
                      <span className={`priority-strip priority-${task.priority}`} />
                      <strong>{task.title}</strong>
                      <small>{task.dueDate ? `截止 ${task.dueDate.slice(5).replace('-', '/')}` : '未设置截止日期'}</small>
                      {task.tags.length > 0 && <span className="kanban-tags">{task.tags.slice(0, 2).map((tag) => `#${tag}`).join(' ')}</span>}
                    </button>
                  ))}
                  {items.length === 0 && <span className="kanban-empty">暂无任务</span>}
                </div>
              </div>
            )
          })}
        </section>
      )}
    </div>
  )
}