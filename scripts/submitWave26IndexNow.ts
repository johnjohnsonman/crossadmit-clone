import fs from "fs";
import path from "path";

function loadSecret(): string {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return "";
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if ((k === "SYNC_ADMIN_KEY" || k === "ADMIN_SECRET") && v && v !== "[SENSITIVE]") {
      return v;
    }
  }
  return "";
}

async function main() {
  const secret = loadSecret();
  const curated = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "data", "curated-matchups.json"), "utf8")
  ) as Array<{ leftSlug: string; rightSlug: string }>;

  const urls = [
    "https://www.crossadmit.com/",
    "https://www.crossadmit.com/en",
    "https://www.crossadmit.com/vs",
    "https://www.crossadmit.com/rankings",
    "https://www.crossadmit.com/raw",
    "https://www.crossadmit.com/youtube",
    "https://www.crossadmit.com/study-in-korea",
    "https://www.crossadmit.com/study-in-korea?lang=zh",
    "https://www.crossadmit.com/study-in-korea?lang=ja",
    ...curated.map((m) => `https://www.crossadmit.com/vs/${m.leftSlug}-vs-${m.rightSlug}`),
  ];

  const res = await fetch("https://www.crossadmit.com/api/indexnow", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-admin-secret": secret,
    },
    body: JSON.stringify({ urls }),
  });
  console.log(`IndexNow submitted ${urls.length} URLs -> HTTP ${res.status}`, await res.text());
}

main();
