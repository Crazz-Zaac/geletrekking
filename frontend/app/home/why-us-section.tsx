import Image from 'next/image'
import Link from 'next/link'
import type { AdminAboutTeamMember } from '@/lib/api'
import { COMPANY_FOUNDED_YEAR, FOUNDER_LEADER_SINCE_YEAR, FOUNDER_SINCE_YEAR } from '@/lib/site-metrics'

/** Three specific reasons as text, next to Gele's photo (name and photo from Admin > About > Team). */
export function WhyUsSection({ founder }: { founder: AdminAboutTeamMember | null }) {
  const name = founder?.name || 'Gele Bishokarma'
  return (
    <section className="border-y border-brand-line bg-white py-16 md:py-24" aria-labelledby="why-heading">
      <div className="mx-auto grid max-w-[1200px] items-start gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <div>
          <p className="mb-3 text-sm text-brand-ink-3">Why trek with us</p>
          <h2 id="why-heading" className="max-w-[22ch] text-[32px] font-light leading-[1.12] tracking-[-0.01em] md:text-[40px]">
            An independent trekking company, personally run by the guide himself.
          </h2>
          <div className="mt-8 grid grid-cols-[96px_1fr] items-center gap-5">
            {founder?.imageUrl ? (
              <Image src={founder.imageUrl} alt={name} width={192} height={192} className="h-24 w-24 rounded-xl object-cover object-top" />
            ) : (
              <span aria-hidden="true" className="h-24 w-24 rounded-xl bg-brand-raised" />
            )}
            <p className="text-sm text-brand-ink-2">
              <b className="block text-[15px] font-medium text-brand-navy">{name}</b>
              Founder and lead guide. Highly Commended in the Exodus Leader Awards 2016.
            </p>
          </div>
        </div>

        <div>
          <div className="border-t border-brand-line py-6">
            <h3 className="text-2xl leading-[30px]">Gele leads your trek</h3>
            <p className="mt-2 max-w-[46ch] text-brand-ink-2">
              He has worked on these trails since {FOUNDER_SINCE_YEAR} and led treks since {FOUNDER_LEADER_SINCE_YEAR}, for Intrepid and Exodus before he founded
              Gele Trekking in {COMPANY_FOUNDED_YEAR}. He still leads most trips himself.
            </p>
          </div>
          <div className="border-t border-brand-line py-6">
            <h3 className="text-2xl leading-[30px]">One porter per guest</h3>
            <p className="mt-2 max-w-[46ch] text-brand-ink-2">Each porter carries no more than 10–15 kg, depending on the length of the trek.</p>
          </div>
          <div className="border-y border-brand-line py-6">
            <h3 className="text-2xl leading-[30px]">Book on a small deposit</h3>
            <p className="mt-2 max-w-[46ch] text-brand-ink-2">
              Confirm with a 15–20% deposit and pay the rest by bank transfer before the trek or in cash when you arrive. Change your dates free of charge
              within a year.{' '}
              <Link href="/terms-and-conditions" className="font-medium text-brand-orange-ink underline underline-offset-4 transition-colors hover:text-brand-navy">
                Payment terms
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
