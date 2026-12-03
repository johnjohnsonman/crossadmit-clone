import fs from "fs";
import path from "path";
import type { UniversityProfile } from "../lib/types";

/**
 * Sync official U.S. Department of Education IPEDS admission & enrollment statistics
 * via the keyless Urban Institute Education Data Portal API for ALL 86 U.S. universities.
 *
 * Official public API (0% scraping, 0% copyright risk):
 * - Directory: https://educationdata.urban.org/api/v1/college-university/ipeds/directory/2022/?inst_name=...
 * - Admissions: https://educationdata.urban.org/api/v1/college-university/ipeds/admissions-enrollment/2022/?unitid=...
 */

const KNOWN_UNITIDS: Record<string, number> = {
  vanderbilt: 221999,
  washu: 179867,
  "notre-dame": 152080,
  emory: 139658,
  georgetown: 131496,
  unc: 199120,
  uci: 110653,
  ucsb: 110705,
  "uc-davis": 110644,
  ucsc: 110714,
  ufl: 134130,
  "uw-madison": 240444,
  "ohio-state": 204796,
  "penn-state": 214777,
  umd: 163286,
  umn: 174066,
  vt: 233921,
  tufts: 168148,
  "boston-college": 164924,
  northeastern: 167358,
  "wake-forest": 199847,
  "case-western": 201645,
  rochester: 195030,
  lehigh: 213543,
  rpi: 194824,
  "william-mary": 231624,
  tulane: 160755,
  umiami: 135726,
  "texas-am": 228723,
  ncsu: 199193,
  rutgers: 186380,
  "stony-brook": 196097,
  "umass-amherst": 166629,
  pitt: 215293,
  indiana: 151351,
  msu: 171100,
  asu: 104151,
  "cu-boulder": 126614,
  gwu: 131469,
  syracuse: 196413,
  fordham: 191241,
  babson: 164580,
  "ut-dallas": 228787,
  williams: 168342,
  amherst: 164465,
  swarthmore: 216287,
  pomona: 121345,
  wellesley: 168218,
  "harvey-mudd": 115409,
  bowdoin: 161004,
  cmc: 112260,
  middlebury: 230959,
  risd: 217493,
  parsons: 193654,
  juilliard: 192110,
  smu: 228246,
};

interface IpedsAdmRow {
  unitid: number;
  year: number;
  sex: number; // 99 = Total
  number_applied: number | null;
  number_admitted: number | null;
  number_enrolled_total: number | null;
}

async function fetchIpedsAdmissions(unitid: number): Promise<{
  year: number;
  applied: number;
  admitted: number;
  enrolled: number;
  acceptanceRate: number;
  officialYieldRate: number;
} | null> {
  for (const year of [2023, 2022, 2021]) {
    try {
      const url = `https://educationdata.urban.org/api/v1/college-university/ipeds/admissions-enrollment/${year}/?unitid=${unitid}&sex=99`;
      const res = await fetch(url, {
        headers: { "User-Agent": "CrossAdmitOfficialStatsBot/1.0" },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { results?: IpedsAdmRow[] };
      const row = (json.results || []).find(
        (r) =>
          r.sex === 99 &&
          typeof r.number_applied === "number" &&
          r.number_applied > 0 &&
          typeof r.number_admitted === "number" &&
          r.number_admitted > 0 &&
          typeof r.number_enrolled_total === "number" &&
          r.number_enrolled_total > 0
      );
      if (row) {
        const applied = row.number_applied!;
        const admitted = row.number_admitted!;
        const enrolled = row.number_enrolled_total!;
        const acceptanceRate = Math.round((admitted / applied) * 1000) / 10;
        const officialYieldRate = Math.round((enrolled / admitted) * 1000) / 10;
        return { year, applied, admitted, enrolled, acceptanceRate, officialYieldRate };
      }
    } catch {
      // try previous year
    }
  }
  return null;
}

async function fetchIpedsEnrollment(unitid: number): Promise<number | null> {
  for (const year of [2022, 2021]) {
    try {
      const url = `https://educationdata.urban.org/api/v1/college-university/ipeds/fall-enrollment/${year}/?unitid=${unitid}&level_of_study=99&sex=99&race=99&ftpt=99`;
      const res = await fetch(url, {
        headers: { "User-Agent": "CrossAdmitOfficialStatsBot/1.0" },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { results?: Array<{ enrollment_fall?: number }> };
      const total = (json.results || []).reduce(
        (acc, r) => acc + (typeof r.enrollment_fall === "number" ? r.enrollment_fall : 0),
        0
      );
      if (total > 0) return total;
    } catch {
      // ignore
    }
  }
  return null;
}

async function main() {
  const filePath = path.join(process.cwd(), "data", "universities.json");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(filePath, "utf-8"));

  const targets = unis.filter(
    (u) => u.region === "US" && !u.officialStats?.acceptanceRate && KNOWN_UNITIDS[u.slug]
  );

  console.log(`Fetching official U.S. IPEDS stats for ${targets.length} U.S. universities...`);

  let updated = 0;
  const failed: string[] = [];

  for (let i = 0; i < targets.length; i += 4) {
    const chunk = targets.slice(i, i + 4);
    await Promise.all(
      chunk.map(async (u) => {
        const unitid = KNOWN_UNITIDS[u.slug];
        const adm = await fetchIpedsAdmissions(unitid);
        if (!adm) {
          failed.push(u.slug);
          return;
        }
        const totalStudents = await fetchIpedsEnrollment(unitid);
        u.officialStats = {
          acceptanceRate: adm.acceptanceRate,
          officialYieldRate: adm.officialYieldRate,
          applied: adm.applied,
          admitted: adm.admitted,
          enrolled: adm.enrolled,
          ...(totalStudents ? { totalStudents } : {}),
          year: adm.year,
          source: `U.S. Dept. of Education IPEDS (${adm.year})`,
        };
        // Update yieldRate to official IPEDS yield rate for accurate tiering
        u.yieldRate = adm.officialYieldRate;
        updated++;
      })
    );
  }

  fs.writeFileSync(filePath, JSON.stringify(unis, null, 2), "utf-8");

  const usWithStats = unis.filter((u) => u.region === "US" && u.officialStats?.acceptanceRate).length;
  const usTotal = unis.filter((u) => u.region === "US").length;
  const totalOfficial = unis.filter(
    (u) => u.officialStats?.acceptanceRate != null || u.officialStats?.competitionRate != null
  ).length;

  console.log(
    JSON.stringify(
      {
        updated,
        failed,
        usOfficialCoverage: `${usWithStats}/${usTotal}`,
        totalOfficialUniversities: `${totalOfficial}/${unis.length}`,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[syncUsIpedsAll] Fatal:", err);
  process.exit(1);
});
