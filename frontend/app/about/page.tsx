import { Navbar } from '@/components/navbar';
import { Footer } from '@/components/footer';
import { JsonLd } from '@/components/json-ld';
import type { Metadata } from 'next';
import { breadcrumbJsonLd, buildMetadata, SITE_URL } from '@/lib/seo';
import { getAdminAbout, getSiteReviews, getTrustSummary, type AdminAbout } from '@/lib/api';
import { FOUNDER_SINCE_YEAR } from '@/lib/site-metrics';
import { AboutContent } from './AboutContent';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildMetadata({
  title: 'About Us: Local Nepal Trekking Team',
  description: `Founded by Gele Bishokarma, in the Nepal Himalaya since ${FOUNDER_SINCE_YEAR} as porter and award-winning trek leader. Meet our local team and our one guest, one porter policy.`,
  path: '/about',
  image: '/images/about-team.jpg',
  keywords: ['Gele Bishokarma', 'Gele Trekking founder', 'Nepal trekking guide since 1998', 'one guest one porter', 'Nepal trekking company'],
});

export default async function AboutPage() {
  const [about, reviews, trust] = await Promise.all([
    getAdminAbout().catch(() => null as AdminAbout | null),
    getSiteReviews(),
    getTrustSummary(),
  ]);

  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'About Us', path: '/about' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'AboutPage',
            url: `${SITE_URL}/about`,
            name: 'About Gele Trekking',
            // A reference only: the full business entry (with address and founder) is in the root layout.
            about: { '@id': `${SITE_URL}/#organization` },
          },
        ]}
      />
      <Navbar />
      <main className="min-h-screen bg-background pt-16">
        <AboutContent about={about} reviews={reviews} trust={trust} />
      </main>
      <Footer />
    </>
  );
}
