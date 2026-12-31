import type { Metadata } from 'next'
import { Roboto, Roboto_Mono } from 'next/font/google'
import { CookieConsentProvider } from '@/components/cookie-consent'
import { FloatingContact } from '@/components/floating-contact'
import { JsonLd } from '@/components/json-ld'
import { absoluteUrl, organizationJsonLd, SITE_URL, websiteJsonLd } from '@/lib/seo'
import { getCachedAbout, getCachedPublicSettings, getCachedRegistrationsAffiliations, getCachedTrekLinks } from '@/lib/api'
import { TrekLinksProvider } from '@/components/trek-links'
import { MotionProvider } from '@/components/motion-provider'
import './globals.css'

// Brand fonts: Roboto Light (300) for big headings, Regular for everything
// else (500 for buttons and emphasis); Roboto Mono for prices, dates and altitudes.
const roboto = Roboto({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  variable: '--font-roboto',
  display: 'swap',
})

const robotoMono = Roboto_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-roboto-mono',
  display: 'swap',
})


export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Gele Trekking — Premium Nepal Trekking & Himalaya Tours',
  description:
    'Discover the Himalayas with Gele Trekking. Expert-guided trekking packages in Nepal — Everest Base Camp, Annapurna Circuit, Langtang Valley and more. Book your dream adventure today.',
  icons: {
    // Small icons: the original /geletrekking.png is 521 KB and was fetched on
    // every page as the favicon, competing with the hero image for bandwidth.
    // Only the small icon here: browsers fetch the largest listed icon for the tab
    // at high priority. The 192/512 px icons live in the web manifest.
    icon: [{ url: '/icons/icon-48.png', sizes: '48x48', type: 'image/png' }],
    shortcut: '/icons/icon-48.png',
    apple: { url: '/icons/apple-touch-icon.png', sizes: '180x180' },
  },
  manifest: '/manifest.webmanifest',
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    title: 'Gele Trekking — Premium Nepal Trekking & Himalaya Tours',
    description:
      'Expert-guided trekking in Nepal. Everest, Annapurna, Langtang and beyond.',
    type: 'website',
    locale: 'en_US',
    url: '/',
    siteName: 'Gele Trekking',
    images: [{ url: absoluteUrl('/images/hero-himalaya.jpg'), width: 1200, height: 630, alt: 'Gele Trekking in the Himalayas' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Gele Trekking — Premium Nepal Trekking & Himalaya Tours',
    description: 'Expert-guided trekking in Nepal. Everest, Annapurna, Langtang and beyond.',
    images: [absoluteUrl('/images/hero-himalaya.jpg')],
  },
  generator: 'Next.js',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Company contact details for structured data; the page still renders if this fails.
  const [settings, trekLinks, registrations, about] = await Promise.all([
    getCachedPublicSettings(),
    getCachedTrekLinks(),
    getCachedRegistrationsAffiliations(),
    getCachedAbout(),
  ])

  return (
    <html lang="en" className={`${roboto.variable} ${robotoMono.variable}`}>
      <body className="font-sans antialiased">
        <MotionProvider>
        <CookieConsentProvider>
        <TrekLinksProvider links={trekLinks}>
        <JsonLd data={[organizationJsonLd(settings, { registrations, team: about?.teamMembers }), websiteJsonLd()]} />
        {children}
        <FloatingContact />
        </TrekLinksProvider>
        </CookieConsentProvider>
        </MotionProvider>
      </body>
    </html>
  )
}
