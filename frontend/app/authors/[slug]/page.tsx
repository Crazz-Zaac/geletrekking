import type { Metadata } from 'next'
import { cache } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Award, CalendarDays, MapPin, Mountain, UserRound } from 'lucide-react'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'
import { JsonLd } from '@/components/json-ld'
import { getAdminAbout, getBlogs, getTreks } from '@/lib/api'
import { authorPath, authorSlug, findAuthor } from '@/lib/authors'
import { breadcrumbJsonLd, buildMetadata, SITE_URL, absoluteUrl } from '@/lib/seo'
import { FOUNDER_LEADER_SINCE_YEAR, FOUNDER_SINCE_YEAR } from '@/lib/site-metrics'
import { getTrekPath } from '@/lib/trek-path'

export const dynamic = 'force-dynamic'

interface AuthorPageProps {
  params: Promise<{ slug: string }>
}

const loadAuthor = cache(async (slug: string) => {
  const about = await getAdminAbout().catch(() => null)
  return (about?.teamMembers || []).find((member) => authorSlug(member.name) === slug) || null
})

const isFounder = (role: string) => /founder/i.test(role)

/** Career facts: the founder's come from the company story, others' from "guiding since". */
function careerFacts(member: { role: string; guidingSince?: number | null }) {
  if (isFounder(member.role)) {
    return [
      `Has worked in the Himalaya since ${FOUNDER_SINCE_YEAR}, starting as a porter`,
      `Has led treks since ${FOUNDER_LEADER_SINCE_YEAR}`,
    ]
  }
  return member.guidingSince ? [`Guiding in Nepal since ${member.guidingSince}`] : []
}

function credentialList(member: { licenceNumber?: string; credentials?: string[] }) {
  return [
    ...(member.licenceNumber?.trim() ? [`Trekking guide licence no. ${member.licenceNumber.trim()}`] : []),
    ...(member.credentials || []).map((item) => item.trim()).filter(Boolean),
  ]
}

export async function generateMetadata({ params }: AuthorPageProps): Promise<Metadata> {
  const { slug } = await params
  const member = await loadAuthor(slug)
  if (!member) {
    return buildMetadata({ title: 'Author Not Found', description: 'This author page could not be found.', path: `/authors/${slug}` })
  }
  const facts = careerFacts(member)
  return buildMetadata({
    title: `${member.name}, ${member.role}`,
    description: [member.description, facts[0] ? `${facts[0]}.` : ''].filter(Boolean).join(' ').slice(0, 300),
    path: authorPath(member.name),
    image: member.imageUrl || undefined,
    keywords: [member.name, 'Gele Trekking', 'Nepal trekking guide'],
  })
}

export default async function AuthorPage({ params }: AuthorPageProps) {
  const { slug } = await params
  const member = await loadAuthor(slug)
  if (!member) notFound()

  const [treks, posts] = await Promise.all([getTreks().catch(() => []), getBlogs().catch(() => [])])
  const path = authorPath(member.name)
  const facts = careerFacts(member)
  const credentials = credentialList(member)
  const treksLed = (member.treksLed || [])
    .map((trekSlug) => treks.find((trek) => trek.slug === trekSlug))
    .filter((trek): trek is NonNullable<typeof trek> => !!trek)
  const articles = posts.filter((post) => findAuthor([member], post.author))
  const sameAs = Object.values(member.social || {}).filter((url): url is string => typeof url === 'string' && /^https:\/\//.test(url) && !/wa\.me|whatsapp/i.test(url))

  return (
    <>
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'ProfilePage',
            url: absoluteUrl(path),
            mainEntity: {
              '@type': 'Person',
              '@id': `${absoluteUrl(path)}#person`,
              name: member.name,
              url: absoluteUrl(path),
              jobTitle: member.role,
              ...(member.imageUrl ? { image: member.imageUrl } : {}),
              ...(member.description ? { description: member.description } : {}),
              worksFor: { '@id': `${SITE_URL}/#organization` },
              ...(credentials.length ? { award: credentials } : {}),
              knowsAbout: ['Nepal trekking', 'Himalayan trekking', ...treksLed.map((trek) => trek.title)],
              ...(sameAs.length ? { sameAs } : {}),
            },
          },
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'About Us', path: '/about' },
            { name: member.name, path },
          ]),
        ]}
      />
      <Navbar />
      <main className="min-h-screen bg-background pt-16">
        <section className="border-b border-border bg-muted/30">
          <div className="container mx-auto flex flex-col gap-8 px-4 py-12 md:flex-row md:items-center md:px-6 md:py-16">
            <div className="relative h-40 w-40 shrink-0 overflow-hidden rounded-full bg-muted md:h-52 md:w-52">
              {member.imageUrl ? (
                <Image src={member.imageUrl} alt={`${member.name}, ${member.role}`} fill priority sizes="208px" className="object-cover" />
              ) : (
                <UserRound className="absolute inset-0 m-auto h-16 w-16 text-muted-foreground/50" />
              )}
            </div>
            <div className="max-w-2xl space-y-4">
              <p className="text-sm font-semibold uppercase tracking-widest text-primary">Author</p>
              <h1 className="font-serif text-4xl font-bold text-foreground md:text-5xl">{member.name}</h1>
              <p className="text-lg text-muted-foreground">{member.role}, Gele Trekking</p>
              {member.description ? <p className="leading-relaxed text-muted-foreground">{member.description}</p> : null}
            </div>
          </div>
        </section>

        <div className="container mx-auto grid gap-10 px-4 py-12 md:px-6 lg:grid-cols-3">
          <div className="space-y-10 lg:col-span-2">
            {facts.length > 0 || credentials.length > 0 ? (
              <section className="space-y-4">
                <h2 className="font-serif text-2xl font-bold text-foreground">Experience and licences</h2>
                <ul className="space-y-3 text-muted-foreground">
                  {facts.map((fact) => (
                    <li key={fact} className="flex gap-3">
                      <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                      <span>{fact}</span>
                    </li>
                  ))}
                  {credentials.map((item) => (
                    <li key={item} className="flex gap-3">
                      <Award className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {treksLed.length > 0 ? (
              <section className="space-y-4">
                <h2 className="font-serif text-2xl font-bold text-foreground">Treks {member.name.split(' ')[0]} has led</h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {treksLed.map((trek) => (
                    <li key={trek.id}>
                      <Link href={getTrekPath(trek)} className="flex h-full items-start gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary">
                        <Mountain className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                        <span>
                          <span className="block font-semibold text-foreground">{trek.title}</span>
                          <span className="text-sm text-muted-foreground">
                            {[trek.duration ? `${trek.duration} days` : '', trek.maxAltitude ? `up to ${trek.maxAltitude.toLocaleString('en-US')} m` : ''].filter(Boolean).join(', ')}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          <aside className="space-y-4">
            {articles.length > 0 ? (
              <div className="rounded-lg border border-border bg-card p-5">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-primary">Articles by {member.name.split(' ')[0]}</h2>
                <ul className="mt-4 space-y-3 text-sm">
                  {articles.slice(0, 12).map((post) => (
                    <li key={post.id}>
                      <Link href={`/blog/${post.slug}`} className="font-medium text-foreground hover:text-primary">
                        {post.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <Link href="/about" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
              <MapPin className="h-4 w-4" aria-hidden="true" /> Meet the whole team
            </Link>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  )
}
