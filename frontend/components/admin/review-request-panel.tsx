'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ChevronDown, Loader2, Pencil, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, TextArea } from '@/components/admin/form-kit'
import { useConfirm } from '@/components/admin/use-confirm'
import {
  getReviewEmailTemplate,
  getReviewRequest,
  resetReviewEmailTemplate,
  resetReviewRequestEmail,
  sendReviewRequestNow,
  setReviewRequestStatus,
  updateReviewEmailTemplate,
  updateReviewRequestEmail,
  type ReviewRequestInfo,
  type ReviewSite,
} from '@/lib/api'
import { formatDate, formatDateTime } from '@/lib/admin-format'
import { cn } from '@/lib/utils'


const PLACEHOLDERS = [
  { token: '{name}', label: 'Guest name' },
  { token: '{trek}', label: 'Trek name' },
  { token: '{reviewLink}', label: 'Review link' },
  { token: '{site}', label: 'Site name' },
]

type Draft = { scope: 'booking' | 'all'; subject: string; text: string; customized: boolean }

function SiteCard({ name, status, busy, canSend, onSend, extra }: { name: string; status: React.ReactNode; busy: boolean; canSend: boolean; onSend: () => void; extra?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-[10px] border border-border px-3.5 py-3">
      <div className="min-w-0">
        <p className="text-sm">{name}</p>
        <small className="block text-xs text-muted-foreground">{status}</small>
        {extra}
      </div>
      {canSend && (
        <Button size="sm" variant="outline" disabled={busy} onClick={onSend}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Send
        </Button>
      )}
    </div>
  )
}

/** "After the trek": review requests for Google (also sent automatically), Tripadvisor and Trustpilot, and the email wording. */
export function ReviewRequestPanel({ token, bookingId, email }: { token: string; bookingId: string; email: string }) {
  const [info, setInfo] = useState<ReviewRequestInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const messageRef = useRef<HTMLTextAreaElement>(null)
  const [askConfirm, confirmDialog] = useConfirm()

  const load = async () => {
    try {
      setInfo(await getReviewRequest(token, bookingId))
    } catch {
      setInfo(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setInfo(null)
    setLoading(true)
    setShowPreview(false)
    setDraft(null)
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId])

  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true)
    try {
      await action()
      toast.success(success)
      await load()
      return true
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong')
      return false
    } finally {
      setBusy(false)
    }
  }

  const [sending, setSending] = useState<'google' | ReviewSite | null>(null)
  const sendNow = async (site: 'google' | ReviewSite = 'google') => {
    const siteName = site === 'google' ? 'Google' : info?.sites?.[site]?.name || site
    if (!(await askConfirm({ title: `Ask ${email} for a ${siteName} review?`, description: `They get one email now with the ${siteName} review link. Each site's request is sent only once.`, confirmLabel: 'Send email' }))) return
    setSending(site)
    await run(() => sendReviewRequestNow(token, bookingId, site), `${siteName} review request sent.`)
    setSending(null)
  }

  const saveDraft = async () => {
    if (!draft) return
    const email = { subject: draft.subject, text: draft.text }
    const saved =
      draft.scope === 'all'
        ? await run(() => updateReviewEmailTemplate(token, email), 'Standard email saved.')
        : await run(() => updateReviewRequestEmail(token, bookingId, email), 'Email saved for this booking.')
    if (saved) setDraft(null)
  }

  const resetEmail = async () => {
    if (!(await askConfirm({ title: 'Go back to the standard email?', description: 'Your edits to this email will be removed.', confirmLabel: 'Use standard email' }))) return
    await run(() => resetReviewRequestEmail(token, bookingId), 'Back to the standard email.')
  }

  const editForAll = async () => {
    setBusy(true)
    try {
      setDraft({ scope: 'all', ...(await getReviewEmailTemplate(token)) })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  const resetStandard = async () => {
    if (!(await askConfirm({ title: 'Restore the original wording?', description: 'Your standard email will be replaced for every booking not edited individually.', confirmLabel: 'Restore original' }))) return
    if (await run(() => resetReviewEmailTemplate(token), 'Original wording restored.')) setDraft(null)
  }

  const insertPlaceholder = (placeholder: string) => {
    if (!draft) return
    const start = messageRef.current?.selectionStart ?? draft.text.length
    const end = messageRef.current?.selectionEnd ?? draft.text.length
    setDraft({ ...draft, text: draft.text.slice(0, start) + placeholder + draft.text.slice(end) })
    requestAnimationFrame(() => {
      messageRef.current?.focus()
      messageRef.current?.setSelectionRange(start + placeholder.length, start + placeholder.length)
    })
  }

  // Holds the panel's height so the booking below doesn't jump while this loads.
  if (!info) return loading ? <div className="h-[4.5rem] animate-pulse rounded-[10px] border border-border bg-muted/30" aria-hidden="true" /> : null
  const canEdit = info.status !== 'sent'
  const reviewLinkMissing = draft ? !draft.text.includes(info.reviewUrl) && !(draft.scope === 'all' && /\{reviewlink\}/i.test(draft.text)) : false

  let googleStatus = ''
  if (info.status === 'sent') googleStatus = `Sent ${formatDate(info.sentAt)}`
  else if (info.status === 'skipped') googleStatus = 'Won’t be sent'
  else if (info.status === 'failed') googleStatus = `Failed${info.error ? `: ${info.error}` : ''}`
  else if (!info.automaticSendingEnabled) googleStatus = 'Not sent'
  else googleStatus = info.scheduledFor ? `Sends on ${formatDate(info.scheduledFor)}` : 'Not sent'

  const siteStatus = (site: ReviewSite) => {
    const record = info.sites?.[site]
    if (record?.sentAt) return `Sent ${formatDate(record.sentAt)}`
    if (record?.error) return `Failed: ${record.error}`
    return 'Not sent'
  }

  return (
    <div className="space-y-3">
      {confirmDialog}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SiteCard
          name="Google"
          status={googleStatus}
          busy={busy && sending === 'google'}
          canSend={info.status !== 'sent' && !draft}
          onSend={() => void sendNow('google')}
          extra={
            info.status === 'pending' || info.status === 'failed' ? (
              <button type="button" disabled={busy} className="mt-0.5 text-xs text-primary hover:underline" onClick={() => void run(() => setReviewRequestStatus(token, bookingId, 'skipped'), "This booking won't be emailed.")}>
                Don’t send
              </button>
            ) : info.status === 'skipped' ? (
              <button type="button" disabled={busy} className="mt-0.5 text-xs text-primary hover:underline" onClick={() => void run(() => setReviewRequestStatus(token, bookingId, 'pending'), 'Review request scheduled again.')}>
                Schedule again
              </button>
            ) : null
          }
        />
        {(['tripadvisor', 'trustpilot'] as const).map((site) => (
          <SiteCard
            key={site}
            name={info.sites?.[site]?.name || site}
            status={siteStatus(site)}
            busy={busy && sending === site}
            canSend={Boolean(info.sites) && !info.sites?.[site]?.sentAt && !draft}
            onSend={() => void sendNow(site)}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {info.status === 'sent' && info.sentAt ? `Google request sent ${formatDateTime(info.sentAt)}. ` : ''}
        {info.automaticSendingEnabled
          ? 'Google requests go out automatically 2 days after the trek ends. Tripadvisor and Trustpilot are sent only when you press Send.'
          : 'Automatic sending is off, so every request is sent only when you press Send.'}
      </p>

      <Button size="sm" variant="ghost" className="-ml-2 gap-1" disabled={Boolean(draft)} onClick={() => setShowPreview((value) => !value)} aria-expanded={showPreview}>
        Review email <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', showPreview && 'rotate-180')} />
      </Button>

      {showPreview && !draft && (
        <div className="rounded-md border border-border bg-muted/30 p-3 text-xs">
          <p className="mb-2 text-muted-foreground">The Google email. Tripadvisor and Trustpilot get the standard wording with their own name and link: use {'{site}'} where the site’s name should go.</p>
          <p className="font-medium text-foreground">Subject: {info.preview.subject}</p>
          <pre className="mt-2 whitespace-pre-wrap break-words font-sans leading-relaxed text-muted-foreground">{info.preview.text}</pre>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Button size="sm" variant="outline" className="gap-1.5" disabled={busy} onClick={() => void editForAll()}>
              <Pencil className="h-3.5 w-3.5" /> Edit for all bookings
            </Button>
            {canEdit && (
              <Button size="sm" variant="outline" className="gap-1.5" disabled={busy} onClick={() => setDraft({ scope: 'booking', ...info.preview, customized: info.customized })}>
                <Pencil className="h-3.5 w-3.5" /> Edit for this booking
              </Button>
            )}
            {canEdit && info.customized && (
              <Button size="sm" variant="ghost" className="gap-1.5" disabled={busy} onClick={() => void resetEmail()}>
                <RotateCcw className="h-3.5 w-3.5" /> Use standard email
              </Button>
            )}
            {info.customized && <span className="text-muted-foreground">Edited for this booking, so changes for all bookings won&apos;t affect it</span>}
          </div>
        </div>
      )}

      {draft && (
        <div className="space-y-3 rounded-md border border-border bg-muted/30 p-3">
          <p className="text-sm font-medium text-foreground">{draft.scope === 'all' ? 'Standard email for all bookings' : 'Email for this booking only'}</p>
          <Field label="Subject" count={{ value: draft.subject, max: 150 }}>
            <Input className="h-10" maxLength={150} value={draft.subject} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} />
          </Field>
          {draft.scope === 'all' && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              Insert in message:
              {PLACEHOLDERS.map(({ token: placeholder, label }) => (
                <Button key={placeholder} type="button" size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => insertPlaceholder(placeholder)}>
                  {label}
                </Button>
              ))}
            </div>
          )}
          <Field
            label="Message"
            hint={
              draft.scope === 'all'
                ? 'Used for every review email not yet sent, except bookings edited individually. Words in { } are filled in for each guest, in the subject too.'
                : 'Used for this booking only, whether it is sent automatically or with Send now.'
            }
            count={{ value: draft.text, max: 5000 }}
          >
            <TextArea ref={messageRef} rows={12} maxLength={5000} value={draft.text} onChange={(event) => setDraft({ ...draft, text: event.target.value })} />
          </Field>
          {reviewLinkMissing && (
            <p role="status" className="flex items-start gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              The Google review link is no longer in this message, so guests would have no way to leave a review.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="gap-1.5" disabled={busy || !draft.subject.trim() || !draft.text.trim()} onClick={() => void saveDraft()}>
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save email
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setDraft(null)}>Cancel</Button>
            {draft.scope === 'all' && draft.customized && (
              <Button size="sm" variant="ghost" className="gap-1.5" disabled={busy} onClick={() => void resetStandard()}>
                <RotateCcw className="h-3.5 w-3.5" /> Restore original wording
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
