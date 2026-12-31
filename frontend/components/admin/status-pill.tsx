import { PILL_CLASS, type PillTone } from '@/lib/booking-status'
import { cn } from '@/lib/utils'

/** A small status word with a dot: "New", "Deposit due", "Open". */
export function Pill({ tone, children, className }: { tone: PillTone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-medium', PILL_CLASS[tone], className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  )
}
