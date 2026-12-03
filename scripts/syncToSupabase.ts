import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import type {
  UniversityProfile,
  CrossAdmitSubmission,
  AdmissionRecord,
} from "../lib/types";
import {
  toUniversityRow,
  toCrossAdmitRow,
  toAdmissionRow,
} from "../lib/supabase";

/**
 * Local CLI bulk sync script:
 * Uploads data/universities.json, data/crossadmit.json, and data/all-admissions.json
 * into Supabase Postgres in idempotent 200-row batches.
 *
 * Usage:
 *   npx tsx scripts/syncToSupabase.ts
 */

function loadDotEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf-8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const eq = trimmed.indexOf("=");
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^"|"$/g, "");
    if (!process.env[k] && v && v !== "[SENSITIVE]") {
      process.env[k] = v;
    }
  }
}

async function upsertBatches<T>(
  label: string,
  rows: T[],
  fn: (batch: T[]) => Promise<{ error: { message: string } | null }>,
  batchSize = 200
) {
  let synced = 0;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const { error } = await fn(batch);
    if (error) {
      throw new Error(`[${label}] batch ${i}-${i + batch.length} failed: ${error.message}`);
    }
    synced += batch.length;
    console.log(`[Supabase Sync] ${label}: ${synced}/${rows.length}`);
  }
  return synced;
}

async function main() {
  loadDotEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !url.startsWith("https://") || !key || key === "[SENSITIVE]") {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.\n" +
        "Set them in .env.local (or run POST /api/admin/sync-supabase on Vercel Production)."
    );
    process.exit(1);
  }

  const sb = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const dataDir = path.join(process.cwd(), "data");
  const unis: UniversityProfile[] = JSON.parse(
    fs.readFileSync(path.join(dataDir, "universities.json"), "utf-8")
  );
  const ca: CrossAdmitSubmission[] = JSON.parse(
    fs.readFileSync(path.join(dataDir, "crossadmit.json"), "utf-8")
  );
  const adm: AdmissionRecord[] = JSON.parse(
    fs.readFileSync(path.join(dataDir, "all-admissions.json"), "utf-8")
  );

  const uRows = unis.map(toUniversityRow);
  const caRows = ca.map(toCrossAdmitRow);
  const admRows = adm.map(toAdmissionRow);

  await upsertBatches("ca_universities", uRows, async (b) =>
    sb.from("ca_universities").upsert(b, { onConflict: "slug" })
  );
  await upsertBatches("crossadmit_submissions", caRows, async (b) =>
    sb.from("crossadmit_submissions").upsert(b, { onConflict: "id" })
  );
  await upsertBatches("admissions_records", admRows, async (b) =>
    sb.from("admissions_records").upsert(b, { onConflict: "id" })
  );

  console.log(
    JSON.stringify(
      {
        status: "ok",
        synced: {
          universities: uRows.length,
          crossadmit_submissions: caRows.length,
          admissions_records: admRows.length,
        },
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[syncToSupabase] Fatal:", err);
  process.exit(1);
});
