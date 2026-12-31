import Link from 'next/link'
import Image from 'next/image'
import type { AdminHero } from '@/lib/api'
import type { Trek } from '@/lib/data'
import type { NextDeparture } from '@/lib/trek-availability'
import { ASK_LABEL, BUTTON_PRIMARY, BUTTON_QUIET_ON_PHOTO, CALL_LABEL, CALL_URL, askHref } from '@/lib/cta'
import { heroPhoto, splitCaptionAltitude } from '@/lib/home'
import { SITE_METRICS } from '@/lib/site-metrics'
import { getTrekPath } from '@/lib/trek-path'
import { Alt } from '@/components/altitude'

const DEFAULT_TITLE = 'Trek Nepal with a guide who started as a porter'
const DEFAULT_SUBTITLE = 'Gele leads most of our treks himself, after years leading groups for Exodus and Intrepid.'

function formatDeparture(date: string) {
  return new Date(`${date}T00:00:00.000Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export function HeroSection({
  hero,
  departures,
  rating,
  reviewCount,
}: {
  /** Admin > Homepage hero: headline, message, photo, its focus point, caption and description. */
  hero: AdminHero | null
  departures: NextDeparture<Trek>[]
  rating: number | null
  reviewCount: number | null
}) {
  const title = hero?.title?.trim() || DEFAULT_TITLE
  const subtitle = hero?.subtitle?.trim() || DEFAULT_SUBTITLE
  const photo = heroPhoto(hero)
  const caption = photo.caption ? splitCaptionAltitude(photo.caption) : null
  const ratingLabel = rating ? rating.toFixed(1) : SITE_METRICS.googleReviewRating

  return (
    <>
      {/* Split hero: text on its own calm navy ground, photo beside it with no tint.
          Phones (under 860px): photo on top at 4:3, text below. pt-16 clears the fixed menu. */}
      <section className="@container grid bg-brand-night pt-16 text-white min-[860px]:min-h-[600px] min-[860px]:grid-cols-[minmax(0,46fr)_minmax(0,54fr)]">
        <div className="relative aspect-[4/3] bg-brand-navy min-[860px]:order-2 min-[860px]:aspect-auto">
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            sizes="(min-width: 860px) 54vw, 100vw"
            preload
            fetchPriority="high"
            loading="eager"
            className="object-cover"
            // The focus point set in Admin > Homepage hero is the crop position.
            style={{ objectPosition: photo.position }}
          />
          {caption ? (
            <p className="absolute bottom-3.5 right-4 max-w-[calc(100%-2rem)] rounded-md bg-brand-night/70 px-2 py-1 font-mono text-xs text-white/85">
              {caption.text}
              {caption.metres ? (
                <>
                  {' '}
                  <Alt metres={caption.metres} />
                </>
              ) : null}
            </p>
          ) : null}
        </div>

        {/* Left edge lines up with the 1200px page container (and the departures strip below). */}
        <div className="self-center pb-10 pl-5 pr-5 pt-8 min-[640px]:pl-8 min-[640px]:pr-8 min-[860px]:py-16 min-[860px]:pl-[max(32px,calc((100cqw-1200px)/2+32px))] min-[860px]:pr-12">
          <div className="max-w-[520px]">
            <h1 className="whitespace-pre-line text-balance text-[38px] font-light leading-[1.08] tracking-[-0.02em] min-[860px]:text-[clamp(40px,4.6vw,60px)]">{title}</h1>
            <p className="mt-5 max-w-[44ch] text-[17px] leading-[26px] text-white/90 md:text-lg md:leading-7">{subtitle}</p>
            {/* The site's two calls to action, and only these two. */}
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={askHref()} className={BUTTON_PRIMARY}>{ASK_LABEL}</Link>
              <a href={CALL_URL} target="_blank" rel="noopener noreferrer" className={BUTTON_QUIET_ON_PHOTO}>{CALL_LABEL}</a>
            </div>
            <p className="mt-6 text-sm text-white/80">
              <b className="font-mono font-medium text-white">{ratingLabel}</b>
              {reviewCount ? ` from ${reviewCount} Google reviews` : ' on Google'} · 15–20% deposit, rest on arrival · Change dates within a year
            </p>
          </div>
        </div>
      </section>

      {/* Next departures, below the hero (not over the photo), from the trek calendars. Phones: room under it for the WhatsApp button. */}
      {departures.length > 0 ? (
        <div className="border-t border-white/15 bg-brand-night text-white">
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
    </>
  )
}
