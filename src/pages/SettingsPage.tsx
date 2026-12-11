import { ArrowRight, Database, Download, FileCheck2, HardDrive, Info, RotateCcw, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PREIMPORT_BACKUP_ID, useOneFlowStore } from '../store/useOneFlowStore'
import { parseSnapshot, readBackup } from '../data/db'
import type { OneFlowSnapshot, SnapshotBackup, TrashEntry } from '../data/types'
import { formatRelativeTime } from '../lib/clock'
import { AutoBackupCard } from '../components/AutoBackupCard'
import { DayLogCard } from '../components/DayLogCard'

const TRASH_KIND_LABELS: Record<TrashEntry['kind'], string> = {
  task: '任务',
  moment: '时刻',
  momentNote: '备注',
}

function describeTrashEntry(entry: TrashEntry): string {
  if (entry.task) return entry.task.title
  if (entry.moment) return entry.moment.record || '（只有时间点）'
  if (entry.note) return entry.note.text
  return '（内容已丢失）'
}

function formatBackupTime(iso: string): string {
  const date = new Date(iso)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function SettingsPage() {
  const fileRef = useRef<HTMLInputElement>(null)
  const tasks = useOneFlowStore((state) => state.tasks)
  const projects = useOneFlowStore((state) => state.projects)
  const moments = useOneFlowStore((state) => state.moments)
  const snapshot = useOneFlowStore((state) => state.snapshot)
  const importSnapshot = useOneFlowStore((state) => state.importSnapshot)
  const restoreSnapshot = useOneFlowStore((state) => state.restoreSnapshot)
  const trash = useOneFlowStore((state) => state.trash)
  const restoreTrash = useOneFlowStore((state) => state.restoreTrash)
  const emptyTrash = useOneFlowStore((state) => state.emptyTrash)
  const showToast = useOneFlowStore((state) => state.showToast)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<{ snapshot: OneFlowSnapshot; fileName: string } | null>(null)
  const [backup, setBackup] = useState<SnapshotBackup | undefined>(undefined)

  useEffect(() => {
    void readBackup(PREIMPORT_BACKUP_ID).then(setBackup)
  }, [])

  function exportData() {
    const data = JSON.stringify(snapshot(), null, 2)
    const blob = new Blob([data], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `oneflow-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    showToast({ message: '数据已导出' })
  }

  async function importData(file: File) {
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('导入文件不能超过 5 MB')
      const raw = await file.text()
      const next = parseSnapshot(raw)
      // 先解析并展示对比，确认之后才真正写入
      setPending({ snapshot: next, fileName: file.name })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '导入失败')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function confirmImport() {
    if (!pending) return
    const incoming = pending.snapshot
    await importSnapshot(incoming)
    setMessage(`导入成功：${incoming.tasks.length} 个任务，${incoming.projects.length} 个项目，${incoming.moments.length} 条时刻。`)
    setPending(null)
    setBackup(await readBackup(PREIMPORT_BACKUP_ID))
  }

  async function restoreFromBackup() {
    if (!backup) return
    await restoreSnapshot(backup.snapshot)
    showToast({ message: '已恢复到导入前的数据' })
    setMessage('已恢复到导入前的数据。')
  }

  const incoming = pending?.snapshot

  return (
    <div className="page settings-page">
      <section className="page-intro">
        <span className="eyebrow">SETTINGS · 数据</span>
        <h1>你的数据，只在你的空间里。</h1>
        <p>OneFlow 首版不要求账号，也不需要联网保存任务。你可以随时把完整数据导出带走。</p>
      </section>

      <section className="settings-grid">
        <article className="settings-card data-summary-card">
          <div className="settings-icon"><Database size={22} /></div>
          <span className="eyebrow">当前空间</span>
          <h2>{tasks.length} 个任务，{projects.length} 个项目</h2>
          <p>{moments.length} 条时刻记录随任务一起保存在本机，导出时会一并带走。</p>
          <div className="settings-card-foot">
            <div className="settings-stat-row">
              <span><HardDrive size={15} /> IndexedDB</span>
              <span><ShieldCheck size={15} /> 仅存于本机</span>
            </div>
          </div>
        </article>

        <article className="settings-card">
          <div className="settings-icon"><Download size={22} /></div>
          <span className="eyebrow">备份</span>
          <h2>导出完整数据</h2>
          <p>生成可读的 JSON 文件，包含任务、项目、时刻和所有计划信息。</p>
          <div className="settings-card-foot">
            <button className="button button-primary" onClick={exportData}><Download size={16} /> 导出 JSON</button>
          </div>
        </article>

        <article className="settings-card">
          <div className="settings-icon"><Upload size={22} /></div>
          <span className="eyebrow">恢复</span>
          <h2>导入 OneFlow 数据</h2>
          <p>导入会替换当前空间的数据。文件会先经过结构校验，不合格时不会改动现有内容。</p>

          {incoming ? (
            <div className="import-preview">
              <div className="import-compare">
                <div>
                  <small>当前空间</small>
                  <span>{tasks.length} 任务 · {projects.length} 项目 · {moments.length} 时刻</span>
                </div>
                <ArrowRight size={16} aria-hidden="true" />
                <div>
                  <small>将导入</small>
                  <span>{incoming.tasks.length} 任务 · {incoming.projects.length} 项目 · {incoming.moments.length} 时刻</span>
                </div>
              </div>
              <p className="import-warning">
                导入会<strong>整体替换</strong>当前空间。确认后会自动留存一份导入前的数据，可以随时撤销。
              </p>
              <div className="import-preview-actions">
                <button className="button" onClick={() => setPending(null)}>取消</button>
                <button className="button button-primary" onClick={() => void confirmImport()}>
                  <FileCheck2 size={16} /> 确认导入
                </button>
              </div>
            </div>
          ) : (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) void importData(file)
                }}
              />
              {backup && (
                <div className="local-backup">
                  <HardDrive size={15} />
                  <span>导入前的自动备份 · {formatBackupTime(backup.savedAt)}</span>
                  <button className="button button-small" onClick={() => void restoreFromBackup()}>恢复</button>
                </div>
              )}
            </>
          )}

          <div className="settings-card-foot">
            {!incoming && (
              <button className="button" onClick={() => fileRef.current?.click()}>
                <FileCheck2 size={16} /> 选择 JSON 文件
              </button>
            )}
            {message && (
              <p className={message.startsWith('导入成功') ? 'inline-message success' : 'inline-message error'}>{message}</p>
            )}
          </div>
        </article>

        <DayLogCard />

        <AutoBackupCard />

        <article className="settings-card trash-card">
          <div className="settings-icon"><Trash2 size={22} /></div>
          <span className="eyebrow">回收站</span>
          <h2>最近删除</h2>
          <p>删除的内容会在这里保留一段时间，随时可以放回去。超过 100 条或 30 天的会被自动清理。</p>

          {trash.length === 0 ? (
            <p className="trash-empty">回收站是空的。</p>
          ) : (
            <ul className="trash-list">
              {trash.slice(0, 8).map((entry) => (
                <li key={entry.id}>
                  <span className="trash-kind">{TRASH_KIND_LABELS[entry.kind]}</span>
                  <span className="trash-text">{describeTrashEntry(entry)}</span>
                  <span className="trash-ago">{formatRelativeTime(entry.deletedAt)}</span>
                  <button
                    className="button button-small"
                    onClick={() => void restoreTrash(entry.id)}
                    aria-label={`放回${TRASH_KIND_LABELS[entry.kind]}`}
                  >
                    <RotateCcw size={12} /> 放回
                  </button>
                </li>
              ))}
            </ul>
          )}

          {trash.length > 0 && (
            <div className="settings-card-foot">
              <button className="button button-danger-ghost" onClick={() => void emptyTrash()}>清空回收站</button>
            </div>
          )}
        </article>
      </section>

      <section className="privacy-panel">
        <Info size={20} />
        <div><h3>隐私说明</h3><p>连接器、登录凭据和云同步将在后续版本通过独立服务接入。首版不会收集 Token、密码或 Cookie，也不会把这些信息写入仓库。</p></div>
      </section>
    </div>
  )
}
