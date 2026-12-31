import type { AdminBookingSubmission, BookingStatus } from '@/lib/api'

/** The steps a booking goes through, in order. */
export const BOOKING_STEPS: { value: BookingStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'replied', label: 'Replied' },
  { value: 'deposit_paid', label: 'Deposit paid' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'completed', label: 'Completed' },
]

/**
 * The short word shown in lists. After a reply, the guest owes the deposit,
 * so "Replied" reads as "Deposit due" there.
 */
export const STATUS_PILL: Record<BookingStatus, { label: string; tone: PillTone }> = {
  new: { label: 'New', tone: 'new' },
  replied: { label: 'Deposit due', tone: 'deposit' },
  deposit_paid: { label: 'Deposit paid', tone: 'reply' },
  confirmed: { label: 'Confirmed', tone: 'ok' },
  completed: { label: 'Completed', tone: 'quiet' },
}

export type PillTone = 'new' | 'deposit' | 'ok' | 'reply' | 'quiet'

/** Colour only where it means something: orange needs attention, yellow is money owed, green is settled. */
export const PILL_CLASS: Record<PillTone, string> = {
  new: 'bg-[#fdeee7] text-[#b8380a]',
  deposit: 'bg-[#fff6cc] text-[#7a5a00]',
  ok: 'bg-[#eaf3e8] text-[#2f6b2a]',
  reply: 'bg-[#eceefa] text-[#282c62]',
  quiet: 'bg-muted text-[#4d5168]',
}

export type BookingFilter = 'all' | 'new' | 'deposit' | 'confirmed'

export const BOOKING_FILTERS: { value: BookingFilter; label: string; matches: (status: BookingStatus) => boolean }[] = [
  { value: 'all', label: 'All', matches: () => true },
  { value: 'new', label: 'New', matches: (status) => status === 'new' },
  { value: 'deposit', label: 'Deposit due', matches: (status) => status === 'replied' },
  { value: 'confirmed', label: 'Confirmed', matches: (status) => status === 'deposit_paid' || status === 'confirmed' },
]

export const DEFAULT_DEPOSIT_PERCENT = 15

/** Package price × people × deposit %, or null until the price is known. */
export function depositAmount(trip: AdminBookingSubmission['trip'] | undefined) {
  if (!trip?.packagePriceUsd) return null
  const people = trip.people || 1
  const percent = trip.depositPercent ?? DEFAULT_DEPOSIT_PERCENT
  return Math.round(trip.packagePriceUsd * people * percent) / 100
}

/** When the booking last changed step (or arrived). */
export const waitingSince = (item: Pick<AdminBookingSubmission, 'statusChangedAt' | 'createdAt'>) => item.statusChangedAt || item.createdAt

export const fullName = (item: Pick<AdminBookingSubmission, 'firstName' | 'lastName'>) =>
  // Pre-bookings with one name are stored with "Pre-booking" as the last name.
  `${item.firstName} ${item.lastName === 'Pre-booking' ? '' : item.lastName}`.trim()

/** "2 people", "1 person", or '' when unknown. */
export const peopleText = (people?: number | null) => (people ? `${people} ${people === 1 ? 'person' : 'people'}` : '')
