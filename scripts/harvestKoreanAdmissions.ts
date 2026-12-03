import fs from "fs";
import path from "path";
import crypto from "crypto";
import type {
  UniversityProfile,
  CrossAdmitSubmission,
  CrossAdmitSpecs,
  AdmissionRecord,
} from "../lib/types";

/**
 * Targeted Korean University Real Admission & Study-in-Korea Harvester
 * Queries Arctic Shift public archive specifically for Korean universities
 * (SNU, Yonsei, Korea Univ, KAIST, POSTECH, SKKU, Sogang, Hanyang, Kyung Hee,
 * Ewha, HUFS, Chung-Ang, UNIST, GIST, Konkuk, Pusan, Kyungpook, etc.)
 * across r/StudyInKorea, r/gradadmissions, r/collegeresults, r/IntltoUSA, r/korea.
 */

const KR_ALIASES: Record<string, string[]> = {
  snu: ["seoul national university", "seoul national", "\\bsnu\\b", "서울대"],
  yonsei: ["yonsei university", "yonsei", "\\buic\\b.*yonsei", "연세대"],
  korea: ["korea university", "\\bku\\b.*(?:seoul|korea|yonsei|snu|skku|gks)", "고려대"],
  kaist: ["\\bkaist\\b", "카이스트"],
  postech: ["\\bpostech\\b", "포스텍"],
  skku: ["sungkyunkwan", "\\bskku\\b", "성균관대"],
  sogang: ["sogang", "서강대"],
  hanyang: ["hanyang", "한양대"],
  cau: ["chung-ang", "chung ang", "중앙대"],
  khu: ["kyung hee", "kyunghee", "경희대"],
  hufs: ["\\bhufs\\b", "hankuk university of foreign", "한국외대"],
  uos: ["university of seoul", "서울시립대"],
  ewha: ["ewha", "이화여대"],
  konkuk: ["konkuk", "건국대"],
  dongguk: ["dongguk", "동국대"],
  hongik: ["hongik", "홍익대"],
  sookmyung: ["sookmyung", "숙명여대"],
  kookmin: ["kookmin", "국민대"],
  soongsil: ["soongsil", "숭실대"],
  sejong: ["sejong university", "세종대"],
  unist: ["\\bunist\\b"],
  gist: ["\\bgist\\b.*(?:korea|gwangju|kaist|postech|snu)"],
  dgist: ["\\bdgist\\b"],
  ajou: ["ajou university", "아주대"],
  inha: ["inha university", "인하대"],
  pnu: ["pusan national", "busan national", "부산대"],
  knu: ["kyungpook national", "경북대"],
  jnu: ["chonnam national", "전남대"],
  "cnu-daejeon": ["chungnam national", "충남대"],
  jbnu: ["jeonbuk national", "전북대"],
  cbnu: ["chungbuk national", "충북대"],
  kangwon: ["kangwon national", "강원대"],
  jejunu: ["jeju national", "제주대"],
  gachon: ["gachon university", "가천대"],
  seoultech: ["seoultech", "서울과기대"],
  handong: ["handong", "한동대"],
  karts: ["k-arts", "korea national university of arts", "한예종"],
};

const COMPILED = Object.entries(KR_ALIASES).map(([slug, pats]) => ({
  slug,
  regexes: pats.map((p) =>
    p.startsWith("\\b") || p.includes(".*") || /[가-힣]/.test(p)
      ? new RegExp(p, "i")
      : new RegExp(`\\b${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i")
  ),
}));

function matchKrSchools(text: string): string[] {
  const out: string[] = [];
  for (const e of COMPILED) {
    for (const rx of e.regexes) {
      if (rx.test(text)) {
        out.push(e.slug);
        break;
      }
    }
  }
  return out;
}

function cleanText(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\/?u\/[A-Za-z0-9_-]+/g, "")
    .replace(/[*_`~#>]+/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

interface RawPost {
  id: string;
  authorHash: string;
  title: string;
  body: string;
  createdUtc: number;
  subreddit: string;
}

async function searchArctic(paramsObj: Record<string, string>): Promise<RawPost[]> {
  const params = new URLSearchParams({ limit: "100", sort: "desc", ...paramsObj });
  const url = `https://arctic-shift.photon-reddit.com/api/posts/search?${params.toString()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "CrossAdmitKRBot/1.0", Accept: "application/json" },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: Array<{
        id: string;
        author?: string;
        title?: string;
        selftext?: string;
        created_utc?: number;
        subreddit?: string;
      }>;
    };
    return (json.data || [])
      .filter((p) => p.id && p.selftext && p.selftext.length > 40 && p.selftext !== "[deleted]" && p.selftext !== "[removed]")
      .map((p) => ({
        id: p.id,
        authorHash:
          p.author && p.author !== "[deleted]"
            ? crypto.createHash("sha256").update(p.author).digest("hex").slice(0, 10)
            : p.id,
        title: p.title || "",
        body: p.selftext || "",
        createdUtc: p.created_utc || 0,
        subreddit: p.subreddit || paramsObj.subreddit || "StudyInKorea",
      }));
  } catch {
    clearTimeout(timer);
    return [];
  }
}

function extractSpecs(text: string): CrossAdmitSpecs {
  const specs: CrossAdmitSpecs = {};
  const gpaM = text.match(/\bgpa[:\s*-]*([2-4]\.\d{1,2}(?:\s*\/\s*(?:4\.0|4\.3|4\.5|4|5\.0))?)/i);
  if (gpaM) specs.gpa = gpaM[1].replace(/\s+/g, "");

  const parts: string[] = [];
  const satM = text.match(/\bsat[:\s*-]*(1[0-5]\d0|1600)\b/i);
  const ibM = text.match(/\bib[:\s*-]*(3[2-9]|4[0-5])(?:\s*\/\s*45)?\b/i);
  const topikM = text.match(/\btopik(?:\s*(?:level|ii|i))?[:\s*-]*([1-6])\b/i);
  const ieltsM = text.match(/\bielts[:\s*-]*([6-8]\.[05]|9\.0)\b/i);
  const toeflM = text.match(/\btoefl[:\s*-]*(8\d|9\d|1[0-1]\d|120)\b/i);
  const greM = text.match(/\bgre[:\s*-]*(3[0-3]\d|340)\b/i);

  if (satM) parts.push(`SAT ${satM[1]}`);
  if (ibM) parts.push(`IB ${ibM[1]}/45`);
  if (topikM) parts.push(`TOPIK ${topikM[1]}급`);
  if (ieltsM) parts.push(`IELTS ${ieltsM[1]}`);
  if (toeflM) parts.push(`TOEFL ${toeflM[1]}`);
  if (greM) parts.push(`GRE ${greM[1]}`);
  if (parts.length > 0) specs.testScore = parts.slice(0, 2).join(" · ");

  if (/\bgks\b|kgsp|global korea scholarship/i.test(text)) specs.scholarship = "GKS 장학금";
  else if (/full[- ]?tuition|full scholarship|100% scholarship/i.test(text)) specs.scholarship = "Full Tuition Scholarship";
  else if (/scholarship|funding|stipend/i.test(text)) specs.scholarship = "장학금 수혜";

  specs.demographics = "Study in Korea";
  return specs;
}

function extractMajor(text: string): string {
  if (/computer science|\bcs\b|software|\bai\b|data science/i.test(text)) return "컴퓨터공학 / AI";
  if (/business|finance|economics|mba|경영|경제/i.test(text)) return "경영 · 경제";
  if (/international studies|uic|dis|국제학/i.test(text)) return "국제학부 (UIC/IS)";
  if (/engineering|mechanical|electrical|chemical|공학/i.test(text)) return "공학계열";
  if (/korean|language|literature|media|communication|미디어/i.test(text)) return "어문 · 미디어";
  if (/bio|medicine|pharmacy|life science|생명/i.test(text)) return "생명 · 의약학";
  return "국제전형 / 일반전공";
}

async function main() {
  const dataDir = path.join(process.cwd(), "data");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(path.join(dataDir, "universities.json"), "utf-8"));
  const bySlug = new Map(unis.map((u) => [u.slug, u]));
  const caPath = path.join(dataDir, "crossadmit.json");
  const admPath = path.join(dataDir, "all-admissions.json");

  const caRecords: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));
  const admRecords: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));
  const existingHashes = new Set(caRecords.map((c) => c.sourceHash).filter(Boolean));
  const existingAdmIds = new Set(admRecords.map((a) => a.id));

  const seenIds = new Set<string>();
  const rawPosts: RawPost[] = [];

  const queries: Array<Record<string, string>> = [
    { subreddit: "StudyInKorea", after: String(Date.UTC(2024, 0, 1) / 1000) },
    { subreddit: "StudyInKorea", before: String(Date.UTC(2024, 0, 1) / 1000), after: String(Date.UTC(2022, 0, 1) / 1000) },
    { subreddit: "StudyInKorea", before: String(Date.UTC(2022, 0, 1) / 1000) },
    { subreddit: "StudyInKorea", selftext: "accepted" },
    { subreddit: "StudyInKorea", selftext: "admitted" },
    { subreddit: "StudyInKorea", selftext: "GKS" },
    { subreddit: "StudyInKorea", selftext: "Yonsei" },
    { subreddit: "StudyInKorea", selftext: "SNU" },
    { subreddit: "StudyInKorea", selftext: "KAIST" },
    { subreddit: "StudyInKorea", selftext: "Korea University" },
    { subreddit: "StudyInKorea", selftext: "SKKU" },
    { subreddit: "StudyInKorea", selftext: "Hanyang" },
    { subreddit: "StudyInKorea", selftext: "Kyung Hee" },
    { subreddit: "StudyInKorea", selftext: "Ewha" },
    { subreddit: "StudyInKorea", selftext: "Sogang" },
    { subreddit: "gradadmissions", selftext: "KAIST" },
    { subreddit: "gradadmissions", selftext: "Seoul National University" },
    { subreddit: "gradadmissions", selftext: "Yonsei" },
    { subreddit: "gradadmissions", selftext: "POSTECH" },
    { subreddit: "collegeresults", selftext: "Yonsei" },
    { subreddit: "collegeresults", selftext: "KAIST" },
    { subreddit: "collegeresults", selftext: "Seoul National" },
    { subreddit: "IntltoUSA", selftext: "KAIST" },
    { subreddit: "IntltoUSA", selftext: "Yonsei" },
    { subreddit: "korea", title: "Yonsei" },
    { subreddit: "korea", title: "SNU" },
    { subreddit: "korea", title: "KAIST" },
    { subreddit: "korea", title: "GKS" },
  ];

  // Fetch in batches of 4
  for (let i = 0; i < queries.length; i += 4) {
    const slice = queries.slice(i, i + 4);
    const results = await Promise.all(slice.map((q) => searchArctic(q)));
    for (const batch of results) {
      for (const p of batch) {
        if (!seenIds.has(p.id)) {
          seenIds.add(p.id);
          rawPosts.push(p);
        }
      }
    }
  }

  let addedKrCross = 0;
  let addedKrAdm = 0;

  for (const post of rawPosts) {
    const full = `${post.title}\n${post.body}`;
    // Must clearly describe an actual admission/acceptance result (not just "chances?" or "how to apply?")
    const hasAcceptSignal =
      /(?:got accepted|was accepted|i got into|got into|admitted to|accepted to|accepted into|received offer|passed (?:the )?(?:first|second|final) round|gks scholar|committed to|enrolled at|attending)/i.test(
        full
      );
    const isPureQuestion = /^(?:can i|how to|should i|what are my chances|chance me|does anyone know)/i.test(
      post.title.trim()
    );
    if (!hasAcceptSignal || isPureQuestion) continue;

    const matchedSlugs = matchKrSchools(full);
    if (matchedSlugs.length === 0) continue;

    const specs = extractSpecs(full);
    const major = extractMajor(full);
    const year = post.createdUtc ? Math.min(2026, Math.max(2020, new Date(post.createdUtc * 1000).getFullYear())) : 2025;
    const createdIso = post.createdUtc ? new Date(post.createdUtc * 1000).toISOString() : new Date().toISOString();
    const cleanedBody = cleanText(post.body).slice(0, 320);
    if (cleanedBody.length < 30) continue;

    // Multi-offer KR decision (2+ KR universities mentioned with acceptance + choice signal)
    if (matchedSlugs.length >= 2) {
      let chosenSlug = matchedSlugs[0];
      const choiceMatch = full.match(
        /(?:chose|choosing|decided on|going to|attending|committed to|enrolled at|picked|final choice)[:\s-]+([^.,;\n]{2,55})/i
      );
      if (choiceMatch) {
        const c = matchKrSchools(choiceMatch[1]);
        if (c.length >= 1) chosenSlug = c[0];
      }

      const regUni = bySlug.get(chosenSlug);
      if (!regUni) continue;

      const hash = crypto
        .createHash("sha256")
        .update(`kr-pub:${post.authorHash}:${year}:${chosenSlug}:${[...matchedSlugs].sort().join(",")}`)
        .digest("hex")
        .slice(0, 16);

      if (!existingHashes.has(hash)) {
        existingHashes.add(hash);
        const admittedNames = matchedSlugs.map((s) => bySlug.get(s)?.name.ko || s);
        const admittedMajors: Record<string, string> = {};
        for (const n of admittedNames) admittedMajors[n] = major;

        caRecords.unshift({
          id: `pub-kr-${hash}`,
          admittedUniversities: admittedNames,
          registeredUniversity: regUni.name.ko,
          admittedSlugs: matchedSlugs,
          registeredSlug: regUni.slug,
          admittedMajors,
          registeredMajor: major,
          reasonTags: specs.scholarship ? ["장학·GKS", "한국 유학 실측"] : ["한국 대학 실측"],
          quote: cleanedBody.slice(0, 200),
          review: cleanedBody,
          specs,
          admissionType: specs.scholarship?.includes("GKS") ? "GKS / 외국인전형" : "외국인·국제전형",
          subreddit: `r/${post.subreddit}`,
          verified: false,
          year,
          source: "public-archive",
          sourceHash: hash,
          createdAt: createdIso,
        });
        addedKrCross++;
      }

      const admId = `pub-kr-adm-${hash}`;
      if (!existingAdmIds.has(admId)) {
        existingAdmIds.add(admId);
        admRecords.unshift({
          id: admId,
          university: regUni.name.ko,
          universityEn: regUni.name.en,
          universitySlug: regUni.slug,
          major,
          year,
          admissionType: specs.scholarship?.includes("GKS") ? "GKS / 외국인전형" : "외국인·국제전형",
          status: "등록",
          createdAt: createdIso,
          source: "web",
          username: `kr_arc_${hash.slice(0, 6)}`,
          alsoAdmitted: matchedSlugs
            .filter((s) => s !== regUni.slug)
            .map((s) => bySlug.get(s)?.name.ko || s),
          testScores: specs.testScore ? { type: "Test", score: specs.testScore } : undefined,
          gpa: specs.gpa ? { unweighted: specs.gpa } : undefined,
          specialSkills: specs.scholarship ? [`🏆 ${specs.scholarship}`] : [],
          review: cleanedBody,
          likes: 0,
          comments: [],
        });
        addedKrAdm++;
      }
    } else if (specs.gpa || specs.testScore || specs.scholarship) {
      // Single KR school with real specs + review -> add to all-admissions.json
      const uni = bySlug.get(matchedSlugs[0]);
      if (!uni) continue;
      const sHash = crypto
        .createHash("sha256")
        .update(`kr-single:${post.authorHash}:${year}:${uni.slug}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `pub-kr-s-${sHash}`;
      if (existingAdmIds.has(admId)) continue;
      existingAdmIds.add(admId);

      admRecords.unshift({
        id: admId,
        university: uni.name.ko,
        universityEn: uni.name.en,
        universitySlug: uni.slug,
        major,
        year,
        admissionType: specs.scholarship?.includes("GKS") ? "GKS / 외국인전형" : "외국인·국제전형",
        status: "합격",
        createdAt: createdIso,
        source: "web",
        username: `kr_arc_${sHash.slice(0, 6)}`,
        testScores: specs.testScore ? { type: "Test", score: specs.testScore } : undefined,
        gpa: specs.gpa ? { unweighted: specs.gpa } : undefined,
        specialSkills: specs.scholarship ? [`🏆 ${specs.scholarship}`] : [],
        review: cleanedBody,
        likes: 0,
        comments: [],
      });
      addedKrAdm++;
    }
  }

  fs.writeFileSync(caPath, JSON.stringify(caRecords, null, 2), "utf-8");
  fs.writeFileSync(admPath, JSON.stringify(admRecords, null, 2), "utf-8");

  console.log(`[KR Harvest] Scanned ${rawPosts.length} KR-targeted posts -> +${addedKrCross} KR multi-offer cross-admits, +${addedKrAdm} KR admissions records.`);
  console.log(`Totals -> crossadmit.json: ${caRecords.length}, all-admissions.json: ${admRecords.length}`);
}

main().catch((err) => {
  console.error("[KR Harvest] Fatal:", err);
  process.exit(1);
});
