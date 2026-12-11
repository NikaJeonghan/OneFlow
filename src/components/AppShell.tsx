import {
  CalendarDays,
  FolderKanban,
  Inbox,
  Menu,
  Plus,
  Search,
  Settings,
  Sun,
  Timer,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { formatChineseDate, todayKey, toDateKey } from '../lib/date'
import { ErrorBoundary } from './ErrorBoundary'
import { useAutoBackup } from '../lib/useAutoBackup'
import { useGoToShortcuts } from '../lib/useGoToShortcuts'
import { LiveClock } from './LiveClock'
import { useOneFlowStore } from '../store/useOneFlowStore'
import { QuickCapture } from './QuickCapture'
import { SearchPalette } from './SearchPalette'
import { TaskDetail } from './TaskDetail'
import { Toast } from './Toast'

const navItems = [
  { to: '/today', label: '今天', icon: Sun },
  { to: '/inbox', label: '收件箱', icon: Inbox },
  { to: '/projects', label: '项目', icon: FolderKanban },
  { to: '/calendar', label: '日历', icon: CalendarDays },
  { to: '/moments', label: '时刻', icon: Timer },
]

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const tasks = useOneFlowStore((state) => state.tasks)
  const inboxCount = tasks.filter((task) => task.status === 'inbox').length
  const today = todayKey()
  const todayCount = tasks.filter((task) => task.status !== 'done' && task.plannedDate === today).length

  return (
    <nav className="primary-nav" aria-label="主要导航">
      <span className="nav-section-label">工作台</span>
      {navItems.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} onClick={onNavigate} className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}>
          <Icon size={18} strokeWidth={1.8} />
          <span>{label}</span>
          {to === '/inbox' && inboxCount > 0 && <em>{inboxCount}</em>}
          {to === '/today' && todayCount > 0 && <em className="soft">{todayCount}</em>}
        </NavLink>
      ))}
      <span className="nav-section-label nav-section-label-spaced">空间</span>
      <NavLink to="/settings" onClick={onNavigate} className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}>
        <Settings size={18} strokeWidth={1.8} />
        <span>设置与数据</span>
      </NavLink>
    </nav>
  )
}

export function AppShell() {
  const initialise = useOneFlowStore((state) => state.initialise)
  const ready = useOneFlowStore((state) => state.ready)
  const error = useOneFlowStore((state) => state.error)
  const retryInitialise = useOneFlowStore((state) => state.retryInitialise)
  const tasks = useOneFlowStore((state) => state.tasks)
  const [searchOpen, setSearchOpen] = useState(false)
  const today = todayKey()
  const plannedToday = new Set(tasks.filter((task) => task.plannedDate === today || task.dueDate === today).map((task) => task.id))
  const completedToday = tasks.filter((task) => task.status === 'done' && task.completedAt && toDateKey(new Date(task.completedAt)) === today).length
  const todayProgress = plannedToday.size + completedToday ? Math.round((completedToday / (plannedToday.size + completedToday)) * 100) : 0
  const [captureOpen, setCaptureOpen] = useState(false)
  const location = useLocation()
  useAutoBackup()
  useGoToShortcuts()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    void initialise()
  }, [initialise])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }
      if (event.key === 'Escape') {
        setCaptureOpen(false)
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  if (error) {
    return (
      <div className="boot-screen boot-error">
        <span className="brand-mark large" aria-hidden="true"><i /></span>
        <p>无法读取本地数据</p>
        <small>{error}</small>
        <button className="button" onClick={() => void retryInitialise()}>重试</button>
        <em>如果反复失败，可以先到「设置与数据」导出备份，再清理浏览器数据。</em>
      </div>
    )
  }

  if (!ready) {
    return (
      <div className="boot-screen">
        <span className="brand-mark large" aria-hidden="true"><i /></span>
        <p>正在整理你的行动空间…</p>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenuOpen ? 'is-mobile-open' : ''}`}>
        <div className="brand">
          <span className="brand-mark" aria-hidden="true"><i /></span>
          <div>
            <strong>OneFlow</strong>
            <small>个人行动空间</small>
          </div>
        </div>

        <button className="button nav-create-button" onClick={() => setCaptureOpen(true)}>
          <Plus size={17} /> 快速记录 <kbd>N</kbd>
        </button>
        <Navigation onNavigate={() => setMobileMenuOpen(false)} />

        <div className="sidebar-progress">
          <div className="progress-label"><span>今日节奏</span><strong>{todayProgress}% 已完成</strong></div>
          <div className="progress-track"><i style={{ width: `${todayProgress}%` }} /></div>
          <span className="progress-caption">留出空间，处理真正重要的事。</span>
        </div>
        <div className="sidebar-user">
          <span className="avatar">N</span>
          <div><strong>我的空间</strong><small>数据仅保存在本机</small></div>
        </div>
      </aside>

      {mobileMenuOpen && <button className="sidebar-backdrop" aria-label="关闭菜单" onClick={() => setMobileMenuOpen(false)} />}

      <div className="workspace">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label="打开菜单" onClick={() => setMobileMenuOpen(true)}><Menu size={21} /></button>
          <div className="topbar-date">{formatChineseDate()}</div>
          <LiveClock variant="inline" />
          <button className="search-trigger" onClick={() => setSearchOpen(true)}>
            <Search size={17} />
            <span>搜索或跳转</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button className="icon-button top-add" aria-label="快速记录" onClick={() => setCaptureOpen(true)}><Plus size={20} /></button>
        </header>

        <main className="content">
          <ErrorBoundary resetKey={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      <nav className="mobile-nav" aria-label="移动端导航">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}>
            <Icon size={19} />
            <span>{label}</span>
          </NavLink>
        ))}
        <NavLink to="/settings" className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}>
          <Settings size={19} />
          <span>更多</span>
        </NavLink>
      </nav>

      <button className="mobile-capture-fab" onClick={() => setCaptureOpen(true)} aria-label="快速记录"><Plus size={24} /></button>

      {captureOpen && (
        <div className="modal-layer capture-modal-layer" onMouseDown={() => setCaptureOpen(false)}>
          <section className="capture-modal" role="dialog" aria-modal="true" aria-label="快速记录" onMouseDown={(event) => event.stopPropagation()}>
            <header>
              <div><span className="eyebrow">快速记录</span><h2>先记下来，稍后再整理。</h2></div>
              <button className="icon-button" onClick={() => setCaptureOpen(false)} aria-label="关闭快速记录"><X size={19} /></button>
            </header>
            <QuickCapture mode="inbox" onCreated={() => setCaptureOpen(false)} />
            <p className="capture-modal-note">新内容会进入收件箱，不会打断当前页面。</p>
          </section>
        </div>
      )}

      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      <TaskDetail />
      <Toast />
    </div>
  )
}