'use client'

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Star } from 'lucide-react'
import type { SiteReview, SiteReviews } from '@/lib/api'
import { GOOGLE_ALL_REVIEWS_URL, GOOGLE_WRITE_REVIEW_URL } from '@/lib/cta'
import { orderReviews } from '@/lib/trek-reviews'
import { cn } from '@/lib/utils'

const LINK = 'inline-flex min-h-11 items-center font-medium text-brand-orange-ink underline underline-offset-4 transition-colors hover:text-brand-navy sm:min-h-0'
const ARROW =
  'inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-brand-line-2 bg-white text-brand-navy transition-colors hover:bg-brand-mist disabled:cursor-default disabled:opacity-40 disabled:hover:bg-white'

function GoogleG({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className={className}>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
      <path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.9-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 12-2.1 16-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}

/** Five stars in brand orange; partly filled for averages such as 4.9. */
function Stars({ rating, size = 'h-4 w-4', label }: { rating: number; size?: string; label?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={label ?? `${rating} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, index) => {
        const fill = Math.max(0, Math.min(1, rating - index))
        return (
          <span key={index} className={cn('relative inline-block', size)}>
            <Star className={cn('absolute inset-0 text-brand-line-2', size)} aria-hidden="true" />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={cn('fill-brand-orange text-brand-orange', size)} aria-hidden="true" />
            </span>
          </span>
        )
      })}
    </span>
  )
}

function timeAgo(value: string | null) {
  if (!value) return ''
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000)
  if (Number.isNaN(days)) return ''
  if (days < 1) return 'today'
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  if (days < 30) return `${Math.floor(days / 7)} week${days < 14 ? '' : 's'} ago`
  if (days < 365) return `${Math.floor(days / 30)} month${days < 60 ? '' : 's'} ago`
  return `${Math.floor(days / 365)} year${days < 730 ? '' : 's'} ago`
}

function Avatar({ review }: { review: SiteReview }) {
  const [broken, setBroken] = useState(false)
  const imageRef = useRef<HTMLImageElement>(null)
  // A photo that failed before the page became interactive never fires onError in React.
  useEffect(() => {
    const image = imageRef.current
    if (image && image.complete && image.naturalWidth === 0) setBroken(true)
  }, [])
  if (review.avatar && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        ref={imageRef}
        src={review.avatar}
        alt={`${review.name} profile photo`}
        width={40}
        height={40}
        loading="lazy"
        decoding="async"
        onError={() => setBroken(true)}
        className="h-10 w-10 shrink-0 rounded-full bg-brand-mist object-cover"
      />
    )
  }
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-navy text-sm font-medium text-white" aria-hidden="true">
      {review.name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}

function ReviewCard({ review }: { review: SiteReview }) {
  const textRef = useRef<HTMLParagraphElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [clamped, setClamped] = useState(false)
  const textId = useId()

  // "Read more" only when the text is actually cut at five lines (depends on the card width).
  useLayoutEffect(() => {
    const element = textRef.current
    if (!element || expanded) return
    const measure = () => setClamped(element.scrollHeight > element.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [expanded])

  return (
    <article className="flex flex-col rounded-xl border border-brand-line bg-white p-5">
      <header className="flex items-center gap-3">
        <Avatar review={review} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-brand-navy">{review.name}</p>
          {review.date ? (
            <p className="text-sm text-brand-ink-3">
              <time dateTime={review.date} suppressHydrationWarning>{timeAgo(review.date)}</time>
            </p>
          ) : null}
        </div>
      </header>
      <div className="mt-3">
        <Stars rating={review.rating} />
      </div>
      <p
        ref={textRef}
        id={textId}
        className={cn('mt-3 whitespace-pre-line text-[15px] leading-6 text-brand-ink-2', !expanded && 'line-clamp-5')}
      >
        {review.text}
      </p>
      {clamped || expanded ? (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-controls={textId}
          className="mt-1 inline-flex min-h-11 items-center self-start text-sm font-medium text-brand-orange-ink transition-colors hover:text-brand-navy sm:min-h-9"
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      ) : null}
    </article>
  )
}

/**
 * Live Google reviews from our backend (/api/reviews): a rating header and a sideways list of cards.
 * 3 cards on wide layouts, 2 on medium, 1 on phones; swipe or the arrows, never automatic.
 * Pass trekTitle on trek pages so reviews mentioning that route come first.
 */
export function GoogleReviewsCarousel({
  data,
  trekTitle,
  twoUp = false,
}: {
  data: SiteReviews | null
  trekTitle?: string
  /** At most two cards side by side (the trek page's narrower column). */
  twoUp?: boolean
}) {
  const trackRef = useRef<HTMLUListElement>(null)
  const trackId = useId()
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const reviews = data?.available ? orderReviews(data.reviews, trekTitle) : []
  const average = data?.available ? data.averageRating : null
  const total = data?.available ? data.totalReviewCount : null
  const writeUrl = data?.writeReviewUrl || GOOGLE_WRITE_REVIEW_URL

  const updateArrows = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    setCanPrev(track.scrollLeft > 4)
    setCanNext(track.scrollLeft + track.clientWidth < track.scrollWidth - 4)
  }, [])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    updateArrows()
    track.addEventListener('scroll', updateArrows, { passive: true })
    const observer = new ResizeObserver(updateArrows)
    observer.observe(track)
    return () => {
      track.removeEventListener('scroll', updateArrows)
      observer.disconnect()
    }
  }, [updateArrows, reviews.length])

  const scrollByCards = (direction: -1 | 1) => {
    const track = trackRef.current
    if (!track) return
    const card = track.querySelector<HTMLElement>('li')
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0
    const step = card ? card.offsetWidth + gap : track.clientWidth
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    track.scrollBy({ left: direction * step, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <div className="@container">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {average && total ? (
          <a
            href={GOOGLE_ALL_REVIEWS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex min-h-11 flex-wrap items-center gap-x-2.5 gap-y-1 text-brand-navy"
          >
            <GoogleG className="h-6 w-6 shrink-0" />
            <span className="font-mono text-lg font-medium">{average.toFixed(1)}</span>
            <Stars rating={average} size="h-[18px] w-[18px]" label={`Rated ${average.toFixed(1)} out of 5`} />
            <span className="text-brand-ink-2 underline-offset-4 transition-colors group-hover:text-brand-navy group-hover:underline">
              from {total} Google reviews
            </span>
          </a>
        ) : (
          <span />
        )}
        <p className="flex flex-wrap gap-x-5 gap-y-1">
          <a href={GOOGLE_ALL_REVIEWS_URL} target="_blank" rel="noopener noreferrer" className={LINK}>Read all reviews</a>
          <a href={writeUrl} target="_blank" rel="noopener noreferrer" className={LINK}>Write a review</a>
        </p>
      </div>

      {reviews.length > 0 ? (
        <>
          <ul
            ref={trackRef}
            id={trackId}
            aria-label="Google reviews"
            tabIndex={0}
            className="mt-6 flex snap-x snap-mandatory items-start gap-4 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange [&::-webkit-scrollbar]:hidden"
          >
            {reviews.map((review) => (
              <li
                key={review.id}
                className={cn('shrink-0 basis-full snap-start @[520px]:basis-[calc((100%-1rem)/2)]', !twoUp && '@[700px]:basis-[calc((100%-2rem)/3)]')}
              >
                <ReviewCard review={review} />
              </li>
            ))}
          </ul>
          {canPrev || canNext ? (
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => scrollByCards(-1)} disabled={!canPrev} aria-controls={trackId} aria-label="Previous reviews" className={ARROW}>
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => scrollByCards(1)} disabled={!canNext} aria-controls={trackId} aria-label="Next reviews" className={ARROW}>
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
