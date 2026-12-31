import type { SiteReviews } from '@/lib/api'
import { GoogleReviewsCarousel } from '@/components/google-reviews-carousel'

/** Live Google reviews (from /api/reviews): rating header plus a sideways list of review cards. */
export function HomeReviews({ reviews }: { reviews: SiteReviews | null }) {
  return (
    <section className="py-16 md:py-24" aria-labelledby="reviews-heading">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <h2 id="reviews-heading" className="mb-6 text-[32px] font-light leading-[1.12] tracking-[-0.01em] md:text-[40px]">What trekkers say</h2>
        <GoogleReviewsCarousel data={reviews} />
      </div>
    </section>
  )
}
