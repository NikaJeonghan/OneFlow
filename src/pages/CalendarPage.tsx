import { addDays, format, isSameDay, startOfWeek } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import { CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Clock3, GripVertical } from 'lucide-react'
import { useState } from 'react'
import type { Task } from '../data/types'
import { isOverdue, toDateKey } from '../lib/date'
import { useOneFlowStore } from '../store/useOneFlowStore'

export function CalendarPage() {
  const tasks = useOneFlowStore((state) => state.tasks)
  const updateTask = useOneFlowStore((state) => state.updateTask)
  const selectTask = useOneFlowStore((state) => state.selectTask)
  const showToast = useOneFlowStore((state) => state.showToast)
  const [anchor, setAnchor] = useState(new Date())
  const [draggingId, setDraggingId] = useState<string>()
  const weekStart = startOfWeek(anchor, { weekStartsOn: 1 })
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index))
  const activeTasks = tasks.filter((task) => task.status !== 'done')
  const unscheduled = activeTasks
    .filter((task) => !task.plannedDate)
    .sort((a, b) => Number(isOverdue(b.dueDate)) - Number(isOverdue(a.dueDate)))

  async function schedule(task: Task, date: string) {
    await updateTask(task.id, { plannedDate: date, status: task.status === 'inbox' ? 'todo' : task.status })
    setDraggingId(undefined)
    showToast({ message: `已安排到 ${format(new Date(`${date}T12:00:00`), 'M月d日', { locale: zhCN })}` })
  }

  return (
    <div className="page calendar-page">
      <section className="page-intro split-intro calendar-intro">
        <div>
          <span className="eyebrow">CALENDAR · 时间</span>
          <h1>给重要的行动，留出真实的时间。</h1>
          <p>把待安排任务拖到某一天。日历记录的是你计划何时执行，截止日期仍可独立存在。</p>
        </div>
        <div className="week-controls">
          <button className="icon-button" onClick={() => setAnchor(addDays(anchor, -7))} aria-label="上一周"><ChevronLeft size={19} /></button>
          <button className="button button-quiet" onClick={() => setAnchor(new Date())}><CalendarRange size={16} /> 本周</button>
          <button className="icon-button" onClick={() => setAnchor(addDays(anchor, 7))} aria-label="下一周"><ChevronRight size={19} /></button>
        </div>
      </section>

      <div className="calendar-range">
        <CalendarDays size={17} />
        <strong>{format(weekStart, 'yyyy年M月d日')}</strong>
        <span>— {format(addDays(weekStart, 6), 'M月d日')}</span>
      </div>

      <section className="calendar-layout">
        <aside className="unscheduled-panel">
          <header><span className="eyebrow">待安排</span><strong>{unscheduled.length}</strong></header>
          <p>拖动任务到右侧日期，或点击任务设置执行日期。</p>
          <div className="unscheduled-list">
            {unscheduled.length === 0 && <div className="calm-empty">所有任务都已经安排。</div>}
            {unscheduled.map((task) => (
              <div
                className={`unscheduled-task ${draggingId === task.id ? 'is-dragging' : ''}`}
                key={task.id}
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData('text/task-id', task.id)
                  event.dataTransfer.setData('text/plain', task.id)
                  setDraggingId(task.id)
                }}
                onDragEnd={() => setDraggingId(undefined)}
                onClick={() => selectTask(task.id)}
              >
                <GripVertical size={15} />
                <span><strong>{task.title}</strong><small>{task.estimateMinutes ? `${task.estimateMinutes} 分钟` : '未估算'}</small></span>
                {isOverdue(task.dueDate) && <em>逾期</em>}
              </div>
            ))}
          </div>
        </aside>

        <div className="week-board">
          {days.map((day) => {
            const key = toDateKey(day)
            const dayTasks = activeTasks.filter((task) => task.plannedDate === key)
            const completedToday = tasks.filter((task) => task.status === 'done' && task.completedAt && toDateKey(new Date(task.completedAt)) === key).length
            const isCurrent = isSameDay(day, new Date())
            return (
              <div
                className={`week-day ${isCurrent ? 'is-today' : ''}`}
                key={key}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  const id = event.dataTransfer.getData('text/task-id') || event.dataTransfer.getData('text/plain') || draggingId
                  const task = tasks.find((item) => item.id === id)
                  if (task) void schedule(task, key)
                }}
              >
                <header>
                  <div className="week-day-date">
                    <span>{format(day, 'EEE', { locale: zhCN })}</span>
                    <strong>{format(day, 'd')}</strong>
                  </div>
                  {(isCurrent || completedToday > 0) && (
                    <div className="week-day-meta">
                      {isCurrent && <em>今天</em>}
                      {completedToday > 0 && <small>完成 {completedToday}</small>}
                    </div>
                  )}
                </header>
                <div className="week-day-tasks">
                  {dayTasks.map((task) => (
                    <button className="calendar-task" key={task.id} onClick={() => selectTask(task.id)}>
                      <i />
                      <strong>{task.title}</strong>
                      <small>{task.plannedTime ?? '时间待定'}{task.estimateMinutes ? ` · ${task.estimateMinutes}m` : ''}</small>
                    </button>
                  ))}
                  {dayTasks.length === 0 && <div className="drop-empty"><Clock3 size={14} /><span>留白</span></div>}
                </div>
                <button className="day-add" disabled={unscheduled.length === 0} onClick={() => {
                  const task = unscheduled[0]
                  if (task) void schedule(task, key)
                }} aria-label={`把下一项待安排任务放入 ${format(day, 'M月d日')}`}>+</button>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}