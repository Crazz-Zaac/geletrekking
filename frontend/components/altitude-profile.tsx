import { Alt, formatMetres } from '@/components/altitude'
import type { ItineraryRow } from '@/lib/trek-itinerary'

type ChartRow = ItineraryRow & { altitude: number }

const HEIGHT = 300
const BASELINE = 264
const TOP = 64
const LEFT = 48

type Box = { left: number; right: number; top: number; bottom: number }
type Anchor = 'start' | 'middle' | 'end'
type Spot = { x: number; y: number; anchor: Anchor }

const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

/** One drawing of the profile at a given width (a wide one for desktop, a narrow one for phones). */
function ProfileSvg({
  rows,
  width,
  fontSize,
  className,
  onSelect,
}: {
  rows: ChartRow[]
  width: number
  fontSize: number
  className?: string
  onSelect?: (day: number) => void
}) {
  const right = width - 16
  const altitudes = rows.map((row) => row.altitude)
  const highest = Math.max(...altitudes)
  // Passes and summits reached during a day sit above that day's overnight stop; the scale makes room for them.
  const reached = rows.flatMap((row) => (row.alsoReached && row.alsoReached.metres > row.altitude ? [row.alsoReached.metres] : []))
  const lo = Math.floor(Math.min(...altitudes) / 1000) * 1000
  const top = Math.max(highest, ...reached, lo + 1000)
  const span = Math.floor(top / 1000) * 1000 - lo
  const step = span > 5000 ? 2000 : 1000
  const ticks: number[] = []
  for (let tick = lo; tick <= top; tick += step) ticks.push(tick)

  const n = rows.length
  const xOf = (index: number) => (n === 1 ? (LEFT + right) / 2 : LEFT + (index * (right - LEFT)) / (n - 1))
  const yOf = (altitude: number) => BASELINE - ((altitude - lo) / (top - lo)) * (BASELINE - TOP)
  const points = rows.map((row, index) => [xOf(index), yOf(row.altitude)] as const)
  const curve = points
    .map(([x, y], index) => {
      if (index === 0) return `M${x.toFixed(1)},${y.toFixed(1)}`
      const [px, py] = points[index - 1]
      const mid = ((px + x) / 2).toFixed(1)
      return `C${mid},${py.toFixed(1)} ${mid},${y.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const area = `${curve} L${xOf(n - 1).toFixed(1)},${BASELINE} L${LEFT},${BASELINE} Z`

  const peakIndex = altitudes.indexOf(highest)
  const peak = rows[peakIndex]
  const peakX = xOf(peakIndex)
  const peakText = `${peak.place} ▲ ${formatMetres(highest)}`

  // Labels: each tries a few spots and takes the first that stays inside the chart and clears
  // the labels already placed and the "also reached" stems. Mono glyphs are about 0.62em wide.
  const boxOf = (text: string, { x, y, anchor }: Spot): Box => {
    const w = Array.from(text).length * fontSize * 0.62
    const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2
    return { left, right: left + w, top: y - fontSize, bottom: y + fontSize * 0.3 }
  }
  const taken: Box[] = []
  const place = (text: string, spots: Spot[]): Spot => {
    const fits = spots.find((spot) => {
      const box = boxOf(text, spot)
      return box.left >= 2 && box.right <= width - 2 && box.top >= 2 && !taken.some((other) => overlaps(box, other))
    })
    const chosen = fits ?? spots[0]
    taken.push(boxOf(text, chosen))
    return chosen
  }
  const above = (x: number, y: number): Spot[] => [
    { x, y, anchor: 'middle' },
    { x: x + 6, y, anchor: 'end' },
    { x: x - 6, y, anchor: 'start' },
  ]
  const extras = rows.flatMap((row, index) => {
    const extra = row.alsoReached
    if (!extra || extra.metres <= row.altitude) return []
    const x = xOf(index)
    const y = yOf(extra.metres)
    taken.push({ left: x - 6, right: x + 6, top: y - 6, bottom: yOf(row.altitude) - 4 })
    return [{ row, extra, x, y, text: `${extra.name} ${formatMetres(extra.metres)}` }]
  })
  const peakSpot = place(peakText, [...above(peakX, yOf(highest) - 14), { x: peakX, y: yOf(highest) - 14 - fontSize * 1.3, anchor: 'middle' }])
  const extraSpots = extras.map(({ x, y, text }) =>
    place(text, [
      ...above(x, y - 11),
      { x: x - 10, y: y + fontSize * 0.35, anchor: 'end' },
      { x: x + 10, y: y + fontSize * 0.35, anchor: 'start' },
      { x, y: y - 11 - fontSize * 1.3, anchor: 'middle' },
    ])
  )
  const labelEvery = Math.max(1, Math.ceil(n / ((right - LEFT) / (fontSize * 2.6))))
  const column = (right - LEFT) / Math.max(n - 1, 1)

  return (
    <svg viewBox={`0 0 ${width} ${HEIGHT}`} className={className} aria-hidden="true" style={{ fontSize }}>
      <g>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={LEFT} x2={right} y1={yOf(tick)} y2={yOf(tick)} className="stroke-brand-line" />
            <text x={LEFT - 8} y={yOf(tick) + 4} textAnchor="end" className="fill-brand-ink-3 font-mono">
              {tick.toLocaleString('en-US')}
            </text>
          </g>
        ))}
      </g>
      <path d={area} className="fill-brand-yellow-soft" />
      <path d={curve} fill="none" className="stroke-brand-navy" strokeWidth={2} strokeLinecap="round" />
      {rows.map((row, index) => {
        const isPeak = index === peakIndex
        return (
          <circle
            key={row.day}
            cx={xOf(index)}
            cy={yOf(row.altitude)}
            r={isPeak ? 5.5 : 3.5}
            strokeWidth={1.5}
            strokeDasharray={!isPeak && row.isAcclimatisation ? '2 2' : undefined}
            className={
              isPeak
                ? 'fill-brand-orange stroke-brand-navy'
                : row.isAcclimatisation
                  ? 'fill-brand-mist stroke-brand-ink-3'
                  : 'fill-brand-mist stroke-brand-navy'
            }
          />
        )
      })}
      <text x={peakSpot.x} y={peakSpot.y} textAnchor={peakSpot.anchor} className="fill-brand-navy font-mono font-medium">
        {peakText}
      </text>
      {/* "Also reached": a second marker above the day, joined to the line by a dashed stroke. */}
      {extras.map(({ row, x, y, text }, index) => (
        <g key={`also-${row.day}`} data-also-reached={row.day}>
          <line x1={x} x2={x} y1={yOf(row.altitude) - 4} y2={y + 5} className="stroke-brand-navy" strokeWidth={1.5} strokeDasharray="3 3" />
          <path d={`M${x.toFixed(1)},${(y - 5).toFixed(1)} L${(x + 5).toFixed(1)},${(y + 4).toFixed(1)} L${(x - 5).toFixed(1)},${(y + 4).toFixed(1)} Z`} className="fill-brand-orange stroke-brand-navy" strokeWidth={1.5} strokeLinejoin="round" />
          <text x={extraSpots[index].x} y={extraSpots[index].y} textAnchor={extraSpots[index].anchor} className="fill-brand-navy font-mono font-medium">
            {text}
          </text>
        </g>
      ))}
      {rows.map((row, index) =>
        index % labelEvery === 0 || index === n - 1 ? (
          <text key={row.day} x={xOf(index)} y={HEIGHT - 12} textAnchor="middle" className="fill-brand-ink-3 font-mono">
            {row.day}
          </text>
        ) : null
      )}
      {onSelect
        ? rows.map((row, index) => (
            <rect
              key={row.day}
              x={xOf(index) - column / 2}
              y={0}
              width={column}
              height={HEIGHT}
              fill="transparent"
              className="cursor-pointer"
              onClick={() => onSelect(row.day)}
            >
              <title>{`Day ${row.day}, ${row.place}, ${formatMetres(row.altitude)}`}</title>
            </rect>
          ))
        : null}
    </svg>
  )
}

/**
 * Overnight altitude by day, drawn from the trek's itinerary (Admin > Treks > Itinerary).
 * Rendered as static SVG, so it needs no JavaScript and reads the same everywhere.
 */
export function AltitudeProfile({
  rows,
  highestPoint,
  highestPointPlace,
  onSelect,
}: {
  rows: ChartRow[]
  /** The trek's highest point, which can be above any overnight stop (e.g. Kala Patthar). */
  highestPoint?: number
  highestPointPlace?: string
  /** Admin preview: click a day to open it. */
  onSelect?: (day: number) => void
}) {
  if (rows.length < 2) return null
  const highest = Math.max(...rows.map((row) => row.altitude))
  const peak = rows.find((row) => row.altitude === highest) as ChartRow
  const first = rows[0]
  const extras = rows.filter((row) => row.alsoReached && row.alsoReached.metres > row.altitude)
  const label = `Overnight altitude by day, from ${formatMetres(first.altitude)} in ${first.place} to ${formatMetres(highest)} at ${peak.place} on day ${peak.day}${
    rows[rows.length - 1].altitude < highest ? ' and back down' : ''
  }.${extras.map((row) => ` Day ${row.day} also reaches ${row.alsoReached!.name}, ${formatMetres(row.alsoReached!.metres)}.`).join('')}`

  return (
    <figure className="mb-8 mt-2">
      <div role="img" aria-label={label}>
        <ProfileSvg rows={rows} width={960} fontSize={11} className="hidden h-auto w-full sm:block" onSelect={onSelect} />
        <ProfileSvg rows={rows} width={440} fontSize={13} className="h-auto w-full sm:hidden" onSelect={onSelect} />
      </div>
      <figcaption className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-brand-ink-3">
        <span>Overnight altitude, metres, by day</span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full border-[1.5px] border-brand-navy bg-brand-orange" />
          Highest night
        </span>
        {rows.some((row) => row.isAcclimatisation) ? (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full border-[1.5px] border-dashed border-brand-ink-3" />
            Rest day for acclimatisation
          </span>
        ) : null}
        {extras.length > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3">
              <path d="M6,1.5 L10.5,10 L1.5,10 Z" className="fill-brand-orange stroke-brand-navy" strokeWidth={1.5} strokeLinejoin="round" />
            </svg>
            Also reached that day
          </span>
        ) : null}
        {highestPoint && highestPoint > highest ? (
          <span>
            Highest point <Alt metres={highestPoint} className="text-brand-ink-2" />
            {highestPointPlace ? ` ${highestPointPlace}` : ''}
          </span>
        ) : null}
      </figcaption>
    </figure>
  )
}
