type JsonLdItem = Record<string, unknown> | null | undefined

export function JsonLd({ data }: { data: JsonLdItem | JsonLdItem[] }) {
  // Builders return null when a page has nothing for them (e.g. no FAQs).
  const items = (Array.isArray(data) ? data : [data]).filter((item): item is Record<string, unknown> => !!item)
  if (items.length === 0) return null

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(items.length === 1 ? items[0] : items).replace(/</g, '\\u003c') }}
    />
  )
}
