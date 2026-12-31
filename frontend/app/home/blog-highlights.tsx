import Image from 'next/image'
import Link from 'next/link'
import type { UiBlogPost } from '@/lib/api'

function formatDate(date: string) {
  const parsed = new Date(date)
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Three hand-picked guides (Admin > Homepage hero) and a link to the rest. No pagination. */
export function BlogHighlights({ posts }: { posts: UiBlogPost[] }) {
  if (posts.length === 0) return null
  return (
    <section className="pb-16 md:pb-24" aria-labelledby="guides-heading">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-3 text-sm text-brand-ink-3">Trek guides</p>
            <h2 id="guides-heading" className="max-w-[22ch] text-[32px] font-light leading-[1.12] tracking-[-0.01em] md:text-[40px]">
              Costs, permits and seasons, checked by Gele
            </h2>
          </div>
          <Link href="/blog" className="inline-flex min-h-11 items-center font-medium text-brand-orange-ink underline underline-offset-4 transition-colors hover:text-brand-navy">
            All guides
          </Link>
        </div>
        <div className="grid gap-10 md:grid-cols-3 md:gap-6">
          {posts.map((post) => (
            <Link key={post.id} href={`/blog/${post.slug}`} className="group block">
              <span className="relative block aspect-[16/10] overflow-hidden rounded-xl bg-brand-raised">
                <Image src={post.image} alt={post.title} fill sizes="(max-width: 767px) calc(100vw - 40px), (max-width: 1279px) 30vw, 370px" quality={60} className="object-cover" />
              </span>
              <span className="mt-4 block font-mono text-xs text-brand-ink-3">
                {[formatDate(post.date), post.readTime ? `${post.readTime} read` : ''].filter(Boolean).join(' · ')}
              </span>
              <span className="mt-1.5 block text-xl leading-[27px] decoration-1 underline-offset-4 group-hover:underline">{post.title}</span>
              {post.excerpt ? <span className="mt-2 line-clamp-2 block text-sm text-brand-ink-2">{post.excerpt}</span> : null}
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
