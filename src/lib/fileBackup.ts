/**
 * 文件系统访问 API 的最小类型声明。
 *
 * 这套 API 目前只在 Chromium 系浏览器可用，TypeScript 的 dom lib 还没稳定收录，
 * 所以在这里自己声明一份，用能力探测代替编译期保证。
 */

export interface BackupWritable {
  write(data: string): Promise<void>
  close(): Promise<void>
}

export interface BackupFileHandle {
  kind: 'file'
  name: string
  createWritable(): Promise<BackupWritable>
}

export interface BackupDirectoryHandle {
  kind: 'directory'
  name: string
  getFileHandle(name: string, options?: { create?: boolean }): Promise<BackupFileHandle>
  queryPermission?(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>
  requestPermission?(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>
}

interface PickerWindow {
  showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite'; id?: string }) => Promise<BackupDirectoryHandle>
}

export function isFileBackupSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as PickerWindow).showDirectoryPicker === 'function'
}

/** 弹出目录选择器，用户取消时返回 null */
export async function pickBackupDirectory(): Promise<BackupDirectoryHandle | null> {
  const picker = (window as PickerWindow).showDirectoryPicker
  if (!picker) return null
  try {
    return await picker.call(window, { mode: 'readwrite', id: 'oneflow-backup' })
  } catch {
    // 用户取消选择时抛的是 AbortError，不算失败
    return null
  }
}

/** 目录句柄是可结构化克隆的，可以存进 IndexedDB 跨会话保留 */
export function canPersistHandle(handle: BackupDirectoryHandle): boolean {
  try {
    structuredClone(handle)
    return true
  } catch {
    return false
  }
}

export async function checkPermission(handle: BackupDirectoryHandle): Promise<PermissionState> {
  if (!handle.queryPermission) return 'granted'
  try {
    return await handle.queryPermission({ mode: 'readwrite' })
  } catch {
    return 'denied'
  }
}

/** 必须在用户手势里调用，否则浏览器会拒绝弹权限框 */
export async function requestPermission(handle: BackupDirectoryHandle): Promise<PermissionState> {
  if (!handle.requestPermission) return 'granted'
  try {
    return await handle.requestPermission({ mode: 'readwrite' })
  } catch {
    return 'denied'
  }
}

/**
 * 写入快照。每天一份，外加一份固定名字方便找最新。
 * 返回实际写入的文件名。
 */
export async function writeSnapshotToDirectory(
  handle: BackupDirectoryHandle,
  payload: string,
): Promise<string> {
  const day = new Date().toISOString().slice(0, 10)
  const dailyName = `oneflow-${day}.json`
  for (const name of [dailyName, 'oneflow-latest.json']) {
    const file = await handle.getFileHandle(name, { create: true })
    const writable = await file.createWritable()
    try {
      await writable.write(payload)
    } finally {
      await writable.close()
    }
  }
  return dailyName
}
