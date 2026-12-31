import Image from "next/image";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { PreBookingForm, type PreBookingPreset } from "@/components/pre-booking-form";
import { getAdminSettings, getTreks } from "@/lib/api";
import type { Trek } from "@/lib/data";
import { PRE_BOOKING_PACKAGES } from "@/lib/booking-form-config";
import { addCalendarDays, parseCalendarDate } from "@/lib/trek-availability";
import { CalendarDays, Mail, MapPinned, Users } from "lucide-react";

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || "";

/**
 * The trip chosen on a trek page: /book?trek=<slug>&date=<YYYY-MM-DD>&package=<economic|comfort>.
 * Unknown treks, bad dates and other packages are ignored.
 */
function presetFromLink(params: SearchParams, treks: Trek[]): PreBookingPreset | undefined {
  const slug = first(params.trek).toLowerCase();
  const trek = slug ? treks.find((item) => item.slug?.toLowerCase() === slug || item.id === slug) : undefined;
  if (!trek) return undefined;

  const date = first(params.date);
  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && parseCalendarDate(date) ? date : undefined;
  // End date: the departure's own, or the trek's length from the start date.
  const departure = startDate ? trek.availabilityRanges?.find((range) => range.startDate === startDate) : undefined;
  const endDate = departure?.endDate || (startDate && trek.duration > 0 ? addCalendarDays(startDate, trek.duration - 1) : undefined);

  const pkg = first(params.package).toLowerCase();
  const packageTier = PRE_BOOKING_PACKAGES.find((name) => name.toLowerCase() === pkg);

  return { trekTitle: trek.title, startDate, endDate, packageTier };
}

export default async function BookPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [treks, settings, params] = await Promise.all([getTreks(), getAdminSettings(), searchParams]);
  const preset = presetFromLink(params, treks);
  const heroImageUrl = (settings.bookingHeroImageUrl || "").trim();

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background pt-16">
        <section className="relative overflow-hidden border-b border-border py-10 md:py-14">
          {heroImageUrl ? (
            <div className="absolute inset-0">
              <Image
                src={heroImageUrl}
                alt="Booking page hero background"
                fill
                sizes="100vw"
                preload
                fetchPriority="high"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-black/60" />
            </div>
          ) : (
            <div className="absolute inset-0 bg-white" />
          )}
          <div className="container relative z-10 mx-auto px-4 md:px-6 text-center">
            <h1 className={heroImageUrl ? "text-4xl md:text-5xl font-light text-white text-balance" : "text-4xl md:text-5xl font-light text-foreground text-balance"}>Pre-booking Form</h1>
          </div>
        </section>

        <section className="py-10 md:py-14">
          <div className="container mx-auto px-4 md:px-6">
            <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-14">
              <div className="sm:rounded-2xl sm:border sm:border-border sm:bg-card sm:p-8 sm:shadow-sm">
                <p className="mb-6 text-sm text-muted-foreground md:text-base">
                  Tell us about your trip so we can check your dates and prepare the next steps. It takes only a few minutes. We don't ask for your date of birth, gender or passport details here; we only need them once your booking is confirmed.
                </p>
                {/* Keyed by the link, so following another trek's link starts from that trek. */}
                <PreBookingForm key={JSON.stringify(preset ?? null)} treks={treks} requireTrek preset={preset} />
              </div>

              <aside aria-label="Good to know" className="space-y-6">
                {[
                  { icon: MapPinned, title: "Not sure which trek?", text: "Choose \"Custom trek route / not sure yet\" and we'll help you decide." },
                  { icon: CalendarDays, title: "Flexible dates are welcome", text: "If your dates are approximate, pick your best estimate and tell us under Additional Information." },
                  { icon: Users, title: "Groups and private trips", text: "Choose your group size, and Group or Private, in the first step." },
                  { icon: Mail, title: "Reply within a few hours", text: "Gele replies within a few hours, Nepal time, to the email address you give in the form." },
                ].map(({ icon: Icon, title, text }) => (
                  <div key={title} className="flex items-start gap-3">
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                    <div>
                      <h3 className="text-sm font-medium text-foreground">{title}</h3>
                      <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
                    </div>
                  </div>
                ))}
              </aside>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
