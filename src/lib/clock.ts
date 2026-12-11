import { isToday, isYesterday } from 'date-fns'
import { useEffect, useRef, useState } from 'react'
import type { Moment } from '../data/types'
import { toDateKey } from './date'

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

/** 时刻的展示精度：秒 */
export const MOMENT_TIME_FORMAT = 'HH:mm:ss'

export function formatClockTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
}

/** 完整时间点，用于复制与检索：2026-12-09 14:32:07 */
export function formatFullTimestamp(date: Date): string {
  const day = toDateKey(date)
  return `${day} ${formatClockTime(date)}`
}

export function formatMomentTime(capturedAt: string): string {
  const date = new Date(capturedAt)
  return Number.isNaN(date.getTime()) ? '--:--:--' : formatClockTime(date)
}

export function formatDayHeading(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00`)
  if (Number.isNaN(date.getTime())) return dateKey
  const label = `${date.getMonth() + 1}月${date.getDate()}日 ${WEEKDAYS[date.getDay()]}`
  if (isToday(date)) return `今天 · ${label}`
  if (isYesterday(date)) return `昨天 · ${label}`
  return label
}

/** 相对时间，用于扫读列表时判断新鲜度 */
export function formatRelativeTime(capturedAt: string, now: Date = new Date()): string {
  const target = new Date(capturedAt)
  if (Number.isNaN(target.getTime())) return ''
  const seconds = Math.round((now.getTime() - target.getTime()) / 1000)
  if (seconds < 5) return '刚刚'
  if (seconds < 60) return `${seconds} 秒前`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} 分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时前`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days} 天前`
  return formatDayHeading(toDateKey(target))
}

/**
 * 复制「时刻 + 内容」用的文本。
 *
 * 刻意不靠缩进表达层级：缩进在聊天框、Markdown 列表、单行输入框里
 * 会被吃掉或重排，粘过去就散了。改用 · 显式标记，每行自带时间，
 * 这样即使被拆成单行也读得懂。
 */
export function formatMomentForCopy(moment: Moment, options?: { withDate?: boolean }): string {
  const withDate = options?.withDate ?? true
  const anchor = new Date(moment.capturedAt)
  const anchorDay = toDateKey(anchor)
  const head = withDate ? formatFullTimestamp(anchor) : formatClockTime(anchor)
  const lines: string[] = [moment.record ? `${head} ${moment.record}` : head]

  for (const note of moment.notes) {
    const at = new Date(note.createdAt)
    const stamp = toDateKey(at) === anchorDay
      ? formatClockTime(at)
      : `${toDateKey(at).slice(5)} ${formatClockTime(at)}`
    lines.push(`· ${stamp} ${note.text}`)
  }
  return lines.join('\n')
}

/**
 * 导出某一天的日志：把当天的时刻按同一套格式串起来，中间空一行。
 * 顶部带日期，所以每条时刻内部只需要时分秒。
 */
export function formatDayLog(dateKey: string, moments: Moment[]): string {
  if (moments.length === 0) return ''
  const header = `${dateKey} 今日时刻（${moments.length} 条）`
  const body = [...moments]
    .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
    .map((moment) => formatMomentForCopy(moment, { withDate: false }))
    .join('\n\n')
  return `${header}\n\n${body}`
}

export interface MomentGroup {
  dateKey: string
  label: string
  moments: Moment[]
}

/** 按自然日把时刻聚合成时间轴分组，组内保持从新到旧 */
export function groupMomentsByDate(moments: Moment[]): MomentGroup[] {
  const sorted = [...moments].sort(
    (a, b) => new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime(),
  )
  const groups = new Map<string, Moment[]>()
  for (const moment of sorted) {
    const key = toDateKey(new Date(moment.capturedAt))
    const bucket = groups.get(key)
    if (bucket) bucket.push(moment)
    else groups.set(key, [moment])
  }
  return [...groups.entries()].map(([dateKey, items]) => ({
    dateKey,
    label: formatDayHeading(dateKey),
    moments: items,
  }))
}

/**
 * 与系统时间同步的秒级时钟。
 *
 * 每次都重新读取系统时间而不是累加计数器，所以标签页休眠、切换或系统时间被改动后
 * 依然准确，不会出现漂移。只有在“秒”发生变化时才更新状态，避免每帧重渲染。
 */
export function useLiveClock(): Date {
  const [now, setNow] = useState(() => new Date())
  const lastSecond = useRef<number | null>(null)

  useEffect(() => {
    const tick = () => {
      const next = new Date()
      if (next.getSeconds() === lastSecond.current) return
      lastSecond.current = next.getSeconds()
      setNow(next)
    }

    const resync = () => {
      const next = new Date()
      lastSecond.current = next.getSeconds()
      setNow(next)
    }

    const timer = window.setInterval(tick, 200)
    document.addEventListener('visibilitychange', resync)
    window.addEventListener('focus', resync)
    resync()

    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', resync)
      window.removeEventListener('focus', resync)
    }
  }, [])

  return now
}
