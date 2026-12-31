/** Homepage hero photo when Admin > Homepage hero has none: Gele at Everest Base Camp, 2016. */
export const DEFAULT_HERO_IMAGE = 'https://ik.imagekit.io/geletrekking/EBC/EBC_2016.jpg'
export const DEFAULT_HERO_ALT = 'Gele Bishokarma at Everest Base Camp in 2016'
/** Caption on the default photo. A trailing "· 5,364 m" is shown as an altitude. */
export const DEFAULT_HERO_CAPTION = 'Gele at Everest Base Camp, 2016 · 5,364 m'
/** Alt text for an admin-chosen photo with no description. */
export const CUSTOM_HERO_ALT = 'Trekkers on a Himalayan trail in Nepal with snow-capped peaks'
/** Focus point of the default photo, in percent across and down. */
export const DEFAULT_HERO_FOCUS = { x: 50, y: 30 }

/** Shape of the photo frame on the homepage. Computers: the 54% column of a 1440 × 900 screen (about 778 × 536 px). Phones: 4:3. */
export const HERO_FRAME_RATIO = { computer: 778 / 536, phone: 4 / 3 } as const

function focusValue(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : fallback
}

type HeroPhotoSettings = { backgroundImage?: string; focusX?: number; focusY?: number; imageCaption?: string; imageAlt?: string }

/** The homepage photo as Admin > Homepage hero sets it, with the defaults filled in. */
export function heroPhoto(hero: HeroPhotoSettings | null | undefined) {
  const custom = hero?.backgroundImage?.trim() || ''
  const focus = { x: focusValue(hero?.focusX, DEFAULT_HERO_FOCUS.x), y: focusValue(hero?.focusY, DEFAULT_HERO_FOCUS.y) }
  // Never saved: the default photo keeps its own caption; a custom photo has none.
  const caption = typeof hero?.imageCaption === 'string' ? hero.imageCaption.trim() : custom ? '' : DEFAULT_HERO_CAPTION
  return {
    src: custom || DEFAULT_HERO_IMAGE,
    custom: Boolean(custom),
    alt: hero?.imageAlt?.trim() || (custom ? CUSTOM_HERO_ALT : DEFAULT_HERO_ALT),
    caption,
    focus,
    /** CSS object-position: the focus point is the crop position. */
    position: `${focus.x}% ${focus.y}%`,
  }
}

/** "Gele at EBC, 2016 · 5,364 m" → text and altitude, so the altitude can be shown with the ▲ mark. */
export function splitCaptionAltitude(caption: string): { text: string; metres: number | null } {
  const match = caption.match(/^(.*?)[\s·,▲-]*\b(\d{1,2},?\d{3})\s?m$/)
  if (!match || !match[1].trim()) return { text: caption, metres: null }
  return { text: match[1].trim(), metres: Number(match[2].replace(',', '')) }
}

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
