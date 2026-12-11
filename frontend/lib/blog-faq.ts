/**
 * Reads the "Frequently asked questions" section of a blog post's markdown:
 *
 *   ## Frequently asked questions
 *   ### Question?
 *   Answer text…
 *
 * Each ### heading is a question and the text under it, up to the next
 * heading, is its answer. The section ends at the next heading of level 1–2.
 */

const SECTION = /^(#{1,2})\s*(frequently asked questions|faqs?)\b[^\n]*$/im

export function extractBlogFaqs(markdown: string): Array<{ question: string; answer: string }> {
  const text = (markdown || '').replace(/\r\n?/g, '\n')
  const start = text.match(SECTION)
  if (!start || start.index === undefined) return []

  const lines = text.slice(start.index + start[0].length).split('\n')
  const faqs: Array<{ question: string; answer: string[] }> = []
  for (const line of lines) {
    const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/)
    if (heading && heading[1].length <= 2) break
    if (heading && heading[1].length === 3) {
      faqs.push({ question: heading[2].replace(/[*_`]/g, '').trim(), answer: [] })
      continue
    }
    if (heading) continue
    faqs[faqs.length - 1]?.answer.push(line)
  }

  return faqs
    .map((faq) => ({ question: faq.question, answer: faq.answer.join('\n').trim() }))
    .filter((faq) => faq.question && faq.answer)
}
