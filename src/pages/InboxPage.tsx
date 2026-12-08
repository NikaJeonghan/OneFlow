import { ArrowRight, CheckCircle2, Inbox, ListFilter, MoveRight, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { QuickCapture } from '../components/QuickCapture'
import { TaskRow } from '../components/TaskRow'
import type { Task } from '../data/types'
import { todayKey } from '../lib/date'
import { useOneFlowStore } from '../store/useOneFlowStore'

export function InboxPage() {
  const navigate = useNavigate()
  const tasks = useOneFlowStore((state) => state.tasks)
  const projects = useOneFlowStore((state) => state.projects)
  const updateTask = useOneFlowStore((state) => state.updateTask)
  const selectTask = useOneFlowStore((state) => state.selectTask)
  const showToast = useOneFlowStore((state) => state.showToast)
  const [filter, setFilter] = useState<'all' | 'no-project'>('all')
  const inbox = tasks.filter((task) => task.status === 'inbox')
  const visible = filter === 'no-project' ? inbox.filter((task) => !task.projectId) : inbox

  function projectFor(task: Task) {
    return projects.find((project) => project.id === task.projectId)
  }

  async function scheduleToday(task: Task) {
    await updateTask(task.id, { status: 'todo', plannedDate: todayKey() })
    showToast({ message: '任务已加入今天' })
  }

  return (
    <div className="page inbox-page">
      <section className="page-intro split-intro">
        <div>
          <span className="eyebrow">CAPTURE · 收件箱</span>
          <h1>把杂音放下，把下一步捡起来。</h1>
          <p>这里收纳还没决定归属的念头。一次整理一件，直到它变得清楚。</p>
        </div>
        <div className="inbox-stat">
          <span>{inbox.length}</span><small>件等待整理</small>
        </div>
      </section>

      <QuickCapture mode="inbox" />

      <div className="content-toolbar">
        <div className="segmented">
          <button className={filter === 'all' ? 'is-active' : ''} onClick={() => setFilter('all')}><Inbox size={15} /> 全部</button>
          <button className={filter === 'no-project' ? 'is-active' : ''} onClick={() => setFilter('no-project')}><ListFilter size={15} /> 未归属</button>
        </div>
        <span className="toolbar-note"><Sparkles size={15} /> 先行动，再分类</span>
      </div>

      <section className="list-card inbox-list-card">
        {visible.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon"><CheckCircle2 size={28} /></span>
            <h2>{inbox.length === 0 ? '收件箱已经清空' : '没有符合筛选的任务'}</h2>
            <p>{inbox.length === 0 ? '新的想法会先来到这里，之后你可以在安静的时候整理它。' : '切换到“全部”查看其余待整理内容。'}</p>
            <button className="button button-primary" onClick={() => navigate('/today')}>回到今天 <ArrowRight size={16} /></button>
          </div>
        ) : visible.map((task) => (
          <div className="inbox-row" key={task.id}>
            <TaskRow task={task} project={projectFor(task)} onOpen={() => selectTask(task.id)} />
            <div className="inbox-actions">
              <select
                aria-label={`为“${task.title}”选择项目`}
                value={task.projectId ?? ''}
                onChange={(event) => {
                  const projectId = event.target.value || undefined
                  void updateTask(task.id, { projectId, status: projectId ? 'todo' : 'inbox' })
                }}
              >
                <option value="">归属项目…</option>
                {projects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}
              </select>
              <button className="button button-small" onClick={() => void scheduleToday(task)}><MoveRight size={14} /> 加入今天</button>
            </div>
          </div>
        ))}
      </section>

      <section className="process-note">
        <div><span>01</span><strong>捕捉</strong><p>不打断当前思路，随手记录。</p></div>
        <i />
        <div><span>02</span><strong>澄清</strong><p>决定它是否需要行动。</p></div>
        <i />
        <div><span>03</span><strong>安排</strong><p>放进项目或今天，给它时间。</p></div>
      </section>
    </div>
  )
}