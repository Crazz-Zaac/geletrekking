import { buildMetadata } from '@/lib/seo'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'
import type { Trek } from '@/lib/data'
import { getAdminAbout, getAdminHero, getBlogs, getTreks, getSiteReviews } from '@/lib/api'
import { getNextDepartures } from '@/lib/trek-availability'
import { pickHomeGuides } from '@/lib/home'
import { HeroSection } from './home/hero-section'
import { WhyUsSection } from './home/why-us-section'
import { BlogHighlights } from './home/blog-highlights'
import { BookingCTA } from './home/booking-cta'
import { StatsBar } from './home/stats-bar'
import { HomeReviews } from './home/home-reviews'
import { PopularTreks } from './home/popular-treks'
import { toTrekCardData } from '@/components/trek-card-compact'

export const metadata = buildMetadata({
  title: 'Gele Trekking — Nepal Trekking & Himalaya Tours',
  description: 'Founded in 2024 by Gele, who has worked in the Himalaya since 1998. Explore Nepal trekking packages, local guides, and private Himalayan adventures.',
  path: '/',
  keywords: ['Nepal trekking packages', 'guided Himalayan treks', 'local Nepal trekking agency'],
})

/**
 * Order for the homepage trek grid: featured treks first (by their admin
 * position; 0 = no preference goes after numbered ones), then the rest.
 */
function rankForHomepage(treks: Trek[]): Trek[] {
  const position = (trek: Trek) => (trek.featuredOrder && trek.featuredOrder > 0 ? trek.featuredOrder : Number.MAX_SAFE_INTEGER)
  const featured = treks.filter((trek) => trek.isFeatured).sort((a, b) => position(a) - position(b))
  return [...featured, ...treks.filter((trek) => !trek.isFeatured)]
}

const NUMBER_WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen']

/** "Eleven routes across Nepal, from 3 to 18 days", always matching the treks in the admin. */
function treksHeading(treks: Trek[]) {
  const days = treks.map((trek) => trek.duration).filter((value) => value > 0)
  const count = NUMBER_WORDS[treks.length] ?? String(treks.length)
  const range = days.length > 1 ? `, from ${Math.min(...days)} to ${Math.max(...days)} days` : ''
  return `${count} ${treks.length === 1 ? 'route' : 'routes'} across Nepal${range}`
}

export default async function HomePage() {
  const [treks, posts, reviews, about, hero] = await Promise.all([
    getTreks(),
    getBlogs(),
    getSiteReviews(),
    getAdminAbout().catch(() => null),
    getAdminHero().catch(() => null),
  ])

  const team = about?.teamMembers ?? []
  const founder = team.find((member) => /founder/i.test(member.role)) ?? team.find((member) => /gele/i.test(member.name)) ?? null
  const departures = getNextDepartures(treks, new Date().toISOString().slice(0, 10))

  return (
    <>
      <Navbar />
      <main className="bg-brand-mist text-brand-navy">
        <HeroSection hero={hero} departures={departures} rating={reviews?.averageRating ?? null} reviewCount={reviews?.totalReviewCount ?? null} />
        <StatsBar />
        <PopularTreks treks={rankForHomepage(treks).map(toTrekCardData)} totalCount={treks.length} heading={treksHeading(treks)} />
        <WhyUsSection founder={founder} />
        <HomeReviews reviews={reviews} />
        <BlogHighlights posts={pickHomeGuides(posts, hero?.featuredGuides)} />
        <BookingCTA />
      </main>
      <Footer />
    </>
  )
}
