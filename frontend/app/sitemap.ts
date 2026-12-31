import type { MetadataRoute } from 'next'
import { getActivities, getAdminAbout, getBlogs, getGuides, getTreks } from '@/lib/api'
import { authorPath } from '@/lib/authors'
import { SITE_URL } from '@/lib/seo'
import { getTrekPath } from '@/lib/trek-path'
import { makeRedirectMatcher } from '@/lib/redirect-match'
import { REDIRECTS } from '@/redirects.mjs'

/** Addresses that redirect elsewhere (an old post still marked published, say) are left out. */
const redirectsAway = makeRedirectMatcher(REDIRECTS)

const staticRoutes = [
  '',
  '/about',
  '/destinations',
  '/activities',
  '/guides',
  '/blog',
  '/gallery',
  '/faq',
  '/contact',
  '/book',
  '/plan-my-trek',
  '/safety',
  '/packing-list',
  '/company/registrations-affiliations',
  '/impressum',
  '/privacy-policy',
  '/terms-and-conditions',
  '/liability-waiver',
  '/disclaimer',
]

// Google ignores priority/changefreq but uses lastModified when it is accurate,
// so only send a date when the record has a real one.
function route(path: string, updatedAt?: string) {
  const date = updatedAt ? new Date(updatedAt) : null
  return {
    url: `${SITE_URL}${path}`,
    ...(date && !Number.isNaN(date.getTime()) ? { lastModified: date } : {}),
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [treks, blogs, guidesData, activities, about] = await Promise.all([
    getTreks().catch(() => []),
    getBlogs().catch(() => []),
    getGuides().catch(() => ({ guides: [] })),
    getActivities().catch(() => []),
    getAdminAbout().catch(() => null),
  ])

  const entries = [
    ...staticRoutes.map((path) => route(path)),
    ...treks.map((trek) => route(getTrekPath(trek), trek.updatedAt)),
    ...blogs.map((post) => route(`/blog/${post.slug}`, post.updatedAt)),
    ...(guidesData.guides || []).map((guide) => route(`/guides/${guide.slug}`, guide.updatedAt)),
    ...activities.map((activity) => route(`/activities/${activity.slug}`, activity.updatedAt)),
    ...(about?.teamMembers || []).map((member) => route(authorPath(member.name), about?.updatedAt)),
  ]
  return entries.filter((entry) => !redirectsAway(entry.url.slice(SITE_URL.length) || '/'))
}
