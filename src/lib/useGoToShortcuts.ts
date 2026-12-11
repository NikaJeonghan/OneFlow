import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

/** G 之后可以按的键 */
const GO_TARGETS: Record<string, string> = {
  t: '/today',
  i: '/inbox',
  p: '/projects',
  c: '/calendar',
  m: '/moments',
  s: '/settings',
}

/** 按下 G 之后多久内接受第二个键 */
const GO_TIMEOUT_MS = 1500

/**
 * 命令面板上标注的 G 快捷键。
 *
 * 之前那些提示只是装饰，没有任何处理器 —— 现在让它们成真。
 */
export function useGoToShortcuts() {
  const navigate = useNavigate()
  const armed = useRef(false)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    const disarm = () => {
      armed.current = false
      if (timer.current !== null) {
        window.clearTimeout(timer.current)
        timer.current = null
      }
    }

    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      if (typing) {
        disarm()
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return

      if (!armed.current) {
        if (event.key.toLowerCase() === 'g') {
          armed.current = true
          if (timer.current !== null) window.clearTimeout(timer.current)
          timer.current = window.setTimeout(disarm, GO_TIMEOUT_MS)
        }
        return
      }

      disarm()
      const path = GO_TARGETS[event.key.toLowerCase()]
      if (path) {
        event.preventDefault()
        navigate(path)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [navigate])
}
