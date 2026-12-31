import Link from 'next/link'
import Image from 'next/image'
import type { AdminHero } from '@/lib/api'
import type { Trek } from '@/lib/data'
import type { NextDeparture } from '@/lib/trek-availability'
import { ASK_LABEL, BUTTON_PRIMARY, BUTTON_QUIET_ON_PHOTO, CALL_LABEL, CALL_URL, askHref } from '@/lib/cta'
import { DEFAULT_HERO_ALT, DEFAULT_HERO_IMAGE } from '@/lib/home'
import { SITE_METRICS } from '@/lib/site-metrics'
import { getTrekPath } from '@/lib/trek-path'
import { Alt } from '@/components/altitude'

const DEFAULT_TITLE = 'Trek Nepal with a guide who started as a porter'
const DEFAULT_SUBTITLE = 'Gele leads most of our treks himself, after years leading groups for Exodus and Intrepid.'
/** Navy, darker at the top (for the menu) and bottom (for the departures strip). Phones: room under the strip for the WhatsApp button. */
const DEFAULT_OVERLAY = 'linear-gradient(180deg, rgba(24,26,64,0.6) 0%, rgba(24,26,64,0.3) 45%, rgba(24,26,64,0.75) 100%)'

function formatDeparture(date: string) {
  return new Date(`${date}T00:00:00.000Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export function HeroSection({
  hero,
  departures,
  rating,
  reviewCount,
}: {
  /** Admin > Homepage hero: headline, message, photo and overlay. */
  hero: AdminHero | null
  departures: NextDeparture<Trek>[]
  rating: number | null
  reviewCount: number | null
}) {
  const title = hero?.title?.trim() || DEFAULT_TITLE
  const subtitle = hero?.subtitle?.trim() || DEFAULT_SUBTITLE
  const customImage = hero?.backgroundImage?.trim()
  const image = customImage || DEFAULT_HERO_IMAGE
  const overlay = hero?.overlay?.trim() || DEFAULT_OVERLAY
  const ratingLabel = rating ? rating.toFixed(1) : SITE_METRICS.googleReviewRating

  return (
    // Navy shows while the photo loads.
    <section className="relative flex min-h-[max(620px,100svh)] flex-col bg-brand-navy text-white">
      <Image src={image} alt={customImage ? 'Trekkers on a Himalayan trail in Nepal with snow-capped peaks' : DEFAULT_HERO_ALT} fill sizes="100vw" preload fetchPriority="high" loading="eager" className="object-cover object-[50%_40%]" />
      <div aria-hidden="true" className="absolute inset-0" style={{ background: overlay }} />

      <div className="relative mx-auto w-full max-w-[1200px] px-5 sm:px-8">
        <div className="max-w-[640px] pb-12 pt-28 md:pt-[168px]">
          <h1 className="whitespace-pre-line text-[42px] font-light leading-[1.04] tracking-[-0.025em] md:text-[68px]">{title}</h1>
          <p className="mt-5 max-w-[34rem] text-[17px] leading-[26px] text-white/85 md:text-[19px] md:leading-[29px]">{subtitle}</p>
          {/* The site's two calls to action, and only these two. */}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={askHref()} className={BUTTON_PRIMARY}>{ASK_LABEL}</Link>
            <a href={CALL_URL} target="_blank" rel="noopener noreferrer" className={BUTTON_QUIET_ON_PHOTO}>{CALL_LABEL}</a>
          </div>
          <p className="mt-6 text-sm text-white/80">
            <b className="font-mono font-medium text-white">{ratingLabel}</b>
            {reviewCount ? ` from ${reviewCount} Google reviews` : ' on Google'} · 15–20% deposit, rest on arrival · Change dates within a year
          </p>
        </div>
      </div>

      {customImage ? null : (
        <p className="absolute bottom-[120px] right-8 z-[1] hidden font-mono text-xs text-white/75 lg:block">
          Gele at Everest Base Camp, 2016 <Alt metres={5364} />
        </p>
      )}

      {/* Next departures, on the photo's lower edge, from the trek calendars. */}
      {departures.length > 0 ? (
        <div className="relative mt-auto border-t border-white/20">
          <div className="mx-auto grid max-w-[1200px] px-5 py-3 sm:px-8 md:min-h-[88px] md:grid-cols-[160px_repeat(3,minmax(0,1fr))] md:items-center md:gap-6 md:py-0 max-sm:pb-20">
            <h2 className="py-2 text-sm font-normal text-white/70">Next departures</h2>
            {departures.map(({ trek, startDate, status, spotsLeft }) => (
              <Link
                key={trek.id}
                href={`${getTrekPath(trek)}#cost`}
                className="grid min-h-11 grid-cols-[96px_minmax(0,1fr)_auto] items-baseline gap-2 border-t border-white/15 py-2.5 text-sm transition-colors hover:text-white/80 md:grid-cols-1 md:gap-0.5 md:border-t-0 md:py-0"
              >
                <span className="font-mono text-xs text-white/70">
                  {formatDeparture(startDate)}
                  {status === 'limited' ? <span className="ml-1.5 font-sans text-brand-yellow">{spotsLeft ? `${spotsLeft} ${spotsLeft === 1 ? 'spot' : 'spots'} left` : 'few places'}</span> : null}
                  {status === 'guaranteed' ? <span className="ml-1.5 font-sans text-brand-yellow">guaranteed</span> : null}
                </span>
                <span className="truncate">{trek.title}</span>
                <span className="text-white/80">From <span className="font-mono">${trek.price.toLocaleString('en-US')}</span></span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}
