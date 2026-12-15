import fs from "fs";
import path from "path";
import type {
  CrossAdmitSubmission,
  AdmissionRecord,
  UniversityProfile,
} from "../lib/types";

interface Rule {
  name: string;
  match: RegExp;
  allowedSlugs: Set<string>;
  /** Return the authentic equivalent major for a university slug */
  replaceFor: (slug: string, uni?: UniversityProfile, originalMajor?: string) => string;
}

const KR_LAW_SCHOOL_SLUGS = new Set([
  "snu", "yonsei", "korea", "skku", "hanyang", "sogang", "cau", "khu", "hufs", "uos",
  "ewha", "konkuk", "ajou", "inha", "pnu", "knu", "jnu", "cnu-daejeon", "jbnu", "cbnu",
  "kangwon", "jejunu", "donga", "yu", "wku",
]);

const KR_JUNIOR_OR_SPECIALIZED_NO_MBA = new Set([
  "chungkang", "hit-kr", "baewha", "sammyung-h", "nonghyup-u", "uc-kr", "kopo", "inhatc",
  "dongyang", "yju", "dhc", "dit-kr", "mjc", "shingu", "daelim", "osan-u", "hywoman",
  "sewc", "kiwu", "induk", "chu-jeju", "kornu", "dyu-kr", "wsu-kr", "ghu-kr", "gimcheon",
  "af-kr", "cs-kr", "kit-kr", "kbu-namyangju", "ulsan-med", "catholic-med", "snue", "ginue",
  "knue", "seoularts", "dima", "karts", "kma", "navy-ac", "kafa", "knpu",
]);

const UK_GLOBAL_PPE_ALLOWED = new Set([
  "oxford", "lse", "warwick", "ucl", "kcl", "york-uk", "durham", "manchester", "edinburgh",
  "upenn", "yale", "duke", "unc", "umich", "utokyo", "waseda", "nus", "hku", "anu",
  "unimelb", "usyd", "ubc", "utoronto", "eth-zurich", "sciences-po",
]);

const RULES: Rule[] = [
  // 1. Yonsei-exclusive: Underwood International College (UIC)
  {
    name: "언더우드국제대학(UIC) [연세대 전용]",
    match: /언더우드|Underwood\s+Int(?:'l|ernational)?\s+College|\bUIC\b/i,
    allowedSlugs: new Set(["yonsei"]),
    replaceFor: (slug) => {
      if (slug === "korea") return "국제학부(DIS)";
      if (slug === "skku") return "국제학과";
      if (slug === "hanyang") return "국제학부";
      if (slug === "sogang") return "국제한국학과";
      if (slug === "ewha") return "국제학부";
      if (slug === "khu") return "국제학과";
      if (slug === "hufs") return "국제학부";
      if (slug === "chungkang") return "융합콘텐츠스쿨";
      return "국제학부";
    },
  },
  // 2. Yonsei-exclusive: 글로벌인재대학 (GLC)
  {
    name: "글로벌인재대학(GLC) [연세대 전용]",
    match: /글로벌인재대학|\bGLC\b/i,
    allowedSlugs: new Set(["yonsei"]),
    replaceFor: (slug) => {
      if (slug === "korea") return "국제학부(DIS)";
      if (slug === "skku") return "글로벌경영학과";
      return "국제학부";
    },
  },
  // 3. Yonsei & Sogang: 시스템반도체공학과
  {
    name: "시스템반도체공학과 [연세대·서강대 전용]",
    match: /시스템반도체공학/i,
    allowedSlugs: new Set(["yonsei", "sogang"]),
    replaceFor: (slug) => {
      if (slug === "skku") return "반도체시스템공학과";
      if (slug === "kaist") return "반도체시스템공학과";
      if (slug === "korea") return "반도체공학과";
      if (slug === "hanyang") return "반도체공학과";
      if (slug === "postech") return "반도체공학과";
      return "전자공학과";
    },
  },
  // 4. Yonsei-exclusive: 디스플레이융합공학과
  {
    name: "디스플레이융합공학과 [연세대 전용]",
    match: /디스플레이융합/i,
    allowedSlugs: new Set(["yonsei"]),
    replaceFor: (slug) => {
      if (slug === "skku") return "전자전기공학부";
      if (slug === "ewha") return "전자전기공학전공";
      return "전자공학과";
    },
  },
  // 5. Yonsei-exclusive: 지능형반도체전공
  {
    name: "지능형반도체전공 [연세대 전용]",
    match: /^지능형반도체전공$/,
    allowedSlugs: new Set(["yonsei"]),
    replaceFor: (slug) => (slug === "skku" ? "반도체융합공학과" : "전자공학과"),
  },
  // 6. Yonsei-exclusive combo: 의류환경학과/생화학과
  {
    name: "의류환경학과/생화학과 [연세대 전용]",
    match: /^의류환경학과\/생화학과$/,
    allowedSlugs: new Set(["yonsei"]),
    replaceFor: (slug) => {
      if (slug === "korea") return "생명과학부";
      if (slug === "skku") return "생명과학과";
      return "생명과학과";
    },
  },
  // 7. SKKU & KAIST: 반도체시스템공학과
  {
    name: "반도체시스템공학과 [성균관대·KAIST 전용]",
    match: /반도체시스템공학/i,
    allowedSlugs: new Set(["skku", "kaist"]),
    replaceFor: (slug) => {
      if (slug === "yonsei") return "시스템반도체공학과";
      if (slug === "sogang") return "시스템반도체공학과";
      if (slug === "korea") return "반도체공학과";
      if (slug === "hanyang") return "반도체공학과";
      if (slug === "postech") return "반도체공학과";
      if (slug === "gist") return "전기전자컴퓨터공학부";
      if (slug === "unist") return "반도체소재·부품대학원트랙";
      if (slug === "kentech") return "에너지공학부";
      return "전자공학과";
    },
  },
  // 8. SKKU-exclusive: 글로벌경영/글로벌리더/글로벌경제/글로벌바이오메디컬/반도체융합/화학공학·고분자
  {
    name: "글로벌경영·글로벌리더·글로벌경제 [성균관대 전용]",
    match: /글로벌리더학부|글로벌경영학과|글로벌경제학과|글로벌바이오메디컬/i,
    allowedSlugs: new Set(["skku"]),
    replaceFor: (slug, _uni, orig) => {
      if (orig && /바이오메디컬/.test(orig)) return "생명공학과";
      if (orig && /경제/.test(orig)) return "경제학과";
      if (slug === "korea") return "경영학과";
      if (slug === "yonsei") return "경영학과";
      if (slug === "hanyang") return "파이낸스경영학과";
      if (slug === "sogang") return "경영학부";
      return "경영학과";
    },
  },
  {
    name: "반도체융합공학과 [성균관대 전용]",
    match: /^반도체융합공학과$/,
    allowedSlugs: new Set(["skku"]),
    replaceFor: (slug) => {
      if (slug === "yonsei") return "시스템반도체공학과";
      if (slug === "hanyang") return "반도체공학과";
      return "전자공학과";
    },
  },
  {
    name: "화학공학/고분자공학부 [성균관대 전용]",
    match: /^화학공학\/고분자공학부$/,
    allowedSlugs: new Set(["skku"]),
    replaceFor: () => "화학공학과",
  },
  // 9. Korea U-exclusive: 국제학부(DIS), 사이버국방, 스마트모빌리티, 차세대통신학과(삼성전자)
  {
    name: "국제학부(DIS) [고려대 전용]",
    match: /국제학부\(DIS\)/i,
    allowedSlugs: new Set(["korea"]),
    replaceFor: (slug) => {
      if (slug === "yonsei") return "언더우드국제대학(UIC)";
      if (slug === "skku") return "국제학과";
      if (slug === "sogang") return "국제한국학과";
      return "국제학부";
    },
  },
  {
    name: "차세대통신학과(삼성전자) [고려대 전용]",
    match: /차세대통신학과/i,
    allowedSlugs: new Set(["korea"]),
    replaceFor: (slug) => (slug === "skku" ? "전자전기공학부" : "전자공학과"),
  },
  {
    name: "사이버국방/스마트모빌리티 [고려대 전용]",
    match: /사이버국방|스마트모빌리티/i,
    allowedSlugs: new Set(["korea"]),
    replaceFor: () => "컴퓨터공학과",
  },
  // 10. Hanyang-exclusive: 융합전자공학부, 융합전기전자학과, 파이낸스경영
  {
    name: "융합전자공학부 [한양대 전용]",
    match: /^융합전자공학부$|^융합전기전자학과$/,
    allowedSlugs: new Set(["hanyang"]),
    replaceFor: (slug) => {
      if (slug === "yonsei") return "전기전자공학부";
      if (slug === "korea") return "전기전자공학부";
      if (slug === "skku") return "전자전기공학부";
      if (slug === "sogang") return "전자공학과";
      return "전자공학과";
    },
  },
  // 11. KAIST-exclusive: 전산학부
  {
    name: "전산학부 [KAIST 전용]",
    match: /^전산학부$/,
    allowedSlugs: new Set(["kaist"]),
    replaceFor: (slug) => {
      if (slug === "yonsei") return "컴퓨터과학과";
      if (slug === "korea") return "컴퓨터학과";
      if (slug === "postech") return "컴퓨터공학과";
      if (slug === "snu") return "컴퓨터공학부";
      if (slug === "skku") return "소프트웨어학과";
      if (slug === "unist") return "컴퓨터공학과";
      if (slug === "gist") return "전기전자컴퓨터공학부";
      return "컴퓨터공학과";
    },
  },
  // 12. SNU-exclusive: 첨단융합학부
  {
    name: "첨단융합학부 [서울대 전용]",
    match: /^첨단융합학부$/,
    allowedSlugs: new Set(["snu"]),
    replaceFor: (slug) => {
      if (slug === "korea") return "데이터과학과";
      if (slug === "skku") return "글로벌융합학부";
      return "융합공학부";
    },
  },
  // 13. UOS-exclusive: 세무학과 (UOS/KMU/Chosun/KNU), 도시행정학과
  {
    name: "세무학과 [서울시립대 등 전용]",
    match: /^세무학과$/,
    allowedSlugs: new Set(["uos", "kmu", "chosun", "knu", "konyang"]),
    replaceFor: (slug) => {
      if (slug === "khu") return "회계·세무학과";
      if (slug === "hufs") return "경영학부";
      if (slug === "cau") return "경영학부";
      if (slug === "konkuk") return "경영학과";
      return "경영학과";
    },
  },
  {
    name: "도시행정학과 [서울시립대 전용]",
    match: /^도시행정학과$/,
    allowedSlugs: new Set(["uos", "inu", "kyonggi", "gachon"]),
    replaceFor: (slug) => {
      if (slug === "konkuk") return "행정학과";
      if (slug === "khu") return "행정학과";
      if (slug === "dongguk") return "행정학과";
      if (slug === "hufs") return "행정학과";
      return "행정학과";
    },
  },
  // 14. HUFS-exclusive: LT학부 / LD학부
  {
    name: "LT학부/LD학부 [한국외대 전용]",
    match: /\b(?:LD|LT)학부\b|Language\s*&\s*(?:Diplomacy|Trade)/i,
    allowedSlugs: new Set(["hufs"]),
    replaceFor: (slug) => (slug === "khu" ? "무역학과" : "국제통상학과"),
  },
  // 15. Specialized KR universities' exclusive departments
  {
    name: "국방경영학과 [육군사관학교 전용]",
    match: /^국방경영학과$/,
    allowedSlugs: new Set(["kma"]),
    replaceFor: () => "경영학과",
  },
  {
    name: "사이버과학과 [해군사관학교 전용]",
    match: /^사이버과학과$/,
    allowedSlugs: new Set(["navy-ac"]),
    replaceFor: (slug) => (slug === "yonsei" ? "컴퓨터과학과" : "컴퓨터공학과"),
  },
  {
    name: "항해융합학부 [한국해양대 전용]",
    match: /항해융합학부/i,
    allowedSlugs: new Set(["kmou"]),
    replaceFor: () => "기계공학과",
  },
  {
    name: "핵융합에너지전공 [한국에너지공대 전용]",
    match: /^핵융합에너지전공$/,
    allowedSlugs: new Set(["kentech"]),
    replaceFor: (slug) => (slug === "hanyang" ? "에너지공학과" : "전기전자공학과"),
  },
  {
    name: "국가안보융합학부 [충남대 전용]",
    match: /^국가안보융합학부$/,
    allowedSlugs: new Set(["cnu-daejeon"]),
    replaceFor: () => "행정학과",
  },
  {
    name: "글로벌리더십학부 [한동대 전용]",
    match: /^글로벌리더십학부$/,
    allowedSlugs: new Set(["handong"]),
    replaceFor: () => "경영학과",
  },
  {
    name: "융합특성화자유전공학부 [숭실대 전용]",
    match: /^융합특성화자유전공학부$/,
    allowedSlugs: new Set(["soongsil"]),
    replaceFor: () => "자유전공학부",
  },
  {
    name: "융합콘텐츠스쿨 [청강문화산업대 전용]",
    match: /^융합콘텐츠스쿨$/,
    allowedSlugs: new Set(["chungkang"]),
    replaceFor: (slug) => (slug === "yonsei" ? "언론홍보영상학부" : "미디어콘텐츠학과"),
  },
  {
    name: "기초교육학부(AI·전기전자) [GIST 전용]",
    match: /^기초교육학부\(AI·전기전자\)$/,
    allowedSlugs: new Set(["gist"]),
    replaceFor: () => "전기전자공학부",
  },
  {
    name: "반도체소재부품대학원트랙 [UNIST·GIST 전용]",
    match: /^반도체소재부품대학원트랙$/,
    allowedSlugs: new Set(["unist", "gist"]),
    replaceFor: (slug) => (slug === "kaist" ? "신소재공학과" : "반도체공학과"),
  },
  {
    name: "특수외국어학부(베트남어·아랍어) [부산외대 전용]",
    match: /^특수외국어학부/,
    allowedSlugs: new Set(["bufs", "hufs"]),
    replaceFor: () => "국제무역학과",
  },
  {
    name: "AI융합기계계열 [영진전문대 전용]",
    match: /^AI융합기계계열$/,
    allowedSlugs: new Set(["yju"]),
    replaceFor: (slug) => (slug === "catholic-med" ? "의예과" : "기계공학과"),
  },
  {
    name: "공무원사관학교(행정경찰학부) [우송대 전용]",
    match: /^공무원사관학교/,
    allowedSlugs: new Set(["wsu-kr"]),
    replaceFor: () => "경찰행정학과",
  },
  {
    name: "교육전공(교육학석사) [과기원 제외]",
    match: /^교육전공\(교육학석사\)$/,
    allowedSlugs: new Set(["kangwon", "snu", "korea", "yonsei", "ewha", "knue", "snue", "ginue", "pnu", "knu", "jnu", "cnu-daejeon", "jbnu", "cbnu"]),
    replaceFor: (slug) => (slug === "gist" ? "전기전자컴퓨터공학부" : "교육학과"),
  },
  {
    name: "무학과 [과기원 전용]",
    match: /^무학과$/,
    allowedSlugs: new Set(["kaist", "postech", "gist", "dgist", "unist", "kentech"]),
    replaceFor: () => "자유전공학부",
  },
  {
    name: "철학·정치·경제학(PPE) [국내 비개설]",
    match: /^철학·정치·경제학\(PPE\)$/,
    allowedSlugs: new Set(["oxford", "lse", "warwick", "ucl", "upenn"]),
    replaceFor: (slug) => {
      if (slug === "ulsan-med" || slug === "catholic-med") return "의예과";
      if (slug === "nonghyup-u") return "협동조합경영학과";
      if (slug === "chungkang") return "융합콘텐츠스쿨";
      if (slug === "kopo") return "스마트전기전자과";
      return "정치외교학과";
    },
  },
  // 16. Global school-exclusive programs
  {
    name: "Computer Science (SCS) [CMU 전용]",
    match: /Computer Science \(SCS\)/i,
    allowedSlugs: new Set(["cmu"]),
    replaceFor: (slug) => {
      if (slug === "uc-berkeley") return "EECS / Computer Science";
      return "Computer Science";
    },
  },
  {
    name: "Ross / McCombs Business [혼합 라벨 분리]",
    match: /^Ross \/ McCombs Business$/i,
    allowedSlugs: new Set([]), // Always split cleanly per school!
    replaceFor: (slug) => {
      if (slug === "umich") return "Ross School of Business";
      if (slug === "ut-austin") return "McCombs School of Business";
      if (slug === "uc-berkeley") return "Haas School of Business";
      if (slug === "ucla") return "Business Economics";
      return "Business Administration";
    },
  },
  {
    name: "Public Policy (SPIA) [Princeton 전용]",
    match: /Public Policy \(SPIA\)/i,
    allowedSlugs: new Set(["princeton"]),
    replaceFor: (slug) => {
      if (slug === "yale") return "Ethics, Politics & Economics";
      return "Public Policy";
    },
  },
  {
    name: "Rotman Commerce [U of Toronto 전용]",
    match: /^Rotman Commerce$/i,
    allowedSlugs: new Set(["utoronto"]),
    replaceFor: (slug) => {
      if (slug === "waterloo") return "Accounting & Financial Management";
      if (slug === "mcgill") return "Desautels Management (BCom)";
      if (slug === "ubc") return "Sauder School of Business (BCom)";
      if (slug === "cmu") return "Tepper Business Administration";
      return "Commerce / Finance";
    },
  },
  {
    name: "Finance (Stern) [NYU 전용]",
    match: /Finance \(Stern\)|\bStern\b/i,
    allowedSlugs: new Set(["nyu"]),
    replaceFor: (slug) => {
      if (slug === "bu") return "Finance (Questrom)";
      if (slug === "usc") return "Finance (Marshall)";
      if (slug === "umich") return "Finance (Ross)";
      if (slug === "northeastern") return "Finance (D'Amore-McKim)";
      return "Finance";
    },
  },
  {
    name: "Haas MBA [UC Berkeley 전용]",
    match: /\bHaas MBA\b/i,
    allowedSlugs: new Set(["uc-berkeley"]),
    replaceFor: (slug) => {
      if (slug === "northwestern") return "Kellogg MBA";
      if (slug === "yale") return "Yale SOM (MBA)";
      if (slug === "ucla") return "Anderson MBA";
      if (slug === "mit") return "Sloan MBA";
      if (slug === "cornell") return "Johnson MBA";
      return "MBA";
    },
  },
  {
    name: "Stanford Law School (JD) [Stanford 전용]",
    match: /Stanford Law School/i,
    allowedSlugs: new Set(["stanford"]),
    replaceFor: (slug) => {
      if (slug === "upenn") return "Penn Carey Law (JD)";
      if (slug === "mcgill") return "Law (BCL/JD)";
      return "Law (JD)";
    },
  },
  {
    name: "Stanford GSB (MBA) [Stanford 전용]",
    match: /Stanford GSB/i,
    allowedSlugs: new Set(["stanford"]),
    replaceFor: () => "MBA",
  },
  {
    name: "Aeronautics & Astronautics (Course 16) [MIT 전용]",
    match: /Course 16/i,
    allowedSlugs: new Set(["mit"]),
    replaceFor: () => "Aerospace Engineering",
  },
  {
    name: "Informatics / CS (STEI) [ITB 전용]",
    match: /\(STEI\)/i,
    allowedSlugs: new Set(["itb-id"]),
    replaceFor: () => "Computer Science / Informatics",
  },
  {
    name: "Engineering (ISE) [Chulalongkorn 전용]",
    match: /^Engineering \(ISE\)$/i,
    allowedSlugs: new Set(["chula"]),
    replaceFor: () => "Engineering",
  },
  {
    name: "IBGM / Finance [HKU·CUHK 전용]",
    match: /^IBGM \/ Finance$/i,
    allowedSlugs: new Set(["hku", "cuhk"]),
    replaceFor: () => "Finance / Business",
  },
  {
    name: "PPE [Cambridge/Imperial 등 비개설 제외]",
    match: /^PPE$/i,
    allowedSlugs: UK_GLOBAL_PPE_ALLOWED,
    replaceFor: (slug) => {
      if (slug === "cambridge") return "HSPS / Economics";
      if (slug === "imperial") return "Economics, Finance & Data Science";
      return "Economics & Political Science";
    },
  },
  {
    name: "Mathematical Tripos / NatSci [Cambridge 전용]",
    match: /Mathematical Tripos|Natural Sciences \(NatSci\)/i,
    allowedSlugs: new Set(["cambridge"]),
    replaceFor: (slug, _u, orig) => {
      if (orig && /Mathematical/i.test(orig)) return "Mathematics & Economics";
      return slug === "lbs" ? "Finance / Management" : "Natural Sciences";
    },
  },
  {
    name: "Economics (SRCC / St. Stephen's) [Delhi Univ 전용]",
    match: /SRCC|St\. Stephen's/i,
    allowedSlugs: new Set(["delhi-univ"]),
    replaceFor: () => "Economics (BA Hons)",
  },
  {
    name: "Yuanpei College (元培学院) [Peking U 전용]",
    match: /Yuanpei|元培学院/i,
    allowedSlugs: new Set(["peking"]),
    replaceFor: () => "Computer Science & Technology",
  },
  {
    name: "SILS (国際教養学部) [Waseda 전용]",
    match: /\bSILS\b/i,
    allowedSlugs: new Set(["waseda"]),
    replaceFor: (slug) => (slug === "keio" ? "Faculty of Policy Management (SFC)" : "International Liberal Studies"),
  },
  {
    name: "Nolan School of Hotel Administration [Cornell 전용]",
    match: /Nolan School of Hotel Administration/i,
    allowedSlugs: new Set(["cornell"]),
    replaceFor: () => "Business / Hospitality Management",
  },
  {
    name: "Biology / Pre-Med on LSE [LSE 비개설]",
    match: /^Biology \/ Pre-Med$/i,
    allowedSlugs: new Set([]), // handled with special check below — only replace on LSE!
    replaceFor: (slug, _u, orig) => (slug === "lse" ? "Economics" : orig || "Biology / Pre-Med"),
  },
];

function fixMajorForSchool(
  slug: string,
  major: string,
  uni: UniversityProfile | undefined
): { fixed: string; ruleName: string } | null {
  const m = (major || "").trim();
  if (!m) return null;

  // Special check: LSE has no Biology / Pre-Med
  if (slug === "lse" && /^Biology \/ Pre-Med$/i.test(m)) {
    return { fixed: "Economics", ruleName: "Biology / Pre-Med on LSE [비개설]" };
  }

  // Special check: Korean universities without Law School
  if (uni?.region === "KR" && /^로스쿨\s*\(JD\s*\/\s*LLB\)$/i.test(m) && !KR_LAW_SCHOOL_SLUGS.has(slug)) {
    if (slug === "ulsan-med" || slug === "catholic-med") {
      return { fixed: "의예과", ruleName: "KR 비로스쿨 대학 로스쿨 표기" };
    }
    return { fixed: "행정·법학과", ruleName: "KR 비로스쿨 대학 로스쿨 표기" };
  }

  // Special check: Korean junior/specialized colleges without MBA
  if (uni?.region === "KR" && /^MBA\s*\(경영학 석사\)$/i.test(m) && KR_JUNIOR_OR_SPECIALIZED_NO_MBA.has(slug)) {
    if (slug === "ulsan-med" || slug === "catholic-med") {
      return { fixed: "의예과", ruleName: "KR 전문대/특수대 MBA 표기" };
    }
    return { fixed: "경영학과", ruleName: "KR 전문대/특수대 MBA 표기" };
  }

  for (const rule of RULES) {
    if (rule.name === "Biology / Pre-Med on LSE [LSE 비개설]") continue;
    if (rule.match.test(m) && !rule.allowedSlugs.has(slug)) {
      const replacement = rule.replaceFor(slug, uni, m);
      if (replacement !== m) {
        return { fixed: replacement, ruleName: rule.name };
      }
    }
  }
  return null;
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function main() {
  const dataDir = path.join(process.cwd(), "data");
  const unis = JSON.parse(fs.readFileSync(path.join(dataDir, "universities.json"), "utf8")) as UniversityProfile[];
  const ca = JSON.parse(fs.readFileSync(path.join(dataDir, "crossadmit.json"), "utf8")) as CrossAdmitSubmission[];
  const adm = JSON.parse(fs.readFileSync(path.join(dataDir, "all-admissions.json"), "utf8")) as AdmissionRecord[];

  const bySlug = new Map<string, UniversityProfile>();
  const byName = new Map<string, UniversityProfile>();
  for (const u of unis) {
    bySlug.set(u.slug.toLowerCase(), u);
    byName.set(u.name.ko.toLowerCase(), u);
    byName.set(u.name.en.toLowerCase(), u);
    byName.set(u.shortName.toLowerCase(), u);
    const stripped = u.name.ko.replace(/\([^)]*캠\)$/, "").trim().toLowerCase();
    if (stripped && !byName.has(stripped)) byName.set(stripped, u);
  }
  const resolveUni = (k?: string): UniversityProfile | undefined => {
    if (!k) return undefined;
    const key = k.trim().toLowerCase();
    return bySlug.get(key) || byName.get(key);
  };

  const stats: Record<string, number> = {};
  let caRegFixes = 0;
  let caAdmMajorFixes = 0;
  let admFixes = 0;

  const bump = (name: string) => {
    stats[name] = (stats[name] || 0) + 1;
  };

  for (const s of ca) {
    const regUni = resolveUni(s.registeredSlug) || resolveUni(s.registeredUniversity);
    if (regUni && s.registeredMajor) {
      const res = fixMajorForSchool(regUni.slug, s.registeredMajor, regUni);
      if (res) {
        const oldMaj = s.registeredMajor;
        s.registeredMajor = res.fixed;
        caRegFixes++;
        bump(res.ruleName);
        // Keep review/quote consistent if it explicitly pairs this university name + old major
        const uNames = [s.registeredUniversity, regUni.name.ko, regUni.name.ko.replace(/\([^)]*캠\)$/, ""), regUni.shortName, regUni.name.en].filter(Boolean);
        for (const un of uNames) {
          const pat = new RegExp(`(${escapeRegExp(un)}\\s*(?:\\()?)` + escapeRegExp(oldMaj), "g");
          if (s.review) s.review = s.review.replace(pat, `$1${res.fixed}`);
          if (s.quote) s.quote = s.quote.replace(pat, `$1${res.fixed}`);
        }
      }
    }

    if (s.admittedMajors && typeof s.admittedMajors === "object") {
      for (const [k, maj] of Object.entries(s.admittedMajors)) {
        const u = resolveUni(k);
        if (!u || !maj) continue;
        const res = fixMajorForSchool(u.slug, maj, u);
        if (res) {
          s.admittedMajors[k] = res.fixed;
          caAdmMajorFixes++;
          bump(res.ruleName);
          const uNames = [k, u.name.ko, u.name.ko.replace(/\([^)]*캠\)$/, ""), u.shortName, u.name.en].filter(Boolean);
          for (const un of uNames) {
            const pat = new RegExp(`(${escapeRegExp(un)}\\s*(?:\\()?)` + escapeRegExp(maj), "g");
            if (s.review) s.review = s.review.replace(pat, `$1${res.fixed}`);
            if (s.quote) s.quote = s.quote.replace(pat, `$1${res.fixed}`);
          }
        }
      }
    }
  }

  for (const a of adm) {
    const u = resolveUni(a.universitySlug) || resolveUni(a.university) || resolveUni(a.universityEn);
    if (u && a.major) {
      const res = fixMajorForSchool(u.slug, a.major, u);
      if (res) {
        const oldMaj = a.major;
        a.major = res.fixed;
        admFixes++;
        bump(res.ruleName);
        if (a.review) {
          const uNames = [a.university, u.name.ko, u.name.ko.replace(/\([^)]*캠\)$/, ""), u.shortName, u.name.en].filter(Boolean);
          for (const un of uNames) {
            const pat = new RegExp(`(${escapeRegExp(un)}\\s*(?:\\()?)` + escapeRegExp(oldMaj), "g");
            a.review = a.review.replace(pat, `$1${res.fixed}`);
          }
        }
      }
    }
  }

  // Re-verify 0 remaining mismatches!
  let remaining = 0;
  for (const s of ca) {
    const regUni = resolveUni(s.registeredSlug) || resolveUni(s.registeredUniversity);
    if (regUni && s.registeredMajor && fixMajorForSchool(regUni.slug, s.registeredMajor, regUni)) remaining++;
    if (s.admittedMajors) {
      for (const [k, maj] of Object.entries(s.admittedMajors)) {
        const u = resolveUni(k);
        if (u && maj && fixMajorForSchool(u.slug, maj, u)) remaining++;
      }
    }
  }
  for (const a of adm) {
    const u = resolveUni(a.universitySlug) || resolveUni(a.university) || resolveUni(a.universityEn);
    if (u && a.major && fixMajorForSchool(u.slug, a.major, u)) remaining++;
  }

  fs.writeFileSync(path.join(dataDir, "crossadmit.json"), JSON.stringify(ca, null, 2), "utf8");
  fs.writeFileSync(path.join(dataDir, "all-admissions.json"), JSON.stringify(adm, null, 2), "utf8");

  console.log("=== School-Exclusive Major Cleanup Summary ===");
  console.log({ caRegFixes, caAdmMajorFixes, admFixes, totalFixed: caRegFixes + caAdmMajorFixes + admFixes, remainingAfterFix: remaining });
  Object.entries(stats)
    .sort((a, b) => b[1] - a[1])
    .forEach(([k, v]) => console.log(`  - ${k}: ${v}건 수정`));
}

main();
