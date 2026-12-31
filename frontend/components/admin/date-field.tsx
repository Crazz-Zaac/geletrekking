'use client'

import { cn } from '@/lib/utils'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const daysIn = (year: number, month: number) => new Date(Date.UTC(year || 2000, month, 0)).getUTCDate()

/**
 * A date picked as day / month / year, so it always reads "17 Jan 2027"
 * whatever language the browser uses. The value is "YYYY-MM-DD" or ''.
 */
export function DateField({
  value,
  onChange,
  label,
  id,
  fromYear,
  toYear,
  className,
  size = 'md',
}: {
  value: string
  onChange: (value: string) => void
  /** Read out for the three boxes, e.g. "Departure 1 start date". */
  label: string
  id?: string
  fromYear?: number
  toYear?: number
  className?: string
  size?: 'sm' | 'md'
}) {
  const [y, m, d] = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split('-').map(Number) : [0, 0, 0]
  const thisYear = new Date().getFullYear()
  const first = Math.min(fromYear ?? thisYear - 1, y || thisYear)
  const last = Math.max(toYear ?? thisYear + 4, y || thisYear)
  const years = Array.from({ length: last - first + 1 }, (_, index) => first + index)

  const update = (next: { y?: number; m?: number; d?: number }) => {
    const year = next.y ?? y
    const month = next.m ?? m
    let day = next.d ?? d
    if (!year || !month || !day) {
      // Fill the rest in with something sensible so one change gives a whole date.
      const now = new Date()
      const filled = { y: year || now.getFullYear(), m: month || now.getMonth() + 1, d: day || 1 }
      day = Math.min(filled.d, daysIn(filled.y, filled.m))
      onChange(`${filled.y}-${String(filled.m).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
      return
    }
    day = Math.min(day, daysIn(year, month))
    onChange(`${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
  }

  const box = cn(
    'rounded-lg border border-input bg-card text-sm tabular-nums focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30',
    size === 'sm' ? 'h-8 px-1.5' : 'h-9 px-2'
  )

  return (
    <div role="group" aria-label={label} className={cn('flex items-center gap-1', className)}>
      <select id={id} aria-label={`${label}: day`} className={cn(box, 'w-[4.75rem]')} value={d || ''} onChange={(event) => update({ d: Number(event.target.value) })}>
        {!d && <option value="">Day</option>}
        {Array.from({ length: daysIn(y, m || 1) }, (_, index) => index + 1).map((day) => (
          <option key={day} value={day}>{day}</option>
        ))}
      </select>
      <select aria-label={`${label}: month`} className={cn(box, 'w-[5.5rem]')} value={m || ''} onChange={(event) => update({ m: Number(event.target.value) })}>
        {!m && <option value="">Month</option>}
        {MONTHS.map((name, index) => (
          <option key={name} value={index + 1}>{name}</option>
        ))}
      </select>
      <select aria-label={`${label}: year`} className={cn(box, 'w-[5.75rem]')} value={y || ''} onChange={(event) => update({ y: Number(event.target.value) })}>
        {!y && <option value="">Year</option>}
        {years.map((year) => (
          <option key={year} value={year}>{year}</option>
        ))}
      </select>
    </div>
  )
}
