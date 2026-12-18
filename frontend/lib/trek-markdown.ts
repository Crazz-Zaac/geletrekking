import { marked } from 'marked'
import { sanitizeHtml } from '@/lib/sanitize-html'

/**
 * Trek description ("About the trek") is markdown: **bold**, [links](/blog/…),
 * ## subheadings, - bullet lists and 1. numbered lists.
 *
 * Two adjustments so existing descriptions keep their look:
 * - Each plain line is its own paragraph (descriptions were written one paragraph
 *   per line, without blank lines between them).
 * - Headings move down one level: the section title "About The Trek" is the page's
 *   h2, so "## Route" in the description becomes an h3 under it.
 */
const BLOCK_START = /^\s*(#{1,6}\s|[-*+]\s|\d+[.)]\s|>|\||```|---)/

export function prepareTrekMarkdown(value: string) {
  const lines = (value || '').replace(/\r\n?/g, '\n').split('\n')
  const out: string[] = []
  let inCode = false
  lines.forEach((line, index) => {
    if (/^\s*```/.test(line)) inCode = !inCode
    const heading = !inCode && line.match(/^(\s*)(#{1,5})(\s+.*)$/)
    out.push(heading ? `${heading[1]}#${heading[2]}${heading[3]}` : line)
    const next = lines[index + 1]
    const plain = (text?: string) => !!text && text.trim() !== '' && !BLOCK_START.test(text)
    if (!inCode && plain(line) && plain(next)) out.push('')
  })
  return out.join('\n')
}

/** Sanitized HTML for a trek description; works on the server, so the text is in the page Google receives. */
export function renderTrekDescription(value: string) {
  if (!value?.trim()) return ''
  return sanitizeHtml(marked.parse(prepareTrekMarkdown(value), { async: false }) as string)
}
