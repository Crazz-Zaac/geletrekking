'use client'

import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/admin/form-kit'
import type { UiBlogPost } from '@/lib/api'

type BlogPostPickerProps = {
  posts: UiBlogPost[]
  value: string[]
  onChange: (slugs: string[]) => void
  description: string
  emptyText: string
  /** Most posts that can be chosen. */
  max?: number
}

/** Choose and order blog posts (trek "Related guides", homepage "Trek guides"). Stores their slugs. */
export function BlogPostPicker({ posts, value, onChange, description, emptyText, max }: BlogPostPickerProps) {
  const bySlug = new Map(posts.map((post) => [post.slug, post]))
  const available = posts.filter((post) => !value.includes(post.slug))
  const full = max !== undefined && value.length >= max
  const move = (index: number, step: number) => {
    const next = [...value]
    const [item] = next.splice(index, 1)
    next.splice(index + step, 0, item)
    onChange(next)
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{description}</p>
      {value.length > 0 ? (
        <ol className="space-y-2">
          {value.map((slug, index) => {
            const post = bySlug.get(slug)
            return (
              <li key={slug} className="flex items-center gap-2 rounded-md border border-border p-3">
                <span className="w-6 shrink-0 text-sm font-semibold text-primary">{index + 1}.</span>
                <span className="min-w-0 flex-1 truncate text-sm">
                  {post ? post.title : <span className="text-destructive">{slug} (not published; hidden on the site)</span>}
                </span>
                <Button type="button" variant="ghost" size="sm" disabled={index === 0} onClick={() => move(index, -1)} aria-label="Move up">↑</Button>
                <Button type="button" variant="ghost" size="sm" disabled={index === value.length - 1} onClick={() => move(index, 1)} aria-label="Move down">↓</Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => onChange(value.filter((item) => item !== slug))} aria-label={`Remove ${post?.title || slug}`}>
                  <X className="h-4 w-4" />
                </Button>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">{emptyText}</p>
      )}
      <Field label="Add a post" hint={full ? `All ${max} places are filled. Remove one to add another.` : undefined}>
        <select
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-60"
          value=""
          disabled={full}
          onChange={(e) => e.target.value && onChange([...value, e.target.value])}
        >
          <option value="">Choose a published post…</option>
          {available.map((post) => (
            <option key={post.slug} value={post.slug}>{post.title}</option>
          ))}
        </select>
      </Field>
    </div>
  )
}
