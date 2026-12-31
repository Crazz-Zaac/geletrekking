'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getAdminToken, getAdminUser } from '@/lib/admin-auth'
import {
  getAdminBlogs,
  getAdminBookingSubmissions,
  getAdminDepartureBookings,
  getAdminSslHealth,
  getAdminTreks,
  listAuditLogs,
  type AdminBlog,
  type AdminBookingSubmission,
  type AdminDepartureBookings,
  type AdminSslHealthResponse,
  type AdminTrek,
  type AuditLog,
} from '@/lib/api'
import { addDays, formatDate, formatDateRange, formatLongDate, formatUsd, todayInNepal, waitedFor } from '@/lib/admin-format'
import { PILL_CLASS, STATUS_PILL, depositAmount, fullName, peopleText, waitingSince } from '@/lib/booking-status'
import { Pill } from '@/components/admin/status-pill'
import { cn } from '@/lib/utils'

type DashboardData = {
  bookings: AdminBookingSubmission[] | null
  treks: AdminTrek[] | null
  departures: AdminDepartureBookings | null
  blogs: AdminBlog[] | null
  ssl: AdminSslHealthResponse | null
  failedSignIns: AuditLog[] | null
}

const EMPTY: DashboardData = { bookings: null, treks: null, departures: null, blogs: null, ssl: null, failedSignIns: null }
const DAY = 24 * 60 * 60 * 1000

function settled<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === 'fulfilled' ? result.value : null
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`


function Stat({ label, value, note, alert = false, href }: { label: string; value: number | null; note: string; alert?: boolean; href: string }) {
  return (
    <Link href={href} className="block rounded-xl border border-border bg-card px-5 py-4 transition-colors hover:border-[rgba(29,32,64,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <p className="text-sm text-muted-foreground">{label}</p>
      {value === null ? (
        <Skeleton className="mt-1.5 h-8 w-10" />
      ) : (
        <span className={cn('mt-1 block font-mono text-[28px] font-medium leading-9 tabular-nums', alert && value > 0 ? 'text-[#b8380a]' : 'text-foreground')}>{value}</span>
      )}
      <small className="mt-0.5 block min-h-4 text-xs text-muted-foreground">{note}</small>
    </Link>
  )
}

const DEPARTURE_STATUS = {
  guaranteed: { label: 'Guaranteed', tone: 'ok' },
  available: { label: 'Open', tone: 'ok' },
  limited: { label: 'Few left', tone: 'deposit' },
  booked: { label: 'Full', tone: 'quiet' },
} as const

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData>(EMPTY)
  const [loaded, setLoaded] = useState(false)
  const [isSuperadmin, setIsSuperadmin] = useState(false)
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    setNow(Date.now())
    const token = getAdminToken()
    const superadmin = getAdminUser()?.role === 'superadmin'
    setIsSuperadmin(superadmin)
    if (!token) return

    const notPermitted = Promise.reject(new Error('not permitted'))
    notPermitted.catch(() => undefined)
    void Promise.allSettled([
      getAdminBookingSubmissions(token),
      getAdminTreks(token),
      getAdminDepartureBookings(token),
      getAdminBlogs(token),
      superadmin ? getAdminSslHealth(token) : notPermitted,
      superadmin ? listAuditLogs(token, { action: 'admin.login', outcome: 'failure', limit: 100 }) : notPermitted,
    ]).then(([bookings, treks, departures, blogs, ssl, audit]) => {
      setData({
        bookings: settled(bookings),
        treks: settled(treks),
        departures: settled(departures),
        blogs: settled(blogs),
        ssl: settled(ssl),
        failedSignIns: settled(audit)?.logs ?? null,
      })
      setLoaded(true)
    })
  }, [])

  const view = useMemo(() => {
    const bookings = data.bookings || []
    const time = now ?? 0
    const today = todayInNepal(new Date(time || Date.now()))
    const waitingReply = bookings.filter((item) => item.status === 'new')
    const waitingDeposit = bookings.filter((item) => item.status === 'replied')
    const oldestReply = waitingReply.reduce<string | null>((oldest, item) => (!oldest || item.createdAt < oldest ? item.createdAt : oldest), null)
    const depositStarts = waitingDeposit.map((item) => item.trekStartDate || '').filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today).sort()
    const thisWeek = bookings.filter((item) => time - new Date(item.createdAt).getTime() < 7 * DAY).length
    const lastWeek = bookings.filter((item) => {
      const age = time - new Date(item.createdAt).getTime()
      return age >= 7 * DAY && age < 14 * DAY
    }).length

    const attention = [...waitingReply, ...waitingDeposit].sort((a, b) => waitingSince(a).localeCompare(waitingSince(b)))

    const horizon = addDays(today, 30)
    const counts = data.departures?.counts || {}
    const upcoming = (data.treks || [])
      .filter((trek) => trek.is_active !== false)
      .flatMap((trek) =>
        (trek.availability || []).map((range) => {
          const start = String(range.start_date || '').slice(0, 10)
          return {
            key: `${trek._id}:${start}`,
            start,
            trek,
            days: trek.duration_days || 0,
            status: range.status || 'available',
            spotsLeft: range.status === 'limited' ? range.spots_left : undefined,
            booked: counts[`${trek._id}:${start}`] || 0,
          }
        })
      )
      .filter((departure) => departure.start >= today)
      .sort((a, b) => a.start.localeCompare(b.start))
    const nextThirty = upcoming.filter((departure) => departure.start <= horizon)

    const drafts = (data.blogs || []).filter((blog) => !blog.isPublished)
    const weekAgo = time - 7 * DAY
    const failed = (data.failedSignIns || []).filter((log) => log.createdAt && new Date(log.createdAt).getTime() >= weekAgo)

    let weekNote = ''
    if (data.bookings) {
      const diff = thisWeek - lastWeek
      weekNote = diff === 0 ? 'Same as last week' : `${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} than last week`
    }

    return { waitingReply, waitingDeposit, oldestReply, depositStarts, thisWeek, weekNote, attention, upcoming, nextThirty, drafts, failed }
  }, [data, now])

  const summary = (() => {
    if (!data.bookings) return loaded ? 'Bookings couldn’t be loaded.' : ''
    const parts = []
    if (view.waitingReply.length) parts.push(`${plural(view.waitingReply.length, 'booking needs', 'bookings need')} a reply`)
    if (view.waitingDeposit.length) parts.push(`${plural(view.waitingDeposit.length, 'guest owes', 'guests owe')} a deposit`)
    return parts.length ? `${parts.join(', ')}.` : 'Nothing is waiting on you.'
  })()

  const ssl = data.ssl
  const sslWarning = ssl && (ssl.status !== 'valid' || (ssl.daysRemaining !== null && ssl.daysRemaining < 30))

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-normal leading-8 text-foreground">{now ? formatLongDate(new Date(now)) : 'Dashboard'}</h1>
          <p className="mt-1 min-h-5 text-sm text-muted-foreground">{summary}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/admin/blogs">New blog post</Link>
          </Button>
          <Button asChild>
            <Link href="/admin/treks?new=1">New trek</Link>
          </Button>
        </div>
      </div>

      {sslWarning && (
        <div role="alert" className="rounded-xl border border-[#d43f0d]/40 bg-[#fdeee7] px-5 py-3 text-sm text-[#7a2a08]">
          <b className="font-medium">The SSL certificate needs attention</b>
          {ssl?.validTo ? `: it ${ssl.status === 'expired' ? 'ended' : 'ends'} on ${formatDate(ssl.validTo)}.` : ` (${ssl?.status}).`} Install a new Cloudflare Origin Certificate on the server (see docker/SSL_SETUP.md).
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Today">
        <Stat
          label="Waiting for a reply"
          value={data.bookings ? view.waitingReply.length : loaded ? 0 : null}
          note={view.oldestReply ? `Oldest ${waitedFor(view.oldestReply, now ?? undefined)} ago` : data.bookings ? 'All answered' : ''}
          alert
          href="/admin/bookings?filter=new"
        />
        <Stat
          label="Waiting for deposit"
          value={data.bookings ? view.waitingDeposit.length : loaded ? 0 : null}
          note={view.depositStarts[0] ? `Due before ${formatDate(view.depositStarts[0])}` : data.bookings ? 'None owed' : ''}
          href="/admin/bookings?filter=deposit"
        />
        <Stat label="New bookings this week" value={data.bookings ? view.thisWeek : loaded ? 0 : null} note={view.weekNote} href="/admin/bookings" />
        <Stat
          label="Departures in 30 days"
          value={data.treks ? view.nextThirty.length : loaded ? 0 : null}
          note={view.upcoming[0] ? `Next on ${formatDate(view.upcoming[0].start)}` : data.treks ? 'None planned' : ''}
          href="/admin/treks"
        />
      </section>

      <section className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-medium">Needs attention</h2>
            <Link href="/admin/bookings" className="text-[13px] font-medium text-primary hover:underline">All bookings</Link>
          </div>
          {!loaded ? (
            <div className="space-y-2 p-5">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-10 w-full" />)}</div>
          ) : view.attention.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">Nothing waiting. New bookings will show here.</p>
          ) : (
            <ul>
              {view.attention.slice(0, 8).map((item) => {
                const pill = STATUS_PILL[item.status]
                const deposit = item.status === 'replied' ? depositAmount(item.trip) : null
                const sub = [
                  item.trekPackage,
                  peopleText(item.trip?.people),
                  deposit ? `deposit ${formatUsd(deposit)}` : formatDateRange(item.trekStartDate, item.trekEndDate) || 'dates open',
                ].filter(Boolean).join(' · ')
                return (
                  <li key={item._id} className="border-b border-border last:border-b-0">
                    <Link href={`/admin/bookings?id=${item._id}`} className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-2 transition-colors hover:bg-background sm:grid-cols-[minmax(0,1fr)_auto_4.5rem]">
                      <span className="min-w-0">
                        <b className="block truncate font-medium">{fullName(item)}</b>
                        <span className="block truncate text-[13px] text-muted-foreground">{sub}</span>
                      </span>
                      <Pill tone={pill.tone}>{pill.label}</Pill>
                      <span className="hidden text-right text-xs text-muted-foreground sm:block">{waitedFor(waitingSince(item), now ?? undefined)}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-medium">Upcoming departures</h2>
            <Link href="/admin/treks" className="text-[13px] font-medium text-primary hover:underline">Manage dates</Link>
          </div>
          {!loaded ? (
            <div className="space-y-2 p-5">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-10 w-full" />)}</div>
          ) : view.upcoming.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No departure dates yet. Add them in each trek under Dates and prices.</p>
          ) : (
            <ul>
              {view.upcoming.slice(0, 6).map((departure) => {
                const status = DEPARTURE_STATUS[departure.status] || DEPARTURE_STATUS.available
                const [, , day] = departure.start.split('-')
                const month = formatDate(departure.start).split(' ')[1]
                return (
                  <li key={departure.key} className="border-b border-border last:border-b-0">
                    <Link href={`/admin/treks?edit=${departure.trek._id}&tab=dates`} className="grid min-h-14 grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-4 px-5 py-2 transition-colors hover:bg-background">
                      <span className="font-mono text-sm tabular-nums">{Number(day)} {month}</span>
                      <span className="min-w-0">
                        <b className="block truncate font-medium">{departure.trek.name}</b>
                        <span className="block truncate text-[13px] text-muted-foreground">
                          {[departure.days ? `${departure.days} days` : '', departure.booked ? `${departure.booked} booked` : ''].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <Pill tone={status.tone}>{departure.spotsLeft ? `${departure.spotsLeft} left` : status.label}</Pill>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>

      <p className="flex flex-wrap gap-x-6 gap-y-2 px-1 py-3 text-[13px] text-muted-foreground">
        {data.blogs && (
          <span>
            Drafts <b className="font-medium text-foreground">{view.drafts.length}</b>
            {view.drafts[0] ? (
              <>
                {' · '}
                <Link href="/admin/blogs" className="text-primary hover:underline">{view.drafts[0].title || 'Untitled'}</Link>
              </>
            ) : null}
          </span>
        )}
        {isSuperadmin && ssl?.validTo && !sslWarning && (
          <span>
            SSL valid until <b className="font-mono font-medium text-foreground">{formatDate(ssl.validTo)}</b>
          </span>
        )}
        {isSuperadmin && data.failedSignIns && (
          <span>
            {view.failed.length === 0 ? 'No failed sign-ins in the last 7 days' : (
              <b className="font-medium text-[#b8380a]">{plural(view.failed.length, 'failed sign-in', 'failed sign-ins')} in the last 7 days</b>
            )}
            {' · '}
            <Link href="/admin/audit-logs" className="text-primary hover:underline">Audit logs</Link>
          </span>
        )}
      </p>
    </div>
  )
}
