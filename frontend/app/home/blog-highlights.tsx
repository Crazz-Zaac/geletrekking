'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { m } from 'framer-motion'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'

interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  image: string;
  category: string;
  date: string;
  readTime: string;
}

interface BlogHighlightsProps {
  posts: BlogPost[];
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5 },
  },
};

// One row of the three-column grid per page; the full list lives on /blog.
const PAGE_SIZE = 3;

export function BlogHighlights({ posts }: BlogHighlightsProps) {
  const [page, setPage] = useState(0);
  if (posts.length === 0) return null;

  const pageCount = Math.ceil(posts.length / PAGE_SIZE);
  const current = Math.min(page, pageCount - 1);
  const visiblePosts = posts.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  return (
    <section className="py-24 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-primary text-sm font-semibold uppercase tracking-widest mb-3">
              Travel Tips & Insights
            </p>
            <h2 className="font-serif text-4xl font-bold text-foreground text-balance">
              From Our Blog
            </h2>
          </div>
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
          >
            View All Articles
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <m.div
          key={current}
          initial="hidden"
          // First page fades in on scroll; later pages animate as soon as they are chosen.
          {...(current === 0 ? { whileInView: 'visible', viewport: { once: true, margin: '-100px' } } : { animate: 'visible' })}
          variants={containerVariants}
          className="grid grid-cols-1 md:grid-cols-3 gap-8"
        >
          {visiblePosts.map((post) => (
            <m.article key={post.id} variants={cardVariants}>
              <Link href={`/blog/${post.slug}`} className="group block">
                <div className="relative aspect-[16/10] rounded-xl overflow-hidden mb-4">
                  <Image
                    src={post.image}
                    alt={post.title}
                    fill
                    sizes="(max-width: 767px) calc(100vw - 32px), (max-width: 1279px) 30vw, 390px"
                    quality={60}
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-3 left-3">
                    <span className="bg-primary/90 text-primary-foreground text-xs font-medium px-3 py-1 rounded-full">
                      {post.category}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-sm text-muted-foreground mb-2">
                  <time>{new Date(post.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</time>
                  <span className="text-border">|</span>
                  <span>{post.readTime} read</span>
                </div>
                <h3 className="font-serif text-xl font-bold text-foreground group-hover:text-primary transition-colors mb-2 line-clamp-2">
                  {post.title}
                </h3>
                <p className="text-muted-foreground text-sm line-clamp-2">
                  {post.excerpt}
                </p>
              </Link>
            </m.article>
          ))}
        </m.div>

        {pageCount > 1 && (
          <nav aria-label="Blog pages" className="mt-10 flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => setPage(current - 1)}
              disabled={current === 0}
              aria-label="Previous articles"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:border-primary hover:text-primary disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className="min-w-24 text-center text-sm text-muted-foreground" aria-live="polite">
              Page {current + 1} of {pageCount}
            </p>
            <button
              type="button"
              onClick={() => setPage(current + 1)}
              disabled={current === pageCount - 1}
              aria-label="Next articles"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:border-primary hover:text-primary disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </nav>
        )}
      </div>
    </section>
  );
}
