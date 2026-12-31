'use client';

import { DEFAULT_OFFICE_HOURS_WEEKDAYS, DEFAULT_OFFICE_HOURS_WEEKEND } from '@/lib/office-details';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { m } from 'framer-motion';
import { ConsentGate } from '@/components/cookie-consent';
import { Navbar } from '@/components/navbar';
import { Footer } from '@/components/footer';
import { Mail, Phone, CalendarDays, MapPin, Clock3, ArrowUpRight } from 'lucide-react';
import { WhatsAppIcon } from '@/components/whatsapp-icon';
import { FacebookIcon, InstagramIcon, YouTubeIcon, LinkedInIcon } from '@/components/social-icons';
import { GELE_CALL_URL, getContactLinks } from '@/lib/contact-links';
import { CopyButton } from '@/components/copy-button';
import { useSiteSettings } from '@/hooks/use-site-settings';
import { InquiryForm } from '@/components/inquiry-form';
import { useTrekLinks } from '@/components/trek-links';
import { ASK_LABEL, ASK_SECTION_ID } from '@/lib/cta';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export default function ContactPage() {
  const { settings, social } = useSiteSettings();
  const contactEmail = settings.email.trim();
  const heroImageUrl = settings.contactHeroImageUrl.trim();
  const officeHoursWeekdays = settings.officeHoursWeekdays || DEFAULT_OFFICE_HOURS_WEEKDAYS;
  const officeHoursWeekend = settings.officeHoursWeekend || DEFAULT_OFFICE_HOURS_WEEKEND;

  const links = getContactLinks(settings.email, social.whatsapp, settings.phone);
  // Same three options as the floating contact button, shown up front.
  const quickContacts = [
    {
      icon: WhatsAppIcon,
      tile: 'bg-[#25D366]/15 text-[#128C4A]',
      title: 'Chat on WhatsApp',
      text: 'The fastest way to get an answer.',
      cta: 'Start a chat',
      href: links.whatsappUrl,
      external: true,
      highlight: false,
    },
    {
      icon: CalendarDays,
      tile: 'bg-cta text-white',
      title: 'Book a free 15-min call',
      text: 'Talk through routes, dates and fitness with Gele. Pick a time that suits you.',
      cta: 'Choose a time',
      href: GELE_CALL_URL,
      external: true,
      highlight: true,
    },
    {
      icon: Mail,
      tile: 'bg-accent/15 text-[oklch(0.55_0.16_55)]',
      title: 'Email us',
      text: 'Best for detailed itineraries and custom quotes.',
      cta: links.email,
      href: links.emailUrl,
      external: false,
      highlight: false,
    },
  ];

  // One list of addresses: the main one first, then extras from Admin -> Site settings.
  const emailAddresses = [
    { email: contactEmail, note: 'Best for itinerary planning and custom quotes' },
    ...(settings.contactEmails || [])
      .filter((item) => item.email && item.email.toLowerCase() !== contactEmail.toLowerCase())
      .map((item) => ({ email: item.email, note: item.note || '' })),
  ].filter((item) => item.email);
  const phone = settings.phone || '+977 9843988164';
  const address = settings.address || 'Kathmandu, Nepal';
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  const socialLinks = [
    {
      Icon: FacebookIcon,
      href: social.facebook,
      label: 'Facebook',
      className: 'text-[#1877F2] bg-[#1877F2]/10 hover:bg-[#1877F2]/20',
    },
    {
      Icon: InstagramIcon,
      href: social.instagram,
      label: 'Instagram',
      className: 'text-[#E1306C] bg-[#E1306C]/10 hover:bg-[#E1306C]/20',
    },
    {
      Icon: WhatsAppIcon,
      href: social.whatsapp,
      label: 'WhatsApp',
      className: 'text-[#25D366] bg-[#25D366]/10 hover:bg-[#25D366]/20',
    },
    {
      Icon: YouTubeIcon,
      href: social.youtube,
      label: 'YouTube',
      className: 'text-[#FF0000] bg-[#FF0000]/10 hover:bg-[#FF0000]/20',
    },
    {
      Icon: LinkedInIcon,
      href: social.linkedin,
      label: 'LinkedIn',
      className: 'text-[#0A66C2] bg-[#0A66C2]/10 hover:bg-[#0A66C2]/20',
    },
  ].filter((link) => link.href);

  // ?trek=<slug> from an "Ask Gele about this trek" link fills in the trek.
  const trekLinks = useTrekLinks();
  const trekOptions = trekLinks.map((link) => ({ title: link.title, slug: link.href.replace(/^\/trek\//, '') }));
  const [trekFromLink, setTrekFromLink] = useState('');
  useEffect(() => {
    setTrekFromLink(new URLSearchParams(window.location.search).get('trek') || '');
  }, []);

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background pt-16">
        <section className="relative overflow-hidden border-b border-border py-10 md:py-14">
          {heroImageUrl ? (
            <div className="absolute inset-0">
              <Image
                src={heroImageUrl}
                alt="Contact page hero background"
                fill
                sizes="100vw"
                preload
                fetchPriority="high"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-black/60" />
            </div>
          ) : (
            <div className="absolute inset-0 bg-white" />
          )}
          <div className="container relative z-10 mx-auto px-4 md:px-6">
            <m.div
              initial={false}
              animate="visible"
              variants={containerVariants}
              className="space-y-3 text-center"
            >
              <m.h1 variants={itemVariants} className={heroImageUrl ? "text-4xl md:text-5xl font-light text-white text-balance" : "text-4xl md:text-5xl font-light text-foreground text-balance"}>
                Contact us
              </m.h1>
            </m.div>
          </div>
        </section>

        <section className="pt-10 md:pt-14" aria-labelledby="quick-contact-heading">
          <div className="container mx-auto px-4 md:px-6">
            <h2 id="quick-contact-heading" className="text-center text-lg font-medium text-foreground md:text-xl">Choose how you&apos;d like to reach us</h2>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              {quickContacts.map(({ icon: Icon, tile, title, text, cta, href, external, highlight }) => (
                <div key={title} className="relative">
                <a
                  href={href}
                  {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  aria-label={href.startsWith('mailto:') ? `${title}: ${links.email}` : undefined}
                  className={`group relative flex h-full flex-col rounded-2xl border bg-card p-5 transition-colors   focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none  ${highlight ? 'border-primary shadow-md ring-1 ring-primary/20' : 'border-border shadow-sm'}`}
                >
                  {highlight && (
                    <span className="absolute -top-2.5 right-4 rounded-lg bg-amber-700 px-2.5 py-0.5 text-[11px] font-semibold text-white">Free</span>
                  )}
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tile}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="mt-4 text-base font-semibold text-foreground">{title}</span>
                  <span className="mt-1 flex-1 text-sm text-muted-foreground">{text}</span>
                  <span className="mt-4 inline-flex items-center gap-1 break-all text-sm font-semibold text-primary">
                    {cta}
                    <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform" aria-hidden="true" />
                  </span>
                </a>
                {/* Copy sits beside the link (a button can't be inside a link). */}
                {href.startsWith('mailto:') && <CopyButton value={links.email} className="absolute right-4 top-5" />}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-10 md:py-14">
          <div className="container mx-auto px-4 md:px-6">
            <m.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={containerVariants}
              className="grid grid-cols-1 lg:grid-cols-5 gap-8"
            >
              <m.div variants={itemVariants} className="lg:col-span-3">
                {/* The site's one inquiry form; "Ask Gele" buttons link here (#ask), with ?trek= filled in. */}
                <section id={ASK_SECTION_ID} aria-labelledby="ask-heading" className="scroll-mt-24 rounded-2xl border border-brand-line bg-white p-6 md:p-8">
                  <h2 id="ask-heading" className="text-2xl font-light text-brand-navy md:text-3xl">{ASK_LABEL}</h2>
                  <p className="mb-6 mt-2 max-w-[56ch] text-brand-ink-2">
                    Tell Gele your dates and fitness, and he’ll suggest the trek that fits. Usually replies within a few hours, Nepal time. Nothing to pay until you decide.
                  </p>
                  <InquiryForm treks={trekOptions} initialTrekSlug={trekFromLink} source="Contact page: Ask Gele" />
                  <p className="mt-6 text-xs leading-relaxed text-brand-ink-3">
                    We use your details only to reply to your inquiry and won’t share them without your consent.{' '}
                    <Link href="/privacy-policy" className="text-brand-orange-ink underline underline-offset-2">
                      Privacy policy
                    </Link>
                    .
                  </p>
                </section>
              </m.div>

              <m.div variants={itemVariants} className="lg:col-span-2">
                <section aria-labelledby="contact-details-heading" className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                  <div className="p-6">
                    <h2 id="contact-details-heading" className="text-lg font-medium text-foreground">Contact details</h2>
                    <dl className="mt-2 divide-y divide-border">
                      <div className="relative min-w-0 py-4 pl-7">
                          <dt className="text-xs font-semibold text-muted-foreground">
                          <Mail className="absolute left-0 top-[1.125rem] h-4 w-4 text-primary" aria-hidden="true" />
                          Email</dt>
                          <dd className="mt-1.5 space-y-2.5">
                            {emailAddresses.map((item) => (
                              <div key={item.email}>
                                <div className="flex items-center gap-1">
                                  <a href={`mailto:${item.email}`} className="inline-flex min-h-11 min-w-0 items-center break-words font-medium text-foreground hover:text-primary sm:min-h-0">
                                    {/* Long addresses wrap at the @, not mid-word. */}
                                    {item.email.split('@')[0]}
                                    <wbr />@{item.email.split('@').slice(1).join('@')}
                                  </a>
                                  <CopyButton value={item.email} iconOnly className="border-0 bg-transparent px-1.5" />
                                </div>
                                {item.note ? <p className="text-sm text-muted-foreground">{item.note}</p> : null}
                              </div>
                            ))}
                          </dd>
                      </div>
                      <div className="relative min-w-0 py-4 pl-7">
                          <dt className="text-xs font-semibold text-muted-foreground">
                          <Phone className="absolute left-0 top-[1.125rem] h-4 w-4 text-primary" aria-hidden="true" />
                          Phone and WhatsApp</dt>
                          <dd className="mt-1.5">
                            <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="inline-flex min-h-11 items-center font-medium text-foreground hover:text-primary sm:min-h-0">{phone}</a>
                          </dd>
                      </div>
                      <div className="relative min-w-0 py-4 pl-7">
                          <dt className="text-xs font-semibold text-muted-foreground">
                          <Clock3 className="absolute left-0 top-[1.125rem] h-4 w-4 text-primary" aria-hidden="true" />
                          Office hours (Nepal time)</dt>
                          <dd className="mt-1.5 text-sm text-foreground">
                            <p>{officeHoursWeekdays}</p>
                            <p>{officeHoursWeekend}</p>
                          </dd>
                      </div>
                      <div className="relative min-w-0 py-4 pl-7">
                          <dt className="text-xs font-semibold text-muted-foreground">
                          <MapPin className="absolute left-0 top-[1.125rem] h-4 w-4 text-primary" aria-hidden="true" />
                          Office</dt>
                          <dd className="mt-1.5">
                            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium text-foreground hover:text-primary sm:min-h-0">{address}</a>
                            <p className="text-sm text-muted-foreground">Visits by appointment</p>
                          </dd>
                      </div>
                    </dl>
                    {socialLinks.length > 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                        <p className="text-xs font-semibold text-muted-foreground">Follow us</p>
                        <div className="flex items-center gap-2">
                          {socialLinks.map(({ Icon, href, label, className }) => (
                            <a
                              key={label}
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={label}
                              className={`flex h-11 w-11 items-center justify-center rounded-lg transition-colors sm:h-9 sm:w-9 ${className}`}
                            >
                              <Icon className="h-4 w-4" />
                            </a>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                  <div className="border-t border-border">
                    <ConsentGate label="Office map" loadLabel="Load map" externalUrl={mapsUrl} externalLabel="Open in Google Maps" className="min-h-[240px] rounded-none border-0">
                      <iframe
                        title="Office map"
                        src={settings.mapEmbedUrl || 'https://maps.google.com/maps?q=Kathmandu%2C%20Nepal&t=&z=12&ie=UTF8&iwloc=&output=embed'}
                        className="h-[240px] w-full border-0"
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </ConsentGate>
                  </div>
                </section>
              </m.div>
            </m.div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
