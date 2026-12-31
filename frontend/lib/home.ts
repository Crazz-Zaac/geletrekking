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
