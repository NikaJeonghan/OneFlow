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
 * 第一行是时间锚点加记录正文；下面的备注按各自时刻缩进列出，
 * 跨天的备注会带上日期，避免只显示时分秒造成歧义。
 */
export function formatMomentForCopy(moment: Moment): string {
  const anchor = new Date(moment.capturedAt)
  const lines: string[] = []
  lines.push(moment.record ? `${formatFullTimestamp(anchor)} ${moment.record}` : formatFullTimestamp(anchor))

  const anchorDay = toDateKey(anchor)
  for (const note of moment.notes) {
    const at = new Date(note.createdAt)
    const stamp = toDateKey(at) === anchorDay
      ? formatClockTime(at)
      : `${toDateKey(at).slice(5)} ${formatClockTime(at)}`
    lines.push(`  ${stamp} ${note.text}`)
  }
  return lines.join('\n')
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
