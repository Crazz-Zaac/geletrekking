import { FOUNDER_LEADER_SINCE_YEAR, FOUNDER_SINCE_YEAR, SITE_METRICS } from '@/lib/site-metrics'

const FACTS = [
  { figure: SITE_METRICS.trekkersGuided, label: 'Trekkers guided by Gele' },
  { figure: String(FOUNDER_SINCE_YEAR), label: 'First season, as a porter' },
  { figure: String(FOUNDER_LEADER_SINCE_YEAR), label: 'Leading treks since' },
  { figure: '1 : 1', label: 'One porter for every guest' },
]

/** Proof in numbers: plain figures, no boxes. */
export function StatsBar() {
  return (
    <div className="border-b border-brand-line py-12 md:py-16">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
      <dl className="grid grid-cols-2 gap-8 md:grid-cols-4">
        {FACTS.map(({ figure, label }) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="mt-2 text-sm text-brand-ink-2">{label}</dt>
            <dd className="font-mono text-[32px] font-medium leading-none">{figure}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-8 text-sm text-brand-ink-3">Gele’s trekkers have mostly come from Europe, the USA and Australia.</p>
      </div>
    </div>
  )
}
