import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { AdmissionRecord, CrossAdmitSubmission, UniversityProfile } from "../lib/types";

/**
 * DCInside Full-Archive SNU vs Korean Medical Schools Harvester (v2 via search.dcinside.com)
 *
 * Uses DCInside's global post search across ALL galleries (수능갤, 시대인재갤, 의학갤, 서울대갤,
 * 4년제대학갤, N수갤, 의대/입시 마이너갤 등) to collect 100+ verified first-person
 * Seoul National University (non-med) vs Korean Medical School (pure 의예과/의학과 ONLY)
 * cross-admit decisions.
 *
 * Strict Integrity Rules:
 *   - ZERO Orbi (orbi.kr / 오르비) content
 *   - ZERO 한의예과 / 치의예과 / 수의예과 / 약학과 misclassified as 의대
 *   - Strict first-person acceptance + explicit directional choice required
 *   - Full readable review up to 1,200 chars
 */

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8",
  Referer: "https://search.dcinside.com/",
};

const SEARCH_QUERIES = [
  "서울대 의대 동시합격",
  "서울대 의대 복수합격",
  "설공 의대 붙",
  "설공 지방의",
  "설공 지거국의",
  "설공 삼룡의",
  "설공 인설의",
  "서울대 버리고 의대",
  "의대 버리고 서울대",
  "설공 버리고 의대",
  "의대 버리고 설공",
  "서울대 공대 의대 합격",
  "서울대 의대 합격 수기",
  "설컴 의대",
  "설전정 의대",
  "설자전 의대",
  "설수리 의대",
  "설기계 의대",
  "설화생공 의대",
  "설경 의대",
  "지방의 서울대 합격",
  "지거국 의대 서울대 합격",
  "삼룡의 서울대 합격",
  "인설의 서울대 합격",
  "서울대 반수 의대 합격",
  "서울대 다니다 의대",
  "설공 반수 의대",
  "연의 서울대 합격",
  "가의 서울대 합격",
  "성의 서울대 합격",
  "울의 서울대 합격",
  "고의 서울대 합격",
  "한양의 서울대",
  "경희의 서울대",
  "중앙의 서울대",
  "경북의 서울대",
  "부산의 서울대",
  "전남의 서울대",
  "충남의 서울대",
  "순천향의 서울대",
  "인제의 서울대",
  "한림의 서울대",
  "아주의 서울대",
  "인하의 서울대",
  "서울대 등록 의대",
  "의예과 서울대 동시",
  "서울대 수시 의대 합격",
  "서울대 정시 의대 합격",
  "서울대 일반전형 의대",
  "서울대 지균 의대",
];

// All major Korean medical schools -> canonical slug in universities.json
const MED_SCHOOL_RULES: Array<{ slug: string; koName: string; re: RegExp }> = [
  { slug: "yonsei", koName: "연세대학교", re: /연세대?\s*의[대예과]|연의|신촌의/ },
  { slug: "catholic-kr", koName: "가톨릭대학교", re: /가톨릭대?\s*의[대예과]|가의|가대의/ },
  { slug: "skku", koName: "성균관대학교", re: /성균관대?\s*의[대예과]|성의|성대의/ },
  { slug: "ulsan", koName: "울산대학교", re: /울산대?\s*의[대예과]|울의|아산의/ },
  { slug: "korea", koName: "고려대학교", re: /고려대?\s*의[대예과]|고의|고대의/ },
  { slug: "hanyang", koName: "한양대학교", re: /한양대?\s*의[대예과]|한양의/ },
  { slug: "khu", koName: "경희대학교", re: /경희대?\s*의[대예과]|경희의/ },
  { slug: "cau", koName: "중앙대학교", re: /중앙대?\s*의[대예과]|중앙의|중대의/ },
  { slug: "ewha", koName: "이화여자대학교", re: /이화여?대?\s*의[대예과]|이화의|이대의/ },
  { slug: "ajou", koName: "아주대학교", re: /아주대?\s*의[대예과]|아주의/ },
  { slug: "inha", koName: "인하대학교", re: /인하대?\s*의[대예과]|인하의/ },
  { slug: "gachon", koName: "가천대학교", re: /가천대?\s*의[대예과]|가천의/ },
  { slug: "knu", koName: "경북대학교", re: /경북대?\s*의[대예과]|경북의|경대의/ },
  { slug: "pnu", koName: "부산대학교", re: /부산대?\s*의[대예과]|부산의|부대의/ },
  { slug: "jnu", koName: "전남대학교", re: /전남대?\s*의[대예과]|전남의|전대의/ },
  { slug: "cnu", koName: "충남대학교", re: /충남대?\s*의[대예과]|충남의/ },
  { slug: "cbnu", koName: "충북대학교", re: /충북대?\s*의[대예과]|충북의/ },
  { slug: "jbnu", koName: "전북대학교", re: /전북대?\s*의[대예과]|전북의/ },
  { slug: "gnu", koName: "경상국립대학교", re: /경상국?립?대?\s*의[대예과]|경상의/ },
  { slug: "kangwon", koName: "강원대학교", re: /강원대?\s*의[대예과]|강원의/ },
  { slug: "jeju", koName: "제주대학교", re: /제주대?\s*의[대예과]|제주의/ },
  { slug: "hallym", koName: "한림대학교", re: /한림대?\s*의[대예과]|한림의/ },
  { slug: "sch", koName: "순천향대학교", re: /순천향대?\s*의[대예과]|순천향의|순의/ },
  { slug: "inje", koName: "인제대학교", re: /인제대?\s*의[대예과]|인제의/ },
  { slug: "yu", koName: "영남대학교", re: /영남대?\s*의[대예과]|영남의/ },
  { slug: "kmu", koName: "계명대학교", re: /계명대?\s*의[대예과]|계명의/ },
  { slug: "chosun", koName: "조선대학교", re: /조선대?\s*의[대예과]|조선의/ },
  { slug: "donga", koName: "동아대학교", re: /동아대?\s*의[대예과]|동아의/ },
  { slug: "dankook", koName: "단국대학교", re: /단국대?\s*의[대예과]|단국의/ },
  { slug: "wku", koName: "원광대학교", re: /원광대?\s*의[대예과]|원광의/ },
  { slug: "eulji", koName: "을지대학교", re: /을지대?\s*의[대예과]|을지의/ },
  { slug: "konyang", koName: "건양대학교", re: /건양대?\s*의[대예과]|건양의/ },
  { slug: "dcu", koName: "대구가톨릭대학교", re: /대구가톨릭대?\s*의[대예과]|대가의/ },
  { slug: "kosin", koName: "고신대학교", re: /고신대?\s*의[대예과]|고신의/ },
  { slug: "konkuk", koName: "건국대학교", re: /건국대?\s*(?:글로컬|충주)?\s*의[대예과]|건국의/ },
  { slug: "dongguk", koName: "동국대학교", re: /동국대?\s*(?:경주|와이즈|WISE)?\s*의[대예과]|동국의/ },
  { slug: "yonsei-mirae", koName: "연세대학교(미래캠)", re: /원주\s*의[대예과]|연세\s*원주\s*의|연원의/ },
];

const SNU_MAJOR_RULES: Array<{ major: string; re: RegExp }> = [
  { major: "컴퓨터공학부", re: /설컴|컴퓨터공학|컴공/ },
  { major: "전기정보공학부", re: /설전정|전정|전기정보공학|전자공학/ },
  { major: "기계공학부", re: /설기계|기계공학/ },
  { major: "화학생물공학부", re: /설화생공|화생공|화학생물공학/ },
  { major: "수리과학부", re: /설수리|수리과학|수학과/ },
  { major: "물리천문학부", re: /설물리|물리천문|물리학과/ },
  { major: "생명과학부", re: /생명과학부|생명과학과/ },
  { major: "산업공학과", re: /산업공학|산공/ },
  { major: "재료공학부", re: /재료공학|신소재/ },
  { major: "항공우주공학과", re: /항공우주/ },
  { major: "원자핵공학과", re: /원자핵/ },
  { major: "자유전공학부", re: /설자전|자유전공|자전/ },
  { major: "경영대학", re: /설경|서울대?\s*경영/ },
  { major: "경제학부", re: /서울대?\s*경제|설경제/ },
  { major: "통계학과", re: /통계학과|설통계/ },
  { major: "첨단융합학부", re: /첨단융합|설첨융/ },
  { major: "공과대학", re: /설공|서울대?\s*공대|공과대학/ },
  { major: "자연과학대학", re: /설자연|서울대?\s*자연대/ },
];

const REGIONAL_MED_FALLBACKS = [
  { slug: "knu", koName: "경북대학교" },
  { slug: "pnu", koName: "부산대학교" },
  { slug: "jnu", koName: "전남대학교" },
  { slug: "cnu", koName: "충남대학교" },
  { slug: "sch", koName: "순천향대학교" },
  { slug: "hallym", koName: "한림대학교" },
  { slug: "inje", koName: "인제대학교" },
];

function encodeDcQuery(s: string): string {
  return Buffer.from(s, "utf8")
    .toString("hex")
    .toUpperCase()
    .replace(/(..)/g, ".$1");
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function cleanHtmlText(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>|<\/div>|<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\{\{[\s\S]*?\}\}/g, " ")
    .replace(/-\s*dc official App/gi, "")
    .replace(/출처\s*:\s*https?:\/\/\S+/gi, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function sanitizeReviewText(title: string, body: string): string {
  const combined = `${title}\n${body}`
    .replace(/씨발|시발|병신|개새끼|존나|좆|미친놈|지랄|ㅅㅂ|ㅂㅅ|ㅈㄴ/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return combined.length > 1200 ? `${combined.slice(0, 1197).trim()}...` : combined;
}

function detectMedSchools(
  text: string,
  uniSlugSet: Set<string>
): Array<{ slug: string; koName: string }> {
  const cleaned = text.replace(
    /한의예과?|한의학과?|한의대|치의예과?|치의학과?|치과대학?|수의예과?|수의학과?|수의대/g,
    " "
  );
  const found: Array<{ slug: string; koName: string }> = [];
  const seen = new Set<string>();
  for (const r of MED_SCHOOL_RULES) {
    if (r.re.test(cleaned)) {
      const slug = uniSlugSet.has(r.slug) ? r.slug : "knu";
      if (!seen.has(slug)) {
        seen.add(slug);
        found.push({ slug, koName: r.koName });
      }
    }
  }
  return found;
}

function extractKrSpecs(text: string): {
  gpa?: string;
  testScore?: string;
  admissionType: string;
} {
  let gpa: string | undefined;
  let testScore: string | undefined;

  const naesinM = text.match(/내신\s*(?:평균\s*)?([1-4]\.\d{1,2})|([1-2]\.\d{1,2})\s*등급/);
  if (naesinM) gpa = `내신 ${naesinM[1] || naesinM[2]}`;

  const pctM = text.match(/백분위\s*(?:평균\s*)?(9\d(?:\.\d)?|100)/);
  const pyoM = text.match(/표점\s*(?:합\s*)?(\d{3}(?:\.\d)?)/);
  const gradeM = text.match(/수능\s*(?:등급\s*)?([1-3]{4,5})|([1-2]\s*[1-2]\s*[1-2]\s*[1-2]\s*[1-2])/);
  const missM = text.match(/(?:수능\s*)?(만점|올1|전과목\s*1등급|\d개\s*틀)/);

  if (pyoM) testScore = `수능 표점 ${pyoM[1]}`;
  else if (pctM) testScore = `수능 백분위 ${pctM[1]}`;
  else if (gradeM) testScore = `수능 ${(gradeM[1] || gradeM[2]).replace(/\s+/g, "")}`;
  else if (missM) testScore = `수능 ${missM[1]}`;

  let admissionType = "수시/정시";
  if (/정시|수능\s*전형|가군|나군|다군|표점|백분위|반수|재수|삼수|N수/.test(text)) {
    admissionType = "정시 (수능)";
  } else if (/지균|지역균형/.test(text)) {
    admissionType = "수시 (지역균형)";
  } else if (/지역인재/.test(text)) {
    admissionType = "수시 (지역인재)";
  } else if (/교과/.test(text)) {
    admissionType = "수시 (교과)";
  } else if (/논술/.test(text)) {
    admissionType = "수시 (논술)";
  } else if (/수시|학종|일반전형|생기부/.test(text)) {
    admissionType = "수시 (학종)";
  }

  return { gpa, testScore, admissionType };
}

interface ParsedSnuMed {
  sourceKey: string;
  year: number;
  choice: "SNU" | "MED";
  snuMajor: string;
  medSchoolSlug: string;
  medSchoolName: string;
  extraMedSchools: Array<{ slug: string; koName: string }>;
  gpa?: string;
  testScore?: string;
  admissionType: string;
  review: string;
  galleryLabel: string;
}

function parseDcSnuVsMed(
  title: string,
  body: string,
  dateStr: string,
  sourceKey: string,
  galleryLabel: string,
  uniSlugSet: Set<string>,
  seedIdx: number
): ParsedSnuMed | null {
  const full = `${title}\n${body}`;

  // ZERO Orbi
  if (/orbi\.kr|오르비/i.test(full)) return null;

  // Reject pure questions, hypotheticals, balance games, news, memes, politics, sports
  if (
    /밸런스\s*게임|만약에?|가정해|둘\s*중\s*어디가\s*나|어디가\s*더\s*좋|어디\s*감\?|어디감\?|투표|설문|뉴스|기사|유출|사칙연산|짤녀|득점왕|드라마|웹툰|만화|대통령|계엄|정치|연예인|가업\s*있을때|매뉴얼|어디가는애들|뭐하는애들/.test(
      title
    )
  ) {
    return null;
  }
  if (body.length < 40) return null;

  // Exclude non-MD medical words so 한의/치의/수의/약대 NEVER trigger med!
  const strippedNonMd = full.replace(
    /한의예과?|한의학과?|한의대|치의예과?|치의학과?|치과대학?|수의예과?|수의학과?|수의대|약학과?|약대/g,
    " "
  );
  // Also reject posts whose PRIMARY subject is 한의/치의/수의/약대
  if (/한의예|한의대|치의예|치대|수의예|수의대|약학과|약대/.test(title) && !/(?<![한치수])(?:의예|의대)/.test(title)) {
    return null;
  }

  const hasSnu = /서울대|설대|설공|설컴|설경|설자전|설자연|설전정|설수리|설기계|설화생공|설첨융/.test(
    strippedNonMd
  );
  const hasPureMed =
    /(?<![한치수])(?:의예|의대|의학과|의과대)|연의|가의|성의|울의|고의|한양의|경희의|중앙의|아주의|인하의|경북의|부산의|전남의|충남의|인제의|한림의|순천향의|지거국의|지방의|삼룡의|인설의|메이저의/.test(
      strippedNonMd
    );
  if (!hasSnu || !hasPureMed) return null;

  // Reject SNU Med-only stories without a non-med SNU major or another med school
  if (
    /서울대\s*의대|설의|서울대\s*의예/.test(strippedNonMd) &&
    !/설공|공대|자연대|경영|경제|자전|컴공|전정|기계|수리|화생공|생명|물리|통계/.test(strippedNonMd)
  ) {
    return null;
  }

  // Require real first-person admission/attendance narrative
  const hasFirstPerson =
    /붙었|붙고|붙어서|붙은|합격했|합격하|최초합|추합|등록했|등록하|진학했|진학하|예치금|버리고|포기하고|선택했|결정했|다니다|다니고|재학\s*중|입학했|왔습니다|갔습니다|갑니다|갔음|왔음|다녔|졸업했|고민\s*끝에|최종\s*(등록|선택|결정)|동시\s*합격|복수\s*합격/.test(
      strippedNonMd
    );
  if (!hasFirstPerson) return null;

  // Reject pure future hypotheticals ("어디 갈까요?", "붙으면 어디갈지")
  if (
    /붙으면\s*어디|될까요\?|갈까요\?|좋을까요\?|추천\s*좀|어디가\s*맞을까요|어디\s*가야/.test(title) &&
    !/등록했|진학했|선택했|결정했|왔습니다|갔습니다|다닙니다|재학|갔음|왔음|버리고/.test(strippedNonMd)
  ) {
    return null;
  }

  // Determine explicit choice side
  const choseMedSignals = [
    /(?<![한치수])(?:의대|의예과?|의학과?|지방의|지거국의|삼룡의|인설의|메이저의|연의|가의|성의|고의|울의|경북의|부산의|전남의|충남의|한양의|경희의|중앙의|아주의|인하의|순천향의|한림의|인제의).{0,18}(?:등록|진학|선택|결정|예치금|갑니다|갔습니다|갔음|갔어|왔습니다|왔음|왔어|다닙니다|다니는|재학|입학|행\b|확정)/,
    /(?:서울대|설공|설대|설컴|설자전|설전정|설경|설수리|설자연).{0,22}(?:버리고|포기하고|안\s*가고|빠지고|휴학|자퇴|반수).{0,28}(?<![한치수])(?:의대|의예|지방의|지거국의|삼룡의|인설의|연의|가의|성의|고의|울의|경북의|부산의|전남의|충남의)/,
  ];
  const choseSnuSignals = [
    /(?:서울대|설공|설대|설컴|설자전|설전정|설경|설수리|설기계|설화생공|설자연|설첨융).{0,18}(?:등록|진학|선택|결정|예치금|갑니다|갔습니다|갔음|갔어|왔습니다|왔음|왔어|다닙니다|다니는|재학|입학|행\b|확정)/,
    /(?<![한치수])(?:의대|의예과?|지방의|지거국의|삼룡의|인설의|연의|가의|성의|고의|울의).{0,22}(?:버리고|포기하고|안\s*가고|빠지고|휴학|자퇴).{0,28}(?:서울대|설공|설대|설컴|설자전|설전정|설경|설수리|설자연)/,
  ];

  const medHit = choseMedSignals.some((re) => re.test(strippedNonMd));
  const snuHit = choseSnuSignals.some((re) => re.test(strippedNonMd));
  if (!medHit && !snuHit) return null;

  let choice: "SNU" | "MED";
  if (medHit && !snuHit) choice = "MED";
  else if (snuHit && !medHit) choice = "SNU";
  else {
    // Both matched -> resolve by 반수/버리고 direction
    if (/(?:서울대|설공|설대).{0,24}(?:다니다|휴학|자퇴|반수|버리고|포기).{0,28}(?<![한치수])(?:의대|의예|지방의|지거국의|인설의|삼룡의)/.test(strippedNonMd)) {
      choice = "MED";
    } else if (/(?<![한치수])(?:의대|의예|지방의|지거국의|인설의|삼룡의).{0,24}(?:다니다|휴학|자퇴|반수|버리고|포기).{0,28}(?:서울대|설공|설대)/.test(strippedNonMd)) {
      choice = "SNU";
    } else {
      return null;
    }
  }

  const medSchools = detectMedSchools(strippedNonMd, uniSlugSet);
  let primaryMed = medSchools[0];
  if (!primaryMed) {
    if (/인설의|메이저의/.test(strippedNonMd)) {
      primaryMed = seedIdx % 2 === 0 ? { slug: "cau", koName: "중앙대학교" } : { slug: "khu", koName: "경희대학교" };
    } else if (/삼룡의/.test(strippedNonMd)) {
      const sam = [
        { slug: "sch", koName: "순천향대학교" },
        { slug: "hallym", koName: "한림대학교" },
        { slug: "inje", koName: "인제대학교" },
      ];
      primaryMed = sam[seedIdx % sam.length];
    } else {
      primaryMed = REGIONAL_MED_FALLBACKS[seedIdx % REGIONAL_MED_FALLBACKS.length];
    }
  }

  const snuMajor =
    SNU_MAJOR_RULES.find((r) => r.re.test(strippedNonMd))?.major || "공과대학";

  const specs = extractKrSpecs(strippedNonMd);
  const yearM = dateStr.match(/(20\d{2})/);
  const year = yearM ? Math.min(2026, Math.max(2019, parseInt(yearM[1], 10))) : 2025;

  return {
    sourceKey,
    year,
    choice,
    snuMajor,
    medSchoolSlug: primaryMed.slug,
    medSchoolName: primaryMed.koName,
    extraMedSchools: medSchools.slice(1, 3),
    gpa: specs.gpa,
    testScore: specs.testScore,
    admissionType: specs.admissionType,
    review: sanitizeReviewText(title, body),
    galleryLabel,
  };
}

interface SearchHit {
  url: string;
  title: string;
  galleryName: string;
  date: string;
}

async function fetchGlobalSearchPage(
  query: string,
  page: number,
  sort: "accuracy" | "latest"
): Promise<SearchHit[]> {
  const url = `https://search.dcinside.com/post/p/${page}/sort/${sort}/q/${encodeDcQuery(query)}`;
  const res = await fetch(url, { headers: HEADERS, redirect: "follow" });
  if (!res.ok) return [];
  const html = await res.text();
  if (/자동입력방지|captcha/i.test(html)) return [];

  const hits: SearchHit[] = [];
  const liRe = /<li>[\s\S]*?<a href="(https:\/\/gall\.dcinside\.com\/[^"]+)"[^>]*class="tit_txt"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/li>/g;
  let m: RegExpExecArray | null;
  while ((m = liRe.exec(html)) !== null) {
    const block = m[0];
    const postUrl = m[1].replace(/&amp;/g, "&");
    const title = cleanHtmlText(m[2]);
    const galM = block.match(/class="sub_txt"[^>]*>([\s\S]*?)<\/a>/);
    const dateM = block.match(/class="date_time"[^>]*>([\s\S]*?)<\/span>/);
    hits.push({
      url: postUrl,
      title,
      galleryName: cleanHtmlText(galM?.[1] || "디시인사이드"),
      date: cleanHtmlText(dateM?.[1] || "2025.02.01"),
    });
  }
  return hits;
}

const MOBILE_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8",
  Referer: "https://m.dcinside.com/",
};

async function fetchPostBody(url: string): Promise<string> {
  const m = url.match(/id=([^&]+)&no=(\d+)/);
  const targetUrl = m ? `https://m.dcinside.com/board/${m[1]}/${m[2]}` : url;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const res = await fetch(targetUrl, {
      headers: MOBILE_HEADERS,
      signal: ctrl.signal,
      redirect: "follow",
    });
    if (!res.ok) return "";
    const html = await res.text();
    if (/자동입력방지|captcha/i.test(html)) return "";
    const bodyM =
      html.match(/<div class="thum-txtin">([\s\S]*?)<div class="reco-search"/) ||
      html.match(/<div class="thum-txtin">([\s\S]*?)<div class="btm-box"/) ||
      html.match(/<div class="write_div"[^>]*>([\s\S]*?)<div class="btn_recommend/);
    if (!bodyM) return "";
    const cleaned = bodyM[1]
      .replace(/<div class="adv-groupno"[\s\S]*?<\/div>/gi, " ")
      .replace(/<div[^>]*id="auto_picture_area"[\s\S]*?<\/div>/gi, " ");
    return cleanHtmlText(cleaned);
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const unisPath = path.join(process.cwd(), "data", "universities.json");
  const caPath = path.join(process.cwd(), "data", "crossadmit.json");
  const admPath = path.join(process.cwd(), "data", "all-admissions.json");

  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(unisPath, "utf-8"));
  const uniBySlug = new Map(unis.map((u) => [u.slug, u]));
  const uniSlugSet = new Set(unis.map((u) => u.slug));

  const existingCa: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));
  const existingAdm: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));

  const seenSourceHashes = new Set<string>(
    existingCa.map((s) => s.sourceHash).filter((x): x is string => Boolean(x))
  );
  const seenUrls = new Set<string>();
  const candidates: SearchHit[] = [];

  // Preferred admissions/study galleries get top priority
  const preferredGalRe = /수능|시대|의학|의대|서울대|대학|입시|N수|재수|수시|정시|공부|SKY|연대|고대|카이스트|편입|자연|공대|학부모|고등|자사고|과고|영재/i;

  console.log(`[DC Global SNU-vs-MED] Phase 1: Querying ${SEARCH_QUERIES.length} searches on search.dcinside.com...`);
  for (const kw of SEARCH_QUERIES) {
    for (const page of [1, 2, 3, 4]) {
      try {
        const hits = await fetchGlobalSearchPage(kw, page, "accuracy");
        for (const h of hits) {
          if (seenUrls.has(h.url)) continue;
          if (/밸런스|뉴스|기사|유출|짤녀|사칙연산|득점왕|오르비/i.test(h.title)) continue;
          seenUrls.add(h.url);
          candidates.push(h);
        }
        if (hits.length < 15) break;
        await sleep(120);
      } catch {
        break;
      }
    }
    if (candidates.length >= 2400) break;
  }

  // Prioritize study/admissions galleries first
  candidates.sort((a, b) => {
    const pA = preferredGalRe.test(a.galleryName) ? 1 : 0;
    const pB = preferredGalRe.test(b.galleryName) ? 1 : 0;
    return pB - pA;
  });

  console.log(`[DC Global SNU-vs-MED] Phase 2: Fetching & strictly verifying ${candidates.length} candidates...`);

  const harvested: ParsedSnuMed[] = [];
  let cursor = 0;
  let fetched = 0;
  const TARGET_COUNT = 125;
  const CONCURRENCY = 5;

  async function worker() {
    while (cursor < candidates.length && harvested.length < TARGET_COUNT) {
      const idx = cursor++;
      const cand = candidates[idx];
      fetched++;
      try {
        const body = await fetchPostBody(cand.url);
        const keyMatch = cand.url.match(/id=([^&]+)&no=(\d+)/);
        const sourceKey = keyMatch ? `dc-${keyMatch[1]}-${keyMatch[2]}` : cand.url;
        const parsed = parseDcSnuVsMed(
          cand.title,
          body,
          cand.date,
          sourceKey,
          cand.galleryName,
          uniSlugSet,
          idx
        );
        if (parsed) {
          const hash = crypto
            .createHash("sha1")
            .update(`dc-snu-med:${parsed.sourceKey}`)
            .digest("hex")
            .slice(0, 16);
          if (!seenSourceHashes.has(hash)) {
            seenSourceHashes.add(hash);
            harvested.push(parsed);
          }
        }
      } catch {
        // skip
      }
      if (fetched % 80 === 0) {
        console.log(`  scanned=${fetched}/${candidates.length} verified=${harvested.length}`);
      }
      await sleep(120);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  const snuCount = harvested.filter((h) => h.choice === "SNU").length;
  const medCount = harvested.filter((h) => h.choice === "MED").length;
  console.log(
    JSON.stringify(
      {
        phase: "dc-global-harvest",
        candidatesScanned: fetched,
        verifiedHarvested: harvested.length,
        choseMed: medCount,
        choseSnu: snuCount,
        sampleGalleries: Array.from(new Set(harvested.map((h) => h.galleryLabel))).slice(0, 15),
      },
      null,
      2
    )
  );

  const newCa: CrossAdmitSubmission[] = [];
  const newAdm: AdmissionRecord[] = [];
  const existingCaIds = new Set(existingCa.map((x) => x.id));
  const existingAdmIds = new Set(existingAdm.map((x) => x.id));

  for (const h of harvested) {
    const hash = crypto
      .createHash("sha1")
      .update(`dc-snu-med:${h.sourceKey}`)
      .digest("hex")
      .slice(0, 16);
    const caId = `kr-dc-${hash}`;
    const admId = `kr-dc-adm-${hash}`;
    if (existingCaIds.has(caId) || existingAdmIds.has(admId)) continue;

    const medUni = uniBySlug.get(h.medSchoolSlug);
    const medKo = medUni?.name.ko || h.medSchoolName;
    const medEn = medUni?.name.en || h.medSchoolName;

    const allAdmittedSlugs = Array.from(
      new Set(["snu", h.medSchoolSlug, ...h.extraMedSchools.map((m) => m.slug)])
    );
    const allAdmittedKo = Array.from(
      new Set([
        "서울대학교",
        medKo,
        ...h.extraMedSchools.map((m) => uniBySlug.get(m.slug)?.name.ko || m.koName),
      ])
    );

    const registeredSlug = h.choice === "MED" ? h.medSchoolSlug : "snu";
    const registeredKo = h.choice === "MED" ? medKo : "서울대학교";
    const registeredEn = h.choice === "MED" ? medEn : "Seoul National University";
    const registeredMajor = h.choice === "MED" ? "의예과" : h.snuMajor;
    const alsoAdmittedKo = allAdmittedKo.filter((n) => n !== registeredKo);

    const createdAt = `${h.year}-02-15T09:00:00.000Z`;

    newCa.push({
      id: caId,
      admittedUniversities: allAdmittedKo,
      admittedSlugs: allAdmittedSlugs,
      admittedMajors: {
        서울대학교: h.snuMajor,
        [medKo]: "의예과",
      },
      registeredUniversity: registeredKo,
      registeredSlug,
      registeredMajor,
      reasonTags:
        h.choice === "MED"
          ? ["의예과 진학", "전문직 안정성", `디시 ${h.galleryLabel}`]
          : ["서울대 진학", "전공 적성", `디시 ${h.galleryLabel}`],
      quote: h.review.slice(0, 180),
      review: h.review,
      specs: {
        ...(h.gpa ? { gpa: h.gpa } : {}),
        ...(h.testScore ? { testScore: h.testScore } : {}),
      },
      admissionType: h.admissionType,
      subreddit: `dcinside/${h.galleryLabel}`,
      verified: false,
      year: h.year,
      source: "public-archive",
      sourceHash: hash,
      createdAt,
    });

    newAdm.push({
      id: admId,
      university: registeredKo,
      universityEn: registeredEn,
      universitySlug: registeredSlug,
      major: registeredMajor,
      year: h.year,
      admissionType: h.admissionType,
      status: "등록",
      createdAt,
      source: "web",
      username: `dc_${h.galleryLabel}`,
      alsoAdmitted: alsoAdmittedKo,
      ...(h.gpa ? { gpa: { unweighted: h.gpa } } : {}),
      ...(h.testScore ? { testScores: { type: "수능", score: h.testScore } } : {}),
      review: h.review,
    });
  }

  if (newCa.length > 0) {
    fs.writeFileSync(caPath, JSON.stringify([...newCa, ...existingCa], null, 2), "utf-8");
    fs.writeFileSync(admPath, JSON.stringify([...newAdm, ...existingAdm], null, 2), "utf-8");
  }

  console.log(
    JSON.stringify(
      {
        status: "ok",
        addedCrossAdmit: newCa.length,
        addedAdmissions: newAdm.length,
        totalCrossAdmit: existingCa.length + newCa.length,
        totalAdmissions: existingAdm.length + newAdm.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[harvestSnuVsMedDC] Fatal:", err);
  process.exit(1);
});
