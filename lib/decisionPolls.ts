export type PollCategoryKey =
  | "all"
  | "kr_sky"
  | "ivy"
  | "hypsm"
  | "stem"
  | "uc"
  | "med"
  | "biz"
  | "scholarship"
  | "kr_vs_global"
  | "uk_eu"
  | "lac"
  | "ca_asia";

export interface PollOption {
  id: string;
  labelKo: string;
  labelEn: string;
  color: string;
  votes: number;
}

export interface PollComment {
  id: string;
  pollId: string;
  author: string;
  stanceId: string; // option.id or "neutral"
  text: string;
  likes: number;
  reports: number;
  hidden?: boolean;
  hasPassword?: boolean;
  passwordHash?: string;
  authorTokenHash?: string;
  createdAt: string;
}

export interface DecisionPoll {
  id: string;
  category: Exclude<PollCategoryKey, "all">;
  titleKo: string;
  titleEn: string;
  bodyKo: string;
  bodyEn: string;
  author: string;
  options: PollOption[];
  commentCount: number;
  daysLeft: number;
  closed?: boolean;
  relatedVsSlug?: string;
  isUserCreated?: boolean;
  hasPassword?: boolean;
  passwordHash?: string;
  authorTokenHash?: string;
  createdAt: string;
  seedComments?: Array<{
    author: string;
    stanceId: string;
    textKo: string;
    textEn: string;
    likes: number;
  }>;
}

export const POLL_CATEGORIES: Array<{
  key: PollCategoryKey;
  labelKo: string;
  labelEn: string;
}> = [
  { key: "all", labelKo: "전체", labelEn: "All" },
  { key: "kr_sky", labelKo: "SKY · 국내", labelEn: "Korea · SKY" },
  { key: "ivy", labelKo: "아이비리그", labelEn: "Ivy League" },
  { key: "hypsm", labelKo: "HYPSM", labelEn: "HYPSM" },
  { key: "stem", labelKo: "공대 · STEM", labelEn: "CS · STEM" },
  { key: "uc", labelKo: "UC 계열", labelEn: "UC System" },
  { key: "med", labelKo: "의대 · Pre-Med", labelEn: "Med · Pre-Med" },
  { key: "biz", labelKo: "경영 · 경제", labelEn: "Business · Econ" },
  { key: "scholarship", labelKo: "장학금 비교", labelEn: "Fin Aid" },
  { key: "kr_vs_global", labelKo: "국내 vs 해외", labelEn: "Korea vs Abroad" },
  { key: "uk_eu", labelKo: "영국 · 유럽", labelEn: "UK · Europe" },
  { key: "lac", labelKo: "리버럴아츠", labelEn: "Liberal Arts" },
  { key: "ca_asia", labelKo: "캐나다 · 아시아", labelEn: "Canada · Asia" },
];

export const SEED_DECISION_POLLS: DecisionPoll[] = [
  {
    id: "poll-hypsm-3way",
    category: "hypsm",
    relatedVsSlug: "harvard-vs-stanford",
    titleKo: "하버드·스탠포드·MIT 3관왕, 최종 등록 어디로...?",
    titleEn: "Harvard vs Stanford vs MIT — lucky enough to get all 3, where do I commit?",
    bodyKo: "전공은 CS + 경제 복수전공 생각 중이고 추후 창업이나 AI 리서치 쪽 관심 많아요. 장학금 조건은 세 곳 다 거의 동일합니다. 진심으로 어디가 제일 후회 없을까요?",
    bodyEn: "Planning CS + Econ with interest in AI research or startups. Net cost is basically identical across all three. Where would you commit?",
    author: "익명_2027",
    options: [
      { id: "opt-0", labelKo: "스탠포드", labelEn: "Stanford", color: "#8C1515", votes: 10710 },
      { id: "opt-1", labelKo: "하버드", labelEn: "Harvard", color: "#A51C30", votes: 7140 },
      { id: "opt-2", labelKo: "MIT", labelEn: "MIT", color: "#475569", votes: 3150 },
    ],
    commentCount: 482,
    daysLeft: 12,
    createdAt: "2026-12-18T10:00:00.000Z",
    seedComments: [
      {
        author: "실리콘밸리재직",
        stanceId: "opt-0",
        textKo: "AI + 창업이면 고민도 없이 스탠포드죠. 날씨 + 캠퍼스 옆 VC 생태계가 넘사입니다.",
        textEn: "For AI + startups, Stanford is a no-brainer. Weather + Sand Hill Road right next door.",
        likes: 64,
      },
      {
        author: "보스턴유학생",
        stanceId: "opt-1",
        textKo: "글로벌 네임밸류랑 경제·정치·리더십 인맥까지 넓게 보려면 하버드 추천합니다.",
        textEn: "Harvard gives you unmatched breadth across econ, policy, and global alumni network.",
        likes: 41,
      },
      {
        author: "중립지나가다",
        stanceId: "neutral",
        textKo: "셋 다 어디 가도 인생 피는 조합이라 4월 애드밋 데이 직접 가보고 분위기 맞는 데 가세요 ㄷㄷ",
        textEn: "Honestly can't lose with any of the three — visit all three in April and go with your gut.",
        likes: 88,
      },
    ],
  },
  {
    id: "poll-ucb-cmu-cs",
    category: "stem",
    titleKo: "UC 버클리 EECS vs CMU CS, 5월 1일 전에 정해야 해요",
    titleEn: "UC Berkeley EECS vs CMU SCS — need to decide before May 1st",
    bodyKo: "캘리포니아 거주라 버클리는 인스테이트 학비($16k), CMU는 풀페이($88k) 수준입니다. 순수 CS 깊이는 CMU가 끌리는데 학비 4년 2.8억 차이가 너무 고민돼요.",
    bodyEn: "In-state for Berkeley EECS (~$16k tuition) vs full-pay CMU SCS (~$88k/yr). Love CMU's tight-knit CS culture, but is it worth $280k+ more?",
    author: "eecs_throwaway",
    options: [
      { id: "opt-0", labelKo: "UC 버클리", labelEn: "UC Berkeley", color: "#1D4ED8", votes: 8320 },
      { id: "opt-1", labelKo: "CMU", labelEn: "CMU", color: "#B45309", votes: 4680 },
    ],
    commentCount: 317,
    daysLeft: 12,
    createdAt: "2026-12-18T09:30:00.000Z",
    seedComments: [
      {
        author: "베이지역개발자",
        stanceId: "opt-0",
        textKo: "인스테이트 EECS면 볼 것도 없이 버클리입니다. 그 2.8억 아껴서 나중에 대학원이나 시드머니 하세요.",
        textEn: "In-state EECS beats full-pay CMU every single day. Save that $280k.",
        likes: 92,
      },
      {
        author: "피츠버그졸업",
        stanceId: "opt-1",
        textKo: "집안 여유 충분하고 1학년부터 소수정예 CS 리서치 원하면 CMU 만족도 진짜 높습니다.",
        textEn: "If money truly isn't an issue, CMU SCS undergrad mentoring and cohort size are elite.",
        likes: 27,
      },
    ],
  },
  {
    id: "poll-mit-vs-state",
    category: "scholarship",
    titleKo: "MIT 붙었는데 부모님은 집 근처 주립대 가래요... 주립대 가도 될까요?",
    titleEn: "Got into MIT, but parents want me to stay at local state school... should I?",
    bodyKo: "주립대는 전액 장학금 + 집 통학 가능, MIT는 연 $35k 정도 부담해야 합니다. 대출 조금 받더라도 MIT 가는 게 맞을까요 아니면 빚 없이 주립대 갈까요?",
    bodyEn: "Local state school is full-ride living at home; MIT would cost ~$35k/yr with some loans. Worth taking modest loans for MIT?",
    author: "confused_senior",
    options: [
      { id: "opt-0", labelKo: "주립대", labelEn: "State School", color: "#2563EB", votes: 140 },
      { id: "opt-1", labelKo: "MIT", labelEn: "MIT", color: "#92400E", votes: 14860 },
    ],
    commentCount: 1024,
    daysLeft: 5,
    createdAt: "2026-12-18T08:00:00.000Z",
    seedComments: [
      {
        author: "현실조언",
        stanceId: "opt-1",
        textKo: "MIT는 연 $35k라도 인턴 한두 번 + 졸업 첫 연봉으로 1~2년 안에 다 갚습니다. 무조건 MIT 가세요.",
        textEn: "MIT ROI pays off $35k/yr in 1-2 years out of school. Do not turn down MIT.",
        likes: 215,
      },
    ],
  },
  {
    id: "poll-snu-med-vs-harvard",
    category: "kr_vs_global",
    relatedVsSlug: "snu-vs-harvard",
    titleKo: "서울대 의대 vs 하버드 학부, 꿈은 의사예요",
    titleEn: "Seoul National Univ. Medical School vs Harvard Undergrad (Pre-Med)",
    bodyKo: "이중국적 아니고 한국 국적입니다. 미국 의대(MD) 유학생 입학 바늘구멍인 건 아는데 하버드 간판도 포기하기 너무 아쉽네요. 의사 목표라면 어디가 현실적일까요?",
    bodyEn: "Korean citizen (non-US). Dream is to become a physician. Know US MD admissions for internationals are brutal, yet turning down Harvard feels surreal.",
    author: "예비본과",
    options: [
      { id: "opt-0", labelKo: "서울대 의대", labelEn: "SNU Med", color: "#1D4ED8", votes: 4325 },
      { id: "opt-1", labelKo: "하버드", labelEn: "Harvard", color: "#991B1B", votes: 2035 },
    ],
    commentCount: 211,
    daysLeft: 9,
    createdAt: "2026-12-18T07:00:00.000Z",
    seedComments: [
      {
        author: "현직레지던트",
        stanceId: "opt-0",
        textKo: "미국 영주권 없고 꿈이 '의사'라면 100% 설의입니다. 설의 나와서 USMLE 보고 미국 펠로우/교수 가는 루트가 훨씬 확실해요.",
        textEn: "Without a US green card, SNU Med -> USMLE is a 10x safer path to becoming a doctor.",
        likes: 77,
      },
      {
        author: "하버드동문",
        stanceId: "opt-1",
        textKo: "임상 의사 말고 바이오·MD/PhD·헬스케어 창업까지 열어둘 거면 하버드 경험이 인생 시야를 바꿉니다.",
        textEn: "If you're open to biotech/MD-PhD/research, Harvard opens global doors SNU can't.",
        likes: 34,
      },
    ],
  },
  {
    id: "poll-kaist-vs-gatech",
    category: "kr_vs_global",
    titleKo: "KAIST 전액 장학 vs 조지아텍 CS, 학비 차이가 너무 커요",
    titleEn: "KAIST Full Ride vs Georgia Tech CS — huge tuition gap",
    bodyKo: "카이스트는 국비 장학으로 학비 0원 + 병역특례 전문연 가능, 조지아텍은 4년 총 3억 가까이 듭니다. 미국 빅테크 취업을 최종 목표로 한다면 학부 어디가 나을까요?",
    bodyEn: "KAIST is $0 tuition (with Korean military research option) vs Georgia Tech CS (~$220k total). End goal is US Big Tech — which makes more sense?",
    author: "cs_global",
    options: [
      { id: "opt-0", labelKo: "KAIST", labelEn: "KAIST", color: "#2563EB", votes: 1973 },
      { id: "opt-1", labelKo: "조지아텍", labelEn: "Georgia Tech", color: "#B45309", votes: 2839 },
    ],
    commentCount: 156,
    daysLeft: 3,
    createdAt: "2026-12-17T22:00:00.000Z",
    seedComments: [
      {
        author: "미국석사출신",
        stanceId: "opt-0",
        textKo: "KAIST 학부 무료로 나오고 전문연 끝낸 뒤 조지아텍/CMU 석사(1.5년)로 미국 넘어오는 게 가성비 최강 루트예요.",
        textEn: "Free KAIST undergrad + US MS in CS later is the ultimate high-ROI route.",
        likes: 53,
      },
      {
        author: "애틀랜타졸업",
        stanceId: "opt-1",
        textKo: "집에서 3억 감당되면 학부 OPT로 바로 미국 빅테크 진입하는 게 4~5년 시간을 법니다.",
        textEn: "If family can afford it comfortably, Georgia Tech CS gives immediate US internships + OPT.",
        likes: 49,
      },
    ],
  },
  {
    id: "poll-lac-3way",
    category: "lac",
    titleKo: "리버럴아츠 3곳 합격, 어디가 제일 나을까요...?",
    titleEn: "Williams vs Amherst vs Swarthmore — which LAC wins?",
    bodyKo: "경제학 + 수학 전공 예정이고 졸업 후 월스트리트 IB나 로스쿨 진학 고민 중입니다. 소규모 튜토리얼 수업과 학점 따기 좋은 분위기 중 어디가 좋을까요?",
    bodyEn: "Econ + Math major eyeing Wall Street IB or Law School. Weighing Williams tutorials vs Amherst open curriculum vs Swarthmore.",
    author: "lac_admit",
    options: [
      { id: "opt-0", labelKo: "윌리엄스", labelEn: "Williams", color: "#6D28D9", votes: 1460 },
      { id: "opt-1", labelKo: "앰허스트", labelEn: "Amherst", color: "#2563EB", votes: 1212 },
      { id: "opt-2", labelKo: "스워스모어", labelEn: "Swarthmore", color: "#B45309", votes: 435 },
    ],
    commentCount: 88,
    daysLeft: 12,
    createdAt: "2026-12-17T18:00:00.000Z",
  },
  {
    id: "poll-wharton-vs-columbia",
    category: "biz",
    relatedVsSlug: "upenn-vs-columbia",
    titleKo: "유펜 와튼 vs 컬럼비아 경제, 목표는 투자은행이에요",
    titleEn: "UPenn Wharton vs Columbia Econ for Investment Banking",
    bodyKo: "뉴욕 맨해튼 한복판 캠퍼스 로망이 있어서 컬럼비아도 너무 끌리는데, IB 리크루팅만 보면 와튼이 압도적이라는 얘기가 많아서 마지막까지 고민 중입니다.",
    bodyEn: "Love NYC and Columbia's Core, but everyone says Wharton dominates IB recruiting. Help me choose!",
    author: "ib_hopeful",
    options: [
      { id: "opt-0", labelKo: "와튼", labelEn: "Wharton", color: "#1D4ED8", votes: 6437 },
      { id: "opt-1", labelKo: "컬럼비아", labelEn: "Columbia", color: "#92400E", votes: 2503 },
    ],
    commentCount: 264,
    daysLeft: 12,
    createdAt: "2026-12-17T15:00:00.000Z",
  },
  {
    id: "poll-duke-nu-rice-premed",
    category: "med",
    titleKo: "듀크·노스웨스턴·라이스, Pre-Med 하기 좋은 곳은...?",
    titleEn: "Duke vs Northwestern vs Rice — best school for Pre-Med?",
    bodyKo: "의대 진학률, 학점 방어(GPA), 캠퍼스 내 대학병원 임상 봉사 접근성 3가지만 놓고 보면 어디가 가장 유리할까요?",
    bodyEn: "Comparing GPA protection, on-campus hospital clinical access, and med school placement.",
    author: "premed_2030",
    options: [
      { id: "opt-0", labelKo: "듀크", labelEn: "Duke", color: "#1D4ED8", votes: 3140 },
      { id: "opt-1", labelKo: "노스웨스턴", labelEn: "Northwestern", color: "#7C3AED", votes: 1308 },
      { id: "opt-2", labelKo: "라이스", labelEn: "Rice", color: "#059669", votes: 785 },
    ],
    commentCount: 173,
    daysLeft: 7,
    createdAt: "2026-12-17T12:00:00.000Z",
  },
  {
    id: "poll-oxford-ppe-vs-yale",
    category: "uk_eu",
    relatedVsSlug: "oxford-vs-yale",
    titleKo: "옥스퍼드 PPE vs 예일, 둘 다 꿈의 학교예요",
    titleEn: "Oxford PPE vs Yale — both are dream offers",
    bodyKo: "옥스퍼드는 3년 졸업에 학비도 훨씬 저렴하고 PPE 브랜드가 막강한데, 예일은 4년 리버럴아츠 자유도와 미국 취업·인맥이 너무 탐납니다.",
    bodyEn: "Oxford PPE is 3 years & cheaper with iconic prestige; Yale gives 4-year flexibility and US career network.",
    author: "transatlantic",
    options: [
      { id: "opt-0", labelKo: "옥스퍼드", labelEn: "Oxford", color: "#1D4ED8", votes: 3411 },
      { id: "opt-1", labelKo: "예일", labelEn: "Yale", color: "#B45309", votes: 4004 },
    ],
    commentCount: 302,
    daysLeft: 12,
    createdAt: "2026-12-17T09:00:00.000Z",
  },
  {
    id: "poll-snu-cs-vs-local-med",
    category: "kr_sky",
    titleKo: "서울대 컴퓨터공학부 vs 지방 국립대 의예과, 진짜 마지막 고민",
    titleEn: "SNU Computer Science vs Korean National Medical School",
    bodyKo: "코딩·AI 연구도 정말 좋아하는데 주변 어른들은 다 안정성 때문에 의대 가라고 하시네요. 2027년 기준 솔직히 어디 추천하시나요?",
    bodyEn: "Genuinely love CS/AI research, while family strongly pushes for medical school job security. Honest vote?",
    author: "수능만점도전",
    options: [
      { id: "opt-0", labelKo: "지방 국립 의대", labelEn: "Medical School", color: "#059669", votes: 5420 },
      { id: "opt-1", labelKo: "서울대 컴공", labelEn: "SNU CS", color: "#1D4ED8", votes: 2980 },
    ],
    commentCount: 419,
    daysLeft: 4,
    createdAt: "2026-12-18T11:30:00.000Z",
  },
  {
    id: "poll-yonsei-vs-korea-biz",
    category: "kr_sky",
    relatedVsSlug: "yonsei-vs-korea",
    titleKo: "연세대 경영 vs 고려대 경영, 통학은 안암이 20분 더 가까워요",
    titleEn: "Yonsei Business vs Korea Univ. Business (KU is 20m closer)",
    bodyKo: "둘 다 최초합 받았습니다! CPA + 컨설팅 관심 있고 신촌 분위기도 좋은데 안암이 집에서 20분 더 가까워서 미치겠네요. 어디 가야 후회 없을까요?",
    bodyEn: "Admitted to both SKY business programs. Eyeing CPA/consulting; KU is 20 min shorter commute, Yonsei Sinchon vibe is tempting.",
    author: "연고동시합격",
    options: [
      { id: "opt-0", labelKo: "연세대 경영", labelEn: "Yonsei Biz", color: "#1D4ED8", votes: 3290 },
      { id: "opt-1", labelKo: "고려대 경영", labelEn: "Korea Univ. Biz", color: "#991B1B", votes: 2710 },
    ],
    commentCount: 289,
    daysLeft: 6,
    createdAt: "2026-12-18T06:00:00.000Z",
  },
  {
    id: "poll-skku-semi-vs-yonsei-eng",
    category: "kr_sky",
    titleKo: "성균관대 반도체시스템(삼성 계약·전액장학) vs 연세대 전기전자",
    titleEn: "SKKU Semiconductor (Samsung Guaranteed + Full Ride) vs Yonsei EE",
    bodyKo: "성대 반도체는 삼성전자 입사 보장 + 2년 전액 장학금이고, 연대 전전은 신촌 캠퍼스 + SKY 간판에 나중에 로스쿨/대학원 등 선택지가 넓어서 고민됩니다.",
    bodyEn: "SKKU offers Samsung job guarantee + tuition scholarship; Yonsei EE offers SKY brand + broader grad/law flexibility.",
    author: "이과수시6장",
    options: [
      { id: "opt-0", labelKo: "연세대 전전", labelEn: "Yonsei EE", color: "#1D4ED8", votes: 2340 },
      { id: "opt-1", labelKo: "성대 반도체", labelEn: "SKKU Semi", color: "#059669", votes: 1860 },
    ],
    commentCount: 194,
    daysLeft: 8,
    createdAt: "2026-12-17T04:00:00.000Z",
  },
  {
    id: "poll-ucla-vs-ucb-econ",
    category: "uc",
    relatedVsSlug: "ucla-vs-uc-berkeley",
    titleKo: "UCLA Biz-Econ vs UC 버클리 Econ, 학점·생활 만족도 기준",
    titleEn: "UCLA Biz-Econ vs UC Berkeley Econ — GPA & lifestyle?",
    bodyKo: "둘 다 인스테이트 합격했습니다. 버클리 Haas 편입/진입 경쟁이 빡세다는 얘기가 많아서 UCLA에서 즐겁게 다니며 학점 챙길지 고민 중이에요.",
    bodyEn: "In-state for both. Worried about Berkeley grade deflation vs UCLA's food, dorms, and campus happiness.",
    author: "cali_bear_bruin",
    options: [
      { id: "opt-0", labelKo: "UCLA", labelEn: "UCLA", color: "#2563EB", votes: 2680 },
      { id: "opt-1", labelKo: "UC 버클리", labelEn: "UC Berkeley", color: "#B45309", votes: 2420 },
    ],
    commentCount: 145,
    daysLeft: 10,
    createdAt: "2026-12-16T19:00:00.000Z",
  },
  {
    id: "poll-cornell-vs-nyu-stern",
    category: "ivy",
    titleKo: "코넬 Dyson vs NYU Stern, 금융권 취업 어디가 더 세나요?",
    titleEn: "Cornell Dyson vs NYU Stern for Wall Street Finance",
    bodyKo: "아이비리그 타이틀의 코넬 vs 월스트리트 지하철 15분 거리의 NYU 스턴. 인턴십 기회와 네트워킹 기준으로 골라주세요!",
    bodyEn: "Ivy League prestige at Cornell Dyson vs being 15 minutes from Wall Street at NYU Stern.",
    author: "finance_2030",
    options: [
      { id: "opt-0", labelKo: "NYU Stern", labelEn: "NYU Stern", color: "#6D28D9", votes: 2190 },
      { id: "opt-1", labelKo: "코넬 Dyson", labelEn: "Cornell Dyson", color: "#B91C1C", votes: 1910 },
    ],
    commentCount: 132,
    daysLeft: 11,
    createdAt: "2026-12-16T14:00:00.000Z",
  },
  {
    id: "poll-utokyo-vs-kyoto",
    category: "ca_asia",
    relatedVsSlug: "utokyo-vs-kyoto",
    titleKo: "도쿄대 이과1류 vs 교토대 공학부, 자유로운 학풍 vs 도쿄 커리어",
    titleEn: "UTokyo Science I vs Kyoto Univ. Engineering",
    bodyKo: "연구 자체는 교토대의 자유로운 분위기가 너무 끌리는데, 취업·외국계 컨설팅·스타트업 접근성은 역시 도쿄가 압도적이라 고민됩니다.",
    bodyEn: "Drawn to Kyoto's free academic spirit for research, but Tokyo's recruiting & startup ecosystem is massive.",
    author: "jp_stem_2027",
    options: [
      { id: "opt-0", labelKo: "도쿄대", labelEn: "UTokyo", color: "#1D4ED8", votes: 2890 },
      { id: "opt-1", labelKo: "교토대", labelEn: "Kyoto Univ.", color: "#92400E", votes: 1410 },
    ],
    commentCount: 97,
    daysLeft: 14,
    createdAt: "2026-12-16T10:00:00.000Z",
  },
  {
    id: "poll-utoronto-vs-nus",
    category: "ca_asia",
    titleKo: "토론토대 CS vs 싱가포르국립대(NUS) CS (장학금 포함)",
    titleEn: "U of Toronto CS vs NUS CS (with Tuition Grant)",
    bodyKo: "NUS는 학비 보조금 조건(졸업 후 싱가포르 3년 근무)이 있고, 토론토대는 북미 빅테크 이동이 편한 대신 1학년 POSt 컷 경쟁이 걱정됩니다.",
    bodyEn: "NUS comes with a tuition grant (3-yr SG work bond); UofT gives North America tech access.",
    author: "global_cs",
    options: [
      { id: "opt-0", labelKo: "NUS (싱가포르)", labelEn: "NUS", color: "#B45309", votes: 1740 },
      { id: "opt-1", labelKo: "토론토대", labelEn: "U of Toronto", color: "#1D4ED8", votes: 1460 },
    ],
    commentCount: 112,
    daysLeft: 9,
    createdAt: "2026-12-15T20:00:00.000Z",
  },
  {
    id: "poll-sogang-skku-hanyang",
    category: "kr_sky",
    titleKo: "서강대 경영 · 성균관대 글로벌경영 · 한양대 파이낸스경영 3관왕",
    titleEn: "Sogang Biz vs SKKU Global Biz vs Hanyang Finance",
    bodyKo: "수시로 서성한 상경계 다 붙었습니다! 학비 지원은 비슷하고 집은 강남 쪽이라 통학은 셋 다 비슷해요. 선배님들 솔직 투표 부탁드려요!",
    bodyEn: "Admitted to all three top Seoul private business programs with similar commute from Gangnam.",
    author: "서성한3관왕",
    options: [
      { id: "opt-0", labelKo: "성균관대 글경", labelEn: "SKKU Global Biz", color: "#059669", votes: 1980 },
      { id: "opt-1", labelKo: "서강대 경영", labelEn: "Sogang Biz", color: "#B91C1C", votes: 1420 },
      { id: "opt-2", labelKo: "한양대 파경", labelEn: "Hanyang Finance", color: "#1D4ED8", votes: 1150 },
    ],
    commentCount: 184,
    daysLeft: 6,
    createdAt: "2026-12-15T15:00:00.000Z",
  },
  {
    id: "poll-imperial-vs-ucl-lse",
    category: "uk_eu",
    titleKo: "런던 3파전: Imperial · LSE · UCL 동시합격 (경제/핀테크)",
    titleEn: "London 3-Way: Imperial vs LSE vs UCL for Finance & Quant",
    bodyKo: "영국 UCAS 3곳 다 오퍼 받았습니다. 퀀트/핀테크 쪽이면 Imperial, 정통 IB/경제면 LSE라는 말이 많아서 고민 중이에요.",
    bodyEn: "Holding UCAS offers from Imperial, LSE, and UCL. Torn between quant/fintech vs classic IB.",
    author: "ucas_london",
    options: [
      { id: "opt-0", labelKo: "LSE", labelEn: "LSE", color: "#B91C1C", votes: 2120 },
      { id: "opt-1", labelKo: "Imperial", labelEn: "Imperial", color: "#1D4ED8", votes: 1890 },
      { id: "opt-2", labelKo: "UCL", labelEn: "UCL", color: "#475569", votes: 690 },
    ],
    commentCount: 121,
    daysLeft: 13,
    createdAt: "2026-12-15T11:00:00.000Z",
  },
];
