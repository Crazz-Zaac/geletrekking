import Link from 'next/link'
import { ASK_LABEL, BUTTON_PRIMARY, askHref } from '@/lib/cta'
import { WHATSAPP_URL } from '@/lib/contact-links'

/** Closing line of the homepage: one main button, WhatsApp as a quiet link. */
export function BookingCTA({ whatsappUrl }: { whatsappUrl?: string }) {
  return (
    <section className="border-t border-brand-line py-16 md:py-24" aria-labelledby="ask-heading">
      <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-[1.2fr_1fr] lg:gap-12">
        <h2 id="ask-heading" className="max-w-[18ch] text-[32px] font-light leading-[1.12] tracking-[-0.01em] md:text-[40px]">
          Tell Gele your dates and fitness, and he’ll suggest the trek that fits
        </h2>
        <div className="grid justify-items-start gap-4">
          <p className="text-brand-ink-2">Replies usually come within a few hours, Nepal time. Nothing to pay until you decide.</p>
          <Link href={askHref()} className={BUTTON_PRIMARY}>{ASK_LABEL}</Link>
          <a href={whatsappUrl || WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium text-brand-orange-ink underline underline-offset-4 transition-colors hover:text-brand-navy">
            Or message on WhatsApp
          </a>
        </div>
      </div>
    </section>
  )
}
