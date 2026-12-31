import type { SiteReview } from '@/lib/api'

/** Words a guest would actually use for a route, keyed by what appears in the trek's title. */
const ROUTE_WORDS: Array<[title: RegExp, words: RegExp]> = [
  [/everest|sagarmatha/i, /everest|\bebc\b|khumbu|kala pat+h?ar/i],
  [/gokyo|cho la/i, /gokyo|cho la|three passes|3 passes/i],
  [/island peak/i, /island peak|imja/i],
  [/annapurna base camp/i, /annapurna base camp|\babc\b/i],
  [/annapurna circuit/i, /annapurna circuit|annapurna rund|thorong/i],
  [/ghorepani|poon hill/i, /ghorepani|poon hill/i],
  [/mustang/i, /mustang|lo manthang/i],
  [/langtang/i, /langtang/i],
  [/pikey/i, /pikey/i],
  [/valley rim/i, /shivapuri|chisapani|valley rim/i],
]

/** Google adds "(Translated by Google) ... (Original) ..." to translated reviews; visitors only need the first part. */
export function cleanReviewText(text: string) {
  return text.replace(/^\s*\(Translated by Google\)\s*/i, '').split(/\n\s*\(Original\)/i)[0].trim()
}

export type OrderedReview = SiteReview & { mentionsTrek: boolean }

function dateValue(value: string | null) {
  const time = value ? new Date(value).getTime() : NaN
  return Number.isNaN(time) ? 0 : time
}

/**
 * Reviews for the "What trekkers say" carousel: 5-star reviews with text only, newest first.
 * With a trek title, reviews that mention that route come first (each group still newest first).
 */
export function orderReviews(reviews: SiteReview[], trekTitle?: string): OrderedReview[] {
  const routeWords = trekTitle ? ROUTE_WORDS.filter(([title]) => title.test(trekTitle)).map(([, words]) => words) : []
  return reviews
    .filter((review) => review.rating >= 5)
    .map((review) => ({ ...review, text: cleanReviewText(review.text || '') }))
    .filter((review) => review.text.length > 0)
    .map((review) => ({ ...review, mentionsTrek: routeWords.some((words) => words.test(review.text)) }))
    .sort((a, b) => Number(b.mentionsTrek) - Number(a.mentionsTrek) || dateValue(b.date) - dateValue(a.date))
}
