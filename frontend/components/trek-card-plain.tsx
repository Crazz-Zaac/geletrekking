import Image from 'next/image'
import Link from 'next/link'
import type { TrekCardData } from '@/components/trek-card-compact'
import { Alt } from '@/components/altitude'
import { getTrekPath } from '@/lib/trek-path'
import { cn } from '@/lib/utils'

/** A trek as a plain card: photo, name, short summary (if set), days, difficulty, ▲ altitude and price. The whole card is the link. */
export function TrekCardPlain({ trek, className, sizes, eager = false }: { trek: TrekCardData; className?: string; sizes?: string; /** First card on a page: load its photo first. */ eager?: boolean }) {
  const onOffer = Boolean(trek.hasOffer && trek.offerDiscountPercent)
  return (
    <Link href={getTrekPath(trek)} className={cn('group block text-brand-navy', className)}>
      <span className="relative block aspect-[4/3] overflow-hidden rounded-xl bg-brand-raised">
        <Image src={trek.image} alt={trek.title} fill sizes={sizes ?? '(max-width: 767px) calc(100vw - 40px), (max-width: 1279px) 30vw, 370px'} quality={60} className="object-cover" {...(eager ? { preload: true, fetchPriority: 'high' as const, loading: 'eager' as const } : {})} />
      </span>
      <h3 className="mt-4 text-[22px] font-normal leading-7 decoration-1 underline-offset-4 group-hover:underline">{trek.title}</h3>
      {trek.shortSummary ? <span className="mt-1 block text-[15px] leading-6 text-brand-ink-2">{trek.shortSummary}</span> : null}
      <span className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-brand-ink-2">
        {trek.duration > 0 ? <span>{trek.duration} days</span> : null}
        {trek.difficulty ? <span>{trek.difficulty}</span> : null}
        {trek.maxAltitude > 0 ? <Alt metres={trek.maxAltitude} className="text-[13px]" /> : null}
      </span>
      <span className="mt-2.5 block text-sm text-brand-ink-3">
        From <span className="font-mono text-[15px] font-medium text-brand-navy">${trek.price.toLocaleString('en-US')}</span> per person
        {onOffer ? (
          <span className="ml-2 rounded bg-brand-yellow px-1.5 py-0.5 text-xs text-brand-navy">Save {trek.offerDiscountPercent}%</span>
        ) : null}
      </span>
    </Link>
  )
}
