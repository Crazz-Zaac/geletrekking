'use client'

import { useEffect, useMemo, useState } from 'react'
import { Input } from '@/components/ui/input'
import {
  AdminPageHeader,
  Field,
  FieldGrid,
  FormSection,
  FormSkeleton,
  ImageUrlField,
  SaveBar,
  StatusToasts,
  useDirtyState,
  useUnsavedChangesWarning,
} from '@/components/admin/form-kit'
import { AdminSiteSettings, getAdminSettings, updateAdminSettings, type ContactEmail } from '@/lib/api'
import { DEFAULT_CONTACT_EMAILS } from '@/lib/contact-links'
import { addressParts, joinAddress, type AddressParts } from '@/lib/office-details'
import { Button } from '@/components/ui/button'
import { Plus, Trash2 } from 'lucide-react'
import { getAdminToken } from '@/lib/admin-auth'

const defaultSettings: AdminSiteSettings = {
  siteName: '',
  logoUrl: '',
  contactHeroImageUrl: '',
  bookingHeroImageUrl: '',
  phone: '',
  emergencyPhone: '',
  email: '',
  address: '',
  addressStreet: '',
  addressCity: '',
  addressPostcode: '',
  officeHoursWeekdays: '',
  officeHoursWeekend: '',
  mapEmbedUrl: '',
  navigation: {
    activitiesEnabled: true,
  },
  social: {
    facebook: '',
    instagram: '',
    twitter: '',
    linkedin: '',
    youtube: '',
    whatsapp: '',
  },
}

type SocialKey = keyof NonNullable<AdminSiteSettings['social']>

const SOCIAL_FIELDS: Array<{ key: SocialKey; label: string; placeholder: string }> = [
  { key: 'facebook', label: 'Facebook', placeholder: 'https://www.facebook.com/yourpage' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://www.instagram.com/yourhandle' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://www.youtube.com/@yourchannel' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://www.linkedin.com/company/…' },
  { key: 'twitter', label: 'X (Twitter)', placeholder: 'https://x.com/yourhandle' },
  { key: 'whatsapp', label: 'WhatsApp', placeholder: 'https://wa.me/9779800000000' },
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function validate(form: AdminSiteSettings) {
  const errors: Record<string, string> = {}
  if (form.email && !EMAIL_RE.test(form.email.trim())) errors.email = 'Enter a valid email address.'
  ;(form.contactEmails || []).forEach((item, index) => {
    if (item.email.trim() && !EMAIL_RE.test(item.email.trim())) errors[`contactEmails.${index}`] = 'Enter a valid email address.'
  })
  const map = (form.mapEmbedUrl || '').trim()
  if (map && !/^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed/.test(map)) {
    errors.mapEmbedUrl = 'Use the embed link (https://www.google.com/maps/embed?pb=…), not a share link or iframe code.'
  }
  for (const { key } of SOCIAL_FIELDS) {
    const value = (form.social?.[key] || '').trim()
    if (value && key !== 'whatsapp' && !/^https:\/\//.test(value)) errors[`social.${key}`] = 'Use the full link starting with https://'
  }
  return errors
}

export default function AdminSettingsPage() {
  const [form, setForm] = useState<AdminSiteSettings>(defaultSettings)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  const { dirty, markSaved, baseline } = useDirtyState(form)
  useUnsavedChangesWarning(dirty)

  const token = getAdminToken()
  const errors = useMemo(() => validate(form), [form])
  const visibleErrors = showErrors ? errors : {}

  const refresh = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getAdminSettings()
      const next = {
        ...defaultSettings,
        ...data,
        social: { ...defaultSettings.social, ...(data.social || {}) },
        // Show what the website currently displays until a list is saved.
        contactEmails: Array.isArray(data.contactEmails) ? data.contactEmails : DEFAULT_CONTACT_EMAILS,
      }
      // Older records only have the one-line address: start the three fields from it.
      const parts = addressParts(data)
      if (parts) Object.assign(next, { addressStreet: parts.street, addressCity: parts.city, addressPostcode: parts.postcode })
      setForm(next)
      markSaved(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Deep links from admin search (e.g. /admin/settings#social): scroll once the
  // sections have rendered.
  useEffect(() => {
    if (loading) return
    const id = window.location.hash.slice(1)
    if (!id) return
    const section = document.getElementById(id)
    if (!section) return
    section.scrollIntoView({ behavior: 'smooth', block: 'start' })
    section.classList.add('ring-2', 'ring-primary/40', 'ring-offset-4', 'ring-offset-background')
    const timer = window.setTimeout(() => section.classList.remove('ring-2', 'ring-primary/40', 'ring-offset-4', 'ring-offset-background'), 1800)
    return () => window.clearTimeout(timer)
  }, [loading])

  const set = <K extends keyof AdminSiteSettings>(key: K, value: AdminSiteSettings[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  // The one-line address on the Contact page is always built from the three parts.
  const setAddressPart = (key: keyof AddressParts, value: string) =>
    setForm((prev) => {
      const parts = { street: prev.addressStreet || '', city: prev.addressCity || '', postcode: prev.addressPostcode || '', [key]: value }
      return { ...prev, addressStreet: parts.street, addressCity: parts.city, addressPostcode: parts.postcode, address: joinAddress(parts) }
    })

  const updateContactEmail = (index: number, patch: Partial<ContactEmail>) =>
    setForm((prev) => ({ ...prev, contactEmails: (prev.contactEmails || []).map((item, i) => (i === index ? { ...item, ...patch } : item)) }))
  const addContactEmail = () =>
    setForm((prev) => ({ ...prev, contactEmails: [...(prev.contactEmails || []), { label: '', email: '', note: '' }] }))
  const removeContactEmail = (index: number) =>
    setForm((prev) => ({ ...prev, contactEmails: (prev.contactEmails || []).filter((_, i) => i !== index) }))

  const updateSocial = (key: SocialKey, value: string) =>
    setForm((prev) => ({ ...prev, social: { ...(prev.social || {}), [key]: value } }))

  const onSave = async () => {
    if (!token) {
      setError('Your session has expired. Please log in again.')
      return
    }
    if (Object.keys(errors).length > 0) {
      setShowErrors(true)
      setError('Please fix the highlighted fields.')
      return
    }
    setSaving(true)
    setError('')
    setMessage('')
    try {
      await updateAdminSettings(token, form)
      setMessage('Site settings saved.')
      setShowErrors(false)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  const onDiscard = () => {
    const saved = baseline()
    if (saved) setForm(saved)
    setShowErrors(false)
  }

  const linkedin = (form.social?.linkedin || '').trim()

  return (
    <div className="space-y-8">
      <StatusToasts error={error} message={message} />
      <AdminPageHeader
        title="Site settings"
        description="Branding, contact details and social links used across the whole website."
      />

      {loading ? (
        <FormSkeleton rows={4} />
      ) : (
        <>
          <FormSection id="branding" title="Branding" description="Your company name and logo as shown in the header and browser tab.">
            <Field label="Site name" hint="Used in the header, footer and page titles.">
              <Input className="h-10" placeholder="Gele Trekking" value={form.siteName || ''} onChange={(e) => set('siteName', e.target.value)} />
            </Field>
            <ImageUrlField
              label="Logo"
              aspect="logo"
              value={form.logoUrl}
              onChange={(value) => set('logoUrl', value)}
              hint="Square PNG or SVG with a transparent background works best."
            />
          </FormSection>

          <FormSection id="page-heroes" title="Page header images" description="Background photos behind the headings of the Contact and Book pages.">
            <ImageUrlField
              label="Contact page"
              value={form.contactHeroImageUrl}
              onChange={(value) => set('contactHeroImageUrl', value)}
              size="header"
            />
            <ImageUrlField
              label="Booking page"
              value={form.bookingHeroImageUrl}
              onChange={(value) => set('bookingHeroImageUrl', value)}
              size="header"
            />
          </FormSection>

          <FormSection id="contact" title="Contact & location" description="Shown on the Contact page, footer, floating contact button and in search results.">
            <FieldGrid>
              <Field label="Phone" hint="Include the country code, e.g. +977.">
                <Input className="h-10" type="tel" inputMode="tel" placeholder="+977 98…" value={form.phone || ''} onChange={(e) => set('phone', e.target.value)} />
              </Field>
              <Field label="24-hour emergency phone" hint="Shown on the Safety page. Leave blank to hide it. Only add a number that is answered around the clock.">
                <Input className="h-10" type="tel" inputMode="tel" maxLength={40} placeholder="+977 98…" value={form.emergencyPhone || ''} onChange={(e) => set('emergencyPhone', e.target.value)} />
              </Field>
              <Field label="Email" error={visibleErrors.email}>
                <Input className="h-10" type="email" inputMode="email" placeholder="info@geletrekking.com" value={form.email || ''} onChange={(e) => set('email', e.target.value)} />
              </Field>
            </FieldGrid>
            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium text-foreground">Other email addresses</p>
                <p className="text-xs text-muted-foreground">Listed on the Contact page below the main email, each with a copy button. Up to 5.</p>
              </div>
              {(form.contactEmails || []).map((item, index) => (
                <div key={index} className="grid gap-2 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-[9rem_1fr_auto]">
                  <Input className="h-10" aria-label={`Label for address ${index + 1}`} placeholder="Label, e.g. Front desk" value={item.label} onChange={(e) => updateContactEmail(index, { label: e.target.value })} />
                  <div className="space-y-1">
                    <Input
                      className="h-10"
                      type="email"
                      aria-label={`Email address ${index + 1}`}
                      aria-invalid={visibleErrors[`contactEmails.${index}`] ? true : undefined}
                      placeholder="name@example.com"
                      value={item.email}
                      onChange={(e) => updateContactEmail(index, { email: e.target.value })}
                    />
                    {visibleErrors[`contactEmails.${index}`] && <p className="text-xs text-destructive">{visibleErrors[`contactEmails.${index}`]}</p>}
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="h-10 w-10 text-muted-foreground hover:text-destructive" onClick={() => removeContactEmail(index)} aria-label={`Remove ${item.email || 'address'}`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <Input className="h-9 text-xs sm:col-span-3" aria-label={`Note for address ${index + 1}`} placeholder="Short note shown under the address (optional)" value={item.note || ''} onChange={(e) => updateContactEmail(index, { note: e.target.value })} />
                </div>
              ))}
              {(form.contactEmails || []).length < 5 && (
                <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={addContactEmail}>
                  <Plus className="h-4 w-4" /> Add email address
                </Button>
              )}
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">Office address</p>
              <div className="grid gap-3 sm:grid-cols-[2fr_1.5fr_1fr]">
                <Input className="h-10" aria-label="Street" placeholder="Street, e.g. Jhamsikhel Road" value={form.addressStreet || ''} onChange={(e) => setAddressPart('street', e.target.value)} />
                <Input className="h-10" aria-label="City" placeholder="City, e.g. Lalitpur" value={form.addressCity || ''} onChange={(e) => setAddressPart('city', e.target.value)} />
                <Input className="h-10" aria-label="Postcode" placeholder="Postcode" inputMode="numeric" value={form.addressPostcode || ''} onChange={(e) => setAddressPart('postcode', e.target.value)} />
              </div>
              <p className="text-xs text-muted-foreground">
                Shown on the Contact page as “{form.address || '…'}” and sent to search engines as separate fields.
              </p>
            </div>
            <FieldGrid>
              <Field label="Office hours: weekdays">
                <Input className="h-10" placeholder="Sun–Fri: 9:00 AM – 6:00 PM" value={form.officeHoursWeekdays || ''} onChange={(e) => set('officeHoursWeekdays', e.target.value)} />
              </Field>
              <Field label="Office hours: weekend">
                <Input className="h-10" placeholder="Sat: by appointment" value={form.officeHoursWeekend || ''} onChange={(e) => set('officeHoursWeekend', e.target.value)} />
              </Field>
            </FieldGrid>
            <Field
              label="Google Maps embed link"
              error={visibleErrors.mapEmbedUrl}
              hint={<>In Google Maps: <strong>Share → Embed a map</strong>, copy only the link inside <code className="rounded bg-muted px-1">src=&quot;…&quot;</code>.</>}
            >
              <Input className="h-10" type="url" placeholder="https://www.google.com/maps/embed?pb=…" value={form.mapEmbedUrl || ''} onChange={(e) => set('mapEmbedUrl', e.target.value)} />
            </Field>
          </FormSection>

          <FormSection id="social" title="Social media" description="Icons in the header and footer link here. Official company profiles also go into search-engine data.">
            <FieldGrid>
              {SOCIAL_FIELDS.map(({ key, label, placeholder }) => (
                <Field
                  key={key}
                  label={label}
                  error={visibleErrors[`social.${key}`]}
                  hint={
                    key === 'linkedin' && /linkedin\.com\/in\//i.test(linkedin)
                      ? 'This is a personal profile. Use the company page (linkedin.com/company/…) so it counts as an official profile.'
                      : undefined
                  }
                >
                  <Input className="h-10" type="url" placeholder={placeholder} value={form.social?.[key] || ''} onChange={(e) => updateSocial(key, e.target.value)} />
                </Field>
              ))}
            </FieldGrid>
          </FormSection>

          <SaveBar dirty={dirty} saving={saving} onSave={onSave} onDiscard={dirty ? onDiscard : undefined} saveLabel="Save settings" />
        </>
      )}
    </div>
  )
}
