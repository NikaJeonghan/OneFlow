import { X } from 'lucide-react'
import { useEffect } from 'react'
import { useOneFlowStore } from '../store/useOneFlowStore'

export function Toast() {
  const toast = useOneFlowStore((state) => state.toast)
  const clearToast = useOneFlowStore((state) => state.clearToast)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(clearToast, 5200)
    return () => window.clearTimeout(timer)
  }, [toast, clearToast])

  if (!toast) return null

  return (
    <div className="toast" role="status">
      <span>{toast.message}</span>
      {toast.onAction && (
        <button
          onClick={() => {
            void toast.onAction?.()
            clearToast()
          }}
        >
          {toast.actionLabel ?? '撤销'}
        </button>
      )}
      <button className="toast-close" onClick={clearToast} aria-label="关闭提示"><X size={15} /></button>
    </div>
  )
}