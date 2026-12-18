import type { Metadata } from 'next'
import Link from 'next/link'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'
import { JsonLd } from '@/components/json-ld'
import { breadcrumbJsonLd, buildMetadata, SITE_URL } from '@/lib/seo'
import { getCachedAbout, getCachedPublicSettings, getCachedRegistrationsAffiliations } from '@/lib/api'
import { addressParts, joinAddress } from '@/lib/office-details'
import { authorPath } from '@/lib/authors'

export const dynamic = 'force-dynamic'

// The registered company name (as in the footer copyright and on the registration certificate).
const LEGAL_NAME = 'Gele Trekking Pvt. Ltd.'

export const metadata: Metadata = buildMetadata({
  title: 'Impressum (Legal Notice)',
  description: `Legal notice for geletrekking.com: ${LEGAL_NAME}, registered office in Lalitpur, Nepal, company and tax registration numbers, trekking licence and contact details.`,
  path: '/impressum',
  keywords: ['Gele Trekking Impressum', 'Gele Trekking legal notice', 'Gele Trekking company details'],
})

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-border py-3 last:border-b-0 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-6">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="text-foreground">{children}</dd>
    </div>
  )
}

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-2xl border border-border bg-card p-5 md:p-6">
      <h2 id={id} className="mb-3 text-xl font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  )
}

const formatDate = (value?: string) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default async function ImpressumPage() {
  const [settings, registrations, about] = await Promise.all([
    getCachedPublicSettings(),
    getCachedRegistrationsAffiliations(),
    getCachedAbout(),
  ])

  const parts = addressParts(settings)
  const address = (parts ? joinAddress(parts) : '') || settings?.address?.trim() || ''
  const phone = settings?.phone?.trim() || ''
  const email = settings?.email?.trim() || ''
  const team = about?.teamMembers || []
  const founder = team.find((member) => /founder/i.test(member.role || '')) ?? team[0]
  const documents = (registrations || []).filter((doc) => doc.kind !== 'membership' && doc.referenceNumber)
  const licence = documents.find((doc) => /licen[cs]e/i.test(doc.title))

  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Impressum', path: '/impressum' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            url: `${SITE_URL}/impressum`,
            name: 'Impressum (Legal Notice)',
            about: { '@id': `${SITE_URL}/#organization` },
          },
        ]}
      />
      <Navbar />
      <main className="min-h-screen bg-background pt-16">
        <section className="border-b border-border bg-muted/40">
          <div className="container mx-auto max-w-4xl px-4 py-10 md:px-6 md:py-14">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">Legal</p>
            <h1 className="text-3xl font-bold text-foreground md:text-5xl">Impressum</h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
              Legal notice: who runs this website and how to reach us.
            </p>
          </div>
        </section>

        <div className="container mx-auto max-w-4xl space-y-6 px-4 py-8 md:px-6 md:py-12">
          <Block id="provider" title="Website operator">
            <dl>
              <Row label="Company">{LEGAL_NAME}</Row>
              <Row label="Trading name">Gele Trekking</Row>
              {address ? <Row label="Registered office">{address}</Row> : null}
              <Row label="Legal form">Private limited company, registered in Nepal</Row>
              {founder?.name ? (
                <Row label="Represented by">
                  <Link href={authorPath(founder.name)} className="text-primary underline underline-offset-4 hover:text-primary/80">
                    {founder.name}
                  </Link>
                  {founder.role ? `, ${founder.role}` : ''}
                </Row>
              ) : null}
            </dl>
          </Block>

          <Block id="contact" title="Contact">
            <dl>
              {phone ? (
                <Row label="Phone">
                  <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="text-primary underline underline-offset-4 hover:text-primary/80">{phone}</a>
                </Row>
              ) : null}
              {email ? (
                <Row label="Email">
                  <a href={`mailto:${email}`} className="text-primary underline underline-offset-4 hover:text-primary/80">{email}</a>
                </Row>
              ) : null}
              <Row label="Contact form">
                <Link href="/contact" className="text-primary underline underline-offset-4 hover:text-primary/80">geletrekking.com/contact</Link>
              </Row>
            </dl>
          </Block>

          {documents.length ? (
            <Block id="registration" title="Registration and licence">
              <dl>
                {documents.map((doc) => (
                  <Row key={doc.code} label={doc.title}>
                    <span className="font-medium tabular-nums">{doc.referenceNumber}</span>
                    {[doc.issuer, doc.issuedOn ? `issued ${formatDate(doc.issuedOn)}` : '', doc.validUntil ? `valid until ${formatDate(doc.validUntil)}` : '']
                      .filter(Boolean)
                      .map((part) => (
                        <span key={part} className="text-muted-foreground"> · {part}</span>
                      ))}
                  </Row>
                ))}
                {licence?.issuer ? <Row label="Licensing authority">{licence.issuer}, Government of Nepal</Row> : null}
              </dl>
              <p className="mt-4 text-sm text-muted-foreground">
                Copies of these documents are on our{' '}
                <Link href="/company/registrations-affiliations" className="text-primary underline underline-offset-4 hover:text-primary/80">
                  Registrations &amp; Affiliations
                </Link>{' '}
                page.
              </p>
            </Block>
          ) : null}

          <Block id="content" title="Responsible for content">
            <p className="text-muted-foreground">
              {founder?.name ? `${founder.name}, ` : ''}
              {LEGAL_NAME}
              {address ? `, ${address}` : ''}.
            </p>
          </Block>

          <Block id="liability" title="Liability for content and links">
            <div className="space-y-3 text-muted-foreground">
              <p>
                We write the content of this website with care and keep it up to date, but trail conditions, permit rules and prices in Nepal
                can change at short notice. Please confirm important details with us before you travel.
              </p>
              <p>
                Our pages link to other websites, such as government offices and partners. We have no control over their content, which is the
                responsibility of their operators. If we learn that a linked page breaks the law, we will remove the link.
              </p>
              <p>
                Texts and photos on this website belong to {LEGAL_NAME} or are used with permission. Please ask before reusing them.
              </p>
            </div>
          </Block>

          <p className="text-sm text-muted-foreground">
            See also our{' '}
            <Link href="/terms-and-conditions" className="text-primary underline underline-offset-4 hover:text-primary/80">Terms &amp; Conditions</Link>,{' '}
            <Link href="/privacy-policy" className="text-primary underline underline-offset-4 hover:text-primary/80">Privacy Policy</Link> and{' '}
            <Link href="/disclaimer" className="text-primary underline underline-offset-4 hover:text-primary/80">Disclaimer</Link>.
          </p>
        </div>
      </main>
      <Footer />
    </>
  )
}
