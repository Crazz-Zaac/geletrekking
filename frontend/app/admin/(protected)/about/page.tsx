'use client'

import { formatDateTime } from '@/lib/admin-format'
import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  AdminPageHeader,
  Field,
  FieldGrid,
  FormSkeleton,
  SaveBar,
  StatusToasts,
  TextArea,
  useDirtyState,
  useUnsavedChangesWarning,
} from '@/components/admin/form-kit'
import { MarkdownEditor } from '@/components/admin/markdown-editor'
import { cn } from '@/lib/utils'
import {
  AdminAbout,
  AdminAboutAssociation,
  AdminAboutTeamMember,
  getAdminAbout,
  getTreks,
  updateAdminAbout,
} from '@/lib/api'
import type { Trek } from '@/lib/data'
import { authorPath } from '@/lib/authors'
import { TEAM_SOCIAL_FIELDS, isValidSocialUrl } from '@/lib/team-social-links'
import { getAdminToken } from '@/lib/admin-auth'
import { checkImageSize, IMAGE_GUIDES } from '@/lib/image-guidance'
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, ExternalLink, ImageIcon, ImageOff, Plus, Trash2 } from 'lucide-react'

type AboutForm = AdminAbout & { associations: AdminAboutAssociation[] }

const defaultAbout: AboutForm = {
  heroTitle: 'About Us',
  heroSubtitle: 'We are a Nepal-based trekking company focused on safe, authentic, and responsibly operated Himalayan experiences.',
  heroImageUrl: '',
  missionTitle: 'Our Mission',
  missionBody: 'Our mission is to deliver safe, memorable, and responsibly operated trekking journeys while supporting local livelihoods and preserving mountain environments for future generations.',
  storyTitle: 'Our Story',
  storyBody: "Gele Trekking began with a local team of mountain professionals who believed travelers deserve honest guidance, strong safety standards, and authentic connections with Nepal's mountain culture. Today, we continue the same approach—small details handled well, local teams treated fairly, and every itinerary built for a meaningful Himalayan experience.",
  highlights: [
    { title: 'Excellence', description: 'We maintain the highest standards in safety, service, and experiences for all our trekkers.' },
    { title: 'Community', description: 'We believe in building lasting relationships with our guides, porters, and trekking community.' },
    { title: 'Expertise', description: 'Our team brings decades of combined experience trekking the Himalayan mountains.' },
    { title: 'Sustainability', description: "We are committed to preserving Nepal's natural beauty for future generations." },
  ],
  whyChooseUs: [
    'Licensed and experienced local guide team with strong mountain safety practices.',
    'Transparent pricing with practical pre-trip guidance and itinerary support.',
    'Responsible operations that support local communities and porter welfare.',
    'Personalized service from first inquiry to post-trek follow-up.',
  ],
  stats: [],
  teamTitle: 'Meet Our Team',
  teamMembers: [],
  associations: [
    { name: 'Nepal Government', logoUrl: 'https://ik.imagekit.io/dj8jxmvvw/Screenshot%202026-03-22%20123026.png' },
    { name: 'Nepal Tourism Board', logoUrl: 'https://ik.imagekit.io/dj8jxmvvw/Nepal-Tourism-Board_Logo-compact.jpg' },
    { name: 'Nepal Mountaineering Association', logoUrl: 'https://ik.imagekit.io/dj8jxmvvw/logo-header.png' },
    { name: "Trekking Agencies' Association of Nepal", logoUrl: 'https://ik.imagekit.io/dj8jxmvvw/taan-logo.jpg' },
  ],
}

const VALUE_MAX = 240
const REASON_MAX = 140
const BIO_MAX = 300
const SEO_MAX = 160

/**
 * "Why choose us" points are stored as one string, "Label: sentence".
 * The About page shows the label in bold, so the editor splits them into two fields.
 */
const splitReason = (point: string) => {
  const match = point.match(/^([^:\n]{1,40}):[ ]?(.*)$/s)
  return match ? { label: match[1], text: match[2] } : { label: '', text: point }
}
const joinReason = (label: string, text: string) => (label ? `${label}: ${text}` : text)

/** Fields that read as text in lists and show their frame on hover or focus (see .quiet-field in globals.css). */
const quiet = 'quiet-field shadow-none'

/* Sections, in page order: which form fields each one holds (for its "unsaved" dot). */
const SECTIONS = [
  { id: 'header', label: 'Header', keys: ['heroTitle', 'heroSubtitle', 'heroImageUrl'] },
  { id: 'story', label: 'Story and mission', keys: ['storyTitle', 'storyBody', 'missionTitle', 'missionBody'] },
  { id: 'values', label: 'Values', keys: ['highlights'] },
  { id: 'why', label: 'Why choose us', keys: ['whyChooseUs'] },
  { id: 'numbers', label: 'Numbers', keys: ['stats'] },
  { id: 'team', label: 'Team', keys: ['teamTitle', 'teamMembers'] },
  { id: 'members', label: 'Memberships', keys: ['associations'] },
] as const satisfies ReadonlyArray<{ id: string; label: string; keys: ReadonlyArray<keyof AboutForm> }>

type SectionId = (typeof SECTIONS)[number]['id']
type ListKey = 'highlights' | 'whyChooseUs' | 'stats' | 'teamMembers' | 'associations'

/* ------------------------------------------------------------------ */
/* Small layout pieces                                                 */
/* ------------------------------------------------------------------ */

function Section({ id, title, count, lede, children }: { id: SectionId; title: string; count?: number; lede: ReactNode; children: ReactNode }) {
  return (
    <section id={`s-${id}`} data-section={id} aria-labelledby={`s-${id}-title`} className="scroll-mt-32 lg:scroll-mt-20">
      <div className="mb-3.5">
        <h2 id={`s-${id}-title`} className="flex items-baseline gap-2 text-base font-medium text-foreground">
          {title}
          {count !== undefined && <span className="font-mono text-[13px] font-normal tabular-nums text-muted-foreground">{count}</span>}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{lede}</p>
      </div>
      <div className="rounded-xl border border-border bg-card">{children}</div>
    </section>
  )
}

/** One labelled row inside a section box; rows are split by hairlines. */
function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('px-5 py-4 [&+&]:border-t [&+&]:border-border', className)}>{children}</div>
}

function AddRow({ label, onClick, first }: { label: string; onClick: () => void; first?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-11 w-full items-center gap-2 px-5 text-sm font-medium text-primary transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        first ? 'rounded-xl' : 'rounded-b-xl border-t border-border'
      )}
    >
      <Plus className="h-4 w-4" aria-hidden="true" />
      {label}
    </button>
  )
}

function Count({ value, max }: { value: string; max: number }) {
  const over = value.length > max
  return (
    <span className={cn('font-mono text-xs tabular-nums', over ? 'font-medium text-brand-orange-ink' : 'text-muted-foreground')}>
      {value.length} / {max}
    </span>
  )
}

/** Header photo: preview first (with the page's dark overlay), then the address and a size check. */
function HeaderPhoto({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [broken, setBroken] = useState(false)
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null)
  const url = value.trim()
  useEffect(() => {
    setBroken(false)
    setNatural(null)
  }, [url])
  const check = natural && !broken ? checkImageSize(natural.width, natural.height, IMAGE_GUIDES.header) : null

  return (
    <div className="grid content-start gap-2 px-5 py-4">
      <label htmlFor={inputId} className="text-[13px] font-medium text-muted-foreground">
        Header photo
      </label>
      <div className="relative aspect-[12/5] overflow-hidden rounded-lg bg-brand-navy">
        {url && !broken && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt=""
            onError={() => setBroken(true)}
            onLoad={(event) => {
              const { naturalWidth: width, naturalHeight: height } = event.currentTarget
              setNatural(width && height ? { width, height } : null)
            }}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(20_22_52/0.7),rgb(20_22_52/0))]" aria-hidden="true" />
        {(!url || broken) && (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-xs text-white/80">
            {broken ? <ImageOff className="h-5 w-5" aria-hidden="true" /> : <ImageIcon className="h-5 w-5" aria-hidden="true" />}
            {broken ? 'Photo could not be loaded' : 'No photo'}
          </span>
        )}
      </div>
      <input
        ref={inputRef}
        id={inputId}
        type="url"
        inputMode="url"
        placeholder="https://ik.imagekit.io/…"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 font-mono text-xs text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/20"
        aria-describedby={`${inputId}-hint`}
      />
      <div className="flex gap-1.5">
        <Button type="button" variant="outline" size="sm" className="flex-1" onClick={() => inputRef.current?.select()}>
          Replace
        </Button>
        <Button type="button" variant="outline" size="sm" className="flex-1" disabled={!url} onClick={() => onChange('')}>
          Remove
        </Button>
      </div>
      {check && (
        <p role="status" className={cn('flex items-start gap-1.5 text-xs font-medium', check.good ? 'text-emerald-700' : 'text-brand-orange-ink')}>
          {check.good ? <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          {check.message}
        </p>
      )}
      <p id={`${inputId}-hint`} className="text-xs text-muted-foreground">
        At least 1920 × 800 px, landscape. Keep the subject in the middle: the edges get cropped on phones.
      </p>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function AdminAboutPage() {
  const [form, setForm] = useState<AboutForm>(defaultAbout)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [lastUpdatedAt, setLastUpdatedAt] = useState('')
  /** Open edit panels in the team and membership lists, as "teamMembers:2". */
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [active, setActive] = useState<SectionId>('header')
  const focusNext = useRef<string | null>(null)
  const { dirty, markSaved, baseline } = useDirtyState(form)
  useUnsavedChangesWarning(dirty)

  const token = getAdminToken()

  const refresh = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getAdminAbout()
      const fallbackText = (incoming?: string, fallback?: string) => {
        const value = (incoming || '').trim()
        return value.length > 0 ? value : fallback || ''
      }
      const incomingHighlights = (data.highlights || []).filter((item) => item.title?.trim() || item.description?.trim())
      const incomingWhyChoose = (data.whyChooseUs || []).map((item) => item.trim()).filter(Boolean)
      const incomingAssociations = (data.associations || []).filter((item) => item.name?.trim() || item.logoUrl?.trim())

      const next: AboutForm = {
        ...data,
        heroTitle: fallbackText(data.heroTitle, defaultAbout.heroTitle),
        heroSubtitle: fallbackText(data.heroSubtitle, defaultAbout.heroSubtitle),
        heroImageUrl: data.heroImageUrl || '',
        missionTitle: fallbackText(data.missionTitle, defaultAbout.missionTitle),
        missionBody: fallbackText(data.missionBody, defaultAbout.missionBody),
        storyTitle: fallbackText(data.storyTitle, defaultAbout.storyTitle),
        storyBody: fallbackText(data.storyBody, defaultAbout.storyBody),
        highlights: incomingHighlights.length > 0 ? incomingHighlights : defaultAbout.highlights || [],
        whyChooseUs: incomingWhyChoose.length > 0 ? incomingWhyChoose : defaultAbout.whyChooseUs || [],
        stats: data.stats || [],
        teamTitle: fallbackText(data.teamTitle, defaultAbout.teamTitle),
        teamMembers: (data.teamMembers || []).filter((member) => member.name?.trim() || member.role?.trim()),
        associations: incomingAssociations.length > 0 ? incomingAssociations : defaultAbout.associations,
      }
      setForm(next)
      markSaved(next)
      setLastUpdatedAt(data.updatedAt || '')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load about content')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  // Live treks, for each team member's "Treks led" list on their author page.
  const [treks, setTreks] = useState<Trek[]>([])
  useEffect(() => {
    getTreks().then(setTreks).catch(() => setTreks([]))
  }, [])

  // Put the cursor in a row that was just added.
  useEffect(() => {
    if (!focusNext.current) return
    const el = document.querySelector<HTMLElement>(`[data-focus="${focusNext.current}"]`)
    focusNext.current = null
    el?.focus()
  })

  // The section index follows the scroll.
  useEffect(() => {
    if (loading) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive((entry.target as HTMLElement).dataset.section as SectionId)
        }
      },
      { rootMargin: '-30% 0px -60% 0px' }
    )
    document.querySelectorAll('[data-section]').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [loading])

  const set = <K extends keyof AboutForm>(key: K, value: AboutForm[K]) => setForm((prev) => ({ ...prev, [key]: value }))

  const updateAt = <K extends ListKey>(key: K, index: number, patch: Partial<NonNullable<AboutForm[K]>[number]> | string) =>
    setForm((prev) => {
      const list = [...((prev[key] as unknown[]) || [])]
      list[index] = typeof patch === 'string' ? patch : { ...(list[index] as object), ...(patch as object) }
      return { ...prev, [key]: list }
    })

  const addItem = (key: ListKey, item: unknown, focusKey: string, openPanel = false) => {
    const index = ((form[key] as unknown[]) || []).length
    setForm((prev) => ({ ...prev, [key]: [...((prev[key] as unknown[]) || []), item] }))
    if (openPanel) setOpen((prev) => new Set(prev).add(`${key}:${index}`))
    focusNext.current = `${focusKey}-${index}`
  }

  /** Keeps open edit panels attached to the same rows when rows move or go. */
  const remapOpen = (key: ListKey, map: (index: number) => number | null) =>
    setOpen((prev) => {
      const next = new Set<string>()
      prev.forEach((entry) => {
        const [list, raw] = entry.split(':')
        if (list !== key) return void next.add(entry)
        const to = map(Number(raw))
        if (to !== null) next.add(`${list}:${to}`)
      })
      return next
    })

  const moveItem = (key: ListKey, index: number, direction: -1 | 1, focusPrefix: string) => {
    const length = ((form[key] as unknown[]) || []).length
    const target = index + direction
    if (target < 0 || target >= length) return
    setForm((prev) => {
      const list = [...((prev[key] as unknown[]) || [])]
      ;[list[index], list[target]] = [list[target], list[index]]
      return { ...prev, [key]: list }
    })
    remapOpen(key, (i) => (i === index ? target : i === target ? index : i))
    focusNext.current = `${focusPrefix}-${direction < 0 ? 'up' : 'down'}-${target}`
  }

  const removeItem = (key: ListKey, index: number, name: string) => {
    const gone = ((form[key] as unknown[]) || [])[index]
    setForm((prev) => ({ ...prev, [key]: ((prev[key] as unknown[]) || []).filter((_, i) => i !== index) }))
    remapOpen(key, (i) => (i === index ? null : i > index ? i - 1 : i))
    toast(`Removed “${name}”`, {
      action: {
        label: 'Undo',
        onClick: () =>
          setForm((prev) => {
            const list = [...((prev[key] as unknown[]) || [])]
            list.splice(Math.min(index, list.length), 0, gone)
            return { ...prev, [key]: list }
          }),
      },
    })
  }

  const togglePanel = (key: ListKey, index: number) =>
    setOpen((prev) => {
      const next = new Set(prev)
      const id = `${key}:${index}`
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const memberHasInvalidSocial = (member: AdminAboutTeamMember) =>
    TEAM_SOCIAL_FIELDS.some(({ key }) => {
      const value = member.social?.[key]?.trim()
      return !!value && !isValidSocialUrl(value)
    })

  const onSave = async () => {
    if (!token) {
      setError('Missing admin token. Please login again.')
      return
    }
    for (const [index, member] of (form.teamMembers || []).entries()) {
      for (const { key, label } of TEAM_SOCIAL_FIELDS) {
        const value = member.social?.[key]?.trim()
        if (value && !isValidSocialUrl(value)) {
          setError(`${member.name || `Team member ${index + 1}`}: enter a complete HTTP or HTTPS URL for ${label}.`)
          setOpen((prev) => new Set(prev).add(`teamMembers:${index}`))
          document.getElementById('s-team')?.scrollIntoView({ block: 'start' })
          return
        }
      }
    }
    setSaving(true)
    setError('')
    setMessage('')
    try {
      await updateAdminAbout(token, form)
      setMessage('About page saved.')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save about page')
    } finally {
      setSaving(false)
    }
  }

  const onDiscard = () => {
    const saved = baseline()
    if (saved) setForm(saved)
    setOpen(new Set())
  }

  const highlights = form.highlights || []
  const whyChooseUs = form.whyChooseUs || []
  const stats = form.stats || []
  const teamMembers = form.teamMembers || []
  const associations = form.associations || []

  // Which sections differ from the saved version.
  const saved = baseline()
  const dirtySections = new Set<SectionId>(
    saved
      ? SECTIONS.filter((section) => section.keys.some((key) => JSON.stringify(form[key] ?? null) !== JSON.stringify(saved[key] ?? null))).map((s) => s.id)
      : []
  )
  const counts: Partial<Record<SectionId, number>> = {
    values: highlights.length,
    why: whyChooseUs.length,
    numbers: stats.length,
    team: teamMembers.length,
    members: associations.length,
  }
  const invalidTeam = teamMembers.some(memberHasInvalidSocial)

  /** Move up / move down / remove buttons for one row. */
  const ops = (key: ListKey, index: number, length: number, name: string, prefix: string, canRemove = true) => (
    <div className="flex items-start opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
      <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" data-focus={`${prefix}-up-${index}`} disabled={index === 0} onClick={() => moveItem(key, index, -1, prefix)} aria-label={`Move ${name} up`} title="Move up">
        <ArrowUp className="h-4 w-4" />
      </Button>
      <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" data-focus={`${prefix}-down-${index}`} disabled={index === length - 1} onClick={() => moveItem(key, index, 1, prefix)} aria-label={`Move ${name} down`} title="Move down">
        <ArrowDown className="h-4 w-4" />
      </Button>
      {canRemove && (
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-brand-orange-soft hover:text-brand-orange-ink" onClick={() => removeItem(key, index, name)} aria-label={`Remove ${name}`} title="Remove">
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
    </div>
  )

  return (
    <div className="space-y-6">
      <StatusToasts error={error} message={message} />
      <AdminPageHeader
        title="About page"
        description={
          <>
            Edit the text on geletrekking.com/about. Sections appear on the page in this order. Write links like{' '}
            <span className="font-mono text-[13px]">[our treks](/destinations)</span>.
          </>
        }
        actions={
          <Button variant="outline" size="sm" asChild className="gap-2">
            <a href="/about" target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" /> View page
            </a>
          </Button>
        }
      />

      {loading ? (
        <FormSkeleton rows={4} />
      ) : (
        <div className="grid gap-6 lg:max-w-[1004px] lg:grid-cols-[196px_minmax(0,760px)] lg:gap-12">
          {/* Section index: a column on wide screens, a scrolling strip on small ones */}
          <nav
            aria-label="Sections"
            className="sticky top-14 z-20 -mx-4 flex gap-1 overflow-x-auto border-b border-border bg-background px-4 py-2 md:-mx-6 md:px-6 lg:top-20 lg:mx-0 lg:grid lg:self-start lg:gap-0.5 lg:border-0 lg:bg-transparent lg:p-0"
          >
            {SECTIONS.map((section) => {
              const isDirty = dirtySections.has(section.id)
              const count = counts[section.id]
              return (
                <a
                  key={section.id}
                  href={`#s-${section.id}`}
                  aria-current={active === section.id ? 'location' : undefined}
                  onClick={(event) => {
                    event.preventDefault()
                    setActive(section.id)
                    document.getElementById(`s-${section.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }}
                  className={cn(
                    'flex h-8 shrink-0 items-center gap-2 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                    active === section.id && 'bg-card font-medium text-foreground shadow-[0_1px_2px_rgb(29_32_64/0.08)]'
                  )}
                >
                  {(isDirty || (section.id === 'team' && invalidTeam)) && (
                    <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', section.id === 'team' && invalidTeam ? 'bg-destructive' : 'bg-brand-orange')} aria-hidden="true" />
                  )}
                  {section.label}
                  {isDirty && <span className="sr-only">(unsaved changes)</span>}
                  {count !== undefined && <span className="ml-auto pl-1 font-mono text-xs font-normal tabular-nums text-muted-foreground">{count}</span>}
                </a>
              )
            })}
          </nav>

          <div className="grid gap-12 pb-4">
            {/* ── Header ───────────────────────────────────────── */}
            <Section id="header" title="Header" lede="The first thing visitors see: a title and one sentence over the photo.">
              <div className="grid md:grid-cols-[minmax(0,1fr)_236px]">
                <div className="border-b border-border md:border-b-0 md:border-r">
                  <Row>
                    <Field label="Title">
                      <Input className="h-10 text-base font-medium" placeholder="About Us" value={form.heroTitle || ''} onChange={(e) => set('heroTitle', e.target.value)} />
                    </Field>
                  </Row>
                  <Row>
                    <Field label="Introduction" hint="One sentence works best." count={{ value: form.heroSubtitle, max: 220, recommended: true }}>
                      <TextArea rows={2} className="min-h-0" value={form.heroSubtitle || ''} onChange={(e) => set('heroSubtitle', e.target.value)} />
                    </Field>
                  </Row>
                </div>
                <HeaderPhoto value={form.heroImageUrl || ''} onChange={(value) => set('heroImageUrl', value)} />
              </div>
            </Section>

            {/* ── Story and mission ────────────────────────────── */}
            <Section id="story" title="Story and mission" lede="Two blocks of longer text, each under its own heading.">
              {(
                [
                  { titleKey: 'storyTitle', bodyKey: 'storyBody', name: 'Story', placeholder: 'Our Story' },
                  { titleKey: 'missionTitle', bodyKey: 'missionBody', name: 'Mission', placeholder: 'Our Mission' },
                ] as const
              ).map((part) => (
                <Fragment key={part.titleKey}>
                  <Row>
                    <Field label={`${part.name} heading`}>
                      <Input className="h-10 text-base font-medium" placeholder={part.placeholder} value={form[part.titleKey] || ''} onChange={(e) => set(part.titleKey, e.target.value)} />
                    </Field>
                  </Row>
                  <Row>
                    <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor={`about-${part.bodyKey}`}>
                      {part.name} text
                    </label>
                    <MarkdownEditor
                      id={`about-${part.bodyKey}`}
                      value={form[part.bodyKey] || ''}
                      onChange={(value) => set(part.bodyKey, value)}
                      rows={part.bodyKey === 'storyBody' ? 9 : 5}
                    />
                  </Row>
                </Fragment>
              ))}
            </Section>

            {/* ── Values ───────────────────────────────────────── */}
            <Section id="values" title="Values" count={highlights.length} lede="Shown as cards with a short heading and one or two sentences.">
              {highlights.length > 0 && (
                <ol>
                  {highlights.map((item, index) => {
                    const name = item.title.trim() || 'untitled value'
                    return (
                      <li key={index} className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 py-3.5 pl-2 pr-3 transition-colors focus-within:bg-muted/40 hover:bg-muted/40 sm:grid-cols-[28px_minmax(0,1fr)_auto] [&+&]:border-t [&+&]:border-border">
                        <span className="hidden text-right font-mono text-xs leading-8 tabular-nums text-muted-foreground sm:block">{index + 1}</span>
                        <div className="grid min-w-0">
                          <Input
                            data-focus={`value-${index}`}
                            aria-label={`Heading ${index + 1}`}
                            placeholder="Heading"
                            className={cn(quiet, 'h-8 px-2.5 text-[15px] font-medium')}
                            value={item.title}
                            onChange={(e) => updateAt('highlights', index, { title: e.target.value })}
                          />
                          <TextArea
                            rows={1}
                            aria-label={`Text ${index + 1}`}
                            placeholder="One or two sentences"
                            className={cn(quiet, 'min-h-0 px-2.5 py-1 text-muted-foreground')}
                            value={item.description}
                            onChange={(e) => updateAt('highlights', index, { description: e.target.value })}
                          />
                          <div className={cn('mt-1 justify-end px-2.5', item.description.length > VALUE_MAX ? 'flex' : 'hidden group-focus-within:flex')}>
                            <Count value={item.description} max={VALUE_MAX} />
                          </div>
                        </div>
                        {ops('highlights', index, highlights.length, name, 'value-op')}
                      </li>
                    )
                  })}
                </ol>
              )}
              <AddRow label="Add value" first={highlights.length === 0} onClick={() => addItem('highlights', { title: '', description: '' }, 'value')} />
            </Section>

            {/* ── Why choose us ────────────────────────────────── */}
            <Section id="why" title="Why choose us" count={whyChooseUs.length} lede="A checklist. The label shows in bold, the sentence after it.">
              {whyChooseUs.length > 0 && (
                <ol>
                  {whyChooseUs.map((point, index) => {
                    const { label, text } = splitReason(point)
                    const name = label.trim() || text.trim().slice(0, 40) || 'untitled reason'
                    return (
                      <li key={index} className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 py-3.5 pl-2 pr-3 transition-colors focus-within:bg-muted/40 hover:bg-muted/40 sm:grid-cols-[28px_minmax(0,1fr)_auto] [&+&]:border-t [&+&]:border-border">
                        <span className="hidden text-right font-mono text-xs leading-8 tabular-nums text-muted-foreground sm:block">{index + 1}</span>
                        <div className="grid min-w-0 items-start md:grid-cols-[200px_minmax(0,1fr)]">
                          <Input
                            data-focus={`reason-${index}`}
                            aria-label={`Label ${index + 1}`}
                            placeholder="Label"
                            maxLength={40}
                            className={cn(quiet, 'h-8 px-2.5 text-[15px] font-medium')}
                            value={label}
                            onChange={(e) => updateAt('whyChooseUs', index, joinReason(e.target.value.replace(/[:\n]/g, ''), text))}
                          />
                          <TextArea
                            rows={1}
                            aria-label={`Text ${index + 1}`}
                            placeholder="One or two sentences"
                            className={cn(quiet, 'min-h-8 px-2.5 py-1 text-muted-foreground')}
                            value={text}
                            onChange={(e) => updateAt('whyChooseUs', index, joinReason(label, e.target.value))}
                          />
                          <div className={cn('mt-1 justify-end px-2.5 md:col-span-2', text.length > REASON_MAX ? 'flex' : 'hidden group-focus-within:flex')}>
                            <Count value={text} max={REASON_MAX} />
                          </div>
                        </div>
                        {ops('whyChooseUs', index, whyChooseUs.length, name, 'reason-op')}
                      </li>
                    )
                  })}
                </ol>
              )}
              <AddRow label="Add reason" first={whyChooseUs.length === 0} onClick={() => addItem('whyChooseUs', '', 'reason')} />
            </Section>

            {/* ── Numbers ──────────────────────────────────────── */}
            <Section id="numbers" title="Numbers" count={stats.length} lede="Hidden on the page while empty.">
              {stats.length === 0 ? (
                <div className="grid justify-items-start gap-2.5 p-5">
                  <p className="max-w-[56ch] text-sm text-foreground/80">Add facts a visitor could check, each as a figure and a short label.</p>
                  <p className="text-[13px] text-muted-foreground">
                    For example: <span className="font-mono">1998</span> first season as a porter · <span className="font-mono">2004</span> leading treks since
                  </p>
                  <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => addItem('stats', { value: '', label: '' }, 'stat')}>
                    <Plus className="h-4 w-4" /> Add number
                  </Button>
                </div>
              ) : (
                <>
                  <ol>
                    {stats.map((stat, index) => (
                      <li key={index} className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 py-3 pl-2 pr-3 transition-colors focus-within:bg-muted/40 hover:bg-muted/40 sm:grid-cols-[28px_minmax(0,1fr)_auto] [&+&]:border-t [&+&]:border-border">
                        <span className="hidden text-right font-mono text-xs leading-8 tabular-nums text-muted-foreground sm:block">{index + 1}</span>
                        <div className="grid min-w-0 grid-cols-[120px_minmax(0,1fr)]">
                          <Input data-focus={`stat-${index}`} aria-label={`Figure ${index + 1}`} placeholder="2004" className={cn(quiet, 'h-8 px-2.5 font-mono font-medium')} value={stat.value} onChange={(e) => updateAt('stats', index, { value: e.target.value })} />
                          <Input aria-label={`Label ${index + 1}`} placeholder="leading treks since" className={cn(quiet, 'h-8 px-2.5 text-muted-foreground')} value={stat.label} onChange={(e) => updateAt('stats', index, { label: e.target.value })} />
                        </div>
                        {ops('stats', index, stats.length, stat.label.trim() || stat.value.trim() || 'number', 'stat-op')}
                      </li>
                    ))}
                  </ol>
                  <AddRow label="Add number" onClick={() => addItem('stats', { value: '', label: '' }, 'stat')} />
                </>
              )}
            </Section>

            {/* ── Team ─────────────────────────────────────────── */}
            <Section id="team" title="Team" count={teamMembers.length} lede="Each person also gets an author page for blog posts.">
              <Row>
                <Field label="Section heading">
                  <Input className="h-10" placeholder="Meet Our Team" value={form.teamTitle || ''} onChange={(e) => set('teamTitle', e.target.value)} />
                </Field>
              </Row>
              {teamMembers.map((member, index) => {
                const isOpen = open.has(`teamMembers:${index}`)
                const name = member.name.trim() || 'new team member'
                const invalid = memberHasInvalidSocial(member)
                const panelId = `member-panel-${index}`
                return (
                  <div key={index} className="[&+&]:border-t [&+&]:border-border">
                    <div className="group grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3.5 py-3 pl-4 pr-3">
                      <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-primary/10 font-medium text-primary">
                        {member.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={member.imageUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span aria-hidden="true">
                            {member.name
                              .trim()
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((word) => word.charAt(0).toUpperCase())
                              .join('') || '?'}
                          </span>
                        )}
                      </span>
                      <div className="min-w-0">
                        <b className="block truncate font-medium text-foreground">{member.name || 'New team member'}</b>
                        <small className="block truncate text-[13px] text-muted-foreground">{member.role || 'Add a role'}</small>
                        {invalid && <small className="block text-xs font-medium text-destructive">Fix a social link</small>}
                      </div>
                      <div className="flex items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          data-focus={`member-${index}`}
                          className="text-primary hover:bg-primary/10"
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          aria-label={`${isOpen ? 'Close' : 'Edit'} ${name}`}
                          onClick={() => togglePanel('teamMembers', index)}
                        >
                          {isOpen ? 'Done' : 'Edit'}
                        </Button>
                        {ops('teamMembers', index, teamMembers.length, name, 'member-op')}
                      </div>
                    </div>
                    {isOpen && (
                      <div id={panelId} className="grid gap-4 border-t border-border bg-muted/30 px-4 pb-5 pt-4 md:pl-[74px]">
                        <FieldGrid>
                          <Field label="Name">
                            <Input className="h-10" value={member.name} onChange={(e) => updateAt('teamMembers', index, { name: e.target.value })} />
                          </Field>
                          <Field label="Role">
                            <Input className="h-10" placeholder="e.g. Lead guide" value={member.role} onChange={(e) => updateAt('teamMembers', index, { role: e.target.value })} />
                          </Field>
                        </FieldGrid>
                        <Field label="Photo address" hint="Square portrait works best.">
                          <Input className="h-10 font-mono text-xs" type="url" placeholder="https://ik.imagekit.io/…" value={member.imageUrl} onChange={(e) => updateAt('teamMembers', index, { imageUrl: e.target.value })} />
                        </Field>
                        <Field
                          label="Short bio"
                          hint={
                            member.name.trim() ? (
                              <>
                                Shown on the About page and the author page{' '}
                                <a href={authorPath(member.name)} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">
                                  {authorPath(member.name)}
                                </a>
                                .
                              </>
                            ) : (
                              'Shown on the About page and the author page.'
                            )
                          }
                          count={{ value: member.description, max: BIO_MAX, recommended: true }}
                        >
                          <TextArea rows={3} className="min-h-0" value={member.description} onChange={(e) => updateAt('teamMembers', index, { description: e.target.value })} />
                        </Field>
                        <Field label="Search description" hint="What Google shows under the author page link. 120–160 characters. Left empty, the bio is used." count={{ value: member.seoDescription || '', max: SEO_MAX, recommended: true }}>
                          <TextArea rows={2} className="min-h-0" value={member.seoDescription || ''} onChange={(e) => updateAt('teamMembers', index, { seoDescription: e.target.value })} />
                        </Field>
                        <FieldGrid>
                          <Field label="Guide licence number" hint="Optional. Shown on the About page.">
                            <Input className="h-10" maxLength={60} placeholder="e.g. 12345" value={member.licenceNumber || ''} onChange={(e) => updateAt('teamMembers', index, { licenceNumber: e.target.value })} />
                          </Field>
                          <Field label="Guiding since (year)" hint="Optional. Years of experience are worked out from this.">
                            <Input
                              className="h-10"
                              type="number"
                              inputMode="numeric"
                              min={1950}
                              max={new Date().getFullYear()}
                              placeholder="e.g. 2004"
                              value={member.guidingSince ?? ''}
                              onChange={(e) => updateAt('teamMembers', index, { guidingSince: e.target.value ? Number(e.target.value) : null })}
                            />
                          </Field>
                        </FieldGrid>
                        <Field label="Licences and awards" hint="One per line, e.g. “Highly Commended, Exodus Leader Awards 2016”. Shown on the author page.">
                          <TextArea rows={2} className="min-h-0" value={(member.credentials || []).join('\n')} onChange={(e) => updateAt('teamMembers', index, { credentials: e.target.value.split('\n') })} />
                        </Field>
                        {treks.length > 0 && (
                          <fieldset className="space-y-2">
                            <legend className="text-sm font-medium text-foreground">
                              Treks led <span className="font-normal text-muted-foreground">(shown on the author page)</span>
                            </legend>
                            <div className="grid gap-1.5 sm:grid-cols-2">
                              {treks.map((trek) => {
                                const selected = (member.treksLed || []).includes(trek.slug)
                                return (
                                  <label key={trek.slug} className="flex items-center gap-2 text-sm">
                                    <input
                                      type="checkbox"
                                      checked={selected}
                                      onChange={() =>
                                        updateAt('teamMembers', index, {
                                          treksLed: selected ? (member.treksLed || []).filter((slug) => slug !== trek.slug) : [...(member.treksLed || []), trek.slug],
                                        })
                                      }
                                    />
                                    {trek.title}
                                  </label>
                                )
                              })}
                            </div>
                          </fieldset>
                        )}
                        <fieldset className="space-y-3">
                          <legend className="text-sm font-medium text-foreground">
                            Social profiles <span className="font-normal text-muted-foreground">(optional)</span>
                          </legend>
                          <FieldGrid>
                            {TEAM_SOCIAL_FIELDS.map(({ key, label, placeholder }) => {
                              const value = member.social?.[key] || ''
                              return (
                                <Field key={key} label={label} error={value.trim() && !isValidSocialUrl(value.trim()) ? 'Use a full link starting with https://' : undefined}>
                                  <Input className="h-10" type="url" value={value} placeholder={placeholder} onChange={(e) => updateAt('teamMembers', index, { social: { ...member.social, [key]: e.target.value } })} />
                                </Field>
                              )
                            })}
                          </FieldGrid>
                        </fieldset>
                      </div>
                    )}
                  </div>
                )
              })}
              <AddRow label="Add team member" onClick={() => addItem('teamMembers', { name: '', role: '', description: '', imageUrl: '' }, 'member', true)} />
            </Section>

            {/* ── Memberships ──────────────────────────────────── */}
            <Section id="members" title="Memberships" count={associations.length} lede="Logos in a row near the bottom of the page.">
              {associations.map((association, index) => {
                const isOpen = open.has(`associations:${index}`)
                const name = association.name.trim() || 'new organisation'
                const panelId = `association-panel-${index}`
                return (
                  <div key={index} className="[&+&]:border-t [&+&]:border-border">
                    <div className="group grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3.5 py-3 pl-4 pr-3">
                      <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg border border-border bg-white p-1">
                        {association.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={association.logoUrl} alt="" className="max-h-full max-w-full object-contain" />
                        ) : (
                          <span className="text-xs text-muted-foreground">Logo</span>
                        )}
                      </span>
                      <div className="min-w-0">
                        <b className="block truncate font-medium text-foreground">{association.name || 'New organisation'}</b>
                        {!association.logoUrl.trim() && <small className="block text-[13px] text-brand-orange-ink">No logo yet: hidden on the page</small>}
                      </div>
                      <div className="flex items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          data-focus={`association-${index}`}
                          className="text-primary hover:bg-primary/10"
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          aria-label={`${isOpen ? 'Close' : 'Edit'} ${name}`}
                          onClick={() => togglePanel('associations', index)}
                        >
                          {isOpen ? 'Done' : 'Edit'}
                        </Button>
                        {ops('associations', index, associations.length, name, 'association-op')}
                      </div>
                    </div>
                    {isOpen && (
                      <div id={panelId} className="grid gap-4 border-t border-border bg-muted/30 px-4 pb-5 pt-4 md:pl-[74px]">
                        <FieldGrid>
                          <Field label="Organisation name">
                            <Input className="h-10" placeholder="e.g. Nepal Tourism Board" value={association.name} onChange={(e) => updateAt('associations', index, { name: e.target.value })} />
                          </Field>
                          <Field label="Logo address" hint="A transparent PNG or SVG looks best.">
                            <Input className="h-10 font-mono text-xs" type="url" placeholder="https://…" value={association.logoUrl} onChange={(e) => updateAt('associations', index, { logoUrl: e.target.value })} />
                          </Field>
                        </FieldGrid>
                      </div>
                    )}
                  </div>
                )
              })}
              <AddRow label="Add organisation" first={associations.length === 0} onClick={() => addItem('associations', { name: '', logoUrl: '' }, 'association', true)} />
            </Section>
          </div>
        </div>
      )}

      {!loading && (
        <SaveBar
          dirty={dirty}
          saving={saving}
          onSave={() => void onSave()}
          onDiscard={dirty ? onDiscard : undefined}
          saveLabel="Save about page"
          status={
            saving ? undefined : dirty ? (
              <>
                <span className="h-2 w-2 rounded-full bg-brand-orange" aria-hidden="true" />
                <span className="text-foreground">
                  {dirtySections.size <= 1 ? 'Unsaved changes in 1 section' : `Unsaved changes in ${dirtySections.size} sections`}
                </span>
              </>
            ) : lastUpdatedAt ? (
              `Last saved ${formatDateTime(lastUpdatedAt)}`
            ) : undefined
          }
        />
      )}
    </div>
  )
}
