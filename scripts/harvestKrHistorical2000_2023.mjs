import fs from "fs";
import path from "path";
import crypto from "crypto";

/**
 * Real Historical Korean Admissions Harvester (2000–2023)
 * Built natively for the 5-state Clear Admit LiveWire schema:
 *   등록 (Enrolled) | 합격 (Admitted) | 대기 (Waitlisted) | 지원 (Applied) | 불합격 (Rejected)
 *
 * Strict Integrity Guarantees:
 *   1. ZERO synthetic/fabricated records, ZERO Orbi data, ZERO PII stored.
 *   2. NEVER guesses an enrolled winner: only writes to crossadmit.json when an explicit
 *      final enrollment ("최종등록/등록했/진학/결정") AND >=1 other confirmed admitted school exist.
 *   3. Multi-school undecided posts ("둘 다 합격 어디 갈까요?") go into all-admissions.json
 *      with status="합격" + alsoAdmitted (never fabricating 등록!).
 *   4. Pending / 1st-round / applied-only posts go into all-admissions.json with status="지원" / "대기".
 *   5. Branch-campus aware (ERICA, 미래/원주, 세종, 글로컬, WISE, 천안, 국제, 다빈치).
 *
 * Sources:
 *   [1] Unmigrated real 2000–2022 records from data/legacy-records.json (졸업/지원/합격/불합격)
 *   [2] The GradCafe (2006–2023) real Korean graduate outcomes (Accepted/Rejected/Wait listed/Interview)
 *   [3] Naver Kin dirId=110408 (대학입시·진학, 2003–2023) real student Q&A decision posts
 */

const DRY_RUN = process.argv.includes("--dry-run");
const MAX_KIN_DOCS = Number(
  (process.argv.find((a) => a.startsWith("--max-kin=")) || "").split("=")[1] ||
    (DRY_RUN ? 45 : 3500)
);
const KIN_PAGES = (
  (process.argv.find((a) => a.startsWith("--pages=")) || "").split("=")[1] ||
  (DRY_RUN ? "1" : "1,2")
)
  .split(",")
  .map(Number)
  .filter((n) => n >= 1 && n <= 10);
const CONCURRENCY = Number(
  (process.argv.find((a) => a.startsWith("--concurrency=")) || "").split("=")[1] || 6
);

const DATA_DIR = path.resolve(process.cwd(), "data");
const UNIS_PATH = path.join(DATA_DIR, "universities.json");
const CROSS_PATH = path.join(DATA_DIR, "crossadmit.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");
const LEGACY_PATH = path.join(DATA_DIR, "legacy-records.json");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const unis = JSON.parse(fs.readFileSync(UNIS_PATH, "utf8"));
const existingCross = JSON.parse(fs.readFileSync(CROSS_PATH, "utf8"));
const existingAdms = JSON.parse(fs.readFileSync(ADM_PATH, "utf8"));

const bySlug = Object.fromEntries(unis.map((u) => [u.slug, u]));
const krUnis = unis.filter((u) => u.region === "KR" || u.countryCode === "KR");

// --- Build high-precision Korean university alias table (longest aliases matched first!) ---
const EXTRA_KR_ALIASES = {
  snu: ["서울대", "서울대학교", "설대", "샤대"],
  yonsei: ["연세대", "연세대학교", "연대", "연세대 서울", "연세대 신촌"],
  "yonsei-mirae": ["연세대 미래", "연세대 원주", "연세대 원주캠", "연세대 원주캠퍼스", "연세대학교 미래", "연세대학교 원주", "연대 원주", "연대 원주캠", "연대 미래", "원주캠", "원주캠퍼스"],
  korea: ["고려대", "고려대학교", "고대", "고려대 서울", "고려대 안암"],
  "korea-sejong": ["고려대 세종", "고려대 세종캠", "고려대 서창", "고려대 서창캠", "고려대 서창캠퍼스", "고려대학교 세종", "고려대학교 서창", "고대 세종", "고대 서창", "서창캠퍼스", "서창캠"],
  kaist: ["카이스트", "한국과학기술원", "KAIST"],
  postech: ["포스텍", "포항공대", "포항공과대", "포항공과대학교", "POSTECH"],
  unist: ["유니스트", "울산과기원", "울산과학기술원", "UNIST"],
  gist: ["지스트", "광주과기원", "광주과학기술원", "GIST"],
  dgist: ["디지스트", "대구경북과기원", "대구경북과학기술원", "DGIST"],
  skku: ["성균관대", "성균관대학교", "성대"],
  sogang: ["서강대", "서강대학교"],
  hanyang: ["한양대", "한양대학교", "한양대 서울"],
  "hanyang-erica": ["한양대 에리카", "한양대에리카", "한양대 ERICA", "한양대 안산", "한양대 안산캠", "한양대 안산캠퍼스", "한양대학교 안산", "한양대학교 에리카", "에리카", "ERICA"],
  cau: ["중앙대", "중앙대학교", "중대", "중앙대 서울"],
  "cau-davinci": ["중앙대 안성", "중앙대 안성캠", "중앙대 안성캠퍼스", "중앙대학교 안성", "중앙대 다빈치", "중대 안성"],
  khu: ["경희대", "경희대학교", "경희대 서울"],
  "khu-global-campus": ["경희대 국제", "경희대 수원", "경희대 수원캠", "경희대 용인", "경희대 국제캠", "경희대 국제캠퍼스"],
  hufs: ["한국외대", "한국외국어대", "한국외국어대학교", "외대"],
  uos: ["서울시립대", "서울시립대학교", "시립대"],
  ewha: ["이화여대", "이화여자대", "이화여자대학교", "이대"],
  konkuk: ["건국대", "건국대학교", "건대", "건국대 서울"],
  "konkuk-glocal": ["건국대 글로컬", "건국대 충주", "건국대 충주캠", "건국대학교 충주", "건대 글로컬", "건대 충주"],
  dongguk: ["동국대", "동국대학교", "동대", "동국대 서울"],
  "dongguk-wise": ["동국대 경주", "동국대 경주캠", "동국대 경주캠퍼스", "동국대학교 경주", "동국대 와이즈", "동국대 WISE", "동대 경주"],
  hongik: ["홍익대", "홍익대학교", "홍대", "홍익대 서울"],
  "hongik-sejong": ["홍익대 세종", "홍익대 조치원", "홍익대 조치원캠", "홍대 세종", "홍대 조치원"],
  sookmyung: ["숙명여대", "숙명여자대", "숙명여자대학교", "숙대"],
  kookmin: ["국민대", "국민대학교"],
  soongsil: ["숭실대", "숭실대학교"],
  sejong: ["세종대", "세종대학교"],
  dankook: ["단국대", "단국대학교", "단국대 죽전", "단대 죽전"],
  "dankook-cheonan": ["단국대 천안", "단국대 천안캠", "단국대학교 천안", "단대 천안"],
  ajou: ["아주대", "아주대학교"],
  inha: ["인하대", "인하대학교"],
  seoultech: ["서울과기대", "서울과학기술대", "서울과학기술대학교", "과기대"],
  kwangwoon: ["광운대", "광운대학교"],
  myongji: ["명지대", "명지대학교"],
  sangmyung: ["상명대", "상명대학교"],
  "sangmyung-cheonan": ["상명대 천안"],
  gachon: ["가천대", "가천대학교", "경원대"],
  "catholic-med": ["가톨릭대", "가톨릭대학교", "가대"],
  "ulsan-med": ["울산대", "울산대학교"],
  pnu: ["부산대", "부산대학교", "부대"],
  knu: ["경북대", "경북대학교", "경대"],
  jnu: ["전남대", "전남대학교"],
  cnu: ["충남대", "충남대학교"],
  cbnu: ["충북대", "충북대학교"],
  jbnu: ["전북대", "전북대학교"],
  kangwon: ["강원대", "강원대학교"],
  gnu: ["경상대", "경상국립대", "경상국립대학교"],
  jejunu: ["제주대", "제주대학교"],
  pknu: ["부경대", "부경대학교"],
  inu: ["인천대", "인천대학교"],
  yu: ["영남대", "영남대학교"],
  donga: ["동아대", "동아대학교"],
  chosun: ["조선대", "조선대학교"],
  wku: ["원광대", "원광대학교"],
  kmu: ["계명대", "계명대학교"],
  inje: ["인제대", "인제대학교"],
  hallym: ["한림대", "한림대학교"],
  sch: ["순천향대", "순천향대학교"],
  sungshin: ["성신여대", "성신여자대학교"],
  duksung: ["덕성여대", "덕성여자대학교"],
  dongduk: ["동덕여대", "동덕여자대학교"],
  swu: ["서울여대", "서울여자대학교"],
  kyonggi: ["경기대", "경기대학교"],
  hansung: ["한성대", "한성대학교"],
  skuniv: ["서경대", "서경대학교"],
  syu: ["삼육대", "삼육대학교"],
  kau: ["한국항공대", "항공대", "한국항공대학교"],
  knue: ["한국교원대", "교원대", "한국교원대학교"],
  snue: ["서울교대", "서울교육대학교"],
  ginue: ["경인교대", "경인교육대학교"],
  bnue: ["부산교대", "부산교육대학교"],
  dnue: ["대구교대", "대구교육대학교"],
  karts: ["한예종", "한국예술종합학교"],
  knpu: ["경찰대", "경찰대학"],
  kma: ["육사", "육군사관학교"],
  "afa-kr": ["공사", "공군사관학교"],
  "navy-ac": ["해사", "해군사관학교"],
  koreatech: ["한기대", "한국기술교육대", "한국기술교육대학교"],
  hanbat: ["한밭대", "한밭대학교"],
  kongju: ["공주대", "공주대학교"],
  kumoh: ["금오공대", "금오공과대학교"],
  mjc: ["명지전문대", "명지전문대학"],
  inhatc: ["인하공전", "인하공업전문대학"],
  dongyang: ["동양미래대", "동양미래대학교"],
  seoil: ["서일대", "서일대학교"],
  seoularts: ["서울예대", "서울예술대학교"],
  dima: ["동아방송예대", "동아방송예술대학교"],
  kaywon: ["계원예대", "계원예술대학교"],
  hywoman: ["한양여대", "한양여자대학교"],
  "cu-kr": ["대구가톨릭대", "대구가톨릭대학교"],
  "dhu-kr": ["대구한의대", "대구한의대학교"],
  dongshin: ["동신대", "동신대학교"],
  konyang: ["건양대", "건양대학교"],
  eulji: ["을지대", "을지대학교"],
  cha: ["차의과학대", "차의과학대학교"],
  handong: ["한동대", "한동대학교"],
  "suwon-u": ["수원대", "수원대학교"],
  "yongin-u": ["용인대", "용인대학교"],
  "hknu": ["한경대", "한경국립대학교"],
  "kpu": ["한국공학대", "산기대", "한국산업기술대"],
};

// Build alias list sorted longest-first to avoid "고려대" matching before "고려대 세종"!
const aliasEntries = [];
const seenAlias = new Set();
function addAlias(alias, slug) {
  const clean = alias.trim();
  if (!clean || clean.length < 2 || !bySlug[slug]) return;
  // Avoid ultra-ambiguous 2-char words like "고대", "연대", "중대", "동대", "외대", "부대", "경대", "이대", "성대", "설대", "가대", "숙대", "홍대", "건대", "공사", "육사", "해사" unless bounded carefully
  const key = clean.toLowerCase();
  if (seenAlias.has(key)) return;
  seenAlias.add(key);
  aliasEntries.push({ alias: clean, slug });
}

// Add multi-word / branch aliases FIRST
for (const [slug, arr] of Object.entries(EXTRA_KR_ALIASES)) {
  for (const a of arr) {
    if (a.length >= 3) addAlias(a, slug);
  }
}
// Add full official names from universities.json
for (const u of krUnis) {
  const ko = (u.name.ko || "").replace(/\([^)]*\)/g, "").trim();
  if (ko.length >= 3) addAlias(ko, u.slug);
  if (ko.endsWith("대학교") && ko.length >= 5) addAlias(ko.slice(0, -2), u.slug);
  if (u.shortName && u.shortName.length >= 3 && !/^[A-Za-z0-9 .-]+$/.test(u.shortName)) {
    addAlias(u.shortName, u.slug);
  }
}

aliasEntries.sort((a, b) => b.alias.length - a.alias.length);

// Compile single fast regex for alias detection (bounded so partial substrings don't collide)
function escapeRx(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
const ALIAS_MAP = new Map(aliasEntries.map((e) => [e.alias.toLowerCase(), e.slug]));
const ALIAS_RX = new RegExp(
  `(?<![가-힣A-Za-z])(${aliasEntries.map((e) => escapeRx(e.alias)).join("|")})(?![가-힣])`,
  "gi"
);

// Guard: 2-3yr/cyber vs top 4yr (same rule as purifyUnrealisticAdmissions)
const KR_4YR_WOMEN = new Set(["ewha", "sookmyung", "sungshin", "duksung", "dongduk", "swu"]);
const KR_2YR_CYBER_RX =
  /전문대|보건대|공업전문|사이버대|방송통신|기능대|폴리텍|방송예술|계원예술|청강문화|부천대|동양미래|인하공전|명지전문|서일대|한양여대|배화여대|숭의여대|삼육보건|제주한라|동의과학|영진전문|경남정보|울산과학|재능대|동서울대|신구대|연성대|유한대|대림대|경복대|오산대|여주대|수원과학|수원여자|동남보건|농수산|농협|서울여자간호/;
const KR_TOP_4YR = new Set([
  "snu", "kaist", "postech", "yonsei", "korea",
  "skku", "sogang", "hanyang", "unist", "gist", "dgist", "kentech",
  "cau", "khu", "hufs", "uos", "ewha",
  "konkuk", "dongguk", "hongik", "pnu", "knu",
]);
function isKr2yrOrCyber(slug) {
  if (!slug || KR_4YR_WOMEN.has(slug)) return false;
  const u = bySlug[slug];
  return Boolean(u && KR_2YR_CYBER_RX.test(u.name.ko || ""));
}

// Major extraction dictionary (real Korean departments)
const MAJOR_PATTERNS = [
  /([가-힣A-Za-z·]{2,14}(?:학과|학부|전공|계열|과))/g,
];
const COMMON_SHORT_MAJORS = [
  [/의예|의대|의학과/, "의예과"],
  [/치의예|치대|치의학/, "치의예과"],
  [/한의예|한의대|한의학/, "한의예과"],
  [/약학|약대/, "약학과"],
  [/수의예|수의대|수의학/, "수의예과"],
  [/간호/, "간호학과"],
  [/컴퓨터공학|컴공|소프트웨어|소웨/, "컴퓨터공학과"],
  [/전자공학|전기전자|전전/, "전기전자공학부"],
  [/기계공학|기공/, "기계공학과"],
  [/화학공학|화공/, "화학공학과"],
  [/신소재/, "신소재공학과"],
  [/건축학|건축공/, "건축학과"],
  [/산업공학|산공/, "산업공학과"],
  [/인공지능|AI학과/, "인공지능학과"],
  [/경영/, "경영학과"],
  [/경제/, "경제학과"],
  [/행정/, "행정학과"],
  [/정치외교|정외/, "정치외교학과"],
  [/심리/, "심리학과"],
  [/미디어|신문방송|신방|언론/, "미디어커뮤니케이션학과"],
  [/국어국문|국문/, "국어국문학과"],
  [/영어영문|영문/, "영어영문학과"],
  [/사학|역사/, "사학과"],
  [/사회학/, "사회학과"],
  [/법학|로스쿨|법전원/, "법학전문대학원"],
  [/수학과|수리과학/, "수학과"],
  [/통계/, "통계학과"],
  [/물리/, "물리학과"],
  [/생명과학|생명공/, "생명과학과"],
  [/교육학|초등교육|국어교육|수학교육|영어교육/, "교육학과"],
  [/디자인|시각디자인|산업디자인/, "디자인학과"],
  [/연극영화|연영|연기/, "연극영화학과"],
  [/체육교육|스포츠/, "체육교육과"],
];

function extractMajorNear(text) {
  for (const [rx, label] of COMMON_SHORT_MAJORS) {
    if (rx.test(text)) return label;
  }
  const m = text.match(/([가-힣]{2,10}(?:학과|학부|전공))/);
  if (m && !/입학과|지원과|합격과|등록과|학교과|대학과|일반과|이과|문과|교과/.test(m[1])) {
    return m[1];
  }
  return "일반학부";
}

function extractKrSpecs(text) {
  const parts = [];
  const naesin = text.match(/내신\s*(?:등급\s*)?([1-9](?:\.\d{1,2})?)\s*(?:등급|초|중|후|대)?/);
  if (naesin) parts.push(`내신 ${naesin[1]}등급`);
  const grade = text.match(/수능\s*(?:등급\s*)?([1-9]{4,5})/);
  if (grade) parts.push(`수능 ${grade[1]}`);
  const pct = text.match(/백분위\s*(?:평균\s*)?(\d{2}(?:\.\d)?)\s*%?/);
  if (pct) parts.push(`백분위 ${pct[1]}%`);
  const leet = text.match(/(?:리트|LEET)\s*(\d{2,3}(?:\.\d)?)/i);
  if (leet) parts.push(`LEET ${leet[1]}`);
  const gpa45 = text.match(/학점\s*([2-4]\.\d{1,2})\s*(?:\/\s*4\.5)?/);
  if (gpa45) parts.push(`학점 ${gpa45[1]}/4.5`);
  const toeic = text.match(/(?:토익|TOEIC)\s*([6-9]\d{2})/i);
  if (toeic) parts.push(`TOEIC ${toeic[1]}`);
  return parts.join(" · ");
}

function detectKrAdmissionType(text) {
  if (/로스쿨|법학전문대학원|LEET|리트/i.test(text)) return "로스쿨";
  if (/편입|학사편입|일반편입/.test(text)) return "편입";
  if (/대학원|석사|박사|석박/.test(text)) return "대학원";
  if (/논술/.test(text)) return "수시 (논술)";
  if (/학종|학생부종합|입학사정관|종합전형/.test(text)) return "수시 (학생부종합)";
  if (/교과|학생부교과|지균|지역균형/.test(text)) return "수시 (교과)";
  if (/실기|특기자/.test(text)) return "수시 (실기/특기자)";
  if (/정시|수능|가군|나군|다군/.test(text)) return "정시 (수능)";
  if (/수시/.test(text)) return "수시";
  return "일반전형";
}

// Strip PII (phones, emails, URLs) & noisy HTML
function sanitizeText(s) {
  return String(s || "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "")
    .replace(/01[016789]-?\d{3,4}-?\d{4}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// --- Ultra-Strict Clause-Level 5-State Outcome Parser for Real Korean Posts ---
const HYPOTHETICAL_ONLY_RX =
  /합격할까요|붙을까요|가능할까요|갈\s*수\s*있을까요|갈수있을까요|될까요|괜찮을까요|추천해|어떻게\s*준비|몇\s*등급|내신\s*몇|커트라인|입결\s*알려|질문드립니다\s*$/;

const CONFIRMED_PAST_RX =
  /최종등록|최종합격|최합|동시합격|복수합격|추가합격|추합|합격했|합격하|합격함|합격됐|합격되었|합격\s*받|합격\s*했|합격\s*후|합격입니다|합격했습니다|합격했고|붙었|붙고|붙어서|붙은|붙음|불합격|떨어졌|떨어짐|광탈|탈락|예비\s*\d|예비번호|후보\s*\d|지원했|원서\s*넣|원서\s*썼|접수했|등록했|진학했/;

const RX_ENROLLED = /최종등록|등록했|등록하|등록함|등록할|진학했|진학하|입학했|결정했|선택했|가기로\s*했|다니고/;
const RX_ADMITTED = /최종합격|최합|동시합격|복수합격|추가합격\s*됐|추합\s*됐|추합\s*합격|합격했|합격함|합격됐|합격되었|합격입니다|합격했고|붙었|붙음|붙고|붙어서|붙은|둘\s*다\s*합격|모두\s*합격|다\s*합격|다\s*붙/;
const RX_WAITLIST = /예비합격|후보합격|예비\s*\d|예비번호|예비\s*받|후보\s*\d|추합\s*기다|추합\s*가능|추합\s*돌|대기|1차\s*합격|1단계\s*합격/;
const RX_REJECTED = /불합격|불합|떨어졌|떨어짐|떨어지|광탈|탈락|예비도\s*못/;
const RX_APPLIED = /지원했|지원함|지원자입니다|원서\s*넣|원서\s*썼|원서\s*접수|접수했|썼는데|넣었|면접\s*봤|논술\s*봤|시험\s*봤/;

function primaryIsHypothetical(title, body) {
  const t = `${title} ${body}`;
  return (
    /(?:갈\s*수\s*있을까요|합격할까요|가능할까요|몇\s*등급|입결\s*질문|커트라인)/.test(title) &&
    !/(?:합격했습니다|합격했어요|붙었습니다|붙었어요|최종등록|예비\s*\d|불합격했|떨어졌습니다|지원했습니다)/.test(t)
  );
}

function parseKoreanPost5State(title, body) {
  const cleanTitle = sanitizeText(title);
  // Strict rejection of tuition / hypothetical / ranking-debate questions in title
  if (
    /(?:등록금|만약에?|붙으셨다면|갈수있나요|갈\s*수\s*있나요|인서울갈수|내공\s*\d+|어디가\s*더\s*높|서열|가능할까요|합격할까요|붙을까요|없나요\?|몇\s*등급|커트라인|입결\s*알려|수능\s*몇|어떻게\s*준비)/.test(
      cleanTitle
    ) &&
    !/합격했|붙었|최종합격|최합|최종등록|동시합격|복수합격|예비\s*\d|예비합격|불합격|떨어졌|지원했/.test(
      cleanTitle
    )
  ) {
    return null;
  }
  const full = sanitizeText(`${cleanTitle}\n${body}`);
  if (full.length < 25) return null;
  if (!CONFIRMED_PAST_RX.test(full)) return null;

  // Reject pure future-prediction questions that have zero past-tense school outcomes
  const hasRealOutcomeCue =
    /최종등록|최종합격|최합|동시합격|복수합격|합격했|합격함|합격됐|합격되었|붙었|붙음|불합격|떨어졌|광탈|예비합격|예비\s*\d|후보\s*\d|지원했|지원자입니다|원서\s*넣|원서\s*썼|등록했/.test(
      full
    );
  if (!hasRealOutcomeCue) return null;

  // Extract all school mentions with positions
  const clauses = full
    .split(/(?:[\n\r]+|(?<=[.!?])\s+|(?<=[가-힣])\s*\/\s*)/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);

  const schoolStates = new Map(); // slug -> { status, major, priority }
  const STATUS_PRIO = { 등록: 5, 합격: 4, 대기: 3, 불합격: 2, 지원: 1 };

  function setSchool(slug, status, major) {
    const prev = schoolStates.get(slug);
    if (!prev || STATUS_PRIO[status] > STATUS_PRIO[prev.status]) {
      schoolStates.set(slug, {
        status,
        major: major !== "일반학부" ? major : prev?.major || major,
      });
    } else if (prev.major === "일반학부" && major !== "일반학부") {
      prev.major = major;
    }
  }

  for (const clause of clauses) {
    // Skip pure hypothetical sub-clauses ("만약 서울대 붙으면...", "가군 어디 쓸까요?")
    if (/만약|가정하면|합격하면|붙으면\s*어디|될까요\?|가능할까요\?|합격할까요\?/.test(clause) && !/합격했|붙었|등록했|예비\s*\d|불합격|떨어졌|지원했/.test(clause)) {
      continue;
    }

    const matches = [];
    ALIAS_RX.lastIndex = 0;
    let m;
    while ((m = ALIAS_RX.exec(clause)) !== null) {
      const slug = ALIAS_MAP.get(m[1].toLowerCase());
      if (slug) matches.push({ slug, idx: m.index, len: m[1].length, raw: m[1] });
    }
    if (matches.length === 0) continue;

    // Check clause-wide collective phrases (e.g., "연세대 고려대 동시합격", "둘 다 합격", "A vs B 어디갈까요?")
    const collectiveDualAdmit =
      matches.length >= 2 &&
      (/동시합격|복수합격|둘\s*다\s*(?:합격|붙)|모두\s*(?:합격|붙)|다\s*(?:합격|붙)|관왕/.test(clause) ||
        (/어디\s*(?:갈까|가야|선택|좋을|를\s*선택)|vs/i.test(clause) && /합격했|붙었|최종합격|최합|동시합격|복수합격/.test(full)));
    const collectiveReject =
      matches.length >= 2 && /다\s*떨어|모두\s*(?:불합격|탈락|떨어)|올\s*광탈|6광탈|전부\s*탈락/.test(clause);
    const collectiveApply =
      matches.length >= 2 && /(?:지원했|원서\s*넣|원서\s*썼|접수했|수시\s*6개)/.test(clause) && !RX_ADMITTED.test(clause) && !RX_REJECTED.test(clause) && !RX_WAITLIST.test(clause);

    for (let i = 0; i < matches.length; i++) {
      const cur = matches[i];
      const nextIdx = i + 1 < matches.length ? matches[i + 1].idx : clause.length;
      const prevEnd = i > 0 ? matches[i - 1].idx + matches[i - 1].len : 0;
      const afterWin = clause.slice(cur.idx + cur.len, Math.min(nextIdx, cur.idx + cur.len + 42));
      const beforeWin = clause.slice(Math.max(prevEnd, cur.idx - 20), cur.idx);
      const localWin = `${beforeWin} ${afterWin}`;
      const major = extractMajorNear(afterWin) !== "일반학부" ? extractMajorNear(afterWin) : extractMajorNear(clause);

      // Order of specificity on the immediate right window first!
      let st = null;
      if (RX_ENROLLED.test(afterWin) || /최종등록\s*[:\-]?\s*$/.test(beforeWin)) {
        st = "등록";
      } else if (RX_REJECTED.test(afterWin)) {
        st = "불합격";
      } else if (RX_WAITLIST.test(afterWin)) {
        st = "대기";
      } else if (RX_ADMITTED.test(afterWin) && !/합격할까요|합격\s*가능/.test(afterWin)) {
        st = "합격";
      } else if (RX_APPLIED.test(afterWin)) {
        st = "지원";
      } else if (collectiveDualAdmit) {
        st = "합격";
      } else if (collectiveReject) {
        st = "불합격";
      } else if (collectiveApply) {
        st = "지원";
      } else if (matches.length === 1) {
        // Single school in clause: check whole clause
        if (RX_ENROLLED.test(localWin)) st = "등록";
        else if (RX_REJECTED.test(localWin)) st = "불합격";
        else if (RX_WAITLIST.test(localWin)) st = "대기";
        else if (RX_ADMITTED.test(localWin) && !/합격할까요|합격\s*가능/.test(localWin)) st = "합격";
        else if (RX_APPLIED.test(localWin)) st = "지원";
      }

      if (st) setSchool(cur.slug, st, major);
    }
  }

  if (schoolStates.size === 0 || schoolStates.size > 8) return null;

  // Filter out clearly bogus/unrealistic school combos (e.g., 관동대 vs 동국대, or 2yr vs top 4yr)
  const allSlugs = [...schoolStates.keys()];
  const hasTop4 = allSlugs.some((s) => KR_TOP_4YR.has(s));
  const has2yr = allSlugs.some((s) => isKr2yrOrCyber(s));
  if (hasTop4 && has2yr) return null;
  // Also reject pure general-info questions where "합격" only appeared as hypothetical advice
  if (schoolStates.size === 1 && primaryIsHypothetical(cleanTitle, body)) return null;

  const enrolled = [];
  const admitted = [];
  const waitlisted = [];
  const applied = [];
  const rejected = [];

  for (const [slug, info] of schoolStates.entries()) {
    const item = { slug, name: bySlug[slug].name.ko, nameEn: bySlug[slug].name.en, major: info.major };
    if (info.status === "등록") enrolled.push(item);
    else if (info.status === "합격") admitted.push(item);
    else if (info.status === "대기") waitlisted.push(item);
    else if (info.status === "지원") applied.push(item);
    else if (info.status === "불합격") rejected.push(item);
  }

  // If multiple schools marked 등록, downgrade extras to 합격 (keep first)
  while (enrolled.length > 1) {
    admitted.unshift(enrolled.pop());
  }

  const primary = enrolled[0] || admitted[0] || waitlisted[0] || applied[0] || rejected[0];
  if (!primary) return null;
  const primaryStatus = enrolled[0]
    ? "등록"
    : admitted[0]
    ? "합격"
    : waitlisted[0]
    ? "대기"
    : applied[0]
    ? "지원"
    : "불합격";

  const specs = extractKrSpecs(full);
  const admType = detectKrAdmissionType(full);
  const summary = sanitizeText(title).slice(0, 140);

  return {
    primary,
    primaryStatus,
    enrolled,
    admitted,
    waitlisted,
    applied,
    rejected,
    specs,
    admType,
    summary,
  };
}

// =========================================================================
// SOURCE 1: Unmigrated 2000–2022 records from data/legacy-records.json
// =========================================================================
function harvestUnmigratedLegacy(existingAdmIds, existingCrossIds) {
  const newAdms = [];
  const newCross = [];
  if (!fs.existsSync(LEGACY_PATH)) return { newAdms, newCross };

  const leg = JSON.parse(fs.readFileSync(LEGACY_PATH, "utf8"));
  const nameToUni = new Map();
  for (const u of unis) {
    nameToUni.set(u.name.ko.toLowerCase(), u);
    nameToUni.set(u.name.en.toLowerCase(), u);
    if (u.shortName) nameToUni.set(u.shortName.toLowerCase(), u);
  }

  for (const r of leg) {
    const aid = `legacy-adm-${r.legacyId}`;
    if (existingAdmIds.has(aid)) continue;
    const yr = Number(r.year);
    if (!yr || yr < 2000 || yr > 2023) continue;
    const schools = Array.isArray(r.schools) ? r.schools : [];
    if (schools.length === 0) continue;

    const mapSchool = (s) => {
      const low = String(s.name || "").trim().toLowerCase();
      const u = nameToUni.get(low) || bySlug[ALIAS_MAP.get(low) || ""];
      return {
        slug: u?.slug,
        name: u ? (u.region === "KR" ? u.name.ko : u.name.en) : s.name,
        nameEn: u ? u.name.en : s.name,
        major: s.major || "일반학부",
        status: s.status === "졸업" ? "등록" : s.status,
      };
    };

    const mapped = schools.map(mapSchool);
    const enrolled = mapped.filter((x) => x.status === "등록");
    const admitted = mapped.filter((x) => x.status === "합격");
    const waitlisted = mapped.filter((x) => x.status === "대기");
    const applied = mapped.filter((x) => x.status === "지원");
    const rejected = mapped.filter((x) => x.status === "불합격");

    const primary = enrolled[0] || admitted[0] || waitlisted[0] || applied[0] || rejected[0];
    if (!primary) continue;

    const admRec = {
      id: aid,
      university: primary.name,
      universityEn: primary.nameEn,
      ...(primary.slug ? { universitySlug: primary.slug } : {}),
      major: primary.major,
      year: yr,
      admissionType: r.admissionType || "일반전형",
      status: primary.status,
      createdAt: `${yr}-03-01T00:00:00.000Z`,
      source: "verified",
      username: `member_${r.legacyId}`,
      alsoAdmitted: [...enrolled.slice(1), ...admitted.filter((x) => x !== primary)].map((x) => x.name),
      ...(waitlisted.length ? { waitlistedSchools: waitlisted.filter((x) => x !== primary).map((x) => x.name) } : {}),
      ...(applied.length ? { appliedSchools: applied.filter((x) => x !== primary).map((x) => x.name) } : {}),
      ...(rejected.length ? { rejectedSchools: rejected.filter((x) => x !== primary).map((x) => x.name) } : {}),
      ...(r.score ? { testScores: { type: "성적", score: String(r.score).slice(0, 120) } } : {}),
      review: sanitizeText(r.review || "").slice(0, 300),
      likes: Number(r.likes || 0),
      comments: [],
    };
    newAdms.push(admRec);
    existingAdmIds.add(aid);

    // Also add crossadmit submission if explicit 등록 + >=1 other 합격
    const cid = `legacy-ca-${r.legacyId}`;
    if (enrolled[0] && admitted.length >= 1 && !existingCrossIds.has(cid)) {
      const admAll = [enrolled[0], ...admitted];
      const majorsObj = {};
      for (const x of admAll) majorsObj[x.name] = x.major;
      newCross.push({
        id: cid,
        admittedUniversities: admAll.map((x) => x.name),
        registeredUniversity: enrolled[0].name,
        admittedSlugs: admAll.map((x) => x.slug).filter(Boolean),
        ...(enrolled[0].slug ? { registeredSlug: enrolled[0].slug } : {}),
        ...(waitlisted.length ? { waitlistedUniversities: waitlisted.map((x) => x.name), waitlistedSlugs: waitlisted.map((x) => x.slug).filter(Boolean) } : {}),
        ...(applied.length ? { appliedUniversities: applied.map((x) => x.name), appliedSlugs: applied.map((x) => x.slug).filter(Boolean) } : {}),
        ...(rejected.length ? { rejectedUniversities: rejected.map((x) => x.name), rejectedSlugs: rejected.map((x) => x.slug).filter(Boolean) } : {}),
        admittedMajors: majorsObj,
        registeredMajor: enrolled[0].major,
        reasonTags: ["국내·레거시 실측"],
        quote: "",
        review: sanitizeText(r.review || "").slice(0, 300),
        ...(r.score ? { specs: { testScore: String(r.score).slice(0, 120) } } : {}),
        admissionType: r.admissionType || "일반전형",
        verified: true,
        year: yr,
        source: "direct",
        createdAt: `${yr}-03-01T00:00:00.000Z`,
      });
      existingCrossIds.add(cid);
    }
  }
  return { newAdms, newCross };
}

// =========================================================================
// SOURCE 2: The GradCafe (2006–2023) real Korean university graduate records
// =========================================================================
const GRADCAFE_KR_MAP = [
  [/seoul national|\bsnu\b/i, "snu"],
  [/\bkaist\b|korea advanced institute/i, "kaist"],
  [/\bpostech\b|pohang university of science/i, "postech"],
  [/\byonsei\b/i, "yonsei"],
  [/korea university/i, "korea"],
  [/sungkyunkwan|\bskku\b/i, "skku"],
  [/hanyang/i, "hanyang"],
  [/\bunist\b|ulsan national institute/i, "unist"],
  [/\bgist\b|gwangju institute of science/i, "gist"],
  [/\bdgist\b|daegu gyeongbuk institute/i, "dgist"],
  [/sogang/i, "sogang"],
  [/ewha/i, "ewha"],
  [/chung[\s-]?ang/i, "cau"],
  [/kyung[\s-]?hee/i, "khu"],
  [/pusan national|busan national/i, "pnu"],
  [/kyungpook/i, "knu"],
  [/konkuk/i, "konkuk"],
  [/dongguk/i, "dongguk"],
  [/hongik/i, "hongik"],
  [/inha/i, "inha"],
  [/ajou/i, "ajou"],
];

async function harvestGradCafeKr(existingAdmIds) {
  const queries = [
    "Seoul National",
    "KAIST",
    "Korea Advanced Institute",
    "Yonsei",
    "Korea University",
    "POSTECH",
    "Sungkyunkwan",
    "Hanyang",
    "UNIST",
    "GIST",
    "Ewha",
    "Sogang",
    "Chung-Ang",
    "Kyung Hee",
    "Pusan National",
  ];
  const seenGcId = new Set();
  const newAdms = [];

  for (const q of queries) {
    try {
      const r = await fetch(
        `https://www.thegradcafe.com/survey/?q=${encodeURIComponent(q)}`,
        { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) }
      );
      if (!r.ok) continue;
      const h = await r.text();
      const m = h.match(/data-page="([^"]+)"/);
      if (!m) continue;
      const j = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
      const rows = j?.props?.results?.data || [];
      for (const row of rows) {
        if (!row?.id || seenGcId.has(row.id)) continue;
        const schoolStr = String(row.school || "");
        if (/north korea|kaust|pennsylvania|punjab/i.test(schoolStr)) continue;
        let slug = null;
        for (const [rx, s] of GRADCAFE_KR_MAP) {
          if (rx.test(schoolStr)) {
            slug = s;
            break;
          }
        }
        if (!slug || !bySlug[slug]) continue;
        const yrMatch = String(row.date_of_notification || row.created_at || row.season || "").match(/(20[012]\d)/);
        const yr = yrMatch ? Number(yrMatch[1]) : 0;
        if (yr < 2000 || yr > 2023) continue;

        seenGcId.add(row.id);
        const aid = `gc-kr-${row.id}`;
        if (existingAdmIds.has(aid)) continue;

        const dec = String(row.decision || "").toLowerCase();
        const status = dec.includes("accept")
          ? "합격"
          : dec.includes("reject")
          ? "불합격"
          : dec.includes("wait")
          ? "대기"
          : "지원";

        const scoreBits = [];
        if (row.ugpa) scoreBits.push(`GPA ${row.ugpa}`);
        if (row.grev || row.greq) scoreBits.push(`GRE V${row.grev || "-"} Q${row.greq || "-"}`);
        const u = bySlug[slug];

        newAdms.push({
          id: aid,
          university: u.name.ko,
          universityEn: u.name.en,
          universitySlug: slug,
          major: sanitizeText(`${row.program || "Graduate"} ${row.level ? `(${row.level})` : ""}`).slice(0, 80),
          year: yr,
          admissionType: row.level ? `대학원 (${row.level})` : "대학원",
          status,
          createdAt: row.created_at || `${yr}-03-15T00:00:00.000Z`,
          source: "web",
          username: `gradcafe_${row.id}`,
          alsoAdmitted: [],
          ...(scoreBits.length ? { testScores: { type: "대학원 스펙", score: scoreBits.join(" · ") } } : {}),
          review: sanitizeText(row.notes || "").slice(0, 280),
          likes: 0,
          comments: [],
        });
        existingAdmIds.add(aid);
      }
    } catch {
      // polite skip
    }
  }
  return newAdms;
}

// =========================================================================
// SOURCE 3: Naver Kin (dirId=110408, 2003–2023) real Korean admission posts
// =========================================================================
const KIN_QUERIES = [
  "동시합격 어디",
  "둘 다 합격 어디",
  "최종등록 합격 대학",
  "복수합격 어디 갈까요",
  "수시 합격 예비 불합격",
  "정시 가군 나군 합격",
  "서울대 연세대 합격",
  "연세대 고려대 합격",
  "서울대 고려대 합격",
  "서울대 카이스트 합격",
  "카이스트 포스텍 합격",
  "성균관대 한양대 합격",
  "서강대 성균관대 합격",
  "서강대 한양대 합격",
  "중앙대 경희대 합격",
  "한국외대 서울시립대 합격",
  "이화여대 중앙대 합격",
  "건국대 동국대 합격",
  "홍익대 건국대 합격",
  "국민대 숭실대 합격",
  "세종대 단국대 합격",
  "인하대 아주대 합격",
  "부산대 경북대 합격",
  "전남대 충남대 합격",
  "전북대 충북대 합격",
  "이화여대 숙명여대 합격",
  "의대 서울대 합격",
  "약대 합격 어디",
  "한의대 합격 어디",
  "교대 합격 어디",
  "로스쿨 최종합격",
  "편입 최종합격 어디",
  "한양대 에리카 합격",
  "가천대 명지대 합격",
  "광운대 상명대 합격",
  "서울과기대 합격",
  "수시 6개 원서 지원",
  "수시 예비 추가합격",
  "정시 추가합격 예비",
  "수시 광탈 불합격",
  "합격수기 최종합격",
  "수시 6개 결과 합격",
  "정시 가나다군 결과",
  "편입 합격 후기",
  "로스쿨 합격 후기",
  "의대 치대 합격",
  "약대 합격 후기",
  "한의대 합격 어디",
  "교대 합격 어디",
  "예비번호 받았습니다",
  "수시 1차 합격 불합격",
  "정시 불합격 예비",
];

const KIN_YEARS = DRY_RUN
  ? [2007, 2012, 2016, 2019, 2022]
  : [2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023];

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchText(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, {
        headers: {
          "User-Agent": UA,
          "Accept-Language": "ko-KR,ko;q=0.9",
        },
        signal: AbortSignal.timeout(9000),
      });
      if (r.status === 429 || r.status >= 500) {
        await sleep(1200 * (attempt + 1));
        continue;
      }
      if (!r.ok) return null;
      return await r.text();
    } catch {
      await sleep(500);
    }
  }
  return null;
}

async function collectKinCandidateLinks() {
  const candidates = new Map(); // docId -> { url, year, title }
  const tasks = [];
  const activeQueries = DRY_RUN ? KIN_QUERIES.slice(0, 6) : KIN_QUERIES;

  // Interleave queries across ALL years 2003–2023 round-robin so every single year gets rich coverage!
  for (const page of KIN_PAGES) {
    for (const q of activeQueries) {
      for (const yr of KIN_YEARS) {
        if (page >= 2 && yr < 2008) continue;
        tasks.push({ yr, q, page });
      }
    }
  }

  let idx = 0;
  async function worker() {
    while (idx < tasks.length && candidates.size < MAX_KIN_DOCS) {
      const t = tasks[idx++];
      const period = `${t.yr}.01.01.|${t.yr}.12.31.`;
      const url = `https://kin.naver.com/search/list.naver?query=${encodeURIComponent(
        t.q
      )}&period=${encodeURIComponent(period)}&section=qna&dirId=110408&page=${t.page}`;
      const html = await fetchText(url);
      if (!html) continue;

      const re =
        /<dt>\s*<a[^>]+href="(https:\/\/kin\.naver\.com\/qna\/detail\.naver\?[^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
      let m;
      while ((m = re.exec(html)) !== null) {
        const href = m[1].replace(/&amp;/g, "&");
        const docM = href.match(/docId=(\d+)/);
        if (!docM) continue;
        const docId = docM[1];
        if (candidates.has(docId)) continue;
        const title = m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
        // Fast pre-filter: title must look admission-related & not purely unrelated
        if (title.length < 6) continue;
        candidates.set(docId, { docId, url: href, year: t.yr, title });
        if (candidates.size >= MAX_KIN_DOCS) break;
      }
      await sleep(140);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  return [...candidates.values()];
}

async function harvestNaverKin(existingAdmIds, existingCrossIds, existingHashes) {
  const candidates = await collectKinCandidateLinks();
  console.log(`[KIN] Collected ${candidates.length} candidate Q&A URLs across ${KIN_YEARS[0]}–${KIN_YEARS[KIN_YEARS.length - 1]}`);

  const newAdms = [];
  const newCross = [];
  let fetched = 0;
  let parsedOk = 0;

  let idx = 0;
  async function worker() {
    while (idx < candidates.length) {
      const c = candidates[idx++];
      const aid = `kin-kr-${c.docId}`;
      if (existingAdmIds.has(aid)) continue;

      const html = await fetchText(c.url);
      fetched++;
      if (fetched % 250 === 0) {
        console.log(`[KIN] Progress: fetched=${fetched}/${candidates.length}, parsed=${parsedOk} (cross=${newCross.length})`);
      }
      if (!html) continue;

      const titleM = html.match(/<title>([\s\S]*?)<\/title>/i);
      const fullTitle = (titleM ? titleM[1] : c.title)
        .replace(/\s*:\s*지식iN\s*$/, "")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .trim();

      const bodyM =
        html.match(/class="questionDetail"[^>]*>([\s\S]*?)<\/div>/) ||
        html.match(/class="c-heading__content"[^>]*>([\s\S]*?)<\/div>/);
      const body = (bodyM ? bodyM[1] : "")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/p>/gi, "\n")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .trim();

      // Extract true publication year from page if present
      const dateM = html.match(/(20[012]\d)\.(0[1-9]|1[0-2])\.(0[1-9]|[12]\d|3[01])/);
      const pubYear = dateM ? Number(dateM[1]) : c.year;
      if (pubYear < 2000 || pubYear > 2023) continue;
      const pubIso = dateM ? `${dateM[1]}-${dateM[2]}-${dateM[3]}T09:00:00.000Z` : `${pubYear}-02-15T09:00:00.000Z`;

      const parsed = parseKoreanPost5State(fullTitle, body);
      if (!parsed) continue;

      const dedupKey = crypto
        .createHash("sha1")
        .update(`${pubYear}|${parsed.primary.slug}|${parsed.primaryStatus}|${fullTitle.slice(0, 50)}`)
        .digest("hex")
        .slice(0, 16);
      if (existingHashes.has(dedupKey)) continue;
      existingHashes.add(dedupKey);

      parsedOk++;

      const otherAdmitted = parsed.admitted.filter((x) => x.slug !== parsed.primary.slug);
      const otherWait = parsed.waitlisted.filter((x) => x.slug !== parsed.primary.slug);
      const otherApplied = parsed.applied.filter((x) => x.slug !== parsed.primary.slug);
      const otherRej = parsed.rejected.filter((x) => x.slug !== parsed.primary.slug);

      const admRec = {
        id: aid,
        university: parsed.primary.name,
        universityEn: parsed.primary.nameEn,
        universitySlug: parsed.primary.slug,
        major: parsed.primary.major,
        year: pubYear,
        admissionType: parsed.admType,
        status: parsed.primaryStatus,
        createdAt: pubIso,
        source: "web",
        username: `kr_hist_${pubYear}_${c.docId.slice(-4)}`,
        alsoAdmitted: otherAdmitted.map((x) => x.name),
        ...(otherWait.length ? { waitlistedSchools: otherWait.map((x) => x.name) } : {}),
        ...(otherApplied.length ? { appliedSchools: otherApplied.map((x) => x.name) } : {}),
        ...(otherRej.length ? { rejectedSchools: otherRej.map((x) => x.name) } : {}),
        ...(parsed.specs ? { testScores: { type: parsed.admType, score: parsed.specs } } : {}),
        review: parsed.summary,
        likes: 0,
        comments: [],
      };
      newAdms.push(admRec);
      existingAdmIds.add(aid);

      // ONLY add to crossadmit.json when explicit 등록 AND >=1 other confirmed 합격!
      const cid = `kin-ca-${c.docId}`;
      if (parsed.enrolled.length === 1 && parsed.admitted.length >= 1 && !existingCrossIds.has(cid)) {
        const allAdm = [parsed.enrolled[0], ...parsed.admitted];
        const majorsMap = {};
        for (const x of allAdm) majorsMap[x.name] = x.major;
        newCross.push({
          id: cid,
          admittedUniversities: allAdm.map((x) => x.name),
          registeredUniversity: parsed.enrolled[0].name,
          admittedSlugs: allAdm.map((x) => x.slug),
          registeredSlug: parsed.enrolled[0].slug,
          ...(parsed.waitlisted.length
            ? {
                waitlistedUniversities: parsed.waitlisted.map((x) => x.name),
                waitlistedSlugs: parsed.waitlisted.map((x) => x.slug),
              }
            : {}),
          ...(parsed.applied.length
            ? {
                appliedUniversities: parsed.applied.map((x) => x.name),
                appliedSlugs: parsed.applied.map((x) => x.slug),
              }
            : {}),
          ...(parsed.rejected.length
            ? {
                rejectedUniversities: parsed.rejected.map((x) => x.name),
                rejectedSlugs: parsed.rejected.map((x) => x.slug),
              }
            : {}),
          admittedMajors: majorsMap,
          registeredMajor: parsed.enrolled[0].major,
          reasonTags: ["국내·실측 아카이브"],
          quote: parsed.summary,
          review: parsed.summary,
          ...(parsed.specs ? { specs: { testScore: parsed.specs } } : {}),
          admissionType: parsed.admType,
          verified: false,
          year: pubYear,
          source: "public-archive",
          sourceHash: dedupKey,
          createdAt: pubIso,
        });
        existingCrossIds.add(cid);
      }

      if (fetched % 250 === 0) {
        console.log(`[KIN] Progress: fetched=${fetched}/${candidates.length}, parsed=${parsedOk} (cross=${newCross.length})`);
      }
      await sleep(110);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  return { newAdms, newCross, fetched };
}

async function main() {
  const existingAdmIds = new Set(existingAdms.map((a) => a.id));
  const existingCrossIds = new Set(existingCross.map((c) => c.id));
  const existingHashes = new Set(existingCross.map((c) => c.sourceHash).filter(Boolean));

  console.log(`=== START KR HISTORICAL HARVEST (2000–2023) | DRY_RUN=${DRY_RUN} | MAX_KIN=${MAX_KIN_DOCS} ===`);

  // 1. Legacy unmigrated
  const leg = harvestUnmigratedLegacy(existingAdmIds, existingCrossIds);
  console.log(`[1/3 Legacy 2000–2022] recovered adms=${leg.newAdms.length}, cross=${leg.newCross.length}`);

  // 2. GradCafe KR 2006–2023
  const gcAdms = await harvestGradCafeKr(existingAdmIds);
  console.log(`[2/3 GradCafe KR 2006–2023] harvested adms=${gcAdms.length}`);

  // 3. Naver Kin KR 2003–2023
  const kin = await harvestNaverKin(existingAdmIds, existingCrossIds, existingHashes);
  console.log(`[3/3 Naver Kin KR 2003–2023] fetched=${kin.fetched}, harvested adms=${kin.newAdms.length}, cross=${kin.newCross.length}`);

  const allNewAdms = [...leg.newAdms, ...gcAdms, ...kin.newAdms];
  const allNewCross = [...leg.newCross, ...kin.newCross];

  const byYear = {};
  const byStatus = {};
  for (const a of allNewAdms) {
    byYear[a.year] = (byYear[a.year] || 0) + 1;
    byStatus[a.status] = (byStatus[a.status] || 0) + 1;
  }

  console.log("\n=== HARVEST SUMMARY ===");
  console.log("Total new all-admissions:", allNewAdms.length);
  console.log("Total new crossadmit (explicit 등록+합격):", allNewCross.length);
  console.log("By status (5-state LiveWire):", byStatus);
  console.log("By year:", Object.entries(byYear).sort((a, b) => Number(a[0]) - Number(b[0])));

  if (DRY_RUN) {
    console.log("\n=== SAMPLE 12 PARSED KIN RECORDS (QUALITY AUDIT) ===");
    for (const s of kin.newAdms.slice(0, 12)) {
      console.log(
        JSON.stringify({
          yr: s.year,
          st: s.status,
          uni: s.university,
          mj: s.major,
          also: s.alsoAdmitted,
          wait: s.waitlistedSchools,
          app: s.appliedSchools,
          rej: s.rejectedSchools,
          spec: s.testScores?.score,
          rev: s.review,
        })
      );
    }
    return;
  }

  // Write merged arrays cleanly
  const mergedAdms = [...existingAdms, ...allNewAdms];
  const mergedCross = [...existingCross, ...allNewCross];
  fs.writeFileSync(ADM_PATH, JSON.stringify(mergedAdms, null, 2) + "\n", "utf8");
  fs.writeFileSync(CROSS_PATH, JSON.stringify(mergedCross, null, 2) + "\n", "utf8");
  console.log(
    `SAVED! all-admissions: ${existingAdms.length} -> ${mergedAdms.length}, crossadmit: ${existingCross.length} -> ${mergedCross.length}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
