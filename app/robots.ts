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
      // Traditional Search Engines (Google, Naver Yeti, Bing)
      { userAgent: "Googlebot", ...allowAllPublic },
      { userAgent: "Yeti", ...allowAllPublic },
      { userAgent: "Bingbot", ...allowAllPublic },
      // AI Search & GEO Crawlers (OpenAI, Perplexity, Anthropic, Google AI)
      { userAgent: "OAI-SearchBot", ...allowAllPublic },
      { userAgent: "GPTBot", ...allowAllPublic },
      { userAgent: "ChatGPT-User", ...allowAllPublic },
      { userAgent: "PerplexityBot", ...allowAllPublic },
      { userAgent: "ClaudeBot", ...allowAllPublic },
      { userAgent: "Google-Extended", ...allowAllPublic },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
