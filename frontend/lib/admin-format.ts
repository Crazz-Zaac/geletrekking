/**
 * One date, money and phone style for the whole admin, matching the site:
 * "17 Jan 2027", "29 Dec 2026, 14:20 Nepal time", "US$ 2,099".
 */

const NEPAL = 'Asia/Kathmandu'
// Spelled out here: some browsers write September as "Sept".
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Day, month and year of a moment, in UTC or in Nepal time. */
function parts(date: Date, zone: 'UTC' | typeof NEPAL) {
  const [year, month, day] = date.toLocaleDateString('en-CA', { timeZone: zone }).split('-').map(Number)
  return { year, month, day }
}

type DateInput = string | number | Date | null | undefined

const isCalendarDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null
  // A bare YYYY-MM-DD is a calendar day, not a moment: read it as such.
  const parsed = isCalendarDay(value) ? new Date(`${value}T00:00:00Z`) : new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/** "17 Jan 2027". Calendar days (YYYY-MM-DD) are shown as written; moments in Nepal time. */
export function formatDate(value: DateInput) {
  const date = toDate(value)
  if (!date) return typeof value === 'string' ? value : ''
  const { year, month, day } = parts(date, isCalendarDay(value) ? 'UTC' : NEPAL)
  return `${day} ${MONTH_SHORT[month - 1]} ${year}`
}

/** "Thursday, 31 Dec 2026" */
export function formatLongDate(value: DateInput = new Date()) {
  const date = toDate(value)
  if (!date) return ''
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'long', timeZone: isCalendarDay(value) ? 'UTC' : NEPAL })
  return `${weekday}, ${formatDate(value)}`
}

/** "29 Dec 2026, 14:20 Nepal time" */
export function formatDateTime(value: DateInput) {
  const date = toDate(value)
  if (!date) return ''
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: NEPAL })
  return `${formatDate(date)}, ${time} Nepal time`
}

/** "17–31 Jan 2027", "28 Feb – 13 Mar 2027" or "29 Dec 2026 – 12 Jan 2027". */
export function formatDateRange(start?: string | null, end?: string | null) {
  const a = toDate(start)
  const b = toDate(end)
  if (!a) return b ? formatDate(end) : ''
  if (!b) return formatDate(start)
  const month = (d: Date) => MONTH_SHORT[d.getUTCMonth()]
  const sameYear = a.getUTCFullYear() === b.getUTCFullYear()
  if (sameYear && a.getUTCMonth() === b.getUTCMonth()) return `${a.getUTCDate()}–${b.getUTCDate()} ${month(b)} ${b.getUTCFullYear()}`
  if (sameYear) return `${a.getUTCDate()} ${month(a)} – ${b.getUTCDate()} ${month(b)} ${b.getUTCFullYear()}`
  return `${formatDate(start)} – ${formatDate(end)}`
}

/** "5 hrs", "1 day", "3 weeks": how long something has been waiting. */
export function waitedFor(value: DateInput, now = Date.now()) {
  const date = toDate(value)
  if (!date) return ''
  const minutes = Math.max(0, Math.round((now - date.getTime()) / 60000))
  if (minutes < 2) return 'just now'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hr' : 'hrs'}`
  const days = Math.round(hours / 24)
  if (days < 14) return `${days} ${days === 1 ? 'day' : 'days'}`
  if (days < 60) return `${Math.round(days / 7)} weeks`
  return `${Math.round(days / 30)} months`
}

/** "2 days ago" (or "just now"). */
export function timeAgo(value: DateInput, now = Date.now()) {
  const waited = waitedFor(value, now)
  return !waited || waited === 'just now' ? waited : `${waited} ago`
}

/** "US$ 2,099" (no decimals unless there are cents). */
export function formatUsd(value?: number | null) {
  if (value === null || value === undefined || !Number.isFinite(value)) return ''
  const cents = Math.round(value * 100) % 100 !== 0
  return `US$\u00A0${value.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 })}`
}

/** "$1,899" for compact lists. */
export function formatPrice(value?: number | null, symbol = '$') {
  if (!value) return ''
  return `${symbol}${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
}

/** One leading "+" at most: guests sometimes type "++49…". */
export function cleanPhone(phone?: string | null) {
  return (phone || '').replace(/\s+/g, ' ').trim().replace(/^(?:\+\s*){2,}/, '+')
}

/** Today in Nepal as YYYY-MM-DD. */
export function todayInNepal(now = new Date()) {
  return now.toLocaleDateString('en-CA', { timeZone: NEPAL })
}

/** YYYY-MM-DD plus a number of days. */
export function addDays(day: string, days: number) {
  const date = toDate(day)
  if (!date) return day
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
