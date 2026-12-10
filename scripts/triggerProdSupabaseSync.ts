import fs from "fs";
import path from "path";

/**
 * Triggers chunked lossless sync on https://www.crossadmit.com/api/admin/sync-supabase
 * using SYNC_ADMIN_KEY from .env.local (never prints secrets).
 */

function loadSecret(): string {
  const envPath = path.join(process.cwd(), ".env.local");
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf-8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const eq = trimmed.indexOf("=");
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim().replace(/^"|"$/g, "");
      if ((k === "SYNC_ADMIN_KEY" || k === "ADMIN_SECRET") && v && v !== "[SENSITIVE]") {
        return v;
      }
    }
  }
  return process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET || "";
}

async function syncTarget(
  secret: string,
  target: string,
  total: number,
  chunkSize: number,
  startOffset = 0
) {
  let synced = startOffset;
  for (let offset = startOffset; offset < total; offset += chunkSize) {
    let ok = false;
    let lastErr = "";
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch("https://www.crossadmit.com/api/admin/sync-supabase", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-admin-secret": secret,
          },
          body: JSON.stringify({ target, offset, limit: chunkSize }),
          signal: AbortSignal.timeout(55000),
        });
        const json = (await res.json()) as { success?: boolean; synced?: Record<string, number>; error?: string };
        if (!res.ok || !json.success) {
          lastErr = json.error || String(res.status);
          continue;
        }
        const n = Object.values(json.synced || {})[0] || 0;
        synced += n;
        console.log(`[Prod Sync] ${target}: ${synced}/${total} (chunk offset=${offset})`);
        ok = true;
        break;
      } catch (e) {
        lastErr = e instanceof Error ? e.message : String(e);
        console.warn(`[Prod Sync] retry ${attempt}/3 for ${target} offset=${offset}: ${lastErr}`);
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
    if (!ok) {
      throw new Error(`Sync failed for ${target} offset=${offset}: ${lastErr}`);
    }
  }
  return synced;
}

async function main() {
  const secret = loadSecret();
  if (!secret) {
    console.error("Missing SYNC_ADMIN_KEY in .env.local");
    process.exit(1);
  }

  const dataDir = path.join(process.cwd(), "data");
  const uCount = JSON.parse(fs.readFileSync(path.join(dataDir, "universities.json"), "utf-8")).length;
  const caCount = JSON.parse(fs.readFileSync(path.join(dataDir, "crossadmit.json"), "utf-8")).length;
  const admCount = JSON.parse(fs.readFileSync(path.join(dataDir, "all-admissions.json"), "utf-8")).length;

  const only = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1] || "all";
  const startOffset = Number(process.argv.find((a) => a.startsWith("--startOffset="))?.split("=")[1] || "0");
  const skipPrune = process.argv.includes("--skip-prune");
  console.log(`Starting chunked Supabase prod sync (only=${only}, startOffset=${startOffset}): unis=${uCount}, ca=${caCount}, adm=${admCount}`);

  if (only === "all" || only === "universities") await syncTarget(secret, "universities", uCount, 40, only === "universities" ? startOffset : 0);
  if (only === "all" || only === "crossadmit") await syncTarget(secret, "crossadmit", caCount, 1000, only === "crossadmit" ? startOffset : 0);
  if (only === "all" || only === "admissions") await syncTarget(secret, "admissions", admCount, 1200, only === "admissions" ? startOffset : 0);

  if (!skipPrune) {
    // Prune any stale/contaminated archive IDs no longer in clean local JSON
    const pruneRes = await fetch("https://www.crossadmit.com/api/admin/sync-supabase", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-secret": secret,
      },
      body: JSON.stringify({ target: "prune-stale" }),
      signal: AbortSignal.timeout(55000),
    });
    const pruneJson = await pruneRes.json();
    console.log("[Prod Sync] prune-stale:", JSON.stringify(pruneJson.synced || pruneJson));
  }

  const healthRes = await fetch("https://www.crossadmit.com/api/admin/sync-supabase");
  const health = await healthRes.json();
  console.log(JSON.stringify({ status: "ok", health }, null, 2));
}

main().catch((err) => {
  console.error("[triggerProdSupabaseSync] Fatal:", err);
  process.exit(1);
});
