/**
 * The site's two calls to action (2027 redesign). Only these two appear together:
 *   1. "Ask Gele about a trek" → the one inquiry form (on /contact, or the trek page's own "Ask Gele" section)
 *   2. "Free 15-min call" → Gele's cal.com page
 * The menu bar's own button is "Book now" → the pre-booking form (/book).
 */
import { GELE_CALL_URL } from '@/lib/contact-links'

export const ASK_LABEL = 'Ask Gele about a trek'
export const ASK_TREK_LABEL = 'Ask Gele about this trek'
export const CALL_LABEL = 'Free 15-min call'
export const CALL_URL = GELE_CALL_URL

/** The menu bar's button: the pre-booking form, with the trek filled in on a trek page. */
export const BOOK_LABEL = 'Book now'

/** Packages the pre-booking form understands, as they appear in links. */
export const BOOK_PACKAGES = ['economic', 'comfort'] as const
export type BookPackage = (typeof BOOK_PACKAGES)[number]

/**
 * Link to the pre-booking form: /book?trek=<slug>&date=<YYYY-MM-DD>&package=<economic|comfort>.
 * Date and package are only added when chosen on the page; anything else is left out.
 */
export function bookHref({ trek, date, packageName }: { trek?: string; date?: string | null; packageName?: string | null } = {}) {
  const params = new URLSearchParams()
  if (trek) params.set('trek', trek)
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) params.set('date', date)
  const pkg = packageName?.trim().toLowerCase()
  if (pkg && (BOOK_PACKAGES as readonly string[]).includes(pkg)) params.set('package', pkg)
  const query = params.toString()
  return query ? `/book?${query}` : '/book'
}

/** The inquiry form's id on /contact and on trek pages. */
export const ASK_SECTION_ID = 'ask'

/** Link to the inquiry form; with a trek slug, the form opens with that trek filled in. */
export function askHref(trekSlug?: string) {
  const query = trekSlug ? `?trek=${encodeURIComponent(trekSlug)}` : ''
  return `/contact${query}#${ASK_SECTION_ID}`
}

/** Shared button styles: brand orange with white text; colour change only on hover. */
export const BUTTON_PRIMARY =
  'inline-flex h-12 items-center justify-center gap-2 rounded-[10px] bg-brand-button px-5 text-[15px] font-medium text-white transition-colors hover:bg-brand-button-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange-ink focus-visible:ring-offset-2'
export const BUTTON_QUIET =
  'inline-flex h-12 items-center justify-center gap-2 rounded-[10px] border border-brand-line-2 px-5 text-[15px] font-medium text-brand-navy transition-colors hover:bg-brand-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange-ink focus-visible:ring-offset-2'
/** Quiet button on a dark photo. */
export const BUTTON_QUIET_ON_PHOTO =
  'inline-flex h-12 items-center justify-center gap-2 rounded-[10px] border border-white/35 px-5 text-[15px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent'
export const BUTTON_SMALL = 'h-11 px-3.5 text-sm rounded-lg sm:h-9'

/** Gele Trekking on Google, Trustpilot and Tripadvisor. */
const GOOGLE_PLACE_ID = 'ChIJR_d6frYf6zkR0HAm4EnYRkI'
export const GOOGLE_ALL_REVIEWS_URL = `https://search.google.com/local/reviews?placeid=${GOOGLE_PLACE_ID}`
export const GOOGLE_WRITE_REVIEW_URL = `https://search.google.com/local/writereview?placeid=${GOOGLE_PLACE_ID}`
export const TRUSTPILOT_REVIEW_URL = 'https://www.trustpilot.com/evaluate/geletrekking.com'
export const TRIPADVISOR_REVIEW_URL = 'https://www.tripadvisor.com/UserReviewEdit-d34870816'
