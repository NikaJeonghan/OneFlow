import { Copy, Download, Eye, History, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LiveClock } from '../components/LiveClock'
import { MomentComposer } from '../components/MomentComposer'
import { MomentEntry } from '../components/MomentEntry'
import { formatChineseDate, todayKey, toDateKey } from '../lib/date'
import { formatDayLog, groupMomentsByDate } from '../lib/clock'
import { downloadText, writeToClipboard } from '../lib/clipboard'
import { useOneFlowStore } from '../store/useOneFlowStore'

export function MomentsPage() {
  const moments = useOneFlowStore((state) => state.moments)
  const groups = useMemo(() => groupMomentsByDate(moments), [moments])
  const today = todayKey()
  const todayCount = moments.filter((moment) => toDateKey(new Date(moment.capturedAt)) === today).length
  const noteCount = moments.reduce((total, moment) => total + moment.notes.length, 0)

  const showToast = useOneFlowStore((state) => state.showToast)
  const [logDate, setLogDate] = useState(today)
  const [showLog, setShowLog] = useState(false)
  const dayMoments = useMemo(
    () => moments.filter((moment) => toDateKey(new Date(moment.capturedAt)) === logDate),
    [moments, logDate],
  )
  const logText = useMemo(() => formatDayLog(logDate, dayMoments), [logDate, dayMoments])

  async function copyDayLog() {
    if (!logText) {
      showToast({ message: '这一天还没有记录' })
      return
    }
    const ok = await writeToClipboard(logText)
    showToast({ message: ok ? `已复制 ${logDate} 的日志（${dayMoments.length} 条）` : '复制失败，请手动选择文本' })
  }

  function downloadDayLog() {
    if (!logText) {
      showToast({ message: '这一天还没有记录' })
      return
    }
    downloadText(`oneflow-${logDate}-日志.txt`, logText)
    showToast({ message: '日志已下载' })
  }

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

      <section className="moments-toolbar">
        <div className="moments-toolbar-date">
          <input
            type="date"
            value={logDate}
            aria-label="选择要导出的日期"
            onChange={(event) => setLogDate(event.target.value || today)}
          />
          <span>共 {dayMoments.length} 条</span>
        </div>
        <div className="moments-toolbar-actions">
          <button className="button" onClick={() => setShowLog((value) => !value)}>
            <Eye size={15} /> {showLog ? '收起' : '预览'}
          </button>
          <button className="button" onClick={downloadDayLog}><Download size={15} /> 下载</button>
          <button className="button button-primary" onClick={() => void copyDayLog()}>
            <Copy size={15} /> 导出当天日志
          </button>
        </div>
      </section>

      {showLog && (
        <pre className="moments-log-preview">{logText || '这一天还没有记录'}</pre>
      )}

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
