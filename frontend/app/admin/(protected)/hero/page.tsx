'use client'

import { useEffect, useState } from 'react'
import { BlogPostPicker } from '@/components/admin/blog-post-picker'
import {
  AdminPageHeader,
  Field,
  FormSection,
  FormSkeleton,
  SaveBar,
  StatusToasts,
  TextArea,
  useDirtyState,
  useUnsavedChangesWarning,
} from '@/components/admin/form-kit'
import { AdminHero, getAdminHero, getBlogs, updateAdminHero, type UiBlogPost } from '@/lib/api'
import { ASK_LABEL, CALL_LABEL } from '@/lib/cta'
import { Input } from '@/components/ui/input'
import { HeroPhotoEditor, ViewSwitch, type HeroView } from '@/components/admin/hero-photo-editor'
import { CUSTOM_HERO_ALT, DEFAULT_HERO_ALT, DEFAULT_HERO_CAPTION, DEFAULT_HERO_FOCUS, DEFAULT_HERO_IMAGE, heroPhoto } from '@/lib/home'
import { cn } from '@/lib/utils'
import { getAdminToken } from '@/lib/admin-auth'

const defaultHero: AdminHero = {
  title: '',
  subtitle: '',
  backgroundImage: '',
  focusX: DEFAULT_HERO_FOCUS.x,
  focusY: DEFAULT_HERO_FOCUS.y,
  imageCaption: DEFAULT_HERO_CAPTION,
  imageAlt: '',
  overlay: '',
  ctaText: 'Explore Treks',
  ctaLink: '/destinations',
  featuredGuides: [],
}

const normalizeHeroForm = (hero: AdminHero): AdminHero => ({
  ...defaultHero,
  ...hero,
  ctaText: hero.ctaText?.trim() || defaultHero.ctaText,
  ctaLink: hero.ctaLink?.trim() === '/optional-treks' ? '/destinations' : hero.ctaLink?.trim() || defaultHero.ctaLink,
  featuredGuides: hero.featuredGuides ?? [],
  // Same defaults the homepage uses, so what you see here is what is live.
  focusX: heroPhoto(hero).focus.x,
  focusY: heroPhoto(hero).focus.y,
  imageCaption: heroPhoto(hero).caption,
  imageAlt: hero.imageAlt ?? '',
})

export default function AdminHeroPage() {
  const [form, setForm] = useState<AdminHero>(defaultHero)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [blogPosts, setBlogPosts] = useState<UiBlogPost[]>([])
  const [view, setView] = useState<HeroView>('computer')
  const { dirty, markSaved, baseline } = useDirtyState(form)
  useUnsavedChangesWarning(dirty)

  const token = getAdminToken()

  const refresh = async () => {
    setLoading(true)
    setError('')
    try {
      const data = normalizeHeroForm(await getAdminHero())
      setForm(data)
      markSaved(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load hero section')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    getBlogs().then(setBlogPosts).catch(() => setBlogPosts([]))
  }, [])

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const set = <K extends keyof AdminHero>(key: K, value: AdminHero[K]) => setForm((prev) => ({ ...prev, [key]: value }))

  const onSave = async () => {
    if (!token) {
      setError('Your session has expired. Please log in again.')
      return
    }
    setSaving(true)
    setError('')
    setMessage('')
    try {
      await updateAdminHero(token, normalizeHeroForm(form))
      setMessage('Homepage hero saved.')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save hero section')
    } finally {
      setSaving(false)
    }
  }

  const onDiscard = () => {
    const saved = baseline()
    if (saved) setForm(saved)
  }

  const photo = heroPhoto(form)
  // The photo changed but the caption did not: it may describe the old photo.
  const saved = baseline()
  const staleCaption = Boolean(
    saved && (form.backgroundImage || '').trim() !== (saved.backgroundImage || '').trim() && form.imageCaption?.trim() && form.imageCaption === saved.imageCaption
  )

  return (
    <div className="space-y-8">
      <StatusToasts error={error} message={message} />
      <AdminPageHeader title="Homepage hero" description="The first thing visitors see: headline, message and photo. Also the three guides shown on the homepage." />

      {loading ? (
        <FormSkeleton rows={3} />
      ) : (
        <>
          {/* Live preview: the homepage split, text on navy and the photo cropped at the focus point. */}
          <section aria-labelledby="hero-preview-title" className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id="hero-preview-title" className="text-base font-semibold text-foreground">Preview</h2>
              <ViewSwitch value={view} onChange={setView} label="Preview size" />
            </div>
            <div className="grid place-items-center rounded-xl bg-muted p-5">
              <div
                data-testid="hero-preview"
                className={cn(
                  'grid w-full overflow-hidden bg-[#1a1d42] text-white shadow-md',
                  // Computers: the photo column has the homepage's 778 × 536 shape. Phones: photo on top at 4:3.
                  view === 'computer' ? 'aspect-[1440/536] grid-cols-[minmax(0,46fr)_minmax(0,54fr)] rounded-[10px]' : 'w-[300px] max-w-full grid-cols-1 rounded-[18px]'
                )}
              >
                <div className={cn('relative bg-[#282c62]', view === 'computer' ? 'order-2' : 'aspect-[4/3]')}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.src} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: photo.position }} />
                  {photo.caption ? (
                    <span className="absolute bottom-2 right-2 max-w-[calc(100%-1rem)] rounded-[5px] bg-[#1a1d42]/75 px-1.5 py-0.5 font-mono text-[11px]">{photo.caption}</span>
                  ) : null}
                </div>
                <div className={cn('self-center', view === 'computer' ? 'px-7 py-6' : 'px-[18px] pb-6 pt-5')}>
                  <h3 className={cn('whitespace-pre-line text-balance font-light leading-[1.1]', view === 'computer' ? 'text-[22px] md:text-[30px]' : 'text-[26px]')}>
                    {form.title || 'Your headline'}
                  </h3>
                  <p className="mt-2.5 whitespace-pre-line text-[13px] leading-[19px] text-white/90">{form.subtitle || 'Supporting message under the headline.'}</p>
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    <span className="inline-flex h-[30px] items-center rounded-md bg-[#d43f0d] px-2.5 text-xs font-medium">{ASK_LABEL}</span>
                    <span className="inline-flex h-[30px] items-center rounded-md border border-white/50 px-2.5 text-xs font-medium">{CALL_LABEL}</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <FormSection title="Photo" description="Shown beside the text on computers and above it on phones. No darkening.">
            <HeroPhotoEditor
              url={form.backgroundImage || ''}
              onUrlChange={(value) => set('backgroundImage', value)}
              focus={{ x: form.focusX ?? DEFAULT_HERO_FOCUS.x, y: form.focusY ?? DEFAULT_HERO_FOCUS.y }}
              onFocusChange={({ x, y }) => setForm((prev) => ({ ...prev, focusX: x, focusY: y }))}
              defaultUrl={DEFAULT_HERO_IMAGE}
            />
            <Field
              label="Caption"
              hint={staleCaption ? 'You changed the photo. Check this caption still describes it, or clear it.' : 'Small label on the photo. Clear it if the photo changes and you have nothing to say.'}
              count={{ value: form.imageCaption, max: 120 }}
            >
              <Input className={cn('h-10', staleCaption && 'border-amber-500')} value={form.imageCaption || ''} onChange={(e) => set('imageCaption', e.target.value)} />
            </Field>
            <Field
              label="Description for screen readers"
              hint="What the photo shows, in one sentence. Google reads it too. Left empty, the placeholder text is used."
              count={{ value: form.imageAlt, max: 250 }}
            >
              <Input className="h-10" placeholder={photo.custom ? CUSTOM_HERO_ALT : DEFAULT_HERO_ALT} value={form.imageAlt || ''} onChange={(e) => set('imageAlt', e.target.value)} />
            </Field>
          </FormSection>

          <FormSection title="Text" description="Keep the headline short and the message to one or two sentences.">
            <Field label="Headline" hint="Press Enter for a line break." count={{ value: form.title, max: 60, recommended: true }}>
              <TextArea rows={2} className="min-h-0" placeholder={'Experience the\nReal Himalayas'} value={form.title || ''} onChange={(e) => set('title', e.target.value)} />
            </Field>
            <Field label="Message" count={{ value: form.subtitle, max: 160, recommended: true }}>
              <TextArea rows={3} placeholder="Authentic adventures led by local experts." value={form.subtitle || ''} onChange={(e) => set('subtitle', e.target.value)} />
            </Field>
          </FormSection>

          <FormSection title="Trek guides on the homepage" description="The three blog posts in the homepage “Trek guides” block.">
            <BlogPostPicker
              posts={blogPosts}
              value={form.featuredGuides ?? []}
              onChange={(featuredGuides) => set('featuredGuides', featuredGuides)}
              max={3}
              description="Shown in this order. If you choose fewer than three, the newest posts fill the rest."
              emptyText="No posts chosen: the three newest posts are shown."
            />
          </FormSection>

          <SaveBar dirty={dirty} saving={saving} onSave={onSave} onDiscard={dirty ? onDiscard : undefined} saveLabel="Save hero" />
        </>
      )}
    </div>
  )
}
