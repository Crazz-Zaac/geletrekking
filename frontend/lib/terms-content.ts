/**
 * Terms & Conditions content, shared by the /terms-and-conditions page and the
 * downloadable trek itinerary PDF so both always show the same, current terms.
 */
import {
  AlertCircle,
  CalendarClock,
  Camera,
  CheckCircle,
  CreditCard,
  FileText,
  HeartPulse,
  MapPin,
  RotateCcw,
  Shield,
  User,
  Users,
} from 'lucide-react'
import type { LegalHighlight, LegalSection } from '@/components/legal-document'
import { HELICOPTER_RESCUE_TERMS, INSURANCE_ALTITUDE_TERMS, INSURANCE_UNCOVERED_TERMS, PORTER_LOAD_LIMIT } from '@/lib/rescue-terms'

export const TERMS_EFFECTIVE = 'December 2026'
export const TERMS_VERSION = '1.5'

export const TERMS_CLOSING =
  'By booking with Gele Trekking, you confirm that you have read, understood, and accepted these terms and conditions in full. These terms set clear responsibilities for a safe and professionally operated trekking experience. If anything is unclear, please contact us before you book.'

export const TERMS_HIGHLIGHTS: LegalHighlight[] = [
  { icon: CalendarClock, title: 'Last-minute bookings', text: 'Last-minute bookings are not refundable.' },
  { icon: CreditCard, title: '15–20% deposit', text: 'Due 6 months before your trek (or when you book, if sooner). Pay the rest by bank transfer 3 days before, or in cash on arrival.' },
  { icon: RotateCcw, title: 'Free date changes', text: 'Reschedule within one year at the same rate. Cancel 3 months or more before for a small fee.' },
  { icon: Shield, title: 'Insurance is required', text: 'At least USD 100,000 medical cover, plus high-altitude trekking and helicopter evacuation.' },
  { icon: Users, title: 'One porter per guest', text: `Each porter carries no more than ${PORTER_LOAD_LIMIT}, depending on the length of the trek.` },
  { icon: Users, title: 'Ages 18–70 when joining alone', text: 'No age limit for families booking together.' },
  { icon: AlertCircle, title: 'Within 3 months: no refund', text: 'Cancellations inside 3 months, or once the trek has started, are not refundable.' },
]

export const TERMS_SECTIONS: LegalSection[] = [
  {
    id: 'booking-and-payment',
    icon: CreditCard,
    title: 'Booking, Payments, and Confirmation',
    body: [
      'A booking is confirmed only after we receive your 15–20% deposit, completed booking details, and written confirmation from Gele Trekking.',
      'The balance, payment method, currency, bank charges, and due date will be shared before confirmation. Prices may be adjusted for requested itinerary changes, exchange-rate movement, government fee changes, or supplier cost changes before final payment.',
    ],
    points: [
      '**Last-minute bookings:** last-minute bookings are **not refundable**.',
      '**Deposit:** a deposit of **15–20%** of the trip price is required to confirm your booking. It is due at least **6 months before** the trek starts or, if you book less than 6 months ahead, when you book. We confirm the exact amount in writing.',
      '**Balance:** the remaining amount can be paid by **bank transfer at least 3 days before** the trek starts, or **in cash when you arrive** in Nepal, before the trek begins.',
      '**Age:** trekkers must be between **18 and 70 years old** to join independently. No age restrictions apply for family groups booking together.',
    ],
  },
  {
    id: 'cancellation-and-refunds',
    icon: RotateCcw,
    title: 'Cancellation, Refunds, and Unused Services',
    body: [
      'Our priority is to accommodate date changes (postponements) rather than cancellations, to keep your plans flexible.',
      'Cancellation charges otherwise depend on the date we receive written notice and any non-refundable commitments already made, including permits, domestic flights, hotels, guides, porters, vehicles, and accommodation. No refund is normally available for unused services after a trip has started, voluntary withdrawal, late arrival, early return, or services missed for reasons outside our control.',
    ],
    points: [
      '**3 months or more before the trek:** you can cancel and receive a refund of the amount paid, minus a small fee to cover currency exchange and transaction charges.',
      '**Less than 3 months before the trek:** cancellations are **not refundable**. You can still move your trip to new dates instead (see below).',
      '**After the trek has started:** cancelling or leaving the trip is **not refundable**, including unused days, early return or departure, whatever the reason.',
      '**If your trek ends early:** there is **no refund** for unused days or services, whatever the reason, including illness, altitude sickness, or a descent or evacuation ordered by your guide.',
      '**Date change:** trips can be rescheduled for up to **one year** from the original cancellation date, at the same rate.',
    ],
  },
  {
    id: 'itinerary-changes',
    icon: MapPin,
    title: 'Itinerary Changes and Mountain Conditions',
    body: [
      'Trekking in Nepal is affected by weather, trail conditions, landslides, snow, altitude, flight delays, road closures, local restrictions, and safety decisions. We may change routes, schedules, accommodation, transport, or services when reasonably necessary.',
      'Additional costs caused by delays, evacuation, rerouting, extra nights, or private arrangements are the client’s responsibility unless expressly included.',
    ],
  },
  {
    id: 'fitness-and-medical',
    icon: HeartPulse,
    title: 'Fitness, Medical Disclosure, and Altitude Risk',
    body: [
      'Clients must be physically prepared for the selected trek and must disclose medical conditions, medications, allergies, injuries, dietary restrictions, and prior altitude issues before departure.',
      'High-altitude trekking carries risks including acute mountain sickness, injury, illness, and emergency evacuation. Guides may order rest, descent, evacuation, itinerary changes, or trip termination when safety requires it, and that decision is final. See our Health & Safety Disclaimer for details.',
    ],
  },
  {
    id: 'insurance',
    icon: Shield,
    title: 'Insurance and Emergency Evacuation',
    body: [
      'Comprehensive travel insurance is mandatory and must include **at least USD 100,000 of medical cover**. It must also cover trekking at the maximum altitude of the trek, helicopter evacuation, trip cancellation, delays, baggage, and repatriation. Clients must carry policy details and emergency contacts.',
      INSURANCE_ALTITUDE_TERMS,
      HELICOPTER_RESCUE_TERMS,
      INSURANCE_UNCOVERED_TERMS,
    ],
  },
  {
    id: 'documents-and-permits',
    icon: FileText,
    title: 'Passports, Visas, Permits, and Local Rules',
    body: [
      'Clients are responsible for valid passports, visas, entry requirements, and accurate personal information needed for permits and bookings. Trekking permits are subject to government rules and may be non-refundable once issued.',
      'Clients must follow Nepalese law, conservation-area rules, cultural norms, guide instructions, and restrictions set by local authorities or communities.',
    ],
  },
  {
    id: 'conduct-and-equipment',
    icon: User,
    title: 'Client Conduct, Equipment, and Porter Welfare',
    body: [
      'Clients must act respectfully toward guides, porters, local communities, other travelers, wildlife, and the environment. Required clothing, footwear, medication, and personal equipment must be suitable for the itinerary.',
      'We may refuse participation or remove a client from a trip for unsafe, abusive, illegal, intoxicated, or disruptive behavior, with no refund for affected services.',
    ],
  },
  {
    id: 'porters',
    icon: Users,
    title: 'Porter Commitments',
    body: ['Porters carry heavy loads at altitude, often for many days. We limit their loads to keep them safe and healthy.'],
    points: [
      '**One porter per guest:** every guest on our treks has their own porter.',
      `**Load limit:** each porter carries no more than **${PORTER_LOAD_LIMIT}**, depending on the length of the trek. We confirm your limit when you book. Please pack your main bag within it.`,
    ],
  },
  {
    id: 'third-parties-and-liability',
    icon: AlertCircle,
    title: 'Third-Party Services and Liability Limits',
    body: [
      'Some services are provided by independent suppliers such as airlines, hotels, lodges, vehicle operators, restaurants, permit offices, and rescue providers.',
      'We choose suppliers carefully, but we are not liable for losses, injury, delay, extra expense, or disruption caused by supplier failure, weather, natural events, political conditions, illness, force majeure, or events beyond reasonable control.',
    ],
  },
  {
    id: 'privacy-and-media',
    icon: Camera,
    title: 'Privacy, Media, and Marketing Consent',
    body: [
      'We collect booking, identity, health, insurance, and emergency-contact information needed to operate trips safely and meet legal or supplier requirements.',
      'Photos and videos are used for marketing only with consent where required, and you may ask us in writing not to use identifiable images. Personal data is handled according to our Privacy Policy.',
    ],
  },
  {
    id: 'complaints-and-acceptance',
    icon: CheckCircle,
    title: 'Complaints, Governing Terms, and Acceptance',
    body: [
      'Please raise concerns with your guide or our office as soon as possible so we can try to resolve them during the trip. Formal complaints should be sent in writing after the trip.',
      'By booking, paying a deposit, or joining a trek, you confirm that you have read, understood, and accepted these terms and conditions in full.',
    ],
  },
]
