'use client'

import Link from 'next/link'
import { useState, useEffect, useRef } from 'react'
import {
  Menu,
  X,
  ChevronDown,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePathname } from 'next/navigation'
import { ASK_LABEL, BOOK_LABEL, askHref, bookHref } from '@/lib/cta'
import { useTrekLinks } from '@/components/trek-links'
import { GlobalAlertBanner } from '@/components/global-alert-banner'
import { WhatsAppIcon } from '@/components/whatsapp-icon'
import { FacebookIcon, InstagramIcon, YouTubeIcon, LinkedInIcon } from '@/components/social-icons'
import Image from 'next/image'
import { useSiteSettings } from '@/hooks/use-site-settings'
import { getActivities, getGuides, type PublicActivity, type TravelGuide } from '@/lib/api'
import { getActivityMenuColumn, getActivityMenuIcon, getActivityMenuLabel } from '@/lib/activity-menu'

type Guide = TravelGuide

interface GuideColumn {
  title: string
  items: Guide[]
}

interface ActivityColumn {
  title: string
  items: PublicActivity[]
}

type DestinationChild = { label: string; href: string }

const sortDestinationChildren = (items: DestinationChild[]) =>
  [...items].sort((a, b) => a.label.localeCompare(b.label))

/** "GELE TREKKING" (as stored in the admin) reads as "Gele Trekking": no all-caps labels. */
function displaySiteName(name?: string) {
  const value = name?.trim() || 'Gele Trekking'
  return value === value.toUpperCase() ? value.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()) : value
}

export function Navbar() {
  // One main button: on a trek page it opens the pre-booking form for that trek.
  const pathname = usePathname() || ""
  const onTrekPage = pathname.startsWith("/trek/")
  const trekSlug = onTrekPage ? decodeURIComponent(pathname.slice("/trek/".length).split("/")[0] || "") : ""
  const askLink = onTrekPage ? bookHref({ trek: trekSlug }) : askHref()
  const askLabel = onTrekPage ? BOOK_LABEL : ASK_LABEL
  const { settings, social } = useSiteSettings()
  const activitiesEnabled = settings.navigation?.activitiesEnabled ?? true

  const socialLinks = [
    { Icon: FacebookIcon, href: social.facebook, label: 'Facebook' },
    { Icon: InstagramIcon, href: social.instagram, label: 'Instagram' },
    { Icon: WhatsAppIcon, href: social.whatsapp, label: 'WhatsApp' },
    { Icon: YouTubeIcon, href: social.youtube, label: 'YouTube' },
    { Icon: LinkedInIcon, href: social.linkedin, label: 'LinkedIn' },
  ].filter((item) => item.href)

  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const serverTrekLinks = useTrekLinks()
  // Built from the server-loaded trek list (cached 5 min); no client refetch of /api/treks.
  const [destinationChildren] = useState<DestinationChild[]>(() =>
    sortDestinationChildren(serverTrekLinks.map((link) => ({ label: link.title, href: link.href })))
  )
  const [guideColumns, setGuideColumns] = useState<GuideColumn[]>([])
  const [activityColumns, setActivityColumns] = useState<ActivityColumn[]>([])
  const [expandedMobileMenu, setExpandedMobileMenu] = useState<Set<string>>(new Set())
  const dropdownCloseTimer = useRef<NodeJS.Timeout | null>(null)

  const openMenu = (menu: string) => {
    if (dropdownCloseTimer.current) {
      clearTimeout(dropdownCloseTimer.current)
      dropdownCloseTimer.current = null
    }
    setOpenDropdown(menu)
  }

  const closeMenuWithDelay = () => {
    if (dropdownCloseTimer.current) {
      clearTimeout(dropdownCloseTimer.current)
    }
    dropdownCloseTimer.current = setTimeout(() => {
      setOpenDropdown(null)
    }, 120)
  }

  const toggleMobileMenu = (menuName: string) => {
    setExpandedMobileMenu((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(menuName)) {
        newSet.delete(menuName)
      } else {
        newSet.add(menuName)
      }
      return newSet
    })
  }

  const isMobileMenuExpanded = (menuName: string) => expandedMobileMenu.has(menuName)

  // Map guides to mega-menu columns
  const mapGuidesToColumns = (guides: Guide[]): GuideColumn[] => {
    const columns: GuideColumn[] = [
      { title: 'Logistics', items: [] },
      { title: 'Health & Safety', items: [] },
      { title: 'Preparation', items: [] },
    ]

    guides.forEach((guide) => {
      const index = columns.findIndex((column) => column.title === guide.category)
      columns[index >= 0 ? index : 2].items.push(guide)
    })

    return columns.map((column) => ({
      ...column,
      items: column.items
        .sort((a, b) => {
          const orderDiff = (a.order || 0) - (b.order || 0)
          if (orderDiff !== 0) return orderDiff
          return a.title.localeCompare(b.title)
        })
        .slice(0, 5),
    }))
  }

  const mapActivitiesToColumns = (activities: PublicActivity[]): ActivityColumn[] => {
    const columns: ActivityColumn[] = [
      { title: 'Adventures', items: [] },
      { title: 'Wellness & Safety', items: [] },
      { title: 'Culture & Community', items: [] },
    ]

    activities.forEach((activity) => {
      const column = getActivityMenuColumn(activity)
      if (column === 'Adventures') {
        columns[0].items.push(activity)
      } else if (column === 'Wellness & Safety') {
        columns[1].items.push(activity)
      } else {
        columns[2].items.push(activity)
      }
    })

    return columns.map((column) => ({
      ...column,
      items: column.items
        .sort((a, b) => {
          const orderDiff = (a.displayOrder || 0) - (b.displayOrder || 0)
          if (orderDiff !== 0) return orderDiff
          const bTime = b.date ? new Date(b.date).getTime() : 0
          const aTime = a.date ? new Date(a.date).getTime() : 0
          return bTime - aTime
        })
        .slice(0, 5),
    }))
  }

  // Load guides from editable API data
  useEffect(() => {
    const loadGuides = async () => {
      try {
        const data = await getGuides()
        setGuideColumns(mapGuidesToColumns(data.guides || []))
      } catch (err) {
        console.error('Error loading guides:', err)
        setGuideColumns([])
      }
    }

    void loadGuides()
  }, [])

  // Load activities from database
  useEffect(() => {
    const loadActivities = async () => {
      try {
        const data = await getActivities()
        setActivityColumns(mapActivitiesToColumns(data || []))
      } catch (err) {
        console.error('Error loading activities:', err)
        setActivityColumns([])
      }
    }

    void loadActivities()
  }, [])

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <>
    <header
      className={cn(
        'fixed top-0 left-0 right-0 z-50 transition-colors duration-300',
        // See-through only over the trek-page photo hero; solid navy elsewhere (the homepage hero has its own navy text column).
        scrolled || !onTrekPage
          ? 'bg-brand-night/95 backdrop-blur-md'
          : // A darker band at the top keeps the white name and links readable over any photo.
            'bg-[linear-gradient(180deg,rgb(26_29_66/0.92)_0%,rgb(26_29_66/0.72)_100%)] backdrop-blur-sm'
      )}
    >
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Logo */}
        <Link href="/" className="flex min-h-11 items-center gap-2 group shrink-0">
          <Image
            src={settings.logoUrl || '/geletrekking.png'}
            alt=""
            width={36}
            height={36}
            className="h-9 w-9 rounded-md bg-white object-cover"
            loading="eager"
          />
          {/* The name shows on phones too. All-caps names from the admin are shown in normal case. */}
          <span className="text-[17px] font-medium leading-tight text-white transition-colors group-hover:text-white/80">
            {displaySiteName(settings.siteName)}
          </span>
        </Link>

        {/* Desktop Nav */}
        <ul className="hidden xl:flex items-center gap-0.5 2xl:gap-1">
          {/* Home */}
          <li>
            <Link
              href="/"
              className="px-2.5 2xl:px-3 py-2 text-[13px] 2xl:text-sm font-medium text-white/90 hover:text-white hover:bg-white/10 rounded-md transition-colors"
            >
              Home
            </Link>
          </li>

          {/* About us */}
          <li>
            <Link
              href="/about"
              className="px-2.5 2xl:px-3 py-2 text-[13px] 2xl:text-sm font-medium text-white/90 hover:text-white hover:bg-white/10 rounded-md transition-colors whitespace-nowrap"
            >
              About us
            </Link>
          </li>

          {/* Destinations */}
          <li
            className="relative"
            onMouseEnter={() => openMenu('Destinations')}
            onMouseLeave={closeMenuWithDelay}
          >
            <Link href="/destinations" onClick={() => setOpenDropdown(null)} className="flex items-center gap-1 px-2.5 2xl:px-3 py-2 text-[13px] 2xl:text-sm font-medium text-white/90 hover:text-white hover:bg-white/10 rounded-md transition-colors">
              Destinations
              <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 transition-transform duration-200',
                  openDropdown === 'Destinations' && 'rotate-180'
                )}
              />
            </Link>

            {openDropdown === 'Destinations' && (
              <div
                className="fixed left-1/2 top-16 -translate-x-1/2 pt-2"
                onMouseEnter={() => openMenu('Destinations')}
                onMouseLeave={closeMenuWithDelay}
              >
                <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden w-[calc(100vw-3rem)] max-w-6xl">
                  <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/70">
                    <p className="text-xs text-gray-500 font-semibold">Popular destinations</p>
                  </div>
                  <div className="p-4 max-h-[calc(100vh-10rem)] overflow-y-auto">
                  {destinationChildren.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2">
                      {destinationChildren.map((child: any) => (
                        <Link
                          key={child.label}
                          href={child.href}
                          className="block rounded-lg px-3 py-2 text-sm font-medium leading-snug text-gray-900 hover:bg-gray-100 hover:text-primary transition-colors"
                          onClick={() => setOpenDropdown(null)}
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="px-3 py-2.5 text-sm text-gray-500">No treks available</div>
                  )}
                  </div>
                  <div className="border-t border-gray-100 bg-gray-50 px-4 py-3">
                    <Link
                      href="/destinations"
                      className="inline-block text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
                      onClick={() => setOpenDropdown(null)}
                    >
                      View all destinations
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </li>

          {/* Activities - Mega Menu */}
          {activitiesEnabled && (
            <li
              className="relative"
              onMouseEnter={() => openMenu('Activities')}
              onMouseLeave={closeMenuWithDelay}
            >
              <button className="flex items-center gap-1 px-2.5 2xl:px-3 py-2 text-[13px] 2xl:text-sm font-medium text-white/90 hover:text-white hover:bg-white/10 rounded-md transition-colors">
                Activities
                <ChevronDown
                  className={cn(
                    'w-3.5 h-3.5 transition-transform duration-200',
                    openDropdown === 'Activities' && 'rotate-180'
                  )}
                />
              </button>

              {openDropdown === 'Activities' && (
                <div
                  className="absolute top-full left-1/2 -translate-x-1/2 pt-2"
                  onMouseEnter={() => openMenu('Activities')}
                  onMouseLeave={closeMenuWithDelay}
                >
                  <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden w-screen max-w-4xl">
                    <div className="grid grid-cols-3 gap-8 p-8">
                      {activityColumns.map((column) => (
                        <div key={column.title}>
                          <h3 className="font-medium text-gray-900 text-sm mb-4">
                            {column.title}
                          </h3>
                          <div className="space-y-3">
                            {column.items.length > 0 ? (
                              column.items.map((activity) => (
                                <Link
                                  key={activity._id}
                                  href={activity.slug ? `/activities/${activity.slug}` : '/activities'}
                                  className="group/item block"
                                  onClick={() => setOpenDropdown(null)}
                                >
                                  <div className="flex items-start gap-3">
                                    <div className="mt-1 rounded-lg bg-primary/10 p-2 group-hover/item:bg-primary/20 transition-colors">
                                      {(() => {
                                        const ItemIcon = getActivityMenuIcon(activity)
                                        return <ItemIcon className="w-4 h-4 text-primary" />
                                      })()}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-semibold text-gray-900 group-hover/item:text-primary transition-colors line-clamp-2">
                                        {getActivityMenuLabel(activity)}
                                      </p>
                                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                                        {activity.shortDescription || activity.description || ''}
                                      </p>
                                    </div>
                                  </div>
                                </Link>
                              ))
                            ) : (
                              <p className="text-sm text-gray-500">No activities available</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-gray-100 bg-gray-50 px-8 py-4">
                      <Link
                        href="/activities"
                        className="inline-block text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
                        onClick={() => setOpenDropdown(null)}
                      >
                        View all activities
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </li>
          )}

          {/* Plan your trip - Mega Menu */}
          <li
            className="relative"
            onMouseEnter={() => openMenu('Plan your trip')}
            onMouseLeave={closeMenuWithDelay}
          >
            <Link href="/guides" onClick={() => setOpenDropdown(null)} className="flex items-center gap-1 px-2.5 2xl:px-3 py-2 text-[13px] 2xl:text-sm font-medium text-white/90 hover:text-white hover:bg-white/10 rounded-md transition-colors whitespace-nowrap">
              Plan your trip
              <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 transition-transform duration-200',
                  openDropdown === 'Plan your trip' && 'rotate-180'
                )}
              />
            </Link>

            {openDropdown === 'Plan your trip' && (
              <div
                className="absolute top-full left-1/2 -translate-x-1/2 pt-2"
                onMouseEnter={() => openMenu('Plan your trip')}
                onMouseLeave={closeMenuWithDelay}
              >
                <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden w-screen max-w-4xl">
                  <div className="grid grid-cols-3 gap-8 p-8">
                    {guideColumns.map((column) => (
                      <div key={column.title}>
                        <h3 className="font-medium text-gray-900 text-sm mb-4">
                          {column.title}
                        </h3>
                        <div className="space-y-3">
                          {column.items.length > 0 ? (
                            column.items.map((guide) => (
                              <Link
                                key={guide._id || guide.id || guide.slug}
                                href={`/guides/${guide.slug}`}
                                className="group/item block"
                              >
                                <div className="flex items-start gap-3">
                                  <div className="mt-1 rounded-lg bg-primary/10 p-2 group-hover/item:bg-primary/20 transition-colors">
                                    {(() => {
                                      // Simple icon mapping for guide icons
                                      const iconMap: Record<string, string> = {
                                        CheckCircle: '✓',
                                        Heart: '♥',
                                        AlertCircle: '!',
                                        Smartphone: '📱',
                                        FileCheck: '✓',
                                        Shield: '🛡',
                                        Backpack: '🎒',
                                        CloudSun: '☀',
                                        FileBadge2: '📄',
                                        CircleHelp: '?',
                                      }
                                      return <span className="text-primary text-lg">{iconMap[guide.icon || ''] || '📌'}</span>
                                    })()}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-gray-900 group-hover/item:text-primary transition-colors line-clamp-2">
                                      {guide.title}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                                      {guide.description}
                                    </p>
                                  </div>
                                </div>
                              </Link>
                            ))
                          ) : (
                            <p className="text-sm text-gray-500">No guides available</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-gray-100 bg-gray-50 px-8 py-4">
                    <Link
                      href="/guides"
                      className="inline-block text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
                      onClick={() => setOpenDropdown(null)}
                    >
                      View all guides
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </li>

          {/* Gallery */}
          <li>
            <Link
              href="/gallery"
              className="px-2.5 2xl:px-3 py-2 text-[13px] 2xl:text-sm font-medium text-white/90 hover:text-white hover:bg-white/10 rounded-md transition-colors"
            >
              Gallery
            </Link>
          </li>

          {/* Blogs */}
          <li>
            <Link
              href="/blog"
              className="px-2.5 2xl:px-3 py-2 text-[13px] 2xl:text-sm font-medium text-white/90 hover:text-white hover:bg-white/10 rounded-md transition-colors"
            >
              Blogs
            </Link>
          </li>

          {/* FAQs */}
          <li>
            <Link
              href="/faq"
              className="px-2.5 2xl:px-3 py-2 text-[13px] 2xl:text-sm font-medium text-white/90 hover:text-white hover:bg-white/10 rounded-md transition-colors"
            >
              FAQs
            </Link>
          </li>

          {/* Contact */}
          <li>
            <Link
              href="/contact"
              className="px-2.5 2xl:px-3 py-2 text-[13px] 2xl:text-sm font-medium text-white/90 hover:text-white hover:bg-white/10 rounded-md transition-colors"
            >
              Contact
            </Link>
          </li>
        </ul>

        {/* CTA + Mobile button */}
        <div className="flex items-center gap-3">
          <div className="hidden xl:flex items-center gap-1.5">
            {socialLinks.map(({ Icon, href, label }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="w-8 h-8 rounded-md text-white/80 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
              >
                <Icon className="w-4 h-4" />
              </a>
            ))}
          </div>
          <Link
            href={askLink}
            className="hidden md:inline-flex h-9 items-center rounded-lg bg-brand-button px-3.5 text-sm font-medium text-white transition-colors hover:bg-brand-button-hover whitespace-nowrap"
          >
            {askLabel}
          </Link>
          <button
            className="xl:hidden flex h-11 w-11 items-center justify-center rounded-md text-white hover:bg-white/10 transition-colors"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile Nav */}
      {mobileOpen && (
        <div className="xl:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain bg-brand-night backdrop-blur-md border-t border-white/10">
          <div className="px-4 py-4 space-y-1">
            <Link
              href="/"
              className="block px-3 py-2.5 text-white font-medium hover:bg-white/10 rounded-md transition-colors"
              onClick={() => setMobileOpen(false)}
            >
              Home
            </Link>
            <Link
              href="/about"
              className="block px-3 py-2.5 text-white font-medium hover:bg-white/10 rounded-md transition-colors"
              onClick={() => setMobileOpen(false)}
            >
              About us
            </Link>

            {/* Mobile Destinations */}
            <div>
              <div className="flex items-center">
                <Link
                  href="/destinations"
                  className="flex-1 px-3 py-2.5 text-white font-medium hover:bg-white/10 rounded-md transition-colors"
                  onClick={() => {
                    setMobileOpen(false)
                    setExpandedMobileMenu(new Set())
                  }}
                >
                  Destinations
                </Link>
                <button
                  type="button"
                  className="flex h-11 w-11 items-center justify-center text-white hover:bg-white/10 rounded-md transition-colors"
                  onClick={() => toggleMobileMenu('destinations')}
                  aria-expanded={isMobileMenuExpanded('destinations')}
                  aria-label="Show Destinations menu"
                >
                  <ChevronDown
                    className={cn(
                      'w-4 h-4 transition-transform duration-200',
                      isMobileMenuExpanded('destinations') && 'rotate-180'
                    )}
                  />
                </button>
              </div>
              {isMobileMenuExpanded('destinations') && (
                <div className="mt-1 space-y-1 pl-4">
                  <Link
                    href="/destinations"
                    className="flex items-center justify-between rounded-md bg-white/10 px-3 py-2.5 text-sm font-semibold text-accent transition-colors hover:bg-white/15"
                    onClick={() => {
                      setMobileOpen(false)
                      setExpandedMobileMenu(new Set())
                    }}
                  >
                    View all destinations <span aria-hidden="true">→</span>
                  </Link>

                  {destinationChildren.map((child: any) => (
                    <Link
                      key={child.label}
                      href={child.href}
                      className="block px-3 py-3 text-white/70 text-sm hover:text-white hover:bg-white/10 rounded-md transition-colors"
                      onClick={() => {
                        setMobileOpen(false)
                        setExpandedMobileMenu(new Set())
                      }}
                    >
                      {child.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Mobile Activities */}
            {activitiesEnabled && (
              <div>
                <button
                  className="block w-full text-left px-3 py-2.5 text-white font-medium hover:bg-white/10 rounded-md transition-colors flex items-center justify-between"
                  onClick={() => toggleMobileMenu('activities')}
                aria-expanded={isMobileMenuExpanded('activities')}
                >
                  Activities
                  <ChevronDown
                    className={cn(
                      'w-4 h-4 transition-transform duration-200',
                      isMobileMenuExpanded('activities') && 'rotate-180'
                    )}
                  />
                </button>
                {isMobileMenuExpanded('activities') && (
                  <div className="mt-1 space-y-1 pl-4">
                    <Link
                      href="/activities"
                      className="flex items-center justify-between rounded-md bg-white/10 px-3 py-2.5 text-sm font-semibold text-accent transition-colors hover:bg-white/15"
                      onClick={() => {
                        setMobileOpen(false)
                        setExpandedMobileMenu(new Set())
                      }}
                    >
                      View all activities <span aria-hidden="true">→</span>
                    </Link>

                    {activityColumns.flatMap((column) =>
                      column.items.map((activity) => (
                        <Link
                          key={activity._id}
                          href={activity.slug ? `/activities/${activity.slug}` : '/activities'}
                          className="block px-3 py-3 text-white/70 text-sm hover:text-white hover:bg-white/10 rounded-md transition-colors"
                          onClick={() => {
                            setMobileOpen(false)
                            setExpandedMobileMenu(new Set())
                          }}
                        >
                          {getActivityMenuLabel(activity)}
                        </Link>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Mobile Plan your trip */}
            <div>
              <div className="flex items-center">
                <Link
                  href="/guides"
                  className="flex-1 px-3 py-2.5 text-white font-medium hover:bg-white/10 rounded-md transition-colors"
                  onClick={() => {
                    setMobileOpen(false)
                    setExpandedMobileMenu(new Set())
                  }}
                >
                  Plan your trip
                </Link>
                <button
                  type="button"
                  className="flex h-11 w-11 items-center justify-center text-white hover:bg-white/10 rounded-md transition-colors"
                  onClick={() => toggleMobileMenu('guides')}
                  aria-expanded={isMobileMenuExpanded('guides')}
                  aria-label="Show Plan your trip menu"
                >
                  <ChevronDown
                    className={cn(
                      'w-4 h-4 transition-transform duration-200',
                      isMobileMenuExpanded('guides') && 'rotate-180'
                    )}
                  />
                </button>
              </div>
              {isMobileMenuExpanded('guides') && (
                <div className="mt-1 space-y-1 pl-4">
                  <Link
                    href="/guides"
                    className="flex items-center justify-between rounded-md bg-white/10 px-3 py-2.5 text-sm font-semibold text-accent transition-colors hover:bg-white/15"
                    onClick={() => {
                      setMobileOpen(false)
                      setExpandedMobileMenu(new Set())
                    }}
                  >
                    View all planning guides <span aria-hidden="true">→</span>
                  </Link>

                  {guideColumns.flatMap((column) =>
                    column.items.map((guide) => (
                      <Link
                        key={guide._id || guide.id || guide.slug}
                        href={`/guides/${guide.slug}`}
                        className="block px-3 py-3 text-white/70 text-sm hover:text-white hover:bg-white/10 rounded-md transition-colors"
                        onClick={() => {
                          setMobileOpen(false)
                          setExpandedMobileMenu(new Set())
                        }}
                      >
                        {guide.title}
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>

            <Link
              href="/gallery"
              className="block px-3 py-2.5 text-white font-medium hover:bg-white/10 rounded-md transition-colors"
              onClick={() => setMobileOpen(false)}
            >
              Gallery
            </Link>
            <Link
              href="/blog"
              className="block px-3 py-2.5 text-white font-medium hover:bg-white/10 rounded-md transition-colors"
              onClick={() => setMobileOpen(false)}
            >
              Blogs
            </Link>
            <Link
              href="/faq"
              className="block px-3 py-2.5 text-white font-medium hover:bg-white/10 rounded-md transition-colors"
              onClick={() => setMobileOpen(false)}
            >
              FAQs
            </Link>
            <Link
              href="/contact"
              className="block px-3 py-2.5 text-white font-medium hover:bg-white/10 rounded-md transition-colors"
              onClick={() => setMobileOpen(false)}
            >
              Contact
            </Link>

            <div className="pt-4 border-t border-white/10">
              <div className="flex items-center justify-center gap-2 pb-4">
                {socialLinks.map(({ Icon, href, label }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="w-11 h-11 rounded-md text-white/80 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                ))}
              </div>
              <Link
                href={askLink}
                className="flex min-h-12 items-center justify-center rounded-[10px] bg-brand-button px-4 font-medium text-white transition-colors hover:bg-brand-button-hover"
                onClick={() => setMobileOpen(false)}
              >
                {askLabel}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
    {/* Offset the fixed header while retaining each page's existing top padding. */}
    <div className="pt-16 -mb-16">
      <GlobalAlertBanner />
    </div>
    </>
  )
}
