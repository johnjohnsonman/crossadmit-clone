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
      {
        source: "/world",
        destination: "/map",
        permanent: true,
      },
      {
        source: "/records",
        destination: "/admissions",
        permanent: true,
      },
      {
        source: "/records/detail/:id",
        destination: "/admissions/legacy-adm-:id",
        permanent: true,
      },
      {
        source: "/crossadmit/univ/:id",
        destination: "/lounge",
        permanent: true,
      },
      {
        source: "/vault",
        destination: "/lounge",
        permanent: true,
      },
      {
        source: "/forum/list",
        destination: "/lounge",
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
