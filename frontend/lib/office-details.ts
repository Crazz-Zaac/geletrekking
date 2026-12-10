/**
 * Office address and opening hours, shared by the Contact page, the admin
 * settings form and the structured data search engines read.
 */

export const DEFAULT_OFFICE_HOURS_WEEKDAYS = 'Sunday – Friday: 9:00 AM – 6:00 PM'
export const DEFAULT_OFFICE_HOURS_WEEKEND = 'Saturday: By appointment only'

export type AddressParts = { street: string; city: string; postcode: string }

/** Joins the parts into the one-line address shown on the site. */
export function joinAddress({ street, city, postcode }: AddressParts) {
  const cityLine = [city.trim(), postcode.trim()].filter(Boolean).join(' ')
  return [street.trim(), cityLine].filter(Boolean).join(', ')
}

/** Best-effort split of a one-line address like "Lalitpur - 4, Lalitpur 44600". */
export function splitAddress(address: string): AddressParts {
  const text = address.trim()
  const comma = text.lastIndexOf(',')
  if (comma < 0) return { street: text, city: '', postcode: '' }
  const tail = text.slice(comma + 1).trim()
  const postcode = tail.match(/\b\d{4,6}$/)?.[0] || ''
  return {
    street: text.slice(0, comma).trim(),
    city: tail.slice(0, tail.length - postcode.length).trim(),
    postcode,
  }
}

type AddressSettings = {
  address?: string
  addressStreet?: string
  addressCity?: string
  addressPostcode?: string
}

/** The stored parts, or a split of the one-line address for records saved before the parts existed. */
export function addressParts(settings?: AddressSettings | null): AddressParts | null {
  const stored = {
    street: settings?.addressStreet?.trim() || '',
    city: settings?.addressCity?.trim() || '',
    postcode: settings?.addressPostcode?.trim() || '',
  }
  if (stored.street || stored.city || stored.postcode) return stored
  const line = settings?.address?.trim()
  return line ? splitAddress(line) : null
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAY = String.raw`(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?`
const TIME = String.raw`(\d{1,2})(?:[:.](\d{2}))?\s*([ap])\.?\s*m\.?`

function to24h(hour: string, minute: string | undefined, half: string) {
  let h = Number(hour) % 12
  if (half.toLowerCase() === 'p') h += 12
  return `${String(h).padStart(2, '0')}:${minute || '00'}`
}

function dayIndex(name: string) {
  return DAYS.findIndex((day) => day.toLowerCase().startsWith(name.toLowerCase()))
}

/**
 * Reads text like "Sunday – Friday: 9:00 AM – 6:00 PM" or "Sat: 10 AM – 2 PM".
 * Returns null for anything else, e.g. "Saturday: By appointment only".
 */
export function parseOfficeHours(text: string) {
  const match = text.match(new RegExp(String.raw`^\s*${DAY}(?:\s*(?:–|-|to)\s*${DAY})?\s*:?\s*${TIME}\s*(?:–|-|to)\s*${TIME}\s*$`, 'i'))
  if (!match) return null
  const [, from, to, openH, openM, openHalf, closeH, closeM, closeHalf] = match
  const start = dayIndex(from)
  const end = to ? dayIndex(to) : start
  if (start < 0 || end < 0) return null
  const days: string[] = []
  for (let i = start; ; i = (i + 1) % 7) {
    days.push(DAYS[i])
    if (i === end) break
  }
  return {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: days.map((day) => `https://schema.org/${day}`),
    opens: to24h(openH, openM, openHalf),
    closes: to24h(closeH, closeM, closeHalf),
  }
}

/** Opening hours for structured data, from the same text the Contact page shows. */
export function openingHoursSpecification(settings?: { officeHoursWeekdays?: string; officeHoursWeekend?: string } | null) {
  return [
    settings?.officeHoursWeekdays?.trim() || DEFAULT_OFFICE_HOURS_WEEKDAYS,
    settings?.officeHoursWeekend?.trim() || DEFAULT_OFFICE_HOURS_WEEKEND,
  ]
    .map(parseOfficeHours)
    .filter((spec): spec is NonNullable<typeof spec> => spec !== null)
}
