'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Inbox, Loader2, MoreHorizontal, RefreshCw, Search } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/admin/form-kit'
import { ReviewRequestPanel } from '@/components/admin/review-request-panel'
import { Pill } from '@/components/admin/status-pill'
import {
  updateAdminBookingStatus,
  updateAdminBookingTrip,
  type AdminBookingFormLink,
  type AdminBookingSubmission,
  type AdminTrek,
  type BookingStatus,
  type BookingTrip,
} from '@/lib/api'
import { cleanPhone, formatDate, formatDateRange, formatDateTime, formatUsd } from '@/lib/admin-format'
import { buildSubmissionSections, isPreBooking, whatsappDigits } from '@/lib/booking-submission-view'
import {
  BOOKING_FILTERS,
  BOOKING_STEPS,
  DEFAULT_DEPOSIT_PERCENT,
  STATUS_PILL,
  depositAmount,
  fullName,
  peopleText,
  type BookingFilter,
} from '@/lib/booking-status'
import { cn } from '@/lib/utils'

const nameKey = (value?: string) => (value || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()

/** The trek a booking is for: the departure an admin picked, or a name match. */
export function trekFor(item: AdminBookingSubmission, treks: AdminTrek[]) {
  if (item.departure?.trek) {
    const linked = treks.find((trek) => trek._id === item.departure.trek)
    if (linked) return linked
  }
  const wanted = nameKey(item.trekPackage)
  if (!wanted) return undefined
  return (
    treks.find((trek) => nameKey(trek.name) === wanted) ||
    treks.find((trek) => {
      const name = nameKey(trek.name)
      return name && (wanted.includes(name) || name.includes(wanted))
    })
  )
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '')

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 border-b border-border py-2.5 sm:grid-cols-[9.5rem_minmax(0,1fr)]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children || <span className="text-muted-foreground">Not given</span>}</dd>
    </div>
  )
}

const sectionTitle = 'mb-2 mt-7 text-[13px] font-medium text-[#4d5168]'

type TripDraft = { packageName: string; packagePriceUsd: string; people: string; depositPercent: string; departure: string }

function TripEditor({
  item,
  trek,
  token,
  onSaved,
  onCancel,
}: {
  item: AdminBookingSubmission
  trek?: AdminTrek
  token: string
  onSaved: (updated: AdminBookingSubmission) => void
  onCancel: () => void
}) {
  const tiers = (trek?.pricing_tiers || []).filter((tier): tier is typeof tier & { price_usd: number } => (tier.price_usd || 0) > 0)
  const departures = (trek?.availability || []).map((range) => String(range.start_date).slice(0, 10)).sort()
  const [draft, setDraft] = useState<TripDraft>(() => ({
    packageName: item.trip?.packageName || tiers[0]?.name || '',
    packagePriceUsd: String(item.trip?.packagePriceUsd ?? tiers[0]?.price_usd ?? ''),
    people: String(item.trip?.people ?? ''),
    depositPercent: String(item.trip?.depositPercent ?? DEFAULT_DEPOSIT_PERCENT),
    departure: item.departure?.startDate || (departures.includes(item.trekStartDate || '') ? item.trekStartDate || '' : ''),
  }))
  const [saving, setSaving] = useState(false)
  const numberOrNull = (value: string) => (value.trim() === '' ? null : Number(value))

  const pickPackage = (name: string) => {
    const tier = tiers.find((option) => option.name === name)
    setDraft((prev) => ({ ...prev, packageName: name, packagePriceUsd: tier ? String(tier.price_usd) : prev.packagePriceUsd }))
  }

  const save = async () => {
    setSaving(true)
    try {
      const trip: BookingTrip = {
        packageName: draft.packageName,
        packagePriceUsd: numberOrNull(draft.packagePriceUsd),
        people: numberOrNull(draft.people),
        depositPercent: numberOrNull(draft.depositPercent),
      }
      const updated = await updateAdminBookingTrip(token, item._id, {
        trip,
        departure: { trek: trek && draft.departure ? trek._id : null, startDate: draft.departure },
      })
      onSaved(updated)
      toast.success('Trip saved.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The trip couldn’t be saved.')
    } finally {
      setSaving(false)
    }
  }

  const preview = depositAmount({
    packageName: draft.packageName,
    packagePriceUsd: numberOrNull(draft.packagePriceUsd),
    people: numberOrNull(draft.people),
    depositPercent: numberOrNull(draft.depositPercent),
  })
  const label = 'mb-1 block text-[13px] font-medium'
  const select = 'h-9 w-full rounded-lg border border-input bg-card px-2.5 text-sm'

  return (
    <div className="space-y-4 rounded-xl border border-border bg-background p-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="trip-package">Package</label>
          {tiers.length ? (
            <select id="trip-package" className={select} value={draft.packageName} onChange={(event) => pickPackage(event.target.value)}>
              {tiers.map((tier) => (
                <option key={tier.name} value={tier.name}>{tier.name}, {formatUsd(tier.price_usd)}</option>
              ))}
              {draft.packageName && !tiers.some((tier) => tier.name === draft.packageName) ? <option value={draft.packageName}>{draft.packageName}</option> : null}
            </select>
          ) : (
            <Input id="trip-package" value={draft.packageName} onChange={(event) => setDraft({ ...draft, packageName: event.target.value })} placeholder="e.g. Economic" />
          )}
        </div>
        <div>
          <label className={label} htmlFor="trip-price">Price per person (US$)</label>
          <Input id="trip-price" type="number" min={0} inputMode="decimal" value={draft.packagePriceUsd} onChange={(event) => setDraft({ ...draft, packagePriceUsd: event.target.value })} />
        </div>
        <div>
          <label className={label} htmlFor="trip-people">People</label>
          <Input id="trip-people" type="number" min={1} max={50} value={draft.people} onChange={(event) => setDraft({ ...draft, people: event.target.value })} placeholder="1" />
        </div>
        <div>
          <label className={label} htmlFor="trip-deposit">Deposit (%)</label>
          <Input id="trip-deposit" type="number" min={0} max={100} value={draft.depositPercent} onChange={(event) => setDraft({ ...draft, depositPercent: event.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <label className={label} htmlFor="trip-departure">Departure</label>
          {trek ? (
            <select id="trip-departure" className={select} value={draft.departure} onChange={(event) => setDraft({ ...draft, departure: event.target.value })}>
              <option value="">Not linked to a departure</option>
              {departures.map((start) => (
                <option key={start} value={start}>{formatDate(start)}</option>
              ))}
            </select>
          ) : (
            <p className="text-sm text-muted-foreground">“{item.trekPackage}” doesn’t match a trek, so it can’t be linked to a departure.</p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">Counted as booked on this date in the trek editor and dashboard once the deposit is paid.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Deposit: <b className="font-mono font-medium text-foreground">{preview !== null ? formatUsd(preview) : 'add a price'}</b>
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={saving}>Cancel</Button>
          <Button type="button" size="sm" onClick={() => void save()} disabled={saving}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Save trip
          </Button>
        </div>
      </div>
    </div>
  )
}

function SubmissionDetail({
  item,
  token,
  trek,
  linkConfig,
  downloading,
  onDownload,
  onToggleRead,
  onDelete,
  onUpdated,
}: {
  item: AdminBookingSubmission
  token: string
  trek?: AdminTrek
  linkConfig?: AdminBookingFormLink['formConfig']
  downloading: boolean
  onDownload: () => void
  onToggleRead: () => void
  onDelete: () => void
  onUpdated: (updated: AdminBookingSubmission) => void
}) {
  const data = (item.formData || {}) as Record<string, unknown>
  const sections = useMemo(() => buildSubmissionSections(data, linkConfig), [data, linkConfig])
  const phone = cleanPhone(item.mobileWhatsapp)
  const whatsapp = whatsappDigits(phone)
  const [editingTrip, setEditingTrip] = useState(false)
  const [savingStatus, setSavingStatus] = useState<BookingStatus | null>(null)
  const currentStep = BOOKING_STEPS.findIndex((step) => step.value === item.status)

  const setStatus = async (status: BookingStatus) => {
    if (status === item.status) return
    setSavingStatus(status)
    try {
      onUpdated(await updateAdminBookingStatus(token, item._id, status))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The status couldn’t be changed.')
    } finally {
      setSavingStatus(null)
    }
  }

  const deposit = depositAmount(item.trip)
  const tripType = text(data.tripType)
  const people = [peopleText(item.trip?.people), tripType === 'Group' ? 'group join' : tripType === 'Private' ? 'private trek' : ''].filter(Boolean).join(', ')
  const room = text(data.roomPreference) || text(data.accommodationPreference)
  const fitness = [text(data.fitnessLevel), text(data.highAltitudeExperience)].filter(Boolean).join('. ')
  const insurance = text(data.insuranceProvider) || (data.insuranceDetailsLater === true ? 'Will share before the trek' : '')
  const replySubject = `Your ${item.trekPackage || 'trek'} with Gele Trekking`

  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[22px] font-normal leading-7">{fullName(item)}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {[item.trekPackage, `received ${formatDateTime(item.createdAt)}`, isPreBooking(data) ? 'pre-booking form' : 'private booking form'].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {item.pdfPurgedAt ? (
            <span className="hidden text-xs text-muted-foreground sm:inline">PDF removed {formatDate(item.pdfPurgedAt)}</span>
          ) : (
            <Button size="sm" variant="outline" disabled={downloading} onClick={onDownload}>
              {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Download PDF
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`More actions for ${fullName(item)}`}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onToggleRead}>{item.isRead ? 'Mark as unread' : 'Mark as read'}</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive">Delete booking…</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" asChild>
          <a href={`mailto:${item.email}?subject=${encodeURIComponent(replySubject)}`}>Reply by email</a>
        </Button>
        {whatsapp && (
          <Button size="sm" variant="outline" asChild>
            <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          </Button>
        )}
        {phone && (
          <Button size="sm" variant="outline" asChild>
            <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="font-mono">{phone}</a>
          </Button>
        )}
      </div>

      <div role="group" aria-label="Booking status" className="mt-6 grid grid-cols-2 overflow-hidden rounded-[10px] border border-border sm:grid-cols-5">
        {BOOKING_STEPS.map((step, index) => {
          const current = step.value === item.status
          const done = index < currentStep
          return (
            <button
              key={step.value}
              type="button"
              aria-pressed={current}
              disabled={savingStatus !== null}
              onClick={() => void setStatus(step.value)}
              className={cn(
                'border-b border-r border-border px-3 py-2.5 text-left text-[13px] transition-colors last:border-r-0 sm:border-b-0',
                current ? 'bg-primary font-medium text-primary-foreground' : done ? 'bg-background text-[#4d5168] hover:bg-muted' : 'bg-card text-muted-foreground hover:bg-background'
              )}
            >
              {done ? <span className="text-[#2f6b2a]" aria-hidden="true">✓ </span> : null}
              {step.label}
              {savingStatus === step.value ? <Loader2 className="ml-1 inline h-3 w-3 animate-spin" /> : null}
            </button>
          )
        })}
      </div>

      <div className="flex items-center justify-between">
        <h3 className={sectionTitle}>Trip</h3>
        {!editingTrip && (
          <button type="button" onClick={() => setEditingTrip(true)} className="mt-5 text-[13px] font-medium text-primary hover:underline">
            Edit trip
          </button>
        )}
      </div>
      {editingTrip ? (
        <TripEditor
          item={item}
          trek={trek}
          token={token}
          onCancel={() => setEditingTrip(false)}
          onSaved={(updated) => {
            onUpdated(updated)
            setEditingTrip(false)
          }}
        />
      ) : (
        <dl className="grid grid-cols-1 gap-x-8 text-sm lg:grid-cols-2">
          <Row label="Trek">{item.trekPackage}</Row>
          <Row label="Dates">
            {formatDateRange(item.trekStartDate, item.trekEndDate) ? <span className="font-mono">{formatDateRange(item.trekStartDate, item.trekEndDate)}</span> : null}
            {item.departure?.startDate && item.departure.startDate !== item.trekStartDate ? (
              <span className="block text-xs text-muted-foreground">Linked to the {formatDate(item.departure.startDate)} departure</span>
            ) : null}
          </Row>
          <Row label="Package">
            {item.trip?.packageName || item.trip?.packagePriceUsd ? (
              <>
                {item.trip.packageName}
                {item.trip.packagePriceUsd ? <span className="font-mono">{item.trip.packageName ? ', ' : ''}{formatUsd(item.trip.packagePriceUsd)}</span> : null}
              </>
            ) : null}
          </Row>
          <Row label="People">{people}</Row>
          <Row label="Room">{room}</Row>
          <Row label={`Deposit, ${item.trip?.depositPercent ?? DEFAULT_DEPOSIT_PERCENT}%`}>
            {deposit !== null ? <span className="font-mono">{formatUsd(deposit)}</span> : <span className="text-muted-foreground">Add the package price</span>}
          </Row>
        </dl>
      )}

      <h3 className={sectionTitle}>Guest</h3>
      {item.formDataPurgedAt ? (
        <p className="text-sm text-muted-foreground">Form answers were removed on {formatDate(item.formDataPurgedAt)} under the data retention policy.</p>
      ) : (
        <dl className="grid grid-cols-1 gap-x-8 text-sm lg:grid-cols-2">
          <Row label="Nationality">{text(data.nationality)}</Row>
          <Row label="Email">
            <a href={`mailto:${item.email}`} className="hover:underline">{item.email}</a>
          </Row>
          <Row label="Fitness">{fitness}</Row>
          <Row label="Insurance">{insurance}</Row>
        </dl>
      )}

      <h3 className={sectionTitle}>After the trek</h3>
      <ReviewRequestPanel token={token} bookingId={item._id} email={item.email} />

      {!item.formDataPurgedAt && sections.length > 0 && (
        <details className="group mt-7 rounded-xl border border-border">
          <summary className="cursor-pointer list-none px-4 py-3 text-[13px] font-medium text-[#4d5168] marker:hidden">
            All form answers <span className="text-muted-foreground group-open:hidden">(show)</span>
          </summary>
          <div className="space-y-5 border-t border-border px-4 py-4">
            {sections.map((section) => (
              <section key={section.title}>
                <h4 className="border-b border-border pb-1.5 text-sm font-medium">{section.title}</h4>
                <dl className="mt-2.5 grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
                  {section.rows.map((row) => (
                    <div key={row.label} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{row.label}</dt>
                      <dd className="whitespace-pre-wrap break-words text-sm">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}

export function SubmissionsTab({
  items,
  links,
  treks,
  token,
  loading,
  downloadingId,
  initialFilter = 'all',
  initialId = null,
  onRefresh,
  onDownload,
  onSetRead,
  onDelete,
  onUpdated,
}: {
  items: AdminBookingSubmission[]
  links: AdminBookingFormLink[]
  treks: AdminTrek[]
  token: string | null
  loading: boolean
  downloadingId: string | null
  initialFilter?: BookingFilter
  initialId?: string | null
  onRefresh: () => void
  onDownload: (item: AdminBookingSubmission) => void
  onSetRead: (item: AdminBookingSubmission, isRead: boolean) => void
  onDelete: (item: AdminBookingSubmission) => void
  onUpdated: (item: AdminBookingSubmission) => void
}) {
  const [picked, setPicked] = useState<string | null>(initialId)
  const [showingDetail, setShowingDetail] = useState(Boolean(initialId))
  const [filter, setFilter] = useState<BookingFilter>(initialFilter)
  const [query, setQuery] = useState('')

  useEffect(() => setFilter(initialFilter), [initialFilter])
  useEffect(() => {
    if (initialId) {
      setPicked(initialId)
      setShowingDetail(true)
    }
  }, [initialId])

  const filtered = useMemo(() => {
    const rule = BOOKING_FILTERS.find((option) => option.value === filter) || BOOKING_FILTERS[0]
    const q = query.trim().toLowerCase()
    return items.filter(
      (item) => rule.matches(item.status) && (!q || [item.firstName, item.lastName, item.email, item.mobileWhatsapp, item.trekPackage].some((value) => (value || '').toLowerCase().includes(q)))
    )
  }, [filter, items, query])

  // Desktop shows the first booking straight away; that doesn't count as having read it.
  const selected = items.find((item) => item._id === picked) ?? filtered[0] ?? items[0] ?? null

  const open = (item: AdminBookingSubmission) => {
    setPicked(item._id)
    setShowingDetail(true)
    // Only phones swap screens; side by side, the reader keeps their place.
    if (window.matchMedia('(max-width: 1023px)').matches) window.scrollTo({ top: 0 })
    if (!item.isRead) onSetRead(item, true)
  }

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[21rem_minmax(0,1fr)]">
      <div className={cn('overflow-hidden rounded-xl border border-border bg-card', showingDetail && 'hidden lg:block')}>
        <div className="flex flex-wrap gap-1.5 border-b border-border p-3" role="group" aria-label="Show bookings">
          {BOOKING_FILTERS.map((option) => {
            const count = items.filter((item) => option.matches(item.status)).length
            const active = filter === option.value
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(option.value)}
                className={cn(
                  'h-7 rounded-md border px-2.5 text-[13px] transition-colors',
                  active ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card text-[#4d5168] hover:bg-muted'
                )}
              >
                {option.label} <span className={cn('ml-0.5 font-mono text-xs', active ? 'text-white/70' : 'text-muted-foreground')}>{count}</span>
              </button>
            )
          })}
        </div>
        <div className="flex items-center gap-2 border-b border-border p-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, email, phone or trek" aria-label="Search bookings" className="h-9 pl-8" />
          </div>
          <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Refresh bookings" disabled={loading} onClick={onRefresh}>
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          </Button>
        </div>

        {loading && items.length === 0 ? (
          <div className="space-y-2 p-3" aria-busy="true" aria-label="Loading bookings">
            {[0, 1, 2].map((key) => <div key={key} className="h-14 animate-pulse rounded-md bg-muted" />)}
          </div>
        ) : filtered.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">{items.length === 0 ? 'No bookings yet.' : 'No bookings here.'}</p>
        ) : (
          <ul>
            {filtered.map((item) => {
              const active = selected?._id === item._id
              const pill = STATUS_PILL[item.status]
              return (
                <li key={item._id}>
                  <button
                    type="button"
                    onClick={() => open(item)}
                    aria-current={active ? 'true' : undefined}
                    className={cn(
                      'grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                      active ? 'lg:bg-secondary lg:shadow-[inset_2px_0_0_var(--primary)]' : 'hover:bg-background'
                    )}
                  >
                    <span className={cn('truncate', item.isRead ? 'font-normal' : 'font-medium')}>
                      {fullName(item)}
                      {!item.isRead && <span className="sr-only"> (unread)</span>}
                    </span>
                    <Pill tone={pill.tone}>{pill.label}</Pill>
                    <span className="truncate text-[13px] text-muted-foreground">{item.trekPackage}</span>
                    <span className="text-right font-mono text-[13px] text-muted-foreground">{formatDate(item.createdAt)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className={cn('rounded-xl border border-border bg-card p-5 sm:p-6', !showingDetail && 'hidden lg:block')}>
        {showingDetail && (
          <Button size="sm" variant="ghost" className="-ml-2 mb-3 gap-1.5 lg:hidden" onClick={() => setShowingDetail(false)}>
            <ArrowLeft className="h-4 w-4" /> All bookings
          </Button>
        )}
        {selected && token ? (
          <SubmissionDetail
            key={selected._id}
            item={selected}
            token={token}
            trek={trekFor(selected, treks)}
            linkConfig={links.find((link) => link._id === selected.formLink)?.formConfig}
            downloading={downloadingId === selected._id}
            onDownload={() => onDownload(selected)}
            onToggleRead={() => onSetRead(selected, !selected.isRead)}
            onDelete={() => onDelete(selected)}
            onUpdated={onUpdated}
          />
        ) : (
          <EmptyState icon={<Inbox className="h-5 w-5" />} title="No booking selected" description="Submitted booking forms appear here." />
        )}
      </div>
    </div>
  )
}
