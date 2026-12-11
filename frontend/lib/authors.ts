import type { AdminAboutTeamMember } from '@/lib/api'

/** /authors/<slug> for a team member, e.g. "Gele Bishokarma" → "gele-bishokarma". Same rule as the backend's IndexNow pings. */
export function authorSlug(name: string) {
  return String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function authorPath(name: string) {
  return `/authors/${authorSlug(name)}`
}

/** The team member a byline refers to, if they have an author page. */
export function findAuthor(members: AdminAboutTeamMember[] | undefined, byline: string) {
  const slug = authorSlug(byline)
  if (!slug) return null
  return (members || []).find((member) => authorSlug(member.name) === slug) || null
}
