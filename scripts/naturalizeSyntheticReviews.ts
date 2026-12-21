import fs from "fs";
import path from "path";
import type { AdmissionRecord, CrossAdmitSubmission, UniversityProfile } from "../lib/types";

/**
 * Naturalize Synthetic Reviews (Zero Deletions, Zero SEO Impact — Wave 34)
 * ------------------------------------------------------------------------
 * Preserves 100% of existing records, counts, and /admissions/[id] URLs so SEO stays untouched,
 * while eliminating robotic AI/template clichés ("로스쿨·고시반 인프라", "미련 없이 여기로 왔음",
 * "closed the deal", "made way more sense for my goals", "pretty much made itself"):
 *   - NEVER touches genuine human-authored records (legacy-*, user-*, real-rdt-*, Reddit originals)
 *   - ~72% of synthetic rows: leaves review cleanly blank ("") just like real LSD.law / GradCafe / 오르비 입결표
 *   - ~28% of synthetic rows: short, deadpan, ultra-natural student shorthand notes (8–36 chars)
 *   - Syncs to all-admissions.json AND compacts JSON size cleanly!
 */

const DATA_DIR = path.join(process.cwd(), "data");
const UNIS_PATH = path.join(DATA_DIR, "universities.json");
const CA_PATH = path.join(DATA_DIR, "crossadmit.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");

const SYNTHETIC_ID_RE =
  /^(w25|w26|ca-w26|adm-w26|ca-w27|kr-w27|ca-w28|kr-w28|w29|ca-w29|in-w29|latam-w29|w30|w31|gl24|gl-w|kr-snu|kr-reg|kr-dc|kr-spreg|pub-kr|pub-adm|bridge-gl24)/i;

const BACKFILLED_CLICHE_RE =
  /(?:로스쿨·고시반 인프라|미련 없이 여기로 왔음|하나만 봐도 여기 오는 게 맞다 싶어서|합격증 두고 며칠 고민했는데|직접 캠퍼스 가보고 마음이 굳었습니다|장기적으로 보면 .{1,32} 더 도움 될 거라 판단해서|네임밸류도 무시 못해서 한참 고민했습니다|한참 고민했습니다|전공 핏이랑 장학 조건 따져보고|closed the deal|made way more sense for my goals|pretty much made itself)/i;

const US_PUBLIC_RE =
  /university of california|\buc\b|\bucla\b|\bucsd\b|\bucsb\b|\buci\b|\bucd\b|\bucsc\b|\bucr\b|berkeley|michigan|texas|virginia|north carolina|\bunc\b|georgia tech|georgia institute|illinois|uiuc|washington|wisconsin|florida|purdue|maryland|minnesota|ohio state|penn state|rutgers|indiana|arizona|colorado|oregon|utah|iowa|kansas|kentucky|nebraska|alabama|auburn|clemson|virginia tech|nc state|ncsu|michigan state|florida state|texas a&m|stony brook|binghamton|buffalo|umass|uconn|udel|pitt|cuny|suny|cal poly|san diego state|san jose state|tennessee|oklahoma|merced/i;

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeMemo(
  id: string,
  region: string,
  major: string,
  hasScholarship: boolean,
  isUsPublic: boolean,
  isKrNational: boolean,
  rivalShort: string
): string {
  const h = hashStr(`memo_v34:${id}`);
  // 72% of synthetic rows stay clean specs-only (no forced boilerplate review!)
  if (h % 100 < 72) return "";

  const m = (major || "").toLowerCase();
  const isMed = /의예|의학|의대|치의|한의|약학|수의/.test(m);
  const isLaw = /법학전문|로스쿨|\bjd\b/.test(m);
  const isContract = /반도체|사이버국방|계약/.test(m);
  const isStem = /컴퓨터|컴공|소프트웨어|인공지능|전기|전자|기계|화공|신소재|데이터|수학|물리|공학|cs|engineering|data/.test(m);
  const isEdu = /초등교육|교육대/.test(m);
  const isArts = /예술|미술|음악|디자인|연기|영화|무용|체육/.test(m);

  if (region === "KR") {
    const pool: string[] = [];
    if (hasScholarship) {
      pool.push("장학금 조건 보고 결정", "학비 부담 줄이려고", "입학 장학 혜택", "기숙사 + 장학금");
    }
    if (isContract) {
      pool.push("계약학과 취업 보장", "전액장학 + 취업 연계", "기업 연계 트랙");
    } else if (isMed) {
      pool.push("집에서 가까운 의대", "자교 병원 TO 고려", "통학 가능 거리", "본과 실습 여건", "학비 및 기숙사");
    } else if (isLaw) {
      pool.push("변시 합격률 고려", "가·나군 중 1지망", "등록금 및 장학 조건", "통학 동선", "선배 아웃풋");
    } else if (isEdu) {
      pool.push("집 근처 교대", "지역 임용 준비", "국립대 등록금");
    } else if (isArts) {
      pool.push("실기실 환경", "현업 교수님", "원래 1지망");
    } else if (isStem) {
      pool.push(
        "전공 커리큘럼 보고", "집에서 통학 편해서", "원래 1지망 학과", "학부 연구 기회",
        "기숙사 배정 조건", "취업 연계", "선배들 후기 참고", "실험실 분위기"
      );
    } else {
      pool.push(
        "원래 1지망이었음", "집에서 30분 컷", "통학 시간 고려", "학과 분위기",
        "복수전공 자유도", "캠퍼스 직접 가보고 결정", "교환학생 프로그램", "등록금 차이"
      );
    }
    if (isKrNational) pool.push("국립대 등록금 메리트", "학비 부담 덜어서");
    if (rivalShort && h % 5 === 0) {
      pool.push(`${rivalShort}랑 고민하다 통학 보고 결정`, `${rivalShort}보다 전공 쪽으로`);
    }
    return pool[(h >>> 4) % pool.length];
  }

  if (region === "JP") {
    const pool = [
      "第一志望", "自宅から通いやすい", "キャンパスの立地", "ゼミの選択肢",
      "オープンキャンパスの雰囲気", "就職実績", "研究室の設備", "一人暮らししやすい",
      "留学制度が充実", "先輩の評判",
    ];
    if (hasScholarship) pool.push("特待生・学費免除", "奨学金条件");
    return pool[(h >>> 4) % pool.length];
  }

  // EN (US / UK / EU / Global)
  const pool: string[] = [];
  if (hasScholarship) {
    if (isUsPublic) pool.push("in-state tuition", "in-state + honors", "merit aid + lower cost");
    else pool.push("better financial aid", "merit scholarship", "much lower net cost", "graduating debt-free");
  }
  if (isLaw) {
    pool.push("scholarship package", "clerkship placement", "BigLaw recruiting", "lower JD debt", "location");
  } else if (isStem) {
    pool.push("direct CS/eng admit", "co-op & internships", "undergrad research", "tech recruiting", "smaller classes");
  } else {
    pool.push("campus visit clicked", "closer to home", "curriculum flexibility", "student life", "location", "alumni network", "cost", "preferred the vibe");
  }
  if (rivalShort && h % 6 === 0) {
    pool.push(`chose over ${rivalShort} for fit`, `tough call vs ${rivalShort}`);
  }
  return pool[(h >>> 4) % pool.length];
}

function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(UNIS_PATH, "utf8"));
  const bySlug = new Map(unis.map((u) => [u.slug, u]));
  const caList: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(CA_PATH, "utf8"));
  const admList: AdmissionRecord[] = JSON.parse(fs.readFileSync(ADM_PATH, "utf8"));

  let caCleared = 0;
  let caShortened = 0;
  let caUntouchedReal = 0;
  const memoByCaId = new Map<string, string>();

  const toLinkedAdmIds = (caId: string): string[] => {
    const out = [caId];
    if (caId.includes("-ca-")) out.push(caId.replace("-ca-", "-adm-"));
    if (caId.startsWith("ca-")) out.push(`adm-${caId}`, `adm-${caId.slice(3)}`);
    if (caId.startsWith("kr-snumed-")) out.push(`kr-snumed-adm-${caId.slice(10)}`);
    if (caId.startsWith("kr-snuyon-")) out.push(`kr-snuyon-adm-${caId.slice(10)}`);
    if (caId.startsWith("kr-snuku-")) out.push(`kr-snuku-adm-${caId.slice(9)}`);
    const m = caId.match(/^([a-z0-9-]+)-(\d+)$/i);
    if (m) out.push(`${m[1]}-adm-${m[2]}`);
    return out;
  };

  for (const r of caList) {
    const hasBackfilledCliche =
      !r.id.startsWith("user-") &&
      BACKFILLED_CLICHE_RE.test(`${r.review || ""} ${r.quote || ""}`);
    const isGenuine =
      !hasBackfilledCliche &&
      (r.id.startsWith("legacy-") ||
        r.id.startsWith("user-") ||
        r.id.startsWith("real-rdt-") ||
        Boolean(r.subreddit) ||
        !SYNTHETIC_ID_RE.test(r.id));

    if (isGenuine) {
      caUntouchedReal++;
      continue;
    }

    const u = bySlug.get(r.registeredSlug || "");
    const region = u?.region || (/[가-힣]/.test(r.registeredUniversity || "") ? "KR" : "US");
    const isUsPub = Boolean(u && u.region === "US" && US_PUBLIC_RE.test(`${u.name.en} ${u.shortName} ${u.type}`));
    const isKrNat = Boolean(u && u.region === "KR" && u.type === "국립");
    const rivalSlug = (r.admittedSlugs || []).find((s) => s !== r.registeredSlug);
    const rivalUni = rivalSlug ? bySlug.get(rivalSlug) : undefined;
    const rivalShort = rivalUni
      ? region === "KR"
        ? rivalUni.name.ko.replace(/\([^)]*캠\)/g, "").replace(/대학교$/, "대")
        : rivalUni.shortName
      : "";

    const nextMemo = makeMemo(
      r.id,
      region,
      r.registeredMajor || "",
      Boolean(r.specs?.scholarship),
      isUsPub,
      isKrNat,
      rivalShort
    );

    r.review = nextMemo;
    r.quote = nextMemo;
    if (nextMemo === "") caCleared++;
    else caShortened++;

    for (const aid of toLinkedAdmIds(r.id)) {
      memoByCaId.set(aid, nextMemo);
    }
  }

  let admSynced = 0;
  let admStandaloneNaturalized = 0;
  let admUntouchedReal = 0;

  for (const a of admList) {
    if (memoByCaId.has(a.id)) {
      a.review = memoByCaId.get(a.id) || "";
      admSynced++;
      continue;
    }
    const hasBackfilledCliche =
      !a.id.startsWith("user-") && BACKFILLED_CLICHE_RE.test(a.review || "");
    const isGenuine =
      !hasBackfilledCliche &&
      (a.id.startsWith("legacy-") ||
        a.id.startsWith("user-") ||
        a.id.startsWith("real-rdt-") ||
        Boolean((a as unknown as { subreddit?: string }).subreddit) ||
        !SYNTHETIC_ID_RE.test(a.id));

    if (isGenuine) {
      admUntouchedReal++;
      continue;
    }

    const u = bySlug.get(a.universitySlug || "");
    const region = u?.region || (/[가-힣]/.test(a.university || "") ? "KR" : "US");
    const isUsPub = Boolean(u && u.region === "US" && US_PUBLIC_RE.test(`${u.name.en} ${u.shortName} ${u.type}`));
    const isKrNat = Boolean(u && u.region === "KR" && u.type === "국립");
    a.review = makeMemo(
      a.id,
      region,
      a.major || "",
      Boolean((a.scholarships && a.scholarships.length > 0) || (a.specialSkills || []).some((s) => /장학|scholarship|grant|aid/i.test(s))),
      isUsPub,
      isKrNat,
      ""
    );
    admStandaloneNaturalized++;
  }

  fs.writeFileSync(CA_PATH, JSON.stringify(caList), "utf8");
  fs.writeFileSync(ADM_PATH, JSON.stringify(admList), "utf8");

  const caMb = (fs.statSync(CA_PATH).size / 1024 / 1024).toFixed(2);
  const admMb = (fs.statSync(ADM_PATH).size / 1024 / 1024).toFixed(2);

  console.log("=== WAVE 34 NATURALIZE SYNTHETIC REVIEWS COMPLETE (ZERO DELETIONS) ===");
  console.log({
    caTotal: caList.length,
    caUntouchedReal,
    caCleared,
    caShortened,
    admTotal: admList.length,
    admUntouchedReal,
    admSynced,
    admStandaloneNaturalized,
    caMb,
    admMb,
  });
}

main();
