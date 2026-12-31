import { useEffect, useState } from 'react'

/** Nepal is UTC+5:45 all year (no daylight saving). */
const NEPAL_OFFSET_MS = (5 * 60 + 45) * 60 * 1000

type Scheduled = { isActive?: boolean; startsAt?: string | null; endsAt?: string | null }

const time = (value?: string | null) => {
  if (!value) return null
  const ms = new Date(value).getTime()
  return Number.isNaN(ms) ? null : ms
}

export type AlertStatus = 'off' | 'scheduled' | 'live' | 'ended'

/** Where an alert is in its schedule at `now`. */
export function alertStatus(alert: Scheduled, now = Date.now()): AlertStatus {
  if (alert.isActive === false) return 'off'
  const start = time(alert.startsAt)
  const end = time(alert.endsAt)
  if (end !== null && now >= end) return 'ended'
  if (start !== null && now < start) return 'scheduled'
  return 'live'
}

export const isAlertLive = (alert: Scheduled, now = Date.now()) => alertStatus(alert, now) === 'live'

/** The next moment (ms) one of these alerts starts or ends, or null. */
export function nextAlertChange(alerts: Scheduled[], now = Date.now()): number | null {
  let next: number | null = null
  for (const alert of alerts) {
    for (const value of [time(alert.startsAt), time(alert.endsAt)]) {
      if (value !== null && value > now && (next === null || value < next)) next = value
    }
  }
  return next
}

/**
 * The alerts that are live now. Re-renders at the exact second one starts or
 * ends, so a banner disappears on time even while the page stays open.
 */
export function useLiveAlerts<T extends Scheduled>(alerts: T[]): T[] {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const next = nextAlertChange(alerts, now)
    if (next === null) return
    // setTimeout tops out at ~24.8 days; wake up early and check again if further away.
    const delay = Math.min(next - Date.now() + 50, 2 ** 31 - 1)
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(delay, 0))
    return () => window.clearTimeout(timer)
  }, [alerts, now])
  return alerts.filter((alert) => isAlertLive(alert, now))
}

/** ISO moment → Nepal date "YYYY-MM-DD" and time "HH:MM:SS". */
export function toNepalParts(value?: string | null): { date: string; time: string } {
  const ms = time(value)
  if (ms === null) return { date: '', time: '' }
  const iso = new Date(ms + NEPAL_OFFSET_MS).toISOString()
  return { date: iso.slice(0, 10), time: iso.slice(11, 19) }
}

/** Nepal date "YYYY-MM-DD" and time "HH:MM[:SS]" → ISO moment, or null if incomplete. */
export function fromNepalParts(date: string, clock: string): string | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!d) return null
  const t = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(clock || '00:00:00')
  if (!t) return null
  const ms = Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2], +(t[3] || 0)) - NEPAL_OFFSET_MS
  return new Date(ms).toISOString()
}

/** "17 Jan 2027, 09:30:00 Nepal time" */
export function formatNepalMoment(value?: string | null): string {
  const { date, time: clock } = toNepalParts(value)
  if (!date) return ''
  const [y, m, d] = date.split('-').map(Number)
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]
  return `${d} ${month} ${y}, ${clock} Nepal time`
}
