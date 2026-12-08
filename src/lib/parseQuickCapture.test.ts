import { describe, expect, it } from 'vitest'
import { parseQuickCapture } from './parseQuickCapture'

const now = new Date('2026-12-08T09:00:00+08:00')

describe('parseQuickCapture', () => {
  it('extracts Chinese date, estimate, priority and tags', () => {
    const task = parseQuickCapture('明天发报价 #客户 !高 30分钟', { mode: 'inbox', now })
    expect(task.title).toBe('发报价')
    expect(task.dueDate).toBe('2026-12-09')
    expect(task.estimateMinutes).toBe(30)
    expect(task.priority).toBe('high')
    expect(task.tags).toEqual(['客户'])
    expect(task.status).toBe('inbox')
  })

  it('adds a task to today with planned time', () => {
    const task = parseQuickCapture('14:30 写周报 #工作', { mode: 'today', now })
    expect(task.title).toBe('写周报')
    expect(task.plannedDate).toBe('2026-12-08')
    expect(task.plannedTime).toBe('14:30')
    expect(task.status).toBe('todo')
  })

  it('understands next week without mistaking a calendar date for a time', () => {
    const task = parseQuickCapture('下周一整理 12月14日 会议 #工作', { mode: 'inbox', now })
    expect(task.title).toBe('整理 12月14日 会议')
    expect(task.dueDate).toBe('2026-12-14')
    expect(task.plannedTime).toBeUndefined()
  })

  it('keeps plain text as the title', () => {
    expect(parseQuickCapture('整理桌面', { mode: 'inbox', now }).title).toBe('整理桌面')
  })
})