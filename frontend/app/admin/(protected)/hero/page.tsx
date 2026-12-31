'use client'

import { useEffect, useState } from 'react'
import { BlogPostPicker } from '@/components/admin/blog-post-picker'
import {
  AdminPageHeader,
  Field,
  FieldGrid,
  FormSection,
  FormSkeleton,
  ImageUrlField,
  SaveBar,
  StatusToasts,
  TextArea,
  useDirtyState,
  useUnsavedChangesWarning,
} from '@/components/admin/form-kit'
import { AdminHero, getAdminHero, getBlogs, updateAdminHero, type UiBlogPost } from '@/lib/api'
import { ASK_LABEL, CALL_LABEL } from '@/lib/cta'
import { DEFAULT_HERO_IMAGE } from '@/lib/home'
import { getAdminToken } from '@/lib/admin-auth'

const defaultHero: AdminHero = {
  title: '',
  subtitle: '',
  backgroundImage: '',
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
})

export default function AdminHeroPage() {
  const [form, setForm] = useState<AdminHero>(defaultHero)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [blogPosts, setBlogPosts] = useState<UiBlogPost[]>([])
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

  const photo = form.backgroundImage?.trim() || DEFAULT_HERO_IMAGE

  return (
    <div className="space-y-8">
      <StatusToasts error={error} message={message} />
      <AdminPageHeader title="Homepage hero" description="The first thing visitors see: headline, message and background photo. Also the three guides shown on the homepage." />

      {loading ? (
        <FormSkeleton rows={3} />
      ) : (
        <>
          {/* Live preview */}
          <section aria-label="Live preview" className="overflow-hidden rounded-xl border border-border shadow-sm">
            {/* Same split as the homepage: text on navy, photo beside it with no tint. */}
            <div className="relative grid bg-[#1a1d42] md:min-h-80 md:grid-cols-[minmax(0,46fr)_minmax(0,54fr)]">
              <div className="aspect-[4/3] bg-[#282c62] bg-cover bg-no-repeat bg-[50%_30%] md:order-2 md:aspect-auto" style={{ backgroundImage: `url('${photo}')` }} />
              <div className="self-center px-6 py-8 md:px-8">
                <h2 className="whitespace-pre-line text-3xl font-light leading-tight text-white md:text-4xl">
                  {form.title || 'Your headline'}
                </h2>
                <p className="mt-3 whitespace-pre-line text-sm text-white/90 md:text-base">
                  {form.subtitle || 'Supporting message under the headline.'}
                </p>
                <div className="mt-6 flex flex-wrap gap-2">
                  <span className="inline-flex h-10 items-center rounded-[10px] bg-[#d43f0d] px-4 text-sm font-medium text-white">{ASK_LABEL}</span>
                  <span className="inline-flex h-10 items-center rounded-[10px] border border-white/35 px-4 text-sm font-medium text-white">{CALL_LABEL}</span>
                </div>
              </div>
              <span className="absolute left-3 top-3 rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-medium text-white">Live preview</span>
            </div>
          </section>

          <FormSection title="Photo" description="Shown beside the text on computers and above it on phones, with no darkening.">
            <ImageUrlField
              label="Hero photo"
              value={form.backgroundImage}
              onChange={(value) => set('backgroundImage', value)}
              size="hero"
              hint="Keep the subject near the middle: computers crop the sides, phones show it at 4:3. Leave empty to use Gele at Everest Base Camp, 2016."
            />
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
