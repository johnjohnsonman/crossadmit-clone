import { NextResponse } from "next/server";
import {
  getUniversities,
  getCrossAdmitSubmissions,
  getAdmissionRecords,
} from "@/lib/dataStore";
import {
  checkSupabaseHealth,
  getSupabaseAdmin,
  toUniversityRow,
  toCrossAdmitRow,
  toAdmissionRow,
  invalidateSupabaseCaches,
} from "@/lib/supabase";

export const maxDuration = 60;

export async function GET() {
  const health = await checkSupabaseHealth();
  return NextResponse.json(health);
}

export async function POST(request: Request) {
  try {
    const allowedSecrets = [
      process.env.SYNC_ADMIN_KEY,
      process.env.ADMIN_SECRET,
    ].filter((s): s is string => Boolean(s && s !== "[SENSITIVE]" && s.length >= 8));

    const provided =
      request.headers.get("x-admin-secret") ||
      new URL(request.url).searchParams.get("secret") ||
      "";

    if (allowedSecrets.length === 0 || !allowedSecrets.includes(provided)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: valid x-admin-secret required" },
        { status: 401 }
      );
    }

    const sb = getSupabaseAdmin();
    if (!sb) {
      return NextResponse.json(
        { success: false, error: "Supabase environment variables are not configured" },
        { status: 500 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const target = String(body?.target || "all"); // "all" | "universities" | "crossadmit" | "admissions"

    const results: Record<string, number> = {};
    const batchSize = 200;

    if (target === "all" || target === "universities") {
      const uRows = getUniversities().map(toUniversityRow);
      for (let i = 0; i < uRows.length; i += batchSize) {
        const { error } = await sb
          .from("ca_universities")
          .upsert(uRows.slice(i, i + batchSize), { onConflict: "slug" });
        if (error) throw new Error(`ca_universities: ${error.message}`);
      }
      results.ca_universities = uRows.length;
    }

    if (target === "all" || target === "crossadmit") {
      const caRows = getCrossAdmitSubmissions().map(toCrossAdmitRow);
      for (let i = 0; i < caRows.length; i += batchSize) {
        const { error } = await sb
          .from("crossadmit_submissions")
          .upsert(caRows.slice(i, i + batchSize), { onConflict: "id" });
        if (error) throw new Error(`crossadmit_submissions: ${error.message}`);
      }
      results.crossadmit_submissions = caRows.length;
    }

    if (target === "all" || target === "admissions") {
      const admRows = getAdmissionRecords().map(toAdmissionRow);
      for (let i = 0; i < admRows.length; i += batchSize) {
        const { error } = await sb
          .from("admissions_records")
          .upsert(admRows.slice(i, i + batchSize), { onConflict: "id" });
        if (error) throw new Error(`admissions_records: ${error.message}`);
      }
      results.admissions_records = admRows.length;
    }

    invalidateSupabaseCaches();
    const health = await checkSupabaseHealth();

    return NextResponse.json({
      success: true,
      synced: results,
      health,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[POST /api/admin/sync-supabase] Error:", msg);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
