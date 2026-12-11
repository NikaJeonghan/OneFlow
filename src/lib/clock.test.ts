import { describe, expect, it } from 'vitest'
import { formatClockTime, formatDayLog, formatFullTimestamp, formatMomentForCopy, formatRelativeTime, groupMomentsByDate } from './clock'
import type { Moment } from '../data/types'

function makeMoment(id: string, capturedAt: string, note = '备注'): Moment {
  return {
    id,
    record: note,
    notes: [],
    capturedAt,
    createdAt: capturedAt,
    updatedAt: capturedAt,
  }
}

describe('formatClockTime', () => {
  it('always renders hour, minute and second with two digits', () => {
    expect(formatClockTime(new Date(2026, 11, 9, 9, 5, 3))).toBe('09:05:03')
    expect(formatClockTime(new Date(2026, 11, 9, 23, 59, 59))).toBe('23:59:59')
  })

  it('keeps the sub-second precision out of the display', () => {
    expect(formatClockTime(new Date(2026, 11, 9, 9, 5, 3, 987))).toBe('09:05:03')
  })
})

describe('formatFullTimestamp', () => {
  it('combines the day and the clock for copy and search', () => {
    expect(formatFullTimestamp(new Date(2026, 11, 9, 14, 32, 7))).toBe('2026-12-09 14:32:07')
  })
})

describe('formatRelativeTime', () => {
  const now = new Date(2026, 11, 9, 12, 0, 0)

  it('describes fresh moments as just now', () => {
    expect(formatRelativeTime(new Date(2026, 11, 9, 11, 59, 58).toISOString(), now)).toBe('刚刚')
  })

  it('counts seconds, minutes and hours', () => {
    expect(formatRelativeTime(new Date(2026, 11, 9, 11, 59, 30).toISOString(), now)).toBe('30 秒前')
    expect(formatRelativeTime(new Date(2026, 11, 9, 11, 42, 0).toISOString(), now)).toBe('18 分钟前')
    expect(formatRelativeTime(new Date(2026, 11, 9, 9, 0, 0).toISOString(), now)).toBe('3 小时前')
  })

  it('falls back to the day for moments older than a month', () => {
    expect(formatRelativeTime(new Date(2026, 10, 1, 9, 0, 0).toISOString(), now)).toContain('11月1日')
  })
})

describe('groupMomentsByDate', () => {
  it('groups moments by day and keeps each group sorted from new to old', () => {
    const groups = groupMomentsByDate([
      makeMoment('a', new Date(2026, 11, 9, 9, 0, 0).toISOString()),
      makeMoment('b', new Date(2026, 11, 8, 21, 0, 0).toISOString()),
      makeMoment('c', new Date(2026, 11, 9, 15, 30, 0).toISOString()),
    ])

    expect(groups).toHaveLength(2)
    expect(groups[0].dateKey).toBe('2026-12-09')
    expect(groups[0].moments.map((moment) => moment.id)).toEqual(['c', 'a'])
    expect(groups[1].dateKey).toBe('2026-12-08')
    expect(groups[1].label).toContain('12月8日')
  })

  it('returns an empty timeline when nothing was recorded', () => {
    expect(groupMomentsByDate([])).toEqual([])
  })
})

describe('formatMomentForCopy', () => {
  const anchor = new Date(2026, 11, 9, 15, 37, 57).toISOString()

  it('把时间点与记录合成一行', () => {
    const moment: Moment = {
      id: 'm-1',
      record: '补上的内容',
      notes: [],
      capturedAt: anchor,
      createdAt: anchor,
      updatedAt: anchor,
    }
    expect(formatMomentForCopy(moment)).toBe('2026-12-09 15:37:57 补上的内容')
  })

  it('没有记录时只留时间点', () => {
    const moment: Moment = {
      id: 'm-1',
      record: '',
      notes: [],
      capturedAt: anchor,
      createdAt: anchor,
      updatedAt: anchor,
    }
    expect(formatMomentForCopy(moment)).toBe('2026-12-09 15:37:57')
  })

  it('用 · 标记备注，不靠缩进表达层级', () => {
    const moment: Moment = {
      id: 'm-1',
      record: '开会开始',
      notes: [
        { id: 'n-1', text: '第一条备注', createdAt: new Date(2026, 11, 9, 15, 38, 55).toISOString() },
        { id: 'n-2', text: '第二条备注', createdAt: new Date(2026, 11, 9, 15, 38, 56).toISOString() },
      ],
      capturedAt: anchor,
      createdAt: anchor,
      updatedAt: anchor,
    }
    expect(formatMomentForCopy(moment)).toBe(
      '2026-12-09 15:37:57 开会开始\n· 15:38:55 第一条备注\n· 15:38:56 第二条备注',
    )
  })

  it('跨天的备注带上日期，避免只有时分秒造成歧义', () => {
    const moment: Moment = {
      id: 'm-1',
      record: '开了一天会',
      notes: [{ id: 'n-1', text: '第二天的补充', createdAt: new Date(2026, 11, 10, 9, 15, 22).toISOString() }],
      capturedAt: anchor,
      createdAt: anchor,
      updatedAt: anchor,
    }
    expect(formatMomentForCopy(moment)).toBe(
      '2026-12-09 15:37:57 开了一天会\n· 12-10 09:15:22 第二天的补充',
    )
  })

  it('不带日期时只给时分秒', () => {
    const moment: Moment = {
      id: 'm-1',
      record: '开会开始',
      notes: [],
      capturedAt: anchor,
      createdAt: anchor,
      updatedAt: anchor,
    }
    expect(formatMomentForCopy(moment, { withDate: false })).toBe('15:37:57 开会开始')
  })
})

describe('formatDayLog', () => {
  const morning = '2026-12-09T01:15:22.000Z'
  const evening = '2026-12-09T07:37:57.000Z'

  it('把当天的时刻按时间顺序串起来', () => {
    const log = formatDayLog('2026-12-09', [
      {
        id: 'm-2', record: '开会开始', notes: [],
        capturedAt: evening, createdAt: evening, updatedAt: evening,
      },
      {
        id: 'm-1', record: '和客户确认了排期', notes: [],
        capturedAt: morning, createdAt: morning, updatedAt: morning,
      },
    ])
    expect(log).toBe(
      '2026-12-09 今日时刻（2 条）\n\n' +
      '09:15:22 和客户确认了排期\n\n' +
      '15:37:57 开会开始',
    )
  })

  it('没有记录时返回空字符串', () => {
    expect(formatDayLog('2026-12-09', [])).toBe('')
  })
})