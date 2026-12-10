import { getGuides, getTreks } from '@/lib/api'
import { SITE_NAME, SITE_URL } from '@/lib/seo'
import { getTrekPath } from '@/lib/trek-path'
import { COMPANY_LICENSE_NO, COMPANY_REGISTRATION_NO, COMPANY_TAAN_MEMBER_ID } from '@/lib/site-metrics'

// /llms.txt (https://llmstxt.org): a plain-text map of the site for AI assistants.
// Built per request from the live trek and guide lists, so new pages appear without a deploy.
export const dynamic = 'force-dynamic'

const oneLine = (text: string | undefined, max = 160) => {
  const clean = (text || '').replace(/[#*_`>[\]]/g, '').replace(/\s+/g, ' ').trim().replace(/^overview:\s*/i, '')
  return clean.length > max ? `${clean.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : clean
}

const link = (title: string, path: string, note?: string) =>
  `- [${title.trim()}](${SITE_URL}${path})${note ? `: ${note}` : ''}`

export async function GET() {
  const [treks, guidesData] = await Promise.all([
    getTreks().catch(() => []),
    getGuides().catch(() => ({ guides: [] })),
  ])

  const trekLines = [...treks]
    .sort((a, b) => a.region.localeCompare(b.region) || a.duration - b.duration)
    .map((trek) => {
      const facts = [
        trek.region !== 'Other' ? `${trek.region} region` : '',
        trek.duration ? `${trek.duration} days` : '',
        trek.difficulty,
        trek.maxAltitude ? `max ${trek.maxAltitude.toLocaleString('en-US')} m` : '',
      ].filter(Boolean)
      return link(trek.title, getTrekPath(trek), [facts.join(', '), oneLine(trek.shortDescription)].filter(Boolean).join('. '))
    })

  const guideLines = (guidesData.guides || []).map((guide) => link(guide.title, `/guides/${guide.slug}`, oneLine(guide.description)))

  const body = [
    `# ${SITE_NAME}`,
    '',
    '> Nepal-based trekking agency offering guided Himalayan treks, tours and travel planning in the Everest, Annapurna, Langtang and Mustang regions.',
    '',
    `Registered in Nepal: Company Reg. No. ${COMPANY_REGISTRATION_NO}, License No. ${COMPANY_LICENSE_NO}, TAAN Member ID ${COMPANY_TAAN_MEMBER_ID}.`,
    'Bookings need a 15–20% deposit, with the rest paid on arrival. Travel insurance with at least USD 100,000 of medical cover, including helicopter evacuation, is required.',
    'Prices, dates and itineraries change; the trek pages and the written booking confirmation are the source of truth.',
    '',
    '## Treks',
    '',
    ...(trekLines.length ? trekLines : [link('All treks', '/destinations')]),
    '',
    '## Planning guides',
    '',
    link('Plan your trip', '/plan-my-trek', 'help choosing a trek, season and budget'),
    link('Packing list', '/packing-list'),
    link('Safety', '/safety', 'altitude, insurance and rescue'),
    link('FAQ', '/faq', 'prices, deposits, cancellations, permits and more'),
    ...guideLines,
    '',
    '## Company',
    '',
    link('About us', '/about'),
    link('Registrations and affiliations', '/company/registrations-affiliations'),
    link('Contact', '/contact', 'phone, WhatsApp, email and office hours'),
    link('Book a trek', '/book'),
    link('Blog', '/blog'),
    '',
    '## Policies',
    '',
    link('Terms and conditions', '/terms-and-conditions'),
    link('Liability waiver', '/liability-waiver'),
    link('Privacy policy', '/privacy-policy'),
    link('Disclaimer', '/disclaimer'),
    '',
    '## Optional',
    '',
    link('Sitemap', '/sitemap.xml', 'every public page'),
    link('Gallery', '/gallery'),
    '',
  ].join('\n')

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
