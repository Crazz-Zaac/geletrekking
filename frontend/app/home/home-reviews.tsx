import type { SiteReviews } from '@/lib/api'
import { GOOGLE_ALL_REVIEWS_URL, GOOGLE_WRITE_REVIEW_URL } from '@/lib/cta'
import { pickHomeQuotes } from '@/lib/home'
import { cn } from '@/lib/utils'

const LINK = 'font-medium text-brand-orange-ink underline underline-offset-4 transition-colors hover:text-brand-navy'

/** Three short quotes from Google reviews. The rating itself is shown once, in the hero. */
export function HomeReviews({ reviews }: { reviews: SiteReviews | null }) {
  const quotes = reviews?.available ? pickHomeQuotes(reviews.reviews) : []
  return (
    <section className="py-16 md:py-24" aria-labelledby="reviews-heading">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2 id="reviews-heading" className="text-[32px] font-light leading-[1.12] tracking-[-0.01em] md:text-[40px]">What trekkers say</h2>
          <p className="flex flex-wrap gap-x-5 gap-y-2">
            <a href={GOOGLE_ALL_REVIEWS_URL} target="_blank" rel="noopener noreferrer" className={LINK}>Read all reviews</a>
            <a href={reviews?.writeReviewUrl || GOOGLE_WRITE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className={LINK}>Write a review</a>
          </p>
        </div>
        {quotes.length > 0 ? (
          <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr_1fr] lg:gap-12">
            {quotes.map((quote, index) => (
              <figure key={quote.id}>
                <blockquote className={cn('text-xl leading-[30px]', index === 0 && 'text-[22px] leading-8 lg:text-[26px] lg:leading-9')}>“{quote.quote}”</blockquote>
                <figcaption className="mt-4 text-sm text-brand-ink-3">
                  <b className="font-medium text-brand-navy">{quote.name}</b>
                  {quote.url ? (
                    <> · <a href={quote.url} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-brand-navy">on Google</a></>
                  ) : null}
                </figcaption>
              </figure>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}
