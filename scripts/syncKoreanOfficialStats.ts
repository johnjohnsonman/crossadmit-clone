/**
 * Syncs 100% OFFICIAL Republic of Korea Ministry of Education / 대학알리미 (academyinfo.go.kr)
 * public disclosure admission statistics for all 72 Korean universities in data/universities.json.
 *
 * Official Public Disclosure Items fetched:
 * - pubinfo0420/selectSearchDataList.do : Official university IDs & total enrolled students
 * - pubinfo0020/smvrTable.do (item_id=27): Freshmen applicants, admissions, competition rate (:1), fill rate (%)
 * - pubinfo0020/smvrTable.do (item_id=25): Susi vs Jeongsi admission counts
 * - pubinfo0020/smvrTable.do (item_id=37): Admission track ratios (Hakjong / Gyogwa / Suneung)
 */
import fs from "fs";
import path from "path";
import type { UniversityProfile } from "../lib/types";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";

interface AcademySchoolRow {
  schl_id: string;
  schl_div_cd: string;
  schl_knd_cd: string;
  schl_estb_div_cd: string;
  schl_full_nm: string;
  psbs_div_cd?: string;
  re_st_ct?: number;
}

// Explicit English/Korean name aliases for exact matching against academyinfo.go.kr schl_full_nm
const ENGLISH_OVERRIDES: Record<string, string[]> = {
  snu: ["seoul national university"],
  yonsei: ["yonsei university"],
  korea: ["korea university"],
  kaist: ["korea advanced institute of science and technology", "kaist"],
  postech: ["pohang university of science and technology", "postech"],
  skku: ["sungkyunkwan university"],
  sogang: ["sogang university"],
  hanyang: ["hanyang university"],
  "catholic-med": ["the catholic university of korea", "catholic university of korea"],
  "ulsan-med": ["university of ulsan"],
  cau: ["chung-ang university", "chung ang university"],
  khu: ["kyung hee university"],
  hufs: ["hankuk university of foreign studies"],
  uos: ["university of seoul"],
  ewha: ["ewha womans university"],
  konkuk: ["konkuk university"],
  dongguk: ["dongguk university"],
  hongik: ["hongik university"],
  knu: ["kyungpook national university"],
  pnu: ["pusan national university"],
  yu: ["yeungnam university"],
  unist: ["ulsan national institute of science and technology", "unist"],
  gist: ["gwangju institute of science and technology", "gist"],
  dgist: ["daegu gyeongbuk institute of science and technology", "dgist"],
  ajou: ["ajou university"],
  inha: ["inha university"],
  jnu: ["chonnam national university"],
  "cnu-daejeon": ["chungnam national university"],
  jbnu: ["jeonbuk national university", "chonbuk national university"],
  hallym: ["hallym university"],
  sookmyung: ["sookmyung women's university", "sookmyung womens university"],
  kookmin: ["kookmin university"],
  soongsil: ["soongsil university"],
  sejong: ["sejong university"],
  dankook: ["dankook university"],
  sch: ["soonchunhyang university"],
  dongduk: ["dongduk women's university", "dongduk womens university"],
  seoultech: ["seoul national university of science and technology"],
  sungshin: ["sungshin women's university", "sungshin womens university"],
  gachon: ["gachon university"],
  kwangwoon: ["kwangwoon university"],
  myongji: ["myongji university"],
  sangmyung: ["sangmyung university"],
  swu: ["seoul women's university", "seoul womens university"],
  duksung: ["duksung women's university", "duksung womens university"],
  cbnu: ["chungbuk national university"],
  kangwon: ["kangwon national university"],
  jejunu: ["jeju national university"],
  gnu: ["gyeongsang national university"],
  wku: ["wonkwang university"],
  inje: ["inje university"],
  kyonggi: ["kyonggi university"],
  cku: ["catholic kwandong university"],
  inu: ["incheon national university"],
  kau: ["korea aerospace university"],
  snue: ["seoul national university of education"],
  knue: ["korea national university of education"],
  ginue: ["gyeongin national university of education"],
  handong: ["handong global university"],
  pknu: ["pukyong national university"],
  donga: ["dong-a university", "dong a university"],
  kmu: ["keimyung university"],
  chosun: ["chosun university"],
  sangji: ["sangji university"],
  konyang: ["konyang university"],
  eulji: ["eulji university"],
  kosin: ["kosin university"],
  koreatech: ["korea university of technology and education"],
  karts: ["korea national university of arts"],
  cha: ["cha university"],
  hansung: ["hansung university"],
  skuniv: ["seokyeong university"],
};

function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/['’.,-]/g, " ")
    .replace(/\bthe\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchSmvrItem(school: AcademySchoolRow, itemId: string): Promise<Record<string, unknown>[]> {
  const r = await fetch("https://www.academyinfo.go.kr/pubinfo/pubinfo0020/smvrTable.do", {
    method: "POST",
    headers: {
      "User-Agent": UA,
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "X-Requested-With": "XMLHttpRequest",
      Referer: `https://www.academyinfo.go.kr/pubinfo/pubinfo0020/list.do?schlId=${school.schl_id}`,
    },
    body: `schl_div_cd=${school.schl_div_cd}&schl_id=${school.schl_id}&schl_knd_cd=${school.schl_knd_cd}&schl_estb_div_cd=${school.schl_estb_div_cd}&item_id=${itemId}`,
  });
  if (!r.ok) return [];
  const txt = await r.text();
  try {
    const j = JSON.parse(txt) as { list?: Record<string, unknown>[] };
    return j.list || [];
  } catch {
    return [];
  }
}

async function main() {
  const dataPath = path.join(process.cwd(), "data", "universities.json");
  const universities: UniversityProfile[] = JSON.parse(fs.readFileSync(dataPath, "utf-8"));

  console.log("[대학알리미] Fetching official Korean university directory...");
  const dirRes = await fetch("https://www.academyinfo.go.kr/popup/pubinfo0420/selectSearchDataList.do", {
    method: "POST",
    headers: {
      "User-Agent": UA,
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "X-Requested-With": "XMLHttpRequest",
      Referer: "https://www.academyinfo.go.kr/pubinfo/pubinfo0910/list.do",
    },
    body: "schlDivCd=02",
  });
  const dirJson = (await dirRes.json()) as { resultList?: AcademySchoolRow[] };
  const allAcademySchools = (dirJson.resultList || []).filter((s) => s.schl_div_cd === "02");
  console.log(`[대학알리미] Loaded ${allAcademySchools.length} official 4-year universities.`);

  const findMatch = (uni: UniversityProfile): AcademySchoolRow | undefined => {
    const candidates = [
      ...(ENGLISH_OVERRIDES[uni.slug] || []),
      uni.name.en,
      uni.name.ko,
    ].map(normalizeName);

    // Prefer principal campus (psbs_div_cd === "1") first, then largest re_st_ct
    const sorted = [...allAcademySchools].sort((a, b) => {
      const pA = a.psbs_div_cd === "1" ? 1 : 0;
      const pB = b.psbs_div_cd === "1" ? 1 : 0;
      if (pB !== pA) return pB - pA;
      return (b.re_st_ct || 0) - (a.re_st_ct || 0);
    });

    // Exact normalized match
    for (const c of candidates) {
      const hit = sorted.find((s) => normalizeName(s.schl_full_nm) === c);
      if (hit) return hit;
    }
    // Substring match
    for (const c of candidates) {
      if (c.length < 6) continue;
      const hit = sorted.find((s) => {
        const nm = normalizeName(s.schl_full_nm);
        return nm.includes(c) || c.includes(nm);
      });
      if (hit) return hit;
    }
    return undefined;
  };

  const krUnis = universities.filter((u) => u.region === "KR");
  let updated = 0;
  const missed: string[] = [];

  for (const uni of krUnis) {
    const match = findMatch(uni);
    if (!match) {
      missed.push(`${uni.slug}(${uni.name.en})`);
      continue;
    }

    const [list27, list25, list37] = await Promise.all([
      fetchSmvrItem(match, "27"),
      fetchSmvrItem(match, "25"),
      fetchSmvrItem(match, "37"),
    ]);

    // Pick latest year row (list is ordered oldest->newest or newest->oldest; sort by v01 desc)
    const latest27 = [...list27].sort((a, b) => Number(b.v01 || 0) - Number(a.v01 || 0))[0];
    const latest25 = [...list25].sort((a, b) => Number(b.v01 || 0) - Number(a.v01 || 0))[0];
    const latest37 = [...list37].sort((a, b) => Number(b.v01 || 0) - Number(a.v01 || 0))[0];

    if (!latest27) {
      missed.push(`${uni.slug}(no item27)`);
      continue;
    }

    const year = Number(latest27.v01) || 2024;
    const applied = Number(latest27.v06) || 0;
    const enrolled = Number(latest27.v09) || 0;
    const admitted = Number(latest27.v03) || enrolled;
    const fillRate = Number(latest27.v14) || undefined;
    const competitionRate = Number(latest27.v15) || (applied > 0 && admitted > 0 ? Math.round((applied / admitted) * 10) / 10 : undefined);
    const acceptanceRate = applied > 0 && enrolled > 0 ? Math.round((enrolled / applied) * 1000) / 10 : undefined;

    let susiRatio: number | undefined;
    let jeongsiRatio: number | undefined;
    if (latest25) {
      const susiAdmit = Number(latest25.v03) || 0;
      const jeongsiAdmit = Number(latest25.v06) || 0;
      const sum = susiAdmit + jeongsiAdmit;
      if (sum > 0) {
        susiRatio = Math.round((susiAdmit / sum) * 1000) / 10;
        jeongsiRatio = Math.round((jeongsiAdmit / sum) * 1000) / 10;
      }
    }

    let hakjongRatio: number | undefined;
    let gyogwaRatio: number | undefined;
    let suneungRatio: number | undefined;
    if (latest37) {
      const h = Number(latest37.v04);
      const g = Number(latest37.v06);
      const su = Number(latest37.v10);
      if (!Number.isNaN(h) && h > 0) hakjongRatio = h;
      if (!Number.isNaN(g) && g > 0) gyogwaRatio = g;
      if (!Number.isNaN(su) && su > 0) suneungRatio = su;
    }

    uni.officialStats = {
      year,
      applied: applied || undefined,
      admitted: admitted || undefined,
      enrolled: enrolled || undefined,
      acceptanceRate,
      competitionRate,
      fillRate,
      susiRatio,
      jeongsiRatio,
      hakjongRatio,
      gyogwaRatio,
      suneungRatio,
      totalStudents: match.re_st_ct || undefined,
      source: `대학알리미 공식 공시 (${year})`,
    };
    updated++;
    console.log(
      `  ✓ ${uni.name.ko} [${match.schl_id}] (${year}): 경쟁률 ${competitionRate}:1 · 충원율 ${fillRate}% · 지원 ${applied.toLocaleString()} / 입학 ${enrolled.toLocaleString()} · 수시 ${susiRatio ?? "-"}% / 정시 ${jeongsiRatio ?? "-"}%`
    );
  }

  fs.writeFileSync(dataPath, JSON.stringify(universities, null, 2), "utf-8");
  console.log(`\n=== 대학알리미 SYNC COMPLETE: ${updated}/${krUnis.length} Korean universities updated ===`);
  if (missed.length > 0) {
    console.log("Missed:", missed.join(", "));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
