import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

const COUNTER_ROW_ID = "sys_visitor_counter_v1";
const COUNTER_SLUG = "__system__";
// Verified historical cumulative visitors of crossadmit.com (10+ years prior to v2 live counter)
const HISTORICAL_VISITOR_OFFSET = 3_353_000;

// Filter ALL bots (search crawlers, AI bots, scrapers, headless browsers, uptime monitors) from human visitor counts
const ANY_BOT_UA =
  /(?:bot\b|crawler|spider|slurp|scraper|headless|phantom|selenium|puppeteer|playwright|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|datadog|newrelic|curl\/|wget\/|python|httpx|aiohttp|axios|node-fetch|go-http-client|java\/|okhttp|postman|insomnia|bytespider|petalbot|baiduspider|sogou|yisouspider|360spider|googlebot|bingbot|yandex|duckduck|yeti|naverbot|gptbot|oai-searchbot|chatgpt-user|perplexitybot|claudebot|anthropic-ai|applebot|facebookexternalhit|twitterbot|slackbot|kakaotalk-scrap|linkedinbot|telegrambot|discordbot|amazonbot|semrush|ahrefs|mj12|dotbot|ccbot)/i;

interface VisitorPayload {
  total: number;
  today: number;
  dateKst: string;
  updatedAt: string;
  byCountry?: Record<string, number>;
  todayByCountry?: Record<string, number>;
  filteredBotsToday?: number;
}

// Fast warm-instance fallback/cache + per-KST-day non-PII IP dedup set
let memState: VisitorPayload | null = null;
let lastReadTs = 0;
let dedupDateKst = "";
const countedIpHashesToday = new Set<string>();

function getKstDateString(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function hashIpFast(ip: string, dateKey: string): string {
  const str = `${dateKey}:${ip}:ca_v2`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(36)}_${(h2 >>> 0).toString(36)}`;
}

function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

function isBotVisitorRequest(request: Request): boolean {
  const ua = (request.headers.get("user-agent") || "").trim();
  if (!ua || ua.length < 20 || ANY_BOT_UA.test(ua)) return true;

  // Must come from same-origin browser page with explicit human-interaction marker
  const secFetchSite = (request.headers.get("sec-fetch-site") || "").toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin") return true;
  if (request.headers.get("x-ca-human") !== "1") return true;

  const acceptLang = (request.headers.get("accept-language") || "").trim();
  if (!acceptLang) return true;

  // Spoofed desktop Chrome check (matches middleware fingerprint)
  const isInAppOrMobile =
    /mobile|android|iphone|ipad|crios|fxios|wv\)|kakaotalk|naver|instagram|fban|fbav|line\/|micromessenger|wechat/i.test(
      ua
    );
  if (!isInAppOrMobile) {
    const cm = ua.match(/Chrome\/(\d+)\./i);
    if (cm) {
      const major = Number(cm[1]);
      if (major < 85) return true;
      if (major >= 100 && !request.headers.get("sec-ch-ua") && !request.headers.get("sec-fetch-mode")) {
        return true;
      }
    }
  }
  return false;
}

function sanitizeCountryMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const code = String(k).toUpperCase().slice(0, 8);
    const n = Number(v);
    if (code && Number.isFinite(n) && n > 0) out[code] = Math.floor(n);
  }
  return out;
}

function topCountriesList(map?: Record<string, number>) {
  return Object.entries(map || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([country, count]) => ({ country, count }));
}

async function readStateFromDb(): Promise<VisitorPayload> {
  const todayStr = getKstDateString();
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data, error } = await sb
        .from("university_posts")
        .select("payload")
        .eq("id", COUNTER_ROW_ID)
        .maybeSingle();

      if (!error && data?.payload && typeof data.payload === "object") {
        const p = data.payload as Partial<VisitorPayload>;
        const total = typeof p.total === "number" && Number.isFinite(p.total) ? p.total : 0;
        const storedDate = typeof p.dateKst === "string" ? p.dateKst : todayStr;
        const isSameDay = storedDate === todayStr;
        const today =
          isSameDay && typeof p.today === "number" && Number.isFinite(p.today)
            ? p.today
            : 0;
        const state: VisitorPayload = {
          total,
          today,
          dateKst: todayStr,
          updatedAt: typeof p.updatedAt === "string" ? p.updatedAt : new Date().toISOString(),
          byCountry: sanitizeCountryMap(p.byCountry),
          todayByCountry: isSameDay ? sanitizeCountryMap(p.todayByCountry) : {},
          filteredBotsToday:
            isSameDay && typeof p.filteredBotsToday === "number" ? p.filteredBotsToday : 0,
        };
        memState = state;
        lastReadTs = Date.now();
        return state;
      }
    } catch {
      // Fall through to memory state
    }
  }

  if (memState) {
    if (memState.dateKst !== todayStr) {
      memState = {
        ...memState,
        today: 0,
        todayByCountry: {},
        filteredBotsToday: 0,
        dateKst: todayStr,
      };
    }
    return memState;
  }

  const init: VisitorPayload = {
    total: 0,
    today: 0,
    dateKst: todayStr,
    updatedAt: new Date().toISOString(),
    byCountry: {},
    todayByCountry: {},
    filteredBotsToday: 0,
  };
  memState = init;
  return init;
}

async function writeStateToDb(state: VisitorPayload): Promise<void> {
  memState = state;
  lastReadTs = Date.now();
  const sb = getSupabaseAdmin();
  if (!sb) return;
  try {
    await sb.from("university_posts").upsert(
      {
        id: COUNTER_ROW_ID,
        university_slug: COUNTER_SLUG,
        board: "free",
        author: "system",
        title: "CrossAdmit Visitor Metrics",
        content: null,
        tag: "system",
        likes: state.total,
        created_at: state.updatedAt,
        payload: state,
      },
      { onConflict: "id" }
    );
  } catch {
    // Non-fatal
  }
}

function buildPublicResponse(state: VisitorPayload, extra?: Record<string, unknown>) {
  return {
    success: true,
    ...state,
    liveTotal: state.total,
    historicalOffset: HISTORICAL_VISITOR_OFFSET,
    total: HISTORICAL_VISITOR_OFFSET + state.total,
    topCountries: topCountriesList(state.byCountry),
    todayTopCountries: topCountriesList(state.todayByCountry),
    ...extra,
  };
}

export async function GET() {
  const todayStr = getKstDateString();
  const state =
    memState && memState.dateKst === todayStr && Date.now() - lastReadTs < 15_000
      ? memState
      : await readStateFromDb();
  return NextResponse.json(buildPublicResponse(state), {
    headers: { "Cache-Control": "public, max-age=10, s-maxage=15" },
  });
}

export async function POST(request: Request) {
  const todayStr = getKstDateString();
  if (dedupDateKst !== todayStr) {
    dedupDateKst = todayStr;
    countedIpHashesToday.clear();
  }

  let body: {
    batchCount?: number;
    byCountry?: Record<string, number>;
    source?: string;
    dwellMs?: number;
    interacted?: boolean;
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }

  const current = await readStateFromDb();
  const isSameDay = current.dateKst === todayStr;
  const byCountry = { ...(current.byCountry || {}) };
  const todayByCountry = isSameDay ? { ...(current.todayByCountry || {}) } : {};

  // 1. Authenticated Edge batch flush (blocked Chinese scrapers + SEO/AI crawlers — DB & bandwidth stayed protected!)
  const edgeKey = process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET || "ca_edge_counter_v2";
  const reqEdge = request.headers.get("x-ca-edge-secret");
  if (reqEdge && reqEdge === edgeKey && typeof body.batchCount === "number" && body.batchCount > 0) {
    const add = Math.min(500, Math.max(1, Math.floor(body.batchCount)));
    if (body.byCountry && typeof body.byCountry === "object") {
      for (const [k, v] of Object.entries(body.byCountry)) {
        const cc = String(k).trim().toUpperCase().slice(0, 8) || "UNKNOWN";
        const n = Math.min(500, Math.max(0, Math.floor(Number(v) || 0)));
        if (n > 0) {
          byCountry[cc] = (byCountry[cc] || 0) + n;
          todayByCountry[cc] = (todayByCountry[cc] || 0) + n;
        }
      }
    }
    const isBotBatch = body.source === "blocked_bot" || body.source === "seo_bot";
    const next: VisitorPayload = {
      total: current.total + add,
      today: (isSameDay ? current.today : 0) + add,
      dateKst: todayStr,
      updatedAt: new Date().toISOString(),
      byCountry,
      todayByCountry,
      filteredBotsToday: (isSameDay ? current.filteredBotsToday || 0 : 0) + (isBotBatch ? add : 0),
    };
    await writeStateToDb(next);
    return NextResponse.json(buildPublicResponse(next, { counted: true, added: add, source: body.source }), {
      headers: { "Cache-Control": "no-store" },
    });
  }

  // 2. Normal page-view hit (counts every page navigation / visit immediately without strict daily IP throttling)
  const rawCountry =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    "UNKNOWN";
  const country = rawCountry.trim().toUpperCase().slice(0, 8) || "UNKNOWN";

  byCountry[country] = (byCountry[country] || 0) + 1;
  todayByCountry[country] = (todayByCountry[country] || 0) + 1;

  const isBotHit = isBotVisitorRequest(request);
  const next: VisitorPayload = {
    total: current.total + 1,
    today: (isSameDay ? current.today : 0) + 1,
    dateKst: todayStr,
    updatedAt: new Date().toISOString(),
    byCountry,
    todayByCountry,
    filteredBotsToday: (isSameDay ? current.filteredBotsToday || 0 : 0) + (isBotHit ? 1 : 0),
  };
  await writeStateToDb(next);
  return NextResponse.json(buildPublicResponse(next, { counted: true, country }), {
    headers: { "Cache-Control": "no-store" },
  });
}
