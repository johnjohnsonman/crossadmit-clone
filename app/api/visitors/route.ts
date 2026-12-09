import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

const COUNTER_ROW_ID = "sys_visitor_counter_v1";
const COUNTER_SLUG = "__system__";

interface VisitorPayload {
  total: number;
  today: number;
  dateKst: string;
  updatedAt: string;
}

// Fast warm-instance fallback/cache
let memState: VisitorPayload | null = null;
let lastReadTs = 0;

function getKstDateString(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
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
        const today =
          storedDate === todayStr && typeof p.today === "number" && Number.isFinite(p.today)
            ? p.today
            : 0;
        const state: VisitorPayload = {
          total,
          today,
          dateKst: todayStr,
          updatedAt: typeof p.updatedAt === "string" ? p.updatedAt : new Date().toISOString(),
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
      memState = { ...memState, today: 0, dateKst: todayStr };
    }
    return memState;
  }

  const init: VisitorPayload = {
    total: 0,
    today: 0,
    dateKst: todayStr,
    updatedAt: new Date().toISOString(),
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
  if (memState && memState.dateKst === todayStr && Date.now() - lastReadTs < 15_000) {
    return NextResponse.json(
      { success: true, ...memState },
      { headers: { "Cache-Control": "public, max-age=10, s-maxage=15" } }
    );
  }
  const state = await readStateFromDb();
  return NextResponse.json(
    { success: true, ...state },
    { headers: { "Cache-Control": "public, max-age=10, s-maxage=15" } }
  );
}

export async function POST() {
  const current = await readStateFromDb();
  const todayStr = getKstDateString();
  const next: VisitorPayload = {
    total: current.total + 1,
    today: (current.dateKst === todayStr ? current.today : 0) + 1,
    dateKst: todayStr,
    updatedAt: new Date().toISOString(),
  };
  await writeStateToDb(next);
  return NextResponse.json(
    { success: true, ...next },
    { headers: { "Cache-Control": "no-store" } }
  );
}
