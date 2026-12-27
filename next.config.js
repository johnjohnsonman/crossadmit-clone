/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  compress: true,
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/curated-matchups.json",
      "./data/universities.json",
    ],
    "/en": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/curated-matchups.json",
      "./data/universities.json",
    ],
    "/api/**/*": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/curated-matchups.json",
      "./data/universities.json",
      "./data/universities-lite.json",
      "./data/universities-picker.json.gz",
      "./data/univ-profiles-lean.json.gz",
      "./data/community-seeds.json.gz",
      "./data/connect-mentors.json.gz",
      "./data/livewire-prebuilt.json.gz",
      "./data/livewire-meta.json",
      "./data/map-summary.json.gz",
      "./data/map-details.json.gz",
    ],
    "/lounge": [
      "./data/community-seeds.json.gz",
    ],
    "/lounge/**/*": [
      "./data/community-seeds.json.gz",
    ],
    "/connect": [
      "./data/connect-mentors.json.gz",
    ],
    "/connect/**/*": [
      "./data/connect-mentors.json.gz",
    ],
    "/admissions/**/*": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/universities.json",
    ],
    "/vs": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/curated-matchups.json",
      "./data/universities.json",
    ],
    "/vs/**/*": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/curated-matchups.json",
      "./data/universities.json",
    ],
    "/univ/**/*": [
      "./data/univ-profiles-lean.json.gz",
      "./data/universities-lite.json",
      "./data/community-seeds.json.gz",
      "./data/connect-mentors.json.gz",
      "./data/map-summary.json.gz",
      "./data/map-details.json.gz",
    ],
    "/card/**/*": [
      "./data/crossadmit.json",
      "./data/universities.json",
    ],
    "/sitemap.xml": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/curated-matchups.json",
      "./data/universities.json",
      "./data/map-summary.json.gz",
      "./data/connect-mentors.json.gz",
    ],
    "/videos": [
      "./data/universities.json",
    ],
    "/youtube": [
      "./data/universities.json",
    ],
    "/map": [
      "./data/universities.json",
      "./data/map-summary.json.gz",
      "./data/connect-mentors.json.gz",
    ],
    "/map/**/*": [
      "./data/universities.json",
      "./data/map-summary.json.gz",
      "./data/connect-mentors.json.gz",
    ],
    "/llms.txt": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/curated-matchups.json",
      "./data/universities.json",
    ],
    "/llms-full.txt": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/curated-matchups.json",
      "./data/universities.json",
      "./data/connect-mentors.json.gz",
    ],
    "/study-in-korea": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/curated-matchups.json",
      "./data/universities.json",
    ],
    "/api/cron/youtube": [
      "./data/universities.json",
      "./data/youtube-channels.json",
    ],
  },
  images: {
    unoptimized: true,
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "upload.wikimedia.org" },
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "i.ytimg.com" },
    ],
  },
  async headers() {
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://www.googletagmanager.com https://www.google-analytics.com https://va.vercel-scripts.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net https://tiles.openfreemap.org",
      "worker-src 'self' blob:",
      "child-src 'self' blob:",
      "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
      "connect-src 'self' blob: data: https://www.google-analytics.com https://analytics.google.com https://*.google-analytics.com https://www.google.com https://*.supabase.co https://vitals.vercel-insights.com https://tiles.openfreemap.org https://*.basemaps.cartocdn.com https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://server.arcgisonline.com https://services.arcgisonline.com",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
    ].join("; ");

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
      {
        source: "/api/(.*)",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Legacy CrossAdmit v1 -> v2 permanent 301 redirects (eliminates Google Search 404s & preserves SEO equity)
      { source: "/world", destination: "/map", permanent: true },
      { source: "/records", destination: "/admissions", permanent: true },
      { source: "/records/detail/:id", destination: "/admissions/legacy-adm-:id", permanent: true },
      { source: "/crossadmit/univ/:id", destination: "/lounge", permanent: true },
      { source: "/vault", destination: "/lounge", permanent: true },
      { source: "/forum/list", destination: "/lounge", permanent: true },
      { source: "/study-korea", destination: "/study-in-korea", permanent: true },
      { source: "/study-korea/:path*", destination: "/study-in-korea", permanent: true },
      { source: "/about", destination: "/", permanent: true },
      { source: "/about-stories", destination: "/raw", permanent: true },
      { source: "/contact", destination: "/", permanent: true },
      { source: "/privacy", destination: "/", permanent: true },
      { source: "/terms", destination: "/", permanent: true },
      { source: "/admissions/new", destination: "/crossadmit/register", permanent: true },
      { source: "/submit", destination: "/crossadmit/register", permanent: true },
      { source: "/submit/:path*", destination: "/crossadmit/register", permanent: true },
      { source: "/mentors", destination: "/connect", permanent: true },
      { source: "/mentors/:path*", destination: "/connect", permanent: true },
      { source: "/r/:category", destination: "/raw", permanent: true },
      { source: "/r/:category/:slug", destination: "/raw", permanent: true },
      { source: "/search", destination: "/rankings", permanent: true },
      { source: "/universities", destination: "/rankings", permanent: true },
      { source: "/schools", destination: "/rankings", permanent: true },
      { source: "/schools/:path*", destination: "/rankings", permanent: true },
      { source: "/school", destination: "/rankings", permanent: true },
      { source: "/school/:path*", destination: "/rankings", permanent: true },
      { source: "/compare", destination: "/vs", permanent: true },
      { source: "/compare/:path*", destination: "/vs", permanent: true },
      { source: "/ranking", destination: "/rankings", permanent: true },
      { source: "/results", destination: "/raw", permanent: true },
      { source: "/results/:path*", destination: "/raw", permanent: true },
      { source: "/ko", destination: "/", permanent: true },
      { source: "/kr", destination: "/", permanent: true },
      { source: "/univ", destination: "/lounge", permanent: true },
      { source: "/matcher", destination: "/match", permanent: true },
      { source: "/chance", destination: "/match", permanent: true },
      { source: "/chanceme", destination: "/match", permanent: true },
      { source: "/stats", destination: "/rankings", permanent: true },
    ];
  },
};

module.exports = nextConfig;
