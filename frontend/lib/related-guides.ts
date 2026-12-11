import type { UiBlogPost } from '@/lib/api'
import type { Trek } from '@/lib/data'

/** Words that say nothing about where a trek goes. */
const GENERIC = new Set(['trek', 'trekking', 'the', 'and', 'via', 'with', 'of', 'to', 'tour', 'nepal', 'climbing', 'peak', 'pass', 'circuit', 'base', 'camp', 'new', 'valley', 'rim', 'lake', 'lakes'])

function words(text: string) {
  return text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean)
}

/**
 * The "Related guides" for a trek page: the posts chosen in the trek editor,
 * in that order, then automatic matches up to `limit`: posts whose
 * title or tags share the trek's place names (e.g. "gokyo", "ghorepani") come
 * first, then posts that only share its region (e.g. "everest").
 */
export function pickRelatedGuides(trek: Pick<Trek, 'title' | 'slug' | 'region'> & { relatedPosts?: string[] }, posts: UiBlogPost[], limit = 3) {
  const bySlug = new Map(posts.map((post) => [post.slug, post]))
  const chosen = (trek.relatedPosts || []).map((slug) => bySlug.get(slug)).filter((post): post is UiBlogPost => !!post)
  if (chosen.length >= limit) return chosen
  const taken = new Set(chosen.map((post) => post.slug))

  const placeWords = new Set([...words(trek.title), ...words(trek.slug.replace(/-/g, ' '))].filter((word) => word.length > 2 && !GENERIC.has(word)))
  const region = trek.region && trek.region !== 'Other' ? trek.region.toLowerCase() : ''

  const matches = posts
    .filter((post) => !taken.has(post.slug))
    .map((post) => {
      const text = new Set(words(`${post.title} ${(post.hashtags || []).join(' ')}`))
      const score =
        [...placeWords].reduce((total, word) => total + (text.has(word) ? (word === region ? 1 : 3) : 0), 0) +
        (region && !placeWords.has(region) && text.has(region) ? 1 : 0)
      return { post, score }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || (b.post.updatedAt || '').localeCompare(a.post.updatedAt || ''))
    .slice(0, limit - chosen.length)
    .map((item) => item.post)
  return [...chosen, ...matches]
}
