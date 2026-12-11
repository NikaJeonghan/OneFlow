import { CornerDownLeft, Loader2, Timer } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { formatClockTime } from '../lib/clock'
import { pickLatestMoment, useOneFlowStore } from '../store/useOneFlowStore'

const MIN_HEIGHT = 56

/**
 * 时刻记录输入框。
 *
 * 时间点取自“点击发生的那一刻”，而不是渲染时缓存的时钟读数，
 * 这样即使输入框停几秒才点下按钮，记录的仍然是点击时的真实秒数。
 *
 * 打开「记到上一条」后，内容会追加到最近一条时刻的备注里，而不是新建一条时刻，
 * 适合把一段连续的过程记在同一个时间锚点下。
 */
export function MomentComposer() {
  const createMoment = useOneFlowStore((state) => state.createMoment)
  const appendNoteToLatest = useOneFlowStore((state) => state.appendNoteToLatest)
  const appendMode = useOneFlowStore((state) => state.appendMode)
  const toggleAppendMode = useOneFlowStore((state) => state.toggleAppendMode)
  const moments = useOneFlowStore((state) => state.moments)
  const showToast = useOneFlowStore((state) => state.showToast)

  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [lastCaptured, setLastCaptured] = useState<string | null>(null)
  const locked = useRef(false)
  const fieldRef = useRef<HTMLTextAreaElement>(null)

  const appendTarget = useMemo(() => pickLatestMoment(moments), [moments])
  const willAppend = appendMode && Boolean(appendTarget)

  useLayoutEffect(() => {
    const field = fieldRef.current
    if (!field) return
    field.style.height = 'auto'
    field.style.height = `${Math.max(MIN_HEIGHT, field.scrollHeight)}px`
  }, [note])

  async function capture() {
    if (locked.current) return
    const trimmed = note.trim()
    // 追加备注必须有内容；直接记录则允许留空，先占住时间点
    if (willAppend && !trimmed) return
    locked.current = true
    setBusy(true)
    try {
      const capturedAt = new Date().toISOString()
      const moment = willAppend
        ? await appendNoteToLatest(trimmed)
        : await createMoment({ text: trimmed, capturedAt })
      setNote('')
      setLastCaptured(moment.capturedAt)
      showToast({
        message: willAppend
          ? `已追加到 ${formatClockTime(new Date(moment.capturedAt))}`
          : trimmed
            ? `已记录 ${formatClockTime(new Date(moment.capturedAt))}`
            : `已记下时间点 ${formatClockTime(new Date(moment.capturedAt))}，内容可以稍后补`,
      })
      fieldRef.current?.focus()
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  function onSubmit(event?: FormEvent) {
    event?.preventDefault()
    void capture()
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      void capture()
    }
  }

  const chip = willAppend && appendTarget
    ? { label: '追加到', time: appendTarget.capturedAt }
    : lastCaptured
      ? { label: '上一条', time: lastCaptured }
      : null

  return (
    <form className="moment-composer" onSubmit={onSubmit}>
      <div className="moment-composer-field">
        <span className="moment-composer-icon" aria-hidden="true"><Timer size={19} /></span>
        <textarea
          ref={fieldRef}
          rows={2}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={willAppend
            ? '继续补充这一条时刻的备注…'
            : '此刻发生了什么？可以先留空，点一下按钮先把时间点钉住，之后再回来补。'}
          aria-label="时刻备注"
        />
        {chip && (
          <span className="moment-composer-last" aria-live="polite">
            {chip.label} <strong>{formatClockTime(new Date(chip.time))}</strong>
          </span>
        )}
      </div>

      <div className="moment-composer-actions">
        <span className="moment-composer-hint"><CornerDownLeft size={12} /> Ctrl + Enter 记录 · Enter 换行</span>

        <div className="moment-composer-tools">
          <button
            type="button"
            role="switch"
            aria-checked={appendMode}
            className={`moment-append-toggle ${appendMode ? 'is-on' : ''}`}
            onClick={toggleAppendMode}
            title={appendTarget
              ? `追加到 ${formatClockTime(new Date(appendTarget.capturedAt))} 这一条时刻`
              : '还没有可追加的时刻'}
          >
            <i aria-hidden="true" />
            记到上一条
          </button>

          <button className="button button-primary moment-capture-button" type="submit" disabled={busy || (willAppend && !note.trim())}>
            {busy ? <Loader2 size={15} className="is-spinning" /> : <Timer size={15} />}
            {willAppend ? '追加到上一条' : '记录此刻'}
          </button>
        </div>
      </div>
    </form>
  )
}
