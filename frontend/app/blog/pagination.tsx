import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Posts per /blog page (page 1: one featured story plus eight). */
export const BLOG_PAGE_SIZE = 9

export function blogPagePath(page: number) {
  return page <= 1 ? '/blog' : `/blog?page=${page}`
}

/** Page numbers to show: first, last, and the current page's neighbours, with gaps as null. */
function pageList(current: number, count: number): Array<number | null> {
  const wanted = new Set([1, count, current - 1, current, current + 1].filter((page) => page >= 1 && page <= count))
  const sorted = [...wanted].sort((a, b) => a - b)
  const out: Array<number | null> = []
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) out.push(null)
    out.push(page)
  })
  return out
}

/** Plain links (crawlable): /blog, /blog?page=2, … */
export function BlogPagination({ page, pageCount }: { page: number; pageCount: number }) {
  if (pageCount <= 1) return null
  const linkClass = 'inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-full border border-border px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
  return (
    <nav aria-label="Blog pages" className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {page > 1 ? (
          <Link href={blogPagePath(page - 1)} rel="prev" className={linkClass}>
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Newer
          </Link>
        ) : null}
        {pageList(page, pageCount).map((item, index) =>
          item === null ? (
            <span key={`gap-${index}`} className="px-1 text-muted-foreground" aria-hidden="true">…</span>
          ) : (
            <Link
              key={item}
              href={blogPagePath(item)}
              aria-current={item === page ? 'page' : undefined}
              aria-label={`Page ${item}`}
              className={cn(linkClass, item === page && 'border-foreground bg-foreground text-background hover:bg-foreground')}
            >
              {item}
            </Link>
          )
        )}
        {page < pageCount ? (
          <Link href={blogPagePath(page + 1)} rel="next" className={linkClass}>
            Older <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">Page {page} of {pageCount}</p>
    </nav>
  )
}
