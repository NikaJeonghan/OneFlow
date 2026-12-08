import { Database, Download, FileCheck2, HardDrive, Info, ShieldCheck, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { parseSnapshot } from '../data/db'
import { useOneFlowStore } from '../store/useOneFlowStore'

export function SettingsPage() {
  const fileRef = useRef<HTMLInputElement>(null)
  const tasks = useOneFlowStore((state) => state.tasks)
  const projects = useOneFlowStore((state) => state.projects)
  const snapshot = useOneFlowStore((state) => state.snapshot)
  const importSnapshot = useOneFlowStore((state) => state.importSnapshot)
  const showToast = useOneFlowStore((state) => state.showToast)
  const [message, setMessage] = useState('')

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
      await importSnapshot(next)
      setMessage(`导入成功：${next.tasks.length} 个任务，${next.projects.length} 个项目。`)
      showToast({ message: '数据导入成功' })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '导入失败')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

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
          <p>{tasks.filter((task) => task.status === 'done').length} 个任务已经完成，{tasks.filter((task) => task.status === 'inbox').length} 个仍等待整理。</p>
          <div className="settings-stat-row"><span><HardDrive size={15} /> IndexedDB</span><span><ShieldCheck size={15} /> 仅存于本机</span></div>
        </article>

        <article className="settings-card">
          <div className="settings-icon"><Download size={22} /></div>
          <span className="eyebrow">备份</span>
          <h2>导出完整数据</h2>
          <p>生成可读的 JSON 文件，包含任务、项目和所有计划信息。</p>
          <button className="button button-primary" onClick={exportData}><Download size={16} /> 导出 JSON</button>
        </article>

        <article className="settings-card">
          <div className="settings-icon"><Upload size={22} /></div>
          <span className="eyebrow">恢复</span>
          <h2>导入 OneFlow 数据</h2>
          <p>导入会替换当前空间的数据。文件会先经过结构校验，不合格时不会改动现有内容。</p>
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
          <button className="button" onClick={() => fileRef.current?.click()}><FileCheck2 size={16} /> 选择 JSON 文件</button>
          {message && <p className={message.startsWith('导入成功') ? 'inline-message success' : 'inline-message error'}>{message}</p>}
        </article>
      </section>

      <section className="privacy-panel">
        <Info size={20} />
        <div><h3>隐私说明</h3><p>连接器、登录凭据和云同步将在后续版本通过独立服务接入。首版不会收集 Token、密码或 Cookie，也不会把这些信息写入仓库。</p></div>
      </section>
    </div>
  )
}