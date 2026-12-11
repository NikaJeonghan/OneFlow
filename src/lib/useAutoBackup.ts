import { useEffect } from 'react'
import { useOneFlowStore } from '../store/useOneFlowStore'

/** 数据变化后延迟几秒写一次，避免连续编辑时反复落盘 */
const BACKUP_DEBOUNCE_MS = 5000

/**
 * 开启自动备份后，数据有变化就写一份到用户选定的文件夹。
 *
 * 没有开启自动备份时这条订阅什么也不做。
 */
export function useAutoBackup() {
  useEffect(() => {
    let timer: number | null = null

    const schedule = () => {
      if (timer !== null) window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        timer = null
        void useOneFlowStore.getState().writeBackupNow()
      }, BACKUP_DEBOUNCE_MS)
    }

    const unsubscribe = useOneFlowStore.subscribe((state, previous) => {
      if (
        state.tasks === previous.tasks &&
        state.projects === previous.projects &&
        state.moments === previous.moments
      ) {
        return
      }
      schedule()
    })

    return () => {
      unsubscribe()
      if (timer !== null) window.clearTimeout(timer)
    }
  }, [])
}
