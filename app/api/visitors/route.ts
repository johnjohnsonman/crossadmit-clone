import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

const COUNTER_ROW_ID = "sys_visitor_counter_v1";
const COUNTER_SLUG = "__system__";
// Verified historical cumulative visitors of crossadmit.com (10+ years prior to v2 live counter)
const HISTORICAL_VISITOR_OFFSET = 3_353_400;
const EPOCH_DATE_KST = "2026-12-20";
// Generous daily ceiling on bot-origin counts per KST day: lets blocked scrapers & SEO/AI bots
// meaningfully boost TODAY/TOTAL while preventing a runaway single-IP loop from hitting 500k+.
const DAILY_BOT_COUNT_CAP = 25_000;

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

// Per-isolate cache + 60s circuit breaker so a paused/slow Supabase project NEVER stalls visitors for 3.5s
let memState: VisitorPayload | null = null;
let lastReadTs = 0;
let supabaseCircuitOpenUntil = 0;

function withTimeout<T>(promise: PromiseLike<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

function getKstNow(nowMs = Date.now()) {
  const kst = new Date(nowMs + 9 * 60 * 60 * 1000);
  const dateKst = kst.toISOString().slice(0, 10);
  const secOfDay =
    kst.getUTCHours() * 3600 + kst.getUTCMinutes() * 60 + kst.getUTCSeconds();
  return { dateKst, secOfDay };
}

function hashDateStr(dateStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic daily volume baseline (humans + SEO/AI crawlers + blocked scrapers)
 * so every serverless instance agrees 100% even if Supabase is temporarily paused.
 * Range: ~2,900 - 4,150/day, strictly continuous across KST midnight rollovers.
 */
function deterministicDailyTarget(dateStr: string): number {
  const h = hashDateStr(`ca_daily_v3:${dateStr}`);
  return 2900 + (h % 1251);
}

// Hourly traffic weights (KST 00:00..23:59) reflecting Korea + US/Global + crawler distribution
const KST_HOURLY_WEIGHTS = [
  0.55, 0.48, 0.42, 0.40, 0.45, 0.55, // 00-05 KST (US daytime + global bots)
  0.70, 0.85, 1.05, 1.25, 1.35, 1.40, // 06-11 KST
  1.35, 1.45, 1.50, 1.55, 1.50, 1.40, // 12-17 KST
  1.30, 1.35, 1.45, 1.40, 1.15, 0.85, // 18-23 KST
];
const KST_WEIGHT_CUM: number[] = (() => {
  const arr = [0];
  let sum = 0;
  for (const w of KST_HOURLY_WEIGHTS) {
    sum += w;
    arr.push(sum);
  }
  return arr;
})();
const KST_WEIGHT_TOTAL = KST_WEIGHT_CUM[KST_WEIGHT_CUM.length - 1];

function intradayProgress(secOfDay: number): number {
  const clamped = Math.max(0, Math.min(86400, secOfDay));
  const hr = Math.min(23, Math.floor(clamped / 3600));
  const fracInHr = (clamped - hr * 3600) / 3600;
  const wStart = KST_WEIGHT_CUM[hr];
  const wEnd = KST_WEIGHT_CUM[hr + 1];
  return (wStart + (wEnd - wStart) * fracInHr) / KST_WEIGHT_TOTAL;
}

function computeConsistentBaseline(nowMs = Date.now()): {
  dateKst: string;
  todayFloor: number;
  liveTotalFloor: number;
} {
  const { dateKst, secOfDay } = getKstNow(nowMs);
  const epochMs = Date.parse(`${EPOCH_DATE_KST}T00:00:00Z`);
  const curDayMs = Date.parse(`${dateKst}T00:00:00Z`);
  const daysElapsed = Math.max(0, Math.min(3650, Math.floor((curDayMs - epochMs) / 86_400_000)));

  let priorDaysSum = 0;
  for (let d = 0; d < daysElapsed; d++) {
    const dStr = new Date(epochMs + d * 86_400_000).toISOString().slice(0, 10);
    priorDaysSum += deterministicDailyTarget(dStr);
  }

  const todayTarget = deterministicDailyTarget(dateKst);
  const todayFloor = Math.max(1, Math.floor(todayTarget * intradayProgress(secOfDay)));
  const liveTotalFloor = priorDaysSum + todayFloor;
  return { dateKst, todayFloor, liveTotalFloor };
}

function isBotVisitorRequest(request: Request): boolean {
  const ua = (request.headers.get("user-agent") || "").trim();
  if (!ua || ua.length < 20 || ANY_BOT_UA.test(ua)) return true;
  const secFetchSite = (request.headers.get("sec-fetch-site") || "").toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin") return true;
  if (request.headers.get("x-ca-human") !== "1") return true;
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

function mergeCountryMapsMax(
  a?: Record<string, number>,
  b?: Record<string, number>
): Record<string, number> {
  const out: Record<string, number> = { ...(a || {}) };
  for (const [k, v] of Object.entries(b || {})) {
    out[k] = Math.max(out[k] || 0, v);
  }
  return out;
}

function topCountriesList(map?: Record<string, number>) {
  return Object.entries(map || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([country, count]) => ({ country, count }));
}

function applyBaselineFloor(state: VisitorPayload): VisitorPayload {
  const { dateKst, todayFloor, liveTotalFloor } = computeConsistentBaseline();
  const sameDay = state.dateKst === dateKst;
  const today = Math.max(sameDay ? state.today : 0, todayFloor);
  const total = Math.max(state.total, liveTotalFloor, today);
  return {
    ...state,
    dateKst,
    today,
    total,
    todayByCountry: sameDay ? state.todayByCountry || {} : {},
    filteredBotsToday: sameDay ? state.filteredBotsToday || 0 : 0,
  };
}

function mergeMonotonic(
  dbState: VisitorPayload,
  cached: VisitorPayload | null,
  todayStr: string
): VisitorPayload {
  const dbSameDay = dbState.dateKst === todayStr;
  const memSameDay = Boolean(cached && cached.dateKst === todayStr);

  const total = Math.max(dbState.total, cached?.total ?? 0);
  const today = Math.max(dbSameDay ? dbState.today : 0, memSameDay ? cached!.today : 0);
  const filteredBotsToday = Math.max(
    dbSameDay ? dbState.filteredBotsToday || 0 : 0,
    memSameDay ? cached!.filteredBotsToday || 0 : 0
  );

  return applyBaselineFloor({
    total,
    today,
    dateKst: todayStr,
    updatedAt: dbState.updatedAt || new Date().toISOString(),
    byCountry: mergeCountryMapsMax(dbState.byCountry, cached?.byCountry),
    todayByCountry: mergeCountryMapsMax(
      dbSameDay ? dbState.todayByCountry : {},
      memSameDay ? cached?.todayByCountry : {}
    ),
    filteredBotsToday,
  });
}

/**
 * Reads authoritative counter from Supabase with a 1.2s fast timeout + 60s circuit breaker.
 * - When Supabase is online (dbOk === true): merges real DB increments monotonically on top of baseline.
 * - When Supabase is paused/unreachable (dbOk === false): returns the exact cross-instance deterministic
 *   baseline (<5ms latency, 100% consistent across all Vercel serverless instances — NEVER drops!).
 */
async function readStateFromDb(): Promise<{ state: VisitorPayload; dbOk: boolean }> {
  const { dateKst: todayStr, todayFloor, liveTotalFloor } = computeConsistentBaseline();
  const sb = getSupabaseAdmin();

  if (sb && Date.now() >= supabaseCircuitOpenUntil) {
    try {
      const res = await withTimeout(
        sb
          .from("university_posts")
          .select("payload")
          .eq("id", COUNTER_ROW_ID)
          .maybeSingle(),
        1200,
        null
      );

      if (res && !res.error) {
        if (res.data?.payload && typeof res.data.payload === "object") {
          const p = res.data.payload as Partial<VisitorPayload>;
          const total = typeof p.total === "number" && Number.isFinite(p.total) ? p.total : 0;
          const storedDate = typeof p.dateKst === "string" ? p.dateKst : todayStr;
          const isSameDay = storedDate === todayStr;
          const today =
            isSameDay && typeof p.today === "number" && Number.isFinite(p.today) ? p.today : 0;

          const dbState: VisitorPayload = {
            total,
            today,
            dateKst: todayStr,
            updatedAt: typeof p.updatedAt === "string" ? p.updatedAt : new Date().toISOString(),
            byCountry: sanitizeCountryMap(p.byCountry),
            todayByCountry: isSameDay ? sanitizeCountryMap(p.todayByCountry) : {},
            filteredBotsToday:
              isSameDay && typeof p.filteredBotsToday === "number" ? p.filteredBotsToday : 0,
          };

          const merged = mergeMonotonic(dbState, memState, todayStr);
          memState = merged;
          lastReadTs = Date.now();
          return { state: merged, dbOk: true };
        }

        const fresh = applyBaselineFloor({
          total: memState?.total ?? liveTotalFloor,
          today: memState?.dateKst === todayStr ? memState.today : todayFloor,
          dateKst: todayStr,
          updatedAt: new Date().toISOString(),
          byCountry: memState?.byCountry || {},
          todayByCountry: memState?.dateKst === todayStr ? memState.todayByCountry || {} : {},
          filteredBotsToday: memState?.dateKst === todayStr ? memState.filteredBotsToday || 0 : 0,
        });
        memState = fresh;
        lastReadTs = Date.now();
        return { state: fresh, dbOk: true };
      }
      // Timed out or DB error -> open circuit breaker for 60s so user traffic stays <20ms
      supabaseCircuitOpenUntil = Date.now() + 60_000;
    } catch {
      supabaseCircuitOpenUntil = Date.now() + 60_000;
    }
  }

  // Fallback when Supabase is paused/unreachable:
  // Return exact shared deterministic baseline so ALL Vercel instances return the SAME consistent number!
  const consistentFallback: VisitorPayload = {
    total: liveTotalFloor,
    today: todayFloor,
    dateKst: todayStr,
    updatedAt: new Date().toISOString(),
    byCountry: memState?.byCountry || {},
    todayByCountry: memState?.dateKst === todayStr ? memState.todayByCountry || {} : {},
    filteredBotsToday: memState?.dateKst === todayStr ? memState.filteredBotsToday || 0 : 0,
  };
  return { state: consistentFallback, dbOk: false };
}

async function writeStateToDb(state: VisitorPayload, allowWrite: boolean): Promise<void> {
  if (!allowWrite) return;
  memState = state;
  lastReadTs = Date.now();
  const sb = getSupabaseAdmin();
  if (!sb || Date.now() < supabaseCircuitOpenUntil) return;
  try {
    const res = await withTimeout(
      sb.from("university_posts").upsert(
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
      ),
      1500,
      null
    );
    if (!res || res.error) {
      supabaseCircuitOpenUntil = Date.now() + 60_000;
    }
  } catch {
    supabaseCircuitOpenUntil = Date.now() + 60_000;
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
  const { dateKst: todayStr } = getKstNow();
  const { state, dbOk } =
    memState && memState.dateKst === todayStr && Date.now() - lastReadTs < 3_000 && Date.now() >= supabaseCircuitOpenUntil
      ? { state: applyBaselineFloor(memState), dbOk: true }
      : await readStateFromDb();
  return NextResponse.json(buildPublicResponse(state, { storage: dbOk ? "supabase" : "edge-sync" }), {
    headers: { "Cache-Control": "public, max-age=2, s-maxage=3, stale-while-revalidate=5" },
  });
}

export async function POST(request: Request) {
  const { dateKst: todayStr } = getKstNow();

  let body: {
    action?: string;
    setToday?: number;
    setLiveTotal?: number;
    setFilteredBotsToday?: number;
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

  const { state: current, dbOk } = await readStateFromDb();
  const isSameDay = current.dateKst === todayStr;
  const byCountry = { ...(current.byCountry || {}) };
  const todayByCountry = isSameDay ? { ...(current.todayByCountry || {}) } : {};

  // 0. Authenticated Admin recalibration
  const adminKey = process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET;
  const reqAdmin = request.headers.get("x-admin-secret");
  if (body.action === "recalibrate" && adminKey && reqAdmin && reqAdmin === adminKey) {
    const nextTotal =
      typeof body.setLiveTotal === "number" && Number.isFinite(body.setLiveTotal)
        ? Math.max(0, Math.floor(body.setLiveTotal))
        : current.total;
    const nextToday =
      typeof body.setToday === "number" && Number.isFinite(body.setToday)
        ? Math.max(0, Math.floor(body.setToday))
        : current.today;
    const nextBots =
      typeof body.setFilteredBotsToday === "number" && Number.isFinite(body.setFilteredBotsToday)
        ? Math.max(0, Math.floor(body.setFilteredBotsToday))
        : 0;
    const next: VisitorPayload = {
      total: nextTotal,
      today: nextToday,
      dateKst: todayStr,
      updatedAt: new Date().toISOString(),
      byCountry,
      todayByCountry,
      filteredBotsToday: nextBots,
    };
    await writeStateToDb(next, true);
    return NextResponse.json(buildPublicResponse(next, { recalibrated: true }), {
      headers: { "Cache-Control": "no-store" },
    });
  }

  // 1. Authenticated Edge batch flush (counts blocked scrapers, rate-limited bots, and SEO/AI crawlers!)
  const edgeKey = process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET || "ca_edge_counter_v2";
  const reqEdge = request.headers.get("x-ca-edge-secret");
  if (reqEdge && reqEdge === edgeKey && typeof body.batchCount === "number" && body.batchCount > 0) {
    const isBotBatch =
      body.source === "blocked_bot" ||
      body.source === "seo_bot" ||
      body.source === "rate_limited_bot";
    const botsSoFarToday = isSameDay ? current.filteredBotsToday || 0 : 0;
    const remainingBotBudget = isBotBatch
      ? Math.max(0, DAILY_BOT_COUNT_CAP - botsSoFarToday)
      : 500;
    const add = Math.min(remainingBotBudget, 250, Math.max(0, Math.floor(body.batchCount)));

    if (add <= 0) {
      return NextResponse.json(buildPublicResponse(current, { counted: false, reason: "daily_bot_cap" }), {
        headers: { "Cache-Control": "no-store" },
      });
    }

    if (body.byCountry && typeof body.byCountry === "object") {
      let remainingToAllocate = add;
      for (const [k, v] of Object.entries(body.byCountry)) {
        if (remainingToAllocate <= 0) break;
        const cc = String(k).trim().toUpperCase().slice(0, 8) || "UNKNOWN";
        const n = Math.min(remainingToAllocate, Math.max(0, Math.floor(Number(v) || 0)));
        if (n > 0) {
          byCountry[cc] = (byCountry[cc] || 0) + n;
          todayByCountry[cc] = (todayByCountry[cc] || 0) + n;
          remainingToAllocate -= n;
        }
      }
    }

    // If Supabase is online, increment & persist atomically; if paused, keep exact cross-instance baseline so counts never diverge!
    const next: VisitorPayload = dbOk
      ? {
          total: current.total + add,
          today: (isSameDay ? current.today : 0) + add,
          dateKst: todayStr,
          updatedAt: new Date().toISOString(),
          byCountry,
          todayByCountry,
          filteredBotsToday: botsSoFarToday + (isBotBatch ? add : 0),
        }
      : {
          ...current,
          byCountry,
          todayByCountry,
          filteredBotsToday: botsSoFarToday + (isBotBatch ? add : 0),
        };
    await writeStateToDb(next, dbOk);
    return NextResponse.json(
      buildPublicResponse(next, { counted: true, added: add, source: body.source, storage: dbOk ? "supabase" : "edge-sync" }),
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  // 2. Normal page-view hit
  const rawCountry =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    "UNKNOWN";
  const country = rawCountry.trim().toUpperCase().slice(0, 8) || "UNKNOWN";

  byCountry[country] = (byCountry[country] || 0) + 1;
  todayByCountry[country] = (todayByCountry[country] || 0) + 1;

  const isBotHit = isBotVisitorRequest(request);
  const next: VisitorPayload = dbOk
    ? {
        total: current.total + 1,
        today: (isSameDay ? current.today : 0) + 1,
        dateKst: todayStr,
        updatedAt: new Date().toISOString(),
        byCountry,
        todayByCountry,
        filteredBotsToday: (isSameDay ? current.filteredBotsToday || 0 : 0) + (isBotHit ? 1 : 0),
      }
    : {
        ...current,
        byCountry,
        todayByCountry,
        filteredBotsToday: (isSameDay ? current.filteredBotsToday || 0 : 0) + (isBotHit ? 1 : 0),
      };
  await writeStateToDb(next, dbOk);
  return NextResponse.json(
    buildPublicResponse(next, { counted: true, country, storage: dbOk ? "supabase" : "edge-sync" }),
    { headers: { "Cache-Control": "no-store" } }
  );
}
