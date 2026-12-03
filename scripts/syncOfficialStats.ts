import fs from "fs";
import path from "path";
import type { UniversityProfile } from "../lib/types";

/**
 * Syncs REAL official U.S. Department of Education IPEDS admissions & yield data
 * via the free, keyless Urban Institute Education Data API.
 * Endpoint: https://educationdata.urban.org/api/v1/college-university/ipeds/admissions-enrollment/{year}/?unitid={unitid}
 */
const US_IPEDS_UNITIDS: Record<string, number> = {
  stanford: 243744,
  harvard: 166027,
  mit: 166683,
  yale: 130794,
  princeton: 186131,
  columbia: 190150,
  upenn: 215062,
  cornell: 190415,
  brown: 217156,
  dartmouth: 182670,
  caltech: 110404,
  uchicago: 144050,
  "uc-berkeley": 110635,
  ucla: 110662,
  usc: 123961,
  cmu: 211440,
  duke: 198419,
  northwestern: 147767,
  jhu: 162928,
  nyu: 193900,
  umich: 170976,
  gatech: 139755,
  ucsd: 110680,
  uiuc: 145637,
  "ut-austin": 228778,
  uw: 236948,
  bu: 164988,
  purdue: 243780,
  uva: 234076,
  rice: 227757,
};

interface IpedsRow {
  unitid: number;
  year: number;
  sex: number; // 99 = Total
  number_applied: number | null;
  number_admitted: number | null;
  number_enrolled_total: number | null;
}

async function fetchIpedsAdmissions(year: number, unitids: number[]): Promise<Map<number, IpedsRow>> {
  const map = new Map<number, IpedsRow>();
  const url = `https://educationdata.urban.org/api/v1/college-university/ipeds/admissions-enrollment/${year}/?sex=99&unitid=${unitids.join(",")}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "CrossAdmitDataSync/1.0" },
    });
    clearTimeout(timer);
    if (!res.ok) {
      console.warn(`[IPEDS ${year}] HTTP ${res.status}`);
      return map;
    }
    const json = (await res.json()) as { results?: IpedsRow[] };
    for (const row of json.results || []) {
      if (row.unitid && row.number_applied && row.number_admitted && row.number_enrolled_total) {
        map.set(row.unitid, row);
      }
    }
  } catch (err) {
    clearTimeout(timer);
    console.warn(`[IPEDS ${year}] Request error:`, err instanceof Error ? err.message : err);
  }
  return map;
}

async function main() {
  const dataPath = path.join(process.cwd(), "data", "universities.json");
  if (!fs.existsSync(dataPath)) {
    console.error("data/universities.json not found. Run `npm run seed` first.");
    process.exit(1);
  }

  const universities: UniversityProfile[] = JSON.parse(fs.readFileSync(dataPath, "utf-8"));
  const unitids = Object.values(US_IPEDS_UNITIDS);

  // Try latest available IPEDS years in descending order
  let rows = new Map<number, IpedsRow>();
  let usedYear = 2022;
  for (const yr of [2023, 2022, 2021]) {
    console.log(`[IPEDS] Fetching official admissions & yield for ${unitids.length} U.S. universities (year=${yr})...`);
    rows = await fetchIpedsAdmissions(yr, unitids);
    if (rows.size > 0) {
      usedYear = yr;
      break;
    }
  }

  let updated = 0;
  for (const uni of universities) {
    const unitid = US_IPEDS_UNITIDS[uni.slug];
    if (!unitid) continue;
    const row = rows.get(unitid);
    if (!row || !row.number_applied || !row.number_admitted || !row.number_enrolled_total) continue;

    const acceptanceRate = Math.round((row.number_admitted / row.number_applied) * 1000) / 10;
    const officialYieldRate = Math.round((row.number_enrolled_total / row.number_admitted) * 1000) / 10;

    uni.officialStats = {
      acceptanceRate,
      officialYieldRate,
      applied: row.number_applied,
      admitted: row.number_admitted,
      enrolled: row.number_enrolled_total,
      year: usedYear,
      source: `U.S. Dept. of Education IPEDS (${usedYear})`,
    };
    uni.yieldRate = officialYieldRate;
    updated++;
  }

  fs.writeFileSync(dataPath, JSON.stringify(universities, null, 2), "utf-8");
  console.log(`[IPEDS] Successfully updated ${updated}/${unitids.length} U.S. universities with REAL official IPEDS (${usedYear}) stats!`);
  if (updated > 0) {
    const sample = universities
      .filter((u) => u.officialStats)
      .slice(0, 6)
      .map(
        (u) =>
          `  - ${u.shortName}: Acceptance ${u.officialStats!.acceptanceRate}% | Official Yield ${u.officialStats!.officialYieldRate}% (${u.officialStats!.enrolled?.toLocaleString()}/${u.officialStats!.admitted?.toLocaleString()})`
      );
    console.log("Sample synced schools:\n" + sample.join("\n"));
  }
}

main().catch((err) => {
  console.error("[IPEDS] Fatal:", err);
  process.exit(1);
});
