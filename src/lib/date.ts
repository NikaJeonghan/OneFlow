import { addDays, format, isSameDay, parseISO, startOfWeek } from 'date-fns'

export const DATE_KEY = 'yyyy-MM-dd'

export function toDateKey(date: Date = new Date()): string {
  return format(date, DATE_KEY)
}

export function fromDateKey(value: string): Date {
  return parseISO(`${value}T12:00:00`)
}

export function todayKey(): string {
  return toDateKey(new Date())
}

export function isToday(value?: string): boolean {
  return Boolean(value && isSameDay(fromDateKey(value), new Date()))
}

export function isOverdue(value?: string): boolean {
  return Boolean(value && value < todayKey())
}

export function getCurrentWeek(anchor = new Date()): Date[] {
  const start = startOfWeek(anchor, { weekStartsOn: 1 })
  return Array.from({ length: 7 }, (_, index) => addDays(start, index))
}

export function formatChineseDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(date)
}

export function greetingForHour(hour = new Date().getHours()): string {
  if (hour < 6) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export function formatEstimate(minutes?: number): string {
  if (!minutes) return ''
  if (minutes < 60) return `${minutes} 分钟`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours} 小时 ${rest} 分` : `${hours} 小时`
}