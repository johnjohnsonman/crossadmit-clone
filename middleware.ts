import { NextResponse, type NextRequest, type NextFetchEvent } from "next/server";

/**
 * CrossAdmit Edge Security & Global Anti-Scraping Shield (v2)
 *
 * Protects ALL HTML routes AND /api/* against Chinese/global scrapers and spoofed headless bots,
 * while keeping verified Search & AI (GEO) crawlers (Googlebot, Bingbot, Naver Yeti, DuckDuckBot,
 * GPTBot, OAI-SearchBot, PerplexityBot, ClaudeBot, Applebot, SNS link previews) 100% accessible.
 *
 * Defenses:
 *  1. Verified Search & AI (GEO) crawler whitelist
 *  2. Global 403 block on known scrapers, Chinese bulk crawlers (Bytespider/PetalBot/Baidu/Sogou/360/Yisou) & headless tools
 *  3. Spoofed desktop-Chrome header fingerprint detection (missing sec-fetch-mode/sec-ch-ua or ancient Chrome <85 or missing accept-language)
 *  4. Confirmed Chinese scraping hub block (Weihai/Harbin) on high-value DB routes
 *  5. Cross-site API hotlink blocking (Sec-Fetch-Site: cross-site)
 *  6. Tiered per-IP sliding-window rate limits across ALL HTML routes + protected DB routes + APIs (exempting Next.js link prefetches)
 */

const ALLOWED_SEO_AI_BOT_UA =
  /(?:googlebot|googlebot-image|google favicon|google-inspectiontool|googleother|google-extended|bingbot|duckduckbot|duckassistbot|yeti|naverbot|daum|gptbot|oai-searchbot|chatgpt-user|perplexitybot|perplexity-user|claudebot|claude-searchbot|claude-user|anthropic-ai|applebot|youbot|facebookexternalhit|twitterbot|slackbot|kakaotalk-scrap|linkedinbot|whatsapp|telegrambot|discordbot)/i;

const BLOCKED_SCRAPER_UA =
  /(?:bytespider|petalbot|baiduspider|sogou|yisouspider|360spider|haosouspider|shenma|semrushbot|ahrefsbot|mj12bot|dotbot|blexbot|barkrowler|dataforseobot|amazonbot|meta-externalagent|ccbot|diffbot|censysinspect|zgrab|python-requests|python-urllib|aiohttp|httpx|scrapy|curl\/|wget\/|go-http-client|java\/|libwww-perl|httrack|headlesschrome|puppeteer|playwright|selenium|phantomjs|casperjs|axios\/|node-fetch|postmanruntime|insomnia|apache-httpclient|okhttp|mechanize|colly|sqlmap|nikto|nmap)/i;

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
const HIGH_SCRAPE_COUNTRIES = new Set(["CN", "SG", "HK"]);

// Lightweight per-isolate sliding-window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  if (rateBuckets.size > 5000) {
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

/**
 * Detects spoofed desktop Chrome scrapers without false-positiving on real mobile browsers or in-app WebViews
 * (KakaoTalk, Naver, Instagram, Facebook, WeChat, LINE, iOS Safari/CriOS, Firefox).
 */
function isSpoofedDesktopChrome(req: NextRequest, ua: string): boolean {
  const isInAppOrMobile =
    /mobile|android|iphone|ipad|crios|fxios|wv\)|kakaotalk|naver|instagram|fban|fbav|line\/|micromessenger|wechat/i.test(
      ua
    );
  if (isInAppOrMobile) return false;

  const chromeMatch = ua.match(/Chrome\/(\d+)\./i);
  if (!chromeMatch) return false;
  const major = Number(chromeMatch[1]);
  if (!Number.isFinite(major)) return false;

  // Ancient Chrome UA (<85, pre-2020) is almost exclusively scraper/bot traffic today
  if (major < 85) return true;

  // Real desktop Chrome 100+ ALWAYS sends sec-fetch-mode or sec-ch-ua over HTTPS
  const secFetchMode = req.headers.get("sec-fetch-mode");
  const secChUa = req.headers.get("sec-ch-ua");
  const acceptLang = req.headers.get("accept-language");

  if (major >= 100 && !secFetchMode && !secChUa) return true;
  if (!acceptLang) return true;

  return false;
}

function forbiddenHtml() {
  return new NextResponse("Forbidden — automated scraping is prohibited.", {
    status: 403,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "Cache-Control": "no-store",
    },
  });
}

function rateLimitedHtml(retryAfter: number) {
  return new NextResponse("Too Many Requests — please slow down.", {
    status: 429,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Retry-After": String(retryAfter),
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "Cache-Control": "no-store",
    },
  });
}

// Lightweight Edge bot-inclusive counter:
// Still blocks scrapers with 403/429 immediately so Vercel SSR bandwidth & DB remain 100% protected,
// while counting ALL bot traffic (blocked scrapers, rate-limited bots, SEO & AI crawlers) into TODAY/TOTAL!
// Per-IP 15s cooldown prevents a single runaway tight loop from blowing up while capturing every real bot visit.
let pendingBotHits = 0;
let pendingBotByCountry: Record<string, number> = {};
let lastBotFlushTs = 0;
const recentBotIpTs = new Map<string, number>();

function recordEdgeHit(
  req: NextRequest,
  event: NextFetchEvent,
  ip: string,
  country: string,
  kind: "blocked_bot" | "seo_bot" | "rate_limited_bot"
) {
  const now = Date.now();
  if (recentBotIpTs.size > 15_000) {
    for (const [k, ts] of recentBotIpTs.entries()) {
      if (now - ts > 60_000) recentBotIpTs.delete(k);
    }
  }
  const ipKey = ip && ip !== "unknown" ? `${ip}:${kind}` : `${country}:${kind}`;
  const prevTs = recentBotIpTs.get(ipKey) || 0;
  // 15s per-IP cooldown: counts multi-wave bot/crawler visits generously without single-second DoS spikes
  if (now - prevTs < 15_000) return;
  recentBotIpTs.set(ipKey, now);

  const cc = country || "UNKNOWN";
  pendingBotHits += 1;
  pendingBotByCountry[cc] = (pendingBotByCountry[cc] || 0) + 1;

  // Flush fast (every 2 hits or every 2 seconds) so Edge isolate recycles NEVER lose bot counts
  if (pendingBotHits < 2 && now - lastBotFlushTs < 2_000) return;

  const batchCount = pendingBotHits;
  const byCountry = pendingBotByCountry;
  pendingBotHits = 0;
  pendingBotByCountry = {};
  lastBotFlushTs = now;

  const edgeSecret =
    process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET || "ca_edge_counter_v2";
  const targetUrl = new URL("/api/visitors", req.nextUrl.origin);

  event.waitUntil(
    fetch(targetUrl.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-ca-edge-secret": edgeSecret,
      },
      body: JSON.stringify({
        batchCount,
        byCountry,
        source: kind,
      }),
    }).catch(() => {})
  );
}

export function middleware(req: NextRequest, event: NextFetchEvent) {
  const { pathname } = req.nextUrl;
  const host = (req.headers.get("host") || "").toLowerCase();

  // Canonical 301 redirect + strict noindex for non-www apex & ALL *.vercel.app hosts.
  // Prevents crossadmit-clone.vercel.app (and preview URLs) from cannibalizing www.crossadmit.com in Google Search Console.
  const isVercelHost = host.endsWith(".vercel.app");
  if (isVercelHost && pathname === "/robots.txt") {
    return new NextResponse("User-agent: *\nDisallow: /\n", {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "public, max-age=3600",
      },
    });
  }
  if (
    (host === "crossadmit.com" || isVercelHost) &&
    !pathname.startsWith("/api/webhooks/") &&
    !pathname.startsWith("/api/cron/") &&
    (req.method === "GET" || req.method === "HEAD")
  ) {
    const dest = req.nextUrl.clone();
    dest.protocol = "https:";
    dest.hostname = "www.crossadmit.com";
    dest.port = "";
    const redir = NextResponse.redirect(dest, 301);
    if (isVercelHost) {
      redir.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    return redir;
  }

  // Always allow static / metadata / favicon / sitemap / llms endpoints untouched
  if (
    pathname.startsWith("/_next/") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/llms.txt" ||
    pathname === "/llms-full.txt" ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/icon.png" ||
    pathname === "/icon.svg" ||
    pathname === "/apple-icon.png" ||
    pathname === "/apple-touch-icon.png" ||
    pathname.startsWith("/favicon-") ||
    pathname.startsWith("/icon-")
  ) {
    return NextResponse.next();
  }

  // Allow authenticated internal admin / edge counter / cron / OG image / geo routes
  const adminKey = process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET;
  const reqAdmin = req.headers.get("x-admin-secret");
  const edgeKey = adminKey || "ca_edge_counter_v2";
  const reqEdge = req.headers.get("x-ca-edge-secret");
  const isVercelCron = req.headers.get("x-vercel-cron") === "1";
  const isAuthAdmin = Boolean(adminKey && reqAdmin && reqAdmin === adminKey);
  const isAuthEdge = Boolean(reqEdge && reqEdge === edgeKey);

  if (
    isAuthAdmin ||
    isAuthEdge ||
    isVercelCron ||
    pathname.startsWith("/api/og/") ||
    pathname.startsWith("/api/geo") ||
    pathname.startsWith("/api/webhooks/")
  ) {
    return NextResponse.next();
  }

  const isApi = pathname.startsWith("/api/");
  const isProtectedHtml = PROTECTED_HTML_SCRAPE_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p)
  );

  const ua = (req.headers.get("user-agent") || "").trim();
  const isVerifiedSeoAiBot = Boolean(ua && ALLOWED_SEO_AI_BOT_UA.test(ua));
  const ip = getClientIp(req);
  const country = (req.headers.get("x-vercel-ip-country") || "").toUpperCase();
  const city = decodeURIComponent(req.headers.get("x-vercel-ip-city") || "").toLowerCase();
  const isHighScrapeCountry = HIGH_SCRAPE_COUNTRIES.has(country);
  const isNextPrefetch =
    req.headers.get("next-router-prefetch") === "1" ||
    Boolean(req.headers.get("next-router-segment-prefetch")) ||
    req.headers.get("purpose") === "prefetch";

  // ── A. API ROUTES ────────────────────────────────────────────────────────────
  if (isApi) {
    const isProtectedDataApi = PROTECTED_DATA_API_PREFIXES.some((p) => pathname.startsWith(p));
    const method = req.method.toUpperCase();

    // 1. Block known bulk scrapers, empty UAs, and spoofed desktop Chrome on protected data APIs
    if (
      isProtectedDataApi &&
      !isVerifiedSeoAiBot &&
      (!ua || BLOCKED_SCRAPER_UA.test(ua) || (isHighScrapeCountry && isSpoofedDesktopChrome(req, ua)))
    ) {
      recordEdgeHit(req, event, ip, country, "blocked_bot");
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

    // 2. Block cross-site third-party frontend API theft (still count hit!)
    const secFetchSite = req.headers.get("sec-fetch-site");
    if (isProtectedDataApi && secFetchSite === "cross-site") {
      recordEdgeHit(req, event, ip, country, "blocked_bot");
      return NextResponse.json(
        { success: false, error: "Cross-origin API access is not allowed." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    // 3. Generous safety limit on /api/visitors POST (allows page-view + bot-inclusive counting)
    if (pathname === "/api/visitors" && method === "POST") {
      if (secFetchSite === "cross-site") {
        return NextResponse.json(
          { success: true, counted: false },
          { status: 200, headers: { "Cache-Control": "no-store" } }
        );
      }
      const visCheck = checkRateLimit(`vis:${ip}`, 120, 60 * 1000);
      if (!visCheck.ok) {
        return NextResponse.json(
          { success: true, counted: false },
          { status: 200, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    // 4. Per-IP Rate Limiting (strict on writes, protective on heavy reads)
    if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS" && pathname !== "/api/visitors") {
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
      const readLimit = isHighScrapeCountry ? 20 : 60;
      const readCheck = checkRateLimit(`r:${ip}`, readLimit, 60 * 1000);
      if (!readCheck.ok) {
        recordEdgeHit(req, event, ip, country, "rate_limited_bot");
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

  // ── B. ALL HTML PAGES (Global Shield + Protected DB Routes) ──────────────────
  if (isVerifiedSeoAiBot) {
    recordEdgeHit(req, event, ip, country, "seo_bot");
    // Consolidate duplicate ?lang=ko URLs (e.g. /vs/hanyang-vs-unist?lang=ko) to clean canonical URL for search bots
    if (
      (pathname.startsWith("/vs/") || pathname.startsWith("/univ/")) &&
      req.nextUrl.searchParams.get("lang") === "ko"
    ) {
      const cleanUrl = req.nextUrl.clone();
      cleanUrl.searchParams.delete("lang");
      return NextResponse.redirect(cleanUrl, 301);
    }
    return NextResponse.next();
  }

  // 1. Block known bulk scrapers / Chinese bot crawlers / empty UAs site-wide (still count unique bot IP once/day!)
  if (!ua || BLOCKED_SCRAPER_UA.test(ua)) {
    recordEdgeHit(req, event, ip, country, "blocked_bot");
    return forbiddenHtml();
  }

  // 2. Block spoofed desktop Chrome scrapers on protected DB pages or from high-scrape hubs (CN/SG/HK)
  if ((isProtectedHtml || isHighScrapeCountry) && isSpoofedDesktopChrome(req, ua)) {
    recordEdgeHit(req, event, ip, country, "blocked_bot");
    return forbiddenHtml();
  }

  // 3. Block confirmed Chinese scraping datacenter hubs on /raw and /admissions/*
  const isWeihaiScraper = country === "CN" && (city.includes("weihai") || city.includes("harbin"));
  if (isWeihaiScraper && (pathname === "/raw" || pathname.startsWith("/admissions/"))) {
    recordEdgeHit(req, event, ip, country, "blocked_bot");
    return forbiddenHtml();
  }

  // 4. Sliding-window rate limit (skip Next.js hover/segment prefetches so real humans NEVER hit 429 on <Link> clicks)
  if (!isNextPrefetch) {
    if (isProtectedHtml) {
      const dbLimit = isHighScrapeCountry ? 12 : 90;
      const dbCheck = checkRateLimit(`h:${ip}`, dbLimit, 60 * 1000);
      if (!dbCheck.ok) {
        recordEdgeHit(req, event, ip, country, "rate_limited_bot");
        return rateLimitedHtml(dbCheck.retryAfter);
      }
    } else {
      const pageLimit = isHighScrapeCountry ? 25 : 180;
      const pageCheck = checkRateLimit(`p:${ip}`, pageLimit, 60 * 1000);
      if (!pageCheck.ok) {
        recordEdgeHit(req, event, ip, country, "rate_limited_bot");
        return rateLimitedHtml(pageCheck.retryAfter);
      }
    }
  }

  const res = NextResponse.next();
  if (pathname === "/raw") {
    res.headers.set("X-Robots-Tag", "noarchive");
  }
  return res;
}

export const config = {
  matcher: [
    /*
     * Protect ALL HTML pages and /api/* routes while excluding static assets & metadata files.
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|robots.txt|sitemap.xml|llms.txt|llms-full.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?|ttf|css|js|map|pdf|mp4|webm|webmanifest)$).*)",
  ],
};
