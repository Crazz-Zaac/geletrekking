'use client'

import { useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { DateField } from '@/components/admin/date-field'
import { formatDate } from '@/lib/admin-format'
import { addCalendarDays, buildDepartures, parseCalendarDate, tripDays, type DepartureRepeat } from '@/lib/trek-availability'
import { cn } from '@/lib/utils'

export type DepartureRange = {
  start_date: string
  end_date: string
  status: 'available' | 'guaranteed' | 'limited' | 'booked'
  /** With "limited": places left ("2 spots left" on the website); empty shows "Few places left". */
  spots_left?: number
  note: string
}

const STATUSES: { value: DepartureRange['status']; label: string; selected: string }[] = [
  { value: 'guaranteed', label: 'Guaranteed', selected: 'bg-[#d9ecd4] font-medium text-[#1f5219]' },
  { value: 'available', label: 'Open', selected: 'bg-[#eaf3e8] font-medium text-[#2f6b2a]' },
  { value: 'limited', label: 'Few left', selected: 'bg-[#fff6cc] font-medium text-[#7a5a00]' },
  { value: 'booked', label: 'Full', selected: 'bg-muted font-medium text-foreground' },
]

const REPEATS: { value: DepartureRepeat; label: string }[] = [
  { value: 'once', label: 'Just this date' },
  { value: 'weekly', label: 'Every week' },
  { value: 'fortnightly', label: 'Every 2 weeks' },
  { value: 'monthly', label: 'Every month' },
]

const today = () => new Date().toISOString().slice(0, 10)
const byStart = (a: DepartureRange, b: DepartureRange) => a.start_date.localeCompare(b.start_date) || a.end_date.localeCompare(b.end_date)
const countPast = (list: DepartureRange[]) => list.filter((range) => range.start_date < today()).length

function longDate(date: string) {
  const parsed = parseCalendarDate(date)
  return parsed ? `${parsed.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })} ${formatDate(date)}` : ''
}

const quickLabel = 'mb-1 block text-[13px] font-medium'
const selectClass = 'h-9 w-full rounded-lg border border-input bg-card px-2.5 text-sm'

export function DepartureDatesEditor({
  ranges,
  tripLength,
  onChange,
  bookedOn,
}: {
  ranges: DepartureRange[]
  tripLength: number
  onChange: (ranges: DepartureRange[]) => void
  /** People booked on the departure starting that day (paid deposits). */
  bookedOn?: (startDate: string) => number
}) {
  const [start, setStart] = useState('')
  const [daysOverride, setDaysOverride] = useState('')
  const [repeat, setRepeat] = useState<DepartureRepeat>('once')
  const [until, setUntil] = useState('')
  const [message, setMessage] = useState('')
  const [showPast, setShowPast] = useState(false)
  const [notesOpen, setNotesOpen] = useState<Set<number>>(new Set())
  // Worked out only when the list is sorted, so a row can't jump away mid-edit.
  const [pastCount, setPastCount] = useState(() => countPast(ranges))

  const days = daysOverride === '' ? tripLength : Number(daysOverride)
  const planned = buildDepartures({ start, days, repeat, until })
  const existing = new Set(ranges.map((range) => range.start_date))
  const fresh = planned.filter((item) => !existing.has(item.start_date))
  const upcoming = ranges.length - pastCount
  const mismatched = tripLength > 0
    ? ranges.flatMap((range, index) => (index >= pastCount && tripDays(range.start_date, range.end_date) !== tripLength ? [index] : []))
    : []

  const commit = (list: DepartureRange[]) => {
    const sorted = [...list].sort(byStart)
    onChange(sorted)
    setPastCount(countPast(sorted))
    setNotesOpen(new Set())
  }

  const updateRow = (index: number, patch: Partial<DepartureRange>) =>
    onChange(ranges.map((range, i) => (i === index ? { ...range, ...patch } : range)))

  const changeStart = (index: number, value: string) => {
    const range = ranges[index]
    const length = tripDays(range.start_date, range.end_date) || tripLength
    updateRow(index, { start_date: value, end_date: parseCalendarDate(value) && length > 0 ? addCalendarDays(value, length - 1) : range.end_date })
  }

  const add = () => {
    if (fresh.length === 0) return
    commit([...ranges, ...fresh.map((item) => ({ ...item, status: 'available' as const, note: '' }))])
    const skipped = planned.length - fresh.length
    setMessage(`Added ${fresh.length} ${fresh.length === 1 ? 'departure' : 'departures'}${skipped ? `. ${skipped} already existed` : ''}. Remember to save the trek.`)
    setStart('')
    setUntil('')
  }

  const matchAll = () =>
    commit(ranges.map((range, index) => (mismatched.includes(index) ? { ...range, end_date: addCalendarDays(range.start_date, tripLength - 1) } : range)))

  let preview = ''
  if (start && planned.length === 1) preview = `Returns ${longDate(planned[0].end_date)}.`
  else if (planned.length > 1) preview = `${planned.length} departures, ${longDate(planned[0].start_date)} to ${longDate(planned[planned.length - 1].start_date)}.`
  if (preview && fresh.length < planned.length) {
    preview += fresh.length === 0 ? ' Already added.' : ` ${planned.length - fresh.length} already added and will be skipped.`
  }

  const renderRow = (range: DepartureRange, index: number) => {
    const length = tripDays(range.start_date, range.end_date)
    const offLength = tripLength > 0 && length !== tripLength
    const showNote = notesOpen.has(index) || Boolean(range.note)
    const booked = bookedOn ? bookedOn(range.start_date) : 0
    const past = index < pastCount
    return (
      <tr
        key={index}
        className={cn('border-b border-border align-middle last:border-b-0', past && 'text-muted-foreground')}
        onBlur={(event) => {
          if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
          if (ranges.some((item, i) => i > 0 && byStart(ranges[i - 1], item) > 0)) commit(ranges)
        }}
      >
        <td className="py-2 pl-3 pr-2">
          <DateField size="sm" label={`Departure ${index + 1} start date`} value={range.start_date} onChange={(value) => changeStart(index, value)} />
        </td>
        <td className="px-2 py-2">
          <DateField size="sm" label={`Departure ${index + 1} return date`} value={range.end_date} onChange={(value) => updateRow(index, { end_date: value })} />
          {offLength ? (
            <span className="mt-1 block text-xs text-[#7a5a00]">{length > 0 ? `${length} ${length === 1 ? 'day' : 'days'}` : 'Check dates'}</span>
          ) : null}
        </td>
        <td className="px-2 py-2 font-mono tabular-nums">{booked}</td>
        <td className="px-2 py-2">
          <div role="group" aria-label={`Departure ${index + 1} status`} className="inline-flex overflow-hidden rounded-md border border-border">
            {STATUSES.map((status) => (
              <button
                key={status.value}
                type="button"
                aria-pressed={range.status === status.value}
                onClick={() => updateRow(index, { status: status.value, spots_left: status.value === 'limited' ? range.spots_left : undefined })}
                className={cn('border-r border-border px-2.5 py-1.5 text-xs transition-colors last:border-r-0', range.status === status.value ? status.selected : 'bg-card text-muted-foreground hover:bg-muted')}
              >
                {status.label}
              </button>
            ))}
          </div>
          {range.status === 'limited' ? (
            <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <Input
                type="number"
                min={1}
                max={99}
                inputMode="numeric"
                aria-label={`Departure ${index + 1} places left`}
                value={range.spots_left ?? ''}
                onChange={(event) => {
                  const value = Math.round(Number(event.target.value))
                  updateRow(index, { spots_left: value >= 1 && value <= 99 ? value : undefined })
                }}
                placeholder="–"
                className="h-8 w-16"
              />
              {range.spots_left ? `Shows “${range.spots_left} ${range.spots_left === 1 ? 'spot' : 'spots'} left”` : 'places left (empty: “Few places left”)'}
            </label>
          ) : null}
          {showNote ? (
            <Input
              aria-label={`Departure ${index + 1} note`}
              value={range.note}
              onChange={(event) => updateRow(index, { note: event.target.value })}
              placeholder="Shown on the website, e.g. Led by Gele"
              className="mt-2 h-8 max-w-xs"
            />
          ) : null}
        </td>
        <td className="py-2 pl-2 pr-3 text-right">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label={`More for the ${formatDate(range.start_date)} departure`}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setNotesOpen((current) => new Set(current).add(index))}>{range.note ? 'Edit note' : 'Add a note'}</DropdownMenuItem>
              {offLength && tripLength > 0 ? (
                <DropdownMenuItem onSelect={() => updateRow(index, { end_date: addCalendarDays(range.start_date, tripLength - 1) })}>Make it {tripLength} days</DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => commit(ranges.filter((_, i) => i !== index))}>Remove date</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </td>
      </tr>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-5 py-4">
        <div>
          <h3 className="text-[15px] font-medium">Departure dates</h3>
          <p className="text-xs text-muted-foreground">Booked counts people whose deposit is paid. Dates show on the website after you save.</p>
        </div>
        <p className="text-xs text-muted-foreground">
          {upcoming} upcoming{pastCount ? ` · ${pastCount} past` : ''}
        </p>
      </div>

      {mismatched.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[#fff6cc] px-5 py-2 text-sm text-[#5c4300]">
          <span>{mismatched.length} upcoming {mismatched.length === 1 ? 'departure doesn’t' : 'departures don’t'} match the {tripLength}-day trek length.</span>
          <button type="button" onClick={matchAll} className="font-medium underline underline-offset-2">Match return dates to {tripLength} days</button>
        </div>
      ) : null}

      {ranges.length === 0 ? (
        <p className="px-5 py-6 text-center text-sm text-muted-foreground">No departures yet. Add the first one below.</p>
      ) : (
        <>
          {pastCount > 0 ? (
            <button type="button" onClick={() => setShowPast((value) => !value)} aria-expanded={showPast} className="px-5 pt-3 text-xs font-medium text-primary hover:underline">
              {showPast ? 'Hide' : 'Show'} {pastCount} past {pastCount === 1 ? 'departure' : 'departures'}
            </button>
          ) : null}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th scope="col" className="py-2.5 pl-3 pr-2 font-normal">Start</th>
                  <th scope="col" className="px-2 py-2.5 font-normal">End</th>
                  <th scope="col" className="px-2 py-2.5 font-normal">Booked</th>
                  <th scope="col" className="px-2 py-2.5 font-normal">Status</th>
                  <th scope="col" className="py-2.5 pl-2 pr-3"><span className="sr-only">More</span></th>
                </tr>
              </thead>
              <tbody>{ranges.map((range, index) => (index >= pastCount || showPast ? renderRow(range, index) : null))}</tbody>
            </table>
          </div>
        </>
      )}

      <div className="border-t border-border bg-background px-4 py-4">
        <div className={cn('grid grid-cols-2 items-end gap-3', repeat === 'once' ? 'md:grid-cols-[auto_6rem_minmax(9rem,1fr)_auto]' : 'md:grid-cols-[auto_6rem_minmax(9rem,1fr)_auto_auto]')}>
          <div className="col-span-2 md:col-span-1">
            <span className={quickLabel} id="departure-start-label">Start date</span>
            <DateField label="New departure start date" value={start} onChange={(value) => { setStart(value); setMessage('') }} />
          </div>
          <div>
            <label htmlFor="departure-days" className={quickLabel}>Days</label>
            <Input id="departure-days" className="h-9" type="number" min={1} max={60} value={daysOverride === '' ? tripLength || '' : daysOverride} onChange={(event) => setDaysOverride(event.target.value)} />
          </div>
          <div>
            <label htmlFor="departure-repeat" className={quickLabel}>Repeat</label>
            <select id="departure-repeat" value={repeat} onChange={(event) => setRepeat(event.target.value as DepartureRepeat)} className={selectClass}>
              {REPEATS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
          {repeat !== 'once' ? (
            <div className="col-span-2 md:col-span-1">
              <span className={quickLabel}>Repeat until</span>
              <DateField label="Repeat until" value={until} onChange={setUntil} />
            </div>
          ) : null}
          <div className="col-span-2 md:col-span-1">
            <Button type="button" variant="outline" onClick={add} disabled={fresh.length === 0 || start < today()} className="h-9 w-full">
              {fresh.length > 1 ? `Add ${fresh.length} dates` : 'Add date'}
            </Button>
          </div>
        </div>
        <p className="mt-2 min-h-4 text-xs text-muted-foreground" role="status">
          {start && start < today() ? 'Pick a date from today on.' : message || preview}
        </p>
      </div>
    </div>
  )
}
