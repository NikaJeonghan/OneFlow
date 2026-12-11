import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { DayLogCard } from './DayLogCard'
import { useOneFlowStore } from '../store/useOneFlowStore'

function localIso(hour: number, minute: number): string {
  const date = new Date()
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

beforeEach(() => {
  useOneFlowStore.setState({
    moments: [
      {
        id: 'm-1', record: '和客户确认了排期', notes: [],
        capturedAt: localIso(9, 15), createdAt: localIso(9, 15), updatedAt: localIso(9, 15),
      },
      {
        id: 'm-2', record: '开始重构登录模块', notes: [],
        capturedAt: localIso(10, 30), createdAt: localIso(10, 30), updatedAt: localIso(10, 30),
      },
    ],
    toast: undefined,
  })
})

describe('DayLogCard', () => {
  it('显示当天有多少条时刻', () => {
    render(<DayLogCard />)
    expect(screen.getByText('共 2 条')).toBeInTheDocument()
  })

  it('预览里是当天日志', () => {
    render(<DayLogCard />)
    fireEvent.click(screen.getByRole('button', { name: '预览' }))
    const preview = screen.getByText(/今日时刻（2 条）/)
    expect(preview).toBeInTheDocument()
    expect(preview.textContent).toContain('和客户确认了排期')
    expect(preview.textContent).toContain('开始重构登录模块')
  })

  it('可以收起预览', () => {
    render(<DayLogCard />)
    fireEvent.click(screen.getByRole('button', { name: '预览' }))
    fireEvent.click(screen.getByRole('button', { name: '收起' }))
    expect(screen.queryByText(/今日时刻/)).not.toBeInTheDocument()
  })
})
