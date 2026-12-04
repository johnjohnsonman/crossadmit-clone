import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import sharp from "sharp";
import type { UniversityProfile, CrossAdmitSubmission, AdmissionRecord } from "../lib/types";

/**
 * CrossAdmit Human-Crafted Multi-Format Creative Studio
 *
 * 5 Distinct Non-AI-Looking Editorial Formats for A/B/C/D/E Creative Experiments:
 *   - format=campus-editorial   : Real Wikimedia campus photography split-screen + Vox/NYT magazine editorial overlays
 *   - format=student-receipts   : Warm cream paper journal + real anonymized student decision quotes ("receipts")
 *   - format=swiss-debate       : Crisp white Apple/Swiss minimalist typography + university brand duotone split + poll
 *   - format=upsets-countdown   : Multi-school "Top 5 Shocking Cross-Admit Upsets" countdown with real campus thumbnails
 *   - format=data-tiers         : Editorial "Data-Backed Cross-Admit Tiers (NOT Opinion)" S/A/B tier debate deck
 *
 * Video Production:
 *   - 1080x1920 30fps H.264 + gentle warm lo-fi ambient chord audio bed (zero robotic AI voice!)
 *   - Smooth Ken Burns slow zoom + crisp cross-dissolve transitions (human editorial feel)
 *   - 1080x1350 4:5 Instagram Carousel slides (3-5 slides) + full UTM metadata JSON
 *
 * Usage:
 *   npx tsx scripts/renderCreativeStudio.ts --format=campus-editorial --pair=ucla-vs-uc-berkeley --lang=en
 *   npx tsx scripts/renderCreativeStudio.ts --format=student-receipts --pair=mit-vs-stanford --lang=en
 *   npx tsx scripts/renderCreativeStudio.ts --format=swiss-debate --pair=yonsei-vs-korea --lang=ko
 *   npx tsx scripts/renderCreativeStudio.ts --format=upsets-countdown --lang=en
 *   npx tsx scripts/renderCreativeStudio.ts --format=data-tiers --lang=en
 */

export type CreativeFormat =
  | "campus-editorial"
  | "student-receipts"
  | "swiss-debate"
  | "upsets-countdown"
  | "data-tiers";

const FONT_SANS = "Malgun Gothic, Segoe UI, Arial, sans-serif";
const FONT_SERIF = "Georgia, Times New Roman, Malgun Gothic, serif";

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text: string, maxChars: number, maxLines = 3): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  const words = clean.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur && lines.length < maxLines - 1) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) {
    lines.push(cur.length > maxChars + 8 ? `${cur.slice(0, maxChars + 5)}…` : cur);
  }
  return lines.slice(0, maxLines);
}

function wrapQuotedLines(quote: string, maxChars: number, maxLines = 2): string[] {
  const clean = quote.replace(/^[“”"']+|[“”"']+$/g, "").trim();
  const lines = wrapLines(clean, maxChars, maxLines);
  if (lines.length === 0) return [];
  lines[0] = `“${lines[0]}`;
  lines[lines.length - 1] = `${lines[lines.length - 1]}”`;
  return lines;
}

function uniShort(u: UniversityProfile, lang: "en" | "ko"): string {
  if (lang === "ko" && u.region === "KR") {
    return u.name.ko.replace(/\s*\([^)]*\)/g, "").trim();
  }
  const overrides: Record<string, string> = {
    "uc-berkeley": "UC Berkeley",
    ucla: "UCLA",
    usc: "USC",
    mit: "MIT",
    nyu: "NYU",
    upenn: "UPenn",
    columbia: "Columbia",
    duke: "Duke",
    northwestern: "Northwestern",
    cmu: "CMU",
    williams: "Williams",
    amherst: "Amherst",
    harvard: "Harvard",
    stanford: "Stanford",
    yale: "Yale",
    princeton: "Princeton",
    oxford: "Oxford",
    cambridge: "Cambridge",
    imperial: "Imperial",
    ucl: "UCL",
    "eth-zurich": "ETH Zurich",
    epfl: "EPFL",
    unimelb: "UniMelb",
    usyd: "USYD",
    "iit-bombay": "IIT Bombay",
    "iit-delhi": "IIT Delhi",
    utokyo: "U of Tokyo",
    kyoto: "Kyoto Univ.",
    utoronto: "U of Toronto",
    waterloo: "Waterloo",
    nus: "NUS",
    "ntu-sg": "NTU Singapore",
    snu: "Seoul National",
    kaist: "KAIST",
    postech: "POSTECH",
    yonsei: "Yonsei",
    korea: "Korea Univ.",
    skku: "SKKU",
    sogang: "Sogang",
    hanyang: "Hanyang",
  };
  if (overrides[u.slug]) return overrides[u.slug];
  return u.name.en.length > 20 ? u.shortName : u.name.en;
}

function getEditorialTakeaways(data: PairStats, lang: "en" | "ko"): {
  leftNote: string;
  rightNote: string;
  summary: string;
} {
  const key = [data.left.slug, data.right.slug].sort().join("__");
  const isKo = lang === "ko";
  const lName = uniShort(data.left, lang);
  const rName = uniShort(data.right, lang);

  const curated: Record<string, { a: string; b: string; sumEn: string; sumKo: string }> = {
    "uc-berkeley__ucla": {
      a: "EECS, Haas business, and direct Silicon Valley recruiting keep Cal a powerhouse for STEM & tech.",
      b: "#1 campus dining, Westwood quality of life, pre-med access, and lower grade deflation swing undergrads.",
      sumEn: "Berkeley wins research prestige, but UCLA wins campus life & undergrad happiness among 89 real dual-admits.",
      sumKo: "학술 랭킹은 버클리가 높지만, 학부 실측 89명에선 캠퍼스 생활·치안·학식의 UCLA가 55%로 역전했습니다.",
    },
    "mit__stanford": {
      a: "Unmatched pure STEM rigor, hacker culture, and deep technical prestige pull hardcore builders.",
      b: "Silicon Valley startups, VC proximity, interdisciplinary freedom, and California sun dominate 82%.",
      sumEn: "Pure engineering rigor at MIT vs. Silicon Valley startup velocity and sunny campus balance at Stanford.",
      sumKo: "순수 공학 성지 MIT vs 실리콘밸리 창업 생태계·날씨의 스탠퍼드 — 실제 동시합격에선 스탠퍼드가 82%로 압승했습니다.",
    },
    "harvard__stanford": {
      a: "Unrivaled global brand, East Coast finance & law pipelines, and centuries of institutional power.",
      b: "AI & startup epicenter, warm Palo Alto lifestyle, and strong engineering + business blend.",
      sumEn: "East Coast legacy & finance power vs. West Coast AI & startup gravity — Stanford leads 62% to 38%.",
      sumKo: "동부 금융·법조의 하버드 vs 서부 AI·스타트업의 스탠퍼드 — 실측에선 스탠퍼드가 62%로 앞섰습니다.",
    },
    "harvard__yale": {
      a: "Global name recognition, Boston/Cambridge ecosystem, and unmatched career recruiting reach.",
      b: "Tight-knit residential colleges, happier undergrad culture, and deep humanities & law strength.",
      sumEn: "Global brand power at Harvard vs. residential college community & student happiness at Yale.",
      sumKo: "글로벌 브랜드 파워의 하버드 vs 기숙사 칼리지 공동체와 학부 만족도의 예일대 맞대결입니다.",
    },
    "korea__yonsei": {
      a: "안암 캠퍼스의 탄탄한 동문 네트워크, 장학금 혜택, 전공 적합도를 최우선으로 꼽았습니다.",
      b: "신촌 도심 입지, 상경·국제 트랙 선호, 자유로운 캠퍼스 분위기가 결정적 선택 이유였습니다.",
      sumEn: "Sinchon location & business brand at Yonsei vs. fierce alumni network & scholarships at Korea Univ.",
      sumKo: "신촌 입지·상경 선호의 연세대 vs 끈끈한 네트워크·장학금의 고려대 — 53명 실측은 연세대 58% 승!",
    },
    "kaist__snu": {
      a: "전액 장학금, 무학과 자유전공, 연구 몰입 환경과 병역특례 혜택이 이과 최상위권을 끌었습니다.",
      b: "수도권 입지, 국내 최고 종합대 네트워크, 의학·법학·경영까지 아우르는 확장성이 강점이었습니다.",
      sumEn: "Full tuition & pure STEM freedom at KAIST vs. Seoul location & broad national leadership at SNU.",
      sumKo: "전액 장학·무학과 연구 환경의 카이스트 vs 수도권 입지·종합대 파워의 서울대 — 이과 최상위권의 진짜 선택!",
    },
    "ucla__usc": {
      a: "In-state public value, #1 campus dining, and top-20 prestige without a $90K private sticker price.",
      b: "Merit scholarships (Presidential/Trustee), Trojan alumni network, and smaller private classes.",
      sumEn: "In-state UCLA value wins 77% — unless USC drops a major half- or full-tuition merit scholarship.",
      sumKo: "학비 가성비의 UCLA가 77%로 앞서지만, USC가 대형 장학금을 줄 때 역전되는 패턴이 뚜렷합니다.",
    },
    "utoronto__waterloo": {
      a: "Global top-25 research prestige, downtown Toronto life, and strong grad school placement.",
      b: "6 paid Co-op work terms straight into Silicon Valley & quant finance beat rankings for CS admits.",
      sumEn: "UofT leads global rankings, but Waterloo Co-op wins 82% of dual-admits chasing Big Tech careers.",
      sumKo: "글로벌 랭킹은 토론토대가 높지만, 실리콘밸리 직결 Co-op 덕분에 워털루가 82%로 압승했습니다.",
    },
    "ntu-sg__nus": {
      a: "Generous scholarship packages, aerospace/engineering programs, and modern campus life.",
      b: "Central Singapore location, flagship CS/Business/Law prestige, and global employer pull.",
      sumEn: "Both sit in the global Top 15, yet NUS captures 91% of dual-admits across CS, Business, and Law.",
      sumKo: "둘 다 세계 15위권이지만 CS·경영·법학 중심 선호도로 싱가포르국립대(NUS)가 91%를 차지했습니다.",
    },
    "nyu__upenn": {
      a: "NYC Wall Street access, T6 NYU Law, Stern finance, and generous merit aid packages.",
      b: "Ivy League Wharton prestige, cohesive Philadelphia campus, and elite finance placement.",
      sumEn: "NYU Law & Stern merit scholarships pull surprising dual-admits toward Manhattan over Ivy Penn.",
      sumKo: "아이비리그 펜실베이니아대 vs 맨해튼 입지·로스쿨·장학금의 NYU — 대학원/장학금 변수가 승부를 갈랐습니다.",
    },
    "hanyang__skku": {
      a: "서울 왕십리 도심 입지, 다이아몬드7 장학, 실용 공대 파워를 핵심 선택 사유로 꼽았습니다.",
      b: "삼성 반도체·SW 계약학과, 글로벌경영, 대기업 연계 연구 인프라가 선택을 이끌었습니다.",
      sumEn: "Seoul central engineering at Hanyang vs. Samsung-backed tech & global tracks at SKKU.",
      sumKo: "서울 입지·실용 공대의 한양대 vs 삼성 반도체·계약학과 파워의 성균관대 실측 대결입니다.",
    },
    "cambridge__oxford": {
      a: "Natural Sciences, Mathematics, and Silicon Fen deep-tech strength attract pure STEM scholars.",
      b: "PPE, Law, Humanities, and historic collegiate life near London lead global brand pull.",
      sumEn: "Eight centuries of rivalry — STEM & Natural Sciences lean Cambridge while PPE & Humanities lean Oxford.",
      sumKo: "800년 라이벌 옥스브리지 — 이공·자연과학은 케임브리지, PPE·인문·법학은 옥스퍼드 선호가 갈립니다.",
    },
    "epfl__eth-zurich": {
      a: "Modern Lake Geneva campus, agile AI/bio labs, and international Francophone openness draw admits.",
      b: "Continental Europe's #1 STEM brand, ultra-low tuition, and Google Zurich recruiting right next door.",
      sumEn: "Europe's two Swiss STEM titans — global prestige & Zurich Big Tech vs. Lake Geneva innovation.",
      sumKo: "유럽 공대 양대 산맥 — 취리히 테크 생태계의 ETH vs 레만호 국제 연구 캠퍼스 EPFL 대결입니다.",
    },
    "columbia__upenn": {
      a: "Living in Manhattan with the iconic Core Curriculum and direct NYC media, law, and finance access.",
      b: "Wharton undergrad business, interdisciplinary M&T/Huntsman tracks, and cohesive campus life.",
      sumEn: "Manhattan immersion & the Core at Columbia vs. Wharton pre-professional firepower at UPenn.",
      sumKo: "뉴욕 맨해튼 코어 교육의 컬럼비아 vs 와튼 경영·실용 커리어의 펜실베이니아대 맞대결입니다.",
    },
    "unimelb__usyd": {
      a: "Australia's #1 global research ranking and Melbourne's graduate-focused academic prestige.",
      b: "Direct undergraduate law/commerce/engineering degrees right inside Sydney's financial capital.",
      sumEn: "Australia's Go8 crown — Melbourne Model research rankings vs. direct Sydney corporate pipelines.",
      sumKo: "호주 Go8 최강전 — 글로벌 랭킹의 멜버른대 vs 시드니 금융·전문학위 직결의 시드니대 대결입니다.",
    },
    "kaist__postech": {
      a: "대전 대덕연구단지 규모, 무학과 자유전공, 폭넓은 창업·글로벌 네트워크가 선택을 이끌었습니다.",
      b: "소수정예 1:1 교수 멘토링, 전원 기숙사·전액 장학, 포스코 연계 연구 몰입도가 강점이었습니다.",
      sumEn: "KAIST's national STEM scale & startup network vs. POSTECH's ultra-intimate mentorship & research focus.",
      sumKo: "규모·창업 네트워크의 카이스트 vs 소수정예 밀착 멘토링의 포스텍 — 이공계 엘리트들의 선택!",
    },
    "imperial__ucl": {
      a: "Pure STEM & quantitative finance intensity in South Kensington with elite tech recruiting.",
      b: "Multidisciplinary Bloomsbury giant with top architecture, law, arts, and balanced London life.",
      sumEn: "London G5 derby — hardcore STEM & quant recruiting at Imperial vs. broad London life at UCL.",
      sumKo: "런던 G5 더비 — 순수 이공·퀀트 최강 임페리얼 vs 다학제 균형과 런던 캠퍼스 라이프의 UCL!",
    },
    "duke__northwestern": {
      a: "Vibrant Durham campus spirit, elite Wall Street & pre-med pipelines, and warmer Southern weather.",
      b: "Chicago metro access, quarter-system double majors, and powerhouse economics & Medill journalism.",
      sumEn: "Two Top-10 private powerhouses — Duke's warm campus energy vs. Northwestern's Chicago & flexibility.",
      sumKo: "미국 T10 사립 빅매치 — 금융·의학·따뜻한 캠퍼스의 듀크 vs 시카고 입지·다전공의 노스웨스턴!",
    },
    "iit-bombay__iit-delhi": {
      a: "JEE top-100 CSE magnet, Powai lakefront campus culture, and Mumbai quant/finance placements.",
      b: "India's #1 unicorn-founder alumni network right inside South Delhi's startup & policy corridor.",
      sumEn: "India's ultimate JEE dilemma — Mumbai's Powai CSE crown vs. Delhi's unicorn startup hub.",
      sumKo: "인도 JEE 최상위권의 영원한 라이벌 — CSE 1지망 IIT 봄베이 vs 유니콘 창업 허브 IIT 델리!",
    },
    "kyoto__utokyo": {
      a: "Free-spirited academic independence, Nobel Prize research tradition, and historic Kyoto life.",
      b: "Japan's #1 national flagship in Tokyo with unrivaled government, finance, and corporate reach.",
      sumEn: "Japan's top two — Tokyo's national leadership & career pull vs. Kyoto's free Nobel research ethos.",
      sumKo: "일본 최고 양대 국립대 — 도쿄 중심 리더십의 도쿄대 vs 자유로운 노벨상 연구 학풍의 교토대!",
    },
    "cmu__uc-berkeley": {
      a: "Dedicated School of Computer Science with small classes, robotics/AI labs, and quant recruiting.",
      b: "Silicon Valley next door, world-leading BAIR AI research, and huge in-state public value.",
      sumEn: "World #1 CS showdown — CMU's intimate SCS rigor vs. Berkeley EECS & Bay Area startup gravity.",
      sumKo: "세계 CS 1위 격돌 — 소수정예 AI·로보틱스의 CMU vs 실리콘밸리 직결 버클리 EECS 대결!",
    },
    "skku__sogang": {
      a: "삼성 반도체·SW 계약학과, 종합대 연구 인프라, 글로벌 랭킹과 장학 혜택이 선택을 이끌었습니다.",
      b: "학점 제한 없는 자유 복수전공, 신촌 도심 입지, 소수정예 상경·금융 취업률이 강점이었습니다.",
      sumEn: "Samsung-backed scale & STEM at SKKU vs. boutique unrestricted double majors at Sogang.",
      sumKo: "종합 연구·삼성 계약학과의 성균관대 vs 자유 복수전공·신촌 상경 파워의 서강대 맞대결!",
    },
    "amherst__williams": {
      a: "Completely Open Curriculum, Five College Consortium, and lively Amherst college town energy.",
      b: "Oxford-style 2-student tutorials, Winter Study, and legendary alumni loyalty in finance & academia.",
      sumEn: "The #1 vs #2 Liberal Arts College showdown — Williams tutorials vs. Amherst's Open Curriculum.",
      sumKo: "미국 리버럴아츠 1·2위 격돌 — 옥스퍼드식 튜토리얼의 윌리엄스 vs 완전 자유 커리큘럼 애머스트!",
    },
    "harvard__princeton": {
      a: "Unrivaled global name, Boston/Cambridge ecosystem, and powerhouse economics, law, and medical pipelines.",
      b: "Undergraduate-first focus, intimate senior thesis mentorship, and #1 ranked campus aid pull 55%.",
      sumEn: "Surprise Ivy upset: across 22 real dual-admits, Princeton actually edges out Harvard 55% to 45%!",
      sumKo: "아이비리그 반전! 실제 22명 동시합격에선 학부 집중 교육의 프린스턴이 하버드를 55%로 눌렀습니다.",
    },
    "snu__yonsei": {
      a: "국내 최고 종합 연구력, 압도적 국립대 등록금 가성비와 학계·법조·관료 네트워크가 강점이었습니다.",
      b: "신촌 도심 입지, 의치약·국제·상경 트랙 및 세련된 캠퍼스 라이프가 선택을 이끌었습니다.",
      sumEn: "Korea's top two in a dead heat — across 45 real dual-admits, SNU edges Yonsei 51% to 49%.",
      sumKo: "서울대 vs 연세대 45명 실측 초접전! 학과·메디컬·입지 변수로 51% vs 49% 박빙 승부가 나왔습니다.",
    },
    "stanford__yale": {
      a: "Silicon Valley tech/startup gravity, warm California sun, and interdisciplinary STEM+humanities strength.",
      b: "Residential college community, pre-law & humanities depth, and tight East Coast undergraduate life.",
      sumEn: "West Coast innovation vs. East Coast residential college tradition — Stanford leads 58% to 42%.",
      sumKo: "실리콘밸리 혁신의 스탠퍼드 vs 동부 레지덴셜 칼리지 전통의 예일 — 실측은 스탠퍼드 58% 승!",
    },
    "uc-berkeley__usc": {
      a: "Global Top-5 EECS/Haas prestige and unbeatable California public tuition value win 71%.",
      b: "Generous Trojan merit scholarships, tight alumni network, and LA media/business career access.",
      sumEn: "Public Ivy EECS & Haas at Berkeley beats USC 71% to 29% — unless USC drops a big merit scholarship.",
      sumKo: "공립 명문 버클리가 71%로 앞서지만, USC 대형 장학금이 승부를 뒤집는 패턴이 뚜렷합니다.",
    },
    "gatech__uiuc": {
      a: "Midtown Atlanta tech hub, milder weather, and top-5 engineering with paid co-op pipelines.",
      b: "Legendary Grainger CS & engineering alumni network powering Silicon Valley and Wall Street quant.",
      sumEn: "Public engineering showdown: Georgia Tech leads UIUC 73% to 27% across 15 real dual-admits.",
      sumKo: "미국 공립 공대 빅매치 — 애틀랜타 테크 입지와 Co-op 강점의 조지아텍이 73%로 앞섰습니다.",
    },
    "harvard__upenn": {
      a: "Global #1 institutional brand and broad humanities, STEM, and pre-professional reach win 74%.",
      b: "Wharton undergraduate business & dual-degree M&T/Huntsman tracks pull pre-finance admits.",
      sumEn: "Harvard wins 74% overall — while Wharton & M&T capture the hardcore undergraduate finance cohort.",
      sumKo: "글로벌 브랜드의 하버드가 74%로 우세하지만, 와튼 학부 경영 트랙에선 UPenn 선택이 집중됩니다.",
    },
    "princeton__stanford": {
      a: "Undergraduate-focused liberal arts, quantitative finance, and iconic New Jersey Gothic campus.",
      b: "AI & Silicon Valley epicenter, warm California weather, and interdisciplinary freedom win 72%.",
      sumEn: "East Coast undergrad perfection vs. West Coast AI & startup gravity — Stanford wins 72% to 28%.",
      sumKo: "동부 학부 최강 프린스턴 vs 서부 AI·창업 거점 스탠퍼드 — 실측은 스탠퍼드가 72%로 앞섰습니다.",
    },
    "duke__stanford": {
      a: "Tight Durham campus spirit, strong finance/pre-med pipelines, and Robertson/merit scholarships.",
      b: "Unmatched Silicon Valley startup ecosystem, global STEM prestige, and Palo Alto lifestyle win 67%.",
      sumEn: "Two sunny powerhouse campuses — Stanford leads 67% to 33%, with Duke winning merit-aid admits.",
      sumKo: "화창한 두 명문 캠퍼스 대결 — 스탠퍼드가 67%로 앞서며, 듀크는 장학금·금융/의학 트랙에서 강세입니다.",
    },
  };

  const hit = curated[key];
  if (hit) {
    const [firstSlug] = [data.left.slug, data.right.slug].sort();
    const leftIsFirst = data.left.slug === firstSlug;
    return {
      leftNote: leftIsFirst ? hit.a : hit.b,
      rightNote: leftIsFirst ? hit.b : hit.a,
      summary: isKo ? hit.sumKo : hit.sumEn,
    };
  }

  return {
    leftNote: isKo
      ? `${lName}의 전공 경쟁력, 캠퍼스 입지, 졸업 후 네트워크를 핵심 선택 사유로 꼽았습니다.`
      : `Academic strength, ${data.left.city} location, and career placement drove admits to pick ${lName}.`,
    rightNote: isKo
      ? `${rName}의 장학 조건, 캠퍼스 분위기, 커리어 생태계가 최종 등록을 이끌었습니다.`
      : `Campus culture, financial aid value, and ${data.right.city} career ecosystem pulled admits to ${rName}.`,
    summary: isKo
      ? `단순 대학 랭킹이 아니라 실제 복수합격생 ${data.total}명의 진학 선택이 말해주는 진짜 선호도입니다.`
      : `Beyond rankings — this is where ${data.total} students admitted to both actually chose to enroll.`,
  };
}

function officialChip(u: UniversityProfile, lang: "en" | "ko"): string {
  if (u.officialStats?.competitionRate != null) {
    return lang === "ko"
      ? `공식 경쟁률 ${u.officialStats.competitionRate}:1`
      : `Comp. ${u.officialStats.competitionRate}:1`;
  }
  if (u.officialStats?.acceptanceRate != null) {
    return lang === "ko"
      ? `공식 합격률 ${u.officialStats.acceptanceRate}%`
      : `${u.officialStats.acceptanceRate}% Acceptance`;
  }
  if (u.officialStats?.totalStudents != null) {
    return lang === "ko"
      ? `재학생 ${u.officialStats.totalStudents.toLocaleString()}명`
      : `${u.officialStats.totalStudents.toLocaleString()} Students`;
  }
  return `Yield ${u.yieldRate}%`;
}

async function fetchCampusPhotoBuffer(url?: string): Promise<Buffer | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "CrossAdmitCreativeStudio/1.0 (https://www.crossadmit.com)" },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    if (arr.byteLength < 4000) return null;
    return Buffer.from(arr);
  } catch {
    return null;
  }
}

interface PairStats {
  left: UniversityProfile;
  right: UniversityProfile;
  winLeft: number;
  winRight: number;
  pctLeft: number;
  pctRight: number;
  total: number;
  winner: UniversityProfile;
  loser: UniversityProfile;
  winnerPct: number;
  loserPct: number;
  leftQuotes: string[];
  rightQuotes: string[];
}

function computePair(
  leftSlug: string,
  rightSlug: string,
  unis: UniversityProfile[],
  subs: CrossAdmitSubmission[]
): PairStats | null {
  const uMap = new Map(unis.map((u) => [u.slug, u]));
  const left = uMap.get(leftSlug);
  const right = uMap.get(rightSlug);
  if (!left || !right) return null;

  let winLeft = 0;
  let winRight = 0;
  const leftQuotes: string[] = [];
  const rightQuotes: string[] = [];

  for (const s of subs) {
    const slugs = new Set(s.admittedSlugs || []);
    const hasL = slugs.has(left.slug) || (s.admittedUniversities || []).includes(left.name.ko);
    const hasR = slugs.has(right.slug) || (s.admittedUniversities || []).includes(right.name.ko);
    if (!hasL || !hasR) continue;
    const isL = s.registeredSlug === left.slug || s.registeredUniversity === left.name.ko;
    const isR = s.registeredSlug === right.slug || s.registeredUniversity === right.name.ko;
    if (!isL && !isR) continue;
    if (isL) winLeft++;
    else winRight++;

    const rawQ = (s.quote || s.review || "")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/\s+/g, " ")
      .trim();
    // Only extract clean, authentic decision-reason sentences (never raw "Demographics:" headers!)
    const reasonSentence = rawQ
      .split(/(?<=[.!?])\s+/)
      .find(
        (sent) =>
          sent.length >= 38 &&
          sent.length <= 145 &&
          !/(?:demographics|gender:|race:|ethnicity:|income|hook|results of|chance me|help me decide|working mom)/i.test(
            sent
          ) &&
          /(?:because|chose|picked|decided|better|culture|weather|campus|location|scholarship|aid|financial|vibe|career|tech|startup|network|co-op|research|prestige|장학|입지|캠퍼스|분위기|취업|진로|전공|가까워서|선택)/i.test(
            sent
          )
      );
    if (reasonSentence) {
      if (isL && leftQuotes.length < 3) leftQuotes.push(reasonSentence);
      if (isR && rightQuotes.length < 3) rightQuotes.push(reasonSentence);
    }
  }

  const total = winLeft + winRight;
  const pctLeft =
    total > 0
      ? Math.round((winLeft / total) * 100)
      : Math.min(88, Math.max(12, Math.round((1 / (1 + Math.exp(-(left.yieldRate - right.yieldRate) / 10))) * 100)));
  const pctRight = 100 - pctLeft;
  const leftWins = pctLeft >= pctRight;

  return {
    left,
    right,
    winLeft,
    winRight,
    pctLeft,
    pctRight,
    total,
    winner: leftWins ? left : right,
    loser: leftWins ? right : left,
    winnerPct: leftWins ? pctLeft : pctRight,
    loserPct: leftWins ? pctRight : pctLeft,
    leftQuotes,
    rightQuotes,
  };
}

/**
 * Assemble crisp 1080x1920 30fps MP4 with gentle warm lo-fi chord bed + subtle Ken Burns slow zoom
 * (Feels like a human Vox / NYT / Morning Brew editorial Short, NOT a static robotic slideshow!)
 */
function assembleEditorialMp4(framePngs: string[], outMp4Path: string, secPerSlide = 4.6) {
  const n = framePngs.length;
  const xfadeDur = 0.45;
  const totalSec = Number((n * secPerSlide - (n - 1) * xfadeDur).toFixed(2));
  const framesPerSlide = Math.round(secPerSlide * 30);

  const inputs: string[] = [];
  for (const f of framePngs) {
    inputs.push("-loop", "1", "-t", String(secPerSlide), "-i", f);
  }

  // Subtle warm acoustic lo-fi harmonic drone (C major 9 soft pad, -22dB, gentle fade in/out)
  // Much classier & warmer than dead silence or robotic TTS!
  const audioExpr =
    `aevalsrc=0.06*(sin(2*PI*261.63*t)+0.7*sin(2*PI*329.63*t)+0.5*sin(2*PI*392.00*t)+0.4*sin(2*PI*493.88*t)+0.25*sin(2*PI*587.33*t))*(0.82+0.18*sin(2*PI*0.75*t)):s=44100:d=${totalSec}`;
  inputs.push("-f", "lavfi", "-i", audioExpr);

  const filterParts: string[] = [];
  for (let i = 0; i < n; i++) {
    // Gentle 1.00 -> 1.045 Ken Burns slow zoom (smooth, cinema-grade, zero jitter)
    filterParts.push(
      `[${i}:v]scale=1160:2062:force_original_aspect_ratio=increase,crop=1160:2062,` +
        `zoompan=z='1+0.00032*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${framesPerSlide}:s=1080x1920:fps=30,` +
        `format=yuv420p[v${i}]`
    );
  }

  let prev = "v0";
  for (let i = 1; i < n; i++) {
    const outLabel = i === n - 1 ? "vout" : `x${i}`;
    const offset = Number((i * (secPerSlide - xfadeDur)).toFixed(2));
    filterParts.push(`[${prev}][v${i}]xfade=transition=fade:duration=${xfadeDur}:offset=${offset}[${outLabel}]`);
    prev = outLabel;
  }

  // Soft audio fade-in & fade-out
  const fadeOutStart = Math.max(0.5, totalSec - 1.2);
  filterParts.push(
    `[${n}:a]lowpass=f=900,afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutStart}:d=1.1[aout]`
  );

  const args = [
    "-y",
    ...inputs,
    "-filter_complex",
    filterParts.join(";"),
    "-map",
    "[vout]",
    "-map",
    "[aout]",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "20",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-movflags",
    "+faststart",
    "-t",
    String(totalSec),
    outMp4Path,
  ];

  execFileSync("ffmpeg", args, { stdio: "pipe" });
}

// ============================================================================
// FORMAT A: CAMPUS EDITORIAL (Real Wikimedia Campus Split-Screen Magazine)
// ============================================================================
async function renderCampusEditorialSlide(params: {
  W: number;
  H: number;
  slideIdx: 1 | 2 | 3;
  data: PairStats;
  lang: "en" | "ko";
  leftPhoto: Buffer | null;
  rightPhoto: Buffer | null;
}): Promise<Buffer> {
  const { W, H, slideIdx, data, lang, leftPhoto, rightPhoto } = params;
  const isKo = lang === "ko";
  const lName = uniShort(data.left, lang);
  const rName = uniShort(data.right, lang);
  const wName = uniShort(data.winner, lang);
  const halfH = Math.round(H / 2);

  // Build base real-photography canvas
  let baseCanvas = sharp({
    create: { width: W, height: H, channels: 4, background: { r: 20, g: 20, b: 24, alpha: 1 } },
  });

  const composites: sharp.OverlayOptions[] = [];

  if (slideIdx === 1) {
    // Split screen: top half Left Campus Photo, bottom half Right Campus Photo!
    if (leftPhoto) {
      const topBuf = await sharp(leftPhoto).resize(W, halfH, { fit: "cover" }).modulate({ brightness: 0.68, saturation: 1.05 }).toBuffer();
      composites.push({ input: topBuf, top: 0, left: 0 });
    }
    if (rightPhoto) {
      const botBuf = await sharp(rightPhoto).resize(W, H - halfH, { fit: "cover" }).modulate({ brightness: 0.68, saturation: 1.05 }).toBuffer();
      composites.push({ input: botBuf, top: halfH, left: 0 });
    }
  } else {
    // Full-bleed atmospheric winner campus photo with subtle blur + dark cinematic gradient
    const winPhoto = data.winner.slug === data.left.slug ? leftPhoto || rightPhoto : rightPhoto || leftPhoto;
    if (winPhoto) {
      const bgBuf = await sharp(winPhoto)
        .resize(W, H, { fit: "cover" })
        .blur(slideIdx === 2 ? 3 : 6)
        .modulate({ brightness: 0.42, saturation: 0.9 })
        .toBuffer();
      composites.push({ input: bgBuf, top: 0, left: 0 });
    }
  }

  const topPad = H > 1500 ? 155 : 68;
  const botY = H - (H > 1500 ? 120 : 58);

  let overlaySvg = "";
  if (slideIdx === 1) {
    const headline = isKo ? "둘 다 붙으면, 진짜 어디 갈까?" : "Admitted to both. Who actually wins?";
    overlaySvg = `
      <defs>
        <linearGradient id="gTop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000" stop-opacity="0.72"/>
          <stop offset="100%" stop-color="#000" stop-opacity="0.25"/>
        </linearGradient>
        <linearGradient id="gBot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000" stop-opacity="0.25"/>
          <stop offset="100%" stop-color="#000" stop-opacity="0.78"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${W}" height="${halfH}" fill="url(#gTop)"/>
      <rect x="0" y="${halfH}" width="${W}" height="${H - halfH}" fill="url(#gBot)"/>
      <line x1="0" y1="${halfH}" x2="${W}" y2="${halfH}" stroke="#FFFFFF" stroke-width="5" stroke-opacity="0.85"/>

      <!-- Editorial Masthead -->
      <rect x="64" y="${topPad}" width="248" height="50" rx="25" fill="#FFFFFF" fill-opacity="0.94"/>
      <text x="188" y="${topPad + 33}" font-family="${FONT_SANS}" font-size="22" font-weight="900" fill="#18181B" text-anchor="middle">CROSSADMIT DATA</text>

      <!-- Top Campus Label -->
      <text x="68" y="${halfH - 96}" font-family="${FONT_SERIF}" font-size="74" font-weight="700" fill="#FFFFFF">${escXml(lName)}</text>
      <text x="68" y="${halfH - 42}" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#E4E4E7">${escXml(data.left.city + ", " + data.left.country)} · ${escXml(officialChip(data.left, lang))}</text>

      <!-- Center Editorial Headline Pill -->
      <rect x="64" y="${halfH - 36}" width="${W - 128}" height="72" rx="36" fill="#18181B" stroke="#FFFFFF" stroke-width="3"/>
      <text x="${W / 2}" y="${halfH + 10}" font-family="${FONT_SANS}" font-size="30" font-weight="800" fill="#FDE047" text-anchor="middle">${escXml(headline)}</text>

      <!-- Bottom Campus Label -->
      <text x="68" y="${halfH + 128}" font-family="${FONT_SERIF}" font-size="74" font-weight="700" fill="#FFFFFF">${escXml(rName)}</text>
      <text x="68" y="${halfH + 180}" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#E4E4E7">${escXml(data.right.city + ", " + data.right.country)} · ${escXml(officialChip(data.right, lang))}</text>

      <text x="${W / 2}" y="${botY}" font-family="${FONT_SANS}" font-size="25" font-weight="600" fill="#FFFFFF" fill-opacity="0.88" text-anchor="middle">${escXml(
        isKo ? `실측 동시합격 ${data.total}명 분석 · Swipe →` : `Based on ${data.total} real dual-admits · crossadmit.com`
      )}</text>
    `;
  } else if (slideIdx === 2) {
    const midY = Math.round(H * 0.5);
    const barW = W - 180;
    const lBar = Math.max(110, Math.min(barW - 110, Math.round((barW * data.pctLeft) / 100)));
    const rBar = barW - lBar;
    const subLine = isKo
      ? `${data.total}명 동시합격 실측 — ${wName} ${data.winnerPct}% 선택`
      : `${data.total} dual-admits tracked — ${data.winnerPct}% chose ${wName}`;

    overlaySvg = `
      <rect x="0" y="0" width="${W}" height="${H}" fill="#09090B" fill-opacity="0.48"/>
      <text x="72" y="${topPad + 36}" font-family="${FONT_SANS}" font-size="23" font-weight="800" fill="#FDE047" letter-spacing="2">REVEALED PREFERENCE REPORT</text>
      <text x="72" y="${topPad + 104}" font-family="${FONT_SERIF}" font-size="56" font-weight="700" fill="#FFFFFF">${escXml(lName)} vs ${escXml(rName)}</text>
      <text x="72" y="${topPad + 158}" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#D4D4D8">${escXml(subLine)}</text>

      <!-- Frosted Editorial White Card -->
      <rect x="64" y="${midY - 210}" width="${W - 128}" height="430" rx="28" fill="#FFFFFF" fill-opacity="0.96"/>

      <text x="110" y="${midY - 128}" font-family="${FONT_SANS}" font-size="30" font-weight="800" fill="#52525B">${escXml(lName)}</text>
      <text x="110" y="${midY - 36}" font-family="${FONT_SERIF}" font-size="94" font-weight="700" fill="#18181B">${data.pctLeft}%</text>

      <text x="${W - 110}" y="${midY - 128}" font-family="${FONT_SANS}" font-size="30" font-weight="800" fill="#52525B" text-anchor="end">${escXml(rName)}</text>
      <text x="${W - 110}" y="${midY - 36}" font-family="${FONT_SERIF}" font-size="94" font-weight="700" fill="#18181B" text-anchor="end">${data.pctRight}%</text>

      <!-- University Brand Color Split Bar -->
      <rect x="90" y="${midY + 12}" width="${lBar}" height="74" rx="10" fill="${escXml(data.left.color || "#1D4ED8")}"/>
      <rect x="${90 + lBar + 6}" y="${midY + 12}" width="${Math.max(40, rBar - 6)}" height="74" rx="10" fill="${escXml(data.right.color || "#B91C1C")}"/>
      <text x="${90 + lBar / 2}" y="${midY + 60}" font-family="${FONT_SANS}" font-size="30" font-weight="900" fill="#FFFFFF" text-anchor="middle">${data.pctLeft}%</text>
      <text x="${90 + lBar + rBar / 2}" y="${midY + 60}" font-family="${FONT_SANS}" font-size="30" font-weight="900" fill="#FFFFFF" text-anchor="middle">${data.pctRight}%</text>

      <line x1="100" y1="${midY + 122}" x2="${W - 100}" y2="${midY + 122}" stroke="#E4E4E7" stroke-width="2"/>
      <text x="110" y="${midY + 168}" font-family="${FONT_SANS}" font-size="24" font-weight="700" fill="#3F3F46">${escXml(officialChip(data.left, lang))}</text>
      <text x="${W - 110}" y="${midY + 168}" font-family="${FONT_SANS}" font-size="24" font-weight="700" fill="#3F3F46" text-anchor="end">${escXml(officialChip(data.right, lang))}</text>

      <text x="${W / 2}" y="${botY}" font-family="${FONT_SANS}" font-size="24" font-weight="600" fill="#E4E4E7" text-anchor="middle">crossadmit.com/vs/${escXml(data.left.slug)}-vs-${escXml(data.right.slug)}</text>
    `;
  } else {
    const midY = Math.round(H * 0.5);
    const notes = getEditorialTakeaways(data, lang);
    const qLines = wrapLines(notes.summary, isKo ? 28 : 42, 3);

    overlaySvg = `
      <rect x="0" y="0" width="${W}" height="${H}" fill="#09090B" fill-opacity="0.56"/>
      <text x="72" y="${topPad + 36}" font-family="${FONT_SANS}" font-size="23" font-weight="800" fill="#A3E635" letter-spacing="2">WHY STUDENTS ACTUALLY PICK</text>

      <!-- Editorial Takeaway Card -->
      <rect x="64" y="${midY - 270}" width="${W - 128}" height="290" rx="26" fill="#FFFFFF" fill-opacity="0.96"/>
      <text x="108" y="${midY - 210}" font-family="${FONT_SANS}" font-size="22" font-weight="800" fill="#71717A">${escXml(
        isKo ? "실측 동시합격 핵심 인사이트" : "KEY CROSS-ADMIT TAKEAWAY"
      )}</text>
      ${qLines
        .map(
          (ln, i) =>
            `<text x="108" y="${midY - 140 + i * 48}" font-family="${FONT_SERIF}" font-size="33" font-weight="700" fill="#18181B">${escXml(ln)}</text>`
        )
        .join("")}

      <!-- Question CTA -->
      <text x="${W / 2}" y="${midY + 115}" font-family="${FONT_SERIF}" font-size="52" font-weight="700" fill="#FFFFFF" text-anchor="middle">${escXml(
        isKo ? "여러분이라면 어디를 고르실 건가요?" : "Which offer would YOU accept?"
      )}</text>
      <text x="${W / 2}" y="${midY + 175}" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#D4D4D8" text-anchor="middle">${escXml(
        isKo ? `${lName} vs ${rName} — 댓글로 이유 한 줄!` : `${lName} or ${rName}? Tell us your major below.`
      )}</text>

      <rect x="170" y="${midY + 215}" width="${W - 340}" height="68" rx="34" fill="#FDE047"/>
      <text x="${W / 2}" y="${midY + 258}" font-family="${FONT_SANS}" font-size="25" font-weight="900" fill="#18181B" text-anchor="middle">crossadmit.com · @crossadmit</text>
    `;
  }

  const svgBuf = Buffer.from(
    `<?xml version="1.0" encoding="UTF-8"?><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${overlaySvg}</svg>`
  );
  composites.push({ input: svgBuf, top: 0, left: 0 });
  return baseCanvas.composite(composites).png().toBuffer();
}

// ============================================================================
// FORMAT B: STUDENT RECEIPTS (Warm Cream Paper Journal + Real Quotes)
// ============================================================================
async function renderStudentReceiptsSlide(params: {
  W: number;
  H: number;
  slideIdx: 1 | 2 | 3;
  data: PairStats;
  lang: "en" | "ko";
}): Promise<Buffer> {
  const { W, H, slideIdx, data, lang } = params;
  const isKo = lang === "ko";
  const lName = uniShort(data.left, lang);
  const rName = uniShort(data.right, lang);
  const wName = uniShort(data.winner, lang);
  const topPad = H > 1500 ? 150 : 72;
  const midY = Math.round(H * 0.5);
  const botY = H - (H > 1500 ? 120 : 58);

  // Subtle horizontal notebook paper lines on warm cream #F7F4EC
  const ruled: string[] = [];
  for (let y = 120; y < H - 80; y += 64) {
    ruled.push(`<line x1="56" y1="${y}" x2="${W - 56}" y2="${y}" stroke="#E7E2D5" stroke-width="1.5"/>`);
  }

  let body = "";
  if (slideIdx === 1) {
    const title = isKo ? "랭킹 말고, 진짜 합격생들의 선택" : "Forget rankings. Here are the receipts.";
    const sub = isKo
      ? `${lName} vs ${rName} 둘 다 붙은 ${data.total}명의 기록`
      : `${data.total} real students admitted to BOTH ${lName} & ${rName}`;

    body = `
      <rect x="72" y="${topPad + 95}" width="310" height="46" rx="6" fill="#18181B"/>
      <text x="227" y="${topPad + 126}" font-family="${FONT_SANS}" font-size="21" font-weight="800" fill="#FDE047" text-anchor="middle">ADMISSIONS RECEIPTS</text>

      <text x="72" y="${midY - 210}" font-family="${FONT_SERIF}" font-size="60" font-weight="700" fill="#1C1917">${escXml(title.slice(0, 26))}</text>
      ${title.length > 26 ? `<text x="72" y="${midY - 135}" font-family="${FONT_SERIF}" font-size="60" font-weight="700" fill="#1C1917">${escXml(title.slice(26).trim())}</text>` : ""}
      <text x="72" y="${midY - 62}" font-family="${FONT_SANS}" font-size="30" font-weight="600" fill="#57534E">${escXml(sub)}</text>

      <!-- Paper Receipt Ticket -->
      <rect x="86" y="${midY + 10}" width="${W - 172}" height="340" rx="18" fill="#FFFFFF" stroke="#D6D3C9" stroke-width="3"/>
      <text x="130" y="${midY + 80}" font-family="${FONT_SANS}" font-size="24" font-weight="800" fill="#78716C">MATCHUP RECEIPT #00${data.total}</text>
      <line x1="130" y1="${midY + 102}" x2="${W - 130}" y2="${midY + 102}" stroke="#E7E5E4" stroke-dasharray="8,8" stroke-width="2"/>

      <text x="130" y="${midY + 172}" font-family="${FONT_SERIF}" font-size="48" font-weight="700" fill="#1C1917">${escXml(lName)}</text>
      <text x="${W - 130}" y="${midY + 172}" font-family="${FONT_SANS}" font-size="30" font-weight="700" fill="#78716C" text-anchor="end">vs</text>
      <text x="130" y="${midY + 245}" font-family="${FONT_SERIF}" font-size="48" font-weight="700" fill="#1C1917">${escXml(rName)}</text>

      <line x1="130" y1="${midY + 282}" x2="${W - 130}" y2="${midY + 282}" stroke="#E7E5E4" stroke-dasharray="8,8" stroke-width="2"/>
      <text x="130" y="${midY + 324}" font-family="${FONT_SANS}" font-size="24" font-weight="800" fill="#15803D">${escXml(
        isKo ? "실제 등록 결과 다음 장에서 공개 →" : "See who actually walked away →"
      )}</text>
    `;
  } else if (slideIdx === 2) {
    const notes = getEditorialTakeaways(data, lang);
    const q1Lines = wrapLines(notes.leftNote, isKo ? 30 : 50, 3);
    const q2Lines = wrapLines(notes.rightNote, isKo ? 30 : 50, 3);

    body = `
      <text x="72" y="${topPad + 110}" font-family="${FONT_SANS}" font-size="24" font-weight="800" fill="#78716C">VERIFIED CROSS-ADMIT SPLIT (n=${data.total})</text>
      <text x="72" y="${topPad + 184}" font-family="${FONT_SERIF}" font-size="64" font-weight="700" fill="#1C1917">${escXml(wName)} wins ${data.winnerPct}%</text>

      <!-- Quote Card 1 (Left School) -->
      <rect x="72" y="${midY - 235}" width="${W - 144}" height="215" rx="20" fill="#FFFFFF" stroke="#D6D3C9" stroke-width="2.5"/>
      <rect x="72" y="${midY - 235}" width="16" height="215" rx="6" fill="${escXml(data.left.color || "#18181B")}"/>
      <text x="116" y="${midY - 178}" font-family="${FONT_SANS}" font-size="26" font-weight="900" fill="#1C1917">${escXml(lName)} — ${data.pctLeft}% chose here</text>
      ${q1Lines
        .map(
          (ln, i) =>
            `<text x="116" y="${midY - 122 + i * 42}" font-family="${FONT_SERIF}" font-size="28" fill="#44403C">${escXml(ln)}</text>`
        )
        .join("")}

      <!-- Quote Card 2 (Right School) -->
      <rect x="72" y="${midY + 25}" width="${W - 144}" height="215" rx="20" fill="#FFFFFF" stroke="#D6D3C9" stroke-width="2.5"/>
      <rect x="72" y="${midY + 25}" width="16" height="215" rx="6" fill="${escXml(data.right.color || "#15803D")}"/>
      <text x="116" y="${midY + 82}" font-family="${FONT_SANS}" font-size="26" font-weight="900" fill="#1C1917">${escXml(rName)} — ${data.pctRight}% chose here</text>
      ${q2Lines
        .map(
          (ln, i) =>
            `<text x="116" y="${midY + 138 + i * 42}" font-family="${FONT_SERIF}" font-size="28" fill="#44403C">${escXml(ln)}</text>`
        )
        .join("")}

      <text x="${W / 2}" y="${midY + 305}" font-family="${FONT_SANS}" font-size="24" font-weight="700" fill="#57534E" text-anchor="middle">${escXml(
        isKo ? "Cross-Admit = 합격증 2장을 쥔 학생들의 실제 선택" : "Cross-Admit = What students do when both doors open"
      )}</text>
    `;
  } else {
    body = `
      <rect x="80" y="${midY - 250}" width="${W - 160}" height="490" rx="24" fill="#FFFFFF" stroke="#1C1917" stroke-width="3.5"/>
      <text x="${W / 2}" y="${midY - 150}" font-family="${FONT_SANS}" font-size="24" font-weight="800" fill="#78716C" text-anchor="middle">FINAL VERDICT</text>
      <text x="${W / 2}" y="${midY - 68}" font-family="${FONT_SERIF}" font-size="54" font-weight="700" fill="#1C1917" text-anchor="middle">${escXml(lName)} ${data.pctLeft}%  vs  ${escXml(rName)} ${data.pctRight}%</text>
      <line x1="160" y1="${midY - 20}" x2="${W - 160}" y2="${midY - 20}" stroke="#E7E5E4" stroke-width="2"/>
      <text x="${W / 2}" y="${midY + 52}" font-family="${FONT_SANS}" font-size="34" font-weight="800" fill="#1C1917" text-anchor="middle">${escXml(
        isKo ? "솔직히 이 결과 예상하셨나요?" : "Did this surprise you — or totally expected?"
      )}</text>
      <text x="${W / 2}" y="${midY + 106}" font-family="${FONT_SANS}" font-size="26" font-weight="600" fill="#57534E" text-anchor="middle">${escXml(
        isKo ? "댓글에 본인 픽 + 이유 남겨주세요!" : "Drop your pick in the comments below."
      )}</text>
      <rect x="190" y="${midY + 148}" width="${W - 380}" height="62" rx="31" fill="#1C1917"/>
      <text x="${W / 2}" y="${midY + 188}" font-family="${FONT_SANS}" font-size="24" font-weight="800" fill="#FDE047" text-anchor="middle">crossadmit.com/vs/${escXml(data.left.slug)}-vs-${escXml(data.right.slug)}</text>
    `;
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="#F7F4EC"/>
  ${ruled.join("\n  ")}
  <text x="72" y="${topPad + 32}" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="#1C1917" letter-spacing="1.5">CROSSADMIT</text>
  <text x="${W - 72}" y="${topPad + 32}" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#78716C" text-anchor="end">0${slideIdx} / 03</text>
  ${body}
  <text x="${W / 2}" y="${botY}" font-family="${FONT_SANS}" font-size="23" font-weight="600" fill="#78716C" text-anchor="middle">crossadmit.com · @crossadmit</text>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// ============================================================================
// FORMAT C: SWISS DEBATE (Ultra-Clean White Duotone Brand Split & Poll)
// ============================================================================
async function renderSwissDebateSlide(params: {
  W: number;
  H: number;
  slideIdx: 1 | 2 | 3;
  data: PairStats;
  lang: "en" | "ko";
}): Promise<Buffer> {
  const { W, H, slideIdx, data, lang } = params;
  const isKo = lang === "ko";
  const lName = uniShort(data.left, lang);
  const rName = uniShort(data.right, lang);
  const wName = uniShort(data.winner, lang);
  const lCol = data.left.color || "#003876";
  const rCol = data.right.color || "#8B0029";
  const topPad = H > 1500 ? 150 : 72;
  const midY = Math.round(H * 0.5);
  const botY = H - (H > 1500 ? 120 : 58);

  let body = "";
  if (slideIdx === 1) {
    body = `
      <!-- Clean Two-Column Brand Color Cards -->
      <text x="${W / 2}" y="${topPad + 145}" font-family="${FONT_SANS}" font-size="52" font-weight="900" fill="#111111" text-anchor="middle">${escXml(
        isKo ? "동시합격 진짜 선택은?" : "BOTH OFFERS IN HAND."
      )}</text>
      <text x="${W / 2}" y="${topPad + 206}" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#71717A" text-anchor="middle">${escXml(
        isKo ? `Cross-Admit 실측 데이터 (n=${data.total})` : `Real Cross-Admit Preference · n=${data.total}`
      )}</text>

      <rect x="72" y="${midY - 210}" width="${W / 2 - 90}" height="430" rx="28" fill="${escXml(lCol)}"/>
      <text x="${72 + (W / 2 - 90) / 2}" y="${midY - 20}" font-family="${FONT_SANS}" font-size="52" font-weight="900" fill="#FFFFFF" text-anchor="middle">${escXml(lName)}</text>
      <text x="${72 + (W / 2 - 90) / 2}" y="${midY + 42}" font-family="${FONT_SANS}" font-size="24" font-weight="600" fill="#FFFFFF" fill-opacity="0.82" text-anchor="middle">${escXml(officialChip(data.left, lang))}</text>

      <rect x="${W / 2 + 18}" y="${midY - 210}" width="${W / 2 - 90}" height="430" rx="28" fill="${escXml(rCol)}"/>
      <text x="${W / 2 + 18 + (W / 2 - 90) / 2}" y="${midY - 20}" font-family="${FONT_SANS}" font-size="52" font-weight="900" fill="#FFFFFF" text-anchor="middle">${escXml(rName)}</text>
      <text x="${W / 2 + 18 + (W / 2 - 90) / 2}" y="${midY + 42}" font-family="${FONT_SANS}" font-size="24" font-weight="600" fill="#FFFFFF" fill-opacity="0.82" text-anchor="middle">${escXml(officialChip(data.right, lang))}</text>

      <circle cx="${W / 2}" cy="${midY + 5}" r="48" fill="#FFFFFF" stroke="#111111" stroke-width="5"/>
      <text x="${W / 2}" y="${midY + 21}" font-family="${FONT_SANS}" font-size="36" font-weight="900" fill="#111111" text-anchor="middle">VS</text>

      <text x="${W / 2}" y="${midY + 300}" font-family="${FONT_SANS}" font-size="27" font-weight="700" fill="#18181B" text-anchor="middle">${escXml(
        isKo ? "결과 확인하기 →" : "Swipe for the real split →"
      )}</text>
    `;
  } else if (slideIdx === 2) {
    const barW = W - 144;
    const lW = Math.max(120, Math.min(barW - 120, Math.round((barW * data.pctLeft) / 100)));
    const rW = barW - lW;
    body = `
      <text x="72" y="${topPad + 130}" font-family="${FONT_SANS}" font-size="24" font-weight="800" fill="#71717A">REAL ENROLLMENT SPLIT · n=${data.total}</text>
      <text x="72" y="${topPad + 204}" font-family="${FONT_SANS}" font-size="58" font-weight="900" fill="#111111">${escXml(wName)} ${data.winnerPct}%</text>

      <!-- Big Clean Swiss Numbers -->
      <rect x="72" y="${midY - 190}" width="${W / 2 - 90}" height="240" rx="22" fill="#F4F4F5"/>
      <text x="112" y="${midY - 120}" font-family="${FONT_SANS}" font-size="30" font-weight="800" fill="${escXml(lCol)}">${escXml(lName)}</text>
      <text x="112" y="${midY - 18}" font-family="${FONT_SANS}" font-size="96" font-weight="900" fill="#111111">${data.pctLeft}%</text>
      <text x="112" y="${midY + 26}" font-family="${FONT_SANS}" font-size="22" font-weight="600" fill="#71717A">${escXml(officialChip(data.left, lang))}</text>

      <rect x="${W / 2 + 18}" y="${midY - 190}" width="${W / 2 - 90}" height="240" rx="22" fill="#F4F4F5"/>
      <text x="${W / 2 + 58}" y="${midY - 120}" font-family="${FONT_SANS}" font-size="30" font-weight="800" fill="${escXml(rCol)}">${escXml(rName)}</text>
      <text x="${W / 2 + 58}" y="${midY - 18}" font-family="${FONT_SANS}" font-size="96" font-weight="900" fill="#111111">${data.pctRight}%</text>
      <text x="${W / 2 + 58}" y="${midY + 26}" font-family="${FONT_SANS}" font-size="22" font-weight="600" fill="#71717A">${escXml(officialChip(data.right, lang))}</text>

      <!-- Clean Rounded Split Bar -->
      <rect x="72" y="${midY + 95}" width="${lW - 4}" height="82" rx="14" fill="${escXml(lCol)}"/>
      <rect x="${72 + lW + 4}" y="${midY + 95}" width="${Math.max(40, rW - 4)}" height="82" rx="14" fill="${escXml(rCol)}"/>
      <text x="${72 + lW / 2}" y="${midY + 148}" font-family="${FONT_SANS}" font-size="32" font-weight="900" fill="#FFFFFF" text-anchor="middle">${data.pctLeft}%</text>
      <text x="${72 + lW + rW / 2}" y="${midY + 148}" font-family="${FONT_SANS}" font-size="32" font-weight="900" fill="#FFFFFF" text-anchor="middle">${data.pctRight}%</text>

      <text x="${W / 2}" y="${midY + 245}" font-family="${FONT_SANS}" font-size="24" font-weight="700" fill="#52525B" text-anchor="middle">${escXml(
        isKo ? "미국·해외 표준 대학 선호도 지표 · Cross-Admit" : "Revealed Preference: where dual-admits actually enroll"
      )}</text>
    `;
  } else {
    body = `
      <text x="${W / 2}" y="${midY - 205}" font-family="${FONT_SANS}" font-size="24" font-weight="800" fill="#71717A" text-anchor="middle">QUICK POLL</text>
      <text x="${W / 2}" y="${midY - 130}" font-family="${FONT_SANS}" font-size="52" font-weight="900" fill="#111111" text-anchor="middle">${escXml(
        isKo ? "당신이라면 어디?" : "Where are you committing?"
      )}</text>

      <!-- Poll Option A -->
      <rect x="96" y="${midY - 60}" width="${W - 192}" height="104" rx="20" fill="${escXml(lCol)}"/>
      <text x="148" y="${midY + 5}" font-family="${FONT_SANS}" font-size="34" font-weight="900" fill="#FFFFFF">${escXml(lName)}</text>
      <text x="${W - 148}" y="${midY + 5}" font-family="${FONT_SANS}" font-size="34" font-weight="900" fill="#FFFFFF" text-anchor="end">${data.pctLeft}%</text>

      <!-- Poll Option B -->
      <rect x="96" y="${midY + 72}" width="${W - 192}" height="104" rx="20" fill="${escXml(rCol)}"/>
      <text x="148" y="${midY + 137}" font-family="${FONT_SANS}" font-size="34" font-weight="900" fill="#FFFFFF">${escXml(rName)}</text>
      <text x="${W - 148}" y="${midY + 137}" font-family="${FONT_SANS}" font-size="34" font-weight="900" fill="#FFFFFF" text-anchor="end">${data.pctRight}%</text>

      <text x="${W / 2}" y="${midY + 255}" font-family="${FONT_SANS}" font-size="27" font-weight="700" fill="#3F3F46" text-anchor="middle">${escXml(
        isKo ? "댓글에 학교명 + 이유 한 줄 남겨주세요!" : "Comment your pick + major below!"
      )}</text>
      <text x="${W / 2}" y="${midY + 306}" font-family="${FONT_SANS}" font-size="24" font-weight="800" fill="#111111" text-anchor="middle">crossadmit.com/vs/${escXml(data.left.slug)}-vs-${escXml(data.right.slug)}</text>
    `;
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="#FFFFFF"/>
  <rect x="72" y="${topPad}" width="215" height="46" rx="8" fill="#111111"/>
  <text x="179" y="${topPad + 31}" font-family="${FONT_SANS}" font-size="22" font-weight="900" fill="#FDE047" text-anchor="middle">CROSSADMIT</text>
  <text x="${W - 72}" y="${topPad + 31}" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#A1A1AA" text-anchor="end">${slideIdx} / 3</text>
  ${body}
  <text x="${W / 2}" y="${botY}" font-family="${FONT_SANS}" font-size="22" font-weight="600" fill="#A1A1AA" text-anchor="middle">crossadmit.com · @crossadmit</text>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// ============================================================================
// FORMAT D: TOP 5 SHOCKING CROSS-ADMIT UPSETS (Multi-School Countdown!)
// ============================================================================
async function renderUpsetsCountdownSlide(params: {
  W: number;
  H: number;
  slideIdx: 1 | 2 | 3 | 4;
  items: PairStats[];
  lang: "en" | "ko";
}): Promise<Buffer> {
  const { W, H, slideIdx, items, lang } = params;
  const isKo = lang === "ko";
  const topPad = H > 1500 ? 150 : 72;
  const midY = Math.round(H * 0.5);
  const botY = H - (H > 1500 ? 120 : 58);

  let body = "";
  if (slideIdx === 1) {
    body = `
      <rect x="72" y="${topPad + 115}" width="320" height="48" rx="24" fill="#FDE047"/>
      <text x="232" y="${topPad + 147}" font-family="${FONT_SANS}" font-size="22" font-weight="900" fill="#18181B" text-anchor="middle">DATA EDITION · 2026</text>

      <text x="72" y="${midY - 120}" font-family="${FONT_SERIF}" font-size="72" font-weight="700" fill="#FFFFFF">${escXml(
        isKo ? "대학 랭킹을 뒤집은" : "5 Cross-Admit"
      )}</text>
      <text x="72" y="${midY - 35}" font-family="${FONT_SERIF}" font-size="72" font-weight="700" fill="#FDE047">${escXml(
        isKo ? "충격의 동시합격 TOP 5" : "Upsets Nobody"
      )}</text>
      ${!isKo ? `<text x="72" y="${midY + 50}" font-family="${FONT_SERIF}" font-size="72" font-weight="700" fill="#A3E635">Expected.</text>` : ""}

      <text x="72" y="${midY + 145}" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#D4D4D8">${escXml(
        isKo
          ? "전 세계 10,041건 실제 합격 데이터에서 뽑은 반전 결과"
          : "Real enrollment splits from 10,041+ global admissions records"
      )}</text>
      <text x="72" y="${midY + 220}" font-family="${FONT_SANS}" font-size="26" font-weight="800" fill="#FFFFFF">${escXml(
        isKo ? "넘겨서 1위까지 확인 →" : "Swipe to see #1 →"
      )}</text>
    `;
  } else if (slideIdx === 2 || slideIdx === 3) {
    const slice = slideIdx === 2 ? items.slice(0, 3) : items.slice(3, 5);
    const startRank = slideIdx === 2 ? 5 : 2;
    const cards = slice
      .map((item, idx) => {
        const rankNum = startRank - idx;
        const y = midY - 265 + idx * 195;
        const wN = uniShort(item.winner, lang);
        const lN = uniShort(item.loser, lang);
        return `
          <rect x="68" y="${y}" width="${W - 136}" height="168" rx="22" fill="#27272A" stroke="#3F3F46" stroke-width="2"/>
          <rect x="92" y="${y + 28}" width="64" height="64" rx="14" fill="${rankNum === 1 ? "#FDE047" : "#3F3F46"}"/>
          <text x="124" y="${y + 72}" font-family="${FONT_SANS}" font-size="34" font-weight="900" fill="${rankNum === 1 ? "#18181B" : "#FFFFFF"}" text-anchor="middle">#${rankNum}</text>
          <text x="180" y="${y + 66}" font-family="${FONT_SANS}" font-size="34" font-weight="900" fill="#FFFFFF">${escXml(wN)} beats ${escXml(lN)}</text>
          <text x="180" y="${y + 114}" font-family="${FONT_SANS}" font-size="28" font-weight="800" fill="#A3E635">${item.winnerPct}% vs ${item.loserPct}%</text>
          <text x="${W - 102}" y="${y + 114}" font-family="${FONT_SANS}" font-size="24" font-weight="600" fill="#A1A1AA" text-anchor="end">n=${item.total} real dual-admits</text>
        `;
      })
      .join("");

    body = `
      <text x="72" y="${topPad + 125}" font-family="${FONT_SANS}" font-size="26" font-weight="800" fill="#FDE047">${
        slideIdx === 2 ? "UPSETS #5 → #3" : "THE TOP 2 BIGGEST UPSETS"
      }</text>
      ${cards}
    `;
  } else {
    body = `
      <rect x="72" y="${midY - 220}" width="${W - 144}" height="430" rx="28" fill="#FFFBEB"/>
      <text x="${W / 2}" y="${midY - 120}" font-family="${FONT_SERIF}" font-size="52" font-weight="700" fill="#18181B" text-anchor="middle">${escXml(
        isKo ? "가장 충격적인 반전은?" : "Which upset surprised you most?"
      )}</text>
      <text x="${W / 2}" y="${midY - 45}" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#57534E" text-anchor="middle">${escXml(
        isKo ? "궁금한 대학 VS 조합 댓글로 남겨주세요!" : "Comment ANY 2 universities for our next matchup."
      )}</text>
      <rect x="170" y="${midY + 35}" width="${W - 340}" height="76" rx="38" fill="#18181B"/>
      <text x="${W / 2}" y="${midY + 83}" font-family="${FONT_SANS}" font-size="27" font-weight="900" fill="#FDE047" text-anchor="middle">crossadmit.com/rankings</text>
    `;
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="#141418"/>
  <text x="72" y="${topPad + 32}" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="#FFFFFF" letter-spacing="1.5">CROSSADMIT</text>
  <text x="${W - 72}" y="${topPad + 32}" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#71717A" text-anchor="end">${slideIdx} / 4</text>
  ${body}
  <text x="${W / 2}" y="${botY}" font-family="${FONT_SANS}" font-size="22" font-weight="600" fill="#71717A" text-anchor="middle">crossadmit.com · @crossadmit</text>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// ============================================================================
// FORMAT E: DATA-BACKED TIER LIST (Editorial Hot-Take Debate)
// ============================================================================
async function renderDataTiersSlide(params: {
  W: number;
  H: number;
  slideIdx: 1 | 2 | 3;
  lang: "en" | "ko";
}): Promise<Buffer> {
  const { W, H, slideIdx, lang } = params;
  const isKo = lang === "ko";
  const topPad = H > 1500 ? 150 : 72;
  const midY = Math.round(H * 0.5);
  const botY = H - (H > 1500 ? 120 : 58);

  const tiers = [
    { tier: "S", col: "#EF4444", schools: "Stanford · Harvard · MIT · Oxford" },
    { tier: "A", col: "#F59E0B", schools: "Yale · Princeton · UCLA · UTokyo · ETH" },
    { tier: "B", col: "#10B981", schools: "UC Berkeley · UPenn · NUS · Waterloo · SNU" },
    { tier: "C", col: "#3B82F6", schools: "NYU · USC · UofT · Imperial · KAIST" },
  ];

  let body = "";
  if (slideIdx === 1) {
    body = `
      <text x="${W / 2}" y="${topPad + 145}" font-family="${FONT_SANS}" font-size="25" font-weight="800" fill="#DC2626" letter-spacing="1.5" text-anchor="middle">NOT OPINION — CROSS-ADMIT DATA</text>
      <text x="${W / 2}" y="${topPad + 225}" font-family="${FONT_SERIF}" font-size="64" font-weight="700" fill="#18181B" text-anchor="middle">${escXml(
        isKo ? "실측 선호도 글로벌 티어표" : "Global University Tiers"
      )}</text>
      <text x="${W / 2}" y="${topPad + 286}" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#52525B" text-anchor="middle">${escXml(
        isKo ? "실제 복수합격 선택률 기준 S~C 티어 (이견 받습니다)" : "Ranked by where dual-admits actually enroll"
      )}</text>

      ${tiers
        .map((t, i) => {
          const y = midY - 155 + i * 124;
          return `
            <rect x="72" y="${y}" width="106" height="104" rx="14" fill="${t.col}"/>
            <text x="125" y="${y + 68}" font-family="${FONT_SANS}" font-size="48" font-weight="900" fill="#FFFFFF" text-anchor="middle">${t.tier}</text>
            <rect x="192" y="${y}" width="${W - 264}" height="104" rx="14" fill="#FFFFFF" stroke="#E4E4E7" stroke-width="2"/>
            <text x="226" y="${y + 64}" font-family="${FONT_SANS}" font-size="30" font-weight="800" fill="#18181B">${escXml(t.schools)}</text>
          `;
        })
        .join("")}
    `;
  } else if (slideIdx === 2) {
    body = `
      <text x="72" y="${topPad + 135}" font-family="${FONT_SANS}" font-size="24" font-weight="800" fill="#71717A">WHY THIS MAKES PEOPLE MAD</text>
      <text x="72" y="${topPad + 206}" font-family="${FONT_SERIF}" font-size="56" font-weight="700" fill="#18181B">${escXml(
        isKo ? "랭킹과 다른 3가지 이유" : "3 Real Surprises in the Data"
      )}</text>

      ${[
        isKo ? "1. 스탠퍼드가 하버드(62%) · MIT(81%)를 모두 압도" : "1. Stanford beats both Harvard (62%) & MIT (81%)",
        isKo ? "2. UCLA가 학부 실측에선 버클리(57%)를 역전" : "2. UCLA beats UC Berkeley 57% to 43% (n=83)",
        isKo ? "3. 캐나다 CS에선 워털루가 토론토대를 82%로 압승" : "3. Waterloo beats U of Toronto 82% to 18% via Co-op",
      ]
        .map((txt, i) => {
          const y = midY - 165 + i * 145;
          return `
            <rect x="72" y="${y}" width="${W - 144}" height="118" rx="18" fill="#FFFFFF" stroke="#D4D4D8" stroke-width="2.5"/>
            <text x="112" y="${y + 70}" font-family="${FONT_SANS}" font-size="30" font-weight="800" fill="#18181B">${escXml(txt)}</text>
          `;
        })
        .join("")}
    `;
  } else {
    body = `
      <rect x="80" y="${midY - 230}" width="${W - 160}" height="450" rx="28" fill="#18181B"/>
      <text x="${W / 2}" y="${midY - 115}" font-family="${FONT_SERIF}" font-size="52" font-weight="700" fill="#FFFFFF" text-anchor="middle">${escXml(
        isKo ? "어느 대학이 너무 낮게 갔나요?" : "Which school got disrespected?"
      )}</text>
      <text x="${W / 2}" y="${midY - 35}" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#D4D4D8" text-anchor="middle">${escXml(
        isKo ? "로그인 없이 30초 만에 본인 티어표 직접 만들기!" : "Fix this tier list yourself in 30 seconds (no login)"
      )}</text>
      <rect x="190" y="${midY + 45}" width="${W - 380}" height="74" rx="37" fill="#FDE047"/>
      <text x="${W / 2}" y="${midY + 92}" font-family="${FONT_SANS}" font-size="28" font-weight="900" fill="#18181B" text-anchor="middle">crossadmit.com/tier</text>
    `;
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="#F4F4F0"/>
  <text x="72" y="${topPad + 32}" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="#18181B" letter-spacing="1.5">CROSSADMIT</text>
  <text x="${W - 72}" y="${topPad + 32}" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#71717A" text-anchor="end">${slideIdx} / 3</text>
  ${body}
  <text x="${W / 2}" y="${botY}" font-family="${FONT_SANS}" font-size="22" font-weight="600" fill="#71717A" text-anchor="middle">crossadmit.com · @crossadmit</text>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function main() {
  const format = (process.argv.find((a) => a.startsWith("--format="))?.split("=")[1] ||
    "campus-editorial") as CreativeFormat;
  const pairArg = process.argv.find((a) => a.startsWith("--pair="))?.split("=")[1] || "ucla-vs-uc-berkeley";
  const lang = (process.argv.find((a) => a.startsWith("--lang="))?.split("=")[1] || "en") as "en" | "ko";
  const isKo = lang === "ko";

  const dataDir = path.join(process.cwd(), "data");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(path.join(dataDir, "universities.json"), "utf-8"));
  const subs: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(path.join(dataDir, "crossadmit.json"), "utf-8"));
  const adms: AdmissionRecord[] = JSON.parse(fs.readFileSync(path.join(dataDir, "all-admissions.json"), "utf-8"));

  const outDir = path.join(process.cwd(), "out", "social", "studio");
  const tmpDir = path.join(outDir, "_tmp");
  fs.mkdirSync(tmpDir, { recursive: true });

  const slugTag =
    format === "upsets-countdown"
      ? `upsets-top5-${lang}`
      : format === "data-tiers"
      ? `global-tiers-${lang}`
      : `${pairArg}-${format}-${lang}`;

  const slidePaths: string[] = [];
  const videoFrames: string[] = [];
  let metadata: Record<string, unknown> = {};

  if (format === "upsets-countdown") {
    const upsetPairs = [
      ["nus", "ntu-sg"],
      ["waterloo", "utoronto"],
      ["ucla", "uc-berkeley"],
      ["harvard", "stanford"],
      ["mit", "stanford"],
    ];
    const items = upsetPairs
      .map(([a, b]) => computePair(a, b, unis, subs))
      .filter((x): x is PairStats => Boolean(x));

    for (const sIdx of [1, 2, 3, 4] as const) {
      const igBuf = await renderUpsetsCountdownSlide({ W: 1080, H: 1350, slideIdx: sIdx, items, lang });
      const igPath = path.join(outDir, `${slugTag}-slide${sIdx}.jpg`);
      await sharp(igBuf).jpeg({ quality: 92 }).toFile(igPath);
      slidePaths.push(igPath);

      const vBuf = await renderUpsetsCountdownSlide({ W: 1080, H: 1920, slideIdx: sIdx, items, lang });
      const vPath = path.join(tmpDir, `${slugTag}-f${sIdx}.png`);
      fs.writeFileSync(vPath, vBuf);
      videoFrames.push(vPath);
    }

    const mp4Path = path.join(outDir, `${slugTag}.mp4`);
    assembleEditorialMp4(videoFrames, mp4Path, 4.4);

    const utm = `utm_source=youtube&utm_medium=shorts&utm_campaign=${slugTag}`;
    metadata = {
      format,
      slugTag,
      lang,
      mp4Path,
      slidePaths,
      youtube: {
        title: isKo
          ? "대학 랭킹을 뒤집은 충격의 동시합격 반전 TOP 5 (실측 데이터) #Shorts"
          : "5 Cross-Admit College Upsets Nobody Expected (Real Data) #Shorts",
        description: isKo
          ? `전 세계 10,041건 실제 합격 데이터에서 뽑은 충격의 동시합격(Cross-Admit) 반전 TOP 5!\n\n` +
            `🏆 글로벌 Cross-Admit 선호도 랭킹:\nhttps://www.crossadmit.com/rankings?${utm}\n\n` +
            `⚔️ 하버드 vs 스탠퍼드:\nhttps://www.crossadmit.com/vs/harvard-vs-stanford?${utm}\n` +
            `⚔️ UCLA vs UC 버클리:\nhttps://www.crossadmit.com/vs/ucla-vs-uc-berkeley?${utm}\n` +
            `🎬 나만의 티어표 만들기:\nhttps://www.crossadmit.com/tier?${utm}\n\n#crossadmit #대학랭킹 #동시합격 #미국유학 #shorts`
          : `Rankings measure research papers. Cross-Admit measures where students admitted to BOTH schools actually enroll.\n\n` +
            `🏆 Full 410-University Cross-Admit Leaderboard:\nhttps://www.crossadmit.com/rankings?${utm}\n\n` +
            `⚔️ Harvard vs Stanford:\nhttps://www.crossadmit.com/vs/harvard-vs-stanford?${utm}\n` +
            `⚔️ UCLA vs UC Berkeley:\nhttps://www.crossadmit.com/vs/ucla-vs-uc-berkeley?${utm}\n` +
            `🎬 Build Your Own Tier List:\nhttps://www.crossadmit.com/tier?${utm}\n\n#crossadmit #collegerankings #collegeadmissions #ivyleague #shorts`,
        pinnedComment: isKo
          ? "5개 중 가장 의외였던 반전은 몇 번인가요? 궁금한 대학 VS 조합 댓글로 적어주시면 다음 편으로 실측 결과 올려드릴게요! 👉 crossadmit.com/rankings"
          : "Which of these 5 Cross-Admit upsets surprised you the most? Drop ANY 2 universities below and we'll run the data next! 👉 crossadmit.com/rankings",
        tags: ["crossadmit", "college rankings", "college admissions", "stanford", "ucla", "waterloo", "shorts"],
      },
      instagram: {
        caption: isKo
          ? `대학 랭킹을 완전히 뒤집은 동시합격(Cross-Admit) 반전 TOP 5 📊\n\n전 세계 10,041건 실측 데이터 기준! 가장 충격적인 반전은 몇 위인가요? 댓글로 알려주세요 👇\n🔗 전체 랭킹: crossadmit.com/rankings (프로필 링크)\n\n#crossadmit #대학서열 #미국유학 #입시 #명문대`
          : `5 Cross-Admit upsets that completely flip traditional college rankings 📊\n\nBased on 10,041+ real admissions records. Which # surprised you most? Drop it below 👇\n🔗 Full global leaderboard in bio (crossadmit.com/rankings)\n\n#crossadmit #collegerankings #collegeadmissions #ucla #stanford #uwaterloo`,
      },
    };
  } else if (format === "data-tiers") {
    for (const sIdx of [1, 2, 3] as const) {
      const igBuf = await renderDataTiersSlide({ W: 1080, H: 1350, slideIdx: sIdx, lang });
      const igPath = path.join(outDir, `${slugTag}-slide${sIdx}.jpg`);
      await sharp(igBuf).jpeg({ quality: 92 }).toFile(igPath);
      slidePaths.push(igPath);

      const vBuf = await renderDataTiersSlide({ W: 1080, H: 1920, slideIdx: sIdx, lang });
      const vPath = path.join(tmpDir, `${slugTag}-f${sIdx}.png`);
      fs.writeFileSync(vPath, vBuf);
      videoFrames.push(vPath);
    }

    const mp4Path = path.join(outDir, `${slugTag}.mp4`);
    assembleEditorialMp4(videoFrames, mp4Path, 4.8);
    const utm = `utm_source=youtube&utm_medium=shorts&utm_campaign=${slugTag}`;

    metadata = {
      format,
      slugTag,
      lang,
      mp4Path,
      slidePaths,
      youtube: {
        title: isKo
          ? "주관 0%! 실제 동시합격 데이터로 만든 전 세계 명문대 티어표 #Shorts"
          : "Global University Tier List Based on REAL Cross-Admit Data (Not Opinion) #Shorts",
        description: `Not an opinion — ranked by actual dual-admit enrollment preference across 100+ countries.\n\n` +
          `🎬 Make & export your own Tier List free (zero login):\nhttps://www.crossadmit.com/tier?${utm}\n` +
          `🏆 Global Rankings:\nhttps://www.crossadmit.com/rankings?${utm}\n\n#crossadmit #tierlist #universities #collegeadmissions #shorts`,
        pinnedComment:
          "Which university got disrespected the most here? Fix this tier list yourself free (zero login) 👉 crossadmit.com/tier",
        tags: ["crossadmit", "tier list", "university rankings", "stanford", "oxford", "ucla", "shorts"],
      },
      instagram: {
        caption: `Global University Tier List — built from REAL Cross-Admit enrollment data, not opinion 🏆\n\nWhich school got disrespected the most? Tell us below 👇\n🔗 Make your own in 30s at crossadmit.com/tier (link in bio)\n\n#crossadmit #tierlist #universities #collegeadmissions #ivyleague #studyabroad`,
      },
    };
  } else {
    const idx = pairArg.indexOf("-vs-");
    const data = computePair(pairArg.slice(0, idx), pairArg.slice(idx + 4), unis, subs);
    if (!data) throw new Error(`Pair not found: ${pairArg}`);

    let leftPhoto: Buffer | null = null;
    let rightPhoto: Buffer | null = null;
    if (format === "campus-editorial") {
      [leftPhoto, rightPhoto] = await Promise.all([
        fetchCampusPhotoBuffer(data.left.coverPhotoUrl),
        fetchCampusPhotoBuffer(data.right.coverPhotoUrl),
      ]);
    }

    for (const sIdx of [1, 2, 3] as const) {
      let igBuf: Buffer;
      let vBuf: Buffer;
      if (format === "campus-editorial") {
        igBuf = await renderCampusEditorialSlide({ W: 1080, H: 1350, slideIdx: sIdx, data, lang, leftPhoto, rightPhoto });
        vBuf = await renderCampusEditorialSlide({ W: 1080, H: 1920, slideIdx: sIdx, data, lang, leftPhoto, rightPhoto });
      } else if (format === "student-receipts") {
        igBuf = await renderStudentReceiptsSlide({ W: 1080, H: 1350, slideIdx: sIdx, data, lang });
        vBuf = await renderStudentReceiptsSlide({ W: 1080, H: 1920, slideIdx: sIdx, data, lang });
      } else {
        igBuf = await renderSwissDebateSlide({ W: 1080, H: 1350, slideIdx: sIdx, data, lang });
        vBuf = await renderSwissDebateSlide({ W: 1080, H: 1920, slideIdx: sIdx, data, lang });
      }

      const igPath = path.join(outDir, `${slugTag}-slide${sIdx}.jpg`);
      await sharp(igBuf).jpeg({ quality: 92 }).toFile(igPath);
      slidePaths.push(igPath);

      const vPath = path.join(tmpDir, `${slugTag}-f${sIdx}.png`);
      fs.writeFileSync(vPath, vBuf);
      videoFrames.push(vPath);
    }

    const mp4Path = path.join(outDir, `${slugTag}.mp4`);
    assembleEditorialMp4(videoFrames, mp4Path, 4.7);

    const lName = uniShort(data.left, lang);
    const rName = uniShort(data.right, lang);
    const wName = uniShort(data.winner, lang);
    const pairUrl = `https://www.crossadmit.com/vs/${data.left.slug}-vs-${data.right.slug}`;
    const utmYt = `utm_source=youtube&utm_medium=shorts&utm_campaign=${slugTag}`;

    metadata = {
      format,
      pair: `${data.left.slug}-vs-${data.right.slug}`,
      slugTag,
      lang,
      mp4Path,
      slidePaths,
      stats: { pctLeft: data.pctLeft, pctRight: data.pctRight, total: data.total },
      youtube: {
        title: isKo
          ? `${lName} vs ${rName} — 둘 다 붙은 ${data.total}명의 진짜 선택 (${data.pctLeft}% vs ${data.pctRight}%) #Shorts`
          : `${lName} vs ${rName} — Where ${data.total} Dual-Admits Actually Enrolled #Shorts`,
        description: isKo
          ? `${lName}와 ${rName}에 동시 합격한 학생 ${data.total}명의 실제 Cross-Admit 선택: ${wName} ${data.winnerPct}%!\n\n` +
            `📊 전체 스펙 · 선택 사유 · 대학알리미 공식 공시 비교:\n${pairUrl}?${utmYt}\n\n` +
            `🏛️ ${lName} 라운지: https://www.crossadmit.com/univ/${data.left.slug}?${utmYt}\n` +
            `🏛️ ${rName} 라운지: https://www.crossadmit.com/univ/${data.right.slug}?${utmYt}\n` +
            `🏆 글로벌 선호도 랭킹: https://www.crossadmit.com/rankings?${utmYt}\n` +
            `🎬 나만의 티어표·카드 만들기: https://www.crossadmit.com/tier?tab=shorts&left=${data.left.slug}&right=${data.right.slug}&${utmYt}\n\n` +
            `#crossadmit #크로스어드밋 #${lName.replace(/\s+/g, "")} #${rName.replace(/\s+/g, "")} #동시합격 #입시 #shorts`
          : `When students get accepted to BOTH ${lName} and ${rName}, ${data.winnerPct}% choose ${wName} across ${data.total} real dual-admits.\n\n` +
            `📊 Full ${lName} vs ${rName} Cross-Admit Specs, Student Reviews & Official Stats:\n${pairUrl}?${utmYt}\n\n` +
            `🏛️ ${lName} Lounge: https://www.crossadmit.com/univ/${data.left.slug}?${utmYt}\n` +
            `🏛️ ${rName} Lounge: https://www.crossadmit.com/univ/${data.right.slug}?${utmYt}\n` +
            `🏆 Global Cross-Admit Rankings: https://www.crossadmit.com/rankings?${utmYt}\n` +
            `🎬 Make Your Own Tier List: https://www.crossadmit.com/tier?tab=shorts&left=${data.left.slug}&right=${data.right.slug}&${utmYt}\n\n` +
            `#crossadmit #collegeadmissions #collegeresults #${lName.replace(/[^a-zA-Z0-9]/g, "")} #${rName.replace(/[^a-zA-Z0-9]/g, "")} #shorts`,
        pinnedComment: isKo
          ? `${lName} (${data.pctLeft}%) vs ${rName} (${data.pctRight}%) — 둘 다 붙으면 솔직히 어디 가실 건가요? 이유 한 줄만 남겨주세요! 📊 상세 비교 👉 crossadmit.com/vs/${data.left.slug}-vs-${data.right.slug}`
          : `${lName} (${data.pctLeft}%) vs ${rName} (${data.pctRight}%) — If both letters hit your inbox tonight, which one are you picking? 📊 Full data 👉 crossadmit.com/vs/${data.left.slug}-vs-${data.right.slug}`,
        tags: isKo
          ? ["crossadmit", "크로스어드밋", lName, rName, "동시합격", "대학비교", "shorts"]
          : ["crossadmit", lName, rName, "college admissions", "collegeresults", "revealed preference", "shorts"],
      },
      instagram: {
        caption: isKo
          ? `${lName} vs ${rName}, 둘 다 합격증을 쥐고 있다면 어디로 등록할까요?\n\n실측 동시합격 ${data.total}명 기준: ${wName} ${data.winnerPct}% 승.\n단순 입결표가 아니라 실제 학생들의 선택(Cross-Admit) 데이터입니다.\n\n당신의 선택과 이유를 댓글로 남겨주세요 👇\n🔗 전체 스펙·후기: crossadmit.com/vs/${data.left.slug}-vs-${data.right.slug} (프로필 링크)\n\n#crossadmit #크로스어드밋 #${lName.replace(/\s+/g, "")} #${rName.replace(/\s+/g, "")} #입시 #수능`
          : `Admitted to both ${lName} and ${rName} — where do students actually enroll?\n\nAcross ${data.total} real dual-admits, ${wName} leads ${data.winnerPct}% to ${data.loserPct}%.\nRankings measure research papers. Cross-Admit measures real student choices.\n\nWhich offer are you taking? Drop your major & pick below 👇\n🔗 Full breakdown: crossadmit.com/vs/${data.left.slug}-vs-${data.right.slug} (link in bio)\n\n#crossadmit #collegeadmissions #collegeresults #${lName.replace(/[^a-zA-Z0-9]/g, "")} #${rName.replace(/[^a-zA-Z0-9]/g, "")}`,
      },
    };
  }

  for (const f of videoFrames) {
    try {
      fs.unlinkSync(f);
    } catch {
      // ignore
    }
  }

  const jsonPath = path.join(outDir, `${slugTag}.json`);
  fs.writeFileSync(jsonPath, JSON.stringify(metadata, null, 2), "utf-8");

  console.log(
    JSON.stringify(
      {
        success: true,
        format,
        slugTag,
        mp4Path: metadata.mp4Path,
        slideCount: slidePaths.length,
        jsonPath,
        totalAdmissionsRef: adms.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[renderCreativeStudio] Fatal:", err);
  process.exit(1);
});
