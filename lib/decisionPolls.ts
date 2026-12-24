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
  textEn?: string;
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
      { id: "opt-0", labelKo: "스탠포드", labelEn: "Stanford", color: "#8C1515", votes: 176 },
      { id: "opt-1", labelKo: "하버드", labelEn: "Harvard", color: "#A51C30", votes: 118 },
      { id: "opt-2", labelKo: "MIT", labelEn: "MIT", color: "#475569", votes: 53 },
    ],
    commentCount: 3,
    daysLeft: 12,
    createdAt: "2026-12-18T10:00:00.000Z",
    seedComments: [
      {
        author: "실리콘밸리재직",
        stanceId: "opt-0",
        textKo: "AI + 창업이면 고민도 없이 스탠포드죠. 날씨 + 캠퍼스 옆 VC 생태계가 넘사입니다.",
        textEn: "For AI + startups, Stanford is a no-brainer. Weather + Sand Hill Road right next door.",
        likes: 14,
      },
      {
        author: "보스턴유학생",
        stanceId: "opt-1",
        textKo: "글로벌 네임밸류랑 경제·정치·리더십 인맥까지 넓게 보려면 하버드 추천합니다.",
        textEn: "Harvard gives you unmatched breadth across econ, policy, and global alumni network.",
        likes: 8,
      },
      {
        author: "중립지나가다",
        stanceId: "neutral",
        textKo: "셋 다 어디 가도 인생 피는 조합이라 4월 애드밋 데이 직접 가보고 분위기 맞는 데 가세요 ㄷㄷ",
        textEn: "Honestly can't lose with any of the three — visit all three in April and go with your gut.",
        likes: 19,
      },
    ],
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
      { id: "opt-0", labelKo: "지방 국립 의대", labelEn: "Medical School", color: "#059669", votes: 189 },
      { id: "opt-1", labelKo: "서울대 컴공", labelEn: "SNU CS", color: "#1D4ED8", votes: 105 },
    ],
    commentCount: 3,
    daysLeft: 4,
    createdAt: "2026-12-18T11:30:00.000Z",
    seedComments: [
      {
        author: "공대졸업직장인",
        stanceId: "opt-0",
        textKo: "개발이 미치도록 좋아서 밤새 코딩하는 타입 아니면 현실적으로 면허 있는 의대가 훨씬 안정적입니다.",
        textEn: "Unless you truly live and breathe software/AI research, an MD license offers unmatched stability.",
        likes: 16,
      },
      {
        author: "관악컴공",
        stanceId: "opt-1",
        textKo: "AI 시대엔 설컴 나와서 해외 박사·빅테크 가는 상방도 엄청 커요. 본인이 진짜 좋아하는 쪽 가세요.",
        textEn: "SNU CS -> global PhD / Big Tech ceiling is massive right now if you genuinely love AI.",
        likes: 11,
      },
      {
        author: "학부모고민",
        stanceId: "neutral",
        textKo: "부모 입장에선 의대가 마음 놓이긴 하는데, 적성 안 맞아서 본과 때 힘들어하는 경우도 봐서 신중해야죠.",
        textEn: "As a parent med feels safer, though med school is rough if your heart isn't in it.",
        likes: 7,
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
      { id: "opt-0", labelKo: "주립대", labelEn: "State School", color: "#2563EB", votes: 8 },
      { id: "opt-1", labelKo: "MIT", labelEn: "MIT", color: "#92400E", votes: 260 },
    ],
    commentCount: 2,
    daysLeft: 5,
    createdAt: "2026-12-18T08:00:00.000Z",
    seedComments: [
      {
        author: "현실조언",
        stanceId: "opt-1",
        textKo: "MIT는 연 $35k라도 인턴 한두 번 + 졸업 첫 연봉으로 1~2년 안에 다 갚습니다. 무조건 MIT 가세요.",
        textEn: "MIT ROI pays off $35k/yr in 1-2 years out of school. Do not turn down MIT.",
        likes: 22,
      },
      {
        author: "재정담당",
        stanceId: "opt-1",
        textKo: "일단 MIT 파이낸셜 에이드 오피스에 타교 장학 오퍼 보내서 재협상(appeal) 한 번 더 넣어보세요!",
        textEn: "Definitely submit a fin aid appeal to MIT first — they sometimes match or lower net cost.",
        likes: 9,
      },
    ],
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
      { id: "opt-0", labelKo: "연세대 경영", labelEn: "Yonsei Biz", color: "#1D4ED8", votes: 132 },
      { id: "opt-1", labelKo: "고려대 경영", labelEn: "Korea Univ. Biz", color: "#991B1B", votes: 109 },
    ],
    commentCount: 3,
    daysLeft: 6,
    createdAt: "2026-12-18T06:00:00.000Z",
    seedComments: [
      {
        author: "통학러",
        stanceId: "opt-1",
        textKo: "왕복 40분 차이면 4년 동안 엄청 큽니다. 게다가 연대는 1학년 송도 캠퍼스도 고려해야 해서 고경 추천요.",
        textEn: "40 minutes/day over 4 years is huge, plus Yonsei freshman year is in Songdo.",
        likes: 13,
      },
      {
        author: "신촌경영",
        stanceId: "opt-0",
        textKo: "송도 1년 기숙사 생활 의외로 친구 사귀기 최고고, 신촌 상권이랑 자유로운 학풍 좋아하면 연경 만족도 높아요.",
        textEn: "Songdo freshman dorm year builds tight friendships, and Sinchon vibe is hard to beat.",
        likes: 10,
      },
      {
        author: "회계사준비생",
        stanceId: "neutral",
        textKo: "CPA나 MBB 컨설팅 아웃풋은 둘 다 최상위라 진짜 통학 vs 송도 기숙사 취향 차이로 고르시면 됩니다.",
        textEn: "CPA & MBB outcomes are virtually tied — purely commute vs campus culture.",
        likes: 6,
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
      { id: "opt-0", labelKo: "UC 버클리", labelEn: "UC Berkeley", color: "#1D4ED8", votes: 137 },
      { id: "opt-1", labelKo: "CMU", labelEn: "CMU", color: "#B45309", votes: 77 },
    ],
    commentCount: 2,
    daysLeft: 12,
    createdAt: "2026-12-18T09:30:00.000Z",
    seedComments: [
      {
        author: "베이지역개발자",
        stanceId: "opt-0",
        textKo: "인스테이트 EECS면 볼 것도 없이 버클리입니다. 그 2.8억 아껴서 나중에 대학원이나 시드머니 하세요.",
        textEn: "In-state EECS beats full-pay CMU every single day. Save that $280k.",
        likes: 15,
      },
      {
        author: "피츠버그졸업",
        stanceId: "opt-1",
        textKo: "집안 여유 충분하고 1학년부터 소수정예 CS 리서치 원하면 CMU 만족도 진짜 높습니다.",
        textEn: "If money truly isn't an issue, CMU SCS undergrad mentoring and cohort size are elite.",
        likes: 6,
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
      { id: "opt-0", labelKo: "서울대 의대", labelEn: "SNU Med", color: "#1D4ED8", votes: 128 },
      { id: "opt-1", labelKo: "하버드", labelEn: "Harvard", color: "#991B1B", votes: 61 },
    ],
    commentCount: 2,
    daysLeft: 9,
    createdAt: "2026-12-18T07:00:00.000Z",
    seedComments: [
      {
        author: "현직레지던트",
        stanceId: "opt-0",
        textKo: "미국 영주권 없고 꿈이 '의사'라면 100% 설의입니다. 설의 나와서 USMLE 보고 미국 펠로우/교수 가는 루트가 훨씬 확실해요.",
        textEn: "Without a US green card, SNU Med -> USMLE is a 10x safer path to becoming a doctor.",
        likes: 17,
      },
      {
        author: "하버드동문",
        stanceId: "opt-1",
        textKo: "임상 의사 말고 바이오·MD/PhD·헬스케어 창업까지 열어둘 거면 하버드 경험이 인생 시야를 바꿉니다.",
        textEn: "If you're open to biotech/MD-PhD/research, Harvard opens global doors SNU can't.",
        likes: 9,
      },
    ],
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
      { id: "opt-0", labelKo: "와튼", labelEn: "Wharton", color: "#1D4ED8", votes: 126 },
      { id: "opt-1", labelKo: "컬럼비아", labelEn: "Columbia", color: "#92400E", votes: 50 },
    ],
    commentCount: 2,
    daysLeft: 12,
    createdAt: "2026-12-17T15:00:00.000Z",
    seedComments: [
      {
        author: "월가애널리스트",
        stanceId: "opt-0",
        textKo: "IB/PE 목표가 확실하면 와튼이 리크루팅 파이프라인 자체가 다릅니다. 필리에서 뉴욕 기차로 1시간 반이라 커피챗도 전혀 문제없어요.",
        textEn: "For IB/PE, Wharton's recruiting pipeline is unmatched, and Philly is an easy Amtrak ride to NYC.",
        likes: 11,
      },
      {
        author: "모닝사이드",
        stanceId: "opt-1",
        textKo: "금융 외에 인문교양 코어 커리큘럼이랑 뉴욕 라이프 자체를 누리고 싶으면 컬럼비아도 리크루팅 충분히 탑티어입니다.",
        textEn: "Columbia still places heavily on Wall Street if you want NYC life and the Core.",
        likes: 5,
      },
    ],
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
      { id: "opt-0", labelKo: "연세대 전전", labelEn: "Yonsei EE", color: "#1D4ED8", votes: 91 },
      { id: "opt-1", labelKo: "성대 반도체", labelEn: "SKKU Semi", color: "#059669", votes: 73 },
    ],
    commentCount: 2,
    daysLeft: 8,
    createdAt: "2026-12-17T04:00:00.000Z",
    seedComments: [
      {
        author: "연전졸업생",
        stanceId: "opt-0",
        textKo: "연대 전전 나와도 삼성·하이닉스는 대부분 잘 가고, 4년 동안 생각이 바뀌어서 로스쿨·변리사·해외유학 갈 때도 훨씬 유리합니다.",
        textEn: "Yonsei EE keeps every door open (grad school, patent law, Big Tech) while still placing easily at Samsung.",
        likes: 10,
      },
      {
        author: "율전반도체",
        stanceId: "opt-1",
        textKo: "취업 스트레스 없이 장학금 받고 바로 대기업 입사 보장되는 심리적 안정감이 생각보다 큽니다.",
        textEn: "Zero recruiting stress plus tuition scholarship is hugely underrated.",
        likes: 8,
      },
    ],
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
      { id: "opt-0", labelKo: "옥스퍼드", labelEn: "Oxford", color: "#1D4ED8", votes: 73 },
      { id: "opt-1", labelKo: "예일", labelEn: "Yale", color: "#B45309", votes: 85 },
    ],
    commentCount: 2,
    daysLeft: 12,
    createdAt: "2026-12-17T09:00:00.000Z",
    seedComments: [
      {
        author: "뉴헤이븐",
        stanceId: "opt-1",
        textKo: "졸업 후 미국 취업이나 로스쿨 생각 있으면 무조건 예일이 유리해요. 1학년 때 전공 탐색 여유도 크고요.",
        textEn: "If you want to work in the US or go to US law school, Yale is the clear play.",
        likes: 8,
      },
      {
        author: "런던금융권",
        stanceId: "opt-0",
        textKo: "유럽·영국·국제기구 쪽 커리어 + 3년 빠른 졸업 생각하면 옥스퍼드 PPE만큼 확실한 카드가 없습니다.",
        textEn: "For UK/Europe careers and graduating a year earlier, Oxford PPE is iconic.",
        likes: 6,
      },
    ],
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
      { id: "opt-0", labelKo: "성균관대 글경", labelEn: "SKKU Global Biz", color: "#059669", votes: 63 },
      { id: "opt-1", labelKo: "서강대 경영", labelEn: "Sogang Biz", color: "#B91C1C", votes: 46 },
      { id: "opt-2", labelKo: "한양대 파경", labelEn: "Hanyang Finance", color: "#1D4ED8", votes: 34 },
    ],
    commentCount: 2,
    daysLeft: 6,
    createdAt: "2026-12-15T15:00:00.000Z",
    seedComments: [
      {
        author: "명륜동",
        stanceId: "opt-0",
        textKo: "글경은 영어강의·복수학위 트랙 잘 돼 있고 자교 로스쿨 규모도 커서 상경계 선호도가 제일 높아요.",
        textEn: "SKKU Global Biz has great English-track & law school synergy.",
        likes: 9,
      },
      {
        author: "신촌러",
        stanceId: "opt-1",
        textKo: "금융권·CPA 학풍이랑 다전공 자유도 보면 서강대 경영도 절대 안 밀립니다.",
        textEn: "Sogang Biz is super strong for CPA/finance and double-major flexibility.",
        likes: 5,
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
      { id: "opt-0", labelKo: "KAIST", labelEn: "KAIST", color: "#2563EB", votes: 59 },
      { id: "opt-1", labelKo: "조지아텍", labelEn: "Georgia Tech", color: "#B45309", votes: 84 },
    ],
    commentCount: 2,
    daysLeft: 3,
    createdAt: "2026-12-17T22:00:00.000Z",
    seedComments: [
      {
        author: "미국석사출신",
        stanceId: "opt-0",
        textKo: "KAIST 학부 무료로 나오고 전문연 끝낸 뒤 조지아텍/CMU 석사(1.5년)로 미국 넘어오는 게 가성비 최강 루트예요.",
        textEn: "Free KAIST undergrad + US MS in CS later is the ultimate high-ROI route.",
        likes: 11,
      },
      {
        author: "애틀랜타졸업",
        stanceId: "opt-1",
        textKo: "집에서 3억 감당되면 학부 OPT로 바로 미국 빅테크 진입하는 게 4~5년 시간을 법니다.",
        textEn: "If family can afford it comfortably, Georgia Tech CS gives immediate US internships + OPT.",
        likes: 9,
      },
    ],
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
      { id: "opt-0", labelKo: "듀크", labelEn: "Duke", color: "#1D4ED8", votes: 76 },
      { id: "opt-1", labelKo: "노스웨스턴", labelEn: "Northwestern", color: "#7C3AED", votes: 32 },
      { id: "opt-2", labelKo: "라이스", labelEn: "Rice", color: "#059669", votes: 21 },
    ],
    commentCount: 2,
    daysLeft: 7,
    createdAt: "2026-12-17T12:00:00.000Z",
    seedComments: [
      {
        author: "더럼재학",
        stanceId: "opt-0",
        textKo: "듀크는 캠퍼스 바로 옆이 듀크 병원이라 1학년 때부터 리서치·쉐도잉 잡기 진짜 편해요.",
        textEn: "Duke Hospital is literally across the street — super easy to land clinical research early.",
        likes: 7,
      },
      {
        author: "휴스턴프리메드",
        stanceId: "opt-2",
        textKo: "라이스 바로 건너편이 세계 최대 텍사스 메디컬 센터라 임상 기회는 라이스도 미쳤습니다.",
        textEn: "Rice sits right across from Texas Medical Center — unbeatable clinical opportunities.",
        likes: 5,
      },
    ],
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
      { id: "opt-0", labelKo: "UCLA", labelEn: "UCLA", color: "#2563EB", votes: 64 },
      { id: "opt-1", labelKo: "UC 버클리", labelEn: "UC Berkeley", color: "#B45309", votes: 54 },
    ],
    commentCount: 2,
    daysLeft: 10,
    createdAt: "2026-12-16T19:00:00.000Z",
    seedComments: [
      {
        author: "웨스트우드",
        stanceId: "opt-0",
        textKo: "학식·기숙사·치안·캠퍼스 행복도 다 따지면 UCLA가 압도적입니다. LA 인턴 기회도 좋아요.",
        textEn: "Food, dorms, safety, and overall happiness easily go to UCLA.",
        likes: 8,
      },
      {
        author: "골든베어",
        stanceId: "opt-1",
        textKo: "경제·금융·테크 리크루팅 네임밸류는 역시 버클리가 한 수 위라 힘든 만큼 아웃풋은 확실해요.",
        textEn: "Berkeley econ & Bay Area recruiting brand still carries extra weight.",
        likes: 5,
      },
    ],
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
      { id: "opt-0", labelKo: "도쿄대", labelEn: "UTokyo", color: "#1D4ED8", votes: 71 },
      { id: "opt-1", labelKo: "교토대", labelEn: "Kyoto Univ.", color: "#92400E", votes: 33 },
    ],
    commentCount: 2,
    daysLeft: 14,
    createdAt: "2026-12-16T10:00:00.000Z",
    seedComments: [
      {
        author: "도쿄취준",
        stanceId: "opt-0",
        textKo: "외국계 컨설팅·금융·IT 인턴 노리면 도쿄 거주 메리트가 너무 커서 도쿄대 추천합니다.",
        textEn: "Being right in Tokyo makes internships and recruiting 10x easier.",
        likes: 6,
      },
      {
        author: "간사이연구실",
        stanceId: "opt-1",
        textKo: "석박사 연구 몰입하고 싶으면 교토대만의 자유로운 분위기가 진짜 최고예요.",
        textEn: "For pure research freedom and grad school prep, Kyoto is amazing.",
        likes: 4,
      },
    ],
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
      { id: "opt-0", labelKo: "LSE", labelEn: "LSE", color: "#B91C1C", votes: 43 },
      { id: "opt-1", labelKo: "Imperial", labelEn: "Imperial", color: "#1D4ED8", votes: 38 },
      { id: "opt-2", labelKo: "UCL", labelEn: "UCL", color: "#475569", votes: 15 },
    ],
    commentCount: 2,
    daysLeft: 13,
    createdAt: "2026-12-15T11:00:00.000Z",
    seedComments: [
      {
        author: "시티오브런던",
        stanceId: "opt-0",
        textKo: "런던 IB·컨설팅 타깃은 LSE가 단연 원톱입니다. 스프링위크 합격률부터 달라요.",
        textEn: "For London IB Spring Weeks and finance recruiting, LSE is #1.",
        likes: 6,
      },
      {
        author: "사우스켄싱턴",
        stanceId: "opt-1",
        textKo: "수학·코딩 섞인 퀀트/핀테크 쪽이면 임페리얼 커리큘럼이 훨씬 탄탄합니다.",
        textEn: "If you lean quant/fintech/CS, Imperial's technical rigor wins.",
        likes: 5,
      },
    ],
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
      { id: "opt-0", labelKo: "NYU Stern", labelEn: "NYU Stern", color: "#6D28D9", votes: 48 },
      { id: "opt-1", labelKo: "코넬 Dyson", labelEn: "Cornell Dyson", color: "#B91C1C", votes: 41 },
    ],
    commentCount: 2,
    daysLeft: 11,
    createdAt: "2026-12-16T14:00:00.000Z",
    seedComments: [
      {
        author: "맨해튼인턴",
        stanceId: "opt-0",
        textKo: "학기 중에도 오프사이클 인턴이랑 커피챗 다닐 수 있는 스턴 입지가 금융권에선 진짜 깡패입니다.",
        textEn: "Doing school-year internships and in-person coffee chats from Stern is a huge edge.",
        likes: 7,
      },
      {
        author: "이타카캠퍼스",
        stanceId: "opt-1",
        textKo: "다이슨은 정원이 적어서 동문 밀착도가 높고 아이비리그 정통 캠퍼스 라이프도 누릴 수 있어요.",
        textEn: "Dyson's tiny cohort + Ivy brand + real campus life is awesome.",
        likes: 4,
      },
    ],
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
      { id: "opt-0", labelKo: "NUS (싱가포르)", labelEn: "NUS", color: "#B45309", votes: 42 },
      { id: "opt-1", labelKo: "토론토대", labelEn: "U of Toronto", color: "#1D4ED8", votes: 35 },
    ],
    commentCount: 2,
    daysLeft: 9,
    createdAt: "2026-12-15T20:00:00.000Z",
    seedComments: [
      {
        author: "싱가포르개발자",
        stanceId: "opt-0",
        textKo: "학비 보조금 + 졸업 후 싱가포르 빅테크(구글/메타 APAC) 연봉이랑 세율 생각하면 NUS 가성비 미쳤어요.",
        textEn: "Low taxes + APAC Big Tech hub + tuition grant make NUS super high ROI.",
        likes: 5,
      },
      {
        author: "북미유학",
        stanceId: "opt-1",
        textKo: "최종 목표가 미국·캐나다 북미 취업이면 토론토대가 확실히 루트가 넓습니다.",
        textEn: "If North America is the end goal, UofT opens way more doors.",
        likes: 4,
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
      { id: "opt-0", labelKo: "윌리엄스", labelEn: "Williams", color: "#6D28D9", votes: 31 },
      { id: "opt-1", labelKo: "앰허스트", labelEn: "Amherst", color: "#2563EB", votes: 25 },
      { id: "opt-2", labelKo: "스워스모어", labelEn: "Swarthmore", color: "#B45309", votes: 12 },
    ],
    commentCount: 2,
    daysLeft: 12,
    createdAt: "2026-12-17T18:00:00.000Z",
    seedComments: [
      {
        author: "LAC졸업",
        stanceId: "opt-0",
        textKo: "IB 금융권 동문 파워는 윌리엄스가 리버럴아츠 중 독보적이에요. 2:1 튜토리얼 수업도 만족도 높습니다.",
        textEn: "Williams alumni network on Wall Street is legendary among LACs.",
        likes: 5,
      },
      {
        author: "오픈커리큘럼",
        stanceId: "opt-1",
        textKo: "필수 교양 없이 듣고 싶은 과목만 꽉 채워서 GPA 관리하고 싶으면 앰허스트 추천!",
        textEn: "Amherst's open curriculum is amazing for GPA protection before law school.",
        likes: 4,
      },
    ],
  },
  {
    id: "poll-snu-eng-vs-local-dent-oriental",
    category: "kr_sky",
    relatedVsSlug: "dent-vs-snu",
    titleKo: "서울대 공대 vs 지방 치대 vs 한의대, 현실 진로 어디가 맞을까요?",
    titleEn: "SNU Engineering vs Regional Dental vs Oriental Med — realistic career pick?",
    bodyKo: "서울대 공대(기계/전정) vs 지방 사립 치대 vs 지방 한의대 동시 합격입니다. 서울 생활·개발자/연구원 로망 vs 평생 전문직 면허 안정성 사이에서 밤잠을 설칩니다.",
    bodyEn: "Admitted to SNU Engineering, regional Dental School, and Oriental Medicine. Torn between Seoul tech/research path vs lifetime medical/dental license stability.",
    author: "이과최종고민",
    options: [
      { id: "opt-0", labelKo: "지방 치대", labelEn: "Dental School", color: "#0D9488", votes: 61 },
      { id: "opt-1", labelKo: "서울대 공대", labelEn: "SNU Eng", color: "#1D4ED8", votes: 49 },
      { id: "opt-2", labelKo: "한의대", labelEn: "Oriental Med", color: "#B45309", votes: 19 },
    ],
    commentCount: 2,
    daysLeft: 6,
    createdAt: "2026-12-23T11:20:00.000Z",
    seedComments: [
      {
        author: "개원의선배",
        stanceId: "opt-0",
        textKo: "요즘 대기업 정년·구조조정 생각하면 치대 면허 안정성이 압도적입니다. 6년 뒤 서울 올라와도 충분해요.",
        textEn: "In today's corporate market, a dental license gives unmatched career security.",
        likes: 9,
      },
      {
        author: "관악공대생",
        stanceId: "opt-1",
        textKo: "해외 박사나 AI·반도체 글로벌 커리어 욕심 있으면 서울대 공대 간판이랑 네트워크가 훨씬 넓어요.",
        textEn: "If you want global AI/semiconductor research or overseas PhD, SNU Engineering opens way more doors.",
        likes: 7,
      },
    ],
  },
  {
    id: "poll-snu-med-vs-yonsei-med",
    category: "kr_sky",
    relatedVsSlug: "snu-vs-yonsei",
    titleKo: "서울대 의대 vs 연세대 의대, 진짜 어디 등록하시겠어요?",
    titleEn: "SNU Medicine vs Yonsei Medicine (Severance) — final enrollment pick?",
    bodyKo: "기적처럼 설의·연의 동시 합격했습니다. 대한민국 최고 간판 서울대 의대 vs 절대평가·신촌 세브란스 병원 인프라의 연세대 의대, 실제 재학생·전공의 시선으로 골라주세요!",
    bodyEn: "Dual-admitted to Seoul National Univ Medicine and Yonsei Medicine (Severance). Prestige & academia vs pass/fail grading & Severance hospital culture.",
    author: "의대2관왕",
    options: [
      { id: "opt-0", labelKo: "서울대 의대", labelEn: "SNU Med", color: "#1E3A8A", votes: 78 },
      { id: "opt-1", labelKo: "연세대 의대", labelEn: "Yonsei Med", color: "#2563EB", votes: 34 },
    ],
    commentCount: 2,
    daysLeft: 5,
    createdAt: "2026-12-23T15:40:00.000Z",
    seedComments: [
      {
        author: "혜화본과",
        stanceId: "opt-0",
        textKo: "교수 임용, 국가 프로젝트, 학계 네트워크 전부 설의가 기준점이라 고민 없이 설의 갑니다.",
        textEn: "SNU Med remains the undisputed benchmark in Korean academic medicine.",
        likes: 8,
      },
      {
        author: "신촌세브란스",
        stanceId: "opt-1",
        textKo: "절대평가 학사 시스템이랑 해외 의학 연수, 병원 시설 만족도는 연의가 진짜 쾌적해요.",
        textEn: "Pass/fail curriculum and Severance clinical facilities make Yonsei Med super livable.",
        likes: 6,
      },
    ],
  },
  {
    id: "poll-snu-math-vs-capital-med",
    category: "kr_sky",
    relatedVsSlug: "med-vs-snu",
    titleKo: "수도권 의대 vs 서울대 수리과학부(AI·퀀트 지망)",
    titleEn: "Seoul Metro Med School vs SNU Math (AI / Quant Finance goal)",
    bodyKo: "수학·알고리즘이 진짜 재밌어서 AI 연구자나 글로벌 퀀트를 꿈꾸는데, 주변 어른들은 무조건 수도권 의대 가라고 하십니다. 여러분이라면 어떤 선택을 하실 건가요?",
    bodyEn: "Passionate about math, AI, and quant finance, but family is strongly pushing Seoul-area Medical School.",
    author: "수리과학지망",
    options: [
      { id: "opt-0", labelKo: "수도권 의대", labelEn: "Metro Med", color: "#DC2626", votes: 73 },
      { id: "opt-1", labelKo: "서울대 수리과학", labelEn: "SNU Math", color: "#1D4ED8", votes: 44 },
    ],
    commentCount: 2,
    daysLeft: 8,
    createdAt: "2026-12-22T19:10:00.000Z",
    seedComments: [
      {
        author: "현직전문의",
        stanceId: "opt-0",
        textKo: "의대 가서도 의료 AI 연구·창업 다 할 수 있는데, 반대로 수리과학부 갔다가 의대 돌아오긴 어렵습니다.",
        textEn: "You can still pivot into Medical AI from med school, whereas going back for an MD is hard.",
        likes: 11,
      },
      {
        author: "월가퀀트",
        stanceId: "opt-1",
        textKo: "진짜 수학에 미쳐있고 미국 박사·글로벌 퀀트 뚫을 자신 있으면 상방은 서울대 수리과학이 훨씬 큽니다.",
        textEn: "If you genuinely love pure math and aim for global quant/AI labs, the upside at SNU Math is higher.",
        likes: 7,
      },
    ],
  },
  {
    id: "poll-ku-cs-vs-skku-semi",
    category: "kr_sky",
    relatedVsSlug: "korea-vs-skku",
    titleKo: "고려대 컴퓨터학과 vs 성균관대 반도체시스템(삼성 계약·전액장학)",
    titleEn: "Korea Univ CS vs SKKU Semiconductor Systems (Samsung Full Ride)",
    bodyKo: "고려대 컴공 일반 합격 vs 성균관대 삼성 계약학과(등록금 전액+장려금+취업 보장). SKY 간판·소프트웨어 확장성 vs 전액장학+삼성전자 보장 중 어디가 나을까요?",
    bodyEn: "Korea Univ CS vs SKKU Samsung contract track with full tuition + guaranteed offer.",
    author: "컴공vs반도체",
    options: [
      { id: "opt-0", labelKo: "고려대 컴공", labelEn: "Korea Univ CS", color: "#8B0029", votes: 54 },
      { id: "opt-1", labelKo: "성대 반도체(계약)", labelEn: "SKKU Semi (Full Ride)", color: "#15803D", votes: 48 },
    ],
    commentCount: 2,
    daysLeft: 7,
    createdAt: "2026-12-22T13:00:00.000Z",
    seedComments: [
      {
        author: "안암컴공",
        stanceId: "opt-0",
        textKo: "컴공은 AI·금융·해외 빅테크·창업까지 진로 스펙트럼이 훨씬 넓고 고대 교우 네트워크도 강합니다.",
        textEn: "CS keeps AI, Big Tech, and global grad school wide open.",
        likes: 6,
      },
      {
        author: "수원자과캠",
        stanceId: "opt-1",
        textKo: "취업난 심한 요즘 등록금 0원 + 삼성전자 DS 확정 + 연구실 지원까지 받으면 마음 편하게 대학생활 가능해요.",
        textEn: "Zero tuition plus guaranteed Samsung DS job takes huge pressure off in this job market.",
        likes: 6,
      },
    ],
  },
  {
    id: "poll-snu-econ-vs-capital-pharm",
    category: "kr_sky",
    relatedVsSlug: "pharm-vs-snu",
    titleKo: "서울대 경제학부 vs 수도권 약대, 문과·이과 교차 최종 선택",
    titleEn: "SNU Economics vs Seoul Metro Pharmacy School",
    bodyKo: "서울대 경제학부 vs 수도권 약대 동시 합격했습니다. 로스쿨/금융권/행정고시 도전 vs 약사 면허로 워라밸·안정성 확보, 요즘 기준 어디를 더 추천하시나요?",
    bodyEn: "Choosing between SNU Economics (law/finance/civil service track) and Seoul-area Pharmacy School (licensed profession).",
    author: "경제vs약대",
    options: [
      { id: "opt-0", labelKo: "서울대 경제학부", labelEn: "SNU Economics", color: "#1D4ED8", votes: 57 },
      { id: "opt-1", labelKo: "수도권 약대", labelEn: "Metro Pharmacy", color: "#059669", votes: 49 },
    ],
    commentCount: 2,
    daysLeft: 9,
    createdAt: "2026-12-21T17:30:00.000Z",
    seedComments: [
      {
        author: "관악경제",
        stanceId: "opt-0",
        textKo: "설경에서 로스쿨·IB·전략컨설팅·행시 가면 커리어 천장이 다릅니다. 도전 성향이면 무조건 설경!",
        textEn: "SNU Econ feeds directly into top law schools, IB, and consulting.",
        likes: 5,
      },
      {
        author: "약국개국",
        stanceId: "opt-1",
        textKo: "결혼·육아·노후까지 생각했을 때 약사 면허가 주는 시간 자유도와 안정감은 정말 큽니다.",
        textEn: "Pharmacy license offers great work-life balance and lifetime flexibility.",
        likes: 6,
      },
    ],
  },
  {
    id: "poll-waseda-vs-keio-w",
    category: "ca_asia",
    relatedVsSlug: "waseda-vs-keio",
    titleKo: "와세다 정경학부 vs 게이오 경제학부 (도쿄 W합격 어디로?)",
    titleEn: "Waseda Political Science & Econ vs Keio Economics (Tokyo W-Admit)",
    bodyKo: "일본 사립 양대산맥 와세다 정경·게이오 경제 동시 합격(W합격)했습니다. 도쿄 외자계 금융/컨설팅·일본 대기업 취업 기준으로 어디가 더 유리할까요?",
    bodyEn: "W-admitted to Waseda SPSE and Keio Economics in Tokyo. Comparing global finance, consulting, and top Japanese corporate recruiting.",
    author: "도쿄W합격",
    options: [
      { id: "opt-0", labelKo: "게이오 경제", labelEn: "Keio Econ", color: "#1E3A8A", votes: 53 },
      { id: "opt-1", labelKo: "와세다 정경", labelEn: "Waseda SPSE", color: "#991B1B", votes: 47 },
    ],
    commentCount: 2,
    daysLeft: 10,
    createdAt: "2026-12-23T08:45:00.000Z",
    seedComments: [
      {
        author: "미타캠퍼스",
        stanceId: "opt-0",
        textKo: "외자계 IB·컨설팅이랑 미타카이(동문회) 파워는 게이오 경제가 미세하게 앞선다는 평이 많아요.",
        textEn: "Keio's Mitakai alumni network is famously strong in Tokyo finance and consulting.",
        likes: 5,
      },
      {
        author: "다카다노바바",
        stanceId: "opt-1",
        textKo: "와세다 정경은 일본 사립 간판 학부고 국제학생·영어트랙 커뮤니티도 엄청 활기차요!",
        textEn: "Waseda SPSE is Japan's flagship private-uni program with an energetic international community.",
        likes: 5,
      },
    ],
  },
  {
    id: "poll-hys-law-t14",
    category: "ivy",
    relatedVsSlug: "yale-vs-harvard",
    titleKo: "미국 T14 로스쿨 3관왕: 예일(YLS) vs 하버드(HLS) vs 스탠포드(SLS)",
    titleEn: "T14 Law School 3-Way: Yale Law vs Harvard Law vs Stanford Law",
    bodyKo: "미국 로스쿨 HYS 3곳 모두 합격했습니다. 연방 판사 클럭십·학계 목표면 예일, 글로벌 빅로·비즈니스 확장이면 하버드, 실리콘밸리 테크 로펌이면 스탠포드라는데 고민됩니다.",
    bodyEn: "Admitted to YLS, HLS, and SLS. Weighing federal clerkships/academia (Yale) vs global BigLaw brand (Harvard) vs Silicon Valley tech law (Stanford).",
    author: "t14_jd_2027",
    options: [
      { id: "opt-0", labelKo: "Yale Law (YLS)", labelEn: "Yale Law", color: "#1E3A8A", votes: 46 },
      { id: "opt-1", labelKo: "Stanford Law (SLS)", labelEn: "Stanford Law", color: "#B91C1C", votes: 29 },
      { id: "opt-2", labelKo: "Harvard Law (HLS)", labelEn: "Harvard Law", color: "#7F1D1D", votes: 24 },
    ],
    commentCount: 2,
    daysLeft: 12,
    createdAt: "2026-12-21T22:15:00.000Z",
    seedComments: [
      {
        author: "뉴헤이븐JD",
        stanceId: "opt-0",
        textKo: "예일 로스쿨은 정원 200명 소수정예에 학점 스트레스도 적고 대법원 클럭십·학계에서 독보적 원톱입니다.",
        textEn: "YLS's tiny class, no-grades culture, and SCOTUS clerkship placement are unbeatable.",
        likes: 6,
      },
      {
        author: "팔로알토변호사",
        stanceId: "opt-1",
        textKo: "테크·VC·스타트업 쪽으로 가실 거면 스탠포드 로스쿨 날씨와 네트워크가 최고예요.",
        textEn: "For tech law, VC, and startups, Stanford Law's network and weather win easily.",
        likes: 4,
      },
    ],
  },
  {
    id: "poll-hbs-gsb-wharton-mba",
    category: "biz",
    relatedVsSlug: "harvard-vs-stanford",
    titleKo: "미국 MBA 3관왕: 스탠포드 GSB vs 하버드 HBS vs 와튼($60k 장학)",
    titleEn: "M7 MBA 3-Way: Stanford GSB vs Harvard HBS vs Wharton ($60k Fellowship)",
    bodyKo: "컨설팅 4년 차로 졸업 후 빅테크 PM 또는 VC/PE 전환을 노리고 있습니다. 와튼만 $60,000 장학금을 줬는데 GSB/HBS를 포기하고 와튼 가는 게 맞을까요?",
    bodyEn: "4 yrs in strategy consulting, pivoting to Big Tech PM or VC/PE. Wharton offered a $60k fellowship while GSB & HBS are sticker price.",
    author: "m7_mba_2027",
    options: [
      { id: "opt-0", labelKo: "Stanford GSB", labelEn: "Stanford GSB", color: "#B91C1C", votes: 52 },
      { id: "opt-1", labelKo: "Harvard HBS", labelEn: "Harvard HBS", color: "#7F1D1D", votes: 31 },
      { id: "opt-2", labelKo: "Wharton ($60k)", labelEn: "Wharton ($60k)", color: "#1D4ED8", votes: 22 },
    ],
    commentCount: 2,
    daysLeft: 11,
    createdAt: "2026-12-23T04:30:00.000Z",
    seedComments: [
      {
        author: "실리콘밸리PM",
        stanceId: "opt-0",
        textKo: "테크 PM·VC 목표면 GSB는 $60k 이상의 평생 네트워크 가치가 있습니다. 합격률 자체가 달라요.",
        textEn: "For Tech PM and VC, Stanford GSB pays back $60k many times over.",
        likes: 8,
      },
      {
        author: "필라델피아PE",
        stanceId: "opt-2",
        textKo: "PE·금융 쪽으로 기운다면 와튼 + $60k 장학금 조합이 ROI 기준 최강입니다.",
        textEn: "If you lean PE/finance, Wharton with $60k off is phenomenal ROI.",
        likes: 5,
      },
    ],
  },
];
