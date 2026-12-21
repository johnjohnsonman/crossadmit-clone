import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://www.crossadmit.com";
  const allowAllPublic = {
    allow: "/",
    disallow: ["/api/", "/admin/", "/private/"],
  };
  const blockAll = {
    disallow: "/",
  };

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin/", "/_next/", "/private/"],
      },
      // Traditional Search Engines & Favicon Crawlers (Allowed)
      { userAgent: "Googlebot", ...allowAllPublic },
      { userAgent: "Googlebot-Image", ...allowAllPublic },
      { userAgent: "Google Favicon", ...allowAllPublic },
      { userAgent: "Yeti", ...allowAllPublic },
      { userAgent: "Bingbot", ...allowAllPublic },
      { userAgent: "Applebot", ...allowAllPublic },
      // Tier-1 AI Search & Citation Bots (Allowed for GEO)
      { userAgent: "OAI-SearchBot", ...allowAllPublic },
      { userAgent: "ChatGPT-User", ...allowAllPublic },
      { userAgent: "PerplexityBot", ...allowAllPublic },
      { userAgent: "Perplexity-User", ...allowAllPublic },
      { userAgent: "Claude-SearchBot", ...allowAllPublic },
      { userAgent: "Claude-User", ...allowAllPublic },
      // Tier-2 AI Grounding & Ecosystem Bots (Allowed for GEO)
      { userAgent: "GPTBot", ...allowAllPublic },
      { userAgent: "ClaudeBot", ...allowAllPublic },
      { userAgent: "Google-Extended", ...allowAllPublic },
      { userAgent: "Applebot-Extended", ...allowAllPublic },
      { userAgent: "DuckAssistBot", ...allowAllPublic },
      { userAgent: "YouBot", ...allowAllPublic },
      // Aggressive Chinese & Commercial Scraping Crawlers (Blocked)
      { userAgent: "Bytespider", ...blockAll },
      { userAgent: "PetalBot", ...blockAll },
      { userAgent: "Baiduspider", ...blockAll },
      { userAgent: "Sogou web spider", ...blockAll },
      { userAgent: "YisouSpider", ...blockAll },
      { userAgent: "360Spider", ...blockAll },
      { userAgent: "Amazonbot", ...blockAll },
      { userAgent: "Meta-ExternalAgent", ...blockAll },
      { userAgent: "CCBot", ...blockAll },
      { userAgent: "SemrushBot", ...blockAll },
      { userAgent: "AhrefsBot", ...blockAll },
      { userAgent: "MJ12bot", ...blockAll },
      { userAgent: "DotBot", ...blockAll },
      { userAgent: "BLEXBot", ...blockAll },
      { userAgent: "DataForSeoBot", ...blockAll },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
