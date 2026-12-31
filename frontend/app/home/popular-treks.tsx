'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import type { TrekCardData } from '@/components/trek-card-compact'
import { TrekCardPlain } from '@/components/trek-card-plain'

const PER_VIEW = 6
const ALL = 'All'

/**
 * Homepage "Treks": region filter chips over a 3-column grid. `treks` arrives
 * already ranked: featured treks in their admin order first, then the rest.
 */
export function PopularTreks({ treks, totalCount, heading }: { treks: TrekCardData[]; totalCount: number; heading: string }) {
  const [region, setRegion] = useState<string>(ALL)

  const regions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const trek of treks) counts.set(trek.region, (counts.get(trek.region) ?? 0) + 1)
    // Every region gets a chip, so every trek can be reached; "Other" goes last.
    return [...counts.entries()].sort((a, b) => Number(a[0] === 'Other') - Number(b[0] === 'Other') || b[1] - a[1])
  }, [treks])

  const shown = useMemo(
    () => (region === ALL ? treks : treks.filter((trek) => trek.region === region)).slice(0, PER_VIEW),
    [region, treks]
  )

  const viewAllHref = region === ALL ? '/destinations' : `/destinations?region=${encodeURIComponent(region)}`
  const viewAllCount = region === ALL ? totalCount : regions.find(([name]) => name === region)?.[1] ?? 0

  return (
    <section id="treks" className="scroll-mt-16 py-16 md:py-24" aria-labelledby="treks-heading">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="mb-3 text-sm text-brand-ink-3">Treks</p>
            <h2 id="treks-heading" className="max-w-[22ch] text-[32px] font-light leading-[1.12] tracking-[-0.01em] md:text-[40px]">{heading}</h2>
          </div>
          {regions.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter treks by region">
              {[[ALL, treks.length] as const, ...regions].map(([name, count]) => {
                const active = region === name
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRegion(name)}
                    className={cn(
                      'inline-flex h-11 items-center gap-1 rounded-full border px-3.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange-ink sm:h-9',
                      active ? 'border-brand-navy bg-brand-navy text-white' : 'border-brand-line-2 text-brand-ink-2 hover:bg-brand-raised'
                    )}
                  >
                    {name}
                    <span className={cn('font-mono text-xs', active ? 'text-white/70' : 'text-brand-ink-3')}>{count}</span>
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>

        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((trek) => (
            <TrekCardPlain key={trek.id} trek={trek} />
          ))}
        </div>

        <p className="mt-10">
          <Link href={viewAllHref} className="font-medium text-brand-orange-ink underline underline-offset-4 transition-colors hover:text-brand-navy">
            See all {viewAllCount > 0 ? `${viewAllCount} ` : ''}{region === ALL ? 'treks' : `${region} treks`}
          </Link>
        </p>
      </div>
    </section>
  )
}
