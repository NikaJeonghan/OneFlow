import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { SearchPalette } from './SearchPalette'
import { useOneFlowStore } from '../store/useOneFlowStore'

function renderPalette() {
  return render(
    <MemoryRouter>
      <SearchPalette open onClose={() => {}} />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  useOneFlowStore.setState({ tasks: [], projects: [], moments: [], trash: [], selectedTaskId: undefined })
})

describe('全局搜索', () => {
  it('能搜到时刻的记录内容', () => {
    useOneFlowStore.setState({
      moments: [{
        id: 'm-1',
        record: '登录模块重构完成',
        notes: [],
        capturedAt: '2026-12-09T10:00:00.000Z',
        createdAt: '2026-12-09T10:00:00.000Z',
        updatedAt: '2026-12-09T10:00:00.000Z',
      }],
    })
    renderPalette()
    fireEvent.change(screen.getByLabelText('搜索'), { target: { value: '重构完成' } })
    expect(screen.getByText('登录模块重构完成')).toBeInTheDocument()
  })

  it('能搜到时刻备注里的内容', () => {
    useOneFlowStore.setState({
      moments: [{
        id: 'm-1',
        record: '',
        notes: [{ id: 'n-1', text: '客户同意延到下周', createdAt: '2026-12-09T10:05:00.000Z' }],
        capturedAt: '2026-12-09T10:00:00.000Z',
        createdAt: '2026-12-09T10:00:00.000Z',
        updatedAt: '2026-12-09T10:00:00.000Z',
      }],
    })
    renderPalette()
    fireEvent.change(screen.getByLabelText('搜索'), { target: { value: '延到下周' } })
    expect(screen.getByText('客户同意延到下周')).toBeInTheDocument()
  })

  it('能搜到任务的备注正文', () => {
    useOneFlowStore.setState({
      tasks: [{
        id: 'task-1',
        title: '普通标题',
        notes: '背景里提到需要灰度发布',
        status: 'todo',
        priority: 'none',
        tags: [],
        createdAt: '2026-12-09T10:00:00.000Z',
        updatedAt: '2026-12-09T10:00:00.000Z',
      }],
    })
    renderPalette()
    fireEvent.change(screen.getByLabelText('搜索'), { target: { value: '灰度发布' } })
    expect(screen.getByText('普通标题')).toBeInTheDocument()
  })

  it('空查询时给出跳转入口，包含时刻', () => {
    renderPalette()
    expect(screen.getByRole('button', { name: /时刻/ })).toBeInTheDocument()
  })
})
