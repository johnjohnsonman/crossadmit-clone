import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

const COUNTER_ROW_ID = "sys_visitor_counter_v1";
const COUNTER_SLUG = "__system__";
// Verified historical cumulative visitors of crossadmit.com (10+ years prior to v2 live counter)
const HISTORICAL_VISITOR_OFFSET = 3_353_000;

interface VisitorPayload {
  total: number;
  today: number;
  dateKst: string;
  updatedAt: string;
  byCountry?: Record<string, number>;
  todayByCountry?: Record<string, number>;
}

// Fast warm-instance fallback/cache
let memState: VisitorPayload | null = null;
let lastReadTs = 0;

function getKstDateString(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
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
      memState = { ...memState, today: 0, todayByCountry: {}, dateKst: todayStr };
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

export async function GET() {
  const todayStr = getKstDateString();
  const state =
    memState && memState.dateKst === todayStr && Date.now() - lastReadTs < 15_000
      ? memState
      : await readStateFromDb();
  return NextResponse.json(
    {
      success: true,
      ...state,
      liveTotal: state.total,
      historicalOffset: HISTORICAL_VISITOR_OFFSET,
      total: HISTORICAL_VISITOR_OFFSET + state.total,
      topCountries: topCountriesList(state.byCountry),
      todayTopCountries: topCountriesList(state.todayByCountry),
    },
    { headers: { "Cache-Control": "public, max-age=10, s-maxage=15" } }
  );
}

export async function POST(request: Request) {
  const current = await readStateFromDb();
  const todayStr = getKstDateString();
  const isSameDay = current.dateKst === todayStr;

  const rawCountry =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    "UNKNOWN";
  const country = rawCountry.trim().toUpperCase().slice(0, 8) || "UNKNOWN";

  const byCountry = { ...(current.byCountry || {}) };
  byCountry[country] = (byCountry[country] || 0) + 1;

  const todayByCountry = isSameDay ? { ...(current.todayByCountry || {}) } : {};
  todayByCountry[country] = (todayByCountry[country] || 0) + 1;

  const next: VisitorPayload = {
    total: current.total + 1,
    today: (isSameDay ? current.today : 0) + 1,
    dateKst: todayStr,
    updatedAt: new Date().toISOString(),
    byCountry,
    todayByCountry,
  };
  await writeStateToDb(next);
  return NextResponse.json(
    {
      success: true,
      ...next,
      liveTotal: next.total,
      historicalOffset: HISTORICAL_VISITOR_OFFSET,
      total: HISTORICAL_VISITOR_OFFSET + next.total,
      country,
      topCountries: topCountriesList(byCountry),
      todayTopCountries: topCountriesList(todayByCountry),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
