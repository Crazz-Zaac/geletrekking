import { REDIRECTS } from "./redirects.mjs";

// Baseline directives (also part of the full policy below).
const baseCsp = [
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "upgrade-insecure-requests",
].join("; ");

// Enforced Content-Security-Policy. Verified in report-only mode first; the
// only console errors were from Cloudflare Turnstile's own iframe policy.
// If a new third-party widget is added, allow its host here.
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://challenges.cloudflare.com",
  "frame-src 'self' https://challenges.cloudflare.com https://www.youtube-nocookie.com https://www.youtube.com https://maps.google.com https://www.google.com https:",
  "media-src 'self' https:",
  "worker-src 'self' blob:",
  baseCsp,
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Never expose source maps to browsers in production — they would reveal
  // the full application source code to anyone with DevTools open.
  productionBrowserSourceMaps: false,
  async redirects() {
    return REDIRECTS;
  },
  async rewrites() {
    const apiUrl = (process.env.NEXT_PUBLIC_API_URL || process.env.INTERNAL_API_URL || "").replace(/\/+$/, "");
    const routes = [
      {
        source: "/terms-and-conditions",
        destination: "/terms",
      },
    ];

    if (!apiUrl) {
      return routes;
    }

    return [
      ...routes,
      {
        source: "/api/:path*",
        destination: `${apiUrl}/api/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
        ],
      },
      {
        source: "/private-booking/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, no-cache, must-revalidate, proxy-revalidate, private, max-age=0" },
          { key: "Pragma", value: "no-cache" },
          { key: "Expires", value: "0" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
    ]
  },
  reactStrictMode: true,
  // Skip Next's old-browser polyfills; supported browsers already have them (see lib/no-legacy-polyfills.js).
  turbopack: {
    resolveAlias: {
      '../build/polyfills/polyfill-module': './lib/no-legacy-polyfills.js',
      'next/dist/build/polyfills/polyfill-module': './lib/no-legacy-polyfills.js',
    },
  },
  experimental: {
    // inlineCss was measured and rejected: Next embeds the CSS three times
    // (style tag + RSC payload), doubling the gzipped HTML (89 -> 178 KB) and
    // lowering the mobile Lighthouse score (~83 -> ~73).
  },
  images: {
    deviceSizes: [360, 480, 540, 640, 750, 828, 960, 1080, 1200, 1600, 1920],
    imageSizes: [32, 48, 64, 96, 128, 256],
    // AVIF first (typically 30–50% smaller than WebP), WebP for older browsers.
    formats: ['image/avif', 'image/webp'],
    qualities: [60, 75, 90],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'geletrekking.s3.eu-central-003.backblazeb2.com',
      },
      {
        protocol: 'https',
        hostname: '**.imagekit.io',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
    ],
  },
};

export default nextConfig;
