import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { JsonLd } from '@/components/json-ld'
import { breadcrumbJsonLd, buildMetadata } from '@/lib/seo'
import { getBlogs } from '@/lib/api'
import { BlogListClient } from './BlogListClient'
import { BLOG_PAGE_SIZE, blogPagePath } from './pagination'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/** ?page=N as a whole number ≥ 1; anything else counts as page 1. */
async function readPage(searchParams: Props['searchParams']) {
  const raw = (await searchParams).page
  const value = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isInteger(value) && value >= 1 ? value : 1
}

const BASE = {
  title: 'Nepal Trekking Blog',
  description: 'Read Gele Trekking stories, Nepal trekking tips, route guides, gear advice, and local Himalayan travel insight.',
}

// Each listing page is its own canonical URL, so search engines follow the page links to every post.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const page = await readPage(searchParams)
  if (page === 1) return buildMetadata({ ...BASE, path: '/blog' })
  return buildMetadata({
    title: `${BASE.title} – Page ${page}`,
    description: `Page ${page} of Gele Trekking's Nepal trekking stories, route guides and planning tips.`,
    path: blogPagePath(page),
  })
}

// Server component: fetches data so the listing (H1, cards, page links) is in
// the HTML that search engines receive. Filters stay interactive in the client.
export default async function Page({ searchParams }: Props) {
  const [posts, page] = await Promise.all([getBlogs(), readPage(searchParams)])
  const pageCount = Math.max(1, Math.ceil(posts.length / BLOG_PAGE_SIZE))
  if (posts.length > 0 && page > pageCount) notFound()

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          ...(page > 1 ? [{ name: `Page ${page}`, path: blogPagePath(page) }] : []),
        ])}
      />
      <BlogListClient initialPosts={posts} page={page} />
    </>
  )
}
