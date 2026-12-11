import type { Metadata } from 'next'
import { getRegistrationsAffiliations, getTrustSummary, type PublicRegistrationDocument } from '@/lib/api'
import { breadcrumbJsonLd, buildMetadata, SITE_URL } from '@/lib/seo'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'
import { JsonLd } from '@/components/json-ld'
import RegistrationsAffiliationsContent from './content'

export const metadata: Metadata = buildMetadata({
  title: 'Registrations & Affiliations',
  description: 'Gele Trekking’s government registrations, tourism licence and association memberships in Nepal, with registration numbers you can verify yourself.',
  path: '/company/registrations-affiliations',
  keywords: ['Gele Trekking registration', 'Nepal trekking company licence', 'TAAN member trekking agency', 'Gele Trekking affiliations'],
})

export default async function RegistrationsAffiliationsPage() {
  const [documents, trust] = await Promise.all([
    getRegistrationsAffiliations().catch(() => [] as PublicRegistrationDocument[]),
    getTrustSummary(),
  ])
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Registrations & Affiliations', path: '/company/registrations-affiliations' },
          ]),
          // Registration numbers and memberships are on the main business entry (root layout); this only points to it.
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            url: `${SITE_URL}/company/registrations-affiliations`,
            name: 'Registrations & Affiliations',
            about: { '@id': `${SITE_URL}/#organization` },
          },
        ]}
      />
      <Navbar />
      <RegistrationsAffiliationsContent documents={documents} associations={trust?.associations ?? []} />
      <Footer />
    </>
  )
}
