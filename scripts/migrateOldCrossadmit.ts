import fs from "fs";
import path from "path";
import * as cheerio from "cheerio";
import type {
  UniversityProfile,
  CrossAdmitSubmission,
  AdmissionRecord,
} from "../lib/types";

/**
 * Full public data migrator from owner's existing site https://www.crossadmit.com
 * - Extracts all 579+ legacy university IDs & Korean/English names
 * - Scans /records/detail/1..1920 for real individual multi-offer -> enrolled records
 * - Strictly anonymizes ALL user names/real names (zero PII migrated)
 * - Strictly filters out spam (gambling, adult, pharma, spam links/contacts)
 * - Merges cleanly into data/crossadmit.json, data/all-admissions.json, and data/universities.json
 */

const BASE = "https://www.crossadmit.com";

const SPAM_REGEX =
  /(성매매|출장안마|출장마사지|오피걸|유흥|건마|비아그라|시알리스|레비트라|최음제|필로폰|마약|카지노|바카라|토토사이트|스포츠토토|슬롯머신|먹튀|대출문의|불법도박|텔레그램\s*@|카톡\s*문의|라인\s*문의|viagra|cialis|casino|porn|escort|betting)/i;

function isSpam(text: string): boolean {
  return SPAM_REGEX.test(text);
}

function sanitizeText(raw: string): string {
  const cleaned = raw
    .replace(/\r/g, "")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[비공개]")
    .replace(/(010|011|016|017|018|019)[-\s.]?\d{3,4}[-\s.]?\d{4}/g, "[비공개]")
    .replace(/https?:\/\/\S+/g, "")
    .trim();
  if (!cleaned || cleaned === "-" || cleaned === "없음" || cleaned === "none") return "";
  return cleaned.slice(0, 400);
}

interface LegacyUniversityEntry {
  legacyId: string;
  ko: string;
  en: string;
  continent?: string;
}

interface LegacyRecordItem {
  legacyId: number;
  year: number;
  admissionType: string;
  likes: number;
  schools: Array<{
    name: string;
    major: string;
    status: string; // 등록 | 합격 | 지원 | 불합격 | 대기
    logoUrl?: string;
  }>;
  testScore: string;
  gpa: string;
  skills: string;
  review: string;
}

async function fetchText(url: string, timeoutMs = 12000): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "CrossAdmitOwnerMigration/1.0" },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function extractLegacyUniversities(): Promise<LegacyUniversityEntry[]> {
  console.log("[1/3] Extracting legacy university catalog from /crossadmit & /world...");
  const html = await fetchText(`${BASE}/crossadmit`, 20000);
  if (!html) return [];

  const byId = new Map<string, LegacyUniversityEntry>();
  const match = html.match(/source:\s*(\[\{"value":[\s\S]*?\}\])/);
  if (match && match[1]) {
    try {
      const arr = JSON.parse(match[1]) as Array<{ value: string; label: string }>;
      for (const item of arr) {
        const cur = byId.get(item.value) || { legacyId: item.value, ko: "", en: "" };
        const hasHangul = /[가-힣]/.test(item.label);
        if (hasHangul && !cur.ko) cur.ko = item.label.trim();
        else if (!hasHangul && !cur.en) cur.en = item.label.trim();
        else if (!cur.ko) cur.ko = item.label.trim();
        else if (!cur.en) cur.en = item.label.trim();
        byId.set(item.value, cur);
      }
    } catch (e) {
      console.warn("Failed to parse legacy autocomplete JSON:", e);
    }
  }

  const list = Array.from(byId.values()).map((u) => ({
    ...u,
    ko: u.ko || u.en,
    en: u.en || u.ko,
  }));
  console.log(`  -> Extracted ${list.length} legacy universities.`);
  return list;
}

function parseRecordDetail(id: number, html: string): LegacyRecordItem | null {
  if (!html.includes("record-group")) return null;
  const $ = cheerio.load(html);
  const group = $(".record-group").first();
  if (group.length === 0) return null;

  const leftCol = group.find(".width-left");
  const leftDivs = leftCol.children("div").toArray().map((el) => $(el).text().trim());
  const yearMatch = (leftDivs[0] || "").match(/(20\d{2})/);
  const year = yearMatch ? Number(yearMatch[1]) : 2024;
  const admissionType = (leftDivs[1] || "").replace(/\s+/g, " ").trim() || "일반";
  const likesText = leftCol.find(".comments-like span").first().text().trim();
  const likes = Number(likesText) || 0;

  const schools: LegacyRecordItem["schools"] = [];
  group.find(".width-right-item").each((_, el) => {
    const item = $(el);
    const logoUrl = item.find(".img img").attr("src")?.trim();
    const name = item.find(".bottom.font-14").text().trim();
    const major = item.find(".bottom.font-13").text().trim();
    const status = item.find("span").last().text().trim();
    if (name && status) {
      schools.push({
        name,
        major: major || "전공 미지정",
        status,
        logoUrl,
      });
    }
  });

  if (schools.length === 0) return null;

  let testScore = "";
  let gpa = "";
  let skills = "";
  let review = "";

  $(".record-box").each((_, el) => {
    const heading = $(el).find("h5").text().trim();
    const val = sanitizeText($(el).find("pre").text());
    if (!val) return;
    if (heading.includes("테스트")) testScore = val;
    else if (heading.includes("내신")) gpa = val;
    else if (heading.includes("특기")) skills = val;
    else if (heading.includes("후기")) review = val;
  });

  const combined = `${schools.map((s) => `${s.name} ${s.major}`).join(" ")} ${testScore} ${gpa} ${skills} ${review}`;
  if (isSpam(combined)) return null;

  return {
    legacyId: id,
    year,
    admissionType,
    likes,
    schools,
    testScore,
    gpa,
    skills,
    review,
  };
}

async function scanAllRecords(maxId = 1920): Promise<LegacyRecordItem[]> {
  console.log(`[2/3] Scanning /records/detail/1..${maxId} (polite concurrency=18, zero PII)...`);
  const records: LegacyRecordItem[] = [];
  const concurrency = 18;

  for (let start = 1; start <= maxId; start += concurrency) {
    const batchIds: number[] = [];
    for (let id = start; id < start + concurrency && id <= maxId; id++) {
      batchIds.push(id);
    }

    const batchResults = await Promise.all(
      batchIds.map(async (id) => {
        const html = await fetchText(`${BASE}/records/detail/${id}`, 10000);
        if (!html) return null;
        return parseRecordDetail(id, html);
      })
    );

    for (const r of batchResults) {
      if (r) records.push(r);
    }

    if (start % 360 === 1 || start + concurrency > maxId) {
      console.log(`  Progress: scanned up to ID ${Math.min(start + concurrency - 1, maxId)} / ${maxId} (valid records found: ${records.length})`);
    }
  }

  return records;
}

function normalizeUniName(name: string): string {
  return name.toLowerCase().replace(/[\s()\-·.,']/g, "");
}

function buildSlugMatcher(universities: UniversityProfile[]): (rawName: string) => UniversityProfile | undefined {
  const exactMap = new Map<string, UniversityProfile>();
  for (const u of universities) {
    exactMap.set(normalizeUniName(u.name.ko), u);
    exactMap.set(normalizeUniName(u.name.en), u);
    exactMap.set(normalizeUniName(u.shortName), u);
    // Strip campus parentheticals for Korean schools
    const baseKo = u.name.ko.replace(/\(.*?\)/g, "").trim();
    if (!exactMap.has(normalizeUniName(baseKo))) {
      exactMap.set(normalizeUniName(baseKo), u);
    }
  }

  const manualAliases: Record<string, string> = {
    한국과학기술원: "kaist",
    "한국과학기술원(kaist)": "kaist",
    포항공과대학교: "postech",
    광주과학기술원: "gist",
    "광주과학기술원(gist)": "gist",
    울산과학기술원: "unist",
    "울산과학기술원(unist)": "unist",
    대구경북과학기술원: "dgist",
    "대구경북과학기술원(dgist)": "dgist",
    upenn: "upenn",
    "universityofpennsylvania": "upenn",
    "ucberkeley": "uc-berkeley",
    "universityofcaliforniaberkeley": "uc-berkeley",
    "universityofcalifornialosangeles": "ucla",
    "universityofcaliforniasandiego": "ucsd",
    "universityofsoutherncalifornia": "usc",
    "massachusettsinstituteoftechnology": "mit",
    "carnegiemellonuniversity": "cmu",
    "johnshopkinsuniversity": "jhu",
    "newyorkuniversity": "nyu",
    "universityofmichigan": "umich",
    "universityofmichiganannarbor": "umich",
    "universityoftexasataustin": "ut-austin",
    "universityofillinoisurbanachampaign": "uiuc",
    "universityofwashington": "uw",
    "georgiatech": "gatech",
    "georgiainstituteoftechnology": "gatech",
    "bostonuniversity": "bu",
    "universityofvirginia": "uva",
    "universityoftoronto": "utoronto",
    "universityofbritishcolumbia": "ubc",
    "universityofwaterloo": "waterloo",
    "universityoftokyo": "utokyo",
    "kyotouniversity": "kyoto",
    "wasedauniversity": "waseda",
    "keiouniversity": "keio",
    "tsinghuauniversity": "tsinghua",
    "pekinguniversity": "peking",
    "nationaluniversityofsingapore": "nus",
    "nanyangtechnologicaluniversity": "ntu-sg",
    "universityofhongkong": "hku",
    "universityofoxford": "oxford",
    "universityofcambridge": "cambridge",
    "imperialcollegelondon": "imperial",
    "londonschoolofeconomics": "lse",
    "universitycollegelondon": "ucl",
  };
  const bySlug = new Map(universities.map((u) => [u.slug, u]));

  return (rawName: string) => {
    const key = normalizeUniName(rawName);
    if (exactMap.has(key)) return exactMap.get(key);
    if (manualAliases[key]) return bySlug.get(manualAliases[key]);
    const base = normalizeUniName(rawName.replace(/\(.*?\)/g, ""));
    if (exactMap.has(base)) return exactMap.get(base);
    if (manualAliases[base]) return bySlug.get(manualAliases[base]);
    return undefined;
  };
}

async function main() {
  const dataDir = path.join(process.cwd(), "data");
  const unisPath = path.join(dataDir, "universities.json");
  const caPath = path.join(dataDir, "crossadmit.json");
  const admPath = path.join(dataDir, "all-admissions.json");

  const universities: UniversityProfile[] = JSON.parse(fs.readFileSync(unisPath, "utf-8"));
  const existingCa: CrossAdmitSubmission[] = fs.existsSync(caPath)
    ? JSON.parse(fs.readFileSync(caPath, "utf-8"))
    : [];
  const existingAdm: AdmissionRecord[] = fs.existsSync(admPath)
    ? JSON.parse(fs.readFileSync(admPath, "utf-8"))
    : [];

  // 1. Legacy Universities
  const legacyUniversities = await extractLegacyUniversities();
  fs.writeFileSync(
    path.join(dataDir, "legacy-universities.json"),
    JSON.stringify(legacyUniversities, null, 2),
    "utf-8"
  );

  // 2. Scan all historical /records/detail/{id}
  const legacyRecords = await scanAllRecords(1920);
  fs.writeFileSync(
    path.join(dataDir, "legacy-records.json"),
    JSON.stringify(legacyRecords, null, 2),
    "utf-8"
  );

  // 3. Transform & merge into crossadmit.json + all-admissions.json
  console.log("[3/3] Normalizing and merging legacy records into CrossAdmit DB...");
  const matchUni = buildSlugMatcher(universities);

  // Remove any previous legacy migration entries for clean idempotent re-runs
  const cleanCa = existingCa.filter((r) => !r.id.startsWith("legacy-ca-"));
  const cleanAdm = existingAdm.filter((r) => !r.id.startsWith("legacy-adm-"));

  let multiOfferCount = 0;
  let singleAdmitCount = 0;
  let matchedUniPairs = 0;
  const pairCounter = new Map<string, number>();

  for (const rec of legacyRecords) {
    // Only keep actual offers ("등록" or "합격") for cross-admit
    const acceptedOrEnrolled = rec.schools.filter(
      (s) => s.status === "등록" || s.status === "합격"
    );
    if (acceptedOrEnrolled.length === 0) continue;

    // Deduplicate same university inside a single record (prefer "등록" over "합격")
    const uniEntries = new Map<
      string,
      { displayName: string; slug?: string; major: string; status: string }
    >();
    for (const s of acceptedOrEnrolled) {
      const matched = matchUni(s.name);
      const canonicalName = matched ? matched.name.ko : s.name;
      const existing = uniEntries.get(canonicalName);
      if (!existing || s.status === "등록") {
        uniEntries.set(canonicalName, {
          displayName: canonicalName,
          slug: matched?.slug,
          major: s.major,
          status: s.status,
        });
      }
    }

    const entries = Array.from(uniEntries.values());
    const enrolled = entries.find((e) => e.status === "등록") || entries[0];

    // Add to Admissions DB (every record with enrolled/accepted)
    const enrolledProfile = enrolled.slug ? universities.find((u) => u.slug === enrolled.slug) : undefined;
    cleanAdm.push({
      id: `legacy-adm-${rec.legacyId}`,
      university: enrolled.displayName,
      universityEn: enrolledProfile?.name.en || enrolled.displayName,
      universitySlug: enrolled.slug,
      major: enrolled.major,
      year: rec.year,
      admissionType: rec.admissionType,
      status: enrolled.status === "등록" ? "등록" : "합격",
      createdAt: `${rec.year}-02-15T00:00:00.000Z`,
      source: "verified",
      username: `member_${rec.legacyId}`,
      alsoAdmitted: entries
        .filter((e) => e.displayName !== enrolled.displayName)
        .map((e) => e.displayName),
      testScores: rec.testScore ? { type: "성적", score: rec.testScore } : undefined,
      gpa: rec.gpa ? { unweighted: rec.gpa } : undefined,
      specialSkills: rec.skills ? [rec.skills] : undefined,
      review: rec.review || undefined,
      likes: rec.likes,
      comments: [],
    });

    // Cross-Admit record requires >= 2 distinct universities AND an explicit "등록"
    const explicitEnrolled = entries.find((e) => e.status === "등록");
    if (entries.length >= 2 && explicitEnrolled) {
      multiOfferCount++;
      const admittedUniversities = entries.map((e) => e.displayName);
      const admittedSlugs = entries.map((e) => e.slug || e.displayName);
      const admittedMajors: Record<string, string> = {};
      for (const e of entries) {
        admittedMajors[e.displayName] = e.major;
      }

      for (const other of entries) {
        if (other.displayName === explicitEnrolled.displayName) continue;
        if (explicitEnrolled.slug && other.slug) matchedUniPairs++;
        const k = [explicitEnrolled.displayName, other.displayName].sort().join(" vs ");
        pairCounter.set(k, (pairCounter.get(k) || 0) + 1);
      }

      cleanCa.unshift({
        id: `legacy-ca-${rec.legacyId}`,
        admittedUniversities,
        registeredUniversity: explicitEnrolled.displayName,
        admittedSlugs,
        registeredSlug: explicitEnrolled.slug || explicitEnrolled.displayName,
        admittedMajors,
        registeredMajor: explicitEnrolled.major,
        reasonTags: [rec.admissionType || "기존 CrossAdmit"],
        quote: rec.review || undefined,
        verified: true,
        year: rec.year,
        source: "direct",
        sourceHash: `legacy-${rec.legacyId}`,
        createdAt: `${rec.year}-02-15T00:00:00.000Z`,
      });
    } else {
      singleAdmitCount++;
    }
  }

  fs.writeFileSync(caPath, JSON.stringify(cleanCa, null, 2), "utf-8");
  fs.writeFileSync(admPath, JSON.stringify(cleanAdm, null, 2), "utf-8");

  const topPairs = Array.from(pairCounter.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([k, v]) => `  - ${k}: ${v}건`);

  console.log("\n=== MIGRATION COMPLETE ===");
  console.log(`Legacy universities cataloged: ${legacyUniversities.length}`);
  console.log(`Total valid /records/detail pages extracted: ${legacyRecords.length}`);
  console.log(`  - Multi-offer -> Enrolled Cross-Admit records: ${multiOfferCount} (linked slug pairs: ${matchedUniPairs})`);
  console.log(`  - Single-school admission records: ${singleAdmitCount}`);
  console.log(`Total crossadmit.json records now: ${cleanCa.length}`);
  console.log(`Total all-admissions.json records now: ${cleanAdm.length}`);
  console.log("\nTop REAL Cross-Admit pairs migrated from www.crossadmit.com:\n" + topPairs.join("\n"));
}

main().catch((err) => {
  console.error("[Migration] Fatal error:", err);
  process.exit(1);
});
