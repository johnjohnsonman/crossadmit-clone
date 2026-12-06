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
    const offset = Math.max(0, Number(body?.offset || 0) || 0);
    const chunkLimit = Number(body?.limit || 0) > 0 ? Number(body.limit) : 0;

    const sliceRows = <T,>(arr: T[]): T[] =>
      chunkLimit > 0 ? arr.slice(offset, offset + chunkLimit) : arr;

    const results: Record<string, number> = {};
    const batchSize = 200;

    if (target === "all" || target === "universities") {
      // Preserve any real YouTube videos already cached in Supabase ca_universities.profile.youtube
      const { data: existingUnis } = await sb
        .from("ca_universities")
        .select("slug, profile");
      const existingYtMap = new Map<string, unknown[]>();
      for (const row of existingUnis || []) {
        const yt = (row.profile as { youtube?: Array<{ youtubeId?: string }> } | null)?.youtube;
        if (Array.isArray(yt) && yt.some((v) => Boolean(v?.youtubeId))) {
          existingYtMap.set(String(row.slug), yt);
        }
      }

      const uRows = sliceRows(
        getUniversities().map((u) => {
          const cachedYt = (existingYtMap.get(u.slug) || []) as Array<{ youtubeId?: string }>;
          const localYt = (u.youtube || []).filter((v) => Boolean(v.youtubeId));
          if (cachedYt.length > 0) {
            const seen = new Set<string>();
            const mergedYt = [...cachedYt, ...localYt].filter((v) => {
              const id = v?.youtubeId;
              if (!id || seen.has(id)) return false;
              seen.add(id);
              return true;
            });
            return toUniversityRow({ ...u, youtube: mergedYt.slice(0, 10) as typeof u.youtube });
          }
          return toUniversityRow(u);
        })
      );
      for (let i = 0; i < uRows.length; i += batchSize) {
        const { error } = await sb
          .from("ca_universities")
          .upsert(uRows.slice(i, i + batchSize), { onConflict: "slug" });
        if (error) throw new Error(`ca_universities: ${error.message}`);
      }
      results.ca_universities = uRows.length;
    }

    if (target === "all" || target === "crossadmit") {
      const caRows = sliceRows(getCrossAdmitSubmissions().map(toCrossAdmitRow));
      for (let i = 0; i < caRows.length; i += batchSize) {
        const { error } = await sb
          .from("crossadmit_submissions")
          .upsert(caRows.slice(i, i + batchSize), { onConflict: "id" });
        if (error) throw new Error(`crossadmit_submissions: ${error.message}`);
      }
      results.crossadmit_submissions = caRows.length;
    }

    if (target === "all" || target === "admissions") {
      const admRows = sliceRows(getAdmissionRecords().map(toAdmissionRow));
      for (let i = 0; i < admRows.length; i += batchSize) {
        const { error } = await sb
          .from("admissions_records")
          .upsert(admRows.slice(i, i + batchSize), { onConflict: "id" });
        if (error) throw new Error(`admissions_records: ${error.message}`);
      }
      results.admissions_records = admRows.length;
    }

    if (target === "prune-stale") {
      // Remove stale/pruned archive IDs from Supabase while strictly preserving live user submissions
      const validCaIds = new Set(getCrossAdmitSubmissions().map((c) => c.id));
      const validAdmIds = new Set(getAdmissionRecords().map((a) => a.id));

      const fetchAllIds = async (table: "crossadmit_submissions" | "admissions_records") => {
        const rows: Array<{ id: string; source?: string | null }> = [];
        let from = 0;
        const page = 1000;
        while (true) {
          const { data, error } = await sb
            .from(table)
            .select("id, source")
            .range(from, from + page - 1);
          if (error) throw new Error(`fetch ${table} ids: ${error.message}`);
          if (!data || data.length === 0) break;
          rows.push(...(data as Array<{ id: string; source?: string | null }>));
          if (data.length < page) break;
          from += page;
        }
        return rows;
      };

      const sbCa = await fetchAllIds("crossadmit_submissions");
      const staleCa = sbCa
        .filter((r) => !validCaIds.has(r.id) && (r.source !== "direct" || /^ca-2027-/.test(r.id)))
        .map((r) => r.id);
      for (let i = 0; i < staleCa.length; i += 200) {
        const { error } = await sb
          .from("crossadmit_submissions")
          .delete()
          .in("id", staleCa.slice(i, i + 200));
        if (error) throw new Error(`prune crossadmit: ${error.message}`);
      }
      results.pruned_crossadmit = staleCa.length;

      const sbAdm = await fetchAllIds("admissions_records");
      const staleAdm = sbAdm
        .filter((r) => !validAdmIds.has(r.id) && (r.source !== "verified" || /^adm-2027-/.test(r.id)))
        .map((r) => r.id);
      for (let i = 0; i < staleAdm.length; i += 200) {
        const { error } = await sb
          .from("admissions_records")
          .delete()
          .in("id", staleAdm.slice(i, i + 200));
        if (error) throw new Error(`prune admissions: ${error.message}`);
      }
      results.pruned_admissions = staleAdm.length;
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
