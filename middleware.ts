import { NextResponse, type NextRequest } from "next/server";

/**
 * CrossAdmit Edge API Security & Anti-Scraping Shield
 *
 * Scoped strictly to /api/* so public HTML pages (/, /vs/*, /univ/*, /youtube, /study-in-korea)
 * stay 100% CDN-cached and accessible to Googlebot, Bingbot, Naver Yeti, ChatGPT, Perplexity, and Claude.
 *
 * Defenses:
 *  1. Blocks automated bulk scraper UAs & headless browsers from dumping JSON data APIs
 *  2. Blocks cross-site third-party frontend API hotlinking (Sec-Fetch-Site: cross-site)
 *  3. Enforces sliding-window per-IP rate limiting (strict on writes, protective on heavy reads)
 *  4. Preserves authenticated admin sync & Vercel Cron calls cleanly
 */

const BLOCKED_SCRAPER_UA =
  /(?:python-requests|python-urllib|aiohttp|httpx|scrapy|curl\/|wget\/|go-http-client|java\/|libwww-perl|httrack|headlesschrome|puppeteer|playwright|selenium|phantomjs|casperjs|axios\/|node-fetch|postmanruntime|insomnia|apache-httpclient|okhttp|mechanize|colly)/i;

const PROTECTED_DATA_API_PREFIXES = [
  "/api/livewire",
  "/api/admissions",
  "/api/universities",
  "/api/crossadmit",
  "/api/rankings",
  "/api/match",
  "/api/vs",
];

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
  if (!pathname.startsWith("/api/")) {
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
  const isProtectedDataApi = PROTECTED_DATA_API_PREFIXES.some((p) => pathname.startsWith(p));

  // 1. Block known bulk scrapers & empty UAs on protected data APIs
  if (isProtectedDataApi && (!ua || BLOCKED_SCRAPER_UA.test(ua))) {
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
  const ip = getClientIp(req);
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
    const readCheck = checkRateLimit(`r:${ip}`, 90, 60 * 1000);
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
  matcher: ["/api/:path*"],
};
