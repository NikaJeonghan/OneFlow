import { History, Sparkles } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LiveClock } from '../components/LiveClock'
import { MomentComposer } from '../components/MomentComposer'
import { MomentEntry } from '../components/MomentEntry'
import { formatChineseDate, todayKey, toDateKey } from '../lib/date'
import { groupMomentsByDate } from '../lib/clock'
import { useOneFlowStore } from '../store/useOneFlowStore'

export function MomentsPage() {
  const moments = useOneFlowStore((state) => state.moments)
  const groups = useMemo(() => groupMomentsByDate(moments), [moments])
  const today = todayKey()
  const todayCount = moments.filter((moment) => toDateKey(new Date(moment.capturedAt)) === today).length
  const noteCount = moments.reduce((total, moment) => total + moment.notes.length, 0)

  // 从搜索结果跳过来时，定位并高亮那一条时刻
  const [searchParams] = useSearchParams()
  const focusId = searchParams.get('m')
  useEffect(() => {
    if (!focusId) return
    const element = document.querySelector(`[data-moment-id="${focusId}"]`)
    if (!element) return
    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    element.classList.add('is-focused')
    const timer = window.setTimeout(() => element.classList.remove('is-focused'), 2400)
    return () => window.clearTimeout(timer)
  }, [focusId])

  return (
    <div className="page moments-page">
      <section className="moments-hero">
        <div className="moments-hero-copy">
          <span className="eyebrow">MOMENTS · 时刻</span>
          <h1>把此刻钉在时间线上。</h1>
          <p>点一下「记录此刻」，当下的时间点就会被钉在时间线上，精确到秒。内容可以现在写，也可以之后回来补；每条时刻下面还能挂多条备注。</p>
        </div>

        <div className="moments-clock-panel">
          <LiveClock variant="hero" />
          <div className="moments-clock-meta">
            <span>{formatChineseDate()}</span>
            <span className="moments-clock-sync"><i aria-hidden="true" /> 与系统时间同步</span>
          </div>
          <div className="moments-stats">
            <div><strong>{todayCount}</strong><small>今日记录</small></div>
            <div><strong>{moments.length}</strong><small>累计时刻</small></div>
            <div><strong>{noteCount}</strong><small>累计备注</small></div>
          </div>
        </div>
      </section>

      <MomentComposer />


      <section className="moments-timeline">
        <div className="section-heading">
          <div><span className="section-kicker"><History size={14} /> 时间线</span><h2>时刻记录</h2></div>
          <span className="section-caption">共 {moments.length} 条时刻 · {noteCount} 条备注</span>
        </div>

        {groups.length === 0 ? (
          <div className="empty-card moments-empty">
            <span className="empty-icon"><Sparkles size={26} /></span>
            <h3>时间线还是空的</h3>
            <p>直接点「记录此刻」就能先把时间点钉下来，内容之后随时回来补；也可以现在写好再记。</p>
          </div>
        ) : (
          groups.map((group) => (
            <div className="moments-group" key={group.dateKey}>
              <h3 className="moments-group-title">{group.label}<span>{group.moments.length} 条</span></h3>
              <ul className="moments-list">
                {group.moments.map((moment) => <MomentEntry key={moment.id} moment={moment} />)}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  )
}
