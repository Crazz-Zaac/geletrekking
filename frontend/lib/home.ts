import type { SiteReview } from '@/lib/api'

/** Homepage hero photo when Admin > Homepage hero has none: Gele at Everest Base Camp, 2016. */
export const DEFAULT_HERO_IMAGE = 'https://ik.imagekit.io/geletrekking/EBC/EBC_2016.jpg'
export const DEFAULT_HERO_ALT = 'Gele Bishokarma at Everest Base Camp in 2016'

/**
 * The homepage "Trek guides": the posts chosen in Admin > Homepage hero, in that
 * order, then the newest posts to make up `limit`. `posts` arrive newest first.
 */
export function pickHomeGuides<T extends { slug: string }>(posts: T[], chosen: string[] = [], limit = 3): T[] {
  const bySlug = new Map(posts.map((post) => [post.slug, post]))
  const picked = chosen.map((slug) => bySlug.get(slug)).filter((post): post is T => Boolean(post))
  const rest = posts.filter((post) => !picked.includes(post))
  return [...picked, ...rest].slice(0, limit)
}

const SENTENCE = /[^.!?]+[.!?]+(?:["”’)]+)?/g

/** Review titles run into the text without a full stop ("Unforgettable Annapurna Circuit Trek with Exceptional Service I …"). */
function looksLikeTitle(sentence: string) {
  const words = sentence.trim().split(/\s+/)
  const capitalised = words.filter((word) => /^[A-Z]/.test(word)).length
  return words.length >= 6 && capitalised / words.length > 0.5
}

/**
 * A short quote from a review: whole sentences, up to about `maxLength`
 * characters, starting at the first sentence that mentions Gele (else the first
 * usable one). Returns null when no sentence fits.
 */
export function reviewExcerpt(text: string, maxLength = 170): string | null {
  const clean = text.replace(/\s+/g, ' ').trim()
  const sentences = (clean.match(SENTENCE) ?? [clean]).map((sentence) => sentence.trim())
  const usable = (sentence: string) => sentence.length >= 30 && sentence.length <= maxLength && !looksLikeTitle(sentence)
  let start = sentences.findIndex((sentence) => usable(sentence) && /\bgele\b/i.test(sentence))
  if (start < 0) start = sentences.findIndex(usable)
  if (start < 0) return null
  let excerpt = sentences[start]
  for (const sentence of sentences.slice(start + 1)) {
    if (excerpt.length + 1 + sentence.length > maxLength) break
    excerpt = `${excerpt} ${sentence}`
  }
  return excerpt
}

/** Three short, warm quotes for the homepage: 5-star reviews whose opening fits in a line or two. */
export function pickHomeQuotes(reviews: SiteReview[], limit = 3): Array<{ id: string; name: string; quote: string; url?: string }> {
  const quotes: Array<{ id: string; name: string; quote: string; url?: string }> = []
  for (const review of [...reviews].sort((a, b) => b.rating - a.rating)) {
    if (review.rating < 5 || quotes.length >= limit) continue
    const quote = reviewExcerpt(review.text)
    if (quote) quotes.push({ id: review.id, name: review.name, quote, url: review.url || undefined })
  }
  return quotes
}
