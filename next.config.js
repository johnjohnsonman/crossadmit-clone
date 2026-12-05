/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  compress: true,
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/api/**/*": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/curated-matchups.json",
      "./data/universities.json",
    ],
    "/admissions/**/*": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/universities.json",
    ],
    "/vs/**/*": [
      "./data/all-admissions.json",
      "./data/crossadmit.json",
      "./data/curated-matchups.json",
      "./data/universities.json",
    ],
    "/card/**/*": [
      "./data/crossadmit.json",
      "./data/universities.json",
    ],
    "/sitemap.xml": [
      "./data/crossadmit.json",
      "./data/curated-matchups.json",
      "./data/universities.json",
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
      { source: "/mentors", destination: "/lounge", permanent: true },
      { source: "/mentors/:path*", destination: "/lounge", permanent: true },
      { source: "/videos", destination: "/lounge", permanent: true },
      { source: "/videos/:path*", destination: "/lounge", permanent: true },
      { source: "/r/:category", destination: "/raw", permanent: true },
      { source: "/r/:category/:slug", destination: "/raw", permanent: true },
      { source: "/search", destination: "/rankings", permanent: true },
      { source: "/universities", destination: "/rankings", permanent: true },
      { source: "/schools", destination: "/rankings", permanent: true },
      { source: "/schools/:path*", destination: "/rankings", permanent: true },
      { source: "/school", destination: "/rankings", permanent: true },
      { source: "/school/:path*", destination: "/rankings", permanent: true },
      { source: "/compare", destination: "/", permanent: true },
      { source: "/compare/:path*", destination: "/", permanent: true },
      { source: "/ranking", destination: "/rankings", permanent: true },
      { source: "/results", destination: "/raw", permanent: true },
      { source: "/results/:path*", destination: "/raw", permanent: true },
      { source: "/ko", destination: "/", permanent: true },
      { source: "/kr", destination: "/", permanent: true },
    ];
  },
};

module.exports = nextConfig;
