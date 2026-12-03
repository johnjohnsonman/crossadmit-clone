import fs from "fs";
import path from "path";
import crypto from "crypto";
import * as cheerio from "cheerio";
import type {
  UniversityProfile,
  CrossAdmitSubmission,
  CrossAdmitSpecs,
  AdmissionRecord,
} from "../lib/types";

/**
 * High-Precision Korean University Real Admission & Cross-Admit Harvester
 *
 * Legitimately collects publicly accessible, non-gated Korean admission & multi-offer posts
 * from Orbi (orbi.kr/search) across 60+ targeted Korean university and admission queries.
 * - Zero login/CAPTCHA bypass (skips any non-200 or gated response immediately)
 * - Zero PII stored (strips usernames, phone numbers, emails, URLs; hashes post IDs)
 * - Strictly filters out ads, tutoring promotions, predictions, non-university exams, and rejections
 * - Extracts Korean specs (내신, 수능 등급/백분위/표점), 전형, 학과, 동시합격 대학, 최종등록 대학, 실제 후기
 * - Auto-checkpoints every 400 new records into data/crossadmit.json and data/all-admissions.json
 */

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const KR_ALIASES: Record<string, string[]> = {
  snu: ["서울대학교", "서울대", "설대", "설공", "설의", "설컴", "설경영", "설자전", "설농", "설수리"],
  yonsei: ["연세대학교", "연세대", "연대", "연공", "연의", "연치", "연경", "연약", "연컴", "연반"],
  korea: ["고려대학교", "고려대", "고대", "고공", "고의", "고경", "고컴", "고반", "고자전"],
  kaist: ["카이스트", "한국과학기술원", "kaist"],
  postech: ["포스텍", "포항공대", "포항공과대학교", "postech"],
  skku: ["성균관대학교", "성균관대", "성대", "성의", "성약", "성글경", "성글제", "성반도체", "성컴"],
  sogang: ["서강대학교", "서강대", "서강경", "서강공"],
  hanyang: ["한양대학교", "한양대", "한양의", "한양공", "한양컴", "한양다이아"],
  cau: ["중앙대학교", "중앙대", "중대", "중의", "중약", "중경", "중컴"],
  khu: ["경희대학교", "경희대", "경희의", "경희치", "경희한", "경희약"],
  hufs: ["한국외국어대학교", "한국외대", "외대"],
  uos: ["서울시립대학교", "서울시립대", "시립대"],
  ewha: ["이화여자대학교", "이화여대", "이대", "이의", "이약"],
  konkuk: ["건국대학교", "건국대", "건대", "건수", "건공"],
  dongguk: ["동국대학교", "동국대", "동대", "동국한", "동국약"],
  hongik: ["홍익대학교", "홍익대", "홍대"],
  "catholic-med": ["가톨릭대학교", "가톨릭대", "가톨릭의", "가의대"],
  "ulsan-med": ["울산대학교", "울산대", "울산의", "울의"],
  ajou: ["아주대학교", "아주대", "아주의", "아주약"],
  inha: ["인하대학교", "인하대", "인하의"],
  pnu: ["부산대학교", "부산대", "부대의", "부대치", "부대한", "부대약"],
  knu: ["경북대학교", "경북대", "경대의", "경대치", "경대약", "경대수"],
  jnu: ["전남대학교", "전남대", "전대의", "전대치", "전대약", "전대수"],
  "cnu-daejeon": ["충남대학교", "충남대", "충대의", "충대약", "충대수"],
  jbnu: ["전북대학교", "전북대", "전북의", "전북치", "전북약", "전북수"],
  cbnu: ["충북대학교", "충북대", "충북의", "충북약", "충북수"],
  kangwon: ["강원대학교", "강원대", "강원의", "강원약", "강원수"],
  jejunu: ["제주대학교", "제주대", "제주의", "제주약", "제주수"],
  gnu: ["경상국립대학교", "경상국립대", "경상대", "경상의", "경상약", "경상수"],
  gachon: ["가천대학교", "가천대", "가천의", "가천한", "가천약"],
  unist: ["유니스트", "울산과학기술원", "unist"],
  gist: ["지스트", "광주과학기술원", "gist"],
  dgist: ["디지스트", "대구경북과학기술원", "dgist"],
  sookmyung: ["숙명여자대학교", "숙명여대", "숙대", "숙약"],
  kookmin: ["국민대학교", "국민대"],
  soongsil: ["숭실대학교", "숭실대"],
  sejong: ["세종대학교", "세종대"],
  dankook: ["단국대학교", "단국대", "단대", "단국치", "단국의", "단국약"],
  seoultech: ["서울과학기술대학교", "서울과기대", "과기대"],
  kwangwoon: ["광운대학교", "광운대"],
  myongji: ["명지대학교", "명지대"],
  sangmyung: ["상명대학교", "상명대"],
  sungshin: ["성신여자대학교", "성신여대", "성신여"],
  dongduk: ["동덕여자대학교", "동덕여대", "동덕약"],
  swu: ["서울여자대학교", "서울여대"],
  duksung: ["덕성여자대학교", "덕성여대", "덕성약"],
  inu: ["인천대학교", "인천대"],
  kau: ["한국항공대학교", "한국항공대", "항공대"],
  snue: ["서울교육대학교", "서울교대"],
  knue: ["한국교원대학교", "한국교원대", "교원대"],
  ginue: ["경인교육대학교", "경인교대"],
  handong: ["한동대학교", "한동대"],
  pknu: ["부경대학교", "부경대"],
  wku: ["원광대학교", "원광대", "원광의", "원광치", "원광한", "원광약"],
  inje: ["인제대학교", "인제대", "인제의", "인제약"],
  hallym: ["한림대학교", "한림대", "한림의"],
  sch: ["순천향대학교", "순천향대", "순천향의"],
  yu: ["영남대학교", "영남대", "영남의", "영남약"],
  donga: ["동아대학교", "동아대", "동아의"],
  kmu: ["계명대학교", "계명대", "계명의", "계명약"],
  chosun: ["조선대학교", "조선대", "조선의", "조선치", "조선약"],
  cku: ["가톨릭관동대학교", "가톨릭관동대", "관동대", "관동의"],
  konyang: ["건양대학교", "건양대", "건양의"],
  eulji: ["을지대학교", "을지대", "을지의"],
  kosin: ["고신대학교", "고신대", "고신의"],
  sangji: ["상지대학교", "상지대", "상지한"],
  kyonggi: ["경기대학교", "경기대"],
  koreatech: ["한국기술교육대학교", "한국기술교육대", "한기대"],
  karts: ["한국예술종합학교", "한예종"],
  cha: ["차의과학대학교", "차의과학대", "차의대", "차약"],
  hansung: ["한성대학교", "한성대"],
  skuniv: ["서경대학교", "서경대"],
};

// Avoid short ambiguous 2-char hits when embedded inside unrelated words
const SAFE_SHORT_EXACT = new Set([
  "설대", "연대", "고대", "성대", "중대", "외대", "이대", "건대", "동대", "홍대", "숙대", "단대",
]);

const COMPILED_KR = Object.entries(KR_ALIASES).map(([slug, aliases]) => ({
  slug,
  regexes: aliases.map((al) => {
    const esc = al.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (al === "kaist" || al === "postech" || al === "unist" || al === "gist" || al === "dgist") {
      return new RegExp(`\\b${esc}\\b`, "i");
    }
    if (SAFE_SHORT_EXACT.has(al)) {
      return new RegExp(`(?:^|[\\s(\\[,/·+\\-])(${esc})(?=$|[\\s)\\],/·+\\-의치한약수공경컴자생화기전법행교간국영수물철심사문는은이가을를도에로와과랑도만])`);
    }
    return new RegExp(esc, "i");
  }),
}));

const AD_OR_NOISE_RX =
  /(대성마이맥|이투스패스|메가스터디\s*패스|서포터즈|환급\s*후기|문항\s*제작자|공개모집|과외\s*구|과외\s*모집|컨설팅|상담\s*신청|예약\s*마감|정시상담|라인\s*봐\s*드려|라인\s*잡는|판정기|추정\s*입결|입결표|입결\s*분석|입결분석|등급컷\s*정리|비르오|사주|오뎅이|점술가|세무사|관세사|기술고시|회계사|변호사시험|노무사|공무원\s*합격|임용고시|전과목\s*문항|수능\s*끝난\s*그날|강의\s*제\s*\d+교시|전자책|교재\s*판매|출간|오르비\s*클래스|독서실\s*홍보|기숙학원\s*추천|재종\s*추천|학점은행제|로또|카지노|토토|출장안마|성매매|스나이퍼|정훈교육|어시스트|머리형\s*스나|표본\s*분석|원서영역|누백\s*시프트|설명회|특강\s*안내|멘토링\s*모집|무료\s*배포|자료\s*배포|오픈채팅|카카오톡\s*채널|구독과\s*좋아요|수험생\s*여러분|방법론\s*X)/i;

const QUESTION_TITLE_RX =
  /(가능할까요|될까요|갈\s*수\s*있|어디\s*갈\s*수|라인\s*좀|라인\s*봐|몇\s*칸|질문\s*있|궁금합니다|알려주세요|추천\s*좀|어떻게\s*생각|도와주세요|이\s*점수로|이\s*내신으로|갈수있|가나요\?)/i;

const PERSONAL_ACCEPT_RX =
  /(최초합\s*(?:했|함|됨|떴|받|이|입|!|\s|$)|추합\s*(?:됐|되었|했|받|떴|됨|함|!)|추가\s*합격\s*(?:했|됨|됐|받)|합격\s*(?:했습니다|했어요|함|했다|됨|됐|떴|받았|인증|증|수기|기념)|붙었습니다|붙었어요|붙음|붙었다|붙고|붙어서|최종\s*등록\s*(?:했|함|완료|결정|예정)|등록했습니다|등록했어요|등록함|등록\s*완료|예치금\s*(?:넣|납부|완료)|2관왕|3관왕|4관왕|5관왕|6관왕|올합|수시\s*(?:납치|6합|5합|4합|3합|2합)|정시\s*(?:3합|2합)|어디\s*갈까요|어디갈까요|골라주세요|입학합니다|진학합니다)/;

const COLUMN_SIGNAL_RX = /(?:수험생들은|지원자들은|학생들은|모집인원|경쟁률\s*변화|반영비율|추합\s*배수|충원율\s*분석|칼럼|시리즈\s*\d+편)/;

const REJECT_CONTEXT_RX = /(불합|불합격|광탈|탈락|떨어|낙방|예비\s*\d+번?\s*탈|추합\s*실패|1차\s*탈|면접\s*탈|서류\s*탈|예비\s*번호\s*못|안\s*됨|떨굼)/;

const PROFANITY_RX = /(씨발|시발|병신|개새끼|존나|좆|씹|미친새끼|느금|애미|지랄)/;

function matchSchoolsInText(text: string): string[] {
  const found: string[] = [];
  for (const entry of COMPILED_KR) {
    for (const rx of entry.regexes) {
      if (rx.test(text)) {
        found.push(entry.slug);
        break;
      }
    }
  }
  return found;
}

function cleanKoreanText(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "")
    .replace(/(010|011|016|017|018|019)[-\s.]?\d{3,4}[-\s.]?\d{4}/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function extractKrMajor(text: string): string {
  const majorPatterns: Array<[RegExp, string]> = [
    [/의예과|의과대학|의학과|설의|연의|고의|성의|중의|경희의|가톨릭의|울산의|아주의|인하의|부대의|경대의|전대의|충대의|전북의|충북의|강원의|제주의|가천의|원광의|인제의|한림의|순천향의|영남의|동아의|계명의|조선의|건양의|을지의|고신의|관동의|의대/i, "의예과 (의대)"],
    [/치의예과|치과대학|치의학과|연치|경희치|부대치|경대치|전대치|전북치|단국치|원광치|조선치|치대/i, "치의예과 (치대)"],
    [/한의예과|한의학과|경희한|동국한|가천한|원광한|상지한|부대한|한의대/i, "한의예과 (한의대)"],
    [/약학과|약학대학|약학부|연약|성약|중약|경희약|이약|숙약|덕성약|동덕약|약대/i, "약학과 (약대)"],
    [/수의예과|수의학과|건수|경대수|전대수|충대수|전북수|충북수|강원수|제주수|경상수|수의대/i, "수의예과 (수의대)"],
    [/반도체(?:공학|시스템|학과)/i, "반도체공학과"],
    [/컴퓨터(?:공학|과학|학부|학과)|소프트웨어|인공지능|\bAI\b|데이터사이언스|설컴|연컴|고컴|성컴|중컴|한양컴|전산학부/i, "컴퓨터·AI·SW"],
    [/전기전자|전자공학|전기공학|전기정보/i, "전기·전자공학부"],
    [/기계공학|항공우주|로봇공학/i, "기계·항공공학부"],
    [/화학공학|화공생명|신소재공학|재료공학/i, "화공·신소재공학부"],
    [/건축학|건축공학|토목|도시공학|산업공학/i, "건축·산업공학"],
    [/경영학|글로벌경영|연경|고경|설경영|성글경|중경/i, "경영학과"],
    [/경제학|글로벌경제|응용통계|통계학|금융/i, "경제·통계학과"],
    [/자유전공|글로벌리더|학부대학|설자전|고자전/i, "자유전공학부"],
    [/간호학/i, "간호학과"],
    [/생명과학|생명공학|바이오|생물학/i, "생명과학·바이오"],
    [/수학과|수리과학|물리학|화학부|화학과|자연과학/i, "자연과학·수리"],
    [/초등교육|사범대|교육학|수학교육|국어교육|영어교육/i, "교육·사범계열"],
    [/정치외교|행정학|사회학|심리학|미디어|언론|신문방송|국제학/i, "사회과학·미디어"],
    [/국어국문|영어영문|사학과|철학과|어문|인문계열/i, "인문·어문계열"],
    [/법학|경찰행정|로스쿨/i, "법학·행정"],
    [/디자인|미대|음대|연극|영화|건축디자인|예체능/i, "예술·디자인"],
    [/공대|공학계열|설공|연공|고공|건공|한양공/i, "공학계열"],
  ];
  for (const [rx, label] of majorPatterns) {
    if (rx.test(text)) return label;
  }
  return "일반전형";
}

function extractKrAdmissionType(text: string): string {
  if (/편입/i.test(text)) return "편입";
  if (/논술/i.test(text)) return "수시 논술";
  if (/학종|학생부\s*종합|종합전형/i.test(text)) return "수시 학종";
  if (/교과전형|학생부\s*교과|지역균형|지균/i.test(text)) return "수시 교과";
  if (/정시|가군|나군|다군|백분위|표점|표준점수/i.test(text)) return "정시";
  if (/수시|내신/i.test(text)) return "수시";
  return "수시/정시";
}

function extractKrSpecs(text: string): CrossAdmitSpecs {
  const specs: CrossAdmitSpecs = {};

  // 1. 내신 / 학점 (GPA)
  const naesinM = text.match(/(?:내신|전교과|평균\s*내신|교과\s*평균|고교\s*내신)(?:은|이|도|의)?[:\s]*([1-5]\.\d{1,2})/i) ||
    text.match(/\b([1-4]\.\d{1,2})\s*(?:등급|대|초반|중반|후반)?\s*(?:내신|학종|교과)/i);
  const collegeGpaM = text.match(/(?:학점|gpa)[:\s]*([2-4]\.\d{1,2}(?:\s*\/\s*4\.[350])?)/i);

  if (naesinM) {
    specs.gpa = `내신 ${naesinM[1]}`;
  } else if (collegeGpaM) {
    specs.gpa = `학점 ${collegeGpaM[1].replace(/\s+/g, "")}`;
  }

  // 2. 수능 등급 / 백분위 / 표점 / 과목
  const scoreParts: string[] = [];
  const grade5M = text.match(/(?:수능|등급|국수영탐|성적)?[:\s]*\b([1-5]{5})\b/);
  const slashGradeM = text.match(/\b([1-5]\/[1-5]\/[1-5]\/[1-5](?:\/[1-5])?)\b/);
  const pctM = text.match(/(?:백분위|평백|평균\s*백분위)[:\s]*((?:8\d|9\d|100)(?:\.\d)?%?)/);
  const stdM = text.match(/(?:표점|표준점수|표점\s*합)[:\s]*([34]\d{2}(?:\.\d)?)/);
  const allOneM = /(?:올\s*1등급|전과목\s*1등급|수능\s*만점)/.test(text);

  if (allOneM) scoreParts.push("수능 올1등급");
  else if (grade5M) scoreParts.push(`수능 ${grade5M[1]}`);
  else if (slashGradeM) scoreParts.push(`수능 ${slashGradeM[1]}`);

  if (pctM) scoreParts.push(`백분위 ${pctM[1]}`);
  if (stdM) scoreParts.push(`표점 ${stdM[1]}`);

  // Check explicit subject scores like "언매 96 미적 92"
  if (scoreParts.length === 0) {
    const subjM = text.match(/((?:언매|화작)\s*\d{2,3}[^.\n]{0,28}(?:미적|기하|확통)\s*\d{2,3})/);
    if (subjM) scoreParts.push(subjM[1].replace(/\s+/g, " ").slice(0, 36));
  }

  if (scoreParts.length > 0) {
    specs.testScore = scoreParts.slice(0, 2).join(" · ");
  }

  // 3. 장학금
  if (/전액\s*장학|4년\s*장학|등록금\s*면제|장학생\s*선발|성적우수\s*장학|국가장학/i.test(text)) {
    specs.scholarship = "장학금 수혜";
  }

  // 4. 고교 유형 / 특기 태그
  const ecs: string[] = [];
  if (/일반고/i.test(text)) ecs.push("일반고");
  else if (/자사고/i.test(text)) ecs.push("자사고");
  else if (/외고|국제고/i.test(text)) ecs.push("외고·국제고");
  else if (/과학고|과고|영재고/i.test(text)) ecs.push("과고·영재고");
  if (/현역/i.test(text)) ecs.push("현역");
  else if (/반수/i.test(text)) ecs.push("반수");
  else if (/재수|삼수|N수/i.test(text)) ecs.push("N수");
  if (ecs.length > 0) specs.extracurriculars = ecs;

  return specs;
}

function parseOrbiDateYear(dateStr: string): { year: number; iso: string } {
  // Formats on Orbi: "24/02/26 13:45" or "11/29 10:39" (current year 2026)
  const fullM = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{2})/);
  if (fullM) {
    const y = 2000 + Number(fullM[1]);
    if (y >= 2018 && y <= 2026) {
      return { year: y, iso: `${y}-${fullM[2]}-${fullM[3]}T00:00:00.000Z` };
    }
  }
  const shortM = dateStr.match(/^(\d{2})\/(\d{2})/);
  if (shortM) {
    return { year: 2026, iso: `2026-${shortM[1]}-${shortM[2]}T00:00:00.000Z` };
  }
  return { year: 2025, iso: "2025-02-15T00:00:00.000Z" };
}

function extractCleanReview(title: string, body: string): string | undefined {
  const sentences = body
    .split(/(?<=[.!?다요함음])\s+|\n+/)
    .map((s) => cleanKoreanText(s))
    .filter((s) => s.length >= 18 && s.length <= 260 && !PROFANITY_RX.test(s) && !AD_OR_NOISE_RX.test(s));

  const best = sentences.slice(0, 3).join(" ").slice(0, 300);
  if (best.length >= 25) return best;
  const cleanTitle = cleanKoreanText(title);
  if (cleanTitle.length >= 12 && !PROFANITY_RX.test(cleanTitle)) return cleanTitle;
  return undefined;
}

interface SearchHit {
  postId: string;
  href: string;
  title: string;
  date: string;
}

async function fetchOrbiSearchPage(query: string, page: number): Promise<SearchHit[]> {
  const url = `https://orbi.kr/search?q=${encodeURIComponent(query)}&page=${page}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9" },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const html = await res.text();
    const $ = cheerio.load(html);
    const hits: SearchHit[] = [];

    $("li").each((_, el) => {
      const a = $(el).find("a[href^='/000']").first();
      const href = a.attr("href");
      const date = $(el).find("abbr, .date, time").first().text().trim();
      const title = $(el).find(".title, p.title").first().text().trim().replace(/\s+/g, " ");
      if (!href || !date || !title) return;
      const idM = href.match(/^\/(000\d+)/);
      if (!idM) return;
      hits.push({ postId: idM[1], href: `/${idM[1]}`, title, date });
    });
    return hits;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function fetchOrbiBody(href: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`https://orbi.kr${href}`, {
      signal: controller.signal,
      headers: { "User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9" },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const html = await res.text();
    if (/captcha|turnstile|접근이\s*차단/i.test(html.slice(0, 1500))) return null;
    const $ = cheerio.load(html);
    const body = $(".content-wrap").first().text().trim();
    return body || null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

interface ParsedKrPost {
  admittedSlugs: string[];
  registeredSlug: string;
  major: string;
  admissionType: string;
  specs: CrossAdmitSpecs;
  review?: string;
  year: number;
  createdIso: string;
}

function parseKoreanAdmissionPost(hit: SearchHit, body: string): ParsedKrPost | null {
  const full = `${hit.title}\n${body}`;
  if (full.length < 35) return null;
  if (AD_OR_NOISE_RX.test(full) || PROFANITY_RX.test(hit.title)) return null;
  if (COLUMN_SIGNAL_RX.test(full) && !/(?:붙었|합격했|최종\s*등록했|예치금\s*넣|합격\s*인증|합격증)/.test(full)) {
    return null;
  }
  if (QUESTION_TITLE_RX.test(hit.title) && !PERSONAL_ACCEPT_RX.test(hit.title)) return null;
  if (!PERSONAL_ACCEPT_RX.test(full)) return null;

  // Split by lines/clauses and separate admitted schools vs rejected schools!
  const clauses = full.split(/[\r\n]+|(?<=[.!?])\s+/);
  const admittedSet = new Set<string>();
  const rejectedSet = new Set<string>();
  let chosenSlug: string | null = null;

  for (const rawClause of clauses) {
    const clause = rawClause.trim();
    if (!clause) continue;
    const schools = matchSchoolsInText(clause);
    if (schools.length === 0) continue;

    const hasReject = REJECT_CONTEXT_RX.test(clause);
    const hasAccept = PERSONAL_ACCEPT_RX.test(clause) || /(?:최초합|추합\s*(?:됐|했|떴|받)|합격했|합격함|붙었|붙음|붙고|등록했|등록함|예치금|진학|입학|어디\s*갈까|골라주)/.test(clause);
    const hasChoice = /(?:최종\s*등록|등록\s*(?:했|함|완료|결정|예정)|예치금|갑니다|갈\s*예정|선택\s*(?:했|함)|골랐|진학\s*(?:합니다|결정|확정)|입학\s*(?:합니다|예정)|결국\s*[^\s]{2,12}\s*(?:가|등록|선택))/.test(
      clause
    );

    if (hasReject && !hasAccept) {
      schools.forEach((s) => rejectedSet.add(s));
      continue;
    }

    // Handle "숭실대 하나만 붙고 나머진 광탈" -> only the first school before 하나만/만 붙
    const onlyOneM = clause.match(/([^\s,.]{2,14})\s*(?:하나만|만)\s*(?:붙|합격|최초합|추합)/);
    if (onlyOneM) {
      const onlySchools = matchSchoolsInText(onlyOneM[1]);
      if (onlySchools.length >= 1) {
        admittedSet.add(onlySchools[0]);
        if (!chosenSlug) chosenSlug = onlySchools[0];
        continue;
      }
    }

    if (hasAccept || hasChoice) {
      schools.forEach((s) => {
        if (!rejectedSet.has(s)) admittedSet.add(s);
      });
      if (hasChoice && !chosenSlug) {
        const choiceM = clause.match(
          /([^\s,.]{2,14})\s*(?:으로|로|에|을|를)?\s*(?:최종\s*등록|등록|예치금|갑니다|선택|진학|입학)/
        );
        if (choiceM) {
          const cs = matchSchoolsInText(choiceM[1]);
          if (cs.length >= 1) chosenSlug = cs[0];
        }
        if (!chosenSlug) chosenSlug = schools[0];
      }
    }
  }

  // Fallback: if title itself clearly states personal acceptance of a school
  if (admittedSet.size === 0 && PERSONAL_ACCEPT_RX.test(hit.title)) {
    const titleSchools = matchSchoolsInText(hit.title);
    titleSchools.forEach((s) => admittedSet.add(s));
  }

  for (const rej of rejectedSet) admittedSet.delete(rej);

  const admittedSlugs = Array.from(admittedSet).slice(0, 7);
  if (admittedSlugs.length === 0) return null;

  // Reject general tier-list posts mentioning 8+ universities
  if (matchSchoolsInText(full).length >= 8) return null;

  const registeredSlug =
    chosenSlug && admittedSlugs.includes(chosenSlug) ? chosenSlug : admittedSlugs[0];

  const { year, iso } = parseOrbiDateYear(hit.date);
  if (year < 2019) return null;

  const specs = extractKrSpecs(full);
  const review = extractCleanReview(hit.title, body);

  if (admittedSlugs.length === 1 && !specs.gpa && !specs.testScore && (!review || review.length < 30)) {
    return null;
  }

  return {
    admittedSlugs,
    registeredSlug,
    major: extractKrMajor(full),
    admissionType: extractKrAdmissionType(full),
    specs,
    review,
    year,
    createdIso: iso,
  };
}

async function runPool<T>(tasks: Array<() => Promise<T>>, concurrency: number): Promise<T[]> {
  const results: T[] = [];
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const current = idx++;
      results[current] = await tasks[current]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker()));
  return results;
}

const TEST_QUERIES = [
  { q: "붙었습니다 대학", pages: 3 },
  { q: "합격했습니다 대학", pages: 3 },
  { q: "어디갈까요 합격", pages: 3 },
];

const MEGA_QUERIES: Array<{ q: string; pages: number }> = [
  // High-precision 1st-person personal acceptance queries
  { q: "붙었습니다 대학", pages: 30 },
  { q: "합격했습니다 대학", pages: 30 },
  { q: "합격했어요 대학", pages: 25 },
  { q: "붙었어요 대학", pages: 25 },
  { q: "최초합 했", pages: 25 },
  { q: "추합 됐", pages: 25 },
  { q: "추합 붙었", pages: 20 },
  { q: "합격 인증", pages: 25 },
  { q: "합격증 인증", pages: 20 },
  { q: "최종등록 했", pages: 20 },
  { q: "예치금 넣", pages: 20 },
  { q: "어디갈까요 합격", pages: 25 },
  { q: "골라주세요 합격", pages: 25 },
  { q: "동시합격", pages: 20 },
  { q: "복수합격", pages: 20 },
  { q: "3관왕", pages: 20 },
  { q: "2관왕", pages: 20 },
  { q: "4관왕", pages: 15 },
  { q: "5관왕", pages: 12 },
  { q: "수시 납치", pages: 20 },
  { q: "수시 올합", pages: 20 },
  { q: "정시 3합", pages: 20 },
  { q: "합격수기 내신", pages: 25 },
  { q: "합격수기 수능", pages: 25 },
  { q: "논술 붙었", pages: 20 },
  { q: "논술 최초합", pages: 20 },
  { q: "학종 붙었", pages: 20 },
  { q: "교과 붙었", pages: 20 },
  // Major Korean universities + 1st-person acceptance
  { q: "서울대 붙었", pages: 20 },
  { q: "서울대 합격했습니다", pages: 20 },
  { q: "연세대 붙었", pages: 20 },
  { q: "연세대 합격했습니다", pages: 20 },
  { q: "고려대 붙었", pages: 20 },
  { q: "고려대 합격했습니다", pages: 20 },
  { q: "카이스트 붙었", pages: 15 },
  { q: "포스텍 붙었", pages: 12 },
  { q: "성균관대 붙었", pages: 20 },
  { q: "성균관대 최초합", pages: 20 },
  { q: "서강대 붙었", pages: 18 },
  { q: "서강대 최초합", pages: 18 },
  { q: "한양대 붙었", pages: 20 },
  { q: "한양대 최초합", pages: 20 },
  { q: "중앙대 붙었", pages: 20 },
  { q: "중앙대 최초합", pages: 20 },
  { q: "경희대 붙었", pages: 20 },
  { q: "경희대 최초합", pages: 20 },
  { q: "한국외대 붙었", pages: 16 },
  { q: "서울시립대 붙었", pages: 16 },
  { q: "이화여대 붙었", pages: 16 },
  { q: "건국대 붙었", pages: 18 },
  { q: "동국대 붙었", pages: 18 },
  { q: "홍익대 붙었", pages: 18 },
  { q: "아주대 붙었", pages: 14 },
  { q: "인하대 붙었", pages: 14 },
  { q: "부산대 붙었", pages: 16 },
  { q: "경북대 붙었", pages: 16 },
  { q: "전남대 붙었", pages: 12 },
  { q: "충남대 붙었", pages: 12 },
  { q: "전북대 붙었", pages: 12 },
  { q: "충북대 붙었", pages: 12 },
  { q: "강원대 붙었", pages: 10 },
  { q: "가천대 붙었", pages: 14 },
  { q: "서울과기대 붙었", pages: 12 },
  { q: "국민대 붙었", pages: 14 },
  { q: "숭실대 붙었", pages: 14 },
  { q: "세종대 붙었", pages: 14 },
  { q: "단국대 붙었", pages: 14 },
  { q: "숙명여대 붙었", pages: 14 },
  { q: "광운대 붙었", pages: 10 },
  { q: "명지대 붙었", pages: 10 },
  { q: "상명대 붙었", pages: 10 },
  { q: "성신여대 붙었", pages: 10 },
  { q: "동덕여대 붙었", pages: 10 },
  { q: "인천대 붙었", pages: 10 },
  { q: "항공대 붙었", pages: 10 },
  { q: "서울교대 붙었", pages: 12 },
  { q: "교원대 붙었", pages: 10 },
  { q: "의대 붙었", pages: 22 },
  { q: "의대 합격했습니다", pages: 22 },
  { q: "치대 붙었", pages: 15 },
  { q: "한의대 붙었", pages: 16 },
  { q: "약대 붙었", pages: 18 },
  { q: "수의대 붙었", pages: 14 },
  // Classic Korean cross-admit matchups
  { q: "연세대 고려대 어디", pages: 16 },
  { q: "성균관대 한양대 어디", pages: 14 },
  { q: "중앙대 경희대 어디", pages: 14 },
  { q: "건국대 동국대 어디", pages: 12 },
  { q: "의대 서울대 어디", pages: 14 },
];

const WAVE2_QUERIES: Array<{ q: string; pages: number }> = [
  // Department-specific & outcome-specific high-yield queries (brand new non-overlapping pool!)
  { q: "컴공 합격", pages: 18 },
  { q: "경영 합격했습니다", pages: 16 },
  { q: "경제 합격했습니다", pages: 14 },
  { q: "반도체 합격", pages: 14 },
  { q: "전자공학 합격", pages: 14 },
  { q: "기계공학 합격", pages: 14 },
  { q: "화공 합격", pages: 12 },
  { q: "간호학과 합격", pages: 14 },
  { q: "자유전공 합격", pages: 12 },
  { q: "수시 합격했습니다", pages: 22 },
  { q: "정시 합격했습니다", pages: 22 },
  { q: "편입 합격", pages: 18 },
  { q: "최초합 떴", pages: 18 },
  { q: "추합 떴", pages: 18 },
  { q: "추가합격 됐", pages: 16 },
  { q: "추가합격 했", pages: 16 },
  { q: "문닫고 합격", pages: 16 },
  { q: "스나 성공 합격", pages: 18 },
  { q: "재수 성공 합격", pages: 18 },
  { q: "반수 성공 합격", pages: 18 },
  { q: "삼수 성공 합격", pages: 14 },
  { q: "현역 합격", pages: 20 },
  { q: "수시 6광탈", pages: 8 },
  { q: "정시 3승", pages: 16 },
  { q: "정시 2승", pages: 14 },
  { q: "수시 3승", pages: 14 },
  { q: "수시 2승", pages: 14 },
  { q: "수시 4승", pages: 12 },
  { q: "수시 5승", pages: 10 },
  { q: "서울대 의대 합격", pages: 14 },
  { q: "연세대 의대 합격", pages: 14 },
  { q: "고려대 의대 합격", pages: 12 },
  { q: "성균관대 의대 합격", pages: 10 },
  { q: "가톨릭대 의대 합격", pages: 12 },
  { q: "울산대 의대 합격", pages: 10 },
  { q: "한양대 의대 합격", pages: 10 },
  { q: "중앙대 의대 합격", pages: 10 },
  { q: "경희대 의대 합격", pages: 12 },
  { q: "부산대 의대 합격", pages: 10 },
  { q: "경북대 의대 합격", pages: 10 },
  { q: "경희대 한의대 합격", pages: 12 },
  { q: "약대 합격했습니다", pages: 16 },
  { q: "치대 합격했습니다", pages: 14 },
  { q: "한의대 합격했습니다", pages: 14 },
  { q: "수의대 합격했습니다", pages: 12 },
  { q: "유니스트 합격", pages: 10 },
  { q: "지스트 합격", pages: 10 },
  { q: "디지스트 합격", pages: 8 },
  { q: "서울시립대 합격했습니다", pages: 14 },
  { q: "한국외대 합격했습니다", pages: 14 },
  { q: "이화여대 합격했습니다", pages: 14 },
  { q: "건국대 합격했습니다", pages: 16 },
  { q: "동국대 합격했습니다", pages: 14 },
  { q: "홍익대 합격했습니다", pages: 14 },
  { q: "국민대 합격했습니다", pages: 12 },
  { q: "숭실대 합격했습니다", pages: 12 },
  { q: "세종대 합격했습니다", pages: 12 },
  { q: "단국대 합격했습니다", pages: 12 },
  { q: "인하대 합격했습니다", pages: 12 },
  { q: "아주대 합격했습니다", pages: 12 },
  { q: "부산대 합격했습니다", pages: 14 },
  { q: "경북대 합격했습니다", pages: 14 },
  { q: "성균관대 합격했습니다", pages: 16 },
  { q: "한양대 합격했습니다", pages: 16 },
  { q: "서강대 합격했습니다", pages: 16 },
  { q: "중앙대 합격했습니다", pages: 16 },
  { q: "경희대 합격했습니다", pages: 16 },
];

const WAVE3_DEEP_QUERIES: Array<{ q: string; startPage: number; endPage: number }> = [
  { q: "붙었습니다 대학", startPage: 31, endPage: 55 },
  { q: "합격했습니다 대학", startPage: 31, endPage: 55 },
  { q: "최초합 했", startPage: 26, endPage: 50 },
  { q: "추합 됐", startPage: 26, endPage: 50 },
  { q: "합격 인증", startPage: 26, endPage: 50 },
  { q: "합격수기 내신", startPage: 26, endPage: 50 },
  { q: "합격수기 수능", startPage: 26, endPage: 50 },
  { q: "어디갈까요 합격", startPage: 26, endPage: 50 },
  { q: "골라주세요 합격", startPage: 26, endPage: 50 },
  { q: "동시합격", startPage: 21, endPage: 45 },
  { q: "복수합격", startPage: 21, endPage: 45 },
  { q: "3관왕", startPage: 21, endPage: 45 },
  { q: "서울대 붙었", startPage: 21, endPage: 45 },
  { q: "연세대 붙었", startPage: 21, endPage: 45 },
  { q: "고려대 붙었", startPage: 21, endPage: 45 },
  { q: "성균관대 붙었", startPage: 21, endPage: 45 },
  { q: "한양대 붙었", startPage: 21, endPage: 45 },
  { q: "중앙대 붙었", startPage: 21, endPage: 45 },
  { q: "경희대 붙었", startPage: 21, endPage: 45 },
  { q: "의대 붙었", startPage: 23, endPage: 48 },
  { q: "약대 붙었", startPage: 19, endPage: 42 },
  { q: "한의대 붙었", startPage: 17, endPage: 38 },
  { q: "논술 붙었", startPage: 21, endPage: 45 },
  { q: "학종 붙었", startPage: 21, endPage: 45 },
  { q: "교과 붙었", startPage: 21, endPage: 45 },
];

const WAVE4_QUERIES: Array<{ q: string; pages: number }> = [
  { q: "2025 합격 대학", pages: 14 },
  { q: "2024 합격 대학", pages: 14 },
  { q: "2023 합격 대학", pages: 14 },
  { q: "2022 합격 대학", pages: 14 },
  { q: "2021 합격 대학", pages: 12 },
  { q: "합격했네요", pages: 14 },
  { q: "붙었네요", pages: 14 },
  { q: "등록했어요", pages: 14 },
  { q: "등록했습니다", pages: 14 },
  { q: "입학합니다", pages: 14 },
  { q: "최종 합격", pages: 16 },
  { q: "수시 5합", pages: 10 },
  { q: "수시 4합", pages: 10 },
  { q: "수시 3합", pages: 12 },
  { q: "수시 2합", pages: 12 },
  { q: "정시 2합", pages: 12 },
  { q: "지거국 합격", pages: 14 },
  { q: "인서울 합격", pages: 14 },
  { q: "의치한약수 합격", pages: 14 },
  { q: "서성한 합격", pages: 14 },
  { q: "중경외시 합격", pages: 14 },
  { q: "건동홍 합격", pages: 14 },
  { q: "국숭세단 합격", pages: 12 },
];

async function main() {
  const isTest = process.argv.includes("--test");
  const isWave2 = process.argv.includes("--wave2");
  const isWave3 = process.argv.includes("--wave3");
  const isWave4 = process.argv.includes("--wave4");
  const targetArg = process.argv.find((a) => a.startsWith("--target="));
  const targetNewRecords = targetArg ? Number(targetArg.split("=")[1]) : isTest ? 50 : 3000;

  const dataDir = path.join(process.cwd(), "data");
  const unisPath = path.join(dataDir, "universities.json");
  const caPath = path.join(dataDir, "crossadmit.json");
  const admPath = path.join(dataDir, "all-admissions.json");

  const universities: UniversityProfile[] = JSON.parse(fs.readFileSync(unisPath, "utf-8"));
  const bySlug = new Map(universities.map((u) => [u.slug, u]));
  const caRecords: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));
  const admRecords: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));

  const existingCaHashes = new Set(caRecords.map((c) => c.sourceHash).filter(Boolean));
  const existingAdmIds = new Set(admRecords.map((a) => a.id));

  const queryList = isTest
    ? TEST_QUERIES
    : isWave4
      ? WAVE4_QUERIES
      : isWave2
        ? WAVE2_QUERIES
        : MEGA_QUERIES;

  // Phase 1: Discover unique Orbi post URLs across all queries & pages
  const candidateMap = new Map<string, SearchHit>();
  const searchTasks: Array<() => Promise<void>> = [];

  if (isWave3) {
    for (const item of WAVE3_DEEP_QUERIES) {
      for (let p = item.startPage; p <= item.endPage; p++) {
        searchTasks.push(async () => {
          const hits = await fetchOrbiSearchPage(item.q, p);
          for (const h of hits) {
            if (candidateMap.has(h.postId)) continue;
            if (AD_OR_NOISE_RX.test(h.title) || PROFANITY_RX.test(h.title)) continue;
            const { year } = parseOrbiDateYear(h.date);
            if (year < 2019) continue;
            candidateMap.set(h.postId, h);
          }
        });
      }
    }
  } else {
    for (const item of queryList) {
      for (let p = 1; p <= item.pages; p++) {
        searchTasks.push(async () => {
          const hits = await fetchOrbiSearchPage(item.q, p);
          for (const h of hits) {
            if (candidateMap.has(h.postId)) continue;
            if (AD_OR_NOISE_RX.test(h.title) || PROFANITY_RX.test(h.title)) continue;
            const { year } = parseOrbiDateYear(h.date);
            if (year < 2019) continue;
            candidateMap.set(h.postId, h);
          }
        });
      }
    }
  }

  console.log(`[Phase 1] Running ${searchTasks.length} search page fetches (concurrency=8)...`);
  await runPool(searchTasks, 8);

  const candidates = Array.from(candidateMap.values());
  // Prioritize candidates whose titles already mention a Korean university or admission keyword
  candidates.sort((a, b) => {
    const score = (h: SearchHit) =>
      (matchSchoolsInText(h.title).length > 0 ? 4 : 0) +
      (PERSONAL_ACCEPT_RX.test(h.title) ? 4 : 0) +
      (parseOrbiDateYear(h.date).year >= 2023 ? 2 : 0);
    return score(b) - score(a);
  });

  console.log(`[Phase 1 Done] Discovered ${candidates.length} unique candidate posts. Fetching & parsing bodies...`);

  let scannedBodies = 0;
  let addedCross = 0;
  let addedAdm = 0;
  let lastSavedCount = 0;
  const pairCounter = new Map<string, number>();

  const saveCheckpoint = () => {
    if (isTest) return;
    fs.writeFileSync(caPath, JSON.stringify(caRecords, null, 2), "utf-8");
    fs.writeFileSync(admPath, JSON.stringify(admRecords, null, 2), "utf-8");
    console.log(
      `  [Checkpoint Saved] scanned=${scannedBodies}/${candidates.length} | +${addedCross} KR multi-offer, +${addedAdm} KR admissions (total CA=${caRecords.length}, ADM=${admRecords.length})`
    );
  };

  let stopFlag = false;
  const bodyTasks = candidates.map((hit) => async () => {
    if (stopFlag) return;
    if (addedAdm >= targetNewRecords) {
      stopFlag = true;
      return;
    }

    const body = await fetchOrbiBody(hit.href);
    scannedBodies++;
    if (!body) return;

    const parsed = parseKoreanAdmissionPost(hit, body);
    if (!parsed) return;

    const regUni = bySlug.get(parsed.registeredSlug);
    if (!regUni) return;

    const postHash = crypto
      .createHash("sha256")
      .update(`orbi:${hit.postId}:${parsed.registeredSlug}:${[...parsed.admittedSlugs].sort().join(",")}`)
      .digest("hex")
      .slice(0, 16);

    const admittedNames = parsed.admittedSlugs.map((s) => bySlug.get(s)?.name.ko || s);
    const admittedMajors: Record<string, string> = {};
    for (const n of admittedNames) admittedMajors[n] = parsed.major;

    // Multi-offer -> crossadmit.json
    if (parsed.admittedSlugs.length >= 2 && !existingCaHashes.has(postHash)) {
      existingCaHashes.add(postHash);
      for (const s of parsed.admittedSlugs) {
        if (s === regUni.slug) continue;
        const other = bySlug.get(s);
        if (!other) continue;
        const key = [regUni.shortName, other.shortName].sort().join(" vs ");
        pairCounter.set(key, (pairCounter.get(key) || 0) + 1);
      }

      const reasonTags = [
        parsed.admissionType,
        parsed.specs.scholarship ? "장학금" : "국내 실측",
      ];

      caRecords.unshift({
        id: `kr-orbi-${postHash}`,
        admittedUniversities: admittedNames,
        registeredUniversity: regUni.name.ko,
        admittedSlugs: parsed.admittedSlugs,
        registeredSlug: regUni.slug,
        admittedMajors,
        registeredMajor: parsed.major,
        reasonTags,
        quote: parsed.review
          ? parsed.review.slice(0, 200)
          : `${parsed.year} ${parsed.admissionType} 복수합격 기록`,
        review: parsed.review,
        specs: Object.keys(parsed.specs).length > 0 ? parsed.specs : undefined,
        admissionType: parsed.admissionType,
        subreddit: "국내 수험생 커뮤니티",
        verified: false,
        year: parsed.year,
        source: "public-archive",
        sourceHash: postHash,
        createdAt: parsed.createdIso,
      });
      addedCross++;
    }

    // All valid Korean admissions (multi + single with specs/review) -> all-admissions.json
    const admId = `kr-orbi-adm-${postHash}`;
    if (!existingAdmIds.has(admId)) {
      existingAdmIds.add(admId);
      admRecords.unshift({
        id: admId,
        university: regUni.name.ko,
        universityEn: regUni.name.en,
        universitySlug: regUni.slug,
        major: parsed.major,
        year: parsed.year,
        admissionType: parsed.admissionType,
        status: parsed.admittedSlugs.length >= 2 ? "등록" : "합격",
        createdAt: parsed.createdIso,
        source: "web",
        username: `kr_${postHash.slice(0, 6)}`,
        alsoAdmitted: admittedNames.filter((n) => n !== regUni.name.ko),
        testScores: parsed.specs.testScore
          ? { type: "수능", score: parsed.specs.testScore }
          : undefined,
        gpa: parsed.specs.gpa ? { unweighted: parsed.specs.gpa } : undefined,
        specialSkills: [
          ...(parsed.specs.scholarship ? [`🏆 ${parsed.specs.scholarship}`] : []),
          ...(parsed.specs.extracurriculars || []),
        ],
        review: parsed.review,
        likes: 0,
        comments: [],
      });
      addedAdm++;

      if (!isTest && addedAdm - lastSavedCount >= 400) {
        lastSavedCount = addedAdm;
        saveCheckpoint();
      }
    }
  });

  await runPool(bodyTasks, 10);

  if (!isTest) {
    saveCheckpoint();
  }

  console.log(`\n=== KOREAN MEGA HARVEST SUMMARY (${isTest ? "DRY TEST" : "SAVED"}) ===`);
  console.log(`Candidate posts fetched: ${scannedBodies}`);
  console.log(`Newly extracted KR multi-offer cross-admits: +${addedCross}`);
  console.log(`Newly extracted KR total admissions records: +${addedAdm}`);
  console.log(`Total crossadmit.json: ${caRecords.length} | Total all-admissions.json: ${admRecords.length}`);

  const topPairs = Array.from(pairCounter.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([k, v]) => `  - ${k}: +${v}`);
  if (topPairs.length > 0) {
    console.log("\nTop Korean Cross-Admit Pairs harvested:\n" + topPairs.join("\n"));
  }

  if (isTest) {
    console.log("\n--- 5 SAMPLE PARSED KOREAN RECORDS ---");
    for (const s of caRecords.slice(0, 5)) {
      console.log({
        year: s.year,
        type: s.admissionType,
        enrolled: `${s.registeredUniversity} (${s.registeredMajor})`,
        also: s.admittedUniversities.filter((x) => x !== s.registeredUniversity),
        specs: s.specs,
        review: s.review?.slice(0, 140),
      });
    }
  }
}

main().catch((err) => {
  console.error("[KoreanMega] Fatal:", err);
  process.exit(1);
});
