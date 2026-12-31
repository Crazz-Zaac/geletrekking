'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { CookieSettingsButton } from '@/components/cookie-consent'
import { WhatsAppIcon } from '@/components/whatsapp-icon'
import { FacebookIcon, InstagramIcon, YouTubeIcon, LinkedInIcon } from '@/components/social-icons'
import { useSiteSettings } from '@/hooks/use-site-settings'
import { useTrekLinks } from '@/components/trek-links'
import { getTrustSummary, type TrustSummary } from '@/lib/api'
import { COMPANY_FOUNDING_STORY } from '@/lib/site-metrics'
import { GOOGLE_WRITE_REVIEW_URL, TRIPADVISOR_REVIEW_URL, TRUSTPILOT_REVIEW_URL } from '@/lib/cta'

type FooterLink = { label: string; href: string; external?: boolean }

const companyLinks: FooterLink[] = [
  { label: 'About Gele', href: '/about' },
  { label: 'Our team', href: '/about#team' },
  { label: 'Registrations and affiliations', href: '/company/registrations-affiliations' },
  { label: 'Trek guides', href: '/blog' },
  { label: 'FAQ', href: '/faq' },
  { label: 'Contact', href: '/contact' },
  { label: 'Impressum', href: '/impressum' },
]

const beforeYouGoLinks: FooterLink[] = [
  { label: 'Terms and payment', href: '/terms-and-conditions' },
  { label: 'Safety and trekking with confidence', href: '/safety' },
  { label: 'Liability waiver', href: '/liability-waiver' },
  { label: 'Privacy policy', href: '/privacy-policy' },
  { label: 'Disclaimer', href: '/disclaimer' },
  { label: 'Visa office Nepal', href: 'https://nepaliport.immigration.gov.np/', external: true },
]

const LINK = 'inline-flex min-h-11 items-center transition-colors hover:text-white sm:min-h-0'

function LinkList({ links }: { links: FooterLink[] }) {
  return (
    <ul className="grid gap-1 sm:gap-2">
      {links.map((link) => (
        <li key={link.href}>
          {link.external ? (
            <a href={link.href} target="_blank" rel="noopener noreferrer" className={LINK}>{link.label}</a>
          ) : (
            <Link href={link.href} className={LINK}>{link.label}</Link>
          )}
        </li>
      ))}
    </ul>
  )
}

export function Footer() {
  const { settings, social } = useSiteSettings()
  const contactEmail = settings.email.trim()
  const phone = settings.phone || '+977 984 398 8164'
  const treks = useTrekLinks()
  // Association logos from Admin > About (same source as the About page).
  const [associations, setAssociations] = useState<TrustSummary['associations']>([])

  useEffect(() => {
    let cancelled = false
    void getTrustSummary().then((data) => {
      if (!cancelled && data) {
        // The footer shows the trade bodies (NTB, TAAN, NMA); the About page shows the full list.
        const bodies = data.associations.filter((item) => /tourism board|trekking agencies|mountaineering/i.test(item.name))
        setAssociations(bodies.length > 0 ? bodies : data.associations)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const socialLinks = [
    { Icon: FacebookIcon, href: social.facebook, label: 'Facebook' },
    { Icon: InstagramIcon, href: social.instagram, label: 'Instagram' },
    { Icon: WhatsAppIcon, href: social.whatsapp, label: 'WhatsApp' },
    { Icon: YouTubeIcon, href: social.youtube, label: 'YouTube' },
    { Icon: LinkedInIcon, href: social.linkedin, label: 'LinkedIn' },
  ].filter((item) => item.href)

  return (
    <footer className="bg-brand-night pb-8 pt-16 text-sm text-white/75">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-8">
          <div>
            <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 text-[17px] font-medium text-white">
              <Image
                src={settings.logoUrl || '/geletrekking.png'}
                alt={settings.siteName || 'Gele Trekking'}
                width={32}
                height={32}
                className="h-8 w-8 rounded-md bg-white object-cover"
              />
              Gele Trekking
            </Link>
            <p className="mt-4 max-w-[32ch]">{COMPANY_FOUNDING_STORY}</p>
            <p className="mt-4 grid gap-1">
              {contactEmail ? <a href={`mailto:${contactEmail}`} className={LINK}>{contactEmail}</a> : null}
              <a href={`tel:${phone.replace(/\s+/g, '')}`} className={`${LINK} font-mono`}>{phone}</a>
              <span>{settings.address || 'Lalitpur - 4, Lalitpur 44600'}</span>
            </p>
            {socialLinks.length > 0 ? (
              <div className="mt-5 flex items-center gap-2">
                {socialLinks.map(({ Icon, href, label }) => (
                  <a
                    key={label}
                    href={href}
                    aria-label={label}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/10 transition-colors hover:bg-white/20 hover:text-white sm:h-9 sm:w-9"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          <div>
            <h2 className="mb-3 text-sm font-medium text-white">
              Treks
            </h2>
            <LinkList links={[...treks.map((trek) => ({ label: trek.title.replace(/\s+Trek$/i, ''), href: trek.href })), { label: `All ${treks.length || ''} treks`.replace('  ', ' '), href: '/destinations' }]} />
          </div>

          <div>
            <h2 className="mb-3 text-sm font-medium text-white">Company</h2>
            <LinkList links={companyLinks} />
          </div>

          <div>
            <h2 className="mb-3 text-sm font-medium text-white">Before you go</h2>
            <LinkList links={beforeYouGoLinks} />
            <CookieSettingsButton className={`${LINK} mt-1 sm:mt-2`} />
          </div>
        </div>

        <p className="mt-10 flex flex-wrap items-baseline gap-x-4 gap-y-2 border-t border-white/10 pt-6">
          <b className="font-medium text-white">Trekked with us?</b>
          <span>
            Leave a review on{' '}
            <a href={GOOGLE_WRITE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className="text-brand-yellow underline-offset-[3px] hover:underline">Google</a>
            {' · '}
            <a href={TRUSTPILOT_REVIEW_URL} target="_blank" rel="noopener noreferrer" className="text-brand-yellow underline-offset-[3px] hover:underline">Trustpilot</a>
            {' · '}
            <a href={TRIPADVISOR_REVIEW_URL} target="_blank" rel="noopener noreferrer" className="text-brand-yellow underline-offset-[3px] hover:underline">Tripadvisor</a>
          </span>
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-white/10 pt-6">
          {associations.length > 0 ? (
            <ul className="flex flex-wrap items-center gap-3" aria-label="Registered and affiliated with">
              {associations.map((association) => (
                <li key={association.name} title={association.name} className="flex h-10 items-center rounded bg-white px-1.5 py-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={association.logoUrl} alt={association.name} width={120} height={32} loading="lazy" decoding="async" className="h-full w-auto max-w-[7.5rem] object-contain" />
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-[13px] text-white/60 lg:ml-auto">&copy; {new Date().getFullYear()} Gele Trekking Pvt. Ltd.</p>
        </div>
      </div>
    </footer>
  )
}
