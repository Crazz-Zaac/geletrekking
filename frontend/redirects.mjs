/**
 * Old addresses and where they now go. Used by next.config.mjs and by the
 * sitemap, which leaves out every address listed here as a source.
 * @type {import('next').Redirect[]}
 */
export const REDIRECTS = [
  // Old addresses that returned 404, each sent to the page that replaced it (31 Dec 2026).
  { source: "/treks", destination: "/destinations", statusCode: 301 },
  { source: "/blog/day-hikes-near-lalitpur", destination: "/blog/day-hikes-lalitpur-kathmandu", statusCode: 301 },
  { source: "/blog/everest-base-camp-april-may-spring-guide", destination: "/blog/everest-base-camp-trek-april-may", statusCode: 301 },
  { source: "/blog/gokyo-cho-la-everest-base-camp-guide", destination: "/blog/gokyo-cho-la-pass-trek-guide", statusCode: 301 },
  { source: "/trek/gokyo-cho-la-pass-via-everest-base-camp", destination: "/trek/gokyo-cho-la-pass-via-everest-base-camp-trek", statusCode: 301 },
  {
    // Old EBC post merged into the 2027 guide (the old post is unpublished).
    // A true 301; the site's automatic old-address redirects answer 308.
    source: "/blog/everest-base-camp-trek-the-complete-guide",
    destination: "/blog/everest-base-camp-trek-guide",
    statusCode: 301,
  },
  {
    // Browsers and crawlers request /favicon.ico by convention.
    source: "/favicon.ico",
    destination: "/icons/icon-48.png",
    permanent: true,
  },
  {
    source: "/terms",
    destination: "/terms-and-conditions",
    permanent: true,
  },
  {
    source: "/about-us",
    destination: "/about",
    permanent: true,
  },
  {
    source: "/contact-us",
    destination: "/contact",
    permanent: true,
  },
  {
    source: "/destination",
    destination: "/destinations",
    permanent: true,
  },
  {
    source: "/trekking-packages-destinations",
    destination: "/destinations",
    permanent: true,
  },
  // Old WordPress package pages and PDFs, sent straight to the matching trek. Old Manaslu
  // addresses are not here: proxy.ts answers them with 410 Gone (see GONE_PATHS).
  {
    source: "/trekking-packages-destinations/annapurna-circuit",
    destination: "/trek/annapurna-circuit",
    permanent: true,
  },
  {
    source: "/trekking-packages-destinations/sagarmatha-everest-base-camp",
    destination: "/trek/everest-base-camp-trek",
    permanent: true,
  },
  {
    source: "/trekking-packages-destinations/annapurna-base-camp",
    destination: "/trek/annapurna-base-camp",
    permanent: true,
  },
  {
    source: "/trekking-packages-destinations/mustang-trek",
    destination: "/trek/upper-mustang",
    permanent: true,
  },
  {
    source: "/trekking-packages-destinations/combined-classic-adventure",
    destination: "/destinations",
    permanent: true,
  },
  {
    source: "/trekking-packages-destinations/island-park",
    destination: "/trek/island-peak-climbing",
    permanent: true,
  },
  {
    source: "/optional-activities/langtang-trek",
    destination: "/trek/new-langtang-trek",
    permanent: true,
  },
  {
    source: "/optional-activities/peake-peak-trek",
    destination: "/trek/pikey-peak",
    permanent: true,
  },
  {
    source: "/optional-activities/valley-rim-trek",
    destination: "/trek/kathmandu-valley-rim",
    permanent: true,
  },
  {
    source: "/optional-activities",
    destination: "/activities",
    permanent: true,
  },
  {
    source: "/what-pack-is-in-your-bag-check-the-equipment-list/feed",
    destination: "/guides/gear-and-equipment",
    permanent: true,
  },
  {
    source: "/what-pack-is-in-your-bag-check-the-equipment-list",
    destination: "/guides/gear-and-equipment",
    permanent: true,
  },
  {
    source: "/recommended-seasons-for-trekking-in-nepal",
    destination: "/guides/weather-and-seasons",
    permanent: true,
  },
  {
    source: "/search/:path*",
    destination: "/destinations",
    permanent: true,
  },
  {
    source: "/comments/feed",
    destination: "/blog",
    permanent: true,
  },
  {
    source: "/feed",
    destination: "/blog",
    permanent: true,
  },
  {
    source: "/wp-content/uploads/2025/02/Annapurna-Circuit.pdf",
    destination: "/trek/annapurna-circuit",
    permanent: true,
  },
  {
    source: "/wp-content/uploads/2025/02/Annapurna-Base-Camp.pdf",
    destination: "/trek/annapurna-base-camp",
    permanent: true,
  },
  {
    source: "/wp-content/uploads/2025/02/Langtang-Trek-.pdf",
    destination: "/trek/new-langtang-trek",
    permanent: true,
  },
  {
    source: "/wp-content/uploads/2025/02/Peake-Peak-Trekking.pdf",
    destination: "/trek/pikey-peak",
    permanent: true,
  },
  {
    source: "/wp-content/uploads/2025/02/Sagarmatha-Base-Camp.pdf",
    destination: "/trek/everest-base-camp-trek",
    permanent: true,
  },
  {
    source: "/wp-content/uploads/2025/02/Island-Peak.pdf",
    destination: "/trek/island-peak-climbing",
    permanent: true,
  },
  {
    source: "/wp-content/uploads/2025/02/Combined-Classic-Adventure.pdf",
    destination: "/destinations",
    permanent: true,
  },
  {
    source: "/wp-content/uploads/2025/06/Mustang-Trek.pdf",
    destination: "/trek/upper-mustang",
    permanent: true,
  },
  // Old trek addresses from the previous site.
  {
    source: "/blog/everest-base-camp-complete-guide",
    destination: "/blog/everest-base-camp-trek-the-complete-guide",
    permanent: true,
  },
  {
    source: "/blog/nepali-culture-sherpa-traditions",
    destination: "/blog",
    permanent: true,
  },
  {
    source: "/trek/langtang-valley",
    destination: "/trek/new-langtang-trek",
    permanent: true,
  },
  {
    source: "/trek/sagarmatha-everest-base-camp-trek",
    destination: "/trek/everest-base-camp-trek",
    permanent: true,
  },
  {
    source: "/trek/annapurna-circuit-trek",
    destination: "/trek/annapurna-circuit",
    permanent: true,
  },
  {
    source: "/trek/valley-rim-trek",
    destination: "/trek/kathmandu-valley-rim",
    permanent: true,
  },
  {
    source: "/trek/annapurna-base-camp-trek",
    destination: "/trek/annapurna-base-camp",
    permanent: true,
  },
  {
    source: "/trek/pikey-peak-trekking",
    destination: "/trek/pikey-peak",
    permanent: true,
  },
  {
    source: "/trek/cho-la-pass-via-everest-base-camp-trek",
    destination: "/trek/gokyo-cho-la-pass-via-everest-base-camp-trek",
    permanent: true,
  },
  {
    source: "/trek/annapurna-thorong-la-via-upper-mustang-circuit",
    destination: "/trek/upper-mustang-and-annapurna-circuit",
    permanent: true,
  },
  {
    source: "/trek/:id(\\d+)",
    destination: "/destinations",
    permanent: true,
  },
  {
    source: "/testimonials",
    destination: "/about#testimonials",
    permanent: true,
  },
  {
    source: "/testimonial/:slug",
    destination: "/about#testimonials",
    permanent: true,
  },
  {
    source: "/trip-search-result",
    destination: "/destinations",
    permanent: true,
  },
  {
    source: "/wp-travel-engine-cart",
    destination: "/book",
    permanent: true,
  },
  {
    source: "/wp-travel-engine-checkout",
    destination: "/book",
    permanent: true,
  },
  {
    source: "/wishlist",
    destination: "/destinations",
    permanent: true,
  },
  {
    source: "/author/:slug",
    destination: "/blog",
    permanent: true,
  },
];
