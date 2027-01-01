'use client';

import { applyOfferToTier } from '@/lib/trek-offer'
import type { SiteReviews, UiBlogPost } from '@/lib/api';
import { useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  Backpack,
  BedDouble,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardCheck,
  Clock,
  FileCheck2,
  Gauge,
  Info,
  Minus,
  Mountain,
  Percent,
  Plane,
  ShieldPlus,
  ShowerHead,
  Soup,
  Sun,
  Users,
  Wifi,
} from 'lucide-react'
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
  bookHref,
} from '@/lib/cta';
import { addCalendarDays, departureStatusLabel, formatDepartureRange, getDepartureRanges, type DepartureRange, type DepartureStatus } from '@/lib/trek-availability';
import { buildItineraryRows, samePlace } from '@/lib/trek-itinerary';
import { bestSeasonText, seasonTag } from '@/lib/best-months';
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

// Labels come from departureStatusLabel ("Guaranteed", "2 spots left", "Open", "Full").
const STATUS_TEXT: Record<DepartureStatus, string> = {
  guaranteed: 'font-medium text-brand-green-mid',
  available: 'text-brand-green-mid',
  limited: 'text-brand-orange-ink',
  booked: 'text-brand-ink-3',
}

const DIFFICULTY_LEVELS = ['Easy', 'Moderate', 'Challenging', 'Hard'] as const
const MONTH_LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

const usd = (value: number) => `US$\u00A0${value.toLocaleString('en-US')}`

type FormattedTextBlock =
  | { type: "paragraph"; text: string }
  | { type: "ul" | "ol"; items: string[] }

/** A package's admin text as short rows: one sentence each, with an icon picked from its words. */
function packageFacts(includes: string[]) {
  return includes
    .flatMap((text) => text.split(/(?<=[.!?])\s+(?=[A-Z])/))
    .map((sentence) => sentence.trim().replace(/\.$/, ''))
    .filter(Boolean)
    .map((text) => {
      const icon = /flight|lukla|airport/i.test(text)
        ? Plane
        : /altitude|higher up|higher/i.test(text)
          ? Mountain
          : /\d+\s*%/.test(text)
            ? Percent
            : /room|accommodation|hotel|teahouse|lodge/i.test(text)
              ? BedDouble
              : /toilet|shower|bath/i.test(text)
                ? ShowerHead
                : Check
      return { text, icon }
    })
}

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

/** Included / not included: a green tick or a grey dash before each line. */
function MarkedList({ items, included }: { items: string[]; included: boolean }) {
  const Icon = included ? Check : Minus
  return (
    <ul className="grid gap-2.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-[15px] leading-[23px] text-brand-ink-2">
          <Icon aria-hidden="true" strokeWidth={1.75} className={cn('mt-[3px] h-[18px] w-[18px] shrink-0', included ? 'text-brand-green-mid' : 'text-brand-ink-3')} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

// Navbar (64px) + tabs (52px) stay on screen above each section.
const SECTION = 'scroll-mt-[124px] border-b border-brand-line py-10 last:border-b-0 md:py-14'
const H2 = 'mb-5 text-[28px] font-light leading-[1.15] tracking-[-0.01em] md:text-[34px]'
const H3 = 'mb-3 mt-8 text-[17px] font-medium'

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

type Icon = ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' }>

/** An icon for a "Before you go" card, picked from its title. */
function essentialIcon(title: string): Icon {
  const t = title.toLowerCase()
  if (/accommodation|sleep|room|lodge|teahouse/.test(t)) return BedDouble
  if (/food|meal|drink/.test(t)) return Soup
  if (/toilet|shower|bath/.test(t)) return ShowerHead
  if (/communication|wi-?fi|internet|phone|signal/.test(t)) return Wifi
  if (/permit/.test(t)) return FileCheck2
  if (/insurance|safety|health/.test(t)) return ShieldPlus
  if (/preparation|fitness|training/.test(t)) return ClipboardCheck
  if (/load|porter|carry/.test(t)) return Backpack
  if (/transport|getting there|flight/.test(t)) return Plane
  return Info
}

/** "5-9 hours" → { value: "5–9", rest: "hours" }; text without a leading number stays whole. */
function splitFigure(text: string) {
  const match = text.trim().match(/^(\d[\d,.]*(?:\s*(?:-|–|to)\s*\d[\d,.]*)?)\s*(.*)$/i)
  if (!match) return null
  return { value: match[1].replace(/\s*(?:-|–|to)\s*/i, '–'), rest: match[2].trim() }
}

/** Season heading for a departure: "Spring 2027", "Winter 2027–28". */
function seasonOf(date: string) {
  const year = Number(date.slice(0, 4))
  const month = Number(date.slice(5, 7))
  if (month >= 3 && month <= 5) return { name: `Spring ${year}`, months: 'Mar–May' }
  if (month >= 6 && month <= 8) return { name: `Summer ${year}`, months: 'Jun–Aug' }
  if (month >= 9 && month <= 11) return { name: `Autumn ${year}`, months: 'Sept–Nov' }
  const first = month === 12 ? year : year - 1
  return { name: `Winter ${first}–${String((first + 1) % 100).padStart(2, '0')}`, months: 'Dec–Feb' }
}

/** "14–26 Mar" inside a season heading that already gives the year. */
function chipLabel(range: DepartureRange) {
  const full = formatDepartureRange(range.startDate, range.endDate)
  return range.startDate.slice(0, 4) === range.endDate.slice(0, 4) ? full.replace(/ \d{4}$/, '') : full
}

type Kpi = { label: string; icon: Icon; value: ReactNode; word?: boolean; below?: ReactNode }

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
  /** Departure start date chosen in "Cost and dates" (YYYY-MM-DD); passed to the pre-booking form. */
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  /** Set once the visitor picks a package; until then the booking link carries no package. */
  const [tierChosen, setTierChosen] = useState(false);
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
  // Comfort first, then Economic, then any other package (dearest first).
  const tierRank = (name: string) => ({ comfort: 0, economic: 1 })[name.trim().toLowerCase()] ?? 2
  const orderedPricingTiers = [...pricingTiers].sort(
    (a, b) => tierRank(a.name) - tierRank(b.name) || b.priceUsd - a.priceUsd || a.name.localeCompare(b.name)
  )
  const cheapestTier = [...pricingTiers].sort((a, b) => a.priceUsd - b.priceUsd)[0]
  const [selectedTier, setSelectedTier] = useState(orderedPricingTiers[0]?.name ?? '')
  const showPackages = trek.pricingTiers !== undefined && trek.pricingTiers.length > 0
  const panelTier = orderedPricingTiers.find((tier) => tier.name === selectedTier) ?? orderedPricingTiers[0]
  const panelFacts = showPackages && panelTier ? packageFacts(panelTier.includes) : []
  const startingPrice = Math.min(...[trek.price, ...pricingTiers.map((tier) => tier.priceUsd)].filter((value) => value > 0)) || trek.price
  const startingWasPrice = cheapestTier?.wasPriceUsd
  // The headline price (header, phone bar, side panel) is the chosen package's: Comfort until the visitor picks another.
  const headlineTier = showPackages ? panelTier : undefined
  const headlinePrice = headlineTier?.priceUsd ?? startingPrice
  const headlineWasPrice = headlineTier ? headlineTier.wasPriceUsd : startingWasPrice
  const headlineLabel = headlineTier ? `${headlineTier.name} package` : 'From'
  const tripEssentials = getTripEssentials(trek)
  const equipment = trek.whatToPack || []
  // The admin's short summary (Admin > Treks); the description's first sentence would repeat at the top of the Overview.
  const heroSummary = trek.shortSummary || ''

  // Departures far enough ahead to book (bookings close 30 days before the start).
  const earliestBookable = addCalendarDays(new Date().toISOString().slice(0, 10), BOOKING_LEAD_DAYS)
  const departures = getDepartureRanges(trek.availabilityRanges || []).filter((range) => range.startDate >= earliestBookable)
  const nextDeparture = departures.find((range) => range.status !== 'booked')
  const shownDepartures = showAllDepartures ? departures : departures.slice(0, DEPARTURES_SHOWN)
  const departureSeasons = shownDepartures.reduce<{ name: string; months: string; ranges: DepartureRange[] }[]>((groups, range) => {
    const season = seasonOf(range.startDate)
    const last = groups[groups.length - 1]
    if (last?.name === season.name) last.ranges.push(range)
    else groups.push({ ...season, ranges: [range] })
    return groups
  }, [])

  // Overnight stops: the highest night is often below the trek's highest point (a viewpoint or pass).
  const nights = itineraryRows.filter((row) => row.altitude !== undefined)
  const highestNight = nights.reduce<(typeof nights)[number] | undefined>((best, row) => (!best || row.altitude! > best.altitude! ? row : best), undefined)
  const restDays = itineraryRows.filter((row) => row.isAcclimatisation)
  const restDayCount = typeof trek.acclimatizationDays === 'number' && trek.acclimatizationDays > 0 ? trek.acclimatizationDays : restDays.length
  // The day the trek reaches its highest point: a night there, a pass or summit ("Also reached"),
  // or a day whose route or text names the place.
  const reachedTop = itineraryRows.find((row) => row.alsoReached?.metres === trek.maxAltitude)
  const highestPointDay = (() => {
    const place = trek.maxAltitudePlace?.toLowerCase()
    const byAltitude = itineraryRows.find((row) => row.altitude === trek.maxAltitude) ?? reachedTop
    if (byAltitude) return byAltitude.day
    if (!place) return undefined
    return (
      itineraryRows.find((row) => samePlace(row.place, place) || row.route.toLowerCase().includes(place))?.day ??
      trek.itinerary.find((day) => day.description.toLowerCase().includes(place))?.day
    )
  })()

  // For the PDF summary.
  const facts: { label: string; text: string }[] = []
  const addFact = (label: string, text: string) => facts.push({ label, text })
  // "Moderate, at high altitude": the grade alone undersells routes that go above 4,000 m.
  const highAltitude = trek.maxAltitude >= 4000
  const difficultyText = trek.difficulty ? `${trek.difficulty}${highAltitude ? ', at high altitude' : ''}` : ''
  if (trek.duration > 0) addFact('Duration', `${trek.duration} days${trek.startPoint ? `, from ${trek.startPoint}` : ''}`)
  if (difficultyText) addFact('Difficulty', difficultyText)
  const highestPlace = trek.maxAltitudePlace || reachedTop?.alsoReached?.name
  if (trek.maxAltitude > 0) addFact('Highest point', `${trek.maxAltitude.toLocaleString('en-US')} m${highestPlace ? ` ${highestPlace}` : ''}`)
  if (highestNight && highestNight.altitude! < trek.maxAltitude) addFact('Highest night', `${highestNight.altitude!.toLocaleString('en-US')} m ${highestNight.place}`)
  if (restDayCount > 0) {
    const where = restDays.length === restDayCount ? `, ${restDays.map((row) => row.place).join(' and ')}` : ''
    addFact('Acclimatisation', `${restDayCount} rest ${restDayCount === 1 ? 'day' : 'days'}${where}`)
  }
  const walking = [trek.dailyActivityHours ? `${trek.dailyActivityHours} a day` : '', trek.tripLengthKm ? `${trek.tripLengthKm.toLocaleString('en-US')} km in total` : ''].filter(Boolean).join(', ')
  if (walking) addFact('Walking', walking)
  const group = [trek.groupSize, trek.tourType].filter(Boolean).join(', ')
  if (group) addFact('Group', group)
  if (trek.transportation) addFact('Getting there', trek.transportation)
  if (trek.bestSeason) addFact('Best months', trek.bestSeason)
  if (trek.wifiAvailability) addFact('Wi-Fi', trek.wifiAvailability)
  // The PDF summary lists difficulty on its own line.
  const pdfFacts = facts.filter((fact) => fact.label !== 'Difficulty')

  // The trek at a glance: six facts a trekker checks first, each drawn for its kind of data.
  const kpis: Kpi[] = []
  if (trek.duration > 0) {
    kpis.push({
      label: 'Duration',
      icon: CalendarDays,
      value: <>{trek.duration}<small>days</small></>,
      below: restDayCount > 0
        ? `Includes ${restDayCount} rest ${restDayCount === 1 ? 'day' : 'days'} for acclimatisation`
        : trek.startPoint ? `Starts in ${trek.startPoint}` : undefined,
    })
  }
  if (trek.maxAltitude > 0) {
    const where = [highestPlace, highestPointDay ? `day ${highestPointDay}` : ''].filter(Boolean).join(', ')
    kpis.push({ label: 'Highest point', icon: Mountain, value: <>{trek.maxAltitude.toLocaleString('en-US')}<small>m</small></>, below: where || undefined })
  }
  if (trek.difficulty) {
    const level = DIFFICULTY_LEVELS.indexOf(trek.difficulty) + 1
    kpis.push({
      label: 'Difficulty',
      icon: Gauge,
      word: true,
      value: trek.difficulty,
      below: (
        <>
          <span role="img" aria-label={`Difficulty ${level} of 4: ${trek.difficulty.toLowerCase()}`} className="mt-2.5 grid grid-cols-4 gap-[3px]">
            {DIFFICULTY_LEVELS.map((name, index) => (
              <i key={name} className={cn('h-1.5 rounded-[3px]', index < level ? 'bg-brand-orange' : 'bg-brand-raised')} />
            ))}
          </span>
          <span aria-hidden="true" className="mt-1 flex justify-between text-[11px] text-brand-ink-3"><span>Easy</span><span>Hard</span></span>
          {highAltitude ? <span className="mt-1 block">At high altitude</span> : null}
        </>
      ),
    })
  }
  const hours = trek.dailyActivityHours ? splitFigure(trek.dailyActivityHours) : null
  if (trek.dailyActivityHours || trek.tripLengthKm) {
    const km = trek.tripLengthKm ? <><span className="font-mono tabular-nums">{trek.tripLengthKm.toLocaleString('en-US')}</span> km in total</> : undefined
    kpis.push({
      label: 'Walking',
      icon: Clock,
      ...(hours
        ? { value: <>{hours.value}<small>{/hour|hr/i.test(hours.rest) || !hours.rest ? 'hrs a day' : hours.rest}</small></>, below: km }
        : trek.dailyActivityHours
          ? { value: trek.dailyActivityHours, word: true, below: km }
          : { value: <>{trek.tripLengthKm!.toLocaleString('en-US')}<small>km</small></>, below: 'In total' }),
    })
  }
  if (trek.groupSize) {
    const size = splitFigure(trek.groupSize)
    kpis.push({
      label: 'Group size',
      icon: Users,
      ...(size ? { value: <>{size.value}{size.rest ? <small>{size.rest}</small> : null}</> } : { value: trek.groupSize, word: true }),
      below: trek.tourType || undefined,
    })
  }
  const bestMonths = trek.bestMonths || []
  if (bestMonths.length > 0 || trek.bestSeason) {
    const tag = bestMonths.length > 0 && bestMonths.length < 12 ? seasonTag(bestMonths) : ''
    kpis.push({
      label: 'Best months',
      icon: Sun,
      word: true,
      value: tag || (bestMonths.length === 12 ? 'All year' : trek.bestSeason),
      below: bestMonths.length > 0 && bestMonths.length < 12 ? (
        <span role="img" aria-label={`Best months: ${bestSeasonText(bestMonths)}`} className="mt-3 grid grid-cols-12 gap-0.5">
          {MONTH_LETTERS.map((letter, index) => {
            const on = bestMonths.includes(index + 1)
            return (
              <span
                key={index}
                className={cn(
                  'grid h-[22px] place-items-center rounded-[3px] font-mono text-[10px] font-medium',
                  on ? 'bg-brand-green-soft text-brand-green shadow-[inset_0_0_0_1px_rgb(61_107_44/0.35)]' : 'bg-brand-raised text-brand-ink-3'
                )}
              >
                {letter}
              </span>
            )
          })}
        </span>
      ) : undefined,
    })
  }

  // "Before you go": the trip essentials, plus how you get there and Wi-Fi when the trek gives them.
  const beforeYouGo = [
    ...tripEssentials.map((item) => ({ ...item, icon: essentialIcon(item.title) })),
    ...(trek.transportation && trek.transportation !== 'On request' && !tripEssentials.some((item) => /transport|getting there/i.test(item.title))
      ? [{ title: 'Getting there', summary: trek.transportation, detail: '', icon: Plane as Icon }]
      : []),
    ...(trek.wifiAvailability && !tripEssentials.some((item) => /communication|wi-?fi|internet/i.test(item.title))
      ? [{ title: 'Wi-Fi', summary: trek.wifiAvailability, detail: '', icon: Wifi as Icon }]
      : []),
  ]

  const hasWarning = Boolean(trek.warningTitle || trek.warningText)

  const tabs = [
    { id: 'overview', label: 'Overview' },
    ...(trek.itinerary.length > 0 ? [{ id: 'route', label: 'Route' }] : []),
    { id: 'cost', label: 'Cost and dates' },
    ...(beforeYouGo.length > 0 || equipment.length > 0 || hasWarning ? [{ id: 'know', label: 'Before you go' }] : []),
    { id: 'reviews', label: 'Reviews' },
    ...(trekFaqs.length > 0 ? [{ id: 'faq', label: 'Questions' }] : []),
  ]
  const tabIds = tabs.map((tab) => tab.id).join(',')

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

  const chooseTier = (name: string) => {
    setSelectedTier(name)
    setTierChosen(true)
    setInquiryPrefill({ packageTier: name })
  }

  /** Pick or unpick a departure: it goes into the pre-booking link and the inquiry form below. */
  const chooseDeparture = (range: DepartureRange) => {
    const picking = selectedDate !== range.startDate
    setSelectedDate(picking ? range.startDate : null)
    if (picking) setInquiryPrefill({ departure: formatDepartureRange(range.startDate, range.endDate) })
  }

  // The pre-booking form, with the date and package chosen on this page (if any).
  const selectedDeparture = departures.find((range) => range.startDate === selectedDate) || null
  const bookLink = bookHref({
    trek: trek.slug || trek.id,
    date: selectedDeparture?.startDate,
    packageName: showPackages && tierChosen ? selectedTier : null,
  })

  /** Side panel: ask about this trek with the package (and date) chosen on the page. */
  const askFromPanel = () => {
    setInquiryPrefill({
      ...(showPackages ? { packageTier: selectedTier } : {}),
      ...(selectedDeparture ? { departure: formatDepartureRange(selectedDeparture.startDate, selectedDeparture.endDate) } : {}),
    })
    scrollToAsk()
  }

  // Underline the tab for the section being read.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setActiveTab(entry.target.id)),
      { rootMargin: '-35% 0px -60% 0px' }
    )
    tabIds.split(',').forEach((id) => {
      const node = document.getElementById(id)
      if (node) observer.observe(node)
    })
    return () => observer.disconnect()
  }, [tabIds])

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

  const regionLabel = trek.region === 'Other' ? 'Nepal' : trek.region === 'Kathmandu Valley' ? trek.region : `${trek.region} region`
  const perPerson = `per person${trek.duration > 0 ? ` · ${trek.duration} days` : ''}`

  return (
    <main className="min-h-screen bg-brand-mist pb-[72px] text-brand-navy lg:pb-0">
      <Toaster position="top-center" richColors closeButton />

      {/* Hero: the place, the name, the price. */}
      <section className="relative flex min-h-[480px] items-end bg-brand-navy text-white md:min-h-[560px]">
        <Image src={trek.image} alt={trek.title} fill sizes="100vw" className="object-cover object-[50%_40%]" preload fetchPriority="high" loading="eager" />
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(24,26,64,0.55)_0%,rgba(24,26,64,0.1)_38%,rgba(24,26,64,0.82)_100%)]" />
        <div className="relative mx-auto grid w-full max-w-[1200px] items-end gap-4 px-4 pb-24 pt-24 sm:px-8 md:gap-8 md:pb-28 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <p className="text-sm text-white/80">
              <Link href="/destinations" className="transition-colors hover:text-white">Treks</Link>
              {' / '}
              {regionLabel}
            </p>
            <h1 className="mt-2.5 text-balance text-[38px] font-light leading-[1.04] tracking-[-0.02em] md:text-[60px]">{trek.title}</h1>
            {heroSummary ? <p className="mt-3.5 max-w-[34rem] text-base leading-[25px] text-white/90 md:text-lg md:leading-7">{heroSummary}</p> : null}
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 lg:block lg:text-right">
            <p className="text-sm text-white/80">{headlineLabel}</p>
            <p className="text-[26px] font-medium tracking-[-0.01em] tabular-nums md:text-4xl md:leading-[44px]">
              {headlineWasPrice ? <s className="mr-2 text-base font-normal text-white/70 md:text-lg">{usd(headlineWasPrice)}</s> : null}
              {usd(headlinePrice)}
            </p>
            <p className="text-sm text-white/80">{perPerson}</p>
            <div className="mt-4 hidden justify-end gap-2.5 lg:flex">
              <a href={CALL_URL} target="_blank" rel="noopener noreferrer" className={BUTTON_QUIET_ON_PHOTO}>{CALL_LABEL}</a>
              <button type="button" onClick={scrollToAsk} className={BUTTON_PRIMARY}>{ASK_TREK_LABEL}</button>
            </div>
          </div>
        </div>
      </section>

      {/* The trek at a glance, over the bottom of the photo. */}
      {kpis.length > 0 ? (
        <div className="relative z-10 mx-auto -mt-16 max-w-[1200px] px-4 sm:px-8 md:-mt-[72px]">
          <div className="overflow-hidden rounded-2xl border border-brand-line bg-white shadow-[0_12px_32px_-12px_rgba(24,26,64,0.22)]">
            <dl
              className="-ml-px -mt-px grid grid-cols-2 md:grid-cols-3 lg:grid-cols-[repeat(var(--kpi-cols),minmax(0,1fr))]"
              style={{ '--kpi-cols': kpis.length } as CSSProperties}
            >
              {kpis.map((kpi) => (
                <div key={kpi.label} className="grid content-start gap-0.5 border-l border-t border-brand-line p-4 md:px-5 md:pb-[18px] md:pt-5">
                  <dt className="flex items-center gap-2 text-[13px] text-brand-ink-3">
                    <kpi.icon aria-hidden="true" strokeWidth={1.6} className="h-4 w-4" />
                    {kpi.label}
                  </dt>
                  <dd
                    className={cn(
                      'mt-1.5 [&_small]:ml-1 [&_small]:font-sans [&_small]:text-sm [&_small]:font-normal [&_small]:text-brand-ink-2',
                      kpi.word ? 'text-lg leading-[30px] md:text-xl md:leading-[34px]' : 'font-mono text-[22px] font-medium leading-[30px] tabular-nums md:text-[26px] md:leading-[34px]'
                    )}
                  >
                    {kpi.value}
                  </dd>
                  {kpi.below ? <dd className="mt-1.5 text-[13px] leading-[19px] text-brand-ink-2">{kpi.below}</dd> : null}
                </div>
              ))}
            </dl>
          </div>
        </div>
      ) : null}

      {/* Tabs only: the price and the main button stay in the side panel and the phone bar. */}
      <nav aria-label="On this page" className="sticky top-16 z-40 mt-8 border-b border-brand-line bg-brand-mist/95 backdrop-blur-md">
        <div ref={tabsRef} className="relative mx-auto flex h-[52px] max-w-[1200px] gap-6 overflow-x-auto px-4 [scrollbar-width:none] sm:gap-7 sm:px-8 [&::-webkit-scrollbar]:hidden">
          {tabs.map((tab) => (
            <a
              key={tab.id}
              href={`#${tab.id}`}
              aria-current={activeTab === tab.id ? 'true' : undefined}
              className={cn(
                'flex shrink-0 items-center border-b-2 text-sm transition-colors',
                activeTab === tab.id ? 'border-brand-button font-medium text-brand-navy' : 'border-transparent text-brand-ink-2 hover:text-brand-navy'
              )}
            >
              {tab.label}
            </a>
          ))}
        </div>
      </nav>

      <div className="mx-auto grid max-w-[1200px] items-start gap-14 px-4 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <section id="overview" className={SECTION}>
            <h2 className={H2}>Overview</h2>
            {/* Markdown (subheadings, lists, links); rendered on the server so search engines get the full text. */}
            {/* It starts shortened (still all in the HTML) so the decision facts stay close; "Read more" opens it. */}
            <div className={cn('relative', !descriptionOpen && 'max-h-[15rem] overflow-hidden md:max-h-[13.5rem]')}>
              <div id="trek-description" className="markdown-content trek-description text-[17px] leading-[29px] md:text-lg md:leading-[30px]" dangerouslySetInnerHTML={{ __html: descriptionHtml }} />
              {!descriptionOpen ? <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-brand-mist to-transparent" /> : null}
            </div>
            <button
              type="button"
              onClick={() => setDescriptionOpen((open) => !open)}
              aria-expanded={descriptionOpen}
              aria-controls="trek-description"
              className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-medium text-brand-orange-ink transition-colors hover:text-brand-navy"
            >
              {descriptionOpen ? 'Show less' : 'Read more about this trek'}
              <ChevronDown aria-hidden="true" className={cn('h-4 w-4 transition-transform', descriptionOpen && 'rotate-180')} />
            </button>

            {trek.highlights.length > 0 ? (
              <ul className="mt-6 grid gap-x-8 gap-y-3 md:grid-cols-2">
                {trek.highlights.map((item) => (
                  <li key={item} className="flex items-baseline gap-3 text-brand-ink-2">
                    <span aria-hidden="true" className="h-2 w-2 shrink-0 -translate-y-px rotate-45 rounded-[2px] bg-brand-yellow shadow-[0_0_0_1px_rgb(40_44_98/0.25)]" />
                    {item}
                  </li>
                ))}
              </ul>
            ) : null}

            {/* Gele, where the decision happens. */}
            <div className="mt-8 grid grid-cols-[56px_minmax(0,1fr)] items-center gap-x-[18px] gap-y-4 rounded-xl border border-brand-line bg-white px-5 py-[18px] md:grid-cols-[64px_minmax(0,1fr)_auto]">
              {guide?.imageUrl ? (
                <Image src={guide.imageUrl} alt={guide.name} width={128} height={128} className="h-14 w-14 rounded-[10px] object-cover md:h-16 md:w-16" />
              ) : (
                <span aria-hidden="true" className="h-14 w-14 rounded-[10px] bg-brand-raised md:h-16 md:w-16" />
              )}
              <p className="text-sm leading-[22px] text-brand-ink-2">
                <b className="block text-base font-medium text-brand-navy">Planned, and usually led, by {guide?.name || 'Gele Bishokarma'}</b>
                Porter from 1998, trek leader since 2004.
              </p>
              <a href={CALL_URL} target="_blank" rel="noopener noreferrer" className={cn(BUTTON_QUIET, 'col-span-2 h-11 text-sm md:col-span-1 md:h-9 md:rounded-lg md:px-3.5')}>
                {CALL_LABEL}
              </a>
            </div>

            {trek.gallery.length > 0 ? (
              <>
                <h3 className={H3}>Photos</h3>
                {/* Phones: one sideways row of photos; larger screens: a grid. */}
                <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 md:grid md:grid-cols-3 md:overflow-visible [&::-webkit-scrollbar]:hidden">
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

          {trek.itinerary.length > 0 ? (
            <section id="route" className={SECTION}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-6">
                <h2 className={H2}>Route</h2>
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
                    width={1200}
                    height={900}
                    className="h-auto max-h-[720px] w-full rounded-xl border border-brand-line bg-white object-contain"
                    loading="lazy"
                  />
                </>
              ) : null}
            </section>
          ) : null}

          <section id="cost" className={SECTION}>
            <h2 className={H2}>Cost and dates</h2>

            {/* The packages side by side ("Compare packages" in the price panel links here). */}
            {showPackages ? (
              <div id="packages" role="radiogroup" aria-label="Package" className="mb-8 grid scroll-mt-40 gap-3 sm:grid-cols-2">
                {orderedPricingTiers.map((tier) => (
                  <label
                    key={tier.name}
                    className={cn(
                      'grid cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] content-start items-center gap-x-3 gap-y-2 rounded-xl border bg-white px-5 py-[18px] transition-[border-color,box-shadow]',
                      selectedTier === tier.name ? 'border-brand-navy shadow-[0_0_0_1px_var(--color-brand-navy)]' : 'border-brand-line-2'
                    )}
                  >
                    <input
                      type="radio"
                      name="trek-package-cards"
                      checked={selectedTier === tier.name}
                      onChange={() => chooseTier(tier.name)}
                      className="h-[18px] w-[18px] accent-brand-navy"
                    />
                    <b className="font-medium">{tier.name}</b>
                    <span className="font-mono text-lg font-medium tabular-nums">
                      {tier.wasPriceUsd ? <s className="mr-1.5 text-sm font-normal text-brand-ink-3">{usd(tier.wasPriceUsd)}</s> : null}
                      {usd(tier.priceUsd)}
                    </span>
                    {tier.includes.length > 0 ? (
                      <ul className="col-start-2 col-end-4 grid gap-1">
                        {tier.includes.map((item) => <li key={item} className="text-sm leading-5 text-brand-ink-2">{item}</li>)}
                      </ul>
                    ) : null}
                  </label>
                ))}
              </div>
            ) : null}

            <div className="grid gap-6 md:grid-cols-2">
              {trek.includes.length > 0 ? (
                <div>
                  <h3 className="mb-3 text-[17px] font-medium">Included</h3>
                  <MarkedList items={trek.includes} included />
                </div>
              ) : null}
              {trek.excludes.length > 0 ? (
                <div>
                  <h3 className="mb-3 text-[17px] font-medium">Not included</h3>
                  <MarkedList items={trek.excludes} included={false} />
                </div>
              ) : null}
            </div>

            <h3 className={H3}>Departures</h3>
            {departures.length > 0 ? (
              <>
                {departureSeasons.map((season) => (
                  <div key={season.name} className="grid items-start gap-2 border-t border-brand-line py-4 sm:grid-cols-[112px_minmax(0,1fr)] sm:gap-4">
                    <p className="font-medium sm:pt-1.5">
                      {season.name}
                      <small className="block text-[13px] font-normal text-brand-ink-3">{season.months}</small>
                    </p>
                    <ul className="flex flex-wrap gap-2">
                      {season.ranges.map((range) => {
                        const label = formatDepartureRange(range.startDate, range.endDate)
                        const short = chipLabel(range)
                        const picked = range.startDate === selectedDate
                        // Screen readers hear the visible text plus the year: "14–26 Mar 2027, 2 spots left", and whether it is chosen.
                        const inner = (
                          <>
                            <span className="font-mono text-sm font-medium tabular-nums">
                              {short}
                              {short !== label ? <span className="sr-only">{label.slice(short.length)}</span> : null}
                              <span className="sr-only">,</span>
                            </span>
                            <small className={cn('flex items-center gap-1.5 text-xs before:h-1.5 before:w-1.5 before:rounded-full before:bg-current', STATUS_TEXT[range.status])}>
                              {departureStatusLabel(range)}
                            </small>
                            {range.note ? <small className="text-xs text-brand-ink-3">{range.note}</small> : null}
                          </>
                        )
                        return (
                          <li key={`${range.startDate}-${range.endDate}`}>
                            {range.status === 'booked' ? (
                              <span className="inline-grid min-w-[132px] gap-0.5 rounded-[10px] border border-brand-line bg-brand-raised/50 px-3.5 py-2 text-brand-ink-3">{inner}</span>
                            ) : (
                              <button
                                type="button"
                                aria-pressed={picked}
                                onClick={() => chooseDeparture(range)}
                                className={cn(
                                  'inline-grid min-w-[132px] gap-0.5 rounded-[10px] border bg-white px-3.5 py-2 text-left transition-colors hover:border-brand-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange-ink',
                                  picked
                                    ? 'border-brand-navy shadow-[0_0_0_1px_var(--color-brand-navy)]'
                                    : range.status === 'guaranteed'
                                      ? 'border-brand-green-mid/45'
                                      : 'border-brand-line-2'
                                )}
                              >
                                {inner}
                              </button>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))}
                {departures.length > DEPARTURES_SHOWN ? (
                  <button type="button" onClick={() => setShowAllDepartures((value) => !value)} className={cn(TEXT_LINK, 'min-h-11 text-sm')}>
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
            {/* A line, not another button: the page already has its main button. */}
            <p className="mt-4 text-sm text-brand-ink-2" data-testid="prebook-line">
              Already decided? <Link href={bookLink} className={TEXT_LINK}>Use the pre-booking form</Link>
            </p>
            <p className="mt-2 text-sm text-brand-ink-2">
              A 15–20% deposit confirms your place. Other dates on request.{' '}
              <Link href="/terms-and-conditions" className={TEXT_LINK}>Payment terms</Link>
            </p>
          </section>

          {beforeYouGo.length > 0 || equipment.length > 0 || hasWarning ? (
            <section id="know" className={SECTION}>
              <h2 className={H2}>Before you go</h2>
              {beforeYouGo.length > 0 ? (
                <div className="grid items-start gap-x-8 md:grid-cols-2">
                  {beforeYouGo.map((item) => {
                    const head = (
                      <>
                        <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-brand-raised text-brand-navy">
                          <item.icon aria-hidden="true" strokeWidth={1.6} className="h-[18px] w-[18px]" />
                        </span>
                        <span className="min-w-0">
                          <b className="block font-medium">{item.title}</b>
                          {item.summary ? <span className="block text-[15px] leading-[23px] text-brand-ink-2">{item.summary}</span> : null}
                        </span>
                      </>
                    )
                    return item.detail ? (
                      <details key={item.title} className="group border-t border-brand-line">
                        <summary className="grid cursor-pointer list-none grid-cols-[36px_minmax(0,1fr)_16px] gap-3.5 py-[18px] [&::-webkit-details-marker]:hidden">
                          {head}
                          <ChevronDown aria-hidden="true" className="mt-1 h-4 w-4 text-brand-ink-3 transition-transform group-open:rotate-180" />
                        </summary>
                        <p className="-mt-2 max-w-[64ch] pb-5 pl-[50px] text-[15px] leading-6 text-brand-ink-2">{item.detail}</p>
                      </details>
                    ) : (
                      <div key={item.title} className="grid grid-cols-[36px_minmax(0,1fr)] gap-3.5 border-t border-brand-line py-[18px]">{head}</div>
                    )
                  })}
                </div>
              ) : null}

              {/* The trek's own safety warning (Admin > Treks > Essentials). */}
              {hasWarning ? (
                <div role="note" className="mt-4 grid grid-cols-[36px_minmax(0,1fr)] gap-3.5 rounded-xl border border-brand-orange-ink/20 bg-brand-orange-soft px-[18px] py-4">
                  <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-white text-brand-orange-ink">
                    <AlertTriangle aria-hidden="true" strokeWidth={1.6} className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 self-center">
                    {trek.warningTitle ? <b className="block font-medium">{trek.warningTitle}</b> : null}
                    {trek.warningText ? <p className="whitespace-pre-line text-[15px] leading-[23px] text-brand-ink-2">{trek.warningText}</p> : null}
                  </div>
                </div>
              ) : null}

              {equipment.length > 0 ? (
                <>
                  <h3 className={H3}>What to pack</h3>
                  <ul className="columns-2 gap-x-4 sm:gap-x-10">
                    {equipment.map((item) => (
                      <li key={item} className="relative break-inside-avoid border-b border-brand-line py-2 pl-7 text-[15px] text-brand-ink-2 sm:text-base before:absolute before:left-0 before:top-3 before:h-3.5 before:w-3.5 before:rounded before:border before:border-brand-line-2">
                        {item}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                <Link href="/guides/gear-and-equipment" className={TEXT_LINK}>Full Nepal packing list</Link>
                <Link href="/packing-list" className={TEXT_LINK}>Free printable checklist</Link>
              </p>
            </section>
          ) : null}

          <section id="reviews" className={SECTION}>
            <h2 className="sr-only">Reviews</h2>
            <GoogleReviewsCarousel data={reviews} trekTitle={trek.title} twoUp />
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
            <p className="mb-6 max-w-[56ch] text-lg text-brand-ink-2">Usually replies within a few hours, Nepal time.</p>
            <InquiryForm trek={trek} prefill={inquiryPrefill} />
          </section>
        </div>

        {/* Desktop: price, package and the main buttons, always beside the page. The price always matches the chosen package. */}
        <aside aria-label="Price and booking" className="sticky top-[132px] mt-14 hidden rounded-2xl border border-brand-line bg-white p-6 shadow-[0_2px_8px_rgba(29,32,64,0.06)] lg:block">
          <p className="flex flex-wrap items-baseline gap-x-2">
            {headlineWasPrice ? <s className="text-base text-brand-ink-3 tabular-nums">{usd(headlineWasPrice)}</s> : null}
            <b className="text-[34px] font-medium leading-10 tracking-[-0.01em] tabular-nums">{usd(headlinePrice)}</b>
            <span className="text-sm text-brand-ink-3">per person</span>
          </p>
          <p className="mt-0.5 text-sm text-brand-ink-3" aria-live="polite">
            {[showPackages && panelTier ? `${panelTier.name} package` : null, trek.duration > 0 ? `${trek.duration} days` : null].filter(Boolean).join(' · ')}
          </p>
          {trek.offerDiscountPercent ? (
            <p className="mt-3 inline-block rounded bg-brand-yellow px-2 py-0.5 text-[13px] text-brand-navy">Save {trek.offerDiscountPercent}% on this trek</p>
          ) : null}
          {showPackages ? (
            <>
              {orderedPricingTiers.length > 1 ? (
                <div
                  role="group"
                  aria-label="Package"
                  className="mt-5 grid rounded-xl bg-brand-raised p-1"
                  style={{ gridTemplateColumns: `repeat(${orderedPricingTiers.length}, minmax(0, 1fr))` }}
                >
                  {orderedPricingTiers.map((tier) => {
                    const on = panelTier?.name === tier.name
                    return (
                      <button
                        key={tier.name}
                        type="button"
                        aria-pressed={on}
                        onClick={() => chooseTier(tier.name)}
                        className={cn(
                          'rounded-[9px] px-2.5 py-2 text-left text-brand-ink-2 transition-[background-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy motion-reduce:transition-none',
                          on ? 'bg-white shadow-[0_1px_3px_rgba(29,32,64,0.14)]' : 'hover:bg-white/60'
                        )}
                      >
                        <b className="block text-[15px] font-medium text-brand-navy">{tier.name}</b>
                        <small className={cn('text-[13px] tabular-nums', on && 'text-brand-navy')}>{usd(tier.priceUsd)}</small>
                      </button>
                    )
                  })}
                </div>
              ) : null}
              {panelFacts.length > 0 ? (
                <ul className="mt-4 grid gap-2.5 text-sm leading-5 text-brand-ink-2">
                  {panelFacts.map(({ text, icon: Icon }) => (
                    <li key={text} className="grid grid-cols-[20px_minmax(0,1fr)] gap-2">
                      <Icon aria-hidden="true" className="mt-px h-[18px] w-[18px] text-brand-navy" strokeWidth={1.6} />
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {orderedPricingTiers.length > 1 ? (
                <a href="#packages" className="mt-2.5 inline-block text-sm text-brand-navy underline underline-offset-[3px] hover:text-brand-orange-ink">
                  Compare packages
                </a>
              ) : null}
            </>
          ) : null}
          <div className="mt-5 flex items-end justify-between gap-3 border-t border-brand-line pt-4 text-sm">
            {selectedDeparture || nextDeparture ? (
              <>
                <div>
                  <small className="block text-sm text-brand-ink-3">{selectedDeparture ? 'Your departure' : 'Next departure'}</small>
                  <b className="text-[15px] font-medium tabular-nums">{formatDepartureRange((selectedDeparture || nextDeparture)!.startDate, (selectedDeparture || nextDeparture)!.endDate)}</b>{' '}
                  <span className={cn('font-medium', STATUS_TEXT[(selectedDeparture || nextDeparture)!.status])}>· {departureStatusLabel((selectedDeparture || nextDeparture)!)}</span>
                </div>
                <a href="#cost" className="shrink-0 font-medium text-brand-orange-ink underline underline-offset-[3px] hover:text-brand-navy">{selectedDeparture ? 'Change' : 'All dates'}</a>
              </>
            ) : (
              <>
                <span className="text-brand-ink-2">Dates on request</span>
                <a href="#cost" className="shrink-0 font-medium text-brand-orange-ink underline underline-offset-[3px] hover:text-brand-navy">Details</a>
              </>
            )}
          </div>
          <div className="mt-5 grid gap-2.5">
            <button type="button" onClick={askFromPanel} className={cn(BUTTON_PRIMARY, 'w-full')}>
              {ASK_TREK_LABEL}
            </button>
            <a href={CALL_URL} target="_blank" rel="noopener noreferrer" className={cn(BUTTON_QUIET, 'w-full')}>{CALL_LABEL}</a>
          </div>
          <p className="mt-3.5 text-center text-[13px] leading-[18px] text-brand-ink-3">
            15–20% deposit to confirm · <Link href="/terms-and-conditions" className="transition-colors hover:text-brand-navy">free date changes within a year</Link>
          </p>
        </aside>
      </div>

      {/* Phones and tablets: price and the main button, always in reach (the trek page has no WhatsApp button). */}
      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-brand-line bg-white lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="flex h-[72px] items-center justify-between gap-3 px-4">
          <div className="leading-tight">
            <div className="text-xs text-brand-ink-3">{headlineLabel}</div>
            <div className="text-lg font-medium tabular-nums">{usd(headlinePrice)}</div>
          </div>
          <button type="button" onClick={scrollToAsk} className={cn(BUTTON_PRIMARY, 'h-11 px-4 text-sm')}>{ASK_TREK_LABEL}</button>
        </div>
      </div>
    </main>
  );
}
