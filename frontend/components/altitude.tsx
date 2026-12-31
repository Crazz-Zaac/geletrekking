import { cn } from '@/lib/utils'

export function formatMetres(metres: number) {
  return `${Math.round(metres).toLocaleString('en-US')} m`
}

/** Altitude as a guide writes it: "▲ 5,545 m", figures in Roboto Mono, the ▲ in brand orange. */
export function Alt({ metres, className }: { metres: number; className?: string }) {
  return (
    <span className={cn('whitespace-nowrap font-mono tabular-nums', className)}>
      <span aria-hidden="true" className="relative -top-px mr-1 text-[0.75em] text-brand-orange">▲</span>
      {formatMetres(metres)}
    </span>
  )
}
