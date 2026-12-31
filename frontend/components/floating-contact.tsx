'use client'

import { usePathname } from 'next/navigation'
import { useIsAdminRoute } from '@/hooks/use-is-admin-route'
import { useSiteSettings } from '@/hooks/use-site-settings'
import { getContactLinks } from '@/lib/contact-links'
import { WhatsAppIcon } from '@/components/whatsapp-icon'

/**
 * The site's one floating element: "WhatsApp Gele", bottom right.
 * Not on trek pages (their price panel and bottom bar carry the contact) or
 * on the booking forms, which need the whole phone screen.
 */
export function FloatingContact() {
  const pathname = usePathname()
  const isAdminRoute = useIsAdminRoute()
  const { settings, social } = useSiteSettings()
  const { whatsappUrl } = getContactLinks(settings.email, social.whatsapp, settings.phone)

  const hidden =
    isAdminRoute ||
    !whatsappUrl ||
    pathname.startsWith('/trek/') ||
    pathname === '/book' ||
    pathname.startsWith('/private-booking')
  if (hidden) return null

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp Gele"
      className="fixed bottom-4 right-4 z-[60] inline-flex h-12 w-12 items-center justify-center gap-2 rounded-full bg-[#25D366] text-sm font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.12)] transition-colors hover:bg-[#1EBE5A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange-ink focus-visible:ring-offset-2 sm:bottom-6 sm:right-6 sm:h-11 sm:w-auto sm:px-4"
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <WhatsAppIcon className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp Gele</span>
    </a>
  )
}
