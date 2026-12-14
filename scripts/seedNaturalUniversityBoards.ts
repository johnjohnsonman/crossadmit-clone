/**
 * Generate natural, non-AI-sounding student community posts & comments
 * for all 1,142 universities in data/universities.json.
 *
 * - Korean universities (252): Authentic Everytime (에브리타임) & DC 4년제 갤러리 tone
 *   (short, conversational, practical, varied numbers/majors/cities/rivals, zero AI listicles).
 * - Global universities (890): Authentic Reddit r/college / local student forum tone
 *   (no "3 things I compared", no hallucinated "Medicine (MD)" on non-med schools).
 *
 * Usage: npx tsx scripts/seedNaturalUniversityBoards.ts
 */

import fs from "fs";
import path from "path";

interface LoungeComment {
  id: string;
  user: string;
  text: string;
  createdAt: string;
}

interface LoungePost {
  id: string;
  user: string;
  badge: string;
  title: string;
  content: string;
  tag: string;
  likes: number;
  comments: number;
  commentList: LoungeComment[];
  createdAt: string;
}

interface UniRecord {
  slug: string;
  name: { ko: string; en: string; zh?: string; ja?: string };
  shortName: string;
  country: string;
  countryCode: string;
  region: string;
  city: string;
  type: string;
  hasMedical?: boolean;
  yieldRate?: number;
  majors?: Array<{ name: string; nameEn: string }>;
  freePosts?: LoungePost[];
}

// ---------------------------------------------------------------------------
// Deterministic PRNG seeded per university slug
// ---------------------------------------------------------------------------
function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function createRng(seedStr: string) {
  let s = hashString(seedStr) || 123456789;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function randInt(min: number, max: number, rng: () => number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ---------------------------------------------------------------------------
// Exact Korean city mapping (all 72 KR city strings -> natural Korean)
// ---------------------------------------------------------------------------
const KR_CITY_MAP: Record<string, string> = {
  Seoul: "서울",
  Daejeon: "대전",
  Pohang: "포항",
  "Seoul / Suwon": "수원",
  Ulsan: "울산",
  Daegu: "대구",
  Busan: "부산",
  Gyeongsan: "경산",
  Gwangju: "광주",
  Suwon: "수원",
  Incheon: "인천",
  Jeonju: "전주",
  Chuncheon: "춘천",
  Yongin: "용인",
  Asan: "아산",
  Seongnam: "성남",
  Cheongju: "청주",
  Jeju: "제주",
  Jinju: "진주",
  Iksan: "익산",
  Gimhae: "김해",
  Gangneung: "강릉",
  Goyang: "고양",
  Wonju: "원주",
  Cheonan: "천안",
  Pocheon: "포천",
  Hwaseong: "화성",
  Changwon: "창원",
  Gumi: "구미",
  Gongju: "공주",
  Naju: "나주",
  Ansan: "안산",
  Sejong: "세종",
  Gyeongju: "경주",
  Chungju: "충주",
  Andong: "안동",
  Suncheon: "순천",
  Muan: "무안",
  Gunsan: "군산",
  Anseong: "안성",
  Mokpo: "목포",
  Buyeo: "부여",
  Osan: "오산",
  Anyang: "안양",
  Uijeongbu: "의정부",
  Siheung: "시흥",
  Jecheon: "제천",
  Wanju: "완주",
  Seosan: "서산",
  Goseong: "고성",
  Samcheok: "삼척",
  Uiwang: "의왕",
  Icheon: "이천",
  "Imsil / Yangju": "양주",
  Chilgok: "칠곡",
  "Incheon / Nationwide": "인천",
  Gunpo: "군포",
  Pyeongtaek: "평택",
  "Goyang / Geumsan": "고양",
  Bucheon: "부천",
  Yangpyeong: "양평",
  "Gwangju (Gyeonggi)": "경기 광주",
  "Hongseong / Incheon": "인천",
  Eumseong: "음성",
  Goesan: "괴산",
  "Yeongdong / Asan": "아산",
  Nonsan: "논산",
  "Yangsan / Busan": "부산",
  "Yeongju / Dongducheon": "동두천",
  Gimcheon: "김천",
  "Yeongam / Dangjin": "당진",
  Namyangju: "남양주",
};

const KR_SHORT_OVERRIDES: Record<string, string> = {
  snu: "서울대",
  yonsei: "연세대",
  korea: "고려대",
  kaist: "카이스트",
  postech: "포스텍",
  skku: "성균관대",
  sogang: "서강대",
  hanyang: "한양대",
  cau: "중앙대",
  khu: "경희대",
  hufs: "외대",
  uos: "시립대",
  ewha: "이대",
  konkuk: "건국대",
  dongguk: "동국대",
  hongik: "홍대",
  kookmin: "국민대",
  soongsil: "숭실대",
  sejong: "세종대",
  dankook: "단국대",
  inha: "인하대",
  ajou: "아주대",
  kwangwoon: "광운대",
  myongji: "명지대",
  sangmyung: "상명대",
  gachon: "가천대",
  pnu: "부산대",
  knu: "경북대",
  cnu: "충남대",
  jnu: "전남대",
  jbnu: "전북대",
  cbnu: "충북대",
  kangwon: "강원대",
  gnu: "경상국립대",
  jejunu: "제주대",
  sookmyung: "숙대",
  sungshin: "성신여대",
  duksung: "덕성여대",
  dongduk: "동덕여대",
  swu: "서울여대",
  gist: "지스트",
  dgist: "디지스트",
  unist: "유니스트",
  kentech: "켄텍",
  "hanyang-erica": "에리카",
  "yonsei-mirae": "연세 미래캠",
  "korea-sejong": "고대 세종캠",
  "catholic-med": "가톨릭대",
  "ulsan-med": "울산대",
};

// Peer/rival school pools by slug so comparisons always sound realistic
const KR_RIVAL_MAP: Record<string, string[]> = {
  snu: ["연세대", "카이스트", "지방 의대", "포스텍"],
  yonsei: ["고려대", "서울대", "성균관대", "한양대"],
  korea: ["연세대", "서울대", "성균관대", "서강대"],
  kaist: ["서울대", "포스텍", "연세대", "지방 의대"],
  postech: ["카이스트", "서울대", "연세대", "고려대"],
  skku: ["한양대", "서강대", "고려대", "연세대"],
  sogang: ["성균관대", "한양대", "중앙대", "고려대"],
  hanyang: ["성균관대", "서강대", "중앙대", "연세대"],
  cau: ["경희대", "한양대", "시립대", "외대"],
  khu: ["중앙대", "외대", "시립대", "건국대"],
  hufs: ["경희대", "시립대", "중앙대", "건국대"],
  uos: ["경희대", "중앙대", "건국대", "외대"],
  ewha: ["중앙대", "경희대", "건국대", "서강대"],
  konkuk: ["동국대", "홍대", "경희대", "중앙대"],
  dongguk: ["건국대", "홍대", "경희대", "숙대"],
  hongik: ["건국대", "동국대", "국민대", "숭실대"],
  kookmin: ["숭실대", "세종대", "단국대", "인하대"],
  soongsil: ["국민대", "세종대", "광운대", "인하대"],
  sejong: ["국민대", "숭실대", "광운대", "단국대"],
  dankook: ["인하대", "아주대", "국민대", "숭실대"],
  inha: ["아주대", "단국대", "숭실대", "국민대"],
  ajou: ["인하대", "단국대", "국민대", "숭실대"],
  kwangwoon: ["명지대", "숭실대", "세종대", "가천대"],
  myongji: ["상명대", "광운대", "가천대", "경기대"],
  sangmyung: ["명지대", "가천대", "광운대", "한성대"],
  gachon: ["경기대", "명지대", "인하대", "아주대"],
  pnu: ["경북대", "인서울 하위권", "충남대", "부경대"],
  knu: ["부산대", "충남대", "인서울 하위권", "영남대"],
  cnu: ["전남대", "충북대", "경북대", "인서울 하위권"],
  jnu: ["충남대", "전북대", "부산대", "인서울 하위권"],
  jbnu: ["전남대", "충북대", "충남대", "강원대"],
  cbnu: ["충남대", "전북대", "강원대", "경기권 사립"],
  kangwon: ["충북대", "전북대", "경기권 사립", "인천대"],
  gnu: ["부산대", "부경대", "동아대", "전북대"],
  sookmyung: ["건국대", "동국대", "성신여대", "홍대"],
  sungshin: ["숙대", "국민대", "세종대", "서울여대"],
  gist: ["유니스트", "디지스트", "성균관대", "한양대"],
  unist: ["지스트", "디지스트", "포스텍", "한양대"],
  dgist: ["지스트", "유니스트", "카이스트", "성균관대"],
};

function getKrShortName(u: UniRecord): string {
  if (KR_SHORT_OVERRIDES[u.slug]) return KR_SHORT_OVERRIDES[u.slug];
  let ko = (u.name.ko || u.shortName).trim();
  ko = ko.replace(/\s*\(.*?\)\s*/g, "");
  ko = ko.replace(/대학교$/, "대");
  return ko;
}

function getKrCity(u: UniRecord): string {
  return KR_CITY_MAP[u.city] || "학교 근처";
}

function isWomensUni(u: UniRecord): boolean {
  return /여자대|여대/.test(u.name.ko) || /(ewha|sookmyung|sungshin|duksung|dongduk|swu|kiwu)/i.test(u.slug);
}

function isEduUni(u: UniRecord): boolean {
  return /교육대/.test(u.name.ko) || /교원대/.test(u.name.ko);
}

function isJuniorCollege(u: UniRecord): boolean {
  return (
    /전문대|보건대|문화대|정보대|과학대|예술과학대|관광대|한라대|재능대|경민대/.test(u.name.ko) &&
    !/과학기술|포항공과|울산과학기술|대구경북과학기술|광주과학기술/.test(u.name.ko)
  );
}

function isScienceTechUni(u: UniRecord): boolean {
  return /(kaist|postech|gist|dgist|unist|kentech)/i.test(u.slug);
}

function isRegionalUni(u: UniRecord): boolean {
  const city = getKrCity(u);
  return !["서울", "인천", "수원", "용인", "성남", "고양", "부천", "안양", "안산", "의정부", "남양주", "화성", "평택", "시흥", "군포", "오산", "파주", "김포", "구리", "광명", "하남", "의왕", "양주", "포천", "안성", "이천", "경기 광주", "동두천", "양평"].includes(city);
}

function getSafeMajors(u: UniRecord): { eng: string; biz: string; any1: string; any2: string } {
  if (isEduUni(u)) {
    return { eng: "초등교육과", biz: "초등교육과", any1: "초등교육과", any2: "교육학과" };
  }
  if (isScienceTechUni(u)) {
    return { eng: "전산학부", biz: "산업경영", any1: "전기전자", any2: "기계공학과" };
  }
  if (isJuniorCollege(u)) {
    if (/보건|간호/.test(u.name.ko)) {
      return { eng: "간호학과", biz: "치위생과", any1: "물리치료과", any2: "방사선과" };
    }
    return { eng: "컴퓨터소프트웨어과", biz: "경영과", any1: "간호학과", any2: "전기과" };
  }

  const raw = (u.majors || []).map((m) => m.name).filter((n) => n && n !== "의예과");
  const cleanShort = (m: string) =>
    m
      .replace("컴퓨터공학부", "컴공")
      .replace("컴퓨터공학과", "컴공")
      .replace("전기전자공학부", "전자")
      .replace("기계공학부", "기계")
      .replace("화학공학부", "화공")
      .replace("경영학과", "경영")
      .replace("경제학과", "경제")
      .replace("생명과학부", "생명")
      .replace("심리학과", "심리");

  const eng = raw.find((m) => /컴퓨터|전자|기계|화공|소프트|공학/.test(m))
    ? cleanShort(raw.find((m) => /컴퓨터|전자|기계|화공|소프트|공학/.test(m))!)
    : "컴공";
  const biz = raw.find((m) => /경영|경제|행정|심리|미디어|문헌/.test(m))
    ? cleanShort(raw.find((m) => /경영|경제|행정|심리|미디어|문헌/.test(m))!)
    : "경영";
  const fallbackPool = ["컴공", "전자", "경영", "경제", "기계", "화공", "간호", "심리"];
  const any1 = raw[0] ? cleanShort(raw[0]) : fallbackPool[0];
  const any2 = raw[1] ? cleanShort(raw[1]) : fallbackPool[2];
  return { eng, biz, any1, any2 };
}

function getRival(u: UniRecord, allKr: UniRecord[], rng: () => number): string {
  if (KR_RIVAL_MAP[u.slug]) {
    return pick(KR_RIVAL_MAP[u.slug], rng);
  }
  if (isEduUni(u)) {
    const edus = allKr.filter((x) => x.slug !== u.slug && isEduUni(x));
    if (edus.length > 0) return getKrShortName(pick(edus, rng));
    return "경인교대";
  }
  if (isWomensUni(u)) {
    const ws = allKr.filter((x) => x.slug !== u.slug && isWomensUni(x));
    if (ws.length > 0) return getKrShortName(pick(ws, rng));
    return "숙대";
  }
  if (isJuniorCollege(u)) {
    const jcs = allKr.filter((x) => x.slug !== u.slug && isJuniorCollege(x));
    if (jcs.length > 0) return getKrShortName(pick(jcs, rng));
    return "인근 4년제";
  }
  const myYield = u.yieldRate ?? 55;
  const peers = allKr.filter(
    (x) =>
      x.slug !== u.slug &&
      !isEduUni(x) &&
      !isJuniorCollege(x) &&
      Math.abs((x.yieldRate ?? 55) - myYield) <= 10
  );
  if (peers.length > 0) return getKrShortName(pick(peers, rng));
  return "타대 비슷한 급간";
}

// ---------------------------------------------------------------------------
// Realistic Korean nicknames & timestamps
// ---------------------------------------------------------------------------
const KR_NICKS = [
  "익명",
  "ㅇㅇ",
  "익명",
  "25학번",
  "24학번",
  "23학번",
  "22학번",
  "화석",
  "수험생",
  "신입생",
  "통학러",
  "자취러",
  "복전러",
  "졸업반",
  "취준생",
  "공대생",
  "문과생",
  "반수생",
  "예비26",
  "편입러",
  "익명",
  "ㅇㅇ",
];

function makeRecentDate(rng: () => number): string {
  // Between 2026-12-03 and 2026-12-14
  const day = randInt(3, 14, rng);
  return `2026-12-${String(day).padStart(2, "0")}`;
}

function makeCommentTimes(postDate: string, count: number, rng: () => number): string[] {
  const dayNum = parseInt(postDate.slice(-2), 10) || 12;
  let hr = randInt(8, 21, rng);
  let min = randInt(1, 55, rng);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    min += randInt(4, 38, rng);
    if (min >= 60) {
      hr += Math.floor(min / 60);
      min = min % 60;
    }
    let d = dayNum;
    if (hr >= 24) {
      hr = hr % 24;
      d = Math.min(14, dayNum + 1);
    }
    out.push(`12.${String(d).padStart(2, "0")} ${String(hr).padStart(2, "0")}:${String(min).padStart(2, "0")}`);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Korean Everytime / DC 4-Year College Post Archetypes (40+ rich templates!)
// ---------------------------------------------------------------------------
interface KrContext {
  u: UniRecord;
  school: string;
  city: string;
  rival: string;
  rival2: string;
  eng: string;
  biz: string;
  any1: string;
  any2: string;
  rng: () => number;
}

interface KrTemplate {
  key: string;
  tag: string;
  eligible?: (ctx: KrContext) => boolean;
  build: (ctx: KrContext) => {
    user: string;
    badge: string;
    title: string;
    content: string;
    replies: Array<{ user: string; text: string }>;
  };
}

const KR_TEMPLATES: KrTemplate[] = [
  {
    key: "chuhap-waitlist",
    tag: "입시/합격",
    build: ({ school, any1, rng }) => {
      const num = randInt(4, 24, rng);
      const lastYr = num + randInt(-3, 7, rng);
      const track = pick(["정시", "수시 교과", "수시 학종"], rng);
      return {
        user: pick(["수험생", "예비26", "익명", "ㅇㅇ"], rng),
        badge: "",
        title: `${school} ${any1} ${track} 예비 ${num}번인데 추합 돌까요?`,
        content: `작년 입결 보니까 ${Math.max(3, lastYr)}번까지 돌았던거 같은데 올해는 어떨지 모르겠음\n진짜 여기 꼭 가고싶어서 매일 입학처 새로고침만 하고있는데 선배님들 느낌 어떰?`,
        replies: [
          {
            user: "익명",
            text:
              num <= lastYr
                ? `작년 기준이면 충분히 도는 번호긴 함 2~3차 추합까지 맘 편하게 기다려보셈`
                : `조금 간당간당한데 막차 전화추합까지 변수 많아서 끝까지 기다려봐야됨`,
          },
          {
            user: pick(["24학번", "25학번", "재학생"], rng),
            text: `나도 예비 ${num + randInt(1, 5, rng)}번 받고 포기하려다가 마지막날 저녁에 전화와서 붙음ㅋㅋ 희망 버리지마`,
          },
          {
            user: "ㅇㅇ",
            text: `올해 상위권 연쇄이동 좀 있을거같아서 작년보단 비슷하거나 조금 더 돌듯`,
          },
        ],
      };
    },
  },
  {
    key: "vs-crossadmit-dilemma",
    tag: "입시/합격",
    build: ({ school, rival, eng, biz, rng }) => {
      const m1 = pick([eng, biz], rng);
      const m2 = m1 === eng ? eng : biz;
      const t1 = randInt(25, 50, rng);
      const t2 = randInt(65, 100, rng);
      return {
        user: pick(["ㅇㅇ", "수험생", "익명"], rng),
        badge: "",
        title: `${school} ${m1} vs ${rival} ${m2} 진지하게 어디감?`,
        content: `둘다 붙었는데 등록 마감 전까지 계속 고민중임\n집에서는 ${school}이 ${t1}분 걸리고 ${rival}은 ${t2}분 좀 넘게 걸림.\n근데 주변에서 의견이 반반이라 머리 터질거같음 재학생 형님들 솔직하게 추천좀`,
        replies: [
          {
            user: "익명",
            text: `통학 시간 그정도 차이면 고민할것도 없이 가까운곳 가셈. 왕복 3시간은 1학기만에 휴학 마려워짐`,
          },
          {
            user: pick(["23학번", "졸업반", "화석"], rng),
            text: `솔직히 이 라인은 취직할때 학교 차이보다 본인 학점+인턴+자격증 싸움임. 체력 아끼는게 장땡`,
          },
          {
            user: "ㅇㅇ",
            text: `장학금 주는 쪽 있으면 거기 가고 둘다 똑같으면 무조건 집 가까운 ${school} 추천`,
          },
          {
            user: "익명",
            text: `커리큘럼 한번 훑어보고 본인 원하는 트랙 있는 곳으로 가셈`,
          },
        ],
      };
    },
  },
  {
    key: "commute-vs-jachi",
    tag: "생활/기숙사",
    build: ({ school, city, rng }) => {
      const mins = pick(["1시간 15분", "1시간 25분", "1시간 40분", "1시간 30분"], rng);
      const rent = randInt(42, 62, rng);
      return {
        user: pick(["통학러", "신입생", "익명"], rng),
        badge: "",
        title: `편도 ${mins} 통학 vs ${city} 학교 앞 자취`,
        content: `집에서 ${school}까지 지하철+버스 갈아타고 편도 ${mins} 정도 나오는데 이거 4년 버틸만함?\n학교 근처 원룸 알아보니 보증금 500에 월세 ${rent} 정도 하던데 부모님한테 손벌리기도 좀 죄송해서 고민됨`,
        replies: [
          {
            user: "통학러",
            text: `1학년 1학기만 통학해보고 정 안되겠으면 2학기때 나오는게 베스트임. 나도 그렇게 함`,
          },
          {
            user: "자취러",
            text: `환승 2번 이상이면 ㄹㅇ 진심으로 자취 추천함.. 아침 9시 수업 잡히면 7시에 나가야됨`,
          },
          {
            user: "익명",
            text: `시간표 공강 잘 짜서 주3일이나 주4일만 학교 가게 만들면 통학도 은근 할만함`,
          },
        ],
      };
    },
  },
  {
    key: "dorm-cut",
    tag: "생활/기숙사",
    build: ({ school, rng }) => {
      const room = pick(["2인실", "4인실"], rng);
      return {
        user: pick(["신입생", "익명", "예비26"], rng),
        badge: "",
        title: `${school} 기숙사 1학년 들어가기 많이 빡센가요?`,
        content: `지방에서 올라가는데 기숙사 떨어지면 당장 방 구해야 돼서 걱정임\n${room} 지원하려는데 거리점수만 높으면 1학년은 거의 붙여주나요? 룸메 랜덤 배정 괜찮은지도 궁금`,
        replies: [
          {
            user: "24학번",
            text: `지방이면 1학년은 거의 웬만하면 붙음! 근데 2인실은 경쟁 좀 있어서 안전빵으로 4인실도 고민해보셈`,
          },
          {
            user: "익명",
            text: `룸메는 ㄹㅇ 운빨임.. 그래도 서로 생활패턴 체크리스트 적는거 있어서 완전 최악은 잘 안걸림`,
          },
          {
            user: "ㅇㅇ",
            text: `2학기부터는 학점 들어가니까 1학기때 학점 너무 던지지만 않으면 계속 살 수 있음`,
          },
        ],
      };
    },
  },
  {
    key: "room-rent",
    tag: "생활/기숙사",
    build: ({ school, city, rng }) => {
      const dep = pick(["500", "1000"], rng);
      const low = randInt(38, 48, rng);
      const high = low + randInt(10, 18, rng);
      return {
        user: pick(["자취러", "익명", "ㅇㅇ"], rng),
        badge: "",
        title: `${school} 근처 원룸 월세 요즘 시세 얼마정도 함?`,
        content: `담학기 자취하려고 직방 다방 보는데 ${city} 쪽 매물 보니까 ${dep}/${low}~${high} 정도 뜨네\n관리비 포함하면 체감 어느정도 나오는지랑 피해야되는 구역 있으면 좀 알려주셈`,
        replies: [
          {
            user: "자취러",
            text: `반지하랑 1층은 습하고 벌레 나와서 절대 비추. 몇만원 더 주더라도 2층 이상 채광 보셈`,
          },
          {
            user: "익명",
            text: `요즘 관리비만 7~10만원 붙는데 많아서 관리비에 수도 인터넷 포함인지 꼭 확인해야됨`,
          },
          {
            user: "23학번",
            text: `개강 2주 전에 구하면 좋은 방 다 빠지고 쓰레기만 남음 1월 말~2월 초에 발품 파는게 국룰`,
          },
        ],
      };
    },
  },
  {
    key: "double-major-cut",
    tag: "수강/학점",
    build: ({ school, eng, biz, rng }) => {
      const target = pick([eng, biz, "컴공", "경영"], rng);
      const gpa = (3.4 + rng() * 0.6).toFixed(1);
      return {
        user: pick(["복전러", "익명", "24학번"], rng),
        badge: "",
        title: `${school} ${target} 복전 컷 요즘 어느정도임?`,
        content: `지금 학점 ${gpa} 정도 나오는데 다음 학기에 ${target} 복수전공 신청해보려고 함\n요즘 지원자 많아서 빡세다던데 이 학점이면 비벼볼만한가요? 면접이나 자소서 비중도 큰지 궁금`,
        replies: [
          {
            user: "복전러",
            text: `작년 기준 ${Number(gpa) > 3.7 ? "그정도면 거의 안정권이었음" : "살짝 간당간당했는데 자소서 잘 쓰면 붙더라"} 근데 학기마다 컷 출렁임`,
          },
          {
            user: "익명",
            text: `선수과목 하나라도 미리 들어놓고 신청하면 훨씬 유리함. 학점 0.1~0.2 커버쳐줌`,
          },
          {
            user: "ㅇㅇ",
            text: `인기과는 4점대도 가끔 떨어지던데 지원동기랑 진로계획 구체적으로 적으셈`,
          },
        ],
      };
    },
  },
  {
    key: "transfer-major",
    tag: "수강/학점",
    build: ({ school, eng, rng }) => {
      const gpa = (3.6 + rng() * 0.5).toFixed(2);
      return {
        user: pick(["익명", "25학번", "ㅇㅇ"], rng),
        badge: "",
        title: `전과 해보신 선배님 계신가요? 학점 몇점대였음?`,
        content: `지금 과가 생각보다 적성에 너무 안맞아서 ${school} 안에서 ${eng} 쪽으로 전과 알아보고 있음\n일단 1학년 학점 ${gpa} 맞춰놨는데 전과 뚫고 나면 기존 과 사람들하고 어색해지거나 적응 힘든가요?`,
        replies: [
          {
            user: "익명",
            text: `전과생 생각보다 엄청 많아서 아무도 신경 안씀ㅋㅋ 들어가서 팀플 몇번 하면 금방 친해짐`,
          },
          {
            user: "23학번",
            text: `학점 ${gpa}면 해볼만함. 근데 전과하면 졸업요건 전공학점 새로 채워야돼서 시간표 미리 다 짜놔야됨`,
          },
        ],
      };
    },
  },
  {
    key: "laptop-choice",
    tag: "질문",
    build: ({ eng, biz, rng }) => {
      const isEng = rng() > 0.45;
      const major = isEng ? eng : biz;
      return {
        user: pick(["신입생", "예비26", "익명"], rng),
        badge: "",
        title: `${major} 새내기 노트북 맥북 vs 그램 뭐 사는게 맞음?`,
        content: `입학 선물로 노트북 하나 사려고 하는데 맥북 에어 이뻐보여서 끌리긴 함\n근데 주변에서 대학생은 그냥 윈도우 사라는 말이 많아서 고민되네. 선배님들 뭐 제일 많이 씀?`,
        replies: [
          {
            user: "23학번",
            text: isEng
              ? `공대/이공계면 닥 윈도우임. 맥북 샀다가 실습 프로그램 안돌아가서 패러렐즈 깔고 개고생하는 동기 여럿봄`
              : `문과/상경이면 맥북 에어도 괜찮음 근데 학교 행정이나 한글(hwp) 과제 나올때 가끔 귀찮긴 함`,
          },
          {
            user: "화석",
            text: `그램이나 갤북 가벼운거 사셈. 2kg 넘는 게이밍 노트북 샀다가 무거워서 한달만에 방에 봉인됨ㅋㅋ`,
          },
          {
            user: "익명",
            text: `노트북 적당한거 + 아이패드 조합이 필기하기엔 ㄹㅇ 종결임`,
          },
        ],
      };
    },
  },
  {
    key: "sugang-tips",
    tag: "수강/학점",
    build: ({ school, rng }) => {
      return {
        user: pick(["신입생", "익명", "25학번"], rng),
        badge: "",
        title: `수강신청 올클 꿀팁 좀 알려주세요 1학년 처음이라 막막함`,
        content: `장바구니 담아놓긴 했는데 인기 교양 경쟁률이 벌써 5:1 넘어가네\n피방 가는게 확실히 낫나요? 아니면 집 컴으로 네이버 시계 띄워놓고 눌러도 되나요`,
        replies: [
          {
            user: "화석",
            text: `네이버 시계 말고 학교 서버시간(네이비즘) 띄워놓고 58~59초에 클릭하셈 그게 국룰`,
          },
          {
            user: "익명",
            text: `꿀교양 하나에 목숨걸다 전공까지 다 터짐ㅋㅋ 전공 먼저 잡고 교양은 플랜B 꼭 짜둬`,
          },
          {
            user: "24학번",
            text: `망해도 개강 첫주 정정기간에 빈자리 계속 주우면 웬만하면 다 주워짐 너무 쫄지마셈`,
          },
        ],
      };
    },
  },
  {
    key: "cafeteria-food",
    tag: "일반",
    build: ({ school, rng }) => {
      const price = pick(["5500원", "6000원", "6500원"], rng);
      return {
        user: pick(["익명", "25학번", "ㅇㅇ"], rng),
        badge: "",
        title: `솔직히 ${school} 학식 먹을만한 메뉴 뭐있음?`,
        content: `요즘 밖에서 밥 한번 먹으면 만원 훌쩍 넘어서 학식 자주 먹으려고 하는데\n${price}짜리 중에 돈 안아까운 메뉴 추천좀 해주세요`,
        replies: [
          {
            user: "익명",
            text: `돈까스랑 제육덮밥은 웬만하면 실패 안함. 면류는 점심 피크때 가면 좀 불어있을때 있음`,
          },
          {
            user: "24학번",
            text: `천원의 아침밥 열리는 날은 무조건 챙겨먹으셈 가성비 미쳤음`,
          },
          {
            user: "ㅇㅇ",
            text: `정문 쪽 백반집이랑 분식집도 학식이랑 천원 차이밖에 안나서 거기도 많이 감`,
          },
        ],
      };
    },
  },
  {
    key: "library-exam",
    tag: "일반",
    build: ({ school, rng }) => {
      const hr = pick(["7시 반", "8시", "8시 반"], rng);
      return {
        user: pick(["익명", "24학번", "ㅇㅇ"], rng),
        badge: "",
        title: `시험기간 도서관 자리 몇시에 가야 있음?`,
        content: `중간고사 때 10시에 갔다가 열람실 꽉 차서 결국 카페 돈쓰고 앉아있었음\n기말에는 아침 ${hr}쯤 가면 콘센트 있는 자리 잡을수 있나`,
        replies: [
          {
            user: "화석",
            text: `${hr}이면 넉넉함! 근데 시험 직전 주말엔 8시만 돼도 좋은 자리는 다 차더라`,
          },
          {
            user: "익명",
            text: `도서관 자리 없으면 단과대 라운지나 빈 강의실 찾는게 꿀팁임`,
          },
          {
            user: "23학번",
            text: `자리만 맡아놓고 3시간씩 밥먹으러 가는 메뚜기들만 없어도 훨씬 쾌적할텐데 ㄹㅇ`,
          },
        ],
      };
    },
  },
  {
    key: "bansoo-dilemma",
    tag: "입시/합격",
    build: ({ u, school, rng }) => {
      const isTopTier = ["snu", "kaist", "postech"].includes(u.slug);
      return {
        user: pick(["반수생", "익명", "ㅇㅇ"], rng),
        badge: "",
        title: isTopTier
          ? `의대 미련 남아서 반수 고민중인데 1학기 학점 챙겨야되냐?`
          : `반수 고민중인데 1학기 학점 챙겨야되냐?`,
        content: isTopTier
          ? `${school} 들어왔는데 메디컬 쪽 미련이 계속 남음\n1학기 학고 반수 때릴지 아니면 최소 3점대 중반은 깔아두고 2학기 휴학할지 고민되네 해본 형들 조언좀`
          : `수능 살짝 미끄러져서 ${school} 들어왔는데 미련이 계속 남음\n1학기 학고 반수 때릴지 아니면 최소 3점대 중반은 깔아두고 2학기 휴학할지 고민되네 해본 형들 조언좀`,
        replies: [
          {
            user: "반수생",
            text: `무조건 학점 3.0 이상은 깔아두고 반수해라. 진짜 만약에 돌아와야 될때 학고 맞았으면 멘탈 박살남`,
          },
          {
            user: "익명",
            text: `최소학점만 듣고 교양 꿀강으로 채워서 3점 중반 방어하는게 제일 안전함`,
          },
          {
            user: "23학번",
            text: `근데 막상 학교 다니면서 동기들 만나고 놀다보면 반수 접는 애들 70%임ㅋㅋ 일단 1학기 다녀보고 결정해`,
          },
        ],
      };
    },
  },
  {
    key: "career-output",
    tag: "일반",
    build: ({ school, eng, rng }) => {
      return {
        user: pick(["취준생", "졸업반", "익명"], rng),
        badge: "",
        title: `솔직히 ${school} ${eng} 취업 아웃풋 요즘 어떰?`,
        content: `요즘 채용 시장 얼어붙었다고 해서 슬슬 걱정되기 시작함\n학점 3.7~3.8에 어학+기사 자격증 정도 맞추면 대기업이나 중견 서류 어느정도 뚫리나요? 졸업하신 선배님들 현실 좀 알려주셈`,
        replies: [
          {
            user: "졸업반",
            text: `학점 3.7 이상이면 서류에서 학벌 때문에 걸러지는 경우는 거의 없음. 결국 프로젝트 경험이랑 면접 싸움`,
          },
          {
            user: "익명",
            text: `현장실습이나 산학인턴 꼭 하나 끼고 졸업하셈 그게 자소서 쓸 거리가 압도적으로 다름`,
          },
          {
            user: "ㅇㅇ",
            text: `요즘은 대기업도 직무역량 위주라 학부연구생이나 공모전 수상 하나 있으면 훨씬 잘 붙더라`,
          },
        ],
      };
    },
  },
  {
    key: "military-timing",
    tag: "질문",
    eligible: ({ u }) => !isWomensUni(u),
    build: ({ rng }) => {
      return {
        user: pick(["25학번", "익명", "ㅇㅇ"], rng),
        badge: "",
        title: `군휴학 타이밍 1학년 끝나고 vs 2학년 1학기 끝나고`,
        content: `주변 동기들 벌써 공군이나 카투사 넣던데 다들 언제쯤 가는게 제일 나음?\n1학년 끝나고 바로 갔다오는게 복학해서 전공 듣기 편하다는데 맞나요`,
        replies: [
          {
            user: "화석",
            text: `1학년 끝나고 바로 가는게 ㄹㅇ 베스트임. 2학년 전공 듣다가 가면 전역하고 다 까먹어서 다시 공부해야됨`,
          },
          {
            user: "22학번",
            text: `근데 1학년 2학기때 미리 지원 안하면 원하는 달에 못감. 갈거면 여름방학부터 병무청 체크하셈`,
          },
          {
            user: "익명",
            text: `공군 갈거면 점수 채워야돼서 1학기 끝나고 헌혈이랑 자격증 따놓고 2학기 끝나고 가는 루트 많음`,
          },
        ],
      };
    },
  },
  {
    key: "womens-gpa",
    tag: "수강/학점",
    eligible: ({ u }) => isWomensUni(u),
    build: ({ school, rng }) => {
      return {
        user: pick(["신입생", "익명", "25학번"], rng),
        badge: "",
        title: `${school} 학점 따기 빡세다는거 진짜임?`,
        content: `입학 전에 다들 열심히 해서 학점 경쟁 치열하다고 들었는데 어느정도인가요\n과제 퀄리티나 시험 공부량 많이 빡센지 궁금함`,
        replies: [
          {
            user: "24학번",
            text: `ㄹㅇ 다들 성실해서 벼락치기하면 B0 밑으로 떨어지기 쉬움ㅋㅋ 근데 그만큼 팀플 빌런이 적어서 좋음`,
          },
          {
            user: "익명",
            text: `솔직히 과제 퀄리티 다들 미쳤음.. 처음에 피피티 보고 기죽었는데 하다보면 본인도 늘더라`,
          },
          {
            user: "졸업반",
            text: `덕분에 공부 습관 잡혀서 취준할 때 확실히 도움 많이 됨`,
          },
        ],
      };
    },
  },
  {
    key: "regional-public-corp",
    tag: "일반",
    eligible: ({ u }) => isRegionalUni(u) && !isEduUni(u) && !isScienceTechUni(u),
    build: ({ school, city, rng }) => {
      return {
        user: pick(["취준생", "익명", "23학번"], rng),
        badge: "",
        title: `공기업 지역인재 혜택 실제로 체감 많이 되나요?`,
        content: `${city} 쪽에서 학교 다니면서 공기업 준비해보려고 하는데\n지역인재 할당제 덕분에 커트라인 차이 꽤 난다고 하던데 진짜인가요? 준비하시는 선배님들 계신지`,
        replies: [
          {
            user: "취준생",
            text: `ㄹㅇ 체감 개큼. 수도권 일반전형이랑 필기 컷 차이 꽤 나는 곳 많아서 공기업 목표면 개꿀임`,
          },
          {
            user: "졸업반",
            text: `작년에 우리 과 선배들 한전이나 공공기관 지역인재로 꽤 많이 갔음. 컴활 한능검 미리 따두셈`,
          },
          {
            user: "익명",
            text: `대신 블라인드라 NCS랑 전공필기 점수가 제일 중요함 지역인재는 가산점+할당 보험 느낌`,
          },
        ],
      };
    },
  },
  {
    key: "medical-hospital-to",
    tag: "일반",
    eligible: ({ u }) => Boolean(u.hasMedical),
    build: ({ school, rng }) => {
      return {
        user: pick(["익명", "예비26", "ㅇㅇ"], rng),
        badge: "",
        title: `${school} 자대병원 티오랑 분위기 요즘 어떰?`,
        content: `의대/간호 쪽 고민하면서 지원했는데 자대병원 수련 환경이나 티오 비율이 어떤지 궁금함\n인턴 레지던트 넘어갈때 자대 출신 메리트 큰가요?`,
        replies: [
          {
            user: "익명",
            text: `자대병원 있는게 확실히 큼. 실습 돌때부터 교수님들이랑 얼굴 익혀두니까 분위기 훨씬 덜 빡셈`,
          },
          {
            user: "재학생",
            text: `본과 들어가면 유급만 안 당하고 내신 중간만 챙겨도 원하는 과 지원할 때 선택지 넓음`,
          },
        ],
      };
    },
  },
  {
    key: "top-med-vs-eng",
    tag: "입시/합격",
    eligible: ({ u }) => ["snu", "yonsei", "korea", "kaist", "postech", "skku", "hanyang"].includes(u.slug),
    build: ({ school, eng, rng }) => {
      return {
        user: pick(["수험생", "익명", "ㅇㅇ"], rng),
        badge: "",
        title: `지방 의대 vs ${school} ${eng} 진심 머리 터질거같음`,
        content: `원래 공학 쪽 적성 맞아서 ${school} ${eng} 쓰고 싶었는데 점수 나오니까 부모님이랑 주변에서 지방 의대 가라고 난리임\n실제로 둘 다 붙고 ${school} 오신 선배님들 후회 없으신가요? 솔직한 후기 부탁드림`,
        replies: [
          {
            user: "익명",
            text: `의사 할 생각 1이라도 있으면 의대 가고, 피 보기 싫고 개발/연구 확실히 하고싶으면 ${school} 오는게 맞음`,
          },
          {
            user: "23학번",
            text: `나도 지방의 버리고 왔는데 2학년때 살짝 흔들리긴 했음ㅋㅋ 근데 해외 대학원이나 빅테크 노리면 여기도 메리트 큼`,
          },
          {
            user: "ㅇㅇ",
            text: `이건 남 말 듣지말고 본인 가치관 따라야됨. 안정성 최우선이면 의대, 적성+확장성이면 ${school}`,
          },
        ],
      };
    },
  },
  {
    key: "edu-imyong",
    tag: "일반",
    eligible: ({ u }) => isEduUni(u),
    build: ({ school, rng }) => {
      return {
        user: pick(["익명", "24학번", "수험생"], rng),
        badge: "",
        title: `임용 티오 줄어든다는데 ${school} 요즘 분위기 어떰?`,
        content: `교대 가고싶어서 준비했는데 뉴스 볼때마다 초등교사 티오 얘기 나와서 좀 불안함\n재학생분들 실제로 임용 준비 분위기랑 졸업 후 진로 어떤지 궁금해요`,
        replies: [
          {
            user: "23학번",
            text: `옛날처럼 놀면서 붙는 시대는 끝났고 3~4학년때 스터디 꾸려서 빡세게 하는 분위기임. 그래도 열심히 하면 붙을 사람은 다 붙음`,
          },
          {
            user: "익명",
            text: `경기도나 지방 쪽 지원하면 아직 티오 꽤 나옴. 서울만 고집 안하면 너무 겁먹을 필욘 없음`,
          },
          {
            user: "졸업반",
            text: `교육대학원이나 에듀테크/공기업 쪽으로 틀어서 가는 동기들도 예전보단 늘어난듯`,
          },
        ],
      };
    },
  },
  {
    key: "junior-college-transfer",
    tag: "입시/합격",
    eligible: ({ u }) => isJuniorCollege(u),
    build: ({ school, any1, rng }) => {
      return {
        user: pick(["신입생", "익명", "ㅇㅇ"], rng),
        badge: "",
        title: `${school} ${any1} 졸업하고 바로 취업 vs 4년제 편입`,
        content: `일단 ${school} 붙어서 다니려고 하는데 주변에서 학점 잘 챙겨서 편입하라는 사람도 있고 빨리 현장 나가서 경력 쌓으라는 사람도 있음\n실제로 선배들은 보통 어느쪽으로 많이 가나요?`,
        replies: [
          {
            user: "졸업반",
            text: `실무 자격증 잘 따면 바로 취업하는 비율 훨씬 높음. 경력 2년 쌓는게 어중간한 편입보다 나을때 많음`,
          },
          {
            user: "익명",
            text: `전공심화 과정 들어서 학사 따는 사람들도 꽤 있음! 일단 1학년때 학점 4점대 맞춰놓으면 선택지 넓어짐`,
          },
        ],
      };
    },
  },
  {
    key: "club-choice",
    tag: "일반",
    build: ({ rng }) => {
      return {
        user: pick(["신입생", "25학번", "익명"], rng),
        badge: "",
        title: `1학년때 동아리 안들면 아싸되냐?`,
        content: `중앙동아리 하나쯤 들어야 대학생활 재밌다고 하던데 솔직히 술자리 너무 빡센곳은 부담스러움\n중동이랑 과동아리 중에 뭐가 더 분위기 편함?`,
        replies: [
          {
            user: "익명",
            text: `안들어도 아싸 안됨ㅋㅋ 근데 다른 과 사람들 만날 기회는 동아리밖에 없어서 하나쯤 맛보는건 추천`,
          },
          {
            user: "24학번",
            text: `요즘 술 강요하는 동아리는 거의 다 망했음. 운동이나 밴드, 봉사, 취업학회 이런데가 깔끔하고 좋더라`,
          },
          {
            user: "ㅇㅇ",
            text: `1학기때 가볍게 들어갔다가 별로면 2학기때 안나가면 그만임 부담 갖지마`,
          },
        ],
      };
    },
  },
  {
    key: "textbook-ipad",
    tag: "수강/학점",
    build: ({ rng }) => {
      return {
        user: pick(["신입생", "익명", "25학번"], rng),
        badge: "",
        title: `전공책 새거 다 사야됨? 아니면 중고나 아이패드?`,
        content: `강의계획서 보니까 전공책 한권에 4만원씩 하던데 5과목이면 책값만 20만원이네\n다들 개강 전에 미리 사서 감? 아니면 첫수업 듣고 사나요`,
        replies: [
          {
            user: "화석",
            text: `절대 개강 전에 미리 사지마라. 첫수업 가보면 교수님이 피피티로만 수업해서 책 한번도 안펴는 과목 꼭 있음`,
          },
          {
            user: "익명",
            text: `에타 책방이나 당근에 선배들이 필기해놓은 중고책 반값에 올라옴 그거 사는게 개이득`,
          },
          {
            user: "24학번",
            text: `오픈북 시험 보는 과목은 종이책 있어야 되니까 첫주에 교수님 말 듣고 결정하셈`,
          },
        ],
      };
    },
  },
  {
    key: "scholarship-gpa",
    tag: "유학/장학",
    build: ({ school, rng }) => {
      const gpa = pick(["4.1", "4.2", "4.05"], rng);
      return {
        user: pick(["익명", "25학번", "ㅇㅇ"], rng),
        badge: "",
        title: `${school} 성적장학 받으려면 학점 몇점대 찍어야됨?`,
        content: `국장 구간 애매해서 성적장학금이라도 노려보려고 함\n학과마다 다르겠지만 보통 ${gpa} 정도 찍으면 반액이나 일부라도 나오나요?`,
        replies: [
          {
            user: "24학번",
            text: `과바과 심한데 보통 4.1~4.2 넘으면 웬만하면 받더라. 전액은 4.35 이상은 찍어야 안정권`,
          },
          {
            user: "익명",
            text: `성적장학 노릴거면 학점 조건 말고도 최소 이수학점(15~17학점)이랑 영어성적 기준 있는지 학과 공지 꼭 확인해`,
          },
          {
            user: "ㅇㅇ",
            text: `교내 근로장학도 은근 쏠쏠함 공강시간에 행정실 앉아있으면 용돈 벌림`,
          },
        ],
      };
    },
  },
  {
    key: "transfer-admission-vibe",
    tag: "입시/합격",
    build: ({ school, any1, rng }) => {
      return {
        user: pick(["편입러", "익명", "ㅇㅇ"], rng),
        badge: "",
        title: `${school} ${any1} 편입생인데 학과 분위기 텃세 같은거 있음?`,
        content: `올해 일반편입 붙어서 3학년으로 들어가는데 아는 사람 한명도 없어서 좀 긴장됨\n팀플 구하거나 족보 구할때 많이 힘든가요?`,
        replies: [
          {
            user: "익명",
            text: `3학년이면 어차피 기존 애들도 휴학했다 복학하고 다 흩어져서 누가 편입생인지 관심도 없음ㅋㅋ`,
          },
          {
            user: "23학번",
            text: `오히려 편입생 형누나들이 공부 열심히해서 팀플 같이 하자고 먼저 말거는 경우 많음. 편하게 다니셈`,
          },
          {
            user: "편입러",
            text: `나도 작년에 편입했는데 학과 오티나 소모임 한번만 나가면 금방 적응됨! 축하해`,
          },
        ],
      };
    },
  },
  {
    key: "exchange-student",
    tag: "유학/장학",
    build: ({ school, rng }) => {
      const target = pick(["유럽", "미국", "일본", "캐나다"], rng);
      return {
        user: pick(["익명", "24학번", "ㅇㅇ"], rng),
        badge: "",
        title: `${school} ${target} 교환학생 가려면 학점 어느정도 챙겨야함?`,
        content: `3학년때 ${target} 쪽으로 교환학생 꼭 한번 가보고 싶은데\n학점이랑 토플/아이엘츠 점수 대충 어느정도 맞추면 붙나요? 비용은 한 학기에 얼마나 깨짐?`,
        replies: [
          {
            user: "익명",
            text: `학점 3.5 넘기고 어학 점수 커트라인보다 살짝 높으면 인기 학교 제외하고 거의 붙음`,
          },
          {
            user: "졸업반",
            text: `등록금은 우리 학교에 내니까 괜찮은데 생활비+항공권 합치면 한 학기에 800~1200 정도 잡아야됨. 그래도 ㄹㅇ 인생 최고 경험이라 강추`,
          },
        ],
      };
    },
  },
  {
    key: "shuttle-bus",
    tag: "생활/기숙사",
    build: ({ school, rng }) => {
      return {
        user: pick(["통학러", "신입생", "익명"], rng),
        badge: "",
        title: `아침 1교시 때 학교 가는 버스 줄 엄청 기나요?`,
        content: `시간표 짜는데 전공 필수가 9시 수업밖에 없네\n역에서 ${school} 올라가는 버스 8시 30분쯤 타면 지각 안할까요?`,
        replies: [
          {
            user: "통학러",
            text: `8시 30분이면 줄 30미터 서있어서 100% 지각함ㅋㅋ 최소 8시 15분에는 역에 도착해야 안뜀`,
          },
          {
            user: "익명",
            text: `비오는 날엔 버스 더 안와서 걍 10분 더 일찍 나오거나 택시 합승하는게 정신건강에 좋음`,
          },
        ],
      };
    },
  },
  {
    key: "grad-toeic",
    tag: "수강/학점",
    build: ({ school, rng }) => {
      const score = pick(["700", "750", "800"], rng);
      return {
        user: pick(["졸업반", "익명", "22학번"], rng),
        badge: "",
        title: `졸업요건 영어성적 토익 ${score} 넘겨야되는데 다들 언제 땀?`,
        content: `4학년 1학기인데 아직 졸업영어 제출을 안했네\n토익 말고 토스나 오픽 IM2로 대체해도 되는거죠? 학과 사무실 전화하기 전에 먼저 물어봄`,
        replies: [
          {
            user: "졸업반",
            text: `오픽 IM2가 토익 ${score}보다 훨씬 빨리 따짐. 2주 벼락치기하면 바로 나오더라`,
          },
          {
            user: "익명",
            text: `학과마다 인정 기준 다르니까 꼭 ${school} 학사포털 졸업요건 표 확인하셈 대체강좌 있는 과도 있음`,
          },
        ],
      };
    },
  },
  {
    key: "parttime-gpa",
    tag: "생활/기숙사",
    build: ({ rng }) => {
      const hrs = pick(["주말 이틀", "평일 저녁 3일"], rng);
      return {
        user: pick(["자취러", "익명", "24학번"], rng),
        badge: "",
        title: `학기중에 ${hrs} 알바하면서 학점 챙기는거 가능?`,
        content: `자취 생활비 보태려고 알바 구하려는데 18학점 들으면서 병행하면 많이 빡셀까요\n시험기간에 대타 구하는 것도 스트레스라던데 다들 어떻게 버팀?`,
        replies: [
          {
            user: "자취러",
            text: `주말 알바는 할만한데 평일 저녁 알바는 과제랑 팀플 겹치면 진짜 체력 갈림`,
          },
          {
            user: "익명",
            text: `카페나 편의점보다 학교 근처 과외나 학원 조교가 시급도 높고 시험기간 조율 잘 해줘서 개꿀임`,
          },
          {
            user: "ㅇㅇ",
            text: `15학점으로 줄이고 알바하면 널널함 18학점+평일알바는 비추`,
          },
        ],
      };
    },
  },
  {
    key: "gwa-jam",
    tag: "일반",
    build: ({ rng }) => {
      return {
        user: pick(["신입생", "25학번", "익명"], rng),
        badge: "",
        title: `과잠 보통 언제쯤 맞춰요? 안사면 좀 눈치보임?`,
        content: `새터 끝나고 3월 초에 공구 열린다던데 가격 6~7만원 하네\n실제로 학교 다닐때 많이 입고 다니나요?`,
        replies: [
          {
            user: "24학번",
            text: `안사도 전혀 상관없는데 1학년때 안사면 나중에 시험기간에 막 걸쳐입을 옷 없어서 은근 후회함ㅋㅋ`,
          },
          {
            user: "익명",
            text: `야구잠바 말고 학잠(코치자켓/후드집업)으로 맞추는 과도 많음 디자인 보고 결정해`,
          },
        ],
      };
    },
  },
  {
    key: "interview-vibe",
    tag: "입시/합격",
    build: ({ school, any1, rng }) => {
      return {
        user: pick(["수험생", "익명", "예비26"], rng),
        badge: "",
        title: `${school} ${any1} 학종 면접 분위기 압박면접이었음?`,
        content: `1차 붙어서 면접 준비중인데 생기부 꼬리질문 많이 들어오나요?\n대답 좀 절어도 솔직하게 말하면 괜찮은지 경험자분들 후기 좀 부탁드림`,
        replies: [
          {
            user: "25학번",
            text: `압박 거의 없었고 교수님들 웃으면서 편하게 물어보심. 근데 생기부에 적은 책이랑 탐구보고서 내용은 진짜 꼼꼼하게 물어봄`,
          },
          {
            user: "익명",
            text: `모르는거 지어내면 바로 걸리니까 "그 부분은 아직 깊게 탐구하지 못했지만 입학 후 공부하고 싶습니다" 식으로 넘기는게 젤 좋았음`,
          },
        ],
      };
    },
  },
  {
    key: "free-period-spot",
    tag: "질문",
    build: ({ school, rng }) => {
      return {
        user: pick(["통학러", "신입생", "익명"], rng),
        badge: "",
        title: `우주공강 3시간 떴는데 ${school} 안에서 어디서 때움?`,
        content: `시간표 망해서 화요일에 3시간 공강 생겼음ㅋㅋ\n집 갔다오긴 애매하고 맨날 카페 가기엔 돈 아까운데 누워있거나 넷플 보기 좋은 곳 있음?`,
        replies: [
          {
            user: "익명",
            text: `도서관 멀티미디어실이나 수면실 있는 층 가셈 꿀잠 자기 딱임`,
          },
          {
            user: "24학번",
            text: `학생회관 라운지 소파 자리 비어있으면 거기서 이어폰 끼고 과제하면 시간 순삭됨`,
          },
          {
            user: "ㅇㅇ",
            text: `공강때 헬스장 끊어서 운동하고 샤워하면 진짜 알차게 보냄`,
          },
        ],
      };
    },
  },
  {
    key: "season-semester",
    tag: "수강/학점",
    build: ({ rng }) => {
      return {
        user: pick(["익명", "24학번", "복전러"], rng),
        badge: "",
        title: `방학때 계절학기 들어보신분 계신가요?`,
        content: `재수강 하나랑 교양 하나 6학점 들으려는데 등록금이랑 난이도 어떰?\n3주만에 끝나는거라 빡세다던데 A0 이상 받기 쉬운가요`,
        replies: [
          {
            user: "복전러",
            text: `매일 출석해야해서 귀찮긴 한데 범위가 정규학기보다 줄어들고 절대평가인 과목 많아서 학점 따긴 오히려 쉬움`,
          },
          {
            user: "익명",
            text: `돈이 학점당 8~9만원씩 깨지는게 흠이지 3주 바짝 끝내고 방학 남은 기간 노는게 개꿀임`,
          },
        ],
      };
    },
  },
  {
    key: "grad-school-vs-job",
    tag: "일반",
    build: ({ school, eng, rng }) => {
      return {
        user: pick(["졸업반", "공대생", "익명"], rng),
        badge: "",
        title: `${eng} 학부 졸업 바로 취업 vs 대학원 석사`,
        content: `3학년 끝나가는데 랩실 인턴 제안 들어와서 고민중임\n요즘 R&D 쪽은 석사 있어야 갈수있다는데 2년 더 투자할 가치가 있을까요? 자대 대학원 vs 타대(설카포) 진학도 고민됨`,
        replies: [
          {
            user: "화석",
            text: `R&D나 AI/반도체 설계 가고싶으면 석사 확실히 메리트 있음. 근데 그냥 생산/공정/일반 개발이면 학사 취업이 2년 빠름`,
          },
          {
            user: "익명",
            text: `대학원 갈거면 무조건 랩실 분위기랑 인건비, 졸업생 취업처부터 컨택해서 알아보고 들어가셈. 교수님 잘못 만나면 2년 지옥임`,
          },
        ],
      };
    },
  },
  {
    key: "easy-ge-course",
    tag: "수강/학점",
    build: ({ school, rng }) => {
      return {
        user: pick(["25학번", "익명", "ㅇㅇ"], rng),
        badge: "",
        title: `1학년 교양 꿀강 하나만 추천해주세요`,
        content: `전공 4개 채웠더니 너무 빡셀거같아서 교양은 최대한 널널한걸로 듣고싶음\n팀플 없고 시험 오픈북이나 싸강(온라인) 위주로 추천좀요`,
        replies: [
          {
            user: "24학번",
            text: `싸강은 신청 1초컷이라 장바구니에 3순위까지 예비 깔아둬야됨ㅋㅋ 에타 강의평 4.5 이상인거 노려보셈`,
          },
          {
            user: "익명",
            text: `꿀강은 남들 다 잘봐서 1문제 틀리면 B+ 나올때도 있음 차라리 출석+과제 비중 큰 과목이 안전함`,
          },
        ],
      };
    },
  },
  {
    key: "roommate-issue",
    tag: "생활/기숙사",
    build: ({ rng }) => {
      return {
        user: pick(["익명", "25학번", "ㅇㅇ"], rng),
        badge: "",
        title: `기숙사 룸메랑 생활패턴 안맞으면 어떻게 함?`,
        content: `난 12시쯤 자는데 룸메가 새벽 3시까지 롤하면서 키보드 두드리고 디코함..\n한번 말했는데 며칠만 조용하더니 다시 원래대로 돌아왔네 기숙사 행정실에 말하면 방 바꿔주나요?`,
        replies: [
          {
            user: "익명",
            text: `어우 겜창 룸메 걸렸네 애도.. 행정실에 소음 문제로 방 변경 신청 넣으면 빈자리 날때 바꿔주긴 함`,
          },
          {
            user: "24학번",
            text: `이어플러그 끼고 버티다가 담학기엔 무조건 에타에서 생활패턴 맞는 사람 구해서 지인배정 넣으셈 그게 답임`,
          },
        ],
      };
    },
  },
  {
    key: "group-chat-quiet",
    tag: "일반",
    build: ({ rng }) => {
      return {
        user: pick(["신입생", "익명", "예비26"], rng),
        badge: "",
        title: `신입생 과 단톡방 원래 이렇게 조용함?`,
        content: `어제 초대받아서 들어왔는데 공지 하나 올라오고 아무도 말을 안하네ㅋㅋ\n원래 새터 전까지는 다 눈치만 보고 있는 분위기인가요`,
        replies: [
          {
            user: "24학번",
            text: `ㅇㅇ 원래 다 그럼ㅋㅋ 과톡에서 나대면 흑역사 생겨서 다들 조용히 있다가 개강하고 친해짐`,
          },
          {
            user: "익명",
            text: `공지 올라오면 이모티콘이나 "감사합니다!" 정도만 잘 찍어주면 됨`,
          },
        ],
      };
    },
  },
];

// ---------------------------------------------------------------------------
// Global (Non-KR) Natural Student Forum Templates (Reddit / 5ch / Local vibe)
// ---------------------------------------------------------------------------
interface GlobalContext {
  u: UniRecord;
  short: string;
  city: string;
  rival: string;
  m1: string;
  m2: string;
  rng: () => number;
}

function getGlobalMajors(u: UniRecord): { m1: string; m2: string } {
  const nonMed = (u.majors || [])
    .map((m) => m.nameEn || m.name)
    .filter((n) => n && !/Medicine|MD|의예과/i.test(n));
  return {
    m1: nonMed[0] || "Computer Science",
    m2: nonMed[1] || "Economics",
  };
}

const JP_RIVAL_MAP: Record<string, string[]> = {
  utokyo: ["京都大学", "東京科学大学", "慶應義塾大学", "早稲田大学"],
  kyoto: ["東京大学", "大阪大学", "東京科学大学", "慶應義塾大学"],
  waseda: ["慶應義塾大学", "一橋大学", "上智大学", "東京大学"],
  keio: ["早稲田大学", "一橋大学", "東京大学", "上智大学"],
  osaka: ["京都大学", "東北大学", "名古屋大学", "神戸大学"],
  tohoku: ["大阪大学", "名古屋大学", "北海道大学", "東京科学大学"],
  titech: ["東京大学", "京都大学", "早稲田大学", "慶應義塾大学"],
  hitotsubashi: ["慶應義塾大学", "早稲田大学", "東京大学", "京都大学"],
};

function generateJapanesePosts(u: UniRecord, allJp: UniRecord[], rng: () => number): LoungePost[] {
  const nameJa = u.name.ja || u.name.en;
  let rivalJa = "他大学";
  if (JP_RIVAL_MAP[u.slug]) {
    rivalJa = pick(JP_RIVAL_MAP[u.slug], rng);
  } else {
    const myYield = u.yieldRate ?? 55;
    const peers = allJp.filter(
      (x) => x.slug !== u.slug && Math.abs((x.yieldRate ?? 55) - myYield) <= 10
    );
    const chosenPeer = peers.length > 0 ? pick(peers, rng) : allJp.find((x) => x.slug !== u.slug);
    if (chosenPeer) rivalJa = chosenPeer.name.ja || chosenPeer.name.en;
  }
  const m1 = pick(["工学部", "経済学部", "法学部", "理学部", "情報系"], rng);
  const items = [
    {
      tag: "입시/합격",
      user: "受験生",
      title: `${nameJa}の${m1}と${rivalJa}で迷ってるんだがどっちがいい？`,
      content: `両方受かって入学手続きの締切が近いんだけどマジで迷う。\n通学時間と就活の強さ、あとキャンパスの雰囲気って実際どう？在学生のリアルな意見聞きたい。`,
      replies: [
        { user: "在学生", text: `通学が1時間以上違うなら近い方が絶対ラク。就活は結局ガクチカとインターン次第だよ` },
        { user: "匿名", text: `${nameJa}の${m1}は研究室の選択肢多いから、大学院まで考えるならこっち推し` },
        { user: "OB", text: `ゼミの雰囲気はオープンキャンパスとかシラバス見て決めると後悔少ないよ` },
      ],
    },
    {
      tag: "생활/기숙사",
      user: "新1年",
      title: `${nameJa}周辺で一人暮らしするなら家賃どれくらいが相場？`,
      content: `春から上京・引っ越し予定なんだけど、駅近だとやっぱり高いよね？\n学生寮に入るかアパート借りるか迷ってるので先輩のおすすめエリア教えてほしい。`,
      replies: [
        { user: "2年", text: `駅徒歩10分以内だと結構するけど、自転車圏内まで広げると1〜2万安くなるよ` },
        { user: "匿名", text: `1年目だけ寮に入って友達作ってから2年で一人暮らし始めるパターン結構多い` },
      ],
    },
    {
      tag: "수강/학점",
      user: "新入生",
      title: `履修登録とパソコン選び、MacとWindowsどっちが多い？`,
      content: `入学前にノートPC買おうとしてるんだけど、授業のソフトとかレポート作成で困らないのはどっち？`,
      replies: [
        { user: "工学部生", text: `理系なら無難にWindows推奨。Macだと演習ソフト動かない授業がたまにある` },
        { user: "文系2年", text: `文系ならMacBook Airでも全然問題ないよ。軽さ最優先で選ぶのが正解` },
        { user: "匿名", text: `生協PCは高いから家電量販店か公式学割で買った方がコスパいい` },
      ],
    },
    {
      tag: "일반",
      user: "3年",
      title: `テスト前の図書館って朝何時に行けば席空いてる？`,
      content: `昼前に行ったら毎回満席でカフェ難民になってるんだが、みんな何時から並んでるの？`,
      replies: [
        { user: "匿名", text: `9時半までに行けば電源付きの席も普通に空いてるよ` },
        { user: "4年", text: `空き教室とか学部のラウンジの方が意外と穴場だったりする` },
      ],
    },
    {
      tag: "일반",
      user: "匿名",
      title: `サークル入らないとやっぱり友達できにくい？`,
      content: `バイトと勉強メインにしたいんだけど、新歓だけでも行っといた方がいいかな`,
      replies: [
        { user: "2年", text: `1個だけでも緩めのサークル入っとくと過去問とか履修情報回ってくるから便利だよ` },
        { user: "匿名", text: `語学クラスとか実験班で普通に友達できるから無理に入らなくても大丈夫` },
      ],
    },
  ];

  return items.map((it, idx) => {
    const dt = makeRecentDate(rng);
    const times = makeCommentTimes(dt, it.replies.length, rng);
    return {
      id: `${u.slug}-jp-${idx + 1}`,
      user: it.user,
      badge: "",
      title: it.title,
      content: it.content,
      tag: it.tag,
      likes: randInt(2, 29, rng),
      comments: it.replies.length,
      commentList: it.replies.map((r, rIdx) => ({
        id: `${u.slug}-jp-${idx + 1}-c${rIdx + 1}`,
        user: r.user,
        text: r.text,
        createdAt: times[rIdx],
      })),
      createdAt: dt,
    };
  });
}

function generateEnglishGlobalPosts(ctx: GlobalContext): LoungePost[] {
  const { u, short, city, rival, m1, m2, rng } = ctx;
  const templates = [
    {
      tag: "입시/합격",
      user: pick(["throwaway_admit", "prefrosh26", "anon", "deciding_rn"], rng),
      title: `Torn between ${short} (${m1}) and ${rival} — need honest takes before deposit deadline`,
      content: `Got into both and financial aid is roughly within $3k/yr of each other.\nI care most about internship recruiting, class sizes, and whether students actually have a life outside studying. Any current ${short} students willing to share the unfiltered pros/cons?`,
      replies: [
        {
          user: pick(["junior_cs", "anon", "classof27"], rng),
          text: `If cost is basically the same, go wherever you felt better visiting (or whichever has the stronger alumni network in the city you want to work in). Prestige gap here is way smaller in the real world than on forums.`,
        },
        {
          user: pick(["grad_25", "sophomore"], rng),
          text: `${m1} workload here is definitely real during midterms, but profs are approachable if you actually show up to office hours.`,
        },
        {
          user: "anon",
          text: `Check the exact degree requirements and how hard it is to switch into ${m2} if you change your mind sophomore year.`,
        },
      ],
    },
    {
      tag: "생활/기숙사",
      user: pick(["incoming_freshman", "housing_q", "anon"], rng),
      title: `Freshman dorms at ${short} — which hall should I rank #1, and is off-campus in ${city} cheaper?`,
      content: `Filling out the housing preference form this week. Do most people stay on campus after year 1 or move off-campus around ${city}? Also how bad is the dining hall food honestly?`,
      replies: [
        {
          user: "sophomore",
          text: `Definitely live on campus year 1 just for making friends — moving off-campus makes way more sense sophomore/junior year once you have roommates lined up.`,
        },
        {
          user: "anon",
          text: `Dining hall is fine for the first two months and then everyone gets tired of it lol. Budget a bit extra for local spots near campus.`,
        },
      ],
    },
    {
      tag: "수강/학점",
      user: pick(["freshman_help", "anon", "eng_major"], rng),
      title: `MacBook vs Windows laptop for ${m1} / ${m2} at ${short}?`,
      content: `Buying a laptop before orientation. I prefer macOS for battery life, but I heard some intro ${m1} or lab courses require Windows-only software. Any issues with Mac?`,
      replies: [
        {
          user: "senior",
          text: `For CS/Econ/humanities MacBook Air is everywhere on campus. If you're doing CAD or heavy engineering labs, Windows saves you headaches.`,
        },
        {
          user: "anon",
          text: `Honestly either works — campus computer labs have all the licensed software anyway. Prioritize battery life and weight since you'll carry it all day.`,
        },
      ],
    },
    {
      tag: "일반",
      user: pick(["pre_recruiting", "anon", "classof26"], rng),
      title: `How is summer internship recruiting actually going at ${short} this year?`,
      content: `Market feels tough everywhere right now. Are career fairs actually worth going to or is everyone just cold-applying and networking with alumni on LinkedIn?`,
      replies: [
        {
          user: "alumni_25",
          text: `Career fairs are hit or miss, but cold-messaging ${short} alumni on LinkedIn has a way higher reply rate than you'd expect. Start in August/September, not spring.`,
        },
        {
          user: "junior",
          text: `Getting one research position or relevant club project sophomore year made a huge difference for my resume screen.`,
        },
      ],
    },
    {
      tag: "유학/장학",
      user: pick(["intl_applicant", "anon", "aid_question"], rng),
      title: `Anyone successfully appeal financial aid or get merit scholarships at ${short}?`,
      content: `Got a slightly better package from ${rival} and wondering if ${short}'s aid office actually matches peer offers if you email them politely with the letter.`,
      replies: [
        {
          user: "anon",
          text: `100% worth sending a polite, factual email with the competing offer attached. Worst case they say no, best case you save several thousand a year.`,
        },
        {
          user: "sophomore",
          text: `Also look into on-campus research/TA jobs after freshman year — they help a lot with rent and food.`,
        },
      ],
    },
    {
      tag: "질문",
      user: pick(["night_owl", "anon", "firstyear"], rng),
      title: `Best quiet study spots on campus when the main library is packed during finals?`,
      content: `Main library is impossible to find an outlet in after 11am during exam week. Drop your underrated buildings/lounges.`,
      replies: [
        {
          user: "senior",
          text: `Upper floors of department buildings after 5pm are dead silent and almost always have empty classrooms with whiteboards.`,
        },
        {
          user: "anon",
          text: `Not giving up my secret spot on a public board lol, just explore the older humanities buildings.`,
        },
      ],
    },
  ];

  const chosen = shuffle(templates, rng).slice(0, 5);
  return chosen.map((it, idx) => {
    const dt = makeRecentDate(rng);
    const times = makeCommentTimes(dt, it.replies.length, rng);
    return {
      id: `${u.slug}-gl-${idx + 1}`,
      user: it.user,
      badge: "",
      title: it.title,
      content: it.content,
      tag: it.tag,
      likes: randInt(2, 34, rng),
      comments: it.replies.length,
      commentList: it.replies.map((r, rIdx) => ({
        id: `${u.slug}-gl-${idx + 1}-c${rIdx + 1}`,
        user: r.user,
        text: r.text,
        createdAt: times[rIdx],
      })),
      createdAt: dt,
    };
  });
}

// ---------------------------------------------------------------------------
// Main runner
// ---------------------------------------------------------------------------
function main() {
  const filePath = path.join(process.cwd(), "data", "universities.json");
  const unis: UniRecord[] = JSON.parse(fs.readFileSync(filePath, "utf8"));

  const allKr = unis.filter((u) => u.region === "KR");
  const allJp = unis.filter((u) => u.countryCode === "JP");

  let krUpdated = 0;
  let globalUpdated = 0;
  let totalPosts = 0;
  let totalComments = 0;

  for (const u of unis) {
    const rng = createRng(`board-v2-${u.slug}`);

    if (u.region === "KR") {
      const school = getKrShortName(u);
      const city = getKrCity(u);
      const rival = getRival(u, allKr, rng);
      let rival2 = getRival(u, allKr, rng);
      if (rival2 === rival) rival2 = "타대";
      const { eng, biz, any1, any2 } = getSafeMajors(u);

      const ctx: KrContext = { u, school, city, rival, rival2, eng, biz, any1, any2, rng };
      const eligible = KR_TEMPLATES.filter((tpl) => !tpl.eligible || tpl.eligible(ctx));

      // Prioritize school-specific special templates first if eligible, then mix diverse general ones
      const special = eligible.filter((tpl) => Boolean(tpl.eligible));
      const general = shuffle(
        eligible.filter((tpl) => !tpl.eligible),
        rng
      );

      // Always include 1 vs/comparison or chuhap post near top, plus special, plus 7-8 varied campus posts (total 9-10)
      const selected = [...special.slice(0, 2), ...general.slice(0, 8 + Math.floor(rng() * 2))];
      const uniqueSelected = shuffle(selected, rng).slice(0, 10);

      const posts: LoungePost[] = uniqueSelected.map((tpl, idx) => {
        const built = tpl.build(ctx);
        const createdAt = makeRecentDate(rng);
        const times = makeCommentTimes(createdAt, built.replies.length, rng);
        const commentList: LoungeComment[] = built.replies.map((r, cIdx) => ({
          id: `${u.slug}-et-${tpl.key}-c${cIdx + 1}`,
          user: r.user,
          text: r.text,
          createdAt: times[cIdx],
        }));

        totalComments += commentList.length;
        return {
          id: `${u.slug}-et-${idx + 1}-${tpl.key}`,
          user: built.user,
          badge: built.badge,
          title: built.title,
          content: built.content,
          tag: tpl.tag,
          likes: randInt(1, 38, rng),
          comments: commentList.length,
          commentList,
          createdAt,
        };
      });

      // Sort newest first so the board looks active & fresh
      posts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      u.freePosts = posts;
      totalPosts += posts.length;
      krUpdated++;
    } else if (u.countryCode === "JP") {
      const posts = generateJapanesePosts(u, allJp, rng);
      posts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      u.freePosts = posts;
      totalPosts += posts.length;
      totalComments += posts.reduce((acc, p) => acc + p.commentList.length, 0);
      globalUpdated++;
    } else {
      const sameRegion = unis.filter(
        (x) =>
          x.slug !== u.slug &&
          x.region === u.region &&
          Math.abs((x.yieldRate ?? 55) - (u.yieldRate ?? 55)) <= 12
      );
      const rivalObj = sameRegion.length > 0 ? pick(sameRegion, rng) : null;
      const rival = rivalObj ? rivalObj.shortName || rivalObj.name.en : "a peer university";
      const { m1, m2 } = getGlobalMajors(u);
      const posts = generateEnglishGlobalPosts({
        u,
        short: u.shortName || u.name.en,
        city: u.city || u.country,
        rival,
        m1,
        m2,
        rng,
      });
      posts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      u.freePosts = posts;
      totalPosts += posts.length;
      totalComments += posts.reduce((acc, p) => acc + p.commentList.length, 0);
      globalUpdated++;
    }
  }

  fs.writeFileSync(filePath, JSON.stringify(unis, null, 2), "utf8");
  console.log(
    `✅ Regenerated natural boards for ${unis.length} universities (${krUpdated} KR + ${globalUpdated} Global): ${totalPosts} posts, ${totalComments} comments.`
  );
}

main();
