import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Moment } from '../data/types'
import { formatFullTimestamp, formatMomentTime } from '../lib/clock'
import { MomentEntry } from './MomentEntry'

const { updateMomentRecord, addMomentNote, updateMomentNote, deleteMomentNote, deleteMoment, showToast } = vi.hoisted(() => ({
  updateMomentRecord: vi.fn(),
  addMomentNote: vi.fn(),
  updateMomentNote: vi.fn(),
  deleteMomentNote: vi.fn(),
  deleteMoment: vi.fn(),
  showToast: vi.fn(),
}))

vi.mock('../store/useOneFlowStore', () => ({
  useOneFlowStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({ updateMomentRecord, addMomentNote, updateMomentNote, deleteMomentNote, deleteMoment, showToast }),
}))

const ANCHOR = '2026-12-09T10:00:00.000Z'
const LATER = '2026-12-09T10:05:42.000Z'

function makeMoment(overrides: Partial<Moment> = {}): Moment {
  return {
    id: 'moment-1',
    record: '开会开始',
    notes: [{ id: 'note-1', text: '结论：下周交付', createdAt: LATER }],
    capturedAt: ANCHOR,
    createdAt: ANCHOR,
    updatedAt: ANCHOR,
    ...overrides,
  }
}

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  })
})

afterEach(() => {
  updateMomentRecord.mockReset()
  addMomentNote.mockReset()
  updateMomentNote.mockReset()
  deleteMomentNote.mockReset()
  deleteMoment.mockReset()
  showToast.mockReset()
})

describe('MomentEntry', () => {
  it('shows the record on its own line', () => {
    render(<MomentEntry moment={makeMoment()} />)
    expect(screen.getByText('开会开始')).toBeInTheDocument()
  })

  it('offers a way to fill in a record that was left empty', async () => {
    render(<MomentEntry moment={makeMoment({ record: '', notes: [] })} />)
    expect(screen.queryByText('开会开始')).not.toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '补充记录' }))
    })
    expect(screen.getByLabelText('记录内容')).toBeInTheDocument()
  })

  it('marks a moment that only holds a time point', () => {
    const { container } = render(<MomentEntry moment={makeMoment({ record: '', notes: [] })} />)
    expect(container.querySelector('.moment-entry')?.className).toContain('is-bare')
  })

  it('fills in the record later', async () => {
    render(<MomentEntry moment={makeMoment({ record: '', notes: [] })} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '补充记录' }))
    })
    fireEvent.change(screen.getByLabelText('记录内容'), { target: { value: '  后来补上的内容  ' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '保存' }))
    })

    expect(updateMomentRecord).toHaveBeenCalledWith('moment-1', '后来补上的内容')
  })

  it('lists every note that belongs to the moment', () => {
    render(<MomentEntry moment={makeMoment()} />)
    expect(screen.getByText('结论：下周交付')).toBeInTheDocument()
  })

  it('shows the timestamp of each note', () => {
    render(<MomentEntry moment={makeMoment()} />)
    const chips = Array.from(document.querySelectorAll('.moment-note-time')).map((el) => el.textContent)
    expect(chips).toEqual([formatMomentTime(LATER)])
  })

  it('adds a note to the moment', async () => {
    render(<MomentEntry moment={makeMoment()} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /添加备注/ }))
    })
    fireEvent.change(screen.getByLabelText('新增备注'), { target: { value: '  约定同步进度  ' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '添加' }))
    })

    expect(addMomentNote).toHaveBeenCalledWith('moment-1', '约定同步进度')
  })

  it('edits a single note without touching the others', async () => {
    render(<MomentEntry moment={makeMoment()} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '编辑第 1 条备注' }))
    })
    fireEvent.change(screen.getByLabelText('第 1 条备注内容'), { target: { value: '结论：延到下周五' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '保存' }))
    })

    expect(updateMomentNote).toHaveBeenCalledWith('moment-1', 'note-1', '结论：延到下周五')
  })

  it('deletes a single note', async () => {
    render(<MomentEntry moment={makeMoment()} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '删除第 1 条备注' }))
    })
    expect(deleteMomentNote).toHaveBeenCalledWith('moment-1', 'note-1')
  })

  it('deletes the whole moment through the entry level action', async () => {
    render(<MomentEntry moment={makeMoment()} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '删除这条时刻' }))
    })
    expect(deleteMoment).toHaveBeenCalledWith('moment-1')
    expect(deleteMomentNote).not.toHaveBeenCalled()
  })
})

describe('MomentEntry 的复制', () => {
  it('左侧时间戳只复制时间点', async () => {
    render(<MomentEntry moment={makeMoment()} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^复制时间点/ }))
    })
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(formatFullTimestamp(new Date(ANCHOR)))
  })

  it('右侧复制带走时刻和全部内容', async () => {
    render(<MomentEntry moment={makeMoment()} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '复制时刻与内容' }))
    })
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      `${formatFullTimestamp(new Date(ANCHOR))} 开会开始\n  ${formatMomentTime(LATER)} 结论：下周交付`,
    )
  })
})