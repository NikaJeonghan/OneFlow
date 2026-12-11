import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MomentComposer } from './MomentComposer'

const { storeState, actions } = vi.hoisted(() => ({
  storeState: {
    appendMode: false,
    moments: [] as { id: string; record: string; notes: { id: string; text: string; createdAt: string }[]; capturedAt: string; createdAt: string; updatedAt: string }[],
  },
  actions: {
    createMoment: vi.fn(),
    appendNoteToLatest: vi.fn(),
    toggleAppendMode: vi.fn(),
    showToast: vi.fn(),
  },
}))

vi.mock('../store/useOneFlowStore', () => ({
  useOneFlowStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({ ...storeState, ...actions }),
  pickLatestMoment: (moments: typeof storeState.moments) =>
    moments.length ? moments[moments.length - 1] : undefined,
}))

function fakeMoment(input: { text?: string; capturedAt: string }) {
  return {
    id: 'moment-1',
    record: input.text ?? '',
    notes: [],
    capturedAt: input.capturedAt,
    createdAt: input.capturedAt,
    updatedAt: input.capturedAt,
  }
}

beforeEach(() => {
  storeState.appendMode = false
  storeState.moments = []
  actions.createMoment.mockImplementation(async (input: { text?: string; capturedAt: string }) => fakeMoment(input))
  actions.appendNoteToLatest.mockImplementation(async (text: string) => fakeMoment({ text, capturedAt: '2026-12-09T10:00:00.000Z' }))
})

afterEach(() => {
  vi.useRealTimers()
  actions.createMoment.mockReset()
  actions.appendNoteToLatest.mockReset()
  actions.toggleAppendMode.mockReset()
  actions.showToast.mockReset()
})

describe('MomentComposer', () => {
  it('records the note together with the exact moment the button was pressed', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-09T10:00:00.000Z'))

    render(<MomentComposer />)
    fireEvent.change(screen.getByLabelText('时刻备注'), { target: { value: '完成了登录模块的重构' } })

    // 挂载之后又过了 5 分 30 秒，此时才按下按钮
    vi.setSystemTime(new Date('2026-12-09T10:05:30.500Z'))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /记录此刻/ }))
    })

    expect(actions.createMoment).toHaveBeenCalledTimes(1)
    const payload = actions.createMoment.mock.calls[0][0]
    expect(payload.text).toBe('完成了登录模块的重构')
    // 时间点取自点击的那一刻，而不是组件挂载时的时刻
    expect(payload.capturedAt).toBe('2026-12-09T10:05:30.500Z')
  })

  it('可以留空直接记录，先把时间点钉住', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-09T10:05:30.500Z'))

    render(<MomentComposer />)
    expect(screen.getByRole('button', { name: /记录此刻/ })).toBeEnabled()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /记录此刻/ }))
    })

    expect(actions.createMoment).toHaveBeenCalledTimes(1)
    expect(actions.createMoment.mock.calls[0][0].text).toBe('')
    expect(actions.showToast).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('已记下时间点') }))
  })

  it('clears the field and keeps focus so moments can be logged back to back', async () => {
    render(<MomentComposer />)
    const field = screen.getByLabelText('时刻备注')
    fireEvent.change(field, { target: { value: '第一次' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /记录此刻/ }))
    })

    expect(field).toHaveValue('')
    expect(field).toHaveFocus()
    expect(actions.showToast).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringMatching(/已记录 \d{2}:\d{2}:\d{2}/) }))
  })

  it('records with Ctrl + Enter', async () => {
    render(<MomentComposer />)
    const field = screen.getByLabelText('时刻备注')
    fireEvent.change(field, { target: { value: '用键盘记录' } })
    await act(async () => {
      fireEvent.keyDown(field, { key: 'Enter', ctrlKey: true })
    })

    expect(actions.createMoment).toHaveBeenCalledTimes(1)
  })

  it('appends to the previous moment instead of creating a new one in append mode', async () => {
    storeState.appendMode = true
    storeState.moments = [{
      id: 'moment-1',
      record: '开会开始',
      notes: [],
      capturedAt: '2026-12-09T10:00:00.000Z',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    }]

    render(<MomentComposer />)
    fireEvent.change(screen.getByLabelText('时刻备注'), { target: { value: '结论：下周交付' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '追加到上一条' }))
    })

    expect(actions.appendNoteToLatest).toHaveBeenCalledWith('结论：下周交付')
    expect(actions.createMoment).not.toHaveBeenCalled()
  })

  it('追加模式下没有内容就不能追加', () => {
    storeState.appendMode = true
    storeState.moments = [{
      id: 'moment-1',
      record: '开会开始',
      notes: [],
      capturedAt: '2026-12-09T10:00:00.000Z',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    }]

    render(<MomentComposer />)
    expect(screen.getByRole('button', { name: '追加到上一条' })).toBeDisabled()
  })

  it('tells the user what will happen before the button is pressed', () => {
    storeState.appendMode = true
    storeState.moments = [{
      id: 'moment-1',
      record: '开会开始',
      notes: [],
      capturedAt: '2026-12-09T10:00:00.000Z',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    }]

    render(<MomentComposer />)
    expect(screen.getByRole('button', { name: '追加到上一条' })).toBeInTheDocument()
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true')
    const chip = document.querySelector('.moment-composer-last')
    expect(chip?.textContent).toMatch(/追加到\s*\d{2}:\d{2}:\d{2}/)
  })
})
