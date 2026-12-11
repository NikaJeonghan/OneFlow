import { ArrowRight, CalendarDays, CheckCircle2, Clock3, Coffee, Inbox, Sparkles } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { QuickCapture } from '../components/QuickCapture'
import { TaskRow } from '../components/TaskRow'
import type { Task } from '../data/types'
import { formatChineseDate, greetingForHour, isOverdue, todayKey, toDateKey } from '../lib/date'
import { useOneFlowStore } from '../store/useOneFlowStore'

const priorityWeight = { high: 3, medium: 2, low: 1, none: 0 }

export function TodayPage() {
  const navigate = useNavigate()
  const tasks = useOneFlowStore((state) => state.tasks)
  const projects = useOneFlowStore((state) => state.projects)
  const selectTask = useOneFlowStore((state) => state.selectTask)
  const today = todayKey()

  const schedule = useMemo(() => {
    const active = tasks.filter((task) => task.status !== 'done' && task.plannedDate === today)
    return [...active].sort((a, b) => {
      const timeA = a.plannedTime ?? '23:59'
      const timeB = b.plannedTime ?? '23:59'
      if (timeA !== timeB) return timeA.localeCompare(timeB)
      return priorityWeight[b.priority] - priorityWeight[a.priority]
    })
  }, [tasks, today])

  const dueToday = tasks.filter((task) => task.status !== 'done' && task.dueDate === today)
  const overdue = tasks.filter((task) => task.status !== 'done' && isOverdue(task.dueDate))
  const completedToday = tasks.filter((task) => task.status === 'done' && task.completedAt && toDateKey(new Date(task.completedAt)) === today)
  const focusTasks = [...new Set([...schedule, ...dueToday])]
    .sort((a, b) => priorityWeight[b.priority] - priorityWeight[a.priority])
    .slice(0, 3)
  const totalForToday = new Set([...schedule, ...dueToday].map((task) => task.id)).size
  const progress = totalForToday + completedToday.length
    ? Math.round((completedToday.length / (totalForToday + completedToday.length)) * 100)
    : 0
  const inboxCount = tasks.filter((task) => task.status === 'inbox').length
  // 已完成的任务如果不在项目看板里就没人看得见了，这里留一个回顾入口
  const recentlyDone = useMemo(
    () =>
      [...tasks]
        .filter((task) => task.status === 'done' && task.completedAt)
        .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
        .slice(0, 5),
    [tasks],
  )

  function projectFor(task: Task) {
    return projects.find((project) => project.id === task.projectId)
  }

  return (
    <div className="page today-page">
      <section className="today-intro">
        <div>
          <span className="eyebrow">TODAY · {formatChineseDate()}</span>
          <h1>{greetingForHour()}，先照顾好最重要的事。</h1>
          <p>今天不必完成所有事情，只需要让少数真正重要的事向前一步。</p>
        </div>
        <div className="day-progress" aria-label={`今日完成进度 ${progress}%`}>
          <div className="progress-ring" style={{ '--progress': `${progress * 3.6}deg` } as React.CSSProperties}>
            <strong>{progress}%</strong><span>今日完成</span>
          </div>
        </div>
      </section>

      <QuickCapture mode="today" />

      <section className="today-grid">
        <div className="focus-column">
          <div className="section-heading">
            <div><span className="section-kicker"><Sparkles size={14} /> 聚焦</span><h2>今天的三件事</h2></div>
            <span className="section-caption">{focusTasks.length}/3 已选择</span>
          </div>

          <div className="focus-list">
            {focusTasks.length === 0 ? (
              <div className="empty-card focus-empty">
                <span className="empty-icon"><Coffee size={26} /></span>
                <h3>今天的空间还很开阔</h3>
                <p>从上面的输入框添加一项任务，或者去收件箱整理一条积压的想法。</p>
                <button className="text-button" onClick={() => navigate('/inbox')}>去收件箱 <ArrowRight size={15} /></button>
              </div>
            ) : focusTasks.map((task, index) => (
              <div className="focus-item" key={task.id} data-index={index + 1}>
                <span className="focus-number">0{index + 1}</span>
                <TaskRow task={task} project={projectFor(task)} onOpen={() => selectTask(task.id)} />
              </div>
            ))}
          </div>
        </div>

        <aside className="agenda-card">
          <div className="section-heading compact-heading">
            <div><span className="section-kicker"><Clock3 size={14} /> 节奏</span><h2>今日安排</h2></div>
            <button className="icon-button subtle" onClick={() => navigate('/calendar')} aria-label="打开日历"><CalendarDays size={18} /></button>
          </div>

          <div className="agenda-timeline">
            {schedule.length === 0 && <div className="timeline-empty">还没有安排时间块。<br />为一件重点任务留出空间。</div>}
            {schedule.map((task) => (
              <button className="agenda-slot" key={task.id} onClick={() => selectTask(task.id)}>
                <time>{task.plannedTime ?? '待定'}</time>
                <i style={{ backgroundColor: projectFor(task)?.color ?? '#2F7C65' }} />
                <span><strong>{task.title}</strong><small>{projectFor(task)?.name ?? '个人任务'}</small></span>
              </button>
            ))}
          </div>

          <div className="agenda-summary">
            <div><span className="summary-number">{overdue.length}</span><small>已逾期</small></div>
            <div><span className="summary-number">{inboxCount}</span><small>待整理</small></div>
            <div><span className="summary-number">{completedToday.length}</span><small>已完成</small></div>
          </div>

          {overdue.length > 0 && (
            <button className="overdue-note" onClick={() => selectTask(overdue[0].id)}>
              <CheckCircle2 size={16} /> 有 {overdue.length} 项已逾期，先处理最小的一步。
            </button>
          )}
        </aside>
      </section>

      {recentlyDone.length > 0 && (
        <section className="today-overview today-done">
          <div className="section-heading">
            <div><span className="section-kicker"><CheckCircle2 size={14} /> 回顾</span><h2>最近完成</h2></div>
            <span className="section-caption">点左侧圆圈可以重新打开</span>
          </div>
          <div className="overview-list">
            {recentlyDone.map((task) => (
              <TaskRow key={task.id} task={task} project={projectFor(task)} onOpen={() => selectTask(task.id)} />
            ))}
          </div>
        </section>
      )}

      <section className="today-overview">
        <div className="section-heading">
          <div><span className="section-kicker"><Inbox size={14} /> 全部行动</span><h2>今天需要留意</h2></div>
          <span className="section-caption">{dueToday.length} 项今日截止</span>
        </div>
        <div className="overview-list">
          {[...schedule, ...dueToday.filter((task) => !schedule.some((item) => item.id === task.id))].map((task) => (
            <TaskRow key={task.id} task={task} project={projectFor(task)} onOpen={() => selectTask(task.id)} />
          ))}
          {schedule.length === 0 && dueToday.length === 0 && <p className="muted-line">目前没有今日安排的截止事项。</p>}
        </div>
      </section>
    </div>
  )
}