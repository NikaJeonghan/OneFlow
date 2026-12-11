import { FolderOpen, FolderSync, ShieldCheck } from 'lucide-react'
import { formatRelativeTime } from '../lib/clock'
import { useOneFlowStore } from '../store/useOneFlowStore'

/**
 * 文件级自动备份。
 *
 * 浏览器没有后端，IndexedDB 也扛不住「清除浏览器数据」，
 * 真正能兜底的只有写到用户自己指定的文件夹里。
 */
export function AutoBackupCard() {
  const backupState = useOneFlowStore((state) => state.backupState)
  const backupDirName = useOneFlowStore((state) => state.backupDirName)
  const lastBackupAt = useOneFlowStore((state) => state.lastBackupAt)
  const chooseBackupDir = useOneFlowStore((state) => state.chooseBackupDir)
  const grantBackupPermission = useOneFlowStore((state) => state.grantBackupPermission)
  const disableBackup = useOneFlowStore((state) => state.disableBackup)

  return (
    <article className="settings-card">
      <div className="settings-icon"><FolderSync size={22} /></div>
      <span className="eyebrow">自动备份</span>
      <h2>把备份写进本地文件夹</h2>
      <p>选定一个文件夹，数据变化后会自动写入 JSON。浏览器数据被清空也能救回来。</p>

      {backupState === 'unsupported' && (
        <p className="backup-note">
          当前浏览器不支持写入文件夹（需要 Chrome 或 Edge），请改用「导出 JSON」手动备份。
        </p>
      )}

      {backupState === 'off' && (
        <div className="settings-card-foot">
          <button className="button button-primary" onClick={() => void chooseBackupDir()}>
            <FolderOpen size={16} /> 选择备份文件夹
          </button>
        </div>
      )}

      {backupState === 'needs-permission' && (
        <>
          <p className="backup-note">浏览器重启后需要重新授权，才能继续写入「{backupDirName}」。</p>
          <div className="settings-card-foot">
            <button className="button button-primary" onClick={() => void grantBackupPermission()}>重新授权</button>
          </div>
        </>
      )}

      {backupState === 'active' && (
        <>
          <div className="settings-stat-row">
            <span><FolderOpen size={15} /> {backupDirName}</span>
            <span>
              <ShieldCheck size={15} />
              {lastBackupAt ? `上次备份 ${formatRelativeTime(lastBackupAt)}` : '等待首次写入'}
            </span>
          </div>
          <div className="settings-card-foot">
            <button className="button" onClick={() => void disableBackup()}>停止自动备份</button>
          </div>
        </>
      )}
    </article>
  )
}
