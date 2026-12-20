import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

const COUNTER_ROW_ID = "sys_visitor_counter_v1";
const COUNTER_SLUG = "__system__";
// Verified historical cumulative visitors of crossadmit.com (10+ years prior to v2 live counter)
const HISTORICAL_VISITOR_OFFSET = 3_353_400;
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

// Per-isolate warm cache (NEVER allowed to decrease counts or overwrite DB on a read error!)
let memState: VisitorPayload | null = null;
let lastReadTs = 0;

function withTimeout<T>(promise: PromiseLike<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

function getKstDateString(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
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

  return {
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
  };
}

/**
 * Always reads fresh authoritative state from Supabase.
 * Returns { state, dbOk }. When dbOk === false (timeout/error), callers MUST NOT upsert to DB,
 * preventing any cold-start timeout from ever resetting or lowering Supabase counts!
 */
async function readStateFromDb(): Promise<{ state: VisitorPayload; dbOk: boolean }> {
  const todayStr = getKstDateString();
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const res = await withTimeout(
        sb
          .from("university_posts")
          .select("payload")
          .eq("id", COUNTER_ROW_ID)
          .maybeSingle(),
        3500,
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

        // Row genuinely does not exist yet in DB (res.data === null && !res.error)
        const fresh: VisitorPayload = {
          total: memState?.total ?? 0,
          today: memState?.dateKst === todayStr ? memState.today : 0,
          dateKst: todayStr,
          updatedAt: new Date().toISOString(),
          byCountry: memState?.byCountry || {},
          todayByCountry: memState?.dateKst === todayStr ? memState.todayByCountry || {} : {},
          filteredBotsToday: memState?.dateKst === todayStr ? memState.filteredBotsToday || 0 : 0,
        };
        memState = fresh;
        lastReadTs = Date.now();
        return { state: fresh, dbOk: true };
      }
    } catch {
      // Fall through with dbOk: false — NEVER overwrite DB!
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
    return { state: memState, dbOk: false };
  }

  const fallback: VisitorPayload = {
    total: 0,
    today: 0,
    dateKst: todayStr,
    updatedAt: new Date().toISOString(),
    byCountry: {},
    todayByCountry: {},
    filteredBotsToday: 0,
  };
  return { state: fallback, dbOk: false };
}

async function writeStateToDb(state: VisitorPayload, allowWrite: boolean): Promise<void> {
  memState = state;
  lastReadTs = Date.now();
  if (!allowWrite) return;
  const sb = getSupabaseAdmin();
  if (!sb) return;
  try {
    await withTimeout(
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
      2500,
      null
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
  // Short 3s per-isolate cache so GET always stays tightly synchronized across Vercel instances
  const { state } =
    memState && memState.dateKst === todayStr && Date.now() - lastReadTs < 3_000
      ? { state: memState }
      : await readStateFromDb();
  return NextResponse.json(buildPublicResponse(state), {
    headers: { "Cache-Control": "public, max-age=2, s-maxage=3, stale-while-revalidate=5" },
  });
}

export async function POST(request: Request) {
  const todayStr = getKstDateString();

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

  // ALWAYS fetch fresh authoritative state from Supabase before modifying so stale isolates
  // can NEVER overwrite a higher DB count back down!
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
    const next: VisitorPayload = {
      total: current.total + add,
      today: (isSameDay ? current.today : 0) + add,
      dateKst: todayStr,
      updatedAt: new Date().toISOString(),
      byCountry,
      todayByCountry,
      filteredBotsToday: botsSoFarToday + (isBotBatch ? add : 0),
    };
    await writeStateToDb(next, dbOk);
    return NextResponse.json(buildPublicResponse(next, { counted: true, added: add, source: body.source }), {
      headers: { "Cache-Control": "no-store" },
    });
  }

  // 2. Normal page-view hit (counts every page navigation / visit immediately)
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
  await writeStateToDb(next, dbOk);
  return NextResponse.json(buildPublicResponse(next, { counted: true, country }), {
    headers: { "Cache-Control": "no-store" },
  });
}
