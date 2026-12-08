import { ArrowUp, CalendarPlus, Inbox, Sparkles } from 'lucide-react'
import { useState, type FormEvent, type KeyboardEvent } from 'react'
import type { NewTaskInput, Task } from '../data/types'
import { parseQuickCapture } from '../lib/parseQuickCapture'
import { useOneFlowStore } from '../store/useOneFlowStore'

interface QuickCaptureProps {
  mode: 'today' | 'inbox' | 'project'
  projectId?: string
  onCreated?: (task: Task) => void
  placeholder?: string
}

function ModeIcon({ mode }: { mode: QuickCaptureProps['mode'] }) {
  if (mode === 'today') return <CalendarPlus size={18} />
  if (mode === 'inbox') return <Inbox size={18} />
  return <Sparkles size={18} />
}

export function QuickCapture({ mode, projectId, onCreated, placeholder }: QuickCaptureProps) {
  const createTask = useOneFlowStore((state) => state.createTask)
  const showToast = useOneFlowStore((state) => state.showToast)
  const [value, setValue] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function submit(event?: FormEvent) {
    event?.preventDefault()
    if (!value.trim() || submitting) return
    setSubmitting(true)
    try {
      const parsed: NewTaskInput = parseQuickCapture(value, { mode, projectId })
      if (mode === 'project') {
        parsed.status = 'todo'
        parsed.projectId = projectId
      }
      const task = await createTask(parsed)
      setValue('')
      showToast({ message: mode === 'inbox' ? '已放入收件箱' : mode === 'today' ? '已加入今天' : '任务已加入项目' })
      onCreated?.(task)
    } finally {
      setSubmitting(false)
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void submit()
    }
  }

  return (
    <form className={`quick-capture quick-capture-${mode}`} onSubmit={submit}>
      <div className="capture-icon"><ModeIcon mode={mode} /></div>
      <textarea
        aria-label="快速创建任务"
        rows={1}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder ?? (mode === 'inbox' ? '先记下来，稍后再整理…' : '记下一件事，例如「明天发报告 30分钟」')}
      />
      <button className="capture-submit" type="submit" aria-label="添加任务" disabled={!value.trim() || submitting}>
        <ArrowUp size={18} strokeWidth={2.5} />
      </button>
      <div className="capture-hint">Enter 保存 · Shift + Enter 换行 · #标签 · !高 · 30分钟</div>
    </form>
  )
}