export type AffiliateContext = "study-in-korea" | "global" | "prep";

export interface AffiliatePartner {
  id: "wise" | "safetywing" | "airalo" | "amber" | "preply" | "magoosh";
  name: string;
  categoryKo: string;
  categoryEn: string;
  categoryZh: string;
  categoryJa: string;
  headlineKo: string;
  headlineEn: string;
  headlineZh: string;
  headlineJa: string;
  descKo: string;
  descEn: string;
  descZh: string;
  descJa: string;
  ctaKo: string;
  ctaEn: string;
  ctaZh: string;
  ctaJa: string;
  badge: string;
  accentBg: string;
  contexts: AffiliateContext[];
  url: string;
}

const UTM = "utm_source=crossadmit&utm_medium=partner_toolkit&utm_campaign=student_essentials";

export const AFFILIATE_PARTNERS: AffiliatePartner[] = [
  {
    id: "wise",
    name: "Wise",
    categoryKo: "등록금 · 생활비 해외송금",
    categoryEn: "Tuition & Remittance",
    categoryZh: "学费与生活费汇款",
    categoryJa: "学費・生活費の海外送金",
    headlineKo: "은행 대비 최대 6배 저렴한 해외 등록금·생활비 송금",
    headlineEn: "Save up to 6× on international tuition & living transfers",
    headlineZh: "比传统银行省高达6倍的韩国/海外学费汇款",
    headlineJa: "銀行比最大6倍お得に海外学費・生活費を送金",
    descKo: "중간 환율 그대로 투명한 수수료. 미국·유럽·일본·한국 대학 등록금 송금에 가장 많이 쓰이는 글로벌 계좌.",
    descEn: "Real mid-market exchange rate with transparent low fees across 40+ currencies for global students.",
    descZh: "真实中间汇率与透明低手续费，支持40+币种，海外留学生首选账户。",
    descJa: "リアル為替レート＆明確な手数料で40通貨以上に対応。留学生の定番口座。",
    ctaKo: "송금 수수료 계산 →",
    ctaEn: "Check transfer fee →",
    ctaZh: "查看汇款汇率 →",
    ctaJa: "手数料を計算 →",
    badge: "MOST USED",
    accentBg: "#9FE870",
    contexts: ["study-in-korea", "global", "prep"],
    url: process.env.NEXT_PUBLIC_AFF_WISE_URL || `https://wise.com/?${UTM}`,
  },
  {
    id: "airalo",
    name: "Airalo eSIM",
    categoryKo: "입국 직후 데이터 · 유심",
    categoryEn: "Instant Arrival eSIM",
    categoryZh: "入境即用韩国/全球eSIM",
    categoryJa: "到着即開通 eSIM",
    headlineKo: "인천공항 착륙 즉시 5G 개통 — 유심 교체 없는 eSIM",
    headlineEn: "Land connected in Korea & 200+ countries — zero physical SIM",
    headlineZh: "落地仁川机场秒连5G，无需换卡的韩国/全球eSIM",
    headlineJa: "空港着陸後すぐ5G開通、SIM差替不要のeSIM",
    descKo: "출국 전 앱에서 2분 설치. 한국(LG U+/KT) 및 미국·영국·일본 단기·장기 데이터 플랜 지원.",
    descEn: "Install in 2 minutes before your flight. Instant local 5G/LTE data across Korea, US, UK, Japan & Europe.",
    descZh: "出发前2分钟安装，落地即可使用韩国及全球200+地区高速流量。",
    descJa: "渡航前2分で設定完了。韓国・米国・英国・日本など200以上の国に対応。",
    ctaKo: "국가별 eSIM 보기 →",
    ctaEn: "Browse eSIM plans →",
    ctaZh: "查看eSIM套餐 →",
    ctaJa: "eSIMプランを見る →",
    badge: "ARRIVAL ESSENTIAL",
    accentBg: "#FDE047",
    contexts: ["study-in-korea", "global"],
    url: process.env.NEXT_PUBLIC_AFF_AIRALO_URL || `https://www.airalo.com/?${UTM}`,
  },
  {
    id: "safetywing",
    name: "SafetyWing",
    categoryKo: "유학생 글로벌 의료보험",
    categoryEn: "Student Travel Medical Insurance",
    categoryZh: "留学生医疗与旅行保险",
    categoryJa: "留学生向け医療保険",
    headlineKo: "월 $56대 유연한 유학생·장기체류 글로벌 의료보험",
    headlineEn: "Flexible global medical coverage for students abroad",
    headlineZh: "高性价比留学生与长期海外居住医疗保险",
    headlineJa: "柔軟に加入できる留学生向けグローバル医療保険",
    descKo: "한국 국민건강보험(NHIS) 가입 전 공백기(입국 초기 6개월) 및 해외 교환학생 필수 커버리지.",
    descEn: "Covers the arrival gap before local health insurance kicks in across 180+ countries with monthly flexibility.",
    descZh: "覆盖入境初期国民健康保险生效前的保障空窗期，按月续订灵活方便。",
    descJa: "現地健康保険の加入待ち期間や交換留学中の医療費をカバー。",
    ctaKo: "보장 범위 확인 →",
    ctaEn: "Check coverage →",
    ctaZh: "查看保障详情 →",
    ctaJa: "補償内容を確認 →",
    badge: "VISA / GAP COVER",
    accentBg: "#7DD3FC",
    contexts: ["study-in-korea", "global"],
    url: process.env.NEXT_PUBLIC_AFF_SAFETYWING_URL || `https://safetywing.com/nomad-insurance?${UTM}`,
  },
  {
    id: "amber",
    name: "Amber Student",
    categoryKo: "해외 대학가 기숙사 · 주거",
    categoryEn: "Verified Student Housing",
    categoryZh: "海外大学周边认证学生公寓",
    categoryJa: "海外大学周辺の学生寮・住居",
    headlineKo: "미국·영국·호주·유럽 대학가 검증된 유학생 숙소 예약",
    headlineEn: "Verified off-campus housing near 800+ global universities",
    headlineZh: "美英澳欧800+名校周边认证学生公寓一站预订",
    headlineJa: "米・英・豪・欧800大学周辺の安心学生住居",
    descKo: "보증인 없는 외국인 유학생을 위한 대학 도보권 스튜디오·기숙사 비교 및 무료 예약 지원.",
    descEn: "Compare vetted student studios and residences near top campuses in the US, UK, Australia, and Europe.",
    descZh: "对比大学步行圈内学生公寓与单间，提供全程免费中文/英文预订协助。",
    descJa: "大学徒歩圏内の認証済み学生レジデンスを比較・予約サポート。",
    ctaKo: "캠퍼스 숙소 찾기 →",
    ctaEn: "Find campus housing →",
    ctaZh: "查找校园公寓 →",
    ctaJa: "学生住居を探す →",
    badge: "GLOBAL HOUSING",
    accentBg: "#FDBA74",
    contexts: ["global"],
    url: process.env.NEXT_PUBLIC_AFF_AMBER_URL || `https://amberstudent.com/?${UTM}`,
  },
  {
    id: "preply",
    name: "Preply",
    categoryKo: "TOPIK · IELTS 1:1 화상 튜터",
    categoryEn: "1-on-1 TOPIK & IELTS Tutors",
    categoryZh: "TOPIK · 雅思1对1外教",
    categoryJa: "TOPIK・IELTS 1対1講師",
    headlineKo: "TOPIK 4~6급 · 영어 면접 실전 1:1 원어민 튜터링",
    headlineEn: "1-on-1 TOPIK, Korean & admissions interview coaching",
    headlineZh: "TOPIK 4–6级与名校英语面试1对1真人辅导",
    headlineJa: "TOPIK 4〜6級・英語面接の1対1オンライン指導",
    descKo: "장학금(TOPIK 4급+) 및 대학 영어트랙 면접 대비를 위한 맞춤형 1:1 화상 수업.",
    descEn: "Target TOPIK Level 4+ tuition scholarships or sharpen your English interview before admissions deadlines.",
    descZh: "冲刺TOPIK 4级以上学费减免奖学金与全英文面试的专业1对1课程。",
    descJa: "奨学金基準のTOPIK4級以上や英語面接対策に特化した個別指導。",
    ctaKo: "튜터 둘러보기 →",
    ctaEn: "Browse tutors →",
    ctaZh: "挑选导师 →",
    ctaJa: "講師を探す →",
    badge: "SCHOLARSHIP PREP",
    accentBg: "#E9D5FF",
    contexts: ["study-in-korea", "prep", "global"],
    url: process.env.NEXT_PUBLIC_AFF_PREPLY_URL || `https://preply.com/?${UTM}`,
  },
  {
    id: "magoosh",
    name: "Magoosh",
    categoryKo: "SAT · GRE · GMAT · TOEFL",
    categoryEn: "SAT · GRE · GMAT · TOEFL Prep",
    categoryZh: "SAT · GRE · GMAT · 托福备考",
    categoryJa: "SAT・GRE・GMAT・TOEFL対策",
    headlineKo: "미국 학부·대학원·MBA 필수 공인어학·표준시험 온라인 완성",
    headlineEn: "Self-paced SAT, GRE, GMAT & TOEFL score booster",
    headlineZh: "美本、研究生及MBA高性价比在线标化提分课程",
    headlineJa: "米国学部・大学院・MBA向け定番オンライン試験対策",
    descKo: "CrossAdmit 합격자 평균 점수대 도달을 위한 실전 모의고사·오답 해설 라이브러리.",
    descEn: "Structured video lessons and practice tests designed to reach target scores seen in CrossAdmit records.",
    descZh: "包含高频真题解析与视频课程，助力冲击名校录取中位数分数。",
    descJa: "CrossAdmit合格者水準のスコア達成に向けた実践問題＆解説講義。",
    ctaKo: "시험 플랜 보기 →",
    ctaEn: "Explore test prep →",
    ctaZh: "查看备考计划 →",
    ctaJa: "対策プランを見る →",
    badge: "TEST PREP",
    accentBg: "#FDE68A",
    contexts: ["prep", "global"],
    url: process.env.NEXT_PUBLIC_AFF_MAGOOSH_URL || `https://magoosh.com/?${UTM}`,
  },
];

export function getPartnersForContext(context: AffiliateContext, limit = 3): AffiliatePartner[] {
  const matched = AFFILIATE_PARTNERS.filter((p) => p.contexts.includes(context));
  return matched.slice(0, limit);
}
