'use client'

import { useSiteSettings } from '@/hooks/use-site-settings'
import { getContactLinks } from '@/lib/contact-links'
import Link from 'next/link'
import { useEffect, useId, useMemo, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { Trek } from '@/lib/data'
import { submitContactMessage } from '@/lib/api'
import { TurnstileWidget } from '@/components/turnstile-widget'

interface BookingFormProps {
  trek?: Trek
  treks?: Trek[]
  requireTrek?: boolean
  packageOptions?: string[]
  /** A choice made elsewhere on the page. Each new object is applied once. */
  prefill?: BookingFormPrefill | null
}

export type BookingFormPrefill = { packageTier?: string; date?: string; dateLabel?: string }

export function BookingForm({ trek, treks = [], requireTrek = false, packageOptions, prefill }: BookingFormProps) {
  const fieldId = useId()
  const { settings, social } = useSiteSettings()
  const { whatsappUrl } = getContactLinks(settings.email, social.whatsapp, settings.phone)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [honeypot, setHoneypot] = useState('')
  const [formStartedAt, setFormStartedAt] = useState<number>(() => Date.now())
  const [captchaToken, setCaptchaToken] = useState('')
  const [turnstileRenderKey, setTurnstileRenderKey] = useState(0)
  const rawTurnstileSiteKey = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '').trim()
  const hasPlaceholderTurnstileKey = /your_turnstile_site_key|your-site-key|changeme|placeholder/i.test(
    rawTurnstileSiteKey
  )
  const turnstileSiteKey = hasPlaceholderTurnstileKey ? '' : rawTurnstileSiteKey
  const requiresCaptcha = Boolean(turnstileSiteKey)
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    trek: trek?.title ?? '',
    packageTier: '',
    date: '',
    groupSize: '',
    message: '',
  })

  const [dateLabel, setDateLabel] = useState('')

  useEffect(() => {
    if (!prefill) return
    const { dateLabel: label, ...choice } = prefill
    setForm((current) => ({ ...current, ...choice }))
    if (label) setDateLabel(label)
    setError(null)
  }, [prefill])

  const updateForm = (patch: Partial<typeof form>) => {
    setForm((current) => ({ ...current, ...patch }))
    setError(null)
  }
  const selectedTrek = useMemo(
    () => treks.find((item) => item.title === form.trek) || trek,
    [form.trek, trek, treks]
  )
  const availablePackageOptions = useMemo(() => {
    const fromProps = (packageOptions || []).filter(Boolean)
    if (fromProps.length > 0) return fromProps

    const fromTrek = (selectedTrek?.pricingTiers || []).map((tier) => tier.name).filter(Boolean)
    return fromTrek.length > 0 ? fromTrek : ['Economic', 'Comfort']
  }, [packageOptions, selectedTrek])

  const isFormReady =
    Boolean(form.name.trim()) &&
    Boolean(form.email.trim()) &&
    (!requireTrek || Boolean(form.trek.trim()))
  const isCaptchaReady = !requiresCaptcha || Boolean(captchaToken)
  const canSubmit = !submitting && isFormReady && isCaptchaReady

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isFormReady) {
      setError('Please complete all required fields before submitting.')
      return
    }

    if (requiresCaptcha && !captchaToken) {
      setError('Please complete captcha verification before submitting.')
      return
    }

    setSubmitting(true)
    setError(null)

    const result = await submitContactMessage({
      name: form.name,
      email: form.email,
      message: [
        form.message,
        form.phone ? `Phone: ${form.phone}` : '',
        form.trek ? `Preferred Trek: ${form.trek}` : '',
        form.packageTier ? `Choose Package: ${form.packageTier}` : '',
        form.date ? `Preferred Date: ${form.date}` : '',
        form.groupSize ? `Group Size: ${form.groupSize}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      website: honeypot,
      formStartedAt,
      captchaToken,
      source: 'Booking Inquiry Form',
    })

    setSubmitting(false)

    if (!result.success) {
      setError(result.message)
      if (result.message.toLowerCase().includes('captcha')) {
        setCaptchaToken('')
        setTurnstileRenderKey((value) => value + 1)
      }
      return
    }

    setSubmitted(true)
    setHoneypot('')
    setFormStartedAt(Date.now())
    setCaptchaToken('')
    setTurnstileRenderKey((value) => value + 1)
  }

  if (submitted) {
    return (
      <div className="text-center py-10">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 className="font-serif text-xl font-bold text-foreground mb-2">Inquiry Sent!</h3>
        <p className="text-muted-foreground text-sm">
          We&apos;ll get back to you within 24 hours to confirm your booking.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : null}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${fieldId}-name`} className="block text-sm font-medium text-foreground mb-1.5">Full Name *</label>
          <input
            id={`${fieldId}-name`}
            type="text"
            required
            value={form.name}
            onChange={(e) => updateForm({ name: e.target.value })}
            placeholder="Your full name"
            className="w-full px-4 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
          />
        </div>
        <div>
          <label htmlFor={`${fieldId}-email`} className="block text-sm font-medium text-foreground mb-1.5">Email Address *</label>
          <input
            id={`${fieldId}-email`}
            type="email"
            required
            value={form.email}
            onChange={(e) => updateForm({ email: e.target.value })}
            placeholder="you@email.com"
            className="w-full px-4 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
          />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${fieldId}-phone`} className="block text-sm font-medium text-foreground mb-1.5">Phone / WhatsApp</label>
          <input
            id={`${fieldId}-phone`}
            type="tel"
            value={form.phone}
            onChange={(e) => updateForm({ phone: e.target.value })}
            placeholder="+1 234 567 890"
            className="w-full px-4 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
          />
        </div>
        <div>
          <label htmlFor={`${fieldId}-trek`} className="block text-sm font-medium text-foreground mb-1.5">Preferred Trek {requireTrek ? '*' : ''}</label>
          <select
            id={`${fieldId}-trek`}
            value={form.trek}
            required={requireTrek}
            onChange={(e) => updateForm({ trek: e.target.value, packageTier: '' })}
            className="w-full px-4 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
          >
            <option value="">Select a trek</option>
            {trek && !treks.some((item) => item.title === trek.title) ? (
              <option value={trek.title}>{trek.title}</option>
            ) : null}
            {treks.map((item) => (
              <option key={item.id} value={item.title}>
                {item.title}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${fieldId}-package`} className="block text-sm font-medium text-foreground mb-1.5">Choose Package</label>
          <select
            id={`${fieldId}-package`}
            value={form.packageTier}
            onChange={(e) => updateForm({ packageTier: e.target.value })}
            className="w-full px-4 py-2.5 rounded-lg border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
          >
            <option value="">Select package</option>
            {availablePackageOptions.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${fieldId}-date`} className="block text-sm font-medium text-foreground mb-1.5">Preferred Start Date</label>
          <input
            id={`${fieldId}-date`}
            type="date"
            value={form.date}
            onChange={(e) => {
              setDateLabel('')
              updateForm({ date: e.target.value })
            }}
            className="w-full px-4 py-2.5 rounded-lg border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
          />
          {dateLabel ? <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">Departure selected: {dateLabel}</p> : null}
        </div>
        <div>
          <label htmlFor={`${fieldId}-group`} className="block text-sm font-medium text-foreground mb-1.5">Group Size</label>
          <select
            id={`${fieldId}-group`}
            value={form.groupSize}
            onChange={(e) => updateForm({ groupSize: e.target.value })}
            className="w-full px-4 py-2.5 rounded-lg border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
          >
            <option value="">Select</option>
            <option>1 person</option>
            <option>2 people</option>
            <option>3-5 people</option>
            <option>6-10 people</option>
            <option>11+ people</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`${fieldId}-message`} className="block text-sm font-medium text-foreground mb-1.5">Message / Special Requirements</label>
        <textarea
          id={`${fieldId}-message`}
          value={form.message}
          onChange={(e) => updateForm({ message: e.target.value })}
          placeholder="Tell us about your trekking experience, any dietary needs, or questions..."
          rows={4}
          className="w-full px-4 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm resize-none"
        />
      </div>
      <input
        type="text"
        name="website"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        autoComplete="off"
        tabIndex={-1}
        className="hidden"
        aria-hidden="true"
      />
      {requiresCaptcha ? (
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold text-foreground">Security verification</p>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                isCaptchaReady
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              {isCaptchaReady ? 'Verified' : 'Required'}
            </span>
          </div>
          <TurnstileWidget
            key={turnstileRenderKey}
            siteKey={turnstileSiteKey}
            onVerify={(token) => {
              setCaptchaToken(token)
              setError(null)
            }}
            onExpire={() => setCaptchaToken('')}
            onError={() => {
              setCaptchaToken('')
              setError("The security check couldn't load. Please turn off any ad blocker for this page and reload it.")
            }}
          />
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {isCaptchaReady
              ? 'Verification complete. You can send your inquiry now.'
              : 'Complete the captcha to enable the send button.'}
          </p>
        </div>
      ) : null}
      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full bg-primary text-primary-foreground font-semibold py-3 rounded-lg hover:bg-primary/90 transition-colors"
      >
        {submitting ? 'Sending...' : 'Send Inquiry'}
      </button>
      {!isFormReady ? <p className="text-xs text-muted-foreground">Fill required fields to enable submission.</p> : null}
      <p className="text-xs text-muted-foreground leading-relaxed">
        We use your data only to respond to your trekking inquiry and won&apos;t share it without your consent.{' '}
        <Link href="/privacy-policy" className="text-primary underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>
      <p className="text-xs text-muted-foreground text-center">
        We typically reply within 24 hours. Or{' '}
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">
          WhatsApp us directly
        </a>
        .
      </p>
    </form>
  )
}

interface FAQAccordionProps {
  faqs: { question: string; answer: string }[]
}

export function FAQAccordion({ faqs }: FAQAccordionProps) {
  const [openItems, setOpenItems] = useState<number[]>([])

  const toggleItem = (index: number) => {
    setOpenItems((prev) => (prev.includes(index) ? prev.filter((item) => item !== index) : [...prev, index]))
  }

  return (
    <div className="border border-border rounded-xl overflow-hidden bg-card">
      {faqs.map((faq, i) => (
        <div key={i} className={i !== 0 ? 'border-t border-border' : ''}>
          <button
            onClick={() => toggleItem(i)}
            aria-expanded={openItems.includes(i)}
            className="flex items-center justify-between w-full px-5 py-3 text-left hover:bg-muted/40 transition-colors"
          >
            <span className="font-medium text-foreground text-sm pr-4">{faq.question}</span>
            {openItems.includes(i) ? (
              <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
            )}
          </button>
          {/* Closed answers stay in the HTML, so search engines can read them. */}
          <div hidden={!openItems.includes(i)} className="px-5 pb-3 text-sm text-muted-foreground leading-relaxed border-t border-border bg-muted/20">
            <p className="pt-2">{faq.answer}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
