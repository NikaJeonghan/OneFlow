import { useLiveClock } from '../lib/clock'

interface LiveClockProps {
  variant?: 'inline' | 'hero'
}

/**
 * 与系统时间同步的秒级时钟。
 * 秒位单独成元素并以 key 触发重挂载，让每秒的跳动都有一次轻微的动画反馈。
 */
export function LiveClock({ variant = 'inline' }: LiveClockProps) {
  const now = useLiveClock()
  const hours = String(now.getHours()).padStart(2, '0')
  const minutes = String(now.getMinutes()).padStart(2, '0')
  const seconds = String(now.getSeconds()).padStart(2, '0')

  return (
    <time className={`live-clock live-clock-${variant}`} dateTime={now.toISOString()}>
      <span className="sr-only">当前时间 {hours} 时 {minutes} 分 {seconds} 秒</span>
      <span className="live-clock-part" aria-hidden="true">{hours}:{minutes}</span>
      <span className="live-clock-part live-clock-seconds" aria-hidden="true" key={seconds}>{seconds}</span>
    </time>
  )
}
