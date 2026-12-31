'use client';

import { applyOfferToTier } from '@/lib/trek-offer'
import type { SiteReviews, UiBlogPost } from '@/lib/api';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSiteSettings } from '@/hooks/use-site-settings'
import { toast } from 'sonner'
import { getAdminSettings } from '@/lib/api'
import { Toaster } from '@/components/ui/sonner'
import { FAQAccordion } from '@/components/faq-accordion';
import { Alt } from '@/components/altitude';
import { cn } from '@/lib/utils';
import { InquiryForm, type InquiryPrefill } from '@/components/inquiry-form';
import {
  ASK_SECTION_ID,
  ASK_TREK_LABEL,
  BUTTON_PRIMARY,
  BUTTON_QUIET,
  BUTTON_QUIET_ON_PHOTO,
  CALL_LABEL,
  CALL_URL,
} from '@/lib/cta';
import { addCalendarDays, formatDepartureRange, getDepartureRanges, type DepartureStatus } from '@/lib/trek-availability';
import { buildItineraryRows } from '@/lib/trek-itinerary';
import { GoogleReviewsCarousel } from '@/components/google-reviews-carousel';
import type { Trek } from '@/lib/data';
import { TrekItinerary } from '@/components/trek-itinerary';
import { renderTrekDescription } from '@/lib/trek-markdown';
import { getTrekFAQBySlug } from '@/lib/faq-data';

/** Gele, as entered in Admin > About > Team. */
export type TrekGuide = { name: string; imageUrl?: string }

interface TrekDetailClientProps {
  trek: Trek;
  reviews?: SiteReviews | null;
  /** Blog posts for the "Related guides" block (chosen in the trek editor or matched automatically). */
  relatedGuides?: UiBlogPost[];
  guide?: TrekGuide | null;
}

/** Bookings close this many days before a departure (see the Terms). */
const BOOKING_LEAD_DAYS = 30
const DEPARTURES_SHOWN = 8

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'cost', label: 'Cost and dates' },
  { id: 'reviews', label: 'Reviews' },
  { id: ASK_SECTION_ID, label: 'Ask Gele' },
] as const

const STATUS_LABEL: Record<DepartureStatus, string> = {
  available: 'Open',
  limited: 'Few places left',
  booked: 'Full',
}

const usd = (value: number) => `US$${value.toLocaleString('en-US')}`

type FormattedTextBlock =
  | { type: "paragraph"; text: string }
  | { type: "ul" | "ol"; items: string[] }

const unorderedListPattern = /^[-*•]\s+(.+)$/
const orderedListPattern = /^\d+[.)]\s+(.+)$/

function getFormattedTextBlocks(value: string): FormattedTextBlock[] {
  const blocks: FormattedTextBlock[] = []
  value.split("\n").forEach((rawLine) => {
    const line = rawLine.trim()
    if (!line) return
    const unorderedMatch = line.match(unorderedListPattern)
    const orderedMatch = line.match(orderedListPattern)
    const previous = blocks[blocks.length - 1]

    if (unorderedMatch || orderedMatch) {
      const type = unorderedMatch ? 'ul' : 'ol'
      const item = (unorderedMatch ?? orderedMatch)![1].trim()
      if (previous?.type === type) previous.items.push(item)
      else blocks.push({ type, items: [item] })
      return
    }

    if (previous?.type === "paragraph") previous.text = previous.text + " " + line
    else blocks.push({ type: "paragraph", text: line })
  })
  return blocks
}

// [text](/path) or [text](https://…) in trek text becomes a link; anything else stays plain text.
const INLINE_LINK = /\[([^\]\n]+)\]\((\/[^\s)]*|https?:\/\/[^\s)]+)\)/g
const TEXT_LINK = 'font-medium text-brand-orange-ink underline underline-offset-4 transition-colors hover:text-brand-navy'

function InlineText({ text }: { text: string }) {
  const parts: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(INLINE_LINK)) {
    const [whole, label, href] = match
    const index = match.index ?? 0
    if (index > last) parts.push(text.slice(last, index))
    parts.push(
      href.startsWith('/') ? (
        <Link key={index} href={href} className={TEXT_LINK}>{label}</Link>
      ) : (
        <a key={index} href={href} target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>{label}</a>
      )
    )
    last = index + whole.length
  }
  if (last === 0) return <>{text}</>
  if (last < text.length) parts.push(text.slice(last))
  return <>{parts}</>
}

function FormattedText({ value }: { value: string }) {
  const blocks = getFormattedTextBlocks(value)
  if (blocks.length === 0) return null
  return (
    <div className="space-y-3">
      {blocks.map((block, blockIndex) => {
        if (block.type === "paragraph") {
          return <p key={block.type + "-" + blockIndex}><InlineText text={block.text} /></p>
        }
        const ListTag = block.type
        return (
          <ListTag key={block.type + "-" + blockIndex} className={block.type === "ol" ? "list-decimal space-y-1 pl-5" : "list-disc space-y-1 pl-5"}>
            {block.items.map((item, itemIndex) => (
              <li key={item + "-" + itemIndex}><InlineText text={item} /></li>
            ))}
          </ListTag>
        )
      })}
    </div>
  )
}

/** A plain list with short dashes, as in a field notebook. */
function PlainList({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-2.5">
      {items.map((item) => (
        <li key={item} className="relative max-w-[64ch] pl-5 text-brand-ink-2 before:absolute before:left-0.5 before:top-[11px] before:h-px before:w-1.5 before:bg-brand-ink-3">
          {item}
        </li>
      ))}
    </ul>
  )
}

const SECTION = 'scroll-mt-[116px] border-b border-brand-line py-12 last:border-b-0 md:py-16'
const H2 = 'mb-6 text-[28px] font-light leading-tight tracking-[-0.01em] md:text-[32px]'
const H3 = 'mb-3 mt-8 text-base font-medium'

const tripPreparationEssential = {
  title: 'Trip preparation',
  summary: "Prepare by improving your fitness, arranging travel documents and insurance, and packing suitable trekking gear. Bring only lightweight equipment and your personal medications. Follow your guide's advice, maintain a positive mindset for a safe and enjoyable trek.",
  detail: 'Proper preparation is essential for a safe and enjoyable trek. Maintain good fitness before departure and ensure your passport, visa, travel insurance, and permits are in order. Pack clothing and equipment as recommended on the packing list. Share your itinerary and emergency contacts with family or friends, and carry some USD cash for remote areas. If you have any medical conditions, consult your doctor and inform your guide. Mountain weather can affect travel plans, so flexibility and a positive attitude are important. Respect local customs, protect the environment, and support local communities throughout your journey.',
}

const traditionalLoadCarryingEssential = {
  title: 'Traditional load-carrying in Nepal',
  summary: 'Gele Trekking supports safer alternatives to heavy head carrying and works to protect Nepalese trekking staff.',
  detail: "Gele Trekking is committed to bringing attention to the potential brain damage being caused to countless Nepalese by the common practice of carrying heavy loads on their heads, known as 'head carrying'. Gele Trekking has pledged to make this a top focus for their treks and to actively seek solutions, including having one sherpa accompany each guest and to supporting further research on this critical health concern. By choosing Gele Trekking, our guests are providing support from around the world to help protect and nurture the minds of Nepalese in Nepal.",
}

const defaultTripEssentials = [
  { title: 'Communication', summary: 'Signal gets patchy above lower villages.', detail: 'Phone reception and internet are limited in remote areas. Some teahouses offer paid WiFi, often slow. Guides carry emergency contact support for urgent situations.' },
  { title: 'Accommodation', summary: 'Twin-share rooms, pre-booked every night.', detail: 'All trek nights are arranged in advance, usually in twin-share teahouse rooms. Room standards can vary in remote settlements and at higher elevation.' },
  { title: 'Toilet and shower', summary: 'Facilities vary by teahouse.', detail: 'Facilities range from comfortable to basic depending on the village. Bring personal toiletries, quick-dry towel, and small cash for paid hot showers where available.' },
  { title: 'Food and drink', summary: 'Local dishes, prices rise with altitude.', detail: 'Menus usually include rice, noodles, potatoes, soups, hot drinks, and some international options. Bottled water and snacks become more expensive as supplies move higher.' },
  tripPreparationEssential,
  traditionalLoadCarryingEssential,
]

function getTripEssentials(trek: Trek) {
  const source = trek.tripEssentials && trek.tripEssentials.length > 0 ? trek.tripEssentials : defaultTripEssentials
  const key = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  const isPreparation = (item: { title: string }) => key(item.title) === 'trip preparation'
  const isLoadCarrying = (item: { title: string }) => key(item.title).includes('traditional load carrying')
  const list = [
    ...source,
    ...(source.some(isPreparation) ? [] : [tripPreparationEssential]),
    ...(source.some(isLoadCarrying) ? [] : [traditionalLoadCarryingEssential]),
  ]
  // Load-carrying always follows trip preparation.
  const loadIndex = list.findIndex(isLoadCarrying)
  const [loadItem] = list.splice(loadIndex, 1)
  list.splice(list.findIndex(isPreparation) + 1, 0, loadItem)
  return list.filter((item) => !item.title.toLowerCase().includes('tip'))
}

export default function TrekDetailClient({
  trek,
  reviews = null,
  relatedGuides = [],
  guide = null,
}: TrekDetailClientProps) {
  const descriptionHtml = useMemo(() => renderTrekDescription(trek.fullDescription), [trek.fullDescription]);
  const itineraryRows = useMemo(() => buildItineraryRows(trek.itinerary), [trek.itinerary]);
  const [downloadingItinerary, setDownloadingItinerary] = useState(false);
  const [inquiryPrefill, setInquiryPrefill] = useState<InquiryPrefill | null>(null);
  const [showAllDepartures, setShowAllDepartures] = useState(false);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('overview');
  const tabsRef = useRef<HTMLDivElement | null>(null);
  const { settings, social } = useSiteSettings()

  const fallbackFaqs = getTrekFAQBySlug(trek.slug)?.faqs || []
  const trekFaqs = trek.faqs && trek.faqs.length > 0 ? trek.faqs : fallbackFaqs
  const offerPrices = { percent: trek.offerDiscountPercent, originalPrice: trek.originalPrice, salePrice: trek.price }
  const pricingTiers: { name: string; priceUsd: number; wasPriceUsd?: number; includes: string[] }[] =
    trek.pricingTiers && trek.pricingTiers.length > 0
      ? trek.pricingTiers.map((tier) => {
          const offer = applyOfferToTier(tier.priceUsd, offerPrices)
          return { ...tier, priceUsd: offer.price, wasPriceUsd: offer.wasPrice }
        })
      : [{ name: 'Economic', priceUsd: trek.price, wasPriceUsd: trek.originalPrice, includes: trek.includes || [] }]
  // Cheapest first, so the first choice matches "From".
  const orderedPricingTiers = [...pricingTiers].sort((a, b) => a.priceUsd - b.priceUsd || a.name.localeCompare(b.name))
  const [selectedTier, setSelectedTier] = useState(orderedPricingTiers[0]?.name ?? '')
  const showPackages = trek.pricingTiers !== undefined && trek.pricingTiers.length > 0
  const startingPrice = Math.min(...[trek.price, ...pricingTiers.map((tier) => tier.priceUsd)].filter((value) => value > 0)) || trek.price
  const tripEssentials = getTripEssentials(trek)
  const equipment = trek.whatToPack || []

  // Departures far enough ahead to book (bookings close 30 days before the start).
  const earliestBookable = addCalendarDays(new Date().toISOString().slice(0, 10), BOOKING_LEAD_DAYS)
  const departures = getDepartureRanges(trek.availabilityRanges || []).filter((range) => range.startDate >= earliestBookable)
  const nextDeparture = departures.find((range) => range.status !== 'booked')
  const shownDepartures = showAllDepartures ? departures : departures.slice(0, DEPARTURES_SHOWN)

  // Overnight stops: the highest night is often below the trek's highest point (a viewpoint or pass).
  const nights = itineraryRows.filter((row) => row.altitude !== undefined)
  const highestNight = nights.reduce<(typeof nights)[number] | undefined>((best, row) => (!best || row.altitude! > best.altitude! ? row : best), undefined)
  const restDays = itineraryRows.filter((row) => row.isAcclimatisation)
  const restDayCount = typeof trek.acclimatizationDays === 'number' && trek.acclimatizationDays > 0 ? trek.acclimatizationDays : restDays.length

  const facts: { label: string; value: ReactNode; text: string }[] = []
  const addFact = (label: string, value: ReactNode, text: string) => facts.push({ label, value, text })
  // "Moderate, at high altitude": the grade alone undersells routes that go above 4,000 m.
  const difficultyText = trek.difficulty ? `${trek.difficulty}${trek.maxAltitude >= 4000 ? ', at high altitude' : ''}` : ''
  if (trek.duration > 0) {
    const text = `${trek.duration} days${trek.startPoint ? `, from ${trek.startPoint}` : ''}`
    addFact('Duration', text, text)
  }
  if (difficultyText) addFact('Difficulty', difficultyText, difficultyText)
  if (trek.maxAltitude > 0) {
    addFact('Highest point', <><Alt metres={trek.maxAltitude} />{trek.maxAltitudePlace ? ` ${trek.maxAltitudePlace}` : ''}</>, `${trek.maxAltitude.toLocaleString('en-US')} m${trek.maxAltitudePlace ? ` ${trek.maxAltitudePlace}` : ''}`)
  }
  if (highestNight && highestNight.altitude! < trek.maxAltitude) {
    addFact('Highest night', <><Alt metres={highestNight.altitude!} /> {highestNight.place}</>, `${highestNight.altitude!.toLocaleString('en-US')} m ${highestNight.place}`)
  }
  if (restDayCount > 0) {
    const where = restDays.length === restDayCount ? `, ${restDays.map((row) => row.place).join(' and ')}` : ''
    const text = `${restDayCount} rest ${restDayCount === 1 ? 'day' : 'days'}${where}`
    addFact('Acclimatisation', text, text)
  }
  const walking = [trek.dailyActivityHours ? `${trek.dailyActivityHours} a day` : '', trek.tripLengthKm ? `${trek.tripLengthKm.toLocaleString('en-US')} km in total` : ''].filter(Boolean).join(', ')
  if (walking) addFact('Walking', walking, walking)
  const group = [trek.groupSize, trek.tourType].filter(Boolean).join(', ')
  if (group) addFact('Group', group, group)
  if (trek.transportation) addFact('Getting there', trek.transportation, trek.transportation)
  if (trek.bestSeason) addFact('Best months', trek.bestSeason, trek.bestSeason)
  if (trek.wifiAvailability) addFact('Wi-Fi', trek.wifiAvailability, trek.wifiAvailability)
  // The PDF summary lists difficulty on its own line.
  const pdfFacts = facts.filter((fact) => fact.label !== 'Difficulty')


  const scrollToAsk = () => {
    const node = document.getElementById(ASK_SECTION_ID)
    if (!node) return
    node.scrollIntoView({ behavior: 'smooth', block: 'start' })
    // Photos above the form can finish loading mid-scroll and push it down the page.
    window.setTimeout(() => {
      const top = node.getBoundingClientRect().top
      if (top > window.innerHeight / 2 || top < 0) node.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 1500)
  }

  const inquireAbout = (choice: InquiryPrefill) => {
    setInquiryPrefill(choice)
    scrollToAsk()
  }

  const chooseTier = (name: string) => {
    setSelectedTier(name)
    setInquiryPrefill({ packageTier: name })
  }

  // Underline the tab for the section being read.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setActiveTab(entry.target.id)),
      { rootMargin: '-40% 0px -55% 0px' }
    )
    TABS.forEach(({ id }) => {
      const node = document.getElementById(id)
      if (node) observer.observe(node)
    })
    return () => observer.disconnect()
  }, [])

  // Phones: keep the current tab in view inside the scrolling tab bar.
  useEffect(() => {
    const bar = tabsRef.current
    const tab = bar?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!bar || !tab || bar.scrollWidth <= bar.clientWidth) return
    bar.scrollTo({ left: tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' })
  }, [activeTab])

  const handleDownloadItinerary = async () => {
    if (downloadingItinerary) return
    setDownloadingItinerary(true)
    try {
      const { downloadTrekItineraryPdf } = await import('@/lib/trek-itinerary-pdf')
      // Always the current details, even if someone clicks before the page has loaded them.
      const latestSettings = await getAdminSettings().catch(() => null)
      await downloadTrekItineraryPdf({
        trek,
        settings: { ...settings, ...latestSettings },
        socialLinks: [
          { label: 'Facebook', url: social.facebook },
          { label: 'Instagram', url: social.instagram },
          { label: 'YouTube', url: social.youtube },
          { label: 'LinkedIn', url: social.linkedin },
          { label: 'WhatsApp', url: social.whatsapp },
        ].filter((item) => Boolean(item.url)),
        summary: [
          { label: 'Price', value: `From ${usd(startingPrice)} per person` },
          { label: 'Difficulty', value: difficultyText },
          ...pdfFacts.slice(0, 2).map(({ label, text }) => ({ label, value: text })),
        ],
        details: pdfFacts.slice(2).map(({ label, text }) => ({ label, value: text })),
        packages: orderedPricingTiers,
        essentials: tripEssentials,
        equipment,
        faqs: trekFaqs,
      })
    } catch {
      toast.error("We couldn't create the PDF. Please check your connection and try again.")
    } finally {
      setDownloadingItinerary(false)
    }
  };

  const nextDepartureLabel = nextDeparture ? formatDepartureRange(nextDeparture.startDate, nextDeparture.startDate) : null

  return (
    <main className="min-h-screen bg-brand-mist pb-[72px] text-brand-navy lg:pb-0">
      <Toaster position="top-center" richColors closeButton />

      {/* Hero: the decision facts, on every screen size. */}
      <section className="relative flex min-h-[440px] items-end bg-brand-navy text-white md:min-h-[560px]">
        <Image src={trek.image} alt={trek.title} fill sizes="100vw" className="object-cover object-[50%_45%]" preload fetchPriority="high" loading="eager" />
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(24,26,64,0.55)_0%,rgba(24,26,64,0.15)_40%,rgba(24,26,64,0.82)_100%)]" />
        <div className="relative mx-auto w-full max-w-[1200px] px-5 pb-10 pt-24 sm:px-8 md:pb-12">
          <p className="text-sm text-white/75">
            <Link href="/destinations" className="transition-colors hover:text-white">Treks</Link>
            {' / '}
            {trek.region === 'Other' ? 'Nepal' : trek.region === 'Kathmandu Valley' ? trek.region : `${trek.region} region`}
          </p>
          <h1 className="mt-3 max-w-4xl text-[40px] font-light leading-[1.05] tracking-[-0.025em] md:text-[64px]">{trek.title}</h1>
          <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-white/90">
            <span>From <b className="font-mono font-medium text-white tabular-nums">{usd(startingPrice)}</b></span>
            {trek.duration > 0 ? <span>{trek.duration} days</span> : null}
            {difficultyText ? <span>{difficultyText}</span> : null}
            {trek.maxAltitude > 0 ? (
              <span><Alt metres={trek.maxAltitude} className="text-sm" />{trek.maxAltitudePlace ? ` ${trek.maxAltitudePlace}` : ''}</span>
            ) : null}
            <span>
              Next departure{' '}
              {nextDepartureLabel ? <b className="font-mono font-medium text-white tabular-nums">{nextDepartureLabel}</b> : 'on request'}
            </span>
          </p>
          <div className="mt-7 hidden flex-wrap gap-3 lg:flex">
            <button type="button" onClick={scrollToAsk} className={BUTTON_PRIMARY}>{ASK_TREK_LABEL}</button>
            <a href={CALL_URL} target="_blank" rel="noopener noreferrer" className={BUTTON_QUIET_ON_PHOTO}>{CALL_LABEL}</a>
          </div>
        </div>
      </section>

      {/* Five tabs. */}
      <nav aria-label="On this page" className="sticky top-16 z-40 border-b border-brand-line bg-brand-mist">
        <div ref={tabsRef} className="relative mx-auto flex h-[52px] max-w-[1200px] gap-6 overflow-x-auto sm:gap-7 px-5 [scrollbar-width:none] sm:px-8 [&::-webkit-scrollbar]:hidden">
          {TABS.map((tab) => (
            <a
              key={tab.id}
              href={`#${tab.id}`}
              aria-current={activeTab === tab.id ? 'true' : undefined}
              className={cn(
                'flex shrink-0 items-center border-b-2 text-sm transition-colors',
                activeTab === tab.id ? 'border-brand-button text-brand-navy' : 'border-transparent text-brand-ink-2 hover:text-brand-navy'
              )}
            >
              {tab.label}
            </a>
          ))}
        </div>
      </nav>

      <div className="mx-auto grid max-w-[1200px] items-start gap-16 px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <section id="overview" className={SECTION}>
            <h2 className={H2}>Overview</h2>
            {facts.length > 0 ? (
              <dl className="grid border-t border-brand-line md:grid-cols-2">
                {facts.map((fact) => (
                  <div key={fact.label} className="grid grid-cols-[120px_1fr] gap-3 border-b border-brand-line py-3.5 md:grid-cols-[140px_1fr] md:odd:pr-6">
                    <dt className="text-sm text-brand-ink-3">{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {trek.highlights.length > 0 ? (
              <>
                <h3 className={H3}>Highlights</h3>
                <PlainList items={trek.highlights} />
              </>
            ) : null}

            {/* Gele, where the decision happens. */}
            <div className="mt-10 grid grid-cols-[56px_1fr] items-center gap-5 rounded-xl border border-brand-line bg-white p-5 md:grid-cols-[72px_1fr_auto]">
              {guide?.imageUrl ? (
                <Image src={guide.imageUrl} alt={guide.name} width={144} height={144} className="h-14 w-14 rounded-lg object-cover md:h-[72px] md:w-[72px]" />
              ) : (
                <span aria-hidden="true" className="h-14 w-14 rounded-lg bg-brand-raised md:h-[72px] md:w-[72px]" />
              )}
              <p className="text-sm text-brand-ink-2">
                <b className="block text-[15px] font-medium text-brand-navy">Planned, and usually led, by {guide?.name || 'Gele Bishokarma'}</b>
                Porter from 1998, trek leader since 2004. Ask him anything about this route before you decide.
              </p>
              <a href={CALL_URL} target="_blank" rel="noopener noreferrer" className={cn(BUTTON_QUIET, 'col-span-2 h-11 text-sm md:col-span-1 md:h-9 md:rounded-lg md:px-3.5')}>
                {CALL_LABEL}
              </a>
            </div>

            <h3 className={H3}>About the trek</h3>
            {/* Markdown (subheadings, lists, links); rendered on the server so search engines get the full text. */}
            {/* On phones the text starts shortened (still all in the HTML) to keep the page short; "Read more" opens it. */}
            <div className={cn('relative', !descriptionOpen && 'max-md:max-h-[26rem] max-md:overflow-hidden')}>
              <div id="trek-description" className="markdown-content trek-description" dangerouslySetInnerHTML={{ __html: descriptionHtml }} />
              {!descriptionOpen ? <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-brand-mist to-transparent md:hidden" /> : null}
            </div>
            <button
              type="button"
              onClick={() => setDescriptionOpen((open) => !open)}
              aria-expanded={descriptionOpen}
              aria-controls="trek-description"
              className="mt-2 inline-flex min-h-11 items-center font-medium text-brand-orange-ink underline underline-offset-4 transition-colors hover:text-brand-navy md:hidden"
            >
              {descriptionOpen ? 'Show less' : 'Read more about this trek'}
            </button>

            {tripEssentials.length > 0 ? (
              <>
                <h3 className={H3}>Good to know</h3>
                <div className="border-t border-brand-line">
                  {tripEssentials.map((item) => (
                    <details key={item.title} className="group border-b border-brand-line">
                      <summary className="relative flex min-h-12 cursor-pointer list-none flex-col justify-center py-3 pr-8 [&::-webkit-details-marker]:hidden">
                        <span className="font-medium">{item.title}</span>
                        {item.summary ? <span className="text-sm text-brand-ink-3 max-md:hidden max-md:group-open:block">{item.summary}</span> : null}
                        <span aria-hidden="true" className="absolute right-1 top-1/2 -translate-y-1/2 font-mono text-xl text-brand-ink-3 transition-transform group-open:rotate-45">+</span>
                      </summary>
                      {item.detail ? <p className="max-w-[64ch] pb-5 text-brand-ink-2">{item.detail}</p> : null}
                    </details>
                  ))}
                </div>
              </>
            ) : null}

            {trek.gallery.length > 0 ? (
              <>
                <h3 className={H3}>Photos</h3>
                {/* Phones: one sideways row of photos; larger screens: a grid. */}
                <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 md:grid md:grid-cols-3 md:overflow-visible [&::-webkit-scrollbar]:hidden">
                  {trek.gallery.slice(0, 6).map((img, idx) => (
                    <div key={`${img}-${idx}`} className="relative aspect-[4/3] w-[72%] shrink-0 snap-start overflow-hidden rounded-xl bg-brand-raised sm:w-[45%] md:w-auto">
                      <Image
                        src={img}
                        alt={trek.galleryAlts?.[idx]?.trim() || `${trek.title} gallery ${idx + 1}`}
                        fill
                        sizes="(max-width: 639px) 72vw, (max-width: 767px) 45vw, (max-width: 1023px) 30vw, 250px"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
                <p className="mt-4"><Link href={`/gallery?trek=${trek.slug}`} className={TEXT_LINK}>More photos</Link></p>
              </>
            ) : null}
          </section>

          <section id="itinerary" className={SECTION}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6">
              <h2 className={H2}>Itinerary</h2>
              <button type="button" onClick={handleDownloadItinerary} disabled={downloadingItinerary} className={cn(TEXT_LINK, 'min-h-11 text-sm disabled:opacity-60')}>
                {downloadingItinerary ? 'Preparing the PDF…' : 'Download itinerary (PDF)'}
              </button>
            </div>
            <TrekItinerary
              days={trek.itinerary}
              maxAltitude={trek.maxAltitude}
              maxAltitudePlace={trek.maxAltitudePlace}
              renderText={(value) => <FormattedText value={value} />}
            />
            {trek.mapImageUrl ? (
              <>
                <h3 className={H3}>Route map</h3>
                <img
                  src={trek.mapImageUrl}
                  alt={trek.title + " route map"}
                  className="h-auto max-h-[720px] w-full rounded-xl border border-brand-line bg-white object-contain"
                  loading="lazy"
                />
              </>
            ) : null}
          </section>

          <section id="cost" className={SECTION}>
            <h2 className={H2}>Cost and dates</h2>

            {showPackages ? (
              <div className="mb-10 grid gap-10 md:grid-cols-2">
                {orderedPricingTiers.map((tier) => (
                  <div key={tier.name}>
                    <h3 className="mb-1 text-base font-medium">{tier.name}</h3>
                    <p className="mb-4 text-brand-ink-2">
                      <span className="font-mono font-medium text-brand-navy tabular-nums">{usd(tier.priceUsd)}</span>
                      {tier.wasPriceUsd ? <s className="ml-2 font-mono text-sm tabular-nums text-brand-ink-3">{usd(tier.wasPriceUsd)}</s> : null}
                      {' '}per person
                    </p>
                    {tier.includes.length > 0 ? <PlainList items={tier.includes} /> : <p className="text-brand-ink-3">Details confirmed by our team.</p>}
                    <button type="button" onClick={() => inquireAbout({ packageTier: tier.name })} className={cn(BUTTON_QUIET, 'mt-5 h-11 text-sm md:h-9 md:rounded-lg md:px-3.5')}>
                      Ask about {tier.name}
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="grid gap-10 md:grid-cols-2">
              {trek.includes.length > 0 ? (
                <div>
                  <h3 className="mb-3 text-base font-medium">Included</h3>
                  <PlainList items={trek.includes} />
                </div>
              ) : null}
              {trek.excludes.length > 0 ? (
                <div>
                  <h3 className="mb-3 text-base font-medium">Not included</h3>
                  <PlainList items={trek.excludes} />
                </div>
              ) : null}
            </div>

            <h3 className={H3}>Departures</h3>
            {departures.length > 0 ? (
              <>
                <ul className="border-t border-brand-line">
                  {shownDepartures.map((range) => (
                    <li key={`${range.startDate}-${range.endDate}`} className="grid min-h-[52px] grid-cols-[1fr_auto_auto] items-center gap-4 border-b border-brand-line py-1.5">
                      <span className="font-mono text-[15px] tabular-nums">{formatDepartureRange(range.startDate, range.endDate)}</span>
                      <span className={cn('text-[13px]', range.status === 'booked' ? 'text-brand-ink-3' : 'text-brand-green')}>{STATUS_LABEL[range.status]}</span>
                      {range.status === 'booked' ? (
                        <span className="w-[72px]" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => inquireAbout({ departure: formatDepartureRange(range.startDate, range.endDate) })}
                          aria-label={`Ask about ${formatDepartureRange(range.startDate, range.endDate)}`}
                          className={cn(BUTTON_QUIET, 'h-11 w-[72px] px-0 text-sm md:h-9 md:rounded-lg')}
                        >
                          Ask
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {departures.length > DEPARTURES_SHOWN ? (
                  <button type="button" onClick={() => setShowAllDepartures((value) => !value)} className={cn(TEXT_LINK, 'mt-2 min-h-11 text-sm')}>
                    {showAllDepartures ? 'Show fewer dates' : `Show all ${departures.length} departures`}
                  </button>
                ) : null}
              </>
            ) : (
              <p className="text-brand-ink-2">
                Dates for this trek are arranged on request.{' '}
                <button type="button" onClick={scrollToAsk} className={TEXT_LINK}>Ask Gele for your dates</button>
              </p>
            )}
            <p className="mt-4 text-sm text-brand-ink-2">
              A 15–20% deposit confirms your place. Pay the rest by bank transfer before the trek or in cash on arrival.{' '}
              <Link href="/terms" className={TEXT_LINK}>Payment terms</Link>
            </p>

            <h3 className={H3}>What to pack</h3>
            {equipment.length > 0 ? (
              <ul className="columns-2 gap-x-4 sm:gap-x-10">
                {equipment.map((item) => (
                  <li key={item} className="relative break-inside-avoid border-b border-brand-line py-2 pl-7 text-[15px] text-brand-ink-2 sm:text-base before:absolute before:left-0 before:top-3 before:h-3.5 before:w-3.5 before:rounded before:border before:border-brand-line-2">
                    {item}
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              <Link href="/guides/gear-and-equipment" className={TEXT_LINK}>Full Nepal packing list</Link>
              <Link href="/packing-list" className={TEXT_LINK}>Free printable checklist</Link>
            </p>
          </section>

          <section id="reviews" className={SECTION}>
            <h2 className={H2}>What trekkers say</h2>
            <GoogleReviewsCarousel data={reviews} trekTitle={trek.title} />
          </section>

          {trekFaqs.length > 0 ? (
            <section id="faq" className={SECTION}>
              <h2 className={H2}>Questions</h2>
              <FAQAccordion faqs={trekFaqs} />
            </section>
          ) : null}

          {relatedGuides.length > 0 ? (
            <section id="guides" className={SECTION}>
              <h2 className={H2}>Trek guides</h2>
              <ul className="border-t border-brand-line">
                {relatedGuides.map((post) => (
                  <li key={post.id} className="border-b border-brand-line">
                    <Link href={`/blog/${post.slug}`} className="flex min-h-12 items-baseline justify-between gap-4 py-3 transition-colors hover:text-brand-orange-ink">
                      <span className="font-medium">{post.title}</span>
                      <span className="shrink-0 text-[13px] text-brand-ink-3">{post.readTime} read</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section id={ASK_SECTION_ID} className={SECTION}>
            <h2 className={cn(H2, 'mb-2')}>{ASK_TREK_LABEL}</h2>
            <p className="mb-6 max-w-[56ch] text-brand-ink-2">Usually replies within a few hours, Nepal time. Nothing to pay until you decide.</p>
            <InquiryForm trek={trek} prefill={inquiryPrefill} />
          </section>
        </div>

        {/* Desktop: price, package and the main button, always beside the page. */}
        <aside aria-label="Price and dates" className="sticky top-32 mt-16 hidden rounded-2xl border border-brand-line bg-white p-6 lg:block">
          <p className="text-sm text-brand-ink-3">From</p>
          <p className="mt-1 font-mono text-[32px] font-medium leading-none tabular-nums">{usd(startingPrice)}</p>
          <p className="mt-1 text-sm text-brand-ink-3">per person{trek.duration > 0 ? `, ${trek.duration} days` : ''}</p>
          {trek.offerDiscountPercent ? (
            <p className="mt-3 inline-block rounded bg-brand-yellow px-2 py-0.5 text-[13px] text-brand-navy">Save {trek.offerDiscountPercent}% on this trek</p>
          ) : null}
          {orderedPricingTiers.length > 1 ? (
            <div role="radiogroup" aria-label="Package" className="my-5 grid gap-2">
              {orderedPricingTiers.map((tier) => (
                <label
                  key={tier.name}
                  className="grid min-h-12 cursor-pointer grid-cols-[18px_1fr_auto] items-center gap-2.5 rounded-lg border border-brand-line-2 px-3 transition-colors has-[:checked]:border-brand-navy has-[:checked]:bg-brand-mist"
                >
                  <input type="radio" name="trek-package" checked={selectedTier === tier.name} onChange={() => chooseTier(tier.name)} className="accent-brand-navy" />
                  <span>{tier.name}</span>
                  <span className="font-mono text-sm tabular-nums">{usd(tier.priceUsd)}</span>
                </label>
              ))}
            </div>
          ) : (
            <div className="my-5" />
          )}
          <p className="border-t border-brand-line pt-4 text-sm text-brand-ink-2">
            {nextDeparture ? (
              <>
                Next departure <span className="font-mono text-brand-navy tabular-nums">{formatDepartureRange(nextDeparture.startDate, nextDeparture.endDate)}</span>,{' '}
                {STATUS_LABEL[nextDeparture.status].toLowerCase()}
              </>
            ) : (
              'Dates on request'
            )}
          </p>
          <button
            type="button"
            onClick={() => inquireAbout(orderedPricingTiers.length > 1 ? { packageTier: selectedTier } : {})}
            className={cn(BUTTON_PRIMARY, 'mt-4 w-full')}
          >
            {ASK_TREK_LABEL}
          </button>
          <p className="mt-3 text-center text-[13px] text-brand-ink-3">
            15–20% deposit to confirm ·{' '}
            <a href={CALL_URL} target="_blank" rel="noopener noreferrer" className="text-brand-orange-ink transition-colors hover:text-brand-navy">or book a free call</a>
          </p>
        </aside>
      </div>

      {/* Phones and tablets: price and the main button, always in reach (the trek page has no WhatsApp button). */}
      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-brand-line bg-white lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="flex h-[72px] items-center justify-between gap-3 px-4">
          <div className="leading-tight">
            <div className="text-xs text-brand-ink-3">From</div>
            <div className="font-mono text-[17px] font-medium tabular-nums">{usd(startingPrice)}</div>
          </div>
          <button type="button" onClick={scrollToAsk} className={cn(BUTTON_PRIMARY, 'h-11 px-4 text-sm')}>{ASK_TREK_LABEL}</button>
        </div>
      </div>
    </main>
  );
}
