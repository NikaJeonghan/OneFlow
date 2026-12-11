import { AlertTriangle, Download, RotateCcw } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { db } from '../data/db'
import { SNAPSHOT_VERSION } from '../data/types'

interface Props {
  children: ReactNode
  /** 变化时清空错误状态，路由切换用 */
  resetKey?: string
}

interface State {
  error: Error | null
  exportFailed: boolean
}

/**
 * 渲染出错时的兜底。
 *
 * 关键点在于它不只显示一个报错：即使界面已经崩了，
 * 数据仍然在 IndexedDB 里，这里提供一个不经过 React 的直接导出通道。
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, exportFailed: false }

  static getDerivedStateFromError(error: Error): Pick<State, 'error'> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('OneFlow 渲染出错', error, info.componentStack)
  }

  componentDidUpdate(prevProps: Props) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null, exportFailed: false })
    }
  }

  async exportRawData() {
    try {
      // 绕开 store，直接从数据库读，界面崩了也能拿到数据
      const [tasks, projects, moments] = await Promise.all([
        db.tasks.toArray(),
        db.projects.toArray(),
        db.moments.toArray(),
      ])
      const payload = JSON.stringify(
        { version: SNAPSHOT_VERSION, exportedAt: new Date().toISOString(), tasks, projects, moments },
        null,
        2,
      )
      const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }))
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `oneflow-抢救导出-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`
      anchor.click()
      URL.revokeObjectURL(url)
      this.setState({ exportFailed: false })
    } catch (error) {
      console.error('抢救导出失败', error)
      this.setState({ exportFailed: true })
    }
  }

  render() {
    const { error, exportFailed } = this.state
    if (!error) return this.props.children

    return (
      <div className="error-screen">
        <span className="error-screen-icon" aria-hidden="true"><AlertTriangle size={26} /></span>
        <h2>这个页面出了点问题</h2>
        <p>你的数据仍安全地存在本机，没有丢失。可以先导出数据，再重新加载。</p>
        <pre className="error-screen-detail">{error.message}</pre>
        <div className="error-screen-actions">
          <button className="button button-primary" onClick={() => window.location.reload()}>
            <RotateCcw size={16} /> 重新加载
          </button>
          <button className="button" onClick={() => void this.exportRawData()}>
            <Download size={16} /> 导出数据
          </button>
        </div>
        {exportFailed && <small className="error-screen-failed">导出也失败了，请不要清除浏览器数据</small>}
      </div>
    )
  }
}
