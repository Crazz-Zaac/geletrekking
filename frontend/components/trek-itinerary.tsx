'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import type { ItineraryDay } from '@/lib/data'
import { buildItineraryRows, type ItineraryRow } from '@/lib/trek-itinerary'
import { AltitudeProfile } from '@/components/altitude-profile'
import { Alt } from '@/components/altitude'
import { cn } from '@/lib/utils'

const TAG = 'ml-2 inline-block whitespace-nowrap rounded-md px-2 py-0.5 align-[1px] text-xs font-medium'

function DayRow({
  row,
  open,
  isHighestNight,
  isHighestPoint,
  onToggle,
  renderText,
}: {
  row: ItineraryRow
  open: boolean
  /** The highest overnight stop of the trek. */
  isHighestNight: boolean
  /** The day the trek reaches its maximum altitude (overnight or "Also reached"). */
  isHighestPoint: boolean
  onToggle: () => void
  renderText: (value: string) => ReactNode
}) {
  const panelId = `itinerary-day-${row.day}-panel`
  const panelRef = useRef<HTMLDivElement>(null)
  const latestToggle = useRef(onToggle)
  latestToggle.current = onToggle
  const how = [row.distance?.label, row.walkingHours].filter(Boolean).join(' · ')

  // React writes a plain `hidden`; "until-found" lets find-in-page (Ctrl+F) search and open collapsed days.
  useEffect(() => {
    if (!open) panelRef.current?.setAttribute('hidden', 'until-found')
  }, [open])

  // A find-in-page match reveals the day; keep the button state in step.
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const reveal = () => latestToggle.current()
    panel.addEventListener('beforematch', reveal)
    return () => panel.removeEventListener('beforematch', reveal)
  }, [])

  return (
    <li id={`itinerary-day-${row.day}`} className="scroll-mt-[124px] border-b border-brand-line">
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="grid min-h-12 w-full grid-cols-[44px_minmax(0,1fr)_auto_16px] items-baseline gap-x-3 py-3.5 text-left transition-colors hover:text-brand-orange-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-orange-ink md:grid-cols-[56px_minmax(0,1fr)_110px_190px_16px] md:gap-x-4"
        >
          <span className="font-mono text-[13px] tabular-nums text-brand-ink-3">Day {row.day}</span>
          <span className="font-medium">
            {row.route}
            {isHighestPoint ? <span className={cn(TAG, 'bg-brand-orange-soft text-brand-orange-ink')}>Highest point</span> : null}
            {isHighestNight ? <span className={cn(TAG, 'bg-brand-orange-soft text-brand-orange-ink')}>Highest night</span> : null}
            {row.isAcclimatisation ? <span className={cn(TAG, 'bg-brand-yellow-soft text-[#6a5200]')}>Rest day</span> : null}
            {row.alsoReached ? (
              <span data-testid="also-reached" className="mt-0.5 block text-[13px] font-normal text-brand-ink-2">
                <span aria-hidden="true" className="relative -top-px mr-1 text-[0.75em] text-brand-orange">▲</span>
                Also reached {row.alsoReached.name}, <span className="font-mono tabular-nums">{row.alsoReached.metres.toLocaleString('en-US')} m</span>
              </span>
            ) : null}
          </span>
          <span className="text-[13px] text-brand-ink-2">{row.altitude !== undefined ? <Alt metres={row.altitude} /> : null}</span>
          {how ? <span className="col-start-2 col-end-4 -mt-0.5 text-[13px] text-brand-ink-3 md:col-start-4 md:col-end-5 md:mt-0 md:text-right">{how}</span> : null}
          <ChevronDown
            aria-hidden="true"
            className={cn('col-start-4 row-start-1 h-4 w-4 self-center text-brand-ink-3 transition-transform md:col-start-5', open && 'rotate-180')}
          />
        </button>
      </h3>

      {/* Always in the HTML, so search engines read every day; collapsed days are only hidden visually. */}
      {/* No padding on the panel itself: hidden="until-found" keeps its box, so padding would show on closed days. */}
      <div ref={panelRef} id={panelId} hidden={!open}>
        <div className="pb-5 md:pl-[72px] md:pr-8">
        {row.facts.length > 0 ? (
          <dl className="mb-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {row.facts.map((fact) => (
              <div key={fact.kind} className="flex gap-2">
                <dt className="text-brand-ink-3">{fact.label}</dt>
                <dd className="text-brand-navy">{fact.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {row.body ? <div className="max-w-[64ch] text-[15px] leading-relaxed text-brand-ink-2">{renderText(row.body)}</div> : null}
      </div>
      </div>
    </li>
  )
}

export function TrekItinerary({
  days,
  maxAltitude,
  maxAltitudePlace,
  renderText,
}: {
  days: ItineraryDay[]
  /** The trek's highest point, which can be above any overnight stop. */
  maxAltitude: number
  maxAltitudePlace?: string
  renderText: (value: string) => ReactNode
}) {
  const rows = useMemo(() => buildItineraryRows(days), [days])
  const [openDays, setOpenDays] = useState<Set<number>>(() => new Set())
  const chartRows = rows.filter((row): row is ItineraryRow & { altitude: number } => row.altitude !== undefined)
  const allOpen = rows.length > 0 && openDays.size === rows.length
  const highestNight = chartRows.reduce<number | undefined>((best, row) => (best === undefined || row.altitude > best ? row.altitude : best), undefined)
  const highestNightDay = chartRows.find((row) => row.altitude === highestNight)?.day
  // Highest point: the trek's maximum altitude, reached overnight or as a day's "Also reached" (a pass or summit).
  const topOfDay = (row: ItineraryRow) => Math.max(row.altitude ?? 0, row.alsoReached?.metres ?? 0)
  const highestPoint = Math.max(maxAltitude || 0, ...rows.map(topOfDay))
  const highestPointDay = highestPoint > 0 ? rows.find((row) => topOfDay(row) === highestPoint)?.day : undefined

  const toggle = (day: number) =>
    setOpenDays((current) => {
      const next = new Set(current)
      if (next.has(day)) next.delete(day)
      else next.add(day)
      return next
    })

  return (
    <div>
      <AltitudeProfile rows={chartRows} highestPoint={maxAltitude} highestPointPlace={maxAltitudePlace} />

      <div className="mb-2 flex justify-end print:hidden">
        <button
          type="button"
          onClick={() => setOpenDays(allOpen ? new Set() : new Set(rows.map((row) => row.day)))}
          className="min-h-11 text-sm font-medium text-brand-orange-ink underline underline-offset-4 transition-colors hover:text-brand-navy"
        >
          {allOpen ? 'Close all days' : 'Open all days'}
        </button>
      </div>

      <ol className="border-t border-brand-line">
        {rows.map((row) => (
          <DayRow
            key={row.day}
            row={row}
            open={openDays.has(row.day)}
            // One tag when the highest night is itself the highest point.
            isHighestNight={row.day === highestNightDay && highestNight !== highestPoint}
            isHighestPoint={row.day === highestPointDay}
            onToggle={() => toggle(row.day)}
            renderText={renderText}
          />
        ))}
      </ol>
    </div>
  )
}
