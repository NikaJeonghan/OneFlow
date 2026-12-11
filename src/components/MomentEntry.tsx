import { Check, Copy, Link2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Moment } from '../data/types'
import { formatFullTimestamp, formatMomentForCopy, formatMomentTime, formatRelativeTime } from '../lib/clock'
import { writeToClipboard } from '../lib/clipboard'
import { useOneFlowStore } from '../store/useOneFlowStore'

export function MomentEntry({ moment }: { moment: Moment }) {
  const updateMomentRecord = useOneFlowStore((state) => state.updateMomentRecord)
  const addMomentNote = useOneFlowStore((state) => state.addMomentNote)
  const updateMomentNote = useOneFlowStore((state) => state.updateMomentNote)
  const deleteMomentNote = useOneFlowStore((state) => state.deleteMomentNote)
  const deleteMoment = useOneFlowStore((state) => state.deleteMoment)
  const showToast = useOneFlowStore((state) => state.showToast)
  const tasks = useOneFlowStore((state) => state.tasks)
  const selectTask = useOneFlowStore((state) => state.selectTask)
  const linkedTask = moment.taskId ? tasks.find((task) => task.id === moment.taskId) : undefined

  const [editingRecord, setEditingRecord] = useState(false)
  const [recordDraft, setRecordDraft] = useState(moment.record)
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [adding, setAdding] = useState(false)
  const [pending, setPending] = useState('')
  const [copiedTarget, setCopiedTarget] = useState<'time' | 'moment' | null>(null)
  const copyTimer = useRef<number | null>(null)

  const isBare = !moment.record && moment.notes.length === 0

  useEffect(() => () => {
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
  }, [])

  async function copy(text: string, target: 'time' | 'moment', successMessage: string) {
    const ok = await writeToClipboard(text)
    if (!ok) {
      showToast({ message: '复制失败，请手动选择文本' })
      return
    }
    setCopiedTarget(target)
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
    copyTimer.current = window.setTimeout(() => setCopiedTarget(null), 1500)
    showToast({ message: successMessage })
  }

  // 左侧时间戳只复制时间点
  function copyTimestamp() {
    void copy(
      formatFullTimestamp(new Date(moment.capturedAt)),
      'time',
      `已复制时间点 ${formatMomentTime(moment.capturedAt)}`,
    )
  }

  // 右侧复制带走时刻和全部内容
  function copyMoment() {
    void copy(formatMomentForCopy(moment), 'moment', '已复制时刻与内容')
  }

  function startEditRecord() {
    setRecordDraft(moment.record)
    setEditingRecord(true)
  }

  async function saveRecord() {
    await updateMomentRecord(moment.id, recordDraft.trim())
    setEditingRecord(false)
  }

  function startEditNote(noteId: string, text: string) {
    setEditingNoteId(noteId)
    setNoteDraft(text)
  }

  function cancelEditNote() {
    setEditingNoteId(null)
    setNoteDraft('')
  }

  async function saveNote() {
    if (!editingNoteId) return
    const trimmed = noteDraft.trim()
    if (!trimmed) {
      cancelEditNote()
      return
    }
    await updateMomentNote(moment.id, editingNoteId, trimmed)
    cancelEditNote()
  }

  async function submitNewNote() {
    const trimmed = pending.trim()
    if (!trimmed) {
      setAdding(false)
      return
    }
    await addMomentNote(moment.id, trimmed)
    setPending('')
    setAdding(false)
  }

  return (
    <li className={`moment-entry ${isBare ? 'is-bare' : ''}`} data-moment-id={moment.id}>
      <button
        className="moment-entry-time"
        onClick={copyTimestamp}
        title="复制时间点"
        aria-label={`复制时间点 ${formatMomentTime(moment.capturedAt)}`}
      >
        <span className="moment-entry-clock">{formatMomentTime(moment.capturedAt)}</span>
        <span className="moment-entry-ago">{formatRelativeTime(moment.capturedAt)}</span>
        {moment.notes.length > 0 && <span className="moment-entry-count">{moment.notes.length} 条备注</span>}
      </button>

      <div className="moment-entry-body">
        {linkedTask && (
          <button className="moment-linked-task" onClick={() => selectTask(linkedTask.id)} title="打开所属任务">
            <Link2 size={12} /> {linkedTask.title}
          </button>
        )}
        {editingRecord ? (
          <div className="moment-record-edit">
            <textarea
              className="moment-note-editor"
              value={recordDraft}
              rows={2}
              autoFocus
              onChange={(event) => setRecordDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault()
                  void saveRecord()
                }
                if (event.key === 'Escape') {
                  setRecordDraft(moment.record)
                  setEditingRecord(false)
                }
              }}
              placeholder="这一刻发生了什么？"
              aria-label="记录内容"
            />
            <div className="moment-note-edit-actions">
              <button className="button button-small button-primary" onClick={() => void saveRecord()}>保存</button>
              <button className="button button-small" onClick={() => { setRecordDraft(moment.record); setEditingRecord(false) }}>取消</button>
            </div>
          </div>
        ) : (
          <div className="moment-record">
            {moment.record ? (
              <>
                <p className="moment-record-text">{moment.record}</p>
                <div className="moment-record-actions">
                  <button className="icon-button subtle" onClick={startEditRecord} aria-label="修改记录" title="编辑">
                    <Pencil size={14} />
                  </button>
                </div>
              </>
            ) : (
              <button className="moment-record-empty" onClick={startEditRecord} aria-label="补充记录">
                <Pencil size={13} /> 还没有内容，点击补充
              </button>
            )}
          </div>
        )}

        {moment.notes.length > 0 && (
          <ul className="moment-notes">
            {moment.notes.map((note, index) => (
              <li className="moment-note" key={note.id}>
                {editingNoteId === note.id ? (
                  <div className="moment-note-edit">
                    <textarea
                      className="moment-note-editor"
                      value={noteDraft}
                      rows={2}
                      autoFocus
                      onChange={(event) => setNoteDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                          event.preventDefault()
                          void saveNote()
                        }
                        if (event.key === 'Escape') cancelEditNote()
                      }}
                      aria-label={`第 ${index + 1} 条备注内容`}
                    />
                    <div className="moment-note-edit-actions">
                      <button className="button button-small button-primary" onClick={() => void saveNote()}>保存</button>
                      <button className="button button-small" onClick={cancelEditNote}>取消</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="moment-note-text">{note.text}</p>
                    <time className="moment-note-time" title={formatFullTimestamp(new Date(note.createdAt))}>
                      {formatMomentTime(note.createdAt)}
                    </time>
                    <div className="moment-note-actions">
                      <button className="icon-button subtle" onClick={() => startEditNote(note.id, note.text)} aria-label={`编辑第 ${index + 1} 条备注`} title="编辑">
                        <Pencil size={14} />
                      </button>
                      <button className="icon-button subtle is-danger" onClick={() => void deleteMomentNote(moment.id, note.id)} aria-label={`删除第 ${index + 1} 条备注`} title="删除">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}

        {adding ? (
          <div className="moment-note-add">
            <textarea
              className="moment-note-editor"
              value={pending}
              rows={2}
              autoFocus
              onChange={(event) => setPending(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault()
                  void submitNewNote()
                }
                if (event.key === 'Escape') {
                  setPending('')
                  setAdding(false)
                }
              }}
              placeholder="补充一条备注…"
              aria-label="新增备注"
            />
            <div className="moment-note-edit-actions">
              <button className="button button-small button-primary" onClick={() => void submitNewNote()}>添加</button>
              <button className="button button-small" onClick={() => { setPending(''); setAdding(false) }}>取消</button>
            </div>
          </div>
        ) : (
          <button className="moment-add-note" onClick={() => setAdding(true)}>
            <Plus size={13} /> 添加备注
          </button>
        )}
      </div>

      <div className="moment-entry-actions">
        <button
          className="icon-button subtle"
          onClick={copyMoment}
          aria-label={copiedTarget === 'moment' ? '已复制时刻与内容' : '复制时刻与内容'}
          title={copiedTarget === 'moment' ? '已复制' : '复制时刻与内容'}
        >
          {copiedTarget === 'moment' ? <Check size={15} /> : <Copy size={15} />}
        </button>
        <button className="icon-button subtle is-danger" onClick={() => void deleteMoment(moment.id)} aria-label="删除这条时刻" title="删除整条时刻">
          <Trash2 size={15} />
        </button>
      </div>
    </li>
  )
}
