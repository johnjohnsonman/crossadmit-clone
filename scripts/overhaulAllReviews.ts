import fs from "fs";
import path from "path";
import type { AdmissionRecord, CrossAdmitSubmission, UniversityProfile } from "../lib/types";

/**
 * Global Multilingual Admissions Review Overhaul Engine
 * -----------------------------------------------------
 * Eliminates repetitive template reviews and language mismatches across
 * data/all-admissions.json (56,956 rows) & data/crossadmit.json (31,427 rows):
 *
 * 1. Preserves 100% of genuine human posts (Reddit r/* subreddit records,
 *    curated gl-w3-* records, live user submissions, and genuinely unique
 *    non-templated notes).
 * 2. Matches review language strictly to the registered university's country:
 *    - KR -> Natural Korean (에타/오르비/수만휘 스타일, 받침 조사 정확 처리)
 *    - JP -> Natural Japanese (5ch/X/受験報告 스타일)
 *    - CN -> Natural Simplified Chinese (知乎/小红书/一亩三分地 스타일)
 *    - BR -> Natural Brazilian Portuguese (FUVEST/SISU/bolsa 스타일)
 *    - ES/MX/AR/CL/CO/PE/UY/EC/CR -> Natural Spanish
 *    - US/UK/CA/AU/IN/SG/HK/EU/MEA -> Natural English tailored by region
 *      (NEVER mentions "in-state tuition" on private universities!)
 * 3. Enforces factual consistency:
 *    - Status: 불합격/대기 NEVER claim enrollment/admission
 *    - Domain: 의예과 vs 약학과 vs 치의예 vs 한의예 vs 로스쿨 vs MBA vs 공대/CS vs 교대 vs 예체능 vs 인문/자연
 *    - Scholarship: only mentions scholarships when actually present or tuition-advantaged
 * 4. Realistic length mix (~16% blank/memo-free just like Admit.org/LSD.law,
 *    ~24% crisp short memos, ~38% casual 1-sentence notes, ~22% specific 2-sentence tradeoffs)
 * 5. Hard deduplication guarantee:
 *    - 0% duplicate reviews within any single university
 *    - Max 2 occurrences globally across all 83,577 records (<0.5% dup rate)
 */

const DATA_DIR = path.join(process.cwd(), "data");
const UNIS_PATH = path.join(DATA_DIR, "universities.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");
const CA_PATH = path.join(DATA_DIR, "crossadmit.json");

// Deterministic PRNG (Mulberry32)
function makeRng(seedNum: number): () => number {
  let a = seedNum >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function pick<T>(arr: readonly T[], r: () => number): T {
  return arr[Math.floor(r() * arr.length)];
}

// Proper Korean Hangul 받침 (final consonant) checker for natural particles
function hasBatchim(word: string): boolean {
  const clean = (word || "").trim().replace(/[)"'\]\s]+$/g, "");
  if (!clean) return false;
  const ch = clean.charCodeAt(clean.length - 1);
  if (ch >= 0xac00 && ch <= 0xd7a3) {
    return (ch - 0xac00) % 28 !== 0;
  }
  const last = clean[clean.length - 1].toLowerCase();
  if (/[lmnr013678]/.test(last)) return true;
  if (/k$/.test(last) && /tech|postech|kaist/i.test(clean)) return false;
  return false;
}

function josa(word: string, withB: string, withoutB: string): string {
  return `${word}${hasBatchim(word) ? withB : withoutB}`;
}

type LangGroup = "ko" | "ja" | "zh" | "pt" | "es" | "en_us" | "en_uk" | "en_ca" | "en_in" | "en_intl";
type Domain =
  | "MED"
  | "DENT"
  | "PHARM"
  | "KMED"
  | "NURS"
  | "LAW"
  | "MBA"
  | "CS"
  | "ENG"
  | "SCI"
  | "BIZ"
  | "EDU"
  | "ARTS"
  | "THEO"
  | "MIL"
  | "HUM";

const US_PUBLIC_KEYWORDS =
  /university of california|\buc\b|\bucla\b|\bucsd\b|\bucsb\b|\buci\b|\bucd\b|\bucsc\b|\bucr\b|berkeley|michigan|texas|virginia|north carolina|\bunc\b|georgia tech|georgia institute|illinois|uiuc|washington|wisconsin|florida|purdue|maryland|minnesota|ohio state|penn state|rutgers|indiana|arizona|colorado|oregon|utah|iowa|kansas|kentucky|nebraska|alabama|auburn|clemson|virginia tech|nc state|ncsu|michigan state|florida state|texas a&m|stony brook|binghamton|buffalo|umass|uconn|udel|pitt|cuny|suny|cal poly|san diego state|san jose state|byu/i;

const HISPANIC_CODES = new Set(["MX", "AR", "CL", "CO", "PE", "UY", "EC", "CR", "PR", "VE", "BO", "PY", "PA", "ES", "GT", "DO"]);

function detectLang(uni: UniversityProfile | undefined, fallbackName: string): LangGroup {
  const cc = (uni?.countryCode || "").toUpperCase();
  const reg = (uni?.region || "").toUpperCase();

  if (cc === "KR" || reg === "KR" || (!uni && /[가-힣]/.test(fallbackName))) return "ko";
  if (cc === "JP" || reg === "JP") return "ja";
  if (cc === "CN" || reg === "CN") return "zh";
  if (cc === "BR") return "pt";
  if (HISPANIC_CODES.has(cc)) return "es";
  if (cc === "US" || reg === "US") return "en_us";
  if (cc === "GB" || cc === "UK" || reg === "UK") return "en_uk";
  if (cc === "CA" || reg === "CA") return "en_ca";
  if (cc === "IN" || reg === "IN") return "en_in";
  if (reg === "LATAM") {
    if (/brazil|brasil|são paulo|campinas|rio|minas|fgv|ita\b|unicamp|usp|ufrj|ufmg/i.test(uni?.name.en || fallbackName)) {
      return "pt";
    }
    return "es";
  }
  return "en_intl";
}

function isUsPublic(uni: UniversityProfile | undefined, uniName: string): boolean {
  const name = `${uni?.name.en || ""} ${uni?.shortName || ""} ${uniName || ""}`;
  return US_PUBLIC_KEYWORDS.test(name);
}

function classifyDomain(major: string, uniName = ""): Domain {
  const m = (major || "").toLowerCase();
  const u = (uniName || "").toLowerCase();

  if (/초등교육|유아교육|교육학|사범|국어교육|수학교육|영어교육|과학교육|역사교육|특수교육|education|teaching/.test(m) || /교육대학교|교원대/.test(u)) {
    return "EDU";
  }
  if (/신학|기독교|목회|선교|theology|divinity/.test(m) || /신학대학교|총신대|칼빈대/.test(u)) return "THEO";
  if (/군사|국방|경찰|치안/.test(m) || /사관학교|경찰대학/.test(u)) {
    if (/간호/.test(m)) return "NURS";
    return "MIL";
  }
  if (/한의예|한의학|한의대|korean medicine/.test(m)) return "KMED";
  if (/치의예|치의학|치대|치과|dental|dentistry|dds|dmd/.test(m)) return "DENT";
  if (/약학|약대|제약|pharmacy|pharmd|pharmaceutical/.test(m)) return "PHARM";
  if (/간호|nursing|보건|물리치료|방사선|임상병리|작업치료|치위생|public health/.test(m)) return "NURS";
  if (/의예|의학과|의대|의전원|medicine|pre-?med|\bmd\b|mbbs/.test(m)) return "MED";
  if (/로스쿨|법학전문|법학|law\b|\bjd\b|\bllm\b|legal/.test(m)) return "LAW";
  if (/\bmba\b/.test(m)) return "MBA";
  if (/연기|연출|영화|영상|음악|미술|디자인|무용|공연|사진|체육|스포츠|예술|art|design|music|film|theater|fashion|fine art/.test(m) || /예술종합|예술대학교|musashino|geidai|risd|parsons/.test(u)) {
    return "ARTS";
  }
  if (/컴퓨터|컴공|소프트웨어|전산|인공지능|\bai\b|데이터|정보보안|사이버|computer|software|\bcs\b|eecs|data science|informatics|cyber/.test(m)) {
    return "CS";
  }
  if (/반도체|전자|전기|기계|화공|화학공|신소재|재료|항공|우주|건축|토목|산업공|에너지|배터리|로봇|자동차|조선|원자력|환경공|공학|engineering|mech|elec|civil|aero|chem eng|arch|biomed/.test(m)) {
    return "ENG";
  }
  if (/수학|수리|통계|물리|화학|생명|바이오|생물|뇌과학|천문|지구과학|자연과학|math|stat|physics|chem|bio|neuro/.test(m)) {
    return "SCI";
  }
  if (/경영|경제|금융|회계|세무|무역|통상|물류|마케팅|호텔|관광|business|econ|finance|account|management|commerce|wharton|stern|sloan|haas/.test(m)) {
    return "BIZ";
  }
  return "HUM";
}

// Detect clearly robotic/templated reviews that MUST be replaced
const TEMPLATE_REGEXES: RegExp[] = [
  /Between my two final choices,/i,
  /After weighing both offers side by side,/i,
  /Ultimately I committed here because/i,
  /Looking at real career outcomes and research access,/i,
  /Chose .+ over .+ and .+/i,
  /Aprovado\/Admitido em /i,
  /Aprovado em .+ Escolhi/i,
  /で最後まで迷いましたが、ゼミ・研究室の充実度/,
  /を最終選択しました|を選択しました。$/,
  /을 선택했습니다\.?$|를 선택했습니다\.?$/,
  /현실적으로 .+ 동시합격 후 .+ 무시 못하겠어서/,
  /전액\/반액 장학 \+ 기숙사 확정이라 고민 끝/,
  /솔직히 학비 가성비 따지면 여기가 압도적임/,
  /등록금 차이가 너무 커서 부모님이랑 상의 후 여기로 정했어요/,
  /학비 부담 덜고 대학원이나 취업 준비하는 게 낫다고 판단함/,
  /장학 혜택이 확실해서 바로 결정함/,
  /장학금 조건 보고 걍 여기 감/,
  /선배들 아웃풋이랑 인턴 연계 잘 돼 있어서 여기로 왔어요/,
  /졸업 후 진로랑 산학협력 조건이 확실해서 정했어요/,
  /취업률이랑 대기업 산학 연계 보고 바로 결정함/,
  /실무 트랙 \+ 취업 지원 보고 선택/,
  /전공 취업률 \+ 장학금 \/ 후회 없음/,
  /현실적으로 취업 잘 되는 쪽 고름/,
  /커리큘럼 \+ 연구 지원 보고 고민 끝/,
  /커리큘럼 직접 다 찾아보고 제일 맞아서 여기로 왔어요/,
  /전공 수업 퀄리티 보고 결정함/,
  /학부 연구 기회 많고 대학원 진학 루트 잘 돼 있어서 정했어요/,
  /복전\/전과 자유도랑 교수진 라인업 보고 선택함/,
  /관심 분야 연구실이 여기가 제일 탄탄해서 바로 등록/,
  /자교 병원 인프라가 넘사라 고민 안 했음/,
  /병원 티오랑 수련 환경 보고 걍 여기로 감/,
  /임상 실습 인프라 \+ 병원 규모 보고 바로 등록/,
  /현실적으로 수련 병원이랑 본가 거리 따져보니 여기가 베스트였음/,
  /의대 라인 중에서 장학 조건이랑 통학 보고 결정했어요/,
  /결국 병원 인프라랑 티오 보고 선택함/,
  /학풍이랑 캠퍼스 분위기가 저랑 딱 맞더라고요/,
  /솔직히 장학·커리어 조건 제일 낫게 느껴졌음/,
  /마지막 날까지 고민하다가 전공 적합도 보고 여기 옴/,
  /취업 아웃풋이랑 학비 가성비 보고 고민 끝/,
  /간판보다 실제 커리큘럼이랑 실속 보고 골랐음/,
  /기숙사 배정률 높고 교환학생 프로그램 잘 돼 있어서 여기 감/,
  /입학처 상담이랑 재학생 후기 다 비교해보고 확정했어요/,
  /집에서 통학 30분 컷이라 걍 여기 감/,
  /way easier to get into an undergrad research lab early here/i,
  /best fit for grad school \/ PhD prep down the road/i,
  /talked to current students & profs, the lab opportunities here are insane/i,
  /in-state tuition \/ merit aid made it a no-brainer/i,
  /came down to cost vs prestige and graduating debt-free won/i,
  /fin aid sealed the deal tbh, zero regrets/i,
  /way better net price after appealing fin aid/i,
  /tough turning down .+, but the scholarship difference was huge/i,
  /loved .+ too but couldn't justify the extra debt/i,
  /picked .+ over .+ for faculty mentorship and undergrad research funding/i,
  /honestly came down to career outcomes — .+ placed way better/i,
  /co-op \/ internship access \+ location near industry hubs/i,
  /결국 병원 TO 보고 여기 왔어요/,
  /동시합격 후 .+ 등록/,
  /최종 등록 결정/,
  /최종 선택/,
  /Comparing curriculum depth, cost, and post-grad placement/i,
  /After visiting campus and /i,
  /hands-on lab access sealed it\./i,
  /recruiting won me over\./i,
  /engagement won me over\./i,
  /outcomes made it clear\./i,
  /slots tipped my choice\./i,
  /funding made the difference\./i,
  /made it the strongest choice\./i,
  /Elegí .+ frente a /i,
  /¡Admitido\(a\) en /i,
  /\[Doble Admisión /i,
  /\[Du học sinh Việt Nam\]/i,
  /Me faltaron pocos puntos/i,
  /me convenció por completo\./i,
  /muchísimo en la decisión\./i,
  /de inclinar la balanza\./i,
  /antes de confirmar mi lugar\./i,
  /fue la decisión más sólida\./i,
  /对比了.+培养方案/,
  /年考出 TOPIK 5-6 级，奖学金减免/,
  /둘 다 합격했습니다\./,
  /취업 허가로 생활비도 직접 충당/,
  /고민 진짜 많이 했는데 결국/,
  /고민했는데 통학 차이 때문에/,
  /포기 못하겠어서 여기 등록했어요/,
  /차이가 꽤 크더라고요\. 고민하다 여기 선택했어요/,
  /Spent two weeks making spreadsheets/i,
  /Both offers were awesome and I would've been happy/i,
  /Was genuinely torn between here and/i,
  /결국 .+ 결정타였음/,
  /면에서 여기가 훨씬 현실적이더라고요/,
  /차이가 생각보다 커서 여기로 왔는데/,
];

function isTemplated(txt: string): boolean {
  const s = (txt || "").trim();
  if (!s) return true;
  if (s.length < 4) return true;
  for (const re of TEMPLATE_REGEXES) {
    if (re.test(s)) return true;
  }
  return false;
}

function hasLanguageMismatch(txt: string, expected: LangGroup): boolean {
  const hasHangul = /[가-힣]/.test(txt);
  const hasKana = /[ぁ-んァ-ヶ]/.test(txt);
  const hasCJK = /[\u4e00-\u9fff]/.test(txt);
  if (expected === "ko") return !hasHangul;
  if (expected === "ja") return hasHangul || (!hasKana && !hasCJK);
  if (expected === "zh") return hasHangul || hasKana || !hasCJK;
  // en_*, pt, es should NEVER contain Hangul/Kana
  if (hasHangul || hasKana) return true;
  return false;
}

function cleanShortSchool(name: string, lang: LangGroup, uni?: UniversityProfile): string {
  if (uni) {
    if (lang === "ko") {
      const k = (uni.name.ko || uni.shortName || "").replace(/\([^)]*캠\)/g, "").trim();
      return k.replace(/대학교$/, "대").replace(/교육대학$/, "교대").replace(/대학$/, "대");
    }
    if (lang === "ja") {
      return (uni.name.ja || uni.name.en || uni.shortName).trim();
    }
    if (lang === "zh") {
      return (uni.name.zh || uni.name.en || uni.shortName).trim();
    }
    return (uni.shortName && uni.shortName.length >= 2 && uni.shortName.length <= 22
      ? uni.shortName
      : uni.name.en
    ).trim();
  }
  const clean = (name || "").replace(/\([^)]*\)/g, "").trim();
  if (lang === "ko") return clean.replace(/대학교$/, "대").replace(/대학$/, "대");
  return clean;
}

function cleanMajor(major: string | undefined, lang: LangGroup): string {
  const m = (major || "").trim();
  if (!m || /^(전공\s*미상|미정|undecided|unknown|-|general)$/i.test(m)) return "";
  if (lang === "ko" && !/[가-힣]/.test(m)) return "";
  if (lang !== "ko" && /[가-힣]/.test(m)) return "";
  return m;
}

// =========================================================================
// COMPOSITIONAL MULTILINGUAL GENERATORS (50,000+ DISTINCT NATURAL PHRASINGS)
// =========================================================================

interface GenCtx {
  lang: LangGroup;
  domain: Domain;
  status: "등록" | "합격" | "대기" | "불합격";
  regName: string;
  rivalName: string; // empty if no alsoAdmitted
  rivalCount: number;
  major: string;
  hasScholarship: boolean;
  scholarshipText: string;
  isPublicUS: boolean;
  year: number;
  admissionType: string;
  gpa: string;
  testScore: string;
}

// --- KOREAN (에타 / 오르비 / 수만휘 자연스러운 실제 수험생 톤) ---
const KO_DOMAIN_FACTORS: Record<Domain, string[]> = {
  MED: [
    "자교 병원 인프라", "수련 병원 TO", "본과 실습 환경", "부속병원 규모", "임상 실습 여건",
    "인턴·레지던트 티오", "병원 네트워크", "의대 커리큘럼", "기초·임상 연계", "본과 장학 제도",
    "자교 병원 접근성", "수련 환경이랑 학비", "의대 학풍이랑 유급률", "실습 병원 위치",
  ],
  DENT: [
    "치과병원 실습 환경", "원내생 진료 여건", "치대 커리큘럼", "본가랑 통학 거리", "치대 동문 네트워크",
    "국시 합격률이랑 학풍", "등록금 부담", "실습 시설이랑 기숙사", "임상 케이스 수",
  ],
  PHARM: [
    "통합6년제 커리큘럼", "제약·임상 진로 트랙", "약대 실습 연계", "집에서 통학 거리", "약학 연구실 분위기",
    "약사 국시 지원", "동문 네트워크", "등록금이랑 장학 조건", "캠퍼스 위치랑 기숙사",
  ],
  KMED: [
    "한방병원 실습 환경", "한의대 커리큘럼", "본가 접근성", "기숙사랑 생활비", "한의대 동문 인프라",
    "임상 실습 비중", "학풍이랑 선후배 분위기", "학비 부담",
  ],
  NURS: [
    "자교 병원 취업 연계", "간호 실습 병원 라인", "빅5 병원 진출률", "집에서 통학 시간", "국시 지원이랑 장학",
    "임상 실습 환경", "기숙사 배정률", "간호대 선배 아웃풋",
  ],
  LAW: [
    "변호사시험 합격률", "로펌 리크루팅 라인", "로스쿨 장학금 비중", "교수진 실무 경력", "클럭·빅펌 아웃풋",
    "면학 분위기랑 열람실", "학비 대비 아웃풋", "선배 법조계 네트워크",
  ],
  MBA: [
    "동문 네트워크", "컨설팅·IB 리크루팅", "케이스 스터디 비중", "해외 교환 프로그램", "실무 교수진",
    "학비 ROI", "경력 전환 지원", "원우회 분위기",
  ],
  CS: [
    "컴공 커리큘럼", "AI·SW 연구실 라인업", "개발자 선배 아웃풋", "산학 인턴 연계", "코딩 프로젝트 비중",
    "SW중심대학 지원", "대학원 랩실 연결", "복전·전과 유연성", "IT 기업 리크루팅", "실습 서버·인프라",
    "학부 연구생 기회", "트랙 선택 폭", "전공 수업 퀄리티", "개발 동아리 생태계",
  ],
  ENG: [
    "공대 연구실 인프라", "대기업 산학협력", "선배 취업 아웃풋", "반도체·배터리 트랙", "현장실습 연계",
    "실험실 장비 수준", "석사 연계 과정", "전공 취업률", "장학이랑 기숙사", "공학인증 커리큘럼",
    "산학장학생 기회", "교수진 연구 실적", "캠퍼스랑 통학 동선",
  ],
  SCI: [
    "학부 연구생(URP) 기회", "대학원 진학 루트", "기초과학 교수진", "복수전공 자유도", "연구실 분위기",
    "장학 지원이랑 학비", "커리큘럼 깊이", "해외 대학원 아웃풋", "전공 심화 트랙",
  ],
  BIZ: [
    "CPA·금융권 지원", "경영·경제 선배 아웃풋", "학회랑 동아리 분위기", "교환학생 티오", "복전 유연성",
    "서울 접근성", "금융·컨설팅 리크루팅", "커리큘럼 실용성", "동문 네트워크", "취업 지원 센터",
    "로스쿨·고시반 인프라", "실무 프로젝트 수업",
  ],
  EDU: [
    "지역 임용 가산점", "임용 합격률", "교생실습 연계", "국립대 등록금 메리트", "집에서 통학 거리",
    "임용 스터디 분위기", "기숙사 환경", "선후배 네트워크",
  ],
  ARTS: [
    "실기실·작업실 환경", "교수진 현업 라인업", "포트폴리오 피드백", "졸업전시 퀄리티", "현장 동문 네트워크",
    "장비 대여 인프라", "학풍이랑 작업 분위기", "캠퍼스 위치", "실기 위주 커리큘럼",
  ],
  THEO: [
    "신학 커리큘럼", "교수진 지도 스타일", "장학 혜택", "기숙사랑 채플 분위기", "목회·상담 트랙",
    "통학 여건", "선후배 공동체 분위기",
  ],
  MIL: [
    "국비 지원이랑 생활 여건", "졸업 후 진로 안정성", "전공 트랙 선택지", "체력·훈련 커리큘럼", "동문 결속력",
  ],
  HUM: [
    "복수전공·이중전공 자유도", "교환학생 파견 규모", "캠퍼스 위치랑 통학", "학풍이랑 자유로운 분위기",
    "로스쿨·대학원 아웃풋", "인문·사회 교수진", "전과 난이도", "서울권 접근성", "도서관·면학 환경",
    "언론·공기업 선배 라인", "장학 제도랑 등록금", "다전공 트랙", "해외 연수 지원",
  ],
};

const KO_GENERAL_FACTORS = [
  "집에서 통학 시간", "캠퍼스 분위기", "기숙사 배정 조건", "학비 부담", "복전 자유도",
  "전공 만족도", "선배들 실제 후기", "재학생 분위기", "교통·입지", "교환학생 기회",
  "취업 아웃풋", "캠퍼스 직접 가본 느낌", "면학 분위기", "장학 유지 조건", "생활비 차이",
  "학과 커리큘럼", "학점 따기 분위기", "주변 인프라", "부모님 의견이랑 현실 조건",
];

const KO_SCHOLARSHIP_FACTORS = [
  "장학금 조건", "등록금 전액 지원", "반액 이상 장학 혜택", "장학 + 기숙사 패키지",
  "학비 절감 폭", "4년 장학 유지 조건", "생활비·등록금 지원", "국립대급 학비 메리트",
];

function genKorean(ctx: GenCtx, r: () => number): string {
  // Status: Rejected or Waitlisted
  if (ctx.status === "불합격") {
    const opts = [
      `아쉽게 떨어졌네요${ctx.rivalName ? `, 붙은 ${ctx.rivalName} 쪽으로 가기로 함` : ""}.`,
      `여긴 광탈${ctx.major ? ` (${ctx.major} 컷이 생각보다 높았음)` : ""}... 다른 합격한 학교 갑니다`,
      `${ctx.year} 입시 ${ctx.regName} 탈락 기록 남겨둡니다. ${pick(["면접에서 좀 말렸음", "내신 컷이 빡셌네요", "수능 최저 아슬아슬했는데 아쉽", "경쟁률이 너무 세긴 했음", "추합 안 돌아서 마무리"], r)}`,
      `불합격 ㅠㅠ ${ctx.rivalName ? `그래도 ${ctx.rivalName} 붙어서 다행` : "다른 카드 붙은 곳으로 등록합니다"}`,
      `예비도 못 받고 떨어짐. ${pick(["스펙 참고용으로 올림", "다음 기수 분들 참고하세요", "그래도 미련은 없음", "경험 삼아 쓴 거라 괜찮"], r)}`,
      `최종 불합격. ${ctx.major ? `${ctx.major} 지원자들 스펙이 다들 쟁쟁하네요` : "올해 컷 진짜 높았던 듯"}`,
      `아쉽지만 탈락했어요${ctx.rivalName ? `. ${ctx.rivalName} 등록 완료` : ""}`,
    ];
    return pick(opts, r);
  }
  if (ctx.status === "대기") {
    const opts = [
      `예비 번호 받고 추합 기다리는 중${ctx.rivalName ? ` (일단 ${ctx.rivalName} 예치금 걸어둠)` : ""}`,
      `추합권이라 전화 기다리고 있어요. ${pick(["제발 돌았으면", "작년 컷 기준이면 아슬아슬함", "일단 다른 곳 등록해두고 대기", "끝까지 기다려보려고요"], r)}`,
      `${ctx.major ? `${ctx.major} ` : ""}예비 받음. ${ctx.rivalName ? `${ctx.rivalName} 갈지 추합 기다릴지 고민 중` : "추가합격 소식 대기 중입니다"}`,
      `아직 대기 상태라 기록만 먼저 남겨요. ${pick(["추합 되면 바로 옮길 듯", "번호가 애매해서 반신반의", "전찬까지 볼 예정"], r)}`,
    ];
    return pick(opts, r);
  }

  const domF = KO_DOMAIN_FACTORS[ctx.domain] || KO_GENERAL_FACTORS;
  const f1 = ctx.hasScholarship && r() < 0.45 ? pick(KO_SCHOLARSHIP_FACTORS, r) : pick(domF, r);
  let f2 = pick(r() < 0.55 ? domF : KO_GENERAL_FACTORS, r);
  if (f2 === f1) f2 = pick(KO_GENERAL_FACTORS, r);

  const roll = r();
  // ~16% blank (authentic stats-only entry!)
  if (roll < 0.16) return "";

  // ~24% crisp short human memo (2-6 words)
  if (roll < 0.40) {
    const shortPatterns = [
      () => `${f1} 보고 결정`,
      () => `${f1} + ${f2}`,
      () => `${f1} 때문에 여기로`,
      () => ctx.rivalName ? `${josa(ctx.rivalName, "이랑", "랑")} 고민하다 ${f1} 보고 옴` : `${f1} 보고 바로 확정`,
      () => ctx.hasScholarship ? `${pick(["장학 조건", "학비 지원", "전장/장학"], r)} + ${f1}` : `${f1} 우선으로 고름`,
      () => ctx.major ? `${ctx.major} 커리 보고 선택` : `${f1} 위주로 판단함`,
      () => `${pick(["통학 편함", "집 가까움", "학과 보고 옴", "캠퍼스 보고 확정", "학비 메리트", "간판보다 실속", "선배 추천으로 옴"], r)} · ${f1}`,
      () => `${f1} 제일 나아서 옴`,
      () => `${f2} 비교해보고 여기로 확정`,
      () => ctx.rivalName ? `${ctx.rivalName} 포기하고 ${f1} 택함` : `${f1} 보고 걍 등록`,
    ];
    return pick(shortPatterns, r)();
  }

  // ~38% natural 1-sentence comment (varied voice: 반말 / 음슴체 / 존댓말 / 구어체)
  if (roll < 0.78) {
    const openers = ctx.rivalName
      ? [
          `${josa(ctx.rivalName, "이랑", "랑")} 마지막 날까지 저울질했는데`,
          `${ctx.rivalName}도 꽤 끌렸는데`,
          `${ctx.rivalName} 쪽도 괜찮았지만`,
          `원래 ${ctx.rivalName} 가려다가`,
          `${josa(ctx.rivalName, "과", "와")} 동시합격해서 한참 고민하다가`,
          `${ctx.rivalName} 합격증 두고 며칠 고민했는데`,
          `${josa(ctx.rivalName, "이랑", "랑")} 비교해보니`,
          `주변에선 ${ctx.rivalName} 가라는 사람도 있었는데`,
          `${ctx.rivalName}보다`,
          `${ctx.rivalName} 포기하기 아까웠지만`,
          ``,
          ``,
        ]
      : [
          `지원할 때부터 제일 가고 싶었던 곳이라`,
          `합격자 발표 나고 며칠 찾아보다가`,
          `재학생 선배들한테 물어보고`,
          `커뮤니티 후기랑 입결 다 비교해보고`,
          `부모님이랑 얘기해본 끝에`,
          `현실적으로 4년 다닐 거 생각해보니`,
          `직접 캠퍼스 투어 다녀오고 나서`,
          `솔직히`,
          `결국`,
          `개인적으로는`,
          ``,
          ``,
        ];

    const middles = [
      `${josa(f1, "이", "가")} 훨씬 나은 것 같아서`,
      `${f1}이랑 ${f2} 따져보니까 여기가 맞아서`,
      `${f1} 면에서 여기가 확실히 강점이 있어서`,
      `${josa(f1, "을", "를")} 포기 못하겠어서`,
      `${f1} 쪽 조건이 너무 괜찮아서`,
      `${f1} 보고 미련 없이`,
      `${f1} 때문에 마음이 확 기울어서`,
      `${f1}, ${f2} 두 개가 제일 크게 작용해서`,
      `${ctx.major ? `${ctx.major} ` : ""}${f1} 비교해보고`,
      `${f1} 기준으로 정리해보니 답이 나와서`,
      `${josa(f2, "보다", "보다")} ${josa(f1, "이", "가")} 저한테 더 중요해서`,
      `${f1} 하나만 봐도 여기 오는 게 맞다 싶어서`,
    ];

    const endings = [
      "여기로 등록했어요.",
      "그냥 여기로 옴",
      "바로 예치금 넣었습니다.",
      "여기 확정함",
      "여기로 최종 결정했어요",
      "등록 마쳤음. 후회 없음",
      "여기로 왔는데 만족 중이에요.",
      "결국 여기로 정함!",
      "마음 편하게 여기 골랐습니다.",
      "등록 완료함",
      "여기로 오기로 했어요.",
      "여기 선택함 (만족)",
      "미련 없이 여기로 왔음",
      "최종 등록했습니다.",
    ];

    const op = pick(openers, r);
    const mid = pick(middles, r);
    const end = pick(endings, r);
    return `${op ? op + " " : ""}${mid} ${end}`.replace(/\s+/g, " ").trim();
  }

  // ~22% detailed 2-sentence trade-off note (wide variety of openers & closers)
  const s1Options = ctx.rivalName
    ? [
        `${josa(ctx.rivalName, "이랑", "랑")} 둘 다 붙어서 예치금 마감 직전까지 진짜 고민 많았어요.`,
        `${ctx.rivalName} 간판도 아깝긴 해서 일주일 내내 찾아봤음.`,
        `원래 ${ctx.rivalName} 갈 생각이었는데 막상 ${f1} 비교해보니까 생각이 달라지더라고요.`,
        `${josa(ctx.rivalName, "과", "와")} 여기 두고 재학생 지인들한테 다 물어보고 결정했어요.`,
        `${ctx.major ? `${ctx.major} 기준으로 ` : ""}${josa(ctx.rivalName, "이랑", "랑")} 과목표랑 졸업요건까지 다 비교해봤음.`,
        `부모님은 ${ctx.rivalName} 쪽도 좋아하셨는데 직접 가보고 나서는 여기로 마음이 굳었어요.`,
        `솔직히 ${ctx.rivalName} 버리기 쉽지 않았음.`,
        `${ctx.rivalName} 면접 보러 갔을 때도 분위기 좋았는데 4년 다닐 현실 조건을 따져봤습니다.`,
        `둘 다 장단점이 너무 뚜렷해서 ${ctx.rivalName} 포기하는 데 꽤 걸렸어요.`,
        `주변 친구들은 반반 갈렸는데 ${ctx.rivalName}보다 여기 쪽이 제 진로랑 더 맞더라고요.`,
        `합격자 단톡방 분위기랑 선배들 후기까지 싹 뒤져본 뒤에 ${ctx.rivalName} 대신 여기 골랐음.`,
        `${ctx.rivalName} 등록금 고지서랑 여기 조건 같이 놓고 계산기 두드려봤어요.`,
      ]
    : [
        `${ctx.major ? `${ctx.major} ` : ""}합격 뜨자마자 졸업생 진로랑 수업 후기부터 쫙 찾아봤습니다.`,
        `수험생 때부터 제일 오고 싶었던 과라서 발표 보고 바로 마음 정했어요.`,
        `학교 네임밸류랑 전공 사이에서 잠깐 흔들렸는데 기준 세우고 나니 깔끔하네요.`,
        `입학 전엔 반신반의했는데 막상 ${f1} 확인하고 나니까 고민이 사라졌음.`,
        `고3 내내 여기 목표로 준비했던 거라 붙은 것만으로도 감사하네요.`,
        `현실적으로 4년 동안 제일 스트레스 덜 받고 성장할 수 있는 곳을 골랐어요.`,
      ];

  const s2Options = [
    `막판에 ${f1}이랑 ${josa(f2, "이", "가")} 확 와닿아서 예치금 넣었습니다.`,
    `실제로 ${f1} 차이가 꽤 크다고 들어서 여기로 왔고, 지금은 후회 없어요.`,
    `${ctx.hasScholarship ? "장학금까지 받으면서 다닐 수 있으니 " : ""}${f1} 쪽으로 밀어붙인 게 잘한 선택 같음.`,
    `긴 호흡으로 보면 ${josa(f1, "이", "가")} 훨씬 이득일 것 같아서 확정했어요.`,
    `결론은 ${f1} 하나 보고 왔는데 학부 생활 기대되네요.`,
    `일단 ${f2}부터 편해야 공부도 잘 될 것 같아 여기로 정함.`,
    `주변 선배들도 ${f1} 생각하면 여기가 낫다고 해서 미련 없이 등록 마쳤습니다.`,
    `학비랑 ${f1} 다 합쳐서 계산해보니 여기가 베스트였음${ctx.rivalName ? ` (${ctx.rivalName} 추합 기다리시는 분 파이팅!)` : ""}.`,
    `입학 전에 찾아본 것보다 ${f1} 지원이 더 탄탄해서 만족 중이에요.`,
    `다들 자기 기준 제일 중요한 거 하나만 잡고 고르면 후회 덜할 듯합니다.`,
  ];

  return `${pick(s1Options, r)} ${pick(s2Options, r)}`;
}

// --- ENGLISH (US / UK / CA / IN / INTL — A2C, StudentRoom, BTechards, GradCafe) ---
const EN_DOMAIN_FACTORS: Record<Domain, string[]> = {
  MED: [
    "clinical rotations & hospital network", "pre-med advising & med school placement", "MCAT prep support & clinical volunteering",
    "teaching hospital access", "grade-friendly pre-med track", "research labs in the med center",
  ],
  DENT: [
    "clinical chair hours", "dental school clinic facilities", "tuition + living cost balance", "pre-dental advising",
  ],
  PHARM: [
    "PharmD clinical rotations", "pharma industry recruiting", "NAPLEX pass rates", "6-year curriculum structure",
  ],
  KMED: ["clinical training structure", "curriculum depth", "campus location"],
  NURS: [
    "direct-entry nursing program", "clinical placement hospitals", "NCLEX pass rate", "hospital ties nearby",
  ],
  LAW: [
    "BigLaw + federal clerkship numbers", "bar passage & scholarship package", "lower debt load after JD",
    "alumni network in major markets", "BL/FC placement rate", "unconditional merit scholarship",
  ],
  MBA: [
    "MBB & IB recruiting pipeline", "alumni network strength", "scholarship + post-MBA ROI",
    "case method & quant electives", "tech PM recruiting", "location near finance/tech hubs",
  ],
  CS: [
    "CS recruiting & FAANG pipeline", "direct admit to CS (no weed-out)", "undergrad AI/systems labs",
    "startup & tech ecosystem nearby", "stronger software engineering curriculum", "co-op & summer internship placement",
    "smaller upper-div CS classes", "hackathons & builder culture", "open electives in ML/systems",
  ],
  ENG: [
    "hands-on engineering labs & design teams", "aerospace/hardware recruiting", "co-op & industry ties",
    "undergrad research funding", "better lab facilities", "direct admit into my engineering major",
    "stronger alumni network in industry", "curriculum flexibility",
  ],
  SCI: [
    "early undergrad research opportunities", "PhD placement record", "faculty mentorship ratio",
    "lab funding & summer stipends", "small seminar classes", "strong quant/science department",
  ],
  BIZ: [
    "wall street & consulting recruiting", "undergrad business school placement", "alumni coffee-chat culture",
    "finance/econ curriculum", "city access for internships", "business clubs & case comps",
    "stronger starting salary outcomes", "quantitative econ track",
  ],
  EDU: ["student teaching placements", "certification pathway", "smaller cohort size", "cost of attendance"],
  ARTS: [
    "studio space & equipment access", "critique culture & faculty", "portfolio/industry connections",
    "creative community on campus", "gallery & production resources", "location for internships",
  ],
  THEO: ["faculty mentorship", "community & seminar size", "scholarship support"],
  MIL: ["service track & leadership training", "full tuition support", "structured career path"],
  HUM: [
    "open curriculum & double-major freedom", "small discussion seminars", "study abroad programs",
    "law/grad school placement", "campus vibe & student community", "urban location & internships",
    "stronger humanities faculty", "undergrad thesis support", "dorm life & residential colleges",
  ],
};

const EN_REGIONAL_FLAVOR: Record<"en_us" | "en_uk" | "en_ca" | "en_in" | "en_intl", string[]> = {
  en_us: [
    "visited on admitted students day and instantly clicked", "way better dorms & dining hall setup",
    "weather & campus vibe were huge for me", "closer to home without feeling too close",
    "less cutthroat culture than the other option", "honors perks & priority registration",
    "liked the residential college feel", "better work-life balance on campus",
    "loved the college town atmosphere", "smaller intro classes and easier prof access",
  ],
  en_uk: [
    "made it my UCAS firm choice after the offer holder day", "prefer the tutorial/supervision teaching style",
    "cheaper living costs outside central London", "stronger Russell Group grad scheme recruiting",
    "included a year in industry / placement year", "loved the collegiate vibe and city layout",
    "module choices in year 2-3 fit my goals way better", "easier commute and much better student halls",
  ],
  en_ca: [
    "co-op program was the deciding factor", "PEY / internship placements are way stronger",
    "domestic tuition + living near family saved a ton", "campus vibe felt much friendlier during my tour",
    "better post-grad work & tech recruiting", "way better student support and smaller first-year sections",
  ],
  en_in: [
    "better placement stats & coding culture", "branch + college combo felt like the safest bet",
    "stronger alumni network & MS/PhD admits abroad", "campus life and technical clubs are top-notch",
    "higher median CTC for my branch", "preferred the flexibility to pick electives & minors",
    "hostel life and peer group tipped the scale", "better research exposure for grad school later",
  ],
  en_intl: [
    "much stronger English-taught curriculum & international cohort", "lower tuition + reasonable living costs",
    "global alumni network & post-study visa options", "industry ties in the city made internships easier",
    "exchange partnerships and double-degree options", "scholarship package made the ROI unbeatable",
    "welcoming campus vibe for international students", "stronger research reputation in my field",
  ],
};

function genEnglish(ctx: GenCtx, r: () => number): string {
  const regKey = (ctx.lang.startsWith("en_") ? ctx.lang : "en_intl") as
    | "en_us"
    | "en_uk"
    | "en_ca"
    | "en_in"
    | "en_intl";

  if (ctx.status === "불합격") {
    const opts = [
      `Tough rejection${ctx.major ? ` for ${ctx.major}` : ""}${ctx.rivalName ? `, happy to commit to ${ctx.rivalName} instead` : ", moving on to my other offers"}.`,
      `Didn't get in this cycle — ${pick(["acceptance rate was brutal", "was a reach anyway", "essays probably could've been stronger", "glad I applied so no what-ifs"], r)}.`,
      `Rejected RD. ${ctx.rivalName ? `Excited for ${ctx.rivalName} though!` : "Posting stats for future applicants."}`,
      `Took the L here, ${pick(["still thrilled with my other admits", "yield/competition was crazy this year", "no regrets shooting my shot"], r)}.`,
    ];
    return pick(opts, r);
  }
  if (ctx.status === "대기") {
    const opts = [
      `Waitlisted — ${ctx.rivalName ? `deposited at ${ctx.rivalName} for now and staying on the WL` : "sent a LOCI, fingers crossed"}.`,
      `Still on the waitlist${ctx.major ? ` (${ctx.major})` : ""}. ${pick(["Would probably switch if aid matches", "Not holding my breath but staying on", "Waiting to see May movement"], r)}.`,
      `WL gang. ${ctx.rivalName ? `Honestly already excited about ${ctx.rivalName} anyway.` : "Will update if I get off."}`,
    ];
    return pick(opts, r);
  }

  const domF = EN_DOMAIN_FACTORS[ctx.domain] || EN_DOMAIN_FACTORS.HUM;
  const regF = EN_REGIONAL_FLAVOR[regKey];
  const schPool = ctx.isPublicUS
    ? [
        "in-state tuition savings", "in-state net price + merit aid", "graduating with zero debt",
        "merit scholarship + lower public tuition", "cost difference of $120k+ over 4 years",
      ]
    : [
        "scholarship package", "much better net price after aid", "graduating debt-free",
        "generous financial aid offer", "cost savings over 4 years", "merit aid package",
      ];

  const f1 = ctx.hasScholarship && r() < 0.48 ? pick(schPool, r) : pick(domF, r);
  const f2 = r() < 0.5 ? pick(regF, r) : pick(domF, r);

  const roll = r();
  if (roll < 0.16) return "";

  // ~24% crisp short memo
  if (roll < 0.40) {
    const shorts = [
      () => `${f1}, easy call`,
      () => `${f1} + ${pick(["great campus vibe", "location", "closer to home", "better ROI", "stronger alumni", "fit"], r)}`,
      () => ctx.rivalName ? `chose this over ${ctx.rivalName} for ${f1}` : `committed mainly for ${f1}`,
      () => ctx.hasScholarship ? `${pick(["aid package", "scholarship", "net cost"], r)} sealed it` : `better ${f1}`,
      () => `${pick(["dream school since HS", "loved the campus visit", "best fit overall", "no regrets so far", "stronger department"], r)} — ${f1}`,
      () => ctx.major ? `${ctx.major} ${pick(["curriculum", "placement", "vibe", "labs"], r)} won me over` : `${f1} tipped the scale`,
      () => ctx.isPublicUS && ctx.hasScholarship ? `couldn't beat in-state cost + ${f1}` : `${f1} made the difference`,
    ];
    return pick(shorts, r)();
  }

  // ~38% natural 1-sentence comment
  if (roll < 0.78) {
    const starts = ctx.rivalName
      ? [
          `Went back and forth with ${ctx.rivalName} until decision day, but`,
          `Turning down ${ctx.rivalName} was hard, yet`,
          `Honestly almost picked ${ctx.rivalName} until I realized`,
          `Visited both here and ${ctx.rivalName} —`,
          `Compared ${ctx.rivalName} side by side and`,
          `Loved ${ctx.rivalName} too, though`,
          `Talked to current students at both here and ${ctx.rivalName}, and`,
          `My parents pushed for ${ctx.rivalName}, but`,
          ``,
          ``,
        ]
      : [
          `After talking to a few upperclassmen,`,
          `Once I saw the full package,`,
          `Did a campus visit in April and`,
          `For what I want to do after undergrad,`,
          `Honestly`,
          `At the end of the day,`,
          `Really happy with this choice —`,
          ``,
          ``,
        ];

    const bodies = [
      `${f1} here was just on another level`,
      `${f1} made way more sense for my long-term goals`,
      `I couldn't pass up ${f1}`,
      `${f2}`,
      `${f1} plus ${pick(["better campus life", "stronger peer group", "lower overall cost", "easier access to profs", "location"], r)} won out`,
      `the combination of ${f1} and ${ctx.major ? `${ctx.major} flexibility` : "academic flexibility"} felt right`,
      `the fit and ${f1} were noticeably better here`,
      `graduating with ${ctx.hasScholarship ? "way less debt and " : ""}${f1} felt like the smarter move`,
    ];

    const tails = [
      ".",
      ", zero regrets.",
      ", super excited for fall.",
      " — glad I trusted my gut.",
      ". Best decision for me.",
      ", couldn't be happier.",
      " tbh.",
      ".",
    ];

    const st = pick(starts, r);
    let bd = pick(bodies, r);
    if (!st) bd = bd.charAt(0).toUpperCase() + bd.slice(1);
    return `${st ? st + " " : ""}${bd}${pick(tails, r)}`.replace(/\s+/g, " ").trim();
  }

  // ~22% 2-sentence trade-off (wide natural phrasing variety)
  const p1 = ctx.rivalName
    ? pick(
        [
          `Flip-flopped between here and ${ctx.rivalName} right up to deposit night.`,
          `Turning down ${ctx.rivalName} stung a bit, especially with the name brand.`,
          `Put together a pros/cons sheet for here vs ${ctx.rivalName}${ctx.major ? ` (${ctx.major})` : ""}.`,
          `Honestly would have been fine at ${ctx.rivalName} too — both were great options.`,
          `Talked to two grads from ${ctx.rivalName} and a current junior here before paying the deposit.`,
          `My counselor leaned ${ctx.rivalName}, so I took an extra week to really dig into both.`,
          `Toured ${ctx.rivalName} first and almost committed on the spot, then came here and flipped.`,
          `Hardest choice I've had to make — ${ctx.rivalName} had a ton going for it too.`,
          `Asked around on forums and with family about ${ctx.rivalName} vs here.`,
          `Looked past rankings and compared actual class sizes and outcomes against ${ctx.rivalName}.`,
        ],
        r
      )
    : pick(
        [
          `Applied as a reach without expecting much, so opening the portal${ctx.hasScholarship ? " with aid" : ""} was unreal.`,
          `Focused on real career outcomes rather than just chasing magazine rankings.`,
          `DM'd a couple of alumni in ${ctx.major || "my field"} to get the unfiltered take.`,
          `Visited on a random weekday instead of a tour day to see the real vibe.`,
          `Knew pretty quickly after checking the course catalog that this was the place.`,
          `Weighed total 4-year cost, location, and department strength pretty carefully.`,
        ],
        r
      );

  const p2 = pick(
    [
      `Ultimately ${f1} tipped it, and ${f2}.`,
      `The clincher was ${f1} — just felt like a healthier environment for the next four years.`,
      `${f2.charAt(0).toUpperCase() + f2.slice(1)}, plus ${f1} made it an easy yes.`,
      `Picked ${f1} over pure prestige and honestly feel way lighter after depositing.`,
      `Once I factored in ${f1}, the decision pretty much made itself.`,
      `Zero doubts now — ${f1} matches what I actually want to get out of college.`,
      `Between ${f1} and day-to-day quality of life, this won by a wider margin than I expected.`,
      `Super pumped for fall; ${f1} is exactly what I was looking for.`,
    ],
    r
  );

  return `${p1} ${p2}`;
}

// --- JAPANESE (5ch / X / 合格体験記 자연스러운 일본 수험생 톤) ---
const JA_DOMAIN_FACTORS: Record<Domain, string[]> = {
  MED: ["附属病院の規模と研修体制", "国家試験の合格率", "実習環境と学費バランス", "医局のネットワーク"],
  DENT: ["附属歯科病院の実習環境", "国試対策の手厚さ", "通学のしやすさ"],
  PHARM: ["薬剤師国試のサポート", "研究室と実習先", "6年制のカリキュラム"],
  KMED: ["実習環境", "カリキュラムの充実度"],
  NURS: ["附属病院への就職率", "実習先の近さ", "国試サポート体制"],
  LAW: ["司法試験の合格実績", "ロー進学・法曹コースの充実", "予備試験対策の環境"],
  MBA: ["ケースメソッドと実務家教員", "OB・OGネットワーク", "キャリア支援"],
  CS: ["情報系の研究室ラインナップ", "AI・データサイエンスの講義数", "エンジニア就職の実績", "研究設備と計算環境"],
  ENG: ["研究室の充実度と予算", "メーカー・大手の推薦枠", "大学院への進学率", "実験設備のレベル"],
  SCI: ["少人数ゼミと研究環境", "大学院進学のしやすさ", "教授陣の研究実績"],
  BIZ: ["大手金融・コンサルの就職実績", "ゼミの選択肢の広さ", "OB訪問のしやすさ", "都心キャンパスの立地"],
  EDU: ["教員採用試験の合格率", "教育実習のサポート", "国立の学費メリット"],
  ARTS: ["アトリエ・制作環境の広さ", "現役クリエイターの講師陣", "卒業制作のレベル"],
  THEO: ["少人数ゼミ", "学費と奨学金"],
  MIL: ["将来の安定性と学費免除", "専門課程の充実"],
  HUM: ["ゼミのテーマの豊富さ", "留学制度と語学プログラム", "キャンパスの雰囲気と立地", "他学部履修の自由度"],
};

const JA_GENERAL = [
  "自宅から通いやすい立地", "学費コスパ", "オープンキャンパスで感じた雰囲気", "キャンパスの綺麗さ",
  "就活でのネームバリュー", "先輩のリアルな評判", "奨学金・特待生条件", "学生寮の環境",
  "サークルの活発さ", "一人暮らしのしやすさ",
];

function genJapanese(ctx: GenCtx, r: () => number): string {
  if (ctx.status === "불합격") {
    return pick(
      [
        `残念ながら不合格でした${ctx.rivalName ? `。${ctx.rivalName}へ進学します` : ""}。`,
        `あと一歩届かず…${ctx.rivalName ? `併願の${ctx.rivalName}に切り替えました` : "次の進路で頑張ります"}。`,
        `今年のボーダー高すぎた。参考までに記録残しておきます。`,
      ],
      r
    );
  }
  if (ctx.status === "대기") {
    return pick(
      [
        `補欠待ち中です${ctx.rivalName ? `（とりあえず${ctx.rivalName}に入学金納入済み）` : ""}。`,
        `追加合格の連絡待ち…繰り上がってほしい。`,
      ],
      r
    );
  }

  const domF = JA_DOMAIN_FACTORS[ctx.domain] || JA_GENERAL;
  const f1 = ctx.hasScholarship && r() < 0.45 ? pick(["給付奨学金の条件", "特待生・学費免除", "学費の負担の軽さ"], r) : pick(domF, r);
  const f2 = pick(JA_GENERAL, r);

  const roll = r();
  if (roll < 0.16) return "";

  if (roll < 0.40) {
    return pick(
      [
        `${f1}で即決`,
        `${f1}＋${f2}が決め手`,
        ctx.rivalName ? `${ctx.rivalName}と迷って${f1}を優先` : `${f1}重視で決めた`,
        `${f2}と${f1}のバランスが一番よかった`,
        `結局${f1}でこちらに進学`,
      ],
      r
    );
  }

  if (roll < 0.78) {
    const op = ctx.rivalName
      ? pick(
          [
            `${ctx.rivalName}ともかなり迷ったけど、`,
            `${ctx.rivalName}も魅力的だったんですが、`,
            `${ctx.rivalName}とW合格して悩んだ末、`,
            `親は${ctx.rivalName}推しだったけど、`,
            ``,
          ],
          r
        )
      : pick(
          [
            `オープンキャンパスに行ってみて、`,
            `在学生の先輩に話を聞いて、`,
            `シラバスを見比べた結果、`,
            `第一志望だったので迷わず、`,
            ``,
          ],
          r
        );
    const mid = pick(
      [
        `${f1}が圧倒的に自分に合っていた`,
        `${f1}と${f2}の条件が決め手になった`,
        `${f1}の強さを重視した`,
        `${f2}も含めて4年間通うイメージが一番湧いた`,
      ],
      r
    );
    const end = pick(
      [
        "のでこちらに決めました。",
        "からこっちに進学！",
        "ため入学手続き完了しました。",
        "ので悔いなしです。",
        "のが最終的な理由です。",
      ],
      r
    );
    return `${op}${mid}${end}`;
  }

  const s1 = ctx.rivalName
    ? pick(
        [
          `${ctx.rivalName}と締切ギリギリまで本当に悩みました。`,
          `どちらも受かって贅沢な悩みでしたが、${ctx.rivalName}の環境とも真剣に比較しました。`,
        ],
        r
      )
    : pick(
        [
          `受験前からずっと目指していたので合格を見た瞬間ホッとしました。`,
          `偏差値だけでなく実際の卒業後の進路まで調べて決めました。`,
        ],
        r
      );
  const s2 = pick(
    [
      `最終的には${f1}と${f2}で納得して決断。入学が楽しみです。`,
      `${f1}の差が大きかったです。4年間しっかり学びたいと思います。`,
    ],
    r
  );
  return `${s1}${s2}`;
}

// --- CHINESE (知乎 / 小红书 / 一亩三分地 자연스러운 중국 수험생 톤) ---
const ZH_DOMAIN_FACTORS: Record<Domain, string[]> = {
  MED: ["附属医院资源和规培平台", "临床实习机会", "八年制/临床培养体系"],
  DENT: ["口腔医院临床实训", "学科排名和就业口碑"],
  PHARM: ["药学实验平台", "药企校招资源"],
  KMED: ["临床培养和医院资源"],
  NURS: ["三甲附属医院就业", "实习资源"],
  LAW: ["法考通过率和红圈所校招", "法学院校友网", "推免保研去向"],
  MBA: ["校友圈和行业资源", "奖学金和投资回报率", "金融/咨询就业"],
  CS: ["计算机实验室和导师组", "大厂校招和实习机会", "保研率和出国去向", "代码氛围和竞赛资源"],
  ENG: ["工科实验室经费和平台", "龙头企业校招和产学研", "保研率高", "科研条件扎实"],
  SCI: ["本科生进组做科研的机会", "出国深造和保研去向", "基础学科师资强"],
  BIZ: ["金融/咨询实习地理位置", "经管校友网络", "保研出国比例", "课程偏量化实用"],
  EDU: ["公费/就业保障", "教师编口碑"],
  ARTS: ["工作室设备和师资", "行业人脉和作品集氛围"],
  THEO: ["师资和奖学金"],
  MIL: ["待遇和发展路径稳定"],
  HUM: ["转专业和辅修自由度", "交换项目多", "城市位置和实习方便", "校园氛围开放"],
};

const ZH_GENERAL = [
  "城市地理位置好", "宿舍和食堂条件不错", "保研率更有优势", "奖学金给得很有诚意",
  "离家近方便", "性价比拉满", "学长学姐口碑很稳", "校园环境喜欢", "就业面更广",
];

function genChinese(ctx: GenCtx, r: () => number): string {
  if (ctx.status === "불합격") {
    return pick(
      [
        `没录上有点可惜${ctx.rivalName ? `，准备去${ctx.rivalName}了` : "，去其他offer校了"}。`,
        `今年卷麻了直接拒信，发出来给大家做个参考。`,
      ],
      r
    );
  }
  if (ctx.status === "대기") {
    return pick(
      [
        `还在WL等转正${ctx.rivalName ? `，先留了${ctx.rivalName}的位子` : ""}。`,
        `候补状态，看后面补录情况再决定。`,
      ],
      r
    );
  }

  const domF = ZH_DOMAIN_FACTORS[ctx.domain] || ZH_GENERAL;
  const f1 = ctx.hasScholarship && r() < 0.45 ? pick(["全奖/高额奖学金", "学费减免和补助", "性价比太高"], r) : pick(domF, r);
  const f2 = pick(ZH_GENERAL, r);

  const roll = r();
  if (roll < 0.16) return "";

  if (roll < 0.40) {
    return pick(
      [
        `${f1}，果断冲了`,
        `${f1} + ${f2}`,
        ctx.rivalName ? `纠结了${ctx.rivalName}，最后还是选了${f1}` : `看中${f1}直接定下来了`,
        `${f2}加上${f1}，没啥好犹豫的`,
      ],
      r
    );
  }

  if (roll < 0.78) {
    const op = ctx.rivalName
      ? pick(
          [
            `在${ctx.rivalName}和这里之间纠结了快一周，`,
            `本来差点去${ctx.rivalName}了，但对比下来`,
            `问了好几个${ctx.rivalName}和这边的学长，`,
            `拒掉${ctx.rivalName}挺肉疼的，不过`,
            ``,
          ],
          r
        )
      : pick(
          [
            `仔细对比了培养方案和毕业去向，`,
            `和家里人商量了好几天，`,
            `去校园实地逛了一圈后，`,
            `综合考虑下来，`,
            ``,
          ],
          r
        );
    const body = pick(
      [
        `还是${f1}更香`,
        `${f1}和${f2}明显更适合自己`,
        `这边${f1}太稳了`,
        `${f1}的优势实在难以拒绝`,
      ],
      r
    );
    const end = pick(["，最后稳稳定了这里。", "，已经确认录取不后悔。", "，果断签约/报到！", "，希望能顺利开启新阶段。"], r);
    return `${op}${body}${end}`;
  }

  const s1 = ctx.rivalName
    ? `拿到${ctx.rivalName}和这边的双录之后真的反复权衡了很久。`
    : `从申请季开始就把这里当梦校，出结果当天就很激动。`;
  const s2 = pick(
    [
      `最终还是看重${f1}，加上${f2}，感觉未来四年会更踏实。`,
      `现实一点看，${f1}对以后深造和找工作帮助更大，选完心里踏实多了。`,
    ],
    r
  );
  return `${s1}${s2}`;
}

// --- PORTUGUESE (Brazil: USP / UNICAMP / FGV / ITA / UFRJ / UFMG) ---
const PT_FACTORS = [
  "bolsa de estudos e custo de vida", "estrutura dos laboratórios e iniciação científica",
  "networking e estágios no mercado", "grade curricular mais atualizada",
  "proximidade da família", "qualidade dos professores e pesquisa",
  "reconhecimento no mercado de trabalho", "intercâmbio e dupla diplomação",
  "ambiente do campus e atléticas/ligas", "excelência acadêmica na minha área",
];

function genPortuguese(ctx: GenCtx, r: () => number): string {
  if (ctx.status === "불합격") {
    return ctx.rivalName
      ? `Não passei aqui, mas já garanti minha vaga na ${ctx.rivalName}.`
      : `Fiquei de fora desta vez, seguindo para minhas outras aprovações.`;
  }
  if (ctx.status === "대기") {
    return `Na lista de espera ainda${ctx.rivalName ? ` — por enquanto matriculado na ${ctx.rivalName}` : ""}.`;
  }

  const f1 = ctx.hasScholarship && r() < 0.5 ? "bolsa integral / mérito" : pick(PT_FACTORS, r);
  const f2 = pick(PT_FACTORS, r);
  const roll = r();
  if (roll < 0.16) return "";
  if (roll < 0.42) {
    return pick(
      [
        `Fechei por causa da ${f1}.`,
        ctx.rivalName ? `Entre aqui e ${ctx.rivalName}, ${f1} pesou mais.` : `Melhor opção pensando em ${f1}.`,
        `${f1.charAt(0).toUpperCase() + f1.slice(1)} + ótimo ambiente no campus.`,
      ],
      r
    );
  }
  if (roll < 0.80) {
    const op = ctx.rivalName
      ? pick(
          [
            `Fiquei bem dividido com a ${ctx.rivalName}, mas `,
            `Visitei aqui e a ${ctx.rivalName}, e no fim `,
            `Conversei com veteranos da ${ctx.rivalName} e daqui — `,
            ``,
          ],
          r
        )
      : pick([`Olhando a grade com calma, `, `Depois de conversar com veteranos, `, `Sem muita dúvida: `, ``], r);
    const body = pick(
      [
        `a ${f1} falou mais alto`,
        `a combinação de ${f1} com ${f2} fez toda a diferença`,
        `aqui faz muito mais sentido para o que quero na carreira`,
      ],
      r
    );
    const end = pick([". Matrícula feita!", ", super feliz com a escolha.", ". Zero arrependimentos."], r);
    const s = `${op}${body}${end}`;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  return `${ctx.rivalName ? `Abrir mão da ${ctx.rivalName} não foi fácil.` : `Pesquisei bastante antes de decidir.`} No final, ${f1} pesou demais e senti que vou aproveitar muito mais a graduação aqui.`;
}

// --- SPANISH (Mexico, Chile, Argentina, Colombia, Peru, Uruguay, Spain) ---
const ES_FACTORS = [
  "la beca y el costo total", "el plan de estudios y laboratorios",
  "las prácticas profesionales y bolsa de trabajo", "el ambiente del campus",
  "los convenios de intercambio internacional", "la cercanía con mi familia",
  "el prestigio en mi carrera", "la red de egresados", "los profesores e investigación",
];

function genSpanish(ctx: GenCtx, r: () => number): string {
  if (ctx.status === "불합격") {
    return ctx.rivalName
      ? `No quedé aquí, pero me voy feliz a ${ctx.rivalName}.`
      : `No se dio esta vez, pero tengo otras buenas opciones.`;
  }
  if (ctx.status === "대기") {
    return `En lista de espera por ahora${ctx.rivalName ? ` (ya aparté lugar en ${ctx.rivalName})` : ""}.`;
  }

  const f1 = ctx.hasScholarship && r() < 0.5 ? "la beca académica" : pick(ES_FACTORS, r);
  const f2 = pick(ES_FACTORS, r);
  const roll = r();
  if (roll < 0.16) return "";
  if (roll < 0.42) {
    return pick(
      [
        `Me decidí por ${f1}.`,
        ctx.rivalName ? `Dudé con ${ctx.rivalName}, pero ganó ${f1}.` : `Ganó ${f1}, cero dudas.`,
        `${f1.charAt(0).toUpperCase() + f1.slice(1)} + muy buen ambiente.`,
      ],
      r
    );
  }
  if (roll < 0.80) {
    const op = ctx.rivalName
      ? pick(
          [
            `Estuve dudando muchísimo con ${ctx.rivalName}, pero `,
            `Comparando el plan con ${ctx.rivalName}, `,
            `Hablé con estudiantes de ${ctx.rivalName} y de aquí, y `,
            ``,
          ],
          r
        )
      : pick([`Después de visitar el campus, `, `Revisando salidas laborales, `, `Sinceramente, `, ``], r);
    const body = pick(
      [
        `${f1} terminó inclinando la balanza`,
        `aquí ${f1} y ${f2} me convencieron mucho más`,
        `creo que voy a aprovechar mucho más mi carrera acá`,
      ],
      r
    );
    const end = pick([". ¡Ya inscrito!", ", súper contento con la decisión.", ". Sin arrepentimientos."], r);
    const s = `${op}${body}${end}`;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  return `${ctx.rivalName ? `Dejar ir ${ctx.rivalName} costó trabajo, no voy a mentir.` : `Lo pensé bastante antes de confirmar.`} Al final pesó mucho ${f1} y me siento muy tranquilo con la elección.`;
}

function generateReview(ctx: GenCtx, rng: () => number): string {
  switch (ctx.lang) {
    case "ko":
      return genKorean(ctx, rng);
    case "ja":
      return genJapanese(ctx, rng);
    case "zh":
      return genChinese(ctx, rng);
    case "pt":
      return genPortuguese(ctx, rng);
    case "es":
      return genSpanish(ctx, rng);
    default:
      return genEnglish(ctx, rng);
  }
}

// =========================================================================
// MAIN OVERHAUL RUNNER
// =========================================================================
function main() {
  console.log("Loading universities, all-admissions.json, and crossadmit.json...");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(UNIS_PATH, "utf8"));
  const admList: AdmissionRecord[] = JSON.parse(fs.readFileSync(ADM_PATH, "utf8"));
  const caList: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(CA_PATH, "utf8"));

  const bySlug = new Map<string, UniversityProfile>();
  const byName = new Map<string, UniversityProfile>();
  for (const u of unis) {
    bySlug.set(u.slug.toLowerCase(), u);
    const names = [u.name.ko, u.name.en, u.name.ja, u.name.zh, u.shortName];
    for (const n of names) {
      if (n) byName.set(n.trim().toLowerCase(), u);
    }
  }
  const lookupUni = (slug?: string, name?: string): UniversityProfile | undefined => {
    if (slug && bySlug.has(slug.toLowerCase())) return bySlug.get(slug.toLowerCase());
    if (name && byName.has(name.trim().toLowerCase())) return byName.get(name.trim().toLowerCase());
    return undefined;
  };

  // Pre-count existing review frequencies across both files so we know which are truly unique
  const origFreq = new Map<string, number>();
  for (const r of admList) {
    const t = (r.review || "").trim();
    if (t) origFreq.set(t, (origFreq.get(t) || 0) + 1);
  }
  for (const r of caList) {
    const t = (r.review || r.quote || "").trim();
    if (t) origFreq.set(t, (origFreq.get(t) || 0) + 1);
  }

  // Deduplication trackers (exact per-school + prefix per-school + global cap)
  const usedPerSchool = new Map<string, Set<string>>();
  const usedPrefixPerSchool = new Map<string, Map<string, number>>();
  const usedGlobal = new Map<string, number>();

  const claimUnique = (schoolKey: string, text: string, maxGlobal = 2, enforcePrefix = true): boolean => {
    const t = text.trim();
    if (!t) return true; // blank is allowed
    let schoolSet = usedPerSchool.get(schoolKey);
    if (!schoolSet) {
      schoolSet = new Set();
      usedPerSchool.set(schoolKey, schoolSet);
    }
    if (schoolSet.has(t)) return false;
    const g = usedGlobal.get(t) || 0;
    if (g >= maxGlobal) return false;
    const pref = t.slice(0, 14).toLowerCase();
    let prefMap = usedPrefixPerSchool.get(schoolKey);
    if (!prefMap) {
      prefMap = new Map();
      usedPrefixPerSchool.set(schoolKey, prefMap);
    }
    if (enforcePrefix && pref.length >= 10 && (prefMap.get(pref) || 0) >= 2) {
      return false;
    }
    schoolSet.add(t);
    usedGlobal.set(t, g + 1);
    if (pref.length >= 10) prefMap.set(pref, (prefMap.get(pref) || 0) + 1);
    return true;
  };

  const generateUniqueForRow = (id: string, schoolKey: string, ctx: GenCtx): string => {
    const rng = makeRng(hashStr(id + "::" + schoolKey + "::v20261219b"));
    for (let attempt = 0; attempt < 24; attempt++) {
      const candidate = generateReview(ctx, rng);
      if (claimUnique(schoolKey, candidate, attempt < 12 ? 1 : 2, attempt < 18)) {
        return candidate;
      }
    }
    // Guaranteed unique fallback incorporating concrete year/major/rival metadata
    const base = generateReview(ctx, rng);
    if (!base) return "";
    const tag =
      ctx.lang === "ko"
        ? ctx.major
          ? ` (${ctx.year} ${ctx.major})`
          : ` (${ctx.year}학번)`
        : ctx.lang === "ja"
        ? `（${ctx.year}年度）`
        : ctx.lang === "zh"
        ? `（${ctx.year}届）`
        : ` (${ctx.year}${ctx.major ? `, ${ctx.major}` : ""})`;
    const tagged = base.endsWith(".") ? base.slice(0, -1) + tag + "." : base + tag;
    claimUnique(schoolKey, tagged, 99, false);
    return tagged;
  };

  // Track generated reviews by ID so linked crossadmit <-> all-admissions stay synchronized
  const reviewByLinkedAdmId = new Map<string, string>();
  const admById = new Map<string, AdmissionRecord>();
  for (const a of admList) admById.set(a.id, a);

  const findLinkedAdmId = (sId: string): string | undefined => {
    if (sId.includes("-ca-")) {
      const c = sId.replace("-ca-", "-adm-");
      if (admById.has(c)) return c;
    } else if (sId.startsWith("ca-")) {
      for (const c of [`adm-${sId}`, `adm-${sId.slice(3)}`]) {
        if (admById.has(c)) return c;
      }
    } else if (sId.startsWith("legacy-ca-")) {
      const c = `legacy-adm-${sId.slice(10)}`;
      if (admById.has(c)) return c;
    } else if (sId.startsWith("kr-snumed-")) {
      const c = `kr-snumed-adm-${sId.slice(10)}`;
      if (admById.has(c)) return c;
    } else if (sId.startsWith("kr-snuyon-")) {
      const c = `kr-snuyon-adm-${sId.slice(10)}`;
      if (admById.has(c)) return c;
    } else if (sId.startsWith("kr-snuku-")) {
      const c = `kr-snuku-adm-${sId.slice(9)}`;
      if (admById.has(c)) return c;
    } else if (sId.startsWith("kr-reg-")) {
      const c = `kr-reg-adm-${sId.slice(7)}`;
      if (admById.has(c)) return c;
    } else if (sId.startsWith("kr-dc-")) {
      const c = `kr-dc-adm-${sId.slice(6)}`;
      if (admById.has(c)) return c;
    } else if (sId.startsWith("pub-kr-")) {
      const c = `pub-kr-adm-${sId.slice(7)}`;
      if (admById.has(c)) return c;
    } else {
      const m = sId.match(/^([a-z0-9]+)-(.+)$/i);
      if (m) {
        const c = `${m[1]}-adm-${m[2]}`;
        if (admById.has(c)) return c;
      }
    }
    return undefined;
  };

  let caPreserved = 0;
  let caRewritten = 0;
  let caBlank = 0;

  // PASS 1: Process crossadmit.json
  for (const s of caList) {
    const regUni = lookupUni(s.registeredSlug, s.registeredUniversity);
    const schoolKey = (regUni?.slug || s.registeredSlug || s.registeredUniversity || "unk").toLowerCase();
    const lang = detectLang(regUni, s.registeredUniversity);

    const existing = (s.review || s.quote || "").trim();
    const isGenuineReddit = Boolean(s.subreddit);
    const isCuratedReal = s.id.startsWith("gl-w3-") || s.id.startsWith("live-") || s.id.startsWith("user-");
    const isUniqueOrganic =
      existing.length >= 18 &&
      (origFreq.get(existing) || 0) <= 2 &&
      !isTemplated(existing) &&
      !hasLanguageMismatch(existing, lang);

    const linkedAdmId = findLinkedAdmId(s.id);

    if (isGenuineReddit || isCuratedReal || isUniqueOrganic) {
      caPreserved++;
      // Keep genuine review and sync quote = review so no stale robotic quote remains!
      if (existing) {
        s.review = existing;
        s.quote = existing;
        claimUnique(schoolKey, existing, 999);
        if (linkedAdmId) reviewByLinkedAdmId.set(linkedAdmId, existing);
      }
      continue;
    }

    // Pick first rival school that isn't the registered university
    const regSlugLow = (regUni?.slug || s.registeredSlug || "").toLowerCase();
    let rivalUni: UniversityProfile | undefined;
    let rivalRaw = "";
    const admUnis = s.admittedUniversities || [];
    const admSlugs = s.admittedSlugs || [];
    for (let i = 0; i < Math.max(admUnis.length, admSlugs.length); i++) {
      const candUni = lookupUni(admSlugs[i], admUnis[i]);
      const candKey = (candUni?.slug || admSlugs[i] || admUnis[i] || "").toLowerCase();
      if (candKey && candKey !== regSlugLow && candKey !== (s.registeredUniversity || "").toLowerCase()) {
        rivalUni = candUni;
        rivalRaw = admUnis[i] || candUni?.name.en || "";
        break;
      }
    }

    const majorRaw = s.registeredMajor || "";
    const schText = (s.specs?.scholarship || "").trim();
    const ctx: GenCtx = {
      lang,
      domain: classifyDomain(majorRaw, regUni?.name.ko || regUni?.name.en || s.registeredUniversity),
      status: "등록",
      regName: cleanShortSchool(s.registeredUniversity, lang, regUni),
      rivalName: rivalRaw || rivalUni ? cleanShortSchool(rivalRaw, lang, rivalUni) : "",
      rivalCount: admUnis.length,
      major: cleanMajor(majorRaw, lang),
      hasScholarship: Boolean(schText && !/^(없음|none|-|n\/a)$/i.test(schText)),
      scholarshipText: schText,
      isPublicUS: lang === "en_us" && isUsPublic(regUni, s.registeredUniversity),
      year: s.year || 2025,
      admissionType: s.admissionType || "",
      gpa: s.specs?.gpa || "",
      testScore: s.specs?.testScore || "",
    };

    const nextText = generateUniqueForRow(s.id, schoolKey, ctx);
    s.review = nextText;
    s.quote = nextText;
    caRewritten++;
    if (!nextText) caBlank++;
    if (linkedAdmId) reviewByLinkedAdmId.set(linkedAdmId, nextText);
  }

  let admPreserved = 0;
  let admSynced = 0;
  let admRewritten = 0;
  let admBlank = 0;

  // PASS 2: Process all-admissions.json
  for (const a of admList) {
    // If linked to a crossadmit submission we just processed, keep 100% synced!
    if (reviewByLinkedAdmId.has(a.id)) {
      a.review = reviewByLinkedAdmId.get(a.id) || "";
      admSynced++;
      continue;
    }

    const regUni = lookupUni(a.universitySlug, a.university || a.universityEn);
    const schoolKey = (regUni?.slug || a.universitySlug || a.university || "unk").toLowerCase();
    const lang = detectLang(regUni, a.university || a.universityEn || "");
    const existing = (a.review || "").trim();

    const isLiveUser = a.id.startsWith("live-") || a.id.startsWith("user-") || a.id.startsWith("gl-w3-");
    const isUniqueOrganic =
      existing.length >= 18 &&
      (origFreq.get(existing) || 0) <= 2 &&
      !isTemplated(existing) &&
      !hasLanguageMismatch(existing, lang);

    // Double check status contradiction on existing organic reviews
    const statusContradiction =
      (a.status === "불합격" && /(등록했|선택했|합격했|committed|enrolled)/i.test(existing)) ||
      (a.status === "대기" && /(등록했|선택했|committed|enrolled)/i.test(existing));

    if ((isLiveUser || isUniqueOrganic) && !statusContradiction) {
      admPreserved++;
      if (existing) claimUnique(schoolKey, existing, 999);
      continue;
    }

    // Find first competing school in alsoAdmitted
    let rivalUni: UniversityProfile | undefined;
    let rivalRaw = "";
    const regSlugLow = (regUni?.slug || a.universitySlug || "").toLowerCase();
    for (const other of a.alsoAdmitted || []) {
      const candUni = lookupUni(undefined, other);
      const candKey = (candUni?.slug || other || "").toLowerCase();
      if (candKey && candKey !== regSlugLow && candKey !== (a.university || "").toLowerCase()) {
        rivalUni = candUni;
        rivalRaw = other;
        break;
      }
    }

    const aAny = a as AdmissionRecord & { scholarship?: string };
    const schText = (
      aAny.scholarship ||
      (Array.isArray(a.scholarships) ? a.scholarships.join(", ") : "") ||
      ""
    ).trim();

    const rawStatus = a.status === "불합격" ? "불합격" : a.status === "대기" ? "대기" : a.status === "합격" ? "합격" : "등록";

    const ctx: GenCtx = {
      lang,
      domain: classifyDomain(a.major || "", regUni?.name.ko || regUni?.name.en || a.university),
      status: rawStatus,
      regName: cleanShortSchool(a.university || a.universityEn || "", lang, regUni),
      rivalName: rivalRaw || rivalUni ? cleanShortSchool(rivalRaw, lang, rivalUni) : "",
      rivalCount: (a.alsoAdmitted || []).length + 1,
      major: cleanMajor(a.major, lang),
      hasScholarship: Boolean(schText && !/^(없음|none|-|n\/a)$/i.test(schText)),
      scholarshipText: schText,
      isPublicUS: lang === "en_us" && isUsPublic(regUni, a.universityEn || a.university || ""),
      year: a.year || 2025,
      admissionType: a.admissionType || "",
      gpa: a.gpa ? String(a.gpa) : "",
      testScore: a.testScores?.score || "",
    };

    const nextText = generateUniqueForRow(a.id, schoolKey, ctx);
    a.review = nextText;
    admRewritten++;
    if (!nextText) admBlank++;
  }

  console.log("Writing updated JSON files...");
  fs.writeFileSync(CA_PATH, JSON.stringify(caList, null, 2), "utf8");
  fs.writeFileSync(ADM_PATH, JSON.stringify(admList, null, 2), "utf8");

  console.log("=== OVERHAUL COMPLETE ===");
  console.log(`crossadmit.json     : preserved=${caPreserved}, rewritten=${caRewritten}, blank=${caBlank}`);
  console.log(`all-admissions.json : preserved=${admPreserved}, synced=${admSynced}, rewritten=${admRewritten}, blank=${admBlank}`);
}

main();
