'use client';

import { m } from 'framer-motion';
import { Navbar } from '@/components/navbar';
import { Footer } from '@/components/footer';
import { TrekCard } from '@/components/trek-card';
import { AnnouncementBanner } from '@/components/announcement-banner';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { getBookableDepartures } from '@/lib/trek-availability';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { getTreks } from '@/lib/api';
import type { Trek } from '@/lib/data';
import { SlidersHorizontal, X, Scale, CalendarDays } from 'lucide-react';

/** Trek difficulty levels, easiest first (same as the admin trek form). */
const DIFFICULTY_ORDER: Trek['difficulty'][] = ['Easy', 'Moderate', 'Challenging', 'Hard'];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

const formatMonth = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const departureSummary = (dates: string[]) => {
  const shown = dates.slice(0, 3).map((date) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }));
  return `${shown.join(', ')}${dates.length > 3 ? ` +${dates.length - 3} more` : ''}`;
};

function DestinationsPageContent({ initialTreks }: { initialTreks: Trek[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [trekList, setTrekList] = useState(initialTreks);
  const [isLoadingTreks, setIsLoadingTreks] = useState(initialTreks.length === 0);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  useEffect(() => {
    // Data is rendered on the server; only fetch in the browser as a fallback.
    if (initialTreks.length > 0) return;
    const loadTreks = async () => {
      try {
        const apiTreks = await getTreks();
        if (apiTreks.length > 0) {
          setTrekList(apiTreks);
        }
      } finally {
        setIsLoadingTreks(false);
      }
    };

    void loadTreks();
  }, [initialTreks.length]);

  const normalizeRegion = (value: string | null) => {
    if (!value) return '';
    const normalized = value.toLowerCase().replace(' region', '').trim();
    const match = trekList.find((trek) => {
      const region = trek.region.toLowerCase();
      return region === normalized || region.includes(normalized);
    });
    return match?.region || '';
  };

  const getSeasonsFromBestSeason = (bestSeason: string) => {
    const text = bestSeason.toLowerCase();
    const seasons = new Set<string>();

    if (/mar|apr|may|spring/.test(text)) seasons.add('spring');
    if (/jun|jul|aug|summer/.test(text)) seasons.add('summer');
    if (/sep|oct|nov|autumn|fall/.test(text)) seasons.add('autumn');
    if (/dec|jan|feb|winter/.test(text)) seasons.add('winter');

    return seasons;
  };

  const selectedRegion = normalizeRegion(searchParams.get('region'));
  const selectedDifficulty = searchParams.get('difficulty') ?? '';
  const selectedDuration = searchParams.get('duration') ?? '';
  const selectedSeason = (searchParams.get('season') ?? '').toLowerCase();
  const selectedSort = searchParams.get('sort') ?? 'nameAsc';

  // Months with a departure that can still be booked, for visitors who plan around dates.
  const today = new Date().toISOString().slice(0, 10);
  const departuresByTrek = useMemo(
    () => new Map(trekList.map((trek) => [trek.id, getBookableDepartures(trek.availabilityRanges ?? [], today)])),
    [trekList, today]
  );
  const monthOptions = useMemo(() => {
    const counts = new Map<string, number>();
    departuresByTrek.forEach((departures) => {
      new Set(departures.map((departure) => departure.startDate.slice(0, 7))).forEach((month) => counts.set(month, (counts.get(month) ?? 0) + 1));
    });
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [departuresByTrek]);
  const requestedMonth = searchParams.get('month') ?? '';
  const selectedMonth = monthOptions.some(([month]) => month === requestedMonth) ? requestedMonth : '';
  const departuresInMonth = (trekId: string) => (departuresByTrek.get(trekId) ?? []).filter((departure) => departure.startDate.startsWith(selectedMonth));

  const updateFilters = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());

    Object.entries(updates).forEach(([key, value]) => {
      if (!value) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    });

    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  };

  const matchesDuration = (duration: number) => {
    if (!selectedDuration) return true;
    if (selectedDuration === 'short') return duration <= 10;
    if (selectedDuration === 'medium') return duration >= 11 && duration <= 14;
    if (selectedDuration === 'long') return duration >= 15;
    return true;
  };

  const filteredTreks = trekList.filter((trek) => {
    const regionMatch = selectedRegion ? trek.region === selectedRegion : true;
    const difficultyMatch = selectedDifficulty ? trek.difficulty === selectedDifficulty : true;
    const durationMatch = matchesDuration(trek.duration);
    const seasonMatch = selectedSeason ? getSeasonsFromBestSeason(trek.bestSeason).has(selectedSeason) : true;

    const monthMatch = selectedMonth ? departuresInMonth(trek.id).length > 0 : true;

    return regionMatch && difficultyMatch && durationMatch && seasonMatch && monthMatch;
  });

  const regionOptions = useMemo(
    () => Array.from(new Set(trekList.map((trek) => trek.region))).sort((a, b) => a.localeCompare(b)),
    [trekList]
  );

  const difficultyOptions = useMemo(
    () => DIFFICULTY_ORDER.filter((level) => trekList.some((trek) => trek.difficulty === level)),
    [trekList]
  );

  const sortedTreks = useMemo(() => {
    const items = [...filteredTreks];

    switch (selectedSort) {
      case 'nameAsc':
        return items.sort((a, b) => a.title.localeCompare(b.title));
      case 'priceAsc':
        return items.sort((a, b) => a.price - b.price);
      case 'priceDesc':
        return items.sort((a, b) => b.price - a.price);
      case 'durationAsc':
        return items.sort((a, b) => a.duration - b.duration);
      case 'difficultyAsc': {
        return items.sort((a, b) => DIFFICULTY_ORDER.indexOf(a.difficulty) - DIFFICULTY_ORDER.indexOf(b.difficulty));
      }
      case 'popularity':
        return items.sort((a, b) => {
          const aScore = (a.isFeatured ? 2 : 0) + (a.hasOffer ? 1 : 0);
          const bScore = (b.isFeatured ? 2 : 0) + (b.hasOffer ? 1 : 0);
          const scoreDiff = bScore - aScore;
          if (scoreDiff !== 0) return scoreDiff;
          return a.title.localeCompare(b.title);
        });
      default:
        return items.sort((a, b) => a.title.localeCompare(b.title));
    }
  }, [filteredTreks, selectedSort]);

  const suggestedTreks = useMemo(() => {
    const byName = [...trekList].sort((a, b) => a.title.localeCompare(b.title));
    const featured = byName.filter((trek) => trek.isFeatured);
    if (featured.length >= 3) return featured.slice(0, 3);
    return byName.slice(0, 3);
  }, [trekList]);

  const activeFilters = [
    selectedRegion
      ? { key: 'region', label: 'Region', value: selectedRegion }
      : null,
    selectedDifficulty
      ? { key: 'difficulty', label: 'Difficulty', value: selectedDifficulty }
      : null,
    selectedDuration
      ? {
          key: 'duration',
          label: 'Duration',
          value:
            selectedDuration === 'short'
              ? 'Up to 10 days'
              : selectedDuration === 'medium'
              ? '11–14 days'
              : '15+ days',
        }
      : null,
    selectedSeason
      ? {
          key: 'season',
          label: 'Season',
          value: selectedSeason.charAt(0).toUpperCase() + selectedSeason.slice(1),
        }
      : null,
    selectedMonth ? { key: 'month', label: 'Departing', value: formatMonth(selectedMonth) } : null,
  ].filter(Boolean) as Array<{ key: string; label: string; value: string }>;

  const clearAllFilters = () => {
    updateFilters({ region: '', difficulty: '', duration: '', season: '', month: '', sort: 'nameAsc' });
  };

  const handleToggleCompare = (trekId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(trekId)) {
        return prev.filter((id) => id !== trekId);
      }
      if (prev.length >= 3) {
        return prev;
      }
      return [...prev, trekId];
    });
  };

  const comparedTreks = compareIds
    .map((id) => trekList.find((trek) => trek.id === id))
    .filter((trek): trek is typeof trekList[number] => Boolean(trek));

  const renderFilterControls = (isMobile = false) => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5">
      <select
        value={selectedRegion}
        onChange={(e) => updateFilters({ region: e.target.value })}
        className="w-full h-11 px-3 rounded-md border border-border bg-background text-sm text-foreground"
      >
        <option value="">All Regions</option>
        {regionOptions.map((region) => (
          <option key={region} value={region}>{region}</option>
        ))}
      </select>

      <select
        value={selectedDifficulty}
        onChange={(e) => updateFilters({ difficulty: e.target.value })}
        className="w-full h-11 px-3 rounded-md border border-border bg-background text-sm text-foreground"
      >
        <option value="">All Difficulty Levels</option>
        {difficultyOptions.map((difficulty) => (
          <option key={difficulty} value={difficulty}>{difficulty}</option>
        ))}
      </select>

      <select
        value={selectedDuration}
        onChange={(e) => updateFilters({ duration: e.target.value })}
        className="w-full h-11 px-3 rounded-md border border-border bg-background text-sm text-foreground"
      >
        <option value="">All Durations</option>
        <option value="short">Up to 10 days</option>
        <option value="medium">11–14 days</option>
        <option value="long">15+ days</option>
      </select>

      <select
        value={selectedSeason}
        onChange={(e) => updateFilters({ season: e.target.value })}
        className="w-full h-11 px-3 rounded-md border border-border bg-background text-sm text-foreground"
      >
        <option value="">All Travel Seasons</option>
        <option value="spring">Spring</option>
        <option value="summer">Summer</option>
        <option value="autumn">Autumn</option>
        <option value="winter">Winter</option>
      </select>

      <select
        value={selectedMonth}
        onChange={(e) => updateFilters({ month: e.target.value })}
        aria-label="Departure month"
        className="w-full h-11 px-3 rounded-md border border-border bg-background text-sm text-foreground"
      >
        <option value="">Any Departure Month</option>
        {monthOptions.map(([month, count]) => (
          <option key={month} value={month}>{formatMonth(month)} ({count})</option>
        ))}
      </select>

      {isMobile ? (
        <Button
          variant="outline"
          className="h-11 md:hidden"
          onClick={() => {
            clearAllFilters();
            setIsMobileFiltersOpen(false);
          }}
        >
          Reset Filters
        </Button>
      ) : null}
    </div>
  );

  const queryAnimationKey = `${selectedRegion}-${selectedDifficulty}-${selectedDuration}-${selectedSeason}-${selectedMonth}-${selectedSort}`;
  // The first results render visible (they hold the LCP image); only later
  // filter changes fade the grid in.
  const initialQueryKey = useRef(queryAnimationKey);
  const animateResults = queryAnimationKey !== initialQueryKey.current;

  return (
    <>
      <Navbar />
      <div className="pt-16">
        <AnnouncementBanner />
        <main className="min-h-screen bg-background">
        {/* Hero Section */}
        <section className="py-8 md:py-10 bg-gradient-to-r from-primary/10 to-accent/10 border-b border-border">
          <div className="container mx-auto px-4 md:px-6">
            <m.div
              initial={false}
              animate="visible"
              variants={containerVariants}
              className="space-y-2 text-center"
            >
              <m.h1 variants={itemVariants} className="text-3xl md:text-4xl font-bold text-foreground text-balance">
                Explore Our Treks
              </m.h1>
              <m.p
                variants={itemVariants}
                className="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto"
              >
                Choose from our complete collection of incredible trekking adventures across Nepal
              </m.p>
            </m.div>
          </div>
        </section>

        {/* Filters */}
        <section className="sticky top-16 z-30 py-3 md:py-4 border-b border-border bg-background/95 backdrop-blur">
          <div className="container mx-auto px-4 md:px-6">
            <m.div
              initial={false}
              animate="visible"
              variants={containerVariants}
              className="space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg md:text-xl font-semibold text-foreground">Filter Treks</h2>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    className="h-11 hidden md:inline-flex"
                    onClick={clearAllFilters}
                  >
                    Reset Filters
                  </Button>

                  <Sheet open={isMobileFiltersOpen} onOpenChange={setIsMobileFiltersOpen}>
                    <SheetTrigger asChild>
                      <Button variant="outline" className="h-11 md:hidden gap-2">
                        <SlidersHorizontal className="h-4 w-4" />
                        Filters
                        {activeFilters.length > 0 ? (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">
                            {activeFilters.length}
                          </span>
                        ) : null}
                      </Button>
                    </SheetTrigger>
                    <SheetContent side="bottom" className="max-h-[80vh] rounded-t-2xl">
                      <SheetHeader>
                        <SheetTitle>Filter Treks</SheetTitle>
                        <SheetDescription>Refine treks by region, difficulty, duration, and season.</SheetDescription>
                      </SheetHeader>
                      <div className="px-4 pb-6 space-y-4 overflow-y-auto">
                        {renderFilterControls(true)}
                        <Button className="h-11 w-full" onClick={() => setIsMobileFiltersOpen(false)}>
                          Apply Filters
                        </Button>
                      </div>
                    </SheetContent>
                  </Sheet>
                </div>
              </div>

              <div className="hidden md:block">
                {renderFilterControls(false)}
              </div>

              {activeFilters.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  {activeFilters.map((filter) => (
                    <button
                      key={filter.key}
                      onClick={() => updateFilters({ [filter.key]: '' })}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/80"
                    >
                      {filter.label}: {filter.value}
                      <X className="h-3 w-3" />
                    </button>
                  ))}
                  <Button variant="ghost" className="h-8 px-2 text-xs" onClick={clearAllFilters}>
                    Clear all
                  </Button>
                </div>
              ) : null}
            </m.div>
          </div>
        </section>

        {/* Treks Grid */}
        <section className="py-8 md:py-10">
          <div className="container mx-auto px-4 md:px-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
              <p className="text-base text-muted-foreground">
                Showing {sortedTreks.length} trek{sortedTreks.length !== 1 ? 's' : ''}
              </p>
              <div className="flex items-center gap-2">
                <label htmlFor="sort-treks" className="text-sm text-muted-foreground">Sort by</label>
                <select
                  id="sort-treks"
                  value={selectedSort}
                  onChange={(e) => updateFilters({ sort: e.target.value })}
                  className="h-11 rounded-md border border-border bg-background px-3 text-sm"
                >
                  <option value="nameAsc">Alphabetical</option>
                  <option value="popularity">Popularity</option>
                  <option value="priceAsc">Price: Low to High</option>
                  <option value="priceDesc">Price: High to Low</option>
                  <option value="durationAsc">Duration: Shortest First</option>
                  <option value="difficultyAsc">Difficulty: Easy to Hard</option>
                </select>
              </div>
            </div>

            {comparedTreks.length > 0 ? (
              <div className="mb-5 rounded-lg border border-border bg-card p-3.5">
                <div className="flex items-center justify-between gap-3 mb-2.5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
                    <Scale className="h-4 w-4" />
                    Compare Treks ({comparedTreks.length}/3)
                  </div>
                  <Button variant="ghost" className="h-8 px-2 text-xs" onClick={() => setCompareIds([])}>
                    Clear compare
                  </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {comparedTreks.map((trek) => (
                    <div key={trek.id} className="rounded-lg border border-border p-3 bg-background">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h4 className="text-sm font-semibold text-foreground line-clamp-1">{trek.title}</h4>
                        <button
                          className="text-xs text-muted-foreground hover:text-foreground"
                          onClick={() => handleToggleCompare(trek.id)}
                        >
                          Remove
                        </button>
                      </div>
                      <div className="space-y-1 text-xs text-muted-foreground">
                        <p>Difficulty: <span className="text-foreground">{trek.difficulty}</span></p>
                        <p>Duration: <span className="text-foreground">{trek.duration} days</span></p>
                        <p>Max altitude: <span className="text-foreground">{trek.maxAltitude.toLocaleString()}m</span></p>
                        <p>Price: <span className="text-foreground">From ${trek.price.toLocaleString()}</span></p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {isLoadingTreks ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(17.5rem,21rem))] justify-center gap-5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="rounded-2xl border border-border p-4 space-y-3">
                    <Skeleton className="h-48 w-full rounded-xl" />
                    <Skeleton className="h-5 w-2/3" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-4/5" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ))}
              </div>
            ) : sortedTreks.length === 0 ? (
              <div className="space-y-6">
                <div className="rounded-lg border border-border bg-card p-6 text-center">
                  <h3 className="text-lg font-semibold text-foreground mb-2">No treks match your filters</h3>
                  <p className="text-sm text-muted-foreground mb-4">Try removing some filters or explore these recommended treks.</p>
                  <Button onClick={clearAllFilters}>Clear Filters</Button>
                </div>

                <div>
                  <h4 className="text-base font-semibold text-foreground mb-4">Suggested Treks</h4>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(17.5rem,21rem))] justify-center gap-5">
                    {suggestedTreks.map((trek) => (
                      <TrekCard
                        key={trek.id}
                        trek={trek}
                        isCompared={compareIds.includes(trek.id)}
                        compareDisabled={!compareIds.includes(trek.id) && compareIds.length >= 3}
                        onToggleCompare={handleToggleCompare}
                      />
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <m.div
                key={queryAnimationKey}
                initial={animateResults ? { opacity: 0, y: 6 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="grid grid-cols-[repeat(auto-fill,minmax(17.5rem,21rem))] justify-center gap-5"
              >
                {sortedTreks.map((trek, index) => {
                  const card = (
                    <TrekCard
                      key={trek.id}
                      trek={trek}
                      eager={index === 0}
                      isCompared={compareIds.includes(trek.id)}
                      compareDisabled={!compareIds.includes(trek.id) && compareIds.length >= 3}
                      onToggleCompare={handleToggleCompare}
                    />
                  );
                  if (!selectedMonth) return card;
                  return (
                    <div key={trek.id} className="space-y-1.5">
                      {card}
                      <p className="flex items-center gap-1.5 px-1 text-sm font-medium text-foreground">
                        <CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        Departs {departureSummary(departuresInMonth(trek.id).map((departure) => departure.startDate))}
                      </p>
                    </div>
                  );
                })}
              </m.div>
            )}
          </div>
        </section>
        </main>
      </div>
      <Footer />
    </>
  );
}

export function DestinationsClient({ initialTreks }: { initialTreks: Trek[] }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <DestinationsPageContent initialTreks={initialTreks} />
    </Suspense>
  );
}
