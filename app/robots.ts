import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://www.crossadmit.com";
  const allowAllPublic = {
    allow: "/",
    disallow: ["/api/", "/admin/", "/private/"],
  };

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin/", "/_next/", "/private/"],
      },
      // Traditional Search Engines
      { userAgent: "Googlebot", ...allowAllPublic },
      { userAgent: "Yeti", ...allowAllPublic },
      { userAgent: "Bingbot", ...allowAllPublic },
      { userAgent: "Applebot", ...allowAllPublic },
      // Tier-1 AI Search & Citation Bots
      { userAgent: "OAI-SearchBot", ...allowAllPublic },
      { userAgent: "ChatGPT-User", ...allowAllPublic },
      { userAgent: "PerplexityBot", ...allowAllPublic },
      { userAgent: "Perplexity-User", ...allowAllPublic },
      { userAgent: "Claude-SearchBot", ...allowAllPublic },
      { userAgent: "Claude-User", ...allowAllPublic },
      // Tier-2 AI Grounding & Ecosystem Bots
      { userAgent: "GPTBot", ...allowAllPublic },
      { userAgent: "ClaudeBot", ...allowAllPublic },
      { userAgent: "Google-Extended", ...allowAllPublic },
      { userAgent: "Applebot-Extended", ...allowAllPublic },
      { userAgent: "DuckAssistBot", ...allowAllPublic },
      { userAgent: "YouBot", ...allowAllPublic },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
