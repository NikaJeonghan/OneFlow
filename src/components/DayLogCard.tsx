import { Copy, Download, Eye, FileText } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDayLog } from '../lib/clock'
import { downloadText, writeToClipboard } from '../lib/clipboard'
import { todayKey, toDateKey } from '../lib/date'
import { useOneFlowStore } from '../store/useOneFlowStore'

/**
 * 当天日志。
 *
 * 放在「设置与数据」而不是只藏在时刻页里 —— 日志是空间级别的东西，
 * 从任何页面都能取走。
 */
export function DayLogCard() {
  const moments = useOneFlowStore((state) => state.moments)
  const showToast = useOneFlowStore((state) => state.showToast)
  const [logDate, setLogDate] = useState(todayKey())
  const [showLog, setShowLog] = useState(false)

  const dayMoments = useMemo(
    () => moments.filter((moment) => toDateKey(new Date(moment.capturedAt)) === logDate),
    [moments, logDate],
  )
  const logText = useMemo(() => formatDayLog(logDate, dayMoments), [logDate, dayMoments])

  async function copyLog() {
    if (!logText) {
      showToast({ message: '这一天还没有记录' })
      return
    }
    const ok = await writeToClipboard(logText)
    showToast({ message: ok ? `已复制 ${logDate} 的日志（${dayMoments.length} 条）` : '复制失败，请手动选择文本' })
  }

  function downloadLog() {
    if (!logText) {
      showToast({ message: '这一天还没有记录' })
      return
    }
    downloadText(`oneflow-${logDate}-日志.txt`, logText)
    showToast({ message: '日志已下载' })
  }

  return (
    <article className="settings-card">
      <div className="settings-icon"><FileText size={22} /></div>
      <span className="eyebrow">日志</span>
      <h2>导出当天日志</h2>
      <p>挑一个日期，把当天记下的时刻整理成一段能直接粘贴的文字。</p>

      <div className="daylog-picker">
        <input
          type="date"
          value={logDate}
          aria-label="选择要导出的日期"
          onChange={(event) => setLogDate(event.target.value || todayKey())}
        />
        <span>共 {dayMoments.length} 条</span>
      </div>

      {showLog && <pre className="daylog-preview">{logText || '这一天还没有记录'}</pre>}

      <div className="settings-card-foot">
        <button className="button" onClick={() => setShowLog((value) => !value)}>
          <Eye size={15} /> {showLog ? '收起' : '预览'}
        </button>
        <button className="button" onClick={downloadLog}><Download size={15} /> 下载</button>
        <button className="button button-primary" onClick={() => void copyLog()}>
          <Copy size={15} /> 复制日志
        </button>
      </div>
    </article>
  )
}
