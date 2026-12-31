/**
 * Best months for a trek as numbers 1–12, and the words the website shows:
 * [3,4,5,9,10,11] → "September to November and March to May", season tag "Autumn & Spring".
 */

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// Trekking years start with the autumn season, so September comes first.
const ORDER = [9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8]

/** Runs of consecutive months, in trekking-year order, wrapping round the new year. */
function runs(months: number[]) {
  const picked = new Set(months)
  if (picked.size === 12) return [[1, 12]]
  // Start just after a month that isn't picked, so a run over New Year stays whole.
  const startAt = ORDER.findIndex((month, index) => picked.has(month) && !picked.has(ORDER[(index + 11) % 12]))
  if (startAt < 0) return []
  const result: number[][] = []
  let current: number[] | null = null
  for (let step = 0; step < 12; step += 1) {
    const month = ORDER[(startAt + step) % 12]
    if (picked.has(month)) {
      if (current) current[1] = month
      else current = [month, month]
    } else if (current) {
      result.push(current)
      current = null
    }
  }
  if (current) result.push(current)
  // Keep trekking-year order (September first) whatever month the loop began with.
  return result.sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]))
}

/** "September to November and March to May" (or "All year"). */
export function bestSeasonText(months: number[]) {
  const list = runs(months)
  if (list.length === 0) return ''
  if (list.length === 1 && list[0][0] === 1 && list[0][1] === 12) return 'All year'
  const parts = list.map(([from, to]) => {
    if (from === to) return MONTHS[from - 1]
    // Two months alone read "October and November"; within a list, "October to November".
    if (list.length === 1 && (from % 12) + 1 === to) return `${MONTHS[from - 1]} and ${MONTHS[to - 1]}`
    return `${MONTHS[from - 1]} to ${MONTHS[to - 1]}`
  })
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

const SEASONS: { name: string; months: number[] }[] = [
  { name: 'Autumn', months: [9, 10, 11] },
  { name: 'Winter', months: [12, 1, 2] },
  { name: 'Spring', months: [3, 4, 5] },
  { name: 'Summer', months: [6, 7, 8] },
]

/** "Autumn & Spring", "Autumn, Winter & Spring": the seasons the filter uses. */
export function seasonTag(months: number[]) {
  const names = SEASONS.filter((season) => season.months.some((month) => months.includes(month))).map((season) => season.name)
  if (names.length <= 1) return names[0] || ''
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`
}

const MONTH_WORDS = MONTHS.map((name, index) => ({ index: index + 1, re: new RegExp(`\\b${name.slice(0, 3)}[a-z]*\\b`, 'i') }))

/** Best guess at the months in an existing text such as "September to November and March to May". */
export function parseBestMonths(text: string) {
  const source = (text || '').toLowerCase()
  if (!source.trim()) return []
  if (/all year|year[- ]round/.test(source)) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
  const picked = new Set<number>()
  // "September to November", "Mar–May", "Oct-Dec"
  const range = /([a-z]{3,9})\s*(?:to|–|-|until)\s*([a-z]{3,9})/g
  let match: RegExpExecArray | null
  const monthOf = (word: string) => MONTH_WORDS.find((month) => month.re.test(word))?.index
  while ((match = range.exec(source))) {
    const from = monthOf(match[1])
    const to = monthOf(match[2])
    if (!from || !to) continue
    for (let month = from, guard = 0; guard < 12; guard += 1) {
      picked.add(month)
      if (month === to) break
      month = (month % 12) + 1
    }
  }
  for (const month of MONTH_WORDS) if (month.re.test(source)) picked.add(month.index)
  return [...picked].sort((a, b) => a - b)
}
