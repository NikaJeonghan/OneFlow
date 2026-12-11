import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary'

function Boom({ explode }: { explode: boolean }): React.ReactNode {
  if (explode) throw new Error('渲染炸了')
  return <div>页面内容</div>
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ErrorBoundary', () => {
  it('渲染出错时给出可操作界面，而不是一片空白', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <ErrorBoundary>
        <Boom explode />
      </ErrorBoundary>,
    )

    expect(screen.getByText('这个页面出了点问题')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /重新加载/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /导出数据/ })).toBeInTheDocument()
    expect(screen.getByText('渲染炸了')).toBeInTheDocument()
  })

  it('路由切换之后自动恢复正常，不留下错误界面', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { rerender } = render(
      <ErrorBoundary resetKey="/today">
        <Boom explode />
      </ErrorBoundary>,
    )
    expect(screen.getByText('这个页面出了点问题')).toBeInTheDocument()

    rerender(
      <ErrorBoundary resetKey="/calendar">
        <Boom explode={false} />
      </ErrorBoundary>,
    )
    expect(screen.getByText('页面内容')).toBeInTheDocument()
    expect(screen.queryByText('这个页面出了点问题')).not.toBeInTheDocument()
  })

  it('没有错误时原样渲染子节点', () => {
    render(
      <ErrorBoundary>
        <Boom explode={false} />
      </ErrorBoundary>,
    )
    expect(screen.getByText('页面内容')).toBeInTheDocument()
  })
})
