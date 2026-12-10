/**
 * Blog tags. Stored and shown as plain lowercase text ("high altitude"),
 * linked by a URL-safe form (/blog?tag=high-altitude).
 * Older posts stored tags with a leading "#"; cleanTag strips it.
 */

export function cleanTag(tag: string) {
  return String(tag || '').replace(/^#+/, '').replace(/\s+/g, ' ').trim().toLowerCase()
}

export function tagSlug(tag: string) {
  return cleanTag(tag)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function tagHref(tag: string) {
  return `/blog?tag=${tagSlug(tag)}`
}

/** Admin input: tags are separated by commas or new lines, so a tag can have several words. */
export function parseTagInput(text: string) {
  return cleanTags(text.split(/[,\n]+/))
}

export function cleanTags(tags: string[] = []) {
  return Array.from(new Set(tags.map(cleanTag).filter((tag) => tagSlug(tag))))
}
