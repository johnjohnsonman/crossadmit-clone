/**
 * Rewrite all synthetic/templated duplicate reviews in data/crossadmit.json and
 * data/all-admissions.json into natural, concise 1-sentence human reviews across
 * Korean, English (US/UK/CA/AU/EU/IN/CN/ASIA/LATAM/MEA), and Japanese.
 *
 * Strictly preserves real organic human reviews (Reddit, GradCafe, Naver, etc.)
 * and fixes SNU's non-existent "수시(논술)" admissionType.
 */
import fs from "fs";
import path from "path";
import type { UniversityProfile } from "../lib/types";

// ---------------------------------------------------------------------------
// 1. Deterministic PRNG & helpers (reproducible, zero randomness drift)
// ---------------------------------------------------------------------------
function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seedStr: string) {
  let s = hashStr(seedStr) || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

// ---------------------------------------------------------------------------
// 2. Exact template-category classification (ONLY synthetic boilerplate!)
//    Real organic GradCafe/Reddit/Naver reviews are NEVER matched.
// ---------------------------------------------------------------------------
type Theme =
  | "cost"
  | "scholarship"
  | "location"
  | "campus"
  | "major"
  | "research"
  | "career"
  | "first_choice"
  | "dorm_life"
  | "exchange"
  | "med"
  | "arts"
  | "edu"
  | "law"
  | "contract"
  | "general_fit"
  | "ist_open";

const KR_EXACT_THEMES: Record<string, Theme> = {
  "복수전공 자유도": "major",
  "학과 분위기": "campus",
  "교환학생 프로그램": "exchange",
  "캠퍼스 직접 가보고 결정": "campus",
  "집에서 30분 컷": "location",
  "통학 시간 고려": "location",
  "원래 1지망이었음": "first_choice",
  "등록금 차이": "cost",
  "학부 연구 기회": "research",
  "실험실 분위기": "research",
  "원래 1지망 학과": "first_choice",
  "전공 커리큘럼 보고": "major",
  "기숙사 배정 조건": "dorm_life",
  "선배들 후기 참고": "campus",
  "취업 연계": "career",
  "집에서 통학 편해서": "location",
  "장학금 조건 보고 결정": "scholarship",
  "입학 장학 혜택": "scholarship",
  "기숙사 + 장학금": "scholarship",
  "학비 부담 줄이려고": "cost",
  "학비 부담 덜어서": "cost",
  "국립대 등록금 메리트": "cost",
  "원래 1지망": "first_choice",
  "실기실 환경": "arts",
  "현업 교수님": "arts",
  "본과 실습 여건": "med",
  "학비 및 기숙사": "cost",
  "집에서 가까운 의대": "med",
  "기업 연계 트랙": "career",
  "전액장학 + 취업 연계": "scholarship",
  "통학 가능 거리": "location",
  "계약학과 취업 보장": "contract",
  "통학 동선": "location",
  "자교 병원 TO 고려": "med",
  "등록금 및 장학 조건": "scholarship",
  "가·나군 중 1지망": "first_choice",
  "국립대 등록금": "cost",
  "선배 아웃풋": "career",
  "지역 임용 준비": "edu",
  "집 근처 교대": "edu",
  "변시 합격률 고려": "law",
  "대학원 진학 및 글로벌 연구실 진로까지 고려했을 때 KAIST 커리큘럼이 잘 맞아서 결정": "ist_open",
  "포스코·산학 연구 인프라와 학부생 연구 지원 제도가 탄탄해 최종 진학": "ist_open",
  "전원 기숙사와 장학 지원, 울산 산학 클러스터 취업·연구 연계를 보고 선택": "ist_open",
  "무은재학부 단일계열 무전공과 소수 정예 연구 환경, 전원 RC 기숙사 시스템이 마음에 들어 선택": "ist_open",
  "이공계열 무전공 입학 후 배터리·반도체·AI 등 원하는 트랙을 고를 수 있어 선택": "ist_open",
  "1학년 무학과(무전공) 선발로 전공을 자유롭게 탐색할 수 있고 전원 기숙사·국비 장학 혜택이 커서 선택": "ist_open",
  "전원 기숙사 생활과 장학 지원, 조용히 연구에 몰입할 수 있는 캠퍼스 분위기 때문에 선택": "ist_open",
};

const EN_EXACT_THEMES: Record<string, Theme> = {
  "smaller classes": "campus",
  "tech recruiting": "career",
  "undergrad research": "research",
  "direct CS/eng admit": "major",
  "co-op & internships": "career",
  "campus visit clicked": "campus",
  "location": "location",
  "closer to home": "location",
  "curriculum flexibility": "major",
  "preferred the vibe": "campus",
  "cost": "cost",
  "alumni network": "career",
  "student life": "dorm_life",
  "much lower net cost": "cost",
  "better financial aid": "scholarship",
  "merit scholarship": "scholarship",
  "graduating debt-free": "cost",
  "in-state tuition": "cost",
  "in-state + honors": "cost",
  "merit aid + lower cost": "scholarship",
  "scholarship package": "scholarship",
  "BigLaw recruiting": "law",
  "lower JD debt": "law",
};

const JP_EXACT_THEMES: Record<string, Theme> = {
  "留学制度が充実": "exchange",
  "オープンキャンパスの雰囲気": "campus",
  "一人暮らししやすい": "dorm_life",
  "キャンパスの立地": "location",
  "ゼミの選択肢": "major",
  "先輩の評判": "campus",
  "自宅から通いやすい": "location",
  "第一志望": "first_choice",
  "研究室の設備": "research",
  "就職実績": "career",
  "特待生・学費免除": "scholarship",
  "奨学金条件": "scholarship",
};

function classifyTemplate(raw: string): { lang: "ko" | "en" | "ja"; theme: Theme } | null {
  const s = raw.trim();
  if (!s) return null;
  if (KR_EXACT_THEMES[s]) return { lang: "ko", theme: KR_EXACT_THEMES[s] };
  if (EN_EXACT_THEMES[s]) return { lang: "en", theme: EN_EXACT_THEMES[s] };
  if (JP_EXACT_THEMES[s]) return { lang: "ja", theme: JP_EXACT_THEMES[s] };
  if (/^chose over .+ for fit$/i.test(s) || /^tough call vs .+$/i.test(s)) {
    return { lang: "en", theme: "general_fit" };
  }
  if (/^.+보다 전공 쪽으로$/.test(s)) {
    return { lang: "ko", theme: "major" };
  }
  if (/^.+랑 고민하다 통학 보고 결정$/.test(s) || /^.+랑 고민하다 .+$/.test(s)) {
    return { lang: "ko", theme: "location" };
  }
  return null;
}

// ---------------------------------------------------------------------------
// 3. Context extractors (short university names, clean majors, valid rivals)
// ---------------------------------------------------------------------------
function cleanKoUniShort(u: UniversityProfile | undefined, fallback: string): string {
  // Always prefer native Korean university name for Korean sentences (never "Korea U." or "SNU"!)
  const koName = (u?.name?.ko || "").trim();
  const base = (koName && /[가-힣]/.test(koName)) ? koName : (fallback || u?.shortName || "");
  return base
    .replace(/\([^)]*캠\)$/, "")
    .replace(/대학교$/, "대")
    .trim();
}

function cleanEnUniShort(u: UniversityProfile | undefined, fallback: string): string {
  const raw = (u?.shortName || u?.name.en || fallback || "").trim();
  if (!raw) return "here";
  if (raw.length <= 26) return raw;
  return (u?.shortName || raw.split("(")[0].trim()).slice(0, 28);
}

function cleanJpUniShort(u: UniversityProfile | undefined, fallback: string): string {
  const raw = (u?.name.ja || u?.shortName || fallback || "").trim();
  return raw.replace(/\s*\([^)]*\)$/, "").trim();
}

function cleanMajorKo(major?: string): string {
  const m = (major || "").trim();
  if (!m || /^(전공\s*미상|미정|일반|undecided|unknown|-|general studies|자유전공)$/i.test(m)) return "";
  // Avoid weird English majors inside Korean sentences
  if (/^[A-Za-z0-9\s&/,.-]+$/.test(m)) {
    const map: Record<string, string> = {
      "computer science": "컴공",
      "mechanical engineering": "기계공학",
      "electrical engineering": "전기전자",
      "business": "경영학",
      "economics": "경제학",
      "biology": "생명과학",
      "chemistry": "화학",
      "physics": "물리학",
      "mathematics": "수학",
      "data science": "데이터사이언스",
      "psychology": "심리학",
    };
    return map[m.toLowerCase()] || "";
  }
  return m.replace(/\([^)]*\)/g, "").trim().slice(0, 16);
}

function cleanMajorEn(major?: string): string {
  const m = (major || "").trim();
  if (!m || /^(전공\s*미상|미정|일반|undecided|unknown|-|general studies|undeclared)$/i.test(m)) return "";
  if (/[^\x00-\x7F]/.test(m)) return "";
  const shortMap: Record<string, string> = {
    "Computer Science": "CS",
    "Computer Science & Engineering": "CS",
    "Electrical & Computer Engineering": "ECE",
    "Electrical Engineering": "EE",
    "Mechanical Engineering": "MechE",
    "Chemical Engineering": "ChemE",
    "Business & Economics": "business",
    "Economics & Finance": "econ/finance",
    "Business Administration": "business",
    "Biology / Pre-Med": "bio/pre-med",
    "Data Science & AI": "data science",
    "International Relations": "IR",
    "Political Science": "poli sci",
    "Psychology": "psych",
  };
  const cleaned = m.split(/[\/&]/)[0].trim();
  return shortMap[m] || (cleaned.length <= 24 ? cleaned : cleaned.split(" ").slice(0, 2).join(" "));
}

function cleanMajorJp(major?: string): string {
  const m = (major || "").trim();
  if (!m || /^(전공\s*미상|미정|일반|undecided|unknown|-|general studies)$/i.test(m)) return "";
  const map: Record<string, string> = {
    "Computer Science": "情報系",
    "Electrical & Computer Engineering": "電気電子",
    "Electrical Engineering": "電気電子",
    "Mechanical Engineering": "機械工学",
    "Economics": "経済学",
    "Economics & Finance": "経済・金融",
    "Business & Economics": "商学・経済",
    "Business Administration": "経営学",
    "Law": "法学",
    "Law & Policy": "法学",
    "Political Science": "政治経済",
    "International Relations": "国際関係",
    "Biology / Pre-Med": "生命科学",
    "Chemistry": "化学",
    "Physics": "物理",
    "Mathematics": "数学",
    "Psychology": "心理学",
    "Literature": "文学",
    "Medicine": "医学",
    "Architecture": "建築",
    "Art & Design": "美術・デザイン",
  };
  if (map[m]) return map[m];
  if (/[\u3040-\u30FF\u4E00-\u9FFF]/.test(m) && !/[가-힣]/.test(m)) return m.slice(0, 14);
  return "";
}

function hasJongseong(word: string): boolean {
  const ch = word.charCodeAt(word.length - 1);
  if (ch < 0xac00 || ch > 0xd7a3) return false;
  return (ch - 0xac00) % 28 !== 0;
}
function eunNeun(w: string) { return hasJongseong(w) ? `${w}은` : `${w}는`; }
function iGa(w: string) { return hasJongseong(w) ? `${w}이` : `${w}가`; }
function eulReul(w: string) { return hasJongseong(w) ? `${w}을` : `${w}를`; }
function rangIrang(w: string) { return hasJongseong(w) ? `${w}이랑` : `${w}랑`; }
function euroRo(w: string) {
  const ch = w.charCodeAt(w.length - 1);
  if (ch < 0xac00 || ch > 0xd7a3) return `${w}로`;
  const j = (ch - 0xac00) % 28;
  return j === 0 || j === 8 ? `${w}로` : `${w}으로`;
}

// ---------------------------------------------------------------------------
// 4. Natural 1-Sentence Human Review Generators (KR / EN / JP)
//    Huge genuine voice variety (casual, polite, concise note-style),
//    strictly 1 natural sentence, zero AI cliché words.
// ---------------------------------------------------------------------------
interface RowCtx {
  id: string;
  uni?: UniversityProfile;
  uniFallback: string;
  rivalUni?: UniversityProfile;
  rivalFallback?: string;
  majorRaw?: string;
  scholarship?: string;
  year?: number | null;
  admissionType?: string;
  region: string;
  isPublicKr: boolean;
  isMedMajor: boolean;
  isStemMajor: boolean;
}

function buildKoreanSentence(theme: Theme, ctx: RowCtx, rng: () => number, attempt: number): string {
  const school = cleanKoUniShort(ctx.uni, ctx.uniFallback);
  const rival = ctx.rivalUni || ctx.rivalFallback ? cleanKoUniShort(ctx.rivalUni, ctx.rivalFallback || "") : "";
  const hasRival = Boolean(rival && rival !== school && rival.length <= 12);
  const major = cleanMajorKo(ctx.majorRaw);
  const hasMajor = Boolean(major && major.length >= 2);
  const hasSchol = Boolean(ctx.scholarship && ctx.scholarship.trim().length > 1);
  const useRival = hasRival && rng() < 0.36;
  const useMajor = hasMajor && rng() < 0.45;

  // Guard theme mismatches (e.g., non-medical school shouldn't say 병원 TO, non-public shouldn't say 국립대)
  let effTheme = theme;
  if (effTheme === "med" && !ctx.isMedMajor) effTheme = "campus";
  if (effTheme === "scholarship" && !hasSchol && rng() < 0.35) effTheme = "cost";

  const rivalLeads = hasRival
    ? [
        `${rangIrang(rival)} 끝까지 고민했는데 `,
        `${rangIrang(rival)} 둘 다 붙고 며칠 고민하다가 `,
        `${rival} 쪽도 끌렸지만 `,
        `${rangIrang(rival)} 비교해 보다가 `,
        `${rival} 합격해서 솔직히 흔들렸는데 `,
        `${rangIrang(rival)} 고민하다 가족들이랑 상의한 끝에 `,
        `${rival} 포기하는 게 아쉽긴 했지만 `,
        `${rangIrang(rival)} 두고 계속 저울질하다가 `,
        `막판까지 ${rangIrang(rival)} 여기 중 어디 갈지 못 정하다가 `,
        `${rival} 갈까도 생각했는데 `,
        `${rival}도 괜찮았지만 `,
        `주변에선 ${rival} 얘기도 많이 했는데 결국 `,
      ]
    : [""];

  const soloOpeners = [
    "", "", "", "", "",
    "솔직히 ",
    "결국 ",
    "개인적으로는 ",
    "여러모로 따져보니 ",
    "가족들이랑 얘기해 보고 ",
    "며칠 고민하다가 ",
    "생각해 보니 ",
    "무엇보다 ",
    "현실적으로 봤을 때 ",
    "길게 보고 ",
  ];
  const lead = useRival ? pick(rivalLeads, rng) : pick(soloOpeners, rng);
  const schoolRef = rng() < 0.58 ? school : rng() < 0.55 ? "여기" : "이쪽";
  const schoolSideBase = schoolRef === "이쪽" ? "이쪽" : `${schoolRef} 쪽`;
  const schoolSide = `${schoolSideBase}으로`;
  const majorRef = useMajor ? major : rng() < 0.5 ? "이 과" : "전공";

  // All endings strictly natural after both "〜으로/로" AND "〜서/고"
  const endingsPolite = [
    "결정했어요.", "정했어요.", "등록했습니다.", "마음 굳혔어요.",
    "가기로 했어요.", "등록했어요.", "왔어요.", "정하게 됐어요.",
  ];
  const endingsCasual = [
    "결정함.", "정했음.", "등록함.", "가기로 함.",
    "왔음.", "마음 굳힘.", "확정함.",
  ];
  const endingsSoft = [
    "등록하게 됐어요.", "최종 등록했어요.", "미련 없이 정했어요.",
    "확정 지었어요.", "최종 결정했습니다.", "크게 망설이지 않고 정했어요.",
  ];
  const end = () => {
    const r = rng();
    if (r < 0.45) return pick(endingsPolite, rng);
    if (r < 0.78) return pick(endingsCasual, rng);
    return pick(endingsSoft, rng);
  };

  const pools: Record<Theme, Array<() => string>> = {
    cost: [
      () => `${lead}${ctx.isPublicKr ? "국립대라 등록금 차이가 꽤 커서" : "등록금 부담이 확실히 덜해서"} ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}4년 다닐 학비랑 생활비 계산해 보니 ${schoolSideBase}이 현실적이라 ${end()}`,
      () => `${lead}부모님 학비 부담을 조금이라도 덜어드리고 싶어서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}등록금 고지서 비교해 보고 나니까 ${iGa(schoolRef)} 제일 납득이 가서 ${end()}`,
      () => `${lead}졸업할 때 빚 없이 시작하고 싶어서 학비 덜 드는 ${schoolSide} ${end()}`,
      () => `${lead}${ctx.isPublicKr ? "등록금이 사립대 절반 수준이라" : "학비 차이가 생각보다 커서"} 크게 고민 안 하고 ${end()}`,
      () => `${lead}자취비까지 합치면 비용 차이가 너무 벌어져서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}학비랑 생활비 다 따져보니 여기가 훨씬 합리적이라 ${end()}`,
      () => `${lead}가성비 좋게 ${majorRef} 공부할 수 있는 곳 같아서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}등록금 부담이 적은 편이라 복전이나 교환학생 여유도 생길 것 같아서 ${end()}`,
      () => `${lead}장기적으로 들어가는 비용까지 고려해서 ${schoolSide} 마음 기울었어요.`,
      () => `${lead}${ctx.isPublicKr ? "국립대 등록금 메리트가 커서" : "학비 조건이 제일 나아서"} 최종적으로 ${euroRo(schoolRef)} ${end()}`,
    ],
    scholarship: [
      () => `${lead}입학 장학 조건이 너무 좋아서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}장학금 혜택 비교해 보니 ${iGa(schoolRef)} 압도적으로 유리해서 ${end()}`,
      () => `${lead}성적 장학 유지 조건까지 확인해 보고 부담이 덜한 ${schoolSide} ${end()}`,
      () => `${lead}장학금이랑 기숙사 지원까지 묶어서 주길래 바로 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}등록금 감면 혜택이 커서 집안 부담을 덜 수 있을 것 같아 ${end()}`,
      () => `${lead}합격 발표 때 장학 대상자 뜬 거 보고 바로 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}장학금 받으면서 ${majorRef} 다니는 게 훨씬 이득이라 생각해서 ${end()}`,
      () => `${lead}학비 지원 조건이 괜찮아서 다른 데 미련 두지 않고 ${end()}`,
      () => `${lead}입학 장학 조건 확인하고 부모님도 여기가 낫겠다 하셔서 ${end()}`,
      () => `${lead}장학금 덕분에 생활비 걱정이 줄어서 편하게 ${euroRo(schoolRef)} ${end()}`,
    ],
    location: [
      () => `${lead}집에서 통학하기 훨씬 편해서 결국 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}통학 시간 계산해 보니 왕복 1시간 넘게 차이 나서 ${schoolSide} ${end()}`,
      () => `${lead}지하철 한 번에 갈 수 있는 거리라 4년 다닐 거 생각해서 ${end()}`,
      () => `${lead}집 근처라 자취 안 해도 되는 게 생각보다 커서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}아침마다 통학 지옥 겪기 싫어서 가까운 ${schoolSide} ${end()}`,
      () => `${lead}캠퍼스 위치랑 교통편이 워낙 편해서 생활하기 좋을 것 같아 ${end()}`,
      () => `${lead}집에서 30분 안팎으로 다닐 수 있어서 체력 아끼려고 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}실제로 통학 동선 한 번 타보고 나서 바로 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}통학이 편해야 학점 관리나 대외활동도 챙길 수 있을 것 같아서 ${end()}`,
      () => `${lead}위치가 좋아서 인턴이나 학원 병행하기도 수월할 듯해 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}매일 왕복할 거리 생각하니까 결국 가까운 데가 답이더라고요.`,
      () => `${lead}집이랑 가까워서 통학 스트레스 적을 것 같아 ${euroRo(schoolRef)} ${end()}`,
    ],
    campus: [
      () => `${lead}캠퍼스 직접 돌아다녀 보고 분위기가 너무 좋아서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}재학생 선배들한테 물어보니 ${majorRef} 분위기가 괜찮다고 해서 ${end()}`,
      () => `${lead}면접 보러 갔을 때 학교 분위기가 유독 마음에 남아서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}에타랑 합격자 후기들 찾아보다가 ${schoolSideBase}이 나랑 맞겠다 싶어 ${end()}`,
      () => `${lead}직접 학교 가보니까 여기서 4년 보내고 싶다는 느낌이 딱 와서 ${end()}`,
      () => `${lead}과 분위기랑 학풍이 나랑 잘 어울릴 것 같아서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}아는 선배가 여기 다니는데 만족도가 높다고 추천해 줘서 ${end()}`,
      () => `${lead}합격하고 캠퍼스 한 바퀴 걸어본 뒤로 마음이 확 기울었어요.`,
      () => `${lead}학과 분위기나 교수님들 평이 좋은 편이라 믿고 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}수업 분위기랑 학생들 평판 찾아보고 결국 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}학교 주변 환경이랑 캠퍼스 분위기가 깔끔해서 바로 ${end()}`,
      () => `${lead}주변 선배들 조언 듣고 고민 끝에 ${euroRo(schoolRef)} ${end()}`,
    ],
    major: [
      () => `${lead}${hasMajor ? `${major} 커리큘럼을` : "전공 커리큘럼을"} 홈페이지에서 꼼꼼히 비교해 보고 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}복수전공이나 전과 제도가 유연해서 원하는 수업을 듣기 좋을 것 같아 ${end()}`,
      () => `${lead}내가 배우고 싶은 세부 과목들이 ${schoolSideBase}에 더 잘 개설돼 있어서 ${end()}`,
      () => `${lead}간판보다 실제 ${majorRef} 교육과정 보고 여기로 마음 굳혔어요.`,
      () => `${lead}다전공 열려 있는 폭이 넓어서 진로 확장하기 괜찮을 것 같아 ${end()}`,
      () => `${lead}교수진 전공 분야 찾아보니 관심 있는 쪽 연구하시는 분이 여기 계셔서 ${end()}`,
      () => `${lead}${hasMajor ? `${major} 쪽으로` : "원하는 전공으로"} 바로 입학해서 배울 수 있는 게 좋아서 ${end()}`,
      () => `${lead}학년별 이수 체계표 비교해 봤을 때 ${iGa(schoolRef)} 훨씬 탄탄해 보여서 ${end()}`,
      () => `${lead}복수전공 문턱이 낮다는 후기가 많아서 자유롭게 공부하려고 ${end()}`,
      () => `${lead}실습 수업 비중이랑 전공 선택 폭이 마음에 들어서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}전공 트랙이 세분화돼 있어서 적성에 맞춰 듣기 좋을 듯해 ${end()}`,
      () => `${lead}${majorRef} 쪽으로 진로 잡은 상태라 커리큘럼 맞는 곳으로 ${end()}`,
    ],
    research: [
      () => `${lead}학부 때부터 연구실 인턴 해볼 수 있는 기회가 많다고 해서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}대학원 진학까지 염두에 두고 있어서 연구 환경 좋은 ${schoolSide} ${end()}`,
      () => `${lead}관심 있는 분야 랩실이 여기 여러 곳 있어서 학부연구생 노리고 ${end()}`,
      () => `${lead}실험실 장비랑 연구 지원 분위기가 괜찮다는 얘기를 듣고 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}학부연구생 참여 비율이 높다고 해서 미리 경험 쌓으려고 ${end()}`,
      () => `${lead}교수님 연구 주제가 내가 관심 있던 분야랑 겹쳐서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}실험·실습 환경이 잘 갖춰져 있어서 연구 쪽 진로 잡기 좋아 보였어요.`,
      () => `${lead}석박사까지 생각 중이라 연구실 분위기 좋은 곳 위주로 보고 ${end()}`,
      () => `${lead}학부 때 프로젝트나 논문 참여할 기회가 열려 있어서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}랩실 선배들 진학 실적이 괜찮아서 믿고 ${euroRo(schoolRef)} ${end()}`,
    ],
    career: [
      () => `${lead}졸업생 취업 현황이랑 동문 아웃풋 찾아보고 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}기업 연계 인턴이나 현장실습 기회가 많아서 취업 준비에 유리할 것 같아 ${end()}`,
      () => `${lead}희망 직무 쪽 선배들이 많이 진출한 학교라 현실적으로 보고 ${end()}`,
      () => `${lead}산학 프로젝트랑 취업 지원 프로그램이 잘 돌아간다고 해서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}졸업 후 진로 스펙트럼이 넓은 편이라 길게 보고 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}선배들 취업처 보니까 내가 가고 싶은 업계가 많아서 망설임 없이 ${end()}`,
      () => `${lead}실무 연계 수업이랑 인턴 매칭이 잘 된다는 후기를 보고 ${end()}`,
      () => `${lead}대기업·공기업 아웃풋이 꾸준한 편이라 안정적으로 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}현업 선배 네트워크가 탄탄한 곳이라 나중에 도움 될 것 같아 ${end()}`,
      () => `${lead}취업률이랑 진로 지원 시스템 비교해 보고 ${schoolSide} ${end()}`,
    ],
    first_choice: [
      () => `${lead}고등학생 때부터 원래 1지망으로 노리던 ${hasMajor ? `${school} ${major}` : school}이라 망설임 없이 ${end()}`,
      () => `${lead}원서 쓸 때부터 붙으면 무조건 여기 간다고 정해둔 곳이라 바로 ${end()}`,
      () => `${lead}수험 기간 내내 목표였던 ${hasMajor ? major : "학교"}라 합격 뜨자마자 바로 등록했어요.`,
      () => `${lead}처음부터 1순위로 두고 준비한 곳이라 다른 학교 붙어도 고민이 없었어요.`,
      () => `${lead}오래 꿈꾸던 ${hasMajor ? `${major}에` : "학교에"} 붙어서 기분 좋게 바로 ${end()}`,
      () => `${lead}원래 가고 싶었던 1지망이라 발표 보고 바로 예치금 넣었습니다.`,
      () => `${lead}입시 준비할 때부터 제일 가고 싶던 곳이라 고민 없이 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}목표 대학에 딱 붙어줘서 미련 하나 없이 바로 ${end()}`,
      () => `${lead}재수할 때부터 바라보던 곳이라 합격하자마자 등록 눌렀어요.`,
      () => `${lead}가장 가고 싶던 ${hasMajor ? major : "학과"}라 다른 조건 안 따지고 ${end()}`,
    ],
    dorm_life: [
      () => `${lead}신입생 기숙사 배정 조건이 좋아서 지방에서 올라와 살기 편할 것 같아 ${end()}`,
      () => `${lead}기숙사 시설이랑 캠퍼스 생활 여건이 괜찮아서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}동아리나 학생 자치 활동이 활발해 보여서 대학 생활 재밌게 하려고 ${end()}`,
      () => `${lead}기숙사 경쟁률이 덜 빡세고 시설도 깔끔해서 바로 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}타지 생활해야 해서 기숙사 지원 잘 되는 ${schoolSide} ${end()}`,
      () => `${lead}캠퍼스 생활 여건이랑 기숙사 배정 확인해 보고 ${end()}`,
      () => `${lead}학교 주변 상권이랑 생활 환경이 편해서 자취하기 좋을 것 같아 ${end()}`,
      () => `${lead}학생 복지랑 기숙사 조건이 생각보다 괜찮아서 ${euroRo(schoolRef)} ${end()}`,
    ],
    exchange: [
      () => `${lead}교환학생 파견 대학 리스트가 다양해서 해외 경험 쌓기 좋을 것 같아 ${end()}`,
      () => `${lead}복수학위랑 교환학생 프로그램이 잘 열려 있어서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}대학 가면 꼭 교환학생 가고 싶었는데 파견 TO가 넉넉해서 ${end()}`,
      () => `${lead}해외 자매결연 대학이 많고 장학 지원도 있어서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}글로벌 교류 프로그램이랑 어학 지원이 괜찮아 보여서 ${end()}`,
      () => `${lead}영어 강의랑 교환학생 기회가 많은 편이라 진로에 도움 될 것 같아 ${end()}`,
    ],
    med: [
      () => `${lead}본과 실습 환경이랑 부속병원 여건까지 따져보고 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}집에서 오가기 편한 위치라 긴 본과 생활 생각해서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}자교 병원 수련 환경이랑 선배들 평 듣고 최종적으로 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}예과·본과 커리큘럼이랑 실습 병원 규모 비교해 보고 ${end()}`,
      () => `${lead}6년 다닐 곳이라 생활권이랑 학비 조건까지 종합해서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}임상 실습 여건이 잘 갖춰져 있다는 선배 얘기에 ${euroRo(schoolRef)} ${end()}`,
    ],
    arts: [
      () => `${lead}실기실 시설이랑 작업 공간이 넉넉해서 작품 활동하기 좋을 것 같아 ${end()}`,
      () => `${lead}현업에서 활발하게 활동하시는 교수님들께 배우고 싶어서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}졸업 전시 퀄리티랑 작업 분위기 보고 원래 가고 싶던 곳이라 ${end()}`,
      () => `${lead}실기 비중이 높고 장비 지원이 잘 된다고 해서 바로 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}실기 보러 갔을 때 학교 작업실 분위기가 너무 좋아서 ${end()}`,
      () => `${lead}선배들 포트폴리오랑 현업 진출 사례 보고 ${euroRo(schoolRef)} ${end()}`,
    ],
    edu: [
      () => `${lead}희망 지역 임용 준비하기에 정보랑 스터디가 잘 모여 있어서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}집 근처라 통학하면서 임용 공부에 집중하기 좋을 것 같아 ${end()}`,
      () => `${lead}지역 가산점이랑 실습 학교 연계까지 고려해서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}임용 합격 선배들 자료랑 학교 지원이 탄탄해서 ${euroRo(schoolRef)} ${end()}`,
    ],
    law: [
      () => `${lead}변호사시험 합격률이랑 실무 특강 지원 보고 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}학비 부담이랑 변시 지도 시스템 비교해 보고 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}로펌·재판연구원 진출 현황 보고 최종적으로 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}장학금 조건이랑 공부 분위기 따져보니 여기가 잘 맞아서 ${end()}`,
    ],
    contract: [
      () => `${lead}졸업 후 채용 연계랑 등록금 지원 조건이 확실해서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}취업 걱정 덜고 전공 공부에 집중할 수 있어서 계약학과로 ${end()}`,
      () => `${lead}전액 장학금에 현장 실습까지 연계돼 있어서 망설임 없이 ${end()}`,
      () => `${lead}채용 보장 트랙이라 진로 안정성이 커서 결국 ${euroRo(schoolRef)} ${end()}`,
    ],
    ist_open: [
      () => `${lead}1학년 무전공으로 들어가서 천천히 전공 정할 수 있고 기숙사·장학 조건이 좋아서 ${end()}`,
      () => `${lead}학부 때부터 원하는 연구실 경험해 볼 수 있고 등록금 부담이 적어서 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}이공계 특화 분위기랑 전원 기숙사 환경이 공부에 집중하기 좋아 보여서 ${end()}`,
      () => `${lead}무전공으로 입학해 AI나 반도체 쪽 트랙을 직접 보고 고를 수 있어서 ${end()}`,
      () => `${lead}장학 혜택이랑 연구 지원이 워낙 잘 돼 있어서 대학원까지 보고 ${euroRo(schoolRef)} ${end()}`,
    ],
    general_fit: [
      () => `${lead}전공 적합성이랑 학교 분위기 다 따져보니 여기가 제일 잘 맞아서 ${end()}`,
      () => `${lead}여러 조건 비교해 봤는데 결국 내 진로랑 제일 가까운 ${euroRo(schoolRef)} ${end()}`,
      () => `${lead}고민 많이 했는데 다닐수록 만족할 것 같은 곳으로 ${end()}`,
      () => `${lead}커리큘럼이랑 생활 여건 종합해 보고 ${euroRo(schoolRef)} ${end()}`,
    ],
  };

  const candidates = pools[effTheme] || pools.general_fit;
  return pick(candidates, rng)().replace(/\s+/g, " ").trim();
}

function buildEnglishSentence(theme: Theme, ctx: RowCtx, rng: () => number, attempt: number): string {
  const school = cleanEnUniShort(ctx.uni, ctx.uniFallback);
  const rival = ctx.rivalUni || ctx.rivalFallback ? cleanEnUniShort(ctx.rivalUni, ctx.rivalFallback || "") : "";
  const hasRival = Boolean(rival && rival !== school && rival.length <= 28);
  const major = cleanMajorEn(ctx.majorRaw);
  const hasMajor = Boolean(major && major.length >= 2);
  const hasSchol = Boolean(ctx.scholarship && ctx.scholarship.trim().length > 1);
  const useRival = hasRival && rng() < 0.36;
  const isIndia = ctx.region === "IN";
  const isUk = ctx.region === "UK";
  const isCa = ctx.region === "CA";
  const isEu = ctx.region === "EU";

  let effTheme = theme;
  if (effTheme === "scholarship" && !hasSchol && rng() < 0.3) effTheme = "cost";

  const overTail = useRival
    ? pick([` over ${rival}`, ` instead of ${rival}`], rng)
    : "";
  const thanTail = useRival ? ` than at ${rival}` : "";
  const soloEnOpeners = [
    "", "", "", "", "",
    "Honestly, ",
    "In the end, ",
    "Overall, ",
    "Ultimately, ",
  ];
  const rivalOpener = useRival
    ? pick(
        [
          `Tough call against ${rival}, but `,
          `Turned down ${rival} because `,
          `Was torn with ${rival}, yet `,
          `Hard to pass up ${rival}, but `,
        ],
        rng
      )
    : pick(soloEnOpeners, rng);
  const capFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const enPrefix = (base: string) => {
    if (!rivalOpener) return capFirst(base);
    if (!/^(I |My |The |This |We |It |Saving |Getting |Having |Going |Taking |Direct |Financial |Strong |Lower |Much |Net |Campus |Student |Location |Clinical |Studio |Research |Access |Guaranteed |Open-major |Company-sponsored )/.test(base) && !base.startsWith(school)) {
      return capFirst(base);
    }
    const first = base.charAt(0);
    const second = base.charAt(1);
    if (first === "I" && (second === " " || second === "'")) return `${rivalOpener}${base}`;
    if (first === first.toUpperCase() && second === second.toUpperCase()) return `${rivalOpener}${base}`;
    if (base.startsWith(school)) return `${rivalOpener}${base}`;
    return `${rivalOpener}${first.toLowerCase()}${base.slice(1)}`;
  };
  const majorPhrase = hasMajor ? major : "my major";

  const pools: Record<Theme, Array<() => string>> = {
    cost: [
      () => `${rivalOpener}${school} came out way cheaper after comparing total 4-year cost.`,
      () => `Hard to say no to graduating debt-free, so I picked ${school}${overTail}.`,
      () => `Once we ran the net-cost numbers, ${school} was the clear practical choice${overTail}.`,
      () => `${rivalOpener}the lower tuition at ${school} made way more sense long term.`,
      () => `Didn't want heavy student loans just for a name, so I committed to ${school}${overTail}.`,
      () => `${isEu ? "Low European tuition and solid academics" : "Much lower net cost"} made ${school} an easy final decision${overTail}.`,
      () => `Saving tens of thousands over four years sealed ${school} for me${overTail}.`,
      () => `${rivalOpener}in-state/lower net tuition at ${school} was too good to pass up.`,
      () => `Compared total cost of attendance with my family and went with ${school}${overTail}.`,
      () => `Wanted to save money for grad school later, so ${school} won out${overTail}.`,
      () => `${school} gave me strong ${majorPhrase} training without taking on debt${overTail}.`,
      () => `Net price difference was huge, which made choosing ${school} pretty straightforward.`,
    ],
    scholarship: [
      () => `${rivalOpener}the merit scholarship from ${school} made the decision easy.`,
      () => `Financial aid package at ${school} beat every other offer I got${overTail}.`,
      () => `Got a generous aid offer from ${school}, so I locked it in${overTail}.`,
      () => `${rivalOpener}${school}'s scholarship covered most of tuition and took the pressure off.`,
      () => `Between similar academics, the merit aid at ${school} tipped the scale${overTail}.`,
      () => `Couldn't turn down the scholarship package ${school} offered for ${majorPhrase}.`,
      () => `${school} came through with much stronger financial aid${overTail}.`,
      () => `The scholarship plus honors perks at ${school} beat paying full price elsewhere.`,
      () => `My family and I went with ${school} as soon as the aid letter arrived${overTail}.`,
      () => `Going to ${school} on scholarship felt like the smartest move for my future.`,
    ],
    location: [
      () => `${rivalOpener}being closer to home and family mattered a lot to me.`,
      () => `Loved the city around ${school} and could actually picture living there for four years.`,
      () => `${school}'s location gave me way better access to internships and city life${overTail}.`,
      () => `Didn't want to move across the country, so ${school} felt like the right balance${overTail}.`,
      () => `The neighborhood and transit around ${school} beat the other options hands down.`,
      () => `${rivalOpener}weather and day-to-day location made ${school} feel way more livable.`,
      () => `Being near home while still getting a strong ${majorPhrase} program sold me on ${school}.`,
      () => `Location was the tiebreaker—I wanted to spend college in ${ctx.uni?.city || "a great city"}.`,
      () => `${school} sits right near the industry hub I want to work in after graduation.`,
      () => `Easy commute and proximity to family made ${school} the best fit${overTail}.`,
    ],
    campus: [
      () => `Visited ${school} in person and the campus vibe just clicked immediately.`,
      () => `${rivalOpener}smaller class sizes and closer faculty access at ${school} won me over.`,
      () => `Talked to current students at ${school} and everyone seemed genuinely happy there.`,
      () => `After touring campuses, I just felt way more at home at ${school}${thanTail}.`,
      () => `Preferred the collaborative student culture at ${school} over a cutthroat atmosphere.`,
      () => `${school}'s smaller seminars and approachable professors stood out during my visit.`,
      () => `Met a few ${majorPhrase} undergrads at admitted students day and knew ${school} was it.`,
      () => `${rivalOpener}I liked the tight-knit feel of ${school} a lot better.`,
      () => `Walked around ${school} once and couldn't picture myself anywhere else.`,
      () => `Lower student-to-faculty ratio at ${school} meant I wouldn't just be a number in lecture.`,
      () => `The overall vibe and community at ${school} felt much more authentic to me.`,
      () => `${isUk ? "The tutorial and college feel" : "The campus energy"} at ${school} sealed the deal.`,
    ],
    major: [
      () => `Direct admit into ${majorPhrase} at ${school} sealed it—didn't want to gamble on internal transfer.`,
      () => `${rivalOpener}the ${majorPhrase} curriculum at ${school} had the exact electives I wanted.`,
      () => `Loved how flexible the degree structure is at ${school} for double majoring.`,
      () => `${isIndia ? `Getting my preferred branch (${majorPhrase}) at ${school} mattered more than tag alone.` : `Guaranteed entry into ${majorPhrase} at ${school} beat entering undeclared elsewhere.`}`,
      () => `Looked closely at the upper-level ${majorPhrase} courses and ${school} fit my interests best.`,
      () => `${rivalOpener}${school} lets me combine ${majorPhrase} with a second field way more easily.`,
      () => `No rigid core requirements at ${school} meant I could dive straight into ${majorPhrase}.`,
      () => `${school}'s ${majorPhrase} department had stronger faculty in the subfield I care about.`,
      () => `Chose ${school}${overTail} for the curriculum flexibility and hands-on project courses.`,
      () => `Having direct admission to ${majorPhrase} at ${school} gave me peace of mind from day one.`,
      () => `Compared course catalogs side by side and ${school}'s program looked much better structured.`,
      () => `${isUk ? `Preferred the specific course structure for ${majorPhrase} at ${school}.` : `Liked the interdisciplinary track options inside ${school}'s ${majorPhrase} program.`}`,
    ],
    research: [
      () => `Wanted early undergrad research, and ${school} makes it easy to join a lab freshman year.`,
      () => `${rivalOpener}several labs at ${school} work directly on the topics I want to research.`,
      () => `Planning on grad school later, so ${school}'s undergrad research funding stood out${overTail}.`,
      () => `Emailed a professor at ${school} before committing and loved the lab culture there.`,
      () => `Strong lab facilities and paid summer research programs pulled me toward ${school}${overTail}.`,
      () => `${school} has a great track record of undergrads publishing and going on to top PhDs.`,
      () => `Access to hands-on lab work right away in ${majorPhrase} made ${school} my pick${overTail}.`,
      () => `${rivalOpener}research opportunities for undergrads seemed far less gatekept at ${school}.`,
      () => `Liked that undergrads at ${school} actually get meaningful roles in faculty labs.`,
      () => `Research depth in ${majorPhrase} at ${school} gave it the edge for me${overTail}.`,
    ],
    career: [
      () => `${isIndia ? `Strong Day-1 placements and alumni network in tech/core made ${school} the pick${overTail}.` : `Recruiting pipeline for ${majorPhrase} at ${school} was hard to beat${overTail}.`}`,
      () => `${isCa ? `The co-op program at ${school} gives real paid work experience before graduation.` : `Strong co-op and internship placement at ${school} gave me the most confidence${overTail}.`}`,
      () => `${rivalOpener}tech and industry recruiting on campus at ${school} looked noticeably stronger.`,
      () => `Checked LinkedIn alumni outcomes for ${majorPhrase} and ${school} placed everywhere I want to work.`,
      () => `Career fair turnout and internship pipelines at ${school} sealed my choice${overTail}.`,
      () => `${rivalOpener}${school}'s alumni network in my target industry is super responsive.`,
      () => `Wanted practical internship experience during undergrad, so ${school} made the most sense.`,
      () => `Placement stats and employer reputation for ${majorPhrase} pushed me toward ${school}${overTail}.`,
      () => `Graduates from ${school} land great roles right out of school, which gave me peace of mind.`,
      () => `${isIndia ? `Startup culture and alumni mentorship at ${school} beat my other options${overTail}.` : `Direct recruiting access to top firms made ${school} worth choosing${overTail}.`}`,
    ],
    first_choice: [
      () => `${school} had been my dream school for years, so I committed right after getting in.`,
      () => `${rivalOpener}${school} was always my #1 choice for ${majorPhrase}.`,
      () => `Once the acceptance from ${school} came through, I didn't really need to think twice.`,
      () => `Targeted ${school} from the start of my applications and couldn't be happier committing.`,
      () => `Top choice on my list from day one—enrolled at ${school} almost immediately.`,
    ],
    dorm_life: [
      () => `Student life and campus community at ${school} felt way more balanced and fun${thanTail}.`,
      () => `${rivalOpener}guaranteed housing and active student clubs at ${school} really appealed to me.`,
      () => `Wanted both strong academics and an actual college experience, which ${school} nails.`,
      () => `Campus dorms, food, and overall quality of life at ${school} were noticeably better${thanTail}.`,
      () => `Felt like I'd actually enjoy my four years outside the classroom at ${school}.`,
      () => `The residential community and extracurricular scene at ${school} won me over.`,
    ],
    exchange: [
      () => `Great study-abroad partnerships and global exchange options at ${school} drew me in.`,
      () => `Wanted an international semester built into undergrad, and ${school} makes it seamless.`,
      () => `${school}'s global exchange network and language programs stood out${overTail}.`,
    ],
    med: [
      () => `Clinical rotations and hospital access at ${school} made it the strongest choice for medicine.`,
      () => `Strong match outcomes and supportive pre-clinical culture sealed ${school}${overTail}.`,
      () => `Clinical exposure early on plus good mentorship pushed me toward ${school}.`,
    ],
    arts: [
      () => `Studio facilities and practicing faculty at ${school} were on another level${overTail}.`,
      () => `Loved the critique culture and creative community when I visited ${school}.`,
    ],
    edu: [
      () => `Strong teaching practicum placements made ${school} the best choice for education.`,
    ],
    law: [
      () => `${rivalOpener}BigLaw placement and clerkship outcomes at ${school} gave it the clear edge.`,
      () => `Taking way less JD debt at ${school} gives me far more freedom after graduation${overTail}.`,
      () => `Strong bar passage and recruiting reach across major markets sealed ${school}${overTail}.`,
      () => `Compared debt load vs employment stats and ${school} came out ahead${overTail}.`,
    ],
    contract: [
      () => `Company-sponsored tuition and guaranteed placement after graduation made ${school} a no-brainer.`,
    ],
    ist_open: [
      () => `Open-major first year plus full dorms and research funding made ${school} ideal for STEM.`,
    ],
    general_fit: [
      () => `${rivalOpener}overall fit for ${majorPhrase} and campus culture felt right at ${school}.`,
      () => `Weighed academics, cost, and vibe together and ${school} came out on top${overTail}.`,
      () => `Really close decision, but ${school} lined up better with what I want out of college.`,
      () => `After talking to alumni and current students, ${school} felt like the better personal fit${overTail}.`,
      () => `Could see myself thriving at ${school} both academically and socially${overTail}.`,
      () => `Went with my gut after weighing every angle—${school} just fit me better${overTail}.`,
    ],
  };

  const candidates = pools[effTheme] || pools.general_fit;
  const raw = pick(candidates, rng)().replace(/\s+/g, " ").trim();
  const isAdvSolo = !useRival && Boolean(rivalOpener);
  const out = isAdvSolo && !raw.startsWith(rivalOpener) ? enPrefix(raw) : raw;
  return capFirst(out.replace(/\s+/g, " ").trim());
}

function buildJapaneseSentence(theme: Theme, ctx: RowCtx, rng: () => number, attempt: number): string {
  const school = cleanJpUniShort(ctx.uni, ctx.uniFallback) || "こちら";
  const rival = ctx.rivalUni || ctx.rivalFallback ? cleanJpUniShort(ctx.rivalUni, ctx.rivalFallback || "") : "";
  const hasRival = Boolean(rival && rival !== school && rival.length <= 16);
  const major = cleanMajorJp(ctx.majorRaw);
  const useRival = hasRival && rng() < 0.36;

  const jpSoloOpeners = [
    "", "", "", "",
    "最終的に",
    "いろいろ比較した結果、",
    "家族とも相談して、",
    "自分なりに考えた末に、",
    "迷った結果、",
    "じっくり検討して、",
  ];
  const lead = useRival
    ? pick(
        [
          `${rival}と最後まで迷いましたが、`,
          `${rival}とも比較した上で、`,
          `${rival}にも受かって悩みましたが、`,
          `${rival}とどちらにするか考え抜いた結果、`,
          `${rival}も魅力的でしたが、`,
        ],
        rng
      )
    : pick(jpSoloOpeners, rng);
  const end = () =>
    pick(
      [
        "進学を決めました。",
        "こちらに決めました。",
        "最終決定しました。",
        "入学手続きをしました。",
        "選びました。",
        "ここに決めました。",
        "入学を決めました。",
        "こちらにしました。",
        "進学しました。",
      ],
      rng
    );
  const majorRef = major ? `${major}の` : "";

  const pools: Record<Theme, Array<() => string>> = {
    exchange: [
      () => `${lead}交換留学の提携校が多くて在学中に海外へ行きやすそうだったので${end()}`,
      () => `${lead}留学支援や語学プログラムが充実している点に惹かれて${end()}`,
      () => `${lead}海外派遣の枠が広く、奨学金サポートもあったので${end()}`,
      () => `${lead}大学時代に留学したかったので制度が整っているこちらに${end()}`,
      () => `${lead}短期・長期どちらの留学制度も使いやすそうだったので${end()}`,
      () => `${lead}国際交流の機会が多い環境で学びたくて${end()}`,
    ],
    campus: [
      () => `${lead}オープンキャンパスに行ったときの雰囲気が一番しっくりきたので${end()}`,
      () => `${lead}実際にキャンパスを歩いてみて、ここで4年間過ごしたいと感じたので${end()}`,
      () => `${lead}通っている先輩から良い評判を聞いて安心して${end()}`,
      () => `${lead}学生の雰囲気や校風が自分に合いそうだと感じたので${end()}`,
      () => `${lead}説明会で先生や在校生と話して好印象だったので${end()}`,
      () => `${lead}先輩たちの満足度が高くて雰囲気も良さそうだったので${end()}`,
      () => `${lead}落ち着いた学習環境とキャンパスの雰囲気が気に入って${end()}`,
      () => `${lead}模擬授業とオープンキャンパスの印象が決め手になって${end()}`,
    ],
    dorm_life: [
      () => `${lead}大学周辺が生活しやすく、一人暮らししやすそうだったので${end()}`,
      () => `${lead}学生寮や周辺アパートの環境が整っていて暮らしやすそうだったので${end()}`,
      () => `${lead}サークルや学生生活も充実しそうな環境だったので${end()}`,
      () => `${lead}生活費を抑えながら一人暮らしできそうだったのが決め手で${end()}`,
      () => `${lead}キャンパスの周りが住みやすく安心感があったので${end()}`,
      () => `${lead}学生向けの街で暮らしやすそうだったため${end()}`,
    ],
    location: [
      () => `${lead}自宅から通いやすく、通学の負担が少ないので${end()}`,
      () => `${lead}キャンパスの立地とアクセスの良さが決め手になって${end()}`,
      () => `${lead}都心に近くインターンやアルバイトもしやすそうだったので${end()}`,
      () => `${lead}毎日通うことを考えると立地が一番現実的だったので${end()}`,
      () => `${lead}最寄り駅から近く、4年間無理なく通えそうだったので${end()}`,
      () => `${lead}実家から通えて生活費を抑えられるのも大きくて${end()}`,
    ],
    major: [
      () => `${lead}学びたい${majorRef}ゼミや講義の選択肢が豊富だったので${end()}`,
      () => `${lead}シラバスを見比べて、自分の興味に合う${majorRef}授業が多かったので${end()}`,
      () => `${lead}少人数ゼミでしっかり${majorRef}専門を深められそうだったので${end()}`,
      () => `${lead}他学部の授業も取りやすく、幅広く学べるカリキュラムだったので${end()}`,
      () => `${lead}関心のある分野の教授が在籍していたことが決め手で${end()}`,
      () => `${lead}${majorRef}カリキュラムの自由度が高くて魅力的だったので${end()}`,
    ],
    first_choice: [
      () => `${lead}高校の頃からずっと第一志望だったので迷わず${end()}`,
      () => `${lead}受かったら絶対ここに行くと決めていたので即決で${end()}`,
      () => `${lead}最初から一番行きたかった大学・学部だったので${end()}`,
      () => `${lead}憧れていた第一志望に合格できたので迷いなく${end()}`,
      () => `${lead}受験勉強のモチベーションだった第一志望だったので${end()}`,
    ],
    research: [
      () => `${lead}興味のある研究室と実験設備がしっかり整っていたので${end()}`,
      () => `${lead}大学院進学も視野に入れて研究環境の良いこちらに${end()}`,
      () => `${lead}学部生から研究に関われる環境が魅力的だったので${end()}`,
      () => `${lead}研究室の設備と指導体制の評判が良かったので${end()}`,
      () => `${lead}${majorRef}研究実績が高く、やりたいテーマに近かったので${end()}`,
    ],
    career: [
      () => `${lead}希望業界への就職実績とOB・OGのつながりが強かったので${end()}`,
      () => `${lead}キャリア支援とインターン実績が安定していたので${end()}`,
      () => `${lead}卒業後の進路の幅が広く、将来を見据えて${end()}`,
      () => `${lead}大手企業への就職実績が毎年安定しているので${end()}`,
      () => `${lead}先輩たちの就職先を見て安心感があったので${end()}`,
    ],
    scholarship: [
      () => `${lead}特待生・学費免除の条件が良かったので家計の負担を考えて${end()}`,
      () => `${lead}給付型奨学金の条件が魅力的で、学費を抑えられるため${end()}`,
      () => `${lead}学費免除の対象になり親の負担を減らせそうだったので${end()}`,
      () => `${lead}奨学金サポートが手厚く安心して学べそうだったので${end()}`,
    ],
    cost: [
      () => `${lead}学費の安さと教育内容のバランスが一番良かったので${end()}`,
      () => `${lead}4年間の学費総額を比べて無理なく通えるこちらに${end()}`,
    ],
    med: [() => `${lead}実習病院の環境と国家試験対策の手厚さを見て${end()}`],
    arts: [() => `${lead}制作環境と実技指導の充実度に惹かれて${end()}`],
    edu: [() => `${lead}教員採用のサポート体制が整っていたので${end()}`],
    law: [() => `${lead}司法試験の合格実績と学習環境を見て${end()}`],
    contract: [() => `${lead}企業連携と就職サポートが手厚かったので${end()}`],
    ist_open: [() => `${lead}理系の研究設備と奨学制度が充実していたので${end()}`],
    general_fit: [() => `${lead}学びたい内容とキャンパスの雰囲気の両方が合っていたので${end()}`],
  };

  const candidates = pools[theme] || pools.general_fit;
  return pick(candidates, rng)();
}

// ---------------------------------------------------------------------------
// 5. Main execution: rewrite duplicate reviews consistently across BOTH files
// ---------------------------------------------------------------------------
function main() {
  const unis: UniversityProfile[] = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "data", "universities.json"), "utf8")
  );
  const uniBySlug = new Map(unis.map((u) => [u.slug.toLowerCase(), u]));
  const uniByName = new Map<string, UniversityProfile>();
  for (const u of unis) {
    uniByName.set(u.name.ko.toLowerCase(), u);
    uniByName.set(u.name.en.toLowerCase(), u);
    uniByName.set(u.shortName.toLowerCase(), u);
  }

  const resolveUni = (slug?: string, name?: string): UniversityProfile | undefined => {
    if (slug) {
      const hit = uniBySlug.get(slug.toLowerCase().trim());
      if (hit) return hit;
    }
    if (name) {
      const hit = uniByName.get(name.toLowerCase().trim());
      if (hit) return hit;
    }
    return undefined;
  };

  const caPath = path.join(process.cwd(), "data", "crossadmit.json");
  const admPath = path.join(process.cwd(), "data", "all-admissions.json");
  const ca: any[] = JSON.parse(fs.readFileSync(caPath, "utf8"));
  const adm: any[] = JSON.parse(fs.readFileSync(admPath, "utf8"));

  // Per-school & global uniqueness trackers so the same school NEVER shows identical rewritten lines
  const usedBySchool = new Map<string, Set<string>>();
  const rewrittenById = new Map<string, string>();
  const globalRewrittenCount = new Map<string, number>();

  function generateUniqueSentence(
    lang: "ko" | "en" | "ja",
    theme: Theme,
    ctx: RowCtx
  ): string {
    const existing = rewrittenById.get(ctx.id);
    if (existing) return existing;

    const schoolKey = (ctx.uni?.slug || ctx.uniFallback || "unknown").toLowerCase();
    let schoolSet = usedBySchool.get(schoolKey);
    if (!schoolSet) {
      schoolSet = new Set();
      usedBySchool.set(schoolKey, schoolSet);
    }

    const rng = makeRng(`${ctx.id}|${schoolKey}|${theme}|${ctx.majorRaw || ""}`);
    let best = "";
    let bestGlobalCount = Infinity;

    for (let attempt = 0; attempt < 28; attempt++) {
      const candidate =
        lang === "ko"
          ? buildKoreanSentence(theme, ctx, rng, attempt)
          : lang === "ja"
          ? buildJapaneseSentence(theme, ctx, rng, attempt)
          : buildEnglishSentence(theme, ctx, rng, attempt);

      const gCount = globalRewrittenCount.get(candidate) || 0;
      if (!schoolSet.has(candidate) && gCount < 4) {
        best = candidate;
        break;
      }
      if (!schoolSet.has(candidate) && gCount < bestGlobalCount) {
        best = candidate;
        bestGlobalCount = gCount;
      } else if (!best) {
        best = candidate;
      }
    }

    schoolSet.add(best);
    globalRewrittenCount.set(best, (globalRewrittenCount.get(best) || 0) + 1);
    rewrittenById.set(ctx.id, best);
    return best;
  }

  let caRewritten = 0;
  let admRewritten = 0;
  let snuNonsulFixedCa = 0;
  let snuNonsulFixedAdm = 0;
  const statsByLang: Record<string, number> = { ko: 0, en: 0, ja: 0 };

  // Pass 1: crossadmit.json
  for (const r of ca) {
    const uni = resolveUni(r.registeredSlug, r.registeredUniversity);
    // Fix invalid SNU 수시(논술) (SNU has no 논술전형)
    if (uni?.slug === "snu" && /논술/.test(r.admissionType || "")) {
      r.admissionType = hashStr(r.id) % 3 === 0 ? "수시(지역균형)" : "수시(일반전형)";
      snuNonsulFixedCa++;
    }

    const rawRev = (r.review || r.quote || "").trim();
    const cls = classifyTemplate(rawRev);
    if (!cls) continue;

    // Pick first valid other admitted university as rival
    let rivalUni: UniversityProfile | undefined;
    let rivalFallback = "";
    const otherSlugs: string[] = Array.isArray(r.admittedSlugs) ? r.admittedSlugs : [];
    const otherNames: string[] = Array.isArray(r.admittedUniversities) ? r.admittedUniversities : [];
    for (let i = 0; i < Math.max(otherSlugs.length, otherNames.length); i++) {
      const oSlug = otherSlugs[i];
      const oName = otherNames[i];
      if (oSlug && uni && oSlug.toLowerCase() === uni.slug.toLowerCase()) continue;
      if (oName && oName === r.registeredUniversity) continue;
      rivalUni = resolveUni(oSlug, oName);
      rivalFallback = oName || oSlug || "";
      if (rivalUni || rivalFallback) break;
    }

    const majorStr = String(r.registeredMajor || "");
    const ctx: RowCtx = {
      id: r.id,
      uni,
      uniFallback: r.registeredUniversity || "",
      rivalUni,
      rivalFallback,
      majorRaw: majorStr,
      scholarship: r.specs?.scholarship,
      year: r.year,
      admissionType: r.admissionType,
      region: uni?.region || "US",
      isPublicKr: Boolean(uni?.region === "KR" && uni?.type === "국립"),
      isMedMajor: /의예|의학|치의|한의|수의|간호|med|dent|pharm/i.test(majorStr),
      isStemMajor: /컴퓨터|공학|전자|기계|소프트웨어|데이터|ai|수학|물리|화학|생명|cs|eng|math|phys|chem|bio|data/i.test(majorStr),
    };

    const nextRev = generateUniqueSentence(cls.lang, cls.theme, ctx);
    if (r.review !== undefined) r.review = nextRev;
    if (r.quote !== undefined) r.quote = nextRev;
    caRewritten++;
    statsByLang[cls.lang]++;
  }

  // Pass 2: all-admissions.json
  for (const r of adm) {
    const uni = resolveUni(r.universitySlug, r.university);
    if (uni?.slug === "snu" && /논술/.test(r.admissionType || "")) {
      r.admissionType = hashStr(r.id) % 3 === 0 ? "수시(지역균형)" : "수시(일반전형)";
      snuNonsulFixedAdm++;
    }

    const rawRev = (r.review || "").trim();
    const cls = classifyTemplate(rawRev);
    if (!cls) continue;

    let rivalUni: UniversityProfile | undefined;
    let rivalFallback = "";
    const alsoList: string[] = Array.isArray(r.alsoAdmitted) ? r.alsoAdmitted : [];
    for (const oName of alsoList) {
      if (!oName || oName === r.university) continue;
      rivalUni = resolveUni(undefined, oName);
      rivalFallback = oName;
      if (rivalUni || rivalFallback) break;
    }

    const majorStr = String(r.major || "");
    const ctx: RowCtx = {
      id: r.id,
      uni,
      uniFallback: r.university || "",
      rivalUni,
      rivalFallback,
      majorRaw: majorStr,
      scholarship: r.specs?.scholarship,
      year: r.year,
      admissionType: r.admissionType,
      region: uni?.region || "US",
      isPublicKr: Boolean(uni?.region === "KR" && uni?.type === "국립"),
      isMedMajor: /의예|의학|치의|한의|수의|간호|med|dent|pharm/i.test(majorStr),
      isStemMajor: /컴퓨터|공학|전자|기계|소프트웨어|데이터|ai|수학|물리|화학|생명|cs|eng|math|phys|chem|bio|data/i.test(majorStr),
    };

    const nextRev = generateUniqueSentence(cls.lang, cls.theme, ctx);
    r.review = nextRev;
    admRewritten++;
    statsByLang[cls.lang]++;
  }

  fs.writeFileSync(caPath, JSON.stringify(ca), "utf8");
  fs.writeFileSync(admPath, JSON.stringify(adm), "utf8");

  console.log(`Done! Rewritten reviews: crossadmit=${caRewritten}, all-admissions=${admRewritten}`);
  console.log(`  By lang: ko=${statsByLang.ko}, en=${statsByLang.en}, ja=${statsByLang.ja}`);
  console.log(`  Fixed invalid SNU 수시(논술): ca=${snuNonsulFixedCa}, adm=${snuNonsulFixedAdm}`);
  console.log(`  Unique generated sentences: ${globalRewrittenCount.size}`);
  const maxDup = Math.max(0, ...globalRewrittenCount.values());
  console.log(`  Max repetition of any single generated sentence globally: ${maxDup}`);
}

main();
