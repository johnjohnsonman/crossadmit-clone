import { NextResponse, type NextRequest } from "next/server";

/**
 * CrossAdmit Edge Security & Anti-Scraping Shield
 *
 * Protects /api/* AND high-value scraping target HTML routes (/raw, /admissions/*, /lounge, /match)
 * while keeping public SEO/GEO pages (/, /vs/*, /univ/*, /youtube, /study-in-korea) and ALL verified
 * Search & AI crawlers (Googlebot, Bingbot, Naver Yeti, DuckDuckBot, GPTBot, OAI-SearchBot, PerplexityBot, ClaudeBot)
 * 100% accessible.
 *
 * Defenses:
 *  1. Explicitly allows verified Search & AI (GEO) crawlers
 *  2. Blocks automated bulk scraper UAs, headless browsers & empty UAs on data APIs and /raw, /admissions/*
 *  3. Blocks confirmed Chinese scraping datacenter hub (Weihai) & high-velocity /raw scraping loops
 *  4. Blocks cross-site third-party frontend API hotlinking (Sec-Fetch-Site: cross-site)
 *  5. Enforces sliding-window per-IP rate limiting across both APIs and /raw, /admissions/*
 */

const ALLOWED_SEO_AI_BOT_UA =
  /(?:googlebot|bingbot|duckduckbot|yeti|naverbot|gptbot|oai-searchbot|chatgpt-user|perplexitybot|claudebot|anthropic-ai|applebot|facebookexternalhit|twitterbot|slackbot|kakaotalk-scrap|linkedinbot|whatsapp|telegrambot)/i;

const BLOCKED_SCRAPER_UA =
  /(?:python-requests|python-urllib|aiohttp|httpx|scrapy|curl\/|wget\/|go-http-client|java\/|libwww-perl|httrack|headlesschrome|puppeteer|playwright|selenium|phantomjs|casperjs|axios\/|node-fetch|postmanruntime|insomnia|apache-httpclient|okhttp|mechanize|colly|bytespider|petalbot|semrushbot|ahrefsbot|mj12bot|dotbot|barkrowler|dataforseobot|censysinspect|zgrab)/i;

const PROTECTED_DATA_API_PREFIXES = [
  "/api/livewire",
  "/api/admissions",
  "/api/universities",
  "/api/crossadmit",
  "/api/rankings",
  "/api/match",
  "/api/vs",
];

const PROTECTED_HTML_SCRAPE_PREFIXES = ["/raw", "/admissions/", "/lounge", "/match"];

// Lightweight per-isolate sliding-window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  // Periodic pruning so memory never grows unbounded
  if (rateBuckets.size > 4000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const cur = rateBuckets.get(key);
  if (!cur || cur.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }
  cur.count += 1;
  if (cur.count > limit) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((cur.resetAt - now) / 1000)) };
  }
  return { ok: true, retryAfter: 0 };
}

function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const isProtectedHtml = PROTECTED_HTML_SCRAPE_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p)
  );
  if (!isApi && !isProtectedHtml) {
    return NextResponse.next();
  }

  // Allow authenticated internal admin / cron / OG image routes
  const adminKey = process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET;
  const reqAdmin = req.headers.get("x-admin-secret");
  const isVercelCron = req.headers.get("x-vercel-cron") === "1";
  const isAuthAdmin = Boolean(adminKey && reqAdmin && reqAdmin === adminKey);

  if (
    isAuthAdmin ||
    isVercelCron ||
    pathname.startsWith("/api/og/") ||
    pathname.startsWith("/api/geo")
  ) {
    return NextResponse.next();
  }

  const ua = (req.headers.get("user-agent") || "").trim();
  const isVerifiedSeoAiBot = Boolean(ua && ALLOWED_SEO_AI_BOT_UA.test(ua));
  const ip = getClientIp(req);

  // HTML scraping targets (/raw, /admissions/*, /lounge, /match)
  if (isProtectedHtml) {
    if (isVerifiedSeoAiBot) {
      return NextResponse.next();
    }
    const country = (req.headers.get("x-vercel-ip-country") || "").toUpperCase();
    const city = decodeURIComponent(req.headers.get("x-vercel-ip-city") || "").toLowerCase();
    const isWeihaiScraper = country === "CN" && (city.includes("weihai") || city.includes("harbin"));

    if (!ua || BLOCKED_SCRAPER_UA.test(ua) || (isWeihaiScraper && (pathname === "/raw" || pathname.startsWith("/admissions/")))) {
      return new NextResponse("Forbidden — automated scraping is prohibited.", {
        status: 403,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "X-Robots-Tag": "noindex, nofollow, noarchive",
          "Cache-Control": "no-store",
        },
      });
    }

    // Strict per-IP sliding-window rate limit on /raw and /admissions/* (humans easily stay under 20/min)
    const htmlLimit = country === "CN" || country === "SG" ? 8 : 25;
    const htmlCheck = checkRateLimit(`h:${ip}`, htmlLimit, 60 * 1000);
    if (!htmlCheck.ok) {
      return new NextResponse("Too Many Requests — please slow down.", {
        status: 429,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Retry-After": String(htmlCheck.retryAfter),
          "X-Robots-Tag": "noindex, nofollow, noarchive",
          "Cache-Control": "no-store",
        },
      });
    }

    const res = NextResponse.next();
    if (pathname === "/raw") {
      res.headers.set("X-Robots-Tag", "noarchive");
    }
    return res;
  }

  const isProtectedDataApi = PROTECTED_DATA_API_PREFIXES.some((p) => pathname.startsWith(p));

  // 1. Block known bulk scrapers & empty UAs on protected data APIs
  if (isProtectedDataApi && !isVerifiedSeoAiBot && (!ua || BLOCKED_SCRAPER_UA.test(ua))) {
    return NextResponse.json(
      {
        success: false,
        error: "Automated scraping of CrossAdmit API endpoints is prohibited.",
      },
      {
        status: 403,
        headers: {
          "X-Robots-Tag": "noindex, nofollow",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  // 2. Block cross-site third-party frontend API theft
  const secFetchSite = req.headers.get("sec-fetch-site");
  if (isProtectedDataApi && secFetchSite === "cross-site") {
    return NextResponse.json(
      { success: false, error: "Cross-origin API access is not allowed." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  // 3. Per-IP Rate Limiting (strict on writes, protective on heavy reads)
  const method = req.method.toUpperCase();

  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const writeCheck = checkRateLimit(`w:${ip}`, 18, 10 * 60 * 1000);
    if (!writeCheck.ok) {
      return NextResponse.json(
        { success: false, error: "Too many submissions. Please try again later." },
        {
          status: 429,
          headers: {
            "Retry-After": String(writeCheck.retryAfter),
            "Cache-Control": "no-store",
          },
        }
      );
    }
  } else if (isProtectedDataApi) {
    const readCheck = checkRateLimit(`r:${ip}`, 60, 60 * 1000);
    if (!readCheck.ok) {
      return NextResponse.json(
        { success: false, error: "Rate limit exceeded. Slow down requests." },
        {
          status: 429,
          headers: {
            "Retry-After": String(readCheck.retryAfter),
            "Cache-Control": "no-store",
          },
        }
      );
    }
  }

  const res = NextResponse.next();
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return res;
}

export const config = {
  matcher: ["/api/:path*", "/raw", "/raw/:path*", "/admissions/:path*", "/lounge", "/lounge/:path*", "/match", "/match/:path*"],
};
