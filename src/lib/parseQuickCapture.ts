import { addDays, format, startOfDay, startOfWeek } from 'date-fns'
import type { NewTaskInput, TaskPriority, TaskStatus } from '../data/types'
import { DATE_KEY } from './date'

const weekdays: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 0, 天: 0 }

export interface QuickCaptureOptions {
  mode: 'today' | 'inbox' | 'project'
  now?: Date
  projectId?: string
}

export function parseQuickCapture(raw: string, options: QuickCaptureOptions): NewTaskInput {
  const now = options.now ?? new Date()
  let title = raw.trim()
  let dueDate: string | undefined
  let plannedDate: string | undefined
  let plannedTime: string | undefined
  let estimateMinutes: number | undefined
  let priority: TaskPriority = 'none'
  const tags: string[] = []

  title = title.replace(/#([^\s#]+)/g, (_, tag: string) => {
    if (!tags.includes(tag)) tags.push(tag)
    return ''
  })

  if (/!(高|p1)/i.test(title)) {
    priority = 'high'
    title = title.replace(/!(高|p1)/i, '')
  } else if (/!(中|p2)/i.test(title)) {
    priority = 'medium'
    title = title.replace(/!(中|p2)/i, '')
  } else if (/!(低|p3)/i.test(title)) {
    priority = 'low'
    title = title.replace(/!(低|p3)/i, '')
  }

  const estimatedHours = title.match(/(\d+(?:\.\d+)?)\s*(?:个)?小时/)
  const estimatedMinutes = title.match(/(\d+)\s*分钟/)
  if (estimatedHours) {
    estimateMinutes = Math.round(Number(estimatedHours[1]) * 60)
    title = title.replace(estimatedHours[0], '')
  } else if (estimatedMinutes) {
    estimateMinutes = Number(estimatedMinutes[1])
    title = title.replace(estimatedMinutes[0], '')
  }

  const colonTime = title.match(/(?:在|@)?(\d{1,2}):(\d{2})/)
  const chineseTime = title.match(/(?:在|@)?(\d{1,2})点(半)?/)
  if (colonTime) {
    const hour = Math.min(23, Number(colonTime[1]))
    const minute = Math.min(59, Number(colonTime[2]))
    plannedTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    title = title.replace(colonTime[0], '')
  } else if (chineseTime) {
    const hour = Math.min(23, Number(chineseTime[1]))
    const minute = chineseTime[2] ? 30 : 0
    plannedTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    title = title.replace(chineseTime[0], '')
  }

  if (/今天/.test(title)) {
    dueDate = format(now, DATE_KEY)
    title = title.replace(/今天/g, '')
  } else if (/明天/.test(title)) {
    dueDate = format(addDays(now, 1), DATE_KEY)
    title = title.replace(/明天/g, '')
  } else if (/后天/.test(title)) {
    dueDate = format(addDays(now, 2), DATE_KEY)
    title = title.replace(/后天/g, '')
  } else {
    const nextWeekMatch = title.match(/下周([一二三四五六日天])/)
    const weekdayMatch = title.match(/周([一二三四五六日天])/)
    if (nextWeekMatch || weekdayMatch) {
      const weekdayChar = nextWeekMatch?.[1] ?? weekdayMatch?.[1]
      const target = weekdayChar ? weekdays[weekdayChar] : 1
      const monday = startOfWeek(now, { weekStartsOn: 1 })
      const offset = (target + 6) % 7
      let date = addDays(monday, offset + (nextWeekMatch ? 7 : 0))
      if (!nextWeekMatch && date < startOfDay(now)) date = addDays(date, 7)
      dueDate = format(date, DATE_KEY)
      title = title.replace(nextWeekMatch?.[0] ?? weekdayMatch?.[0] ?? '', '')
    } else {
      const isoDate = title.match(/\b(20\d{2}-\d{2}-\d{2})\b/)
      const chineseDate = title.match(/(\d{1,2})月(\d{1,2})日/)
      if (isoDate) {
        dueDate = isoDate[1]
        title = title.replace(isoDate[0], '')
      } else if (chineseDate) {
        dueDate = format(new Date(now.getFullYear(), Number(chineseDate[1]) - 1, Number(chineseDate[2])), DATE_KEY)
        title = title.replace(chineseDate[0], '')
      }
    }
  }

  const status: TaskStatus = options.mode === 'inbox' ? 'inbox' : 'todo'
  if (options.mode === 'today') plannedDate = format(now, DATE_KEY)

  return {
    title: title.replace(/\s+/g, ' ').replace(/^[-，,。\s]+|[-，,。\s]+$/g, '').trim() || raw.trim(),
    notes: '',
    status,
    priority,
    projectId: options.projectId,
    tags,
    dueDate,
    plannedDate,
    plannedTime,
    estimateMinutes,
  }
}