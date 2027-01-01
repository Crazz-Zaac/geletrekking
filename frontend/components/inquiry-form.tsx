'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Trek } from '@/lib/data'
import { submitContactMessage } from '@/lib/api'
import { TurnstileWidget } from '@/components/turnstile-widget'
import { useSiteSettings } from '@/hooks/use-site-settings'
import { getContactLinks } from '@/lib/contact-links'
import { BUTTON_PRIMARY } from '@/lib/cta'
import { formatDepartureRange, getBookableDepartures } from '@/lib/trek-availability'
import { cn } from '@/lib/utils'

/** A choice made elsewhere on the page (package in the side panel, a departure row). */
export type InquiryPrefill = { packageTier?: string; departure?: string }

type TrekOption = Pick<Trek, 'slug' | 'title'>

interface InquiryFormProps {
  /** The trek this page is about. Its "Preferred trek" field is then hidden. */
  trek?: Trek
  /** Treks to choose from when the trek isn't known (on /contact). */
  treks?: TrekOption[]
  /** Pre-selects a trek in the list, e.g. from /contact?trek=everest-base-camp-trek. */
  initialTrekSlug?: string
  /** Extra lines sent with the message, such as the plan from /plan-my-trek. */
  details?: string
  /** Each new object is applied once. */
  prefill?: InquiryPrefill | null
  source?: string
}

type Fields = {
  name: string
  email: string
  phone: string
  people: string
  trek: string
  departure: string
  packageTier: string
  message: string
}
type FieldErrors = Partial<Record<keyof Fields, string>>

const OTHER_DATES = 'Other dates'
const NOT_SURE = 'Not sure yet'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function usd(value: number) {
  return `US$\u00A0${value.toLocaleString('en-US')}`
}

/** Shown when the security check or the server fails; the WhatsApp link follows it. */
const SEND_FAILED = 'We couldn’t send this.'

function validate(fields: Fields): FieldErrors {
  const errors: FieldErrors = {}
  if (!fields.name.trim()) errors.name = 'Please enter your name.'
  if (!fields.email.trim()) errors.email = 'Please enter your email, so Gele can reply.'
  else if (!EMAIL_PATTERN.test(fields.email.trim())) errors.email = 'This email address looks incomplete.'
  const people = Number(fields.people)
  if (fields.people.trim() && (!Number.isInteger(people) || people < 1)) errors.people = 'Enter the number of people.'
  else if (people > 15) errors.people = 'Our groups are 2 to 15 people. For a bigger group, enter 15 and tell Gele in your message.'
  return errors
}

/**
 * The one inquiry form ("Ask Gele"), used on trek pages and on /contact.
 * The button is always clickable: it checks the fields when pressed and shows
 * each problem next to its field. Spam protection is invisible Turnstile.
 */
export function InquiryForm({ trek, treks = [], initialTrekSlug, prefill, source, details }: InquiryFormProps) {
  const id = useId()
  const { settings, social } = useSiteSettings()
  const { whatsappUrl } = getContactLinks(settings.email, social.whatsapp, settings.phone)

  const initialTrek = trek?.title || treks.find((item) => item.slug === initialTrekSlug)?.title || ''
  const [fields, setFields] = useState<Fields>({
    name: '',
    email: '',
    phone: '',
    people: '2',
    trek: initialTrek,
    departure: '',
    packageTier: '',
    message: '',
  })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [honeypot, setHoneypot] = useState('')
  const [startedAt, setStartedAt] = useState(() => Date.now())
  const formRef = useRef<HTMLFormElement>(null)

  // --- Invisible Turnstile: the token arrives in the background; sending waits for it briefly.
  const rawSiteKey = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '').trim()
  const siteKey = /your_turnstile_site_key|your-site-key|changeme|placeholder/i.test(rawSiteKey) ? '' : rawSiteKey
  const [captchaKey, setCaptchaKey] = useState(0)
  const tokenRef = useRef('')
  const waitersRef = useRef<Array<(token: string) => void>>([])
  const setToken = (token: string) => {
    tokenRef.current = token
    if (token) {
      waitersRef.current.forEach((resolve) => resolve(token))
      waitersRef.current = []
    }
  }
  const waitForToken = (ms: number) =>
    tokenRef.current
      ? Promise.resolve(tokenRef.current)
      : new Promise<string>((resolve) => {
          waitersRef.current.push(resolve)
          window.setTimeout(() => resolve(tokenRef.current), ms)
        })

  // When the trek is chosen in the list (on /contact), it can come from the address.
  useEffect(() => {
    if (!trek && initialTrekSlug) {
      const match = treks.find((item) => item.slug === initialTrekSlug)
      if (match) setFields((current) => ({ ...current, trek: match.title }))
    }
  }, [initialTrekSlug, trek, treks])

  useEffect(() => {
    if (!prefill) return
    setFields((current) => ({ ...current, ...prefill }))
  }, [prefill])

  const departures = useMemo(
    () =>
      trek
        ? getBookableDepartures(trek.availabilityRanges ?? [], new Date().toISOString().slice(0, 10)).map((range) =>
            formatDepartureRange(range.startDate, range.endDate)
          )
        : [],
    [trek]
  )
  const packages = useMemo(
    () => (trek?.pricingTiers || []).filter((tier) => tier.name).map((tier) => ({ name: tier.name, label: tier.priceUsd ? `${tier.name}, ${usd(tier.priceUsd)}` : tier.name })),
    [trek]
  )

  const update = (patch: Partial<Fields>) => {
    setFields((current) => ({ ...current, ...patch }))
    const keys = Object.keys(patch) as Array<keyof Fields>
    setErrors((current) => {
      if (!keys.some((key) => current[key])) return current
      const next = { ...current }
      keys.forEach((key) => delete next[key])
      return next
    })
    setFormError('')
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (submitting) return
    const found = validate(fields)
    setErrors(found)
    const firstInvalid = (Object.keys(found) as Array<keyof Fields>)[0]
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus()
      return
    }

    setSubmitting(true)
    setFormError('')
    const captchaToken = siteKey ? await waitForToken(10000) : ''
    if (siteKey && !captchaToken) {
      setSubmitting(false)
      setFormError(SEND_FAILED)
      setCaptchaKey((value) => value + 1)
      return
    }

    const trekName = trek?.title || fields.trek
    const result = await submitContactMessage({
      name: fields.name.trim(),
      email: fields.email.trim(),
      message: [
        fields.message.trim(),
        fields.phone.trim() ? `Phone: ${fields.phone.trim()}` : '',
        trekName ? `Preferred Trek: ${trekName}` : '',
        fields.packageTier && fields.packageTier !== NOT_SURE ? `Choose Package: ${fields.packageTier}` : '',
        fields.departure ? `Preferred Date: ${fields.departure}` : '',
        fields.people.trim() ? `Group Size: ${fields.people.trim()}` : '',
        details?.trim() ? `\n${details.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      website: honeypot,
      formStartedAt: startedAt,
      captchaToken,
      source: source || (trek ? 'Trek page: Ask Gele' : 'Ask Gele form'),
    })
    setSubmitting(false)
    // Each token works once; get a new one for any further message.
    setToken('')
    setCaptchaKey((value) => value + 1)

    if (!result.success) {
      setFormError(SEND_FAILED)
      return
    }
    setSent(true)
    setHoneypot('')
    setStartedAt(Date.now())
  }

  if (sent) {
    return (
      <div role="status" className="rounded-2xl border border-brand-line bg-white p-6 text-brand-navy">
        <p className="text-lg font-medium">Thank you, your message is on its way to Gele.</p>
        <p className="mt-2 text-brand-ink-2">He usually replies within a few hours, Nepal time. Nothing to pay until you decide.</p>
        <button
          type="button"
          onClick={() => {
            setSent(false)
            setFields((current) => ({ ...current, message: '' }))
          }}
          className="mt-4 min-h-11 font-medium text-brand-orange-ink underline underline-offset-4 hover:text-brand-navy"
        >
          Send another message
        </button>
      </div>
    )
  }

  const input =
    'min-h-11 w-full rounded-lg border bg-white px-3 py-2.5 text-[15px] text-brand-navy outline-none transition-colors placeholder:text-brand-ink-3 focus:border-brand-orange-ink'
  const field = (name: keyof Fields, label: string, control: (props: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string; className: string }) => React.ReactNode, wide = false, hint?: React.ReactNode) => {
    const controlId = `${id}-${name}`
    const errorId = `${controlId}-error`
    const error = errors[name]
    return (
      <div className={cn('grid content-start gap-1.5', wide && 'sm:col-span-2')}>
        <label htmlFor={controlId} className="text-sm text-brand-ink-2">{label}</label>
        {control({
          id: controlId,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': error ? errorId : undefined,
          className: cn(input, error ? 'border-brand-button' : 'border-brand-line-2'),
        })}
        {error ? <p id={errorId} className="text-sm text-brand-button">{error}</p> : hint ? <p className="text-sm text-brand-ink-3">{hint}</p> : null}
      </div>
    )
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      {field('name', 'Name', (props) => (
        <input {...props} name="name" autoComplete="name" value={fields.name} onChange={(e) => update({ name: e.target.value })} />
      ))}
      {field('email', 'Email', (props) => (
        <input {...props} name="email" type="email" autoComplete="email" inputMode="email" value={fields.email} onChange={(e) => update({ email: e.target.value })} />
      ))}
      {field('phone', 'WhatsApp or phone (optional)', (props) => (
        <input {...props} name="phone" type="tel" autoComplete="tel" value={fields.phone} onChange={(e) => update({ phone: e.target.value })} />
      ))}
      {field('people', 'Number of people', (props) => (
        <input {...props} name="people" type="number" min={1} max={15} inputMode="numeric" value={fields.people} onChange={(e) => update({ people: e.target.value })} />
      ), false, fields.people.trim() === '1' ? 'Trekking solo is fine: Gele runs it as a private trek and quotes the price for one.' : 'Groups are 2 to 15 people.')}

      {!trek && treks.length > 0
        ? field('trek', 'Preferred trek', (props) => (
            <select {...props} name="trek" value={fields.trek} onChange={(e) => update({ trek: e.target.value })}>
              <option value="">{NOT_SURE}: Gele can suggest one</option>
              {treks.map((item) => (
                <option key={item.slug} value={item.title}>{item.title}</option>
              ))}
            </select>
          ), true)
        : null}

      {departures.length > 0
        ? field('departure', 'Departure', (props) => (
            <select {...props} name="departure" value={fields.departure} onChange={(e) => update({ departure: e.target.value })}>
              <option value="">Choose a date</option>
              {departures.map((label) => (
                <option key={label} value={label}>{label}</option>
              ))}
              <option value={OTHER_DATES}>{OTHER_DATES}</option>
            </select>
          ))
        : field('departure', 'Preferred dates (optional)', (props) => (
            <input {...props} name="departure" placeholder="e.g. late March 2027" value={fields.departure} onChange={(e) => update({ departure: e.target.value })} />
          ))}

      {packages.length > 0
        ? field('packageTier', 'Package', (props) => (
            <select {...props} name="packageTier" value={fields.packageTier} onChange={(e) => update({ packageTier: e.target.value })}>
              <option value="">{NOT_SURE}</option>
              {packages.map((item) => (
                <option key={item.name} value={item.name}>{item.label}</option>
              ))}
            </select>
          ))
        : null}

      {field('message', 'Anything Gele should know', (props) => (
        <textarea {...props} name="message" rows={4} placeholder="Your fitness, past treks, questions" value={fields.message} onChange={(e) => update({ message: e.target.value })} className={cn(props.className, 'min-h-28 resize-y')} />
      ), true)}

      {/* Spam trap: hidden from people, filled in by bots. */}
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} name="website" />
        </label>
      </div>

      {siteKey ? (
        <div className="sm:col-span-2">
          <TurnstileWidget key={captchaKey} siteKey={siteKey} theme="light" onVerify={setToken} onExpire={() => setToken('')} />
        </div>
      ) : null}

      {formError ? (
        <p role="alert" className="text-sm text-brand-button sm:col-span-2">
          {formError}
          {whatsappUrl ? (
            <>
              {' '}Please{' '}
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4 hover:text-brand-navy">
                message Gele on WhatsApp
              </a>
              , so your question isn’t lost.
            </>
          ) : (
            ' Please email Gele instead, so your question isn’t lost.'
          )}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button type="submit" className={cn(BUTTON_PRIMARY, 'cursor-pointer')} aria-busy={submitting}>
          {submitting ? 'Sending…' : 'Send to Gele'}
        </button>
        {whatsappUrl ? (
          <span className="text-sm text-brand-ink-3">
            Or{' '}
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-orange-ink underline underline-offset-4 hover:text-brand-navy">
              message on WhatsApp
            </a>
          </span>
        ) : null}
      </div>
    </form>
  )
}
