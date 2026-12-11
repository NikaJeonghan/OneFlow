import { CalendarDays, CircleCheck, FolderKanban, Inbox, Search, Sun, Timer, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Moment, Project, Task } from '../data/types'
import { formatMomentTime } from '../lib/clock'
import { useOneFlowStore } from '../store/useOneFlowStore'

interface SearchPaletteProps {
  open: boolean
  onClose: () => void
}

function momentPreview(moment: Moment): string {
  if (moment.record) return moment.record
  const note = moment.notes.find((item) => item.text)
  return note ? note.text : '（只有时间点）'
}

export function SearchPalette({ open, onClose }: SearchPaletteProps) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const tasks = useOneFlowStore((state) => state.tasks)
  const projects = useOneFlowStore((state) => state.projects)
  const moments = useOneFlowStore((state) => state.moments)
  const selectTask = useOneFlowStore((state) => state.selectTask)
  const navigate = useNavigate()

  useEffect(() => {
    if (open) {
      setQuery('')
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const matches = useMemo<{ tasks: Task[]; projects: Project[]; moments: Moment[] }>(() => {
    const term = query.trim().toLocaleLowerCase()
    if (!term) return { tasks: [], projects: [], moments: [] }
    return {
      tasks: tasks
        .filter((task) =>
          `${task.title} ${task.tags.join(' ')} ${task.notes}`.toLocaleLowerCase().includes(term),
        )
        .slice(0, 6),
      projects: projects
        .filter((project) => project.name.toLocaleLowerCase().includes(term))
        .slice(0, 3),
      moments: moments
        .filter((moment) =>
          `${moment.record} ${moment.notes.map((note) => note.text).join(' ')}`
            .toLocaleLowerCase()
            .includes(term),
        )
        .slice(0, 6),
    }
  }, [query, tasks, projects, moments])

  if (!open) return null

  function go(path: string) {
    navigate(path)
    onClose()
  }

  function openTask(taskId: string) {
    selectTask(taskId)
    onClose()
  }

  const selections = [
    ...matches.projects.map((project) => () => go(`/projects/${project.id}`)),
    ...matches.tasks.map((task) => () => openTask(task.id)),
    ...matches.moments.map((moment) => () => go(`/moments?m=${moment.id}`)),
  ]

  const nothingFound =
    matches.tasks.length === 0 && matches.projects.length === 0 && matches.moments.length === 0

  return (
    <div className="modal-layer" onMouseDown={onClose}>
      <section className="search-palette" role="dialog" aria-modal="true" aria-label="全局搜索" onMouseDown={(event) => event.stopPropagation()}>
        <div className="search-input-wrap">
          <Search size={19} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActiveIndex((index) => selections.length ? (index + 1) % selections.length : 0)
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActiveIndex((index) => selections.length ? (index - 1 + selections.length) % selections.length : 0)
              }
              if (event.key === 'Enter' && selections[activeIndex]) {
                event.preventDefault()
                selections[activeIndex]()
              }
            }}
            placeholder="搜索任务、项目、时刻，或输入命令…"
            aria-label="搜索"
          />
          <button className="icon-button" onClick={onClose} aria-label="关闭搜索"><X size={18} /></button>
        </div>

        {!query && (
          <div className="command-list">
            <span className="palette-label">前往</span>
            <button onClick={() => go('/today')}><Sun size={17} /><span>今天</span><kbd>G T</kbd></button>
            <button onClick={() => go('/inbox')}><Inbox size={17} /><span>收件箱</span><kbd>G I</kbd></button>
            <button onClick={() => go('/projects')}><FolderKanban size={17} /><span>项目</span><kbd>G P</kbd></button>
            <button onClick={() => go('/calendar')}><CalendarDays size={17} /><span>日历</span><kbd>G C</kbd></button>
            <button onClick={() => go('/moments')}><Timer size={17} /><span>时刻</span><kbd>G M</kbd></button>
          </div>
        )}

        {query && (
          <div className="search-results">
            {matches.projects?.length > 0 && <span className="palette-label">项目</span>}
            {matches.projects?.map((project, index) => (
              <button className={activeIndex === index ? 'is-active' : ''} key={project.id} onMouseEnter={() => setActiveIndex(index)} onClick={() => go(`/projects/${project.id}`)}>
                <FolderKanban size={17} style={{ color: project.color }} />
                <span>{project.name}</span>
                <small>项目</small>
              </button>
            ))}
            {matches.tasks?.length > 0 && <span className="palette-label">任务</span>}
            {matches.tasks?.map((task, index) => {
              const selectionIndex = matches.projects.length + index
              return (
              <button
                className={activeIndex === selectionIndex ? 'is-active' : ''}
                key={task.id}
                onMouseEnter={() => setActiveIndex(selectionIndex)}
                onClick={() => openTask(task.id)}
              >
                <CircleCheck size={17} />
                <span>{task.title}</span>
                <small>{task.status === 'done' ? '已完成' : '打开详情'}</small>
              </button>
              )
            })}
            {matches.moments?.length > 0 && <span className="palette-label">时刻</span>}
            {matches.moments?.map((moment, index) => {
              const selectionIndex = matches.projects.length + matches.tasks.length + index
              return (
                <button
                  className={activeIndex === selectionIndex ? 'is-active' : ''}
                  key={moment.id}
                  onMouseEnter={() => setActiveIndex(selectionIndex)}
                  onClick={() => go(`/moments?m=${moment.id}`)}
                >
                  <Timer size={17} />
                  <span>{momentPreview(moment)}</span>
                  <small>{formatMomentTime(moment.capturedAt)}</small>
                </button>
              )
            })}
            {nothingFound && (
              <div className="palette-empty">没有找到与“{query}”相关的内容</div>
            )}
          </div>
        )}
        <footer className="palette-footer"><span>↑↓ 浏览</span><span>Enter 打开</span><span>Esc 关闭</span><span>G 然后按字母跳转</span></footer>
      </section>
    </div>
  )
}
