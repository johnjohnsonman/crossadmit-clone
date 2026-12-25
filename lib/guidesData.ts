export type GuideCategory =
  | "study-in-korea"
  | "cost-scholarship"
  | "visa-settlement"
  | "admissions-data";

export interface GuideSection {
  headingKo: string;
  headingEn: string;
  bodyKo: string[];
  bodyEn: string[];
  bulletsKo?: string[];
  bulletsEn?: string[];
}

export interface GuideFaq {
  qKo: string;
  aKo: string;
  qEn: string;
  aEn: string;
}

export interface GuideArticle {
  slug: string;
  category: GuideCategory;
  featured?: boolean;
  readTimeMin: number;
  updatedAt: string;
  badgeKo: string;
  badgeEn: string;
  title: { ko: string; en: string; zh: string; ja: string; vi?: string };
  summary: { ko: string; en: string; zh: string; ja: string; vi?: string };
  keyStats: Array<{ labelKo: string; labelEn: string; value: string }>;
  sections: GuideSection[];
  faqs: GuideFaq[];
  relatedLinks: Array<{ href: string; labelKo: string; labelEn: string }>;
  partnerCallout?: {
    tagKo: string;
    tagEn: string;
    textKo: string;
    textEn: string;
    href: string;
  };
}

export interface DownloadableResource {
  id: string;
  titleKo: string;
  titleEn: string;
  descKo: string;
  descEn: string;
  format: string;
  sizeLabel: string;
  href: string;
  badge: string;
}

export const DOWNLOADABLE_RESOURCES: DownloadableResource[] = [
  {
    id: "study-korea-starter-kit-2026",
    titleKo: "2026–2027 한국 유학 완벽 스타터킷 (1년 예산표 · 장학금 · D-Day 체크리스트 · 자소서 템플릿)",
    titleEn: "Study in Korea 2026–2027 Complete Starter Kit (Budget, Scholarships, D-Day Checklist & SOP Guide)",
    descKo: "국립대·사립대 연간 등록금/주거비 환율별 비교표, GKS·TOPIK 장학금 조건, D-180~D+30 입국 체크리스트, 합격 자소서 4단 공식을 2페이지 PDF로 압축했습니다.",
    descEn: "2-page printable PDF covering KRW/USD/CNY/VND budgets, GKS & TOPIK waivers, D-180 to D+30 arrival checklist, and winning SOP structure.",
    format: "PDF (2 Pages)",
    sizeLabel: "무료 다운로드",
    href: "/resources/Study-in-Korea-2026-Starter-Kit.pdf",
    badge: "FREE · HOT",
  },
  {
    id: "crossadmit-media-kit-2026",
    titleKo: "CrossAdmit 2026–2027 공식 광고 단가표 & 한국 유학 파트너스 입점 소개서",
    titleEn: "CrossAdmit 2026–2027 Official Media Kit, Ad Rate Card & Study-in-Korea Partners Deck",
    descKo: "입시학원·어학원·유학생 주거·이사·비자·통신·대학 국제처 담당자를 위한 공식 트래픽 지표, 투명 광고 단가표 및 얼리버드 입점 혜택 안내서입니다.",
    descEn: "4-page official deck for academies, housing platforms, visa agencies, and university admissions offices.",
    format: "PDF (4 Pages)",
    sizeLabel: "비즈니스 · 제휴",
    href: "/media-kit/CrossAdmit-Media-Kit-2026.pdf",
    badge: "B2B · PARTNERS",
  },
];

export const GUIDE_ARTICLES: GuideArticle[] = [
  {
    slug: "study-in-korea-cost-2026",
    category: "cost-scholarship",
    featured: true,
    readTimeMin: 6,
    updatedAt: "2026-12-10",
    badgeKo: "비용 · 예산 완벽정리",
    badgeEn: "2026 Budget Guide",
    title: {
      ko: "2026–2027 한국 유학 1년 총비용 현실 분석 (등록금·기숙사·신촌/안암 원룸·환율별)",
      en: "How Much Does Studying in Korea Really Cost in 2026–2027? (Tuition, Rent & Scholarships)",
      zh: "2026–2027韩国留学一年真实费用拆解：首尔大·延世·高丽大学费、房租与奖学金",
      ja: "2026–2027 韓国留学1年間のリアル費用まとめ（学費・家賃・奨学金）",
      vi: "Chi phí du học Hàn Quốc 1 năm 2026–2027 thực tế (Học phí, Nhà ở & Học bổng)",
    },
    summary: {
      ko: "국립대(서울대·부산대) 연 1,300만~1,800만원 vs 서울 사립대(연세대·고려대·성균관대) 연 2,000만~2,800만원. TOPIK·GKS 장학금으로 절반 이하로 줄이는 현실 전략을 정리했습니다.",
      en: "Compare national universities ($9.4K–$13K/yr) vs top Seoul private universities ($14.5K–$20K/yr) including housing, food, NHIS insurance, and TOPIK/GKS tuition waivers.",
      zh: "对比国立大学（约6.8万~9.5万人民币/年）与首尔顶尖私立大学（约10.5万~14.5万人民币/年），附TOPIK减免与GKS全奖省钱攻略。",
      ja: "国立大学とソウル私立名門の年間学費・寮・ワンルーム家賃・奨学金減免を徹底比較。",
      vi: "So sánh chi phí thực tế giữa đại học công lập và tư thục Seoul kèm học bổng TOPIK và GKS.",
    },
    keyStats: [
      { labelKo: "국립대 연 등록금", labelEn: "National Tuition/yr", value: "₩4.2M–₩6.0M" },
      { labelKo: "사립대 연 등록금", labelEn: "Private Tuition/yr", value: "₩8.2M–₩11.5M" },
      { labelKo: "TOPIK 4~6급 감면", labelEn: "TOPIK Waiver", value: "30% – 100%" },
      { labelKo: "건보료(의무)", labelEn: "NHIS Health/mo", value: "~₩76,000" },
    ],
    sections: [
      {
        headingKo: "1. 국립대 vs 사립대 연간 등록금 격차",
        headingEn: "1. National vs Private University Tuition Gap",
        bodyKo: [
          "한국 유학 예산에서 가장 큰 비중을 차지하는 항목은 등록금입니다. 서울대학교·부산대학교·경북대학교 등 국립대는 인문계 기준 연 420만~500만원, 공학/자연계 연 550만~620만원 수준으로 미국·영국 사립대 대비 1/8 수준입니다.",
          "연세대·고려대·성균관대·한양대·중앙대 등 서울 주요 사립대는 인문계 연 820만~900만원, 공학/예체능 연 980만~1,150만원 선입니다. 단, 외국인 신입생의 상당수가 TOPIK 또는 영어 성적 장학금으로 첫 학기 30~100% 감면을 받습니다.",
        ],
        bodyEn: [
          "Tuition is the largest variable in a Korea study budget. National universities such as SNU, Pusan National, and Kyungpook National charge ₩4.2M–₩6.0M/year (~$3,000–$4,300), a fraction of US or UK tuition.",
          "Top Seoul private universities (Yonsei, Korea University, SKKU, Hanyang, Chung-Ang) range from ₩8.2M to ₩11.5M/year ($5,900–$8,300), though many international admits receive 30%–100% first-semester tuition waivers via TOPIK or IELTS scores.",
        ],
      },
      {
        headingKo: "2. 서울 대학가 주거비(기숙사 vs 고시원 vs 무보증 원룸)",
        headingEn: "2. Seoul Student Housing Costs (Dorm vs Goshiwon vs Studio)",
        bodyKo: [
          "기숙사는 월 20만~35만원으로 가장 저렴하지만 1학기 경쟁률이 높습니다. 기숙사 탈락 시 신촌(연세·서강·이화), 안암(고려대), 혜화(성균관대), 관악(서울대) 인근 고시원은 보증금 없이 월 40만~55만원, 원룸·쉐어하우스는 월 60만~85만원 선입니다.",
          "일반 부동산 원룸은 보증금(500만~1,000만원)이 필요하므로, 입국 첫 학기에는 외국인 무보증/저보증 단기 숙소 플랫폼을 활용해 안전하게 정착한 뒤 2학기부터 장기 계약을 검토하는 것이 가장 안전합니다.",
        ],
        bodyEn: [
          "University dorms cost ₩200K–₩350K/month but fill up fast. Off-campus near Sinchon, Anam, Hyehwa, or Gwanak, goshiwons run ₩400K–₩550K/month with zero deposit, while private studios and sharehouses range from ₩600K–₩850K/month.",
          "Standard Korean leases require ₩5M–₩10M security deposits, so first-semester international students often start with deposit-free foreign student housing platforms before switching to long-term leases.",
        ],
      },
      {
        headingKo: "3. 생활비·식비·건보료 및 절약 체크포인트",
        headingEn: "3. Living Expenses, Food, NHIS & Savings Tips",
        bodyKo: [
          "학생식당(₩4,500~6,500)과 서울 청년 기후동행카드(월 ₩55,000 무제한 대중교통)를 활용하면 월 식비·교통·통신비를 50만~65만원 선으로 관리할 수 있습니다.",
          "외국인 유학생은 입국 후 국민건강보험(NHIS) 당연가입 대상이며 월 약 7만 6천원(연 약 92만원)의 보험료로 한국인과 동일한 병원·치과 혜택을 받습니다.",
        ],
        bodyEn: [
          "Campus cafeterias (₩4,500–₩6,500 per meal) and Seoul's Youth Climate Card (₩55,000/month unlimited subway & bus) keep monthly food, transit, and mobile costs around ₩500K–₩650K.",
          "International students are enrolled in Korea's National Health Insurance Service (~₩76,000/month), providing affordable access to hospitals and clinics nationwide.",
        ],
      },
    ],
    faqs: [
      {
        qKo: "한국 유학 시 은행 잔고증명서는 얼마가 필요한가요?",
        aKo: "서울/수도권 정규 학위(D-2) 기준 보통 미화 $20,000(약 2,700만원), 비수도권 대학은 약 $16,000, 어학연수(D-4)는 약 $10,000 수준의 잔고증명서를 요구합니다(국가·인증대학 여부에 따라 면제 가능).",
        qEn: "How much bank balance is required for a D-2 Korean student visa?",
        aEn: "Seoul-area degree programs typically require ~$20,000 USD (~$16,000 outside Seoul; ~$10,000 for D-4 language visas), though IEQAS-certified universities or GKS scholars may receive exemptions.",
      },
    ],
    relatedLinks: [
      { href: "/study-in-korea", labelKo: "한국 유학 252개 대학 비교 허브 →", labelEn: "Explore 252 Korean Universities →" },
      { href: "/vs/yonsei-vs-korea", labelKo: "연세대 vs 고려대 동시합격 비교 →", labelEn: "Yonsei vs Korea Univ Cross-Admit →" },
      { href: "/partners", labelKo: "주거·송금·어학 공식 파트너 보기 →", labelEn: "Verified Housing & Remittance Partners →" },
    ],
    partnerCallout: {
      tagKo: "유학생 정착 원스톱 파트너",
      tagEn: "One-Stop Arrival Partners",
      textKo: "무보증 외국인 원룸/쉐어하우스 · 저수수료 등록금 해외송금 · 입국 전 010 유심 파트너 입점 및 제휴 안내를 확인하세요.",
      textEn: "Explore low-deposit Seoul student housing, low-fee tuition remittance, and pre-arrival Korean SIM partners.",
      href: "/partners",
    },
  },
  {
    slug: "gks-scholarship-complete-guide-2026",
    category: "cost-scholarship",
    featured: true,
    readTimeMin: 7,
    updatedAt: "2026-12-10",
    badgeKo: "전액 장학금 필독서",
    badgeEn: "Full Scholarship Guide",
    title: {
      ko: "GKS 정부초청장학금 2026–2027 완벽 가이드 (대사관 vs 대학전형 · 합격 스펙 · 생활비)",
      en: "GKS (Global Korea Scholarship) 2026–2027 Complete Guide: Embassy vs University Track",
      zh: "2026–2027韩国政府奖学金(GKS)全攻略：大使馆通道 vs 大学通道申请与全额资助详情",
      ja: "2026–2027 韓国政府奨学金(GKS)完全ガイド：大使館推薦 vs 大学推薦の選び方",
      vi: "Hướng dẫn toàn tập học bổng chính phủ Hàn Quốc GKS 2026–2027",
    },
    summary: {
      ko: "왕복 항공권·등록금 100%·어학연수 1년·매월 생활비 100만~130만원까지 전액 지원하는 GKS 장학금의 대사관 전형 vs 대학 전형 유불리와 합격 서류 공식을 분석합니다.",
      en: "Everything covered by GKS (flights, 100% tuition, 1-year Korean language training, ₩1M–₩1.3M monthly stipend), plus how to pick Embassy vs University Track.",
      zh: "详解覆盖往返机票、100%学费、1年语学院及每月100万+韩元补助的GKS全额奖学金申请策略。",
      ja: "航空券・授業料全額・語学堂1年・毎月生活費支給のGKS奨学金の合格戦略を解説。",
      vi: "Chi tiết quyền lợi toàn phần và chiến lược chọn hệ Đại sứ quán hay hệ Trường đại học GKS.",
    },
    keyStats: [
      { labelKo: "등록금 지원", labelEn: "Tuition Coverage", value: "100% 전액" },
      { labelKo: "월 생활비 지급", labelEn: "Monthly Stipend", value: "₩1.0M–₩1.3M" },
      { labelKo: "최소 내신/GPA", labelEn: "Minimum GPA", value: "80%+ (Top 20%)" },
      { labelKo: "어학연수 지원", labelEn: "Language Year", value: "1년 전액" },
    ],
    sections: [
      {
        headingKo: "1. 대사관 전형(3개교) vs 대학 전형(1개교) 전략 비교",
        headingEn: "1. Embassy Track (3 Choices) vs University Track (1 Choice)",
        bodyKo: [
          "대사관 전형은 Type A(수도권) 최대 2곳 + Type B(지방거점/비수도권) 최소 1곳을 포함해 총 3개 대학에 동시 지원할 수 있어 안전망이 넓지만, 1차 서류 경쟁이 국가별 쿼터 내에서 매우 치열합니다.",
          "대학 전형은 단 1개 대학에만 지원하지만, R&D·지방대·이공계 특화 트랙의 경우 경쟁률이 상대적으로 낮아 목표 대학과 전공이 명확한 지원자에게 매우 유리합니다.",
        ],
        bodyEn: [
          "Embassy Track lets you apply to 3 universities (at least one Type B regional university), giving a broader safety net, though initial country-quota screening is intensely competitive.",
          "University Track limits you to 1 university, but specialized STEM, R&D, and regional tracks frequently offer significantly higher acceptance odds when your academic profile closely matches a lab or department.",
        ],
      },
      {
        headingKo: "2. 합격자들이 공통으로 챙긴 가산점 & 서류 포인트",
        headingEn: "2. High-Impact Credentials & Essay Points of GKS Winners",
        bodyKo: [
          "필수 요건은 전체 평점 80% 이상(또는 상위 20% 이내)이지만, 실제 SKY·KAIST·성균관대 합격자는 90%+ GPA와 함께 TOPIK 3~5급 또는 IELTS 7.0+를 동시에 제출하는 경우가 많습니다.",
          "학업계획서(Study Plan)에는 단순 한류 팬심이 아닌 ① 본국과 한국의 산업/연구 연결점, ② 지원 학과의 구체적 과목·교수명, ③ 졸업 후 명확한 커리어 로드맵을 담는 것이 핵심입니다.",
        ],
        bodyEn: [
          "While the baseline cutoff is an 80% GPA (or top 20% rank), successful GKS applicants to SNU, Yonsei, Korea University, KAIST, and SKKU commonly pair 90%+ grades with TOPIK 3–5 or IELTS 7.0+.",
          "Winning Study Plans avoid generic K-pop enthusiasm and instead connect prior academic projects to specific courses, labs, and post-graduation impact.",
        ],
      },
    ],
    faqs: [
      {
        qKo: "TOPIK 없이도 GKS 장학금에 지원할 수 있나요?",
        aKo: "네, 지원 가능합니다. 합격 시 1년간 한국 지정 어학당에서 무료로 한국어를 배운 뒤 TOPIK 3급 이상을 취득해 본과에 진학하게 됩니다. 다만 TOPIK 3급 이상 보유 시 서류 가산점이 부여됩니다.",
        qEn: "Can I apply for GKS without a TOPIK score?",
        aEn: "Yes! Selected scholars receive 1 full year of funded Korean language training before starting their degree, though holding TOPIK 3+ grants extra application points.",
      },
    ],
    relatedLinks: [
      { href: "/study-in-korea", labelKo: "GKS 지원 가능 한국 대학 리스트 →", labelEn: "GKS-Eligible Korean Universities →" },
      { href: "/match", labelKo: "내 GPA·스펙 유사 합격자 매칭 →", labelEn: "Match My Stats Free →" },
    ],
  },
  {
    slug: "d2-d4-visa-arc-checklist-korea",
    category: "visa-settlement",
    featured: true,
    readTimeMin: 6,
    updatedAt: "2026-12-10",
    badgeKo: "비자 · 입국 필수",
    badgeEn: "Visa & Arrival A–Z",
    title: {
      ko: "한국 유학 D-2 · D-4 비자 발급부터 입국 후 외국인등록증(ARC)·010 유심·은행·알바까지 A to Z",
      en: "Korea D-2 & D-4 Student Visa, ARC, 010 SIM Card & Bank Account: Complete Arrival Guide",
      zh: "韩国留学D-2/D-4签证、登陆证(ARC)、010手机卡与银行开户全流程清单",
      ja: "韓国留学 D-2・D-4ビザ取得から入国後の外国人登録証(ARC)・010 SIM・銀行口座まで完全ガイド",
      vi: "Quy trình Visa D-2/D-4, thẻ ARC, SIM 010 và mở tài khoản ngân hàng tại Hàn Quốc",
    },
    summary: {
      ko: "입국 첫 달을 가장 많이 헤매는 이유 = 010 번호·ARC·계좌 개설 순서 때문입니다. 입국 45일 전부터 입국 후 30일까지 시행착오 0% 타임라인을 공개합니다.",
      en: "Avoid the #1 newcomer trap in Korea (the SIM → ARC → bank account dependency loop) with this exact step-by-step D-45 to D+30 timeline.",
      zh: "避开初到韩国最大的坑（手机号、登陆证、银行卡先后顺序），按时间轴一步搞定全部手续。",
      ja: "入国直後に詰まりやすい010番号・ARC・銀行口座の正しい順番をタイムラインで完全整理。",
      vi: "Lộ trình chính xác từng bước từ SIM 010, làm thẻ ARC đến mở tài khoản ngân hàng không bị kẹt.",
    },
    keyStats: [
      { labelKo: "정규 학위 비자", labelEn: "Degree Visa", value: "D-2 (1~2년)" },
      { labelKo: "어학연수 비자", labelEn: "Language Visa", value: "D-4 (6개월)" },
      { labelKo: "ARC 신청 기한", labelEn: "ARC Deadline", value: "입국 90일 이내" },
      { labelKo: "합법 알바(D-2)", labelEn: "Legal Part-Time", value: "주 20~30시간" },
    ],
    sections: [
      {
        headingKo: "1. 입국 직후 72시간 골든타임: 여권 010 번호 먼저 개통하기",
        headingEn: "1. First 72 Hours: Activate a Passport-Based 010 Number First",
        bodyKo: [
          "한국에서는 배달앱·카카오T·은행·학교 포털·출입국 예약까지 거의 모든 서비스가 '010' 문자 인증을 요구합니다. ARC 발급에는 보통 3~5주가 걸리므로, 입국 직후 여권만으로 개통되는 외국인 전용 알뜰폰(eSIM/유심)을 먼저 개통한 뒤 ARC 수령 후 본인명의 인증으로 전환하는 것이 정석입니다.",
        ],
        bodyEn: [
          "Nearly every service in Korea requires a local 010 phone number. Since your Alien Registration Card (ARC) takes 3–5 weeks to arrive, activate a passport-eligible foreigner SIM/eSIM upon arrival and link it to your ARC later for full identity verification.",
        ],
      },
      {
        headingKo: "2. 외국인등록증(ARC) & 출입국 방문 없이 처리하는 팁",
        headingEn: "2. Alien Registration Card (ARC) Without Immigration Queues",
        bodyKo: [
          "입국 후 90일 이내(가능하면 1주차)에 학교 국제처 단체접수 또는 하이코리아(HiKorea) 방문예약, 혹은 외국인 전용 비자 행정 앱(HireVisa 등)을 통해 ARC를 신청해야 합니다. 거주지 증빙서류(기숙사 입사확인서 또는 임대차계약서)를 반드시 지참하세요.",
        ],
        bodyEn: [
          "Apply for your ARC within your first week via your university international office's group filing, HiKorea appointment, or digital visa apps like HireVisa. Always verify that your dorm or studio provides official proof of residency.",
        ],
      },
    ],
    faqs: [
      {
        qKo: "어학연수(D-4) 비자로 입국하면 바로 아르바이트할 수 있나요?",
        aKo: "D-4 어학연수 비자는 입국 후 6개월이 지나야(출석률 90% 이상 + TOPIK 2급 이상) 출입국 허가를 받아 시간제 취업이 가능합니다. 반면 정규 학위(D-2)는 입학 직후 학교 확인서를 받아 신청 가능합니다.",
        qEn: "Can D-4 language students work part-time immediately?",
        aEn: "D-4 students must wait 6 months after arrival (with 90%+ attendance and TOPIK 2+) to apply for part-time work permission, whereas D-2 degree students can apply right away with university approval.",
      },
    ],
    relatedLinks: [
      { href: "/partners", labelKo: "비자·유심·주거·공항픽업 공식 파트너 →", labelEn: "Visa, SIM & Pickup Partners →" },
      { href: "/study-in-korea", labelKo: "한국 252개 대학 국제처 정보 →", labelEn: "252 Korean University Profiles →" },
    ],
  },
  {
    slug: "top-korean-universities-english-track-2026",
    category: "study-in-korea",
    featured: false,
    readTimeMin: 5,
    updatedAt: "2026-12-10",
    badgeKo: "영어트랙 TOP 15",
    badgeEn: "100% English Degrees",
    title: {
      ko: "한국어(TOPIK) 없이 영어로 100% 졸업하는 한국 명문대 영어트랙 TOP 15 (2026)",
      en: "Top 15 Korean Universities Offering 100% English-Taught Degrees (No TOPIK Required)",
      zh: "无需韩语(TOPIK)！2026韩国全英文授课名校TOP 15（延世UIC·KAIST·高丽大·成均馆）",
      ja: "TOPIK不要！英語100%で卒業できる韓国名門大学 TOP 15（2026）",
      vi: "Top 15 Đại học Hàn Quốc dạy 100% bằng tiếng Anh không cần TOPIK (2026)",
    },
    summary: {
      ko: "연세대 언더우드국제대학(UIC), KAIST, POSTECH, UNIST, 고려대 국제학부, 성균관대 글로벌경영/소프트웨어, 한양대 국제학부 등 영어 100% 학위 과정을 비교합니다.",
      en: "Compare Korea's premier English-taught degree programs including Yonsei UIC, KAIST, UNIST, Korea Univ DIS, SKKU Global Business/Data Science, and Hanyang DIS.",
      zh: "盘点延世UIC、KAIST、UNIST、高丽大国际学部、成均馆全球经营等全英文授课项目。",
      ja: "延世大学UIC・KAIST・UNIST・高麗大学国際学部など英語学位プログラムを比較。",
      vi: "So sánh các chương trình cử nhân 100% tiếng Anh tại Yonsei UIC, KAIST, Korea Univ và SKKU.",
    },
    keyStats: [
      { labelKo: "대표 이공계 영어 100%", labelEn: "STEM 100% English", value: "KAIST · UNIST" },
      { labelKo: "대표 인문/상경", labelEn: "Liberal Arts / Biz", value: "Yonsei UIC · KU" },
      { labelKo: "권장 IELTS/TOEFL", labelEn: "Target English", value: "IELTS 6.5+ / 80+" },
      { labelKo: "영어트랙 대학 수", labelEn: "English-Track Schools", value: "80+개교" },
    ],
    sections: [
      {
        headingKo: "1. 이공계 최강 영어 100% 트랙: KAIST · UNIST · GIST · POSTECH",
        headingEn: "1. STEM Powerhouses Taught in English: KAIST, UNIST, GIST, POSTECH",
        bodyKo: [
          "KAIST와 UNIST는 학부 수업의 85~100%가 영어로 진행되며, 외국인 학부생에게도 성적 유지 시 등록금 전액 장학금과 기숙사 혜택을 제공해 세계 최고 수준의 가성비를 자랑합니다.",
        ],
        bodyEn: [
          "KAIST and UNIST deliver 85%–100% of undergraduate STEM courses in English and offer full-tuition scholarships for qualifying international students—making them among the highest-ROI tech institutes globally.",
        ],
      },
      {
        headingKo: "2. 서울 종합명문대 영어트랙: 연세대 UIC · 고려대 · 성균관대 · 한양대",
        headingEn: "2. Comprehensive Seoul Flagships: Yonsei UIC, Korea Univ, SKKU, Hanyang",
        bodyKo: [
          "연세대 언더우드국제대학(UIC)은 인문·사회·경제·생명·테크노아트 전 과정을 영어로 운영하며, 성균관대 글로벌경영/글로벌경제/글로벌바이오메디컬공학, 고려대 국제학부(DIS), 한양대 국제학부(DIS) 역시 외국인 유학생 선호도가 매우 높습니다.",
        ],
        bodyEn: [
          "Yonsei's Underwood International College (UIC) offers full liberal arts, economics, and bio-engineering tracks in English, alongside SKKU's Global Business/Economics, Korea University DIS, and Hanyang DIS.",
        ],
      },
    ],
    faqs: [
      {
        qKo: "영어트랙으로 입학해도 졸업 전 한국어(TOPIK)가 필요한가요?",
        aKo: "대부분의 100% 영어트랙(KAIST, UNIST, 연세대 UIC 등)은 TOPIK 없이 졸업할 수 있으나, 일부 대학은 기초 교양 한국어 1~2과목 이수를 요구합니다.",
        qEn: "Do 100% English tracks require TOPIK to graduate?",
        aEn: "Most flagship English tracks (KAIST, UNIST, Yonsei UIC) do not require TOPIK for graduation, though some include 1–2 introductory Korean culture/language credits.",
      },
    ],
    relatedLinks: [
      { href: "/study-in-korea", labelKo: "영어트랙 가능 대학 필터링하기 →", labelEn: "Filter English-Track Universities →" },
      { href: "/vs/yonsei-vs-kaist", labelKo: "연세대 vs KAIST 동시합격 비교 →", labelEn: "Yonsei vs KAIST Cross-Admit →" },
    ],
  },
  {
    slug: "foreign-student-housing-seoul-guide",
    category: "visa-settlement",
    featured: false,
    readTimeMin: 5,
    updatedAt: "2026-12-10",
    badgeKo: "서울 주거 현실 가이드",
    badgeEn: "Seoul Housing Guide",
    title: {
      ko: "외국인 유학생 서울 방 구하기 현실 가이드 — 신촌·안암·혜화·관악 보증금·월세·사기 예방법",
      en: "Seoul Student Housing Guide for Foreigners: Sinchon, Anam, Hyehwa & Gwanak Rent & Deposits",
      zh: "韩国首尔留学生租房避坑指南：新村·安岩·惠化·冠岳月租、保证金与无保证金公寓对比",
      ja: "韓国ソウル留学生の部屋探しガイド：新村・安岩・恵化・冠岳の家賃相場と保証金対策",
      vi: "Kinh nghiệm thuê nhà tại Seoul cho du học sinh: Sinchon, Anam, Hyehwa & Gwanak",
    },
    summary: {
      ko: "기숙사 탈락 시 꼭 알아야 할 서울 주요 대학가별 시세, 외국인 무보증/저보증 숙소 선택법, 전입신고(ARC 주소 등록) 필수 체크리스트를 정리했습니다.",
      en: "Compare rent and deposits across Seoul's top university districts, zero-deposit co-living options, and how to ensure your lease supports ARC registration.",
      zh: "详解首尔各大高校周边月租行情、免高额保证金短租公寓与登陆证地址登记注意事项。",
      ja: "ソウル主要大学街の家賃・保証金相場と外国人登録証(ARC)対応物件の見分け方。",
      vi: "So sánh giá thuê quanh các trường đại học Seoul và cách tránh rủi ro khi ký hợp đồng nhà.",
    },
    keyStats: [
      { labelKo: "기숙사 월세", labelEn: "Campus Dorm", value: "₩200K–₩350K" },
      { labelKo: "고시원 (무보증)", labelEn: "Goshiwon (No Dep)", value: "₩400K–₩550K" },
      { labelKo: "대학가 원룸", labelEn: "One-Room Studio", value: "₩600K–₩850K" },
      { labelKo: "ARC 주소 등록", labelEn: "ARC Proof Check", value: "계약 전 필수 확인" },
    ],
    sections: [
      {
        headingKo: "1. 서울 4대 대학가 특징 및 월세 시세",
        headingEn: "1. Rent Comparison Across 4 Major Seoul Campus Hubs",
        bodyKo: [
          "신촌/홍대(연세·서강·이화·홍익): 외국인 인프라와 영어 소통이 가장 편하지만 월세 시세가 ₩65만~90만원으로 서울 대학가 중 높은 편입니다.",
          "안암(고려대)·회기(경희·외대·시립대)·관악(서울대 녹두거리): 월세 ₩50만~70만원대로 가성비가 우수하며 학생 식당·생활 물가가 저렴합니다.",
        ],
        bodyEn: [
          "Sinchon/Hongdae (Yonsei, Sogang, Ewha, Hongik) offers the best English-friendly amenities at ₩650K–₩900K/month.",
          "Anam (Korea Univ), Hoegi (Kyung Hee, HUFS, UOS), and Gwanak (SNU) offer strong value at ₩500K–₩700K/month with affordable student eateries.",
        ],
      },
      {
        headingKo: "2. 계약 전 반드시 확인할 3가지 (보증금·ARC·관리비)",
        headingEn: "2. 3 Must-Checks Before Paying Deposit",
        bodyKo: [
          "① 외국인등록증(ARC) 주소 등록용 거주숙소제공확인서 발급 여부, ② 월세 외 별도 관리비(₩5만~15만원) 및 공과금 포함 여부, ③ 등기부등본상 근저당 과다 여부(공인중개사 또는 검증된 외국인 전용 주거 플랫폼 이용 권장).",
        ],
        bodyEn: [
          "Always verify: (1) official residency proof for your ARC, (2) monthly maintenance fees (₩50K–₩150K) and utilities, and (3) use licensed multilingual agencies or verified foreigner co-living platforms.",
        ],
      },
    ],
    faqs: [
      {
        qKo: "한국 입국 전에 해외에서 미리 방을 계약해도 되나요?",
        aKo: "개인 직거래 송금은 사기 위험이 큽니다. 입국 전 예약 시에는 검증된 외국인 전용 단기/코리빙 플랫폼이나 1~2주 임시 숙소 예약 후 직접 매물을 보고 계약하는 것을 권장합니다.",
        qEn: "Should I sign a long-term apartment lease from abroad before arriving?",
        aEn: "Avoid sending deposits to unverified individuals abroad. Book verified deposit-free student housing or stay 1–2 weeks in temporary accommodation to inspect studios in person.",
      },
    ],
    relatedLinks: [
      { href: "/partners", labelKo: "외국인 주거·이사·공항픽업 파트너 안내 →", labelEn: "Student Housing & Moving Partners →" },
      { href: "/univ/yonsei", labelKo: "연세대 라운지 · 캠퍼스 갤러리 →", labelEn: "Yonsei Univ Board & Gallery →" },
    ],
  },
  {
    slug: "topik-level-scholarships-korea",
    category: "cost-scholarship",
    featured: false,
    readTimeMin: 5,
    updatedAt: "2026-12-10",
    badgeKo: "TOPIK 장학금 전략",
    badgeEn: "TOPIK Tuition Waiver",
    title: {
      ko: "TOPIK 3~6급으로 한국 대학 등록금 30~100% 감면받는 현실 전략 (대학별 장학 기준)",
      en: "How TOPIK Levels 3–6 Unlock 30% to 100% Tuition Scholarships at Korean Universities",
      zh: "用TOPIK 3~6级减免韩国大学30%~100%学费攻略（2026各校标准对比）",
      ja: "TOPIK 3〜6級で韓国大学の学費を30〜100%免除してもらう奨学金戦略",
      vi: "Cách dùng chứng chỉ TOPIK 3–6 để nhận học bổng giảm 30%–100% học phí tại Hàn Quốc",
    },
    summary: {
      ko: "GKS에 떨어져도 걱정 없는 이유 — 한국 대부분 대학이 TOPIK 4급 이상 외국인 신입생에게 등록금 30~100% 장학금을 자동 지급합니다.",
      en: "Even without GKS, most Korean universities automatically award 30%–100% tuition waivers to incoming international students with TOPIK 4–6.",
      zh: "即使没拿到GKS，凭TOPIK 4~6级在韩国绝大多数大学依然可自动获得30%~100%首学期学费减免。",
      ja: "GKS以外でもTOPIK 4〜6級で授業料30〜100%減免を狙える大学独自奨学金を整理。",
      vi: "Ngay cả khi không có GKS, TOPIK 4–6 vẫn giúp bạn giảm 30%–100% học phí tại đa số trường Hàn Quốc.",
    },
    keyStats: [
      { labelKo: "TOPIK 4급 평균", labelEn: "TOPIK Level 4", value: "30% – 50% 감면" },
      { labelKo: "TOPIK 5급 평균", labelEn: "TOPIK Level 5", value: "50% – 70% 감면" },
      { labelKo: "TOPIK 6급 평균", labelEn: "TOPIK Level 6", value: "70% – 100% 감면" },
      { labelKo: "연장 기준 GPA", labelEn: "Renewal GPA", value: "직전학기 3.5+" },
    ],
    sections: [
      {
        headingKo: "1. TOPIK 1급 올릴 때마다 수백만 원이 절약되는 구조",
        headingEn: "1. Every TOPIK Level Saves Millions of KRW",
        bodyKo: [
          "경희대·중앙대·성균관대·한양대·건국대·부산대·경북대 등 대다수 대학은 TOPIK 4급 입학 시 30~50%, 5급 50~70%, 6급 80~100%의 신입생 장학금을 제공합니다. 어학당 1~2학기를 더 투자해 TOPIK 5~6급을 따고 입학하면 4년간 총 1,500만~3,000만원을 절약할 수 있습니다.",
        ],
        bodyEn: [
          "Major Korean universities including SKKU, Hanyang, Chung-Ang, Kyung Hee, Konkuk, and national flagships grant tiered tuition waivers from 30% (TOPIK 4) up to 100% (TOPIK 6). Investing one extra term to reach TOPIK 5–6 can save ₩15M–₩30M over four years.",
        ],
      },
    ],
    faqs: [
      {
        qKo: "입학 후에도 장학금을 계속 받을 수 있나요?",
        aKo: "네, 직전 학기 평점(보통 3.5/4.5 또는 3.7/4.5 이상)과 이수학점 요건을 유지하면 매 학기 30~100% 재학생 성적장학금을 이어서 받을 수 있습니다.",
        qEn: "Can I keep the scholarship after my first semester?",
        aEn: "Yes—maintaining a 3.5–3.7+ GPA (out of 4.5) and minimum credit load renews 30%–100% merit tuition waivers each semester at most Korean universities.",
      },
    ],
    relatedLinks: [
      { href: "/study-in-korea", labelKo: "대학별 TOPIK 요건·장학 비교 →", labelEn: "Compare University TOPIK Requirements →" },
      { href: "/partners", labelKo: "TOPIK 단기 완성 어학원 파트너 →", labelEn: "TOPIK Academy Partners →" },
    ],
  },
  {
    slug: "skku-vs-korea-vs-yonsei-crossadmit-analysis",
    category: "admissions-data",
    featured: false,
    readTimeMin: 6,
    updatedAt: "2026-12-10",
    badgeKo: "실측 2만건 데이터 분석",
    badgeEn: "Cross-Admit Data Report",
    title: {
      ko: "서울대·연세대·고려대·성균관대·한양대 실제 크로스어드밋 레이트 분석 (20,000건 실측)",
      en: "SNU vs Yonsei vs Korea vs SKKU vs Hanyang: Real Cross-Admit Revealed Preference (20,000+ Cases)",
      zh: "首尔大·延世·高丽·成均馆·汉阳大真实双录取选择率深度分析（20,000+样本）",
      ja: "ソウル大・延世・高麗・成均館・漢陽大 W合格時の実際の進学率データ分析",
      vi: "Phân tích tỷ lệ chọn trường thực tế giữa SNU, Yonsei, Korea, SKKU & Hanyang",
    },
    summary: {
      ko: "추측이 아닌 CrossAdmit 20,074건 실제 복수합격 선택 데이터로 의대 vs 서울대, 연세대 vs 고려대, 성균관대 vs 고려대, 서강대 vs 한양대의 진짜 승부를 분석합니다.",
      en: "Empirical head-to-head enrollment splits across Korea's top universities based on 20,074 multi-offer decisions on CrossAdmit.",
      zh: "基于CrossAdmit 20,074条真实双录取记录，揭秘韩国名校之间最真实的最终选择比例。",
      ja: "CrossAdmitの実測20,074件のW合格データから韓国トップ大学の本当の選好度を分析。",
      vi: "Thống kê lựa chọn thực tế từ hơn 20.000 hồ sơ trúng tuyển song song tại các đại học hàng đầu Hàn Quốc.",
    },
    keyStats: [
      { labelKo: "의대 vs 서울대", labelEn: "Med vs SNU", value: "70.3% vs 29.7%" },
      { labelKo: "서울대 vs 연세대", labelEn: "SNU vs Yonsei", value: "83.8% vs 16.2%" },
      { labelKo: "연세대 vs 고려대", labelEn: "Yonsei vs Korea", value: "51.0% vs 49.0%" },
      { labelKo: "성균관대 vs 고려대", labelEn: "SKKU vs Korea", value: "33.5% vs 66.5%" },
    ],
    sections: [
      {
        headingKo: "1. 단순 서열표와 다른 '학과·장학금·계약학과' 역전 현상",
        headingEn: "1. Where Contract Engineering & Full Scholarships Flip Rankings",
        bodyKo: [
          "전반적인 브랜드 선호도에서는 SKY가 강세이지만, 삼성전자·SK하이닉스 채용연계 반도체 계약학과(성균관대 반도체시스템공학·한양대 반도체공학) 및 전액 장학금 트랙에서는 상위권 대학을 포기하고 등록하는 비율이 크게 올라갑니다.",
        ],
        bodyEn: [
          "While SKY universities lead broadly, Samsung and SK Hynix industry-sponsored semiconductor engineering tracks and full-tuition scholarships at SKKU, Hanyang, and KAIST consistently pull dual-admitted STEM students.",
        ],
      },
    ],
    faqs: [
      {
        qKo: "연세대와 고려대 동시합격 시 실제 선택률은 어떻게 되나요?",
        aKo: "CrossAdmit 실측 표본(n=251) 기준 연세대 51.0% vs 고려대 49.0%로 사실상 완벽한 50:50 초박빙입니다. 전공·캠퍼스 분위기·장학금에 따라 개인 선택이 갈립니다.",
        qEn: "Between Yonsei and Korea University, which do dual admits choose?",
        aEn: "Across 251 observed dual-admit decisions on CrossAdmit, Yonsei and Korea University split almost dead even at 51.0% vs 49.0%.",
      },
    ],
    relatedLinks: [
      { href: "/vs/skku-vs-korea", labelKo: "성균관대 vs 고려대 실시간 비교 →", labelEn: "SKKU vs Korea Univ Live Stats →" },
      { href: "/vs/yonsei-vs-korea", labelKo: "연세대 vs 고려대 실시간 비교 →", labelEn: "Yonsei vs Korea Univ Live Stats →" },
      { href: "/vs/med-vs-snu", labelKo: "의대 vs 서울대 실시간 비교 →", labelEn: "Med School vs SNU Live Stats →" },
    ],
  },
  {
    slug: "korean-student-part-time-job-d2-rules",
    category: "visa-settlement",
    featured: false,
    readTimeMin: 5,
    updatedAt: "2026-12-10",
    badgeKo: "알바 · 취업 비자",
    badgeEn: "Part-Time & E-7 Career",
    title: {
      ko: "D-2 유학생 합법 아르바이트(시간제 취업 허가) 기준·시급·금지 업종 & 졸업 후 E-7 취업비자 가이드",
      en: "Working Part-Time in Korea on a D-2 Visa: Legal Hours, Minimum Wage & E-7 Job Transition",
      zh: "韩国D-2留学生合法打工规定：每周工时、最低时薪、禁止行业与毕业转E-7工签指南",
      ja: "韓国D-2留学生の合法アルバイト規定・時給・禁止業種＆卒業後E-7就労ビザガイド",
      vi: "Quy định làm thêm hợp pháp visa D-2 tại Hàn Quốc & chuyển đổi visa E-7 sau tốt nghiệp",
    },
    summary: {
      ko: "허가 없이 일하면 비자 연장이 거절됩니다! TOPIK 급수별 허용 주당 근무시간(10~35시간), 합법 신청 절차, 졸업 후 D-10 구직·E-7 취업·F-2-R 비자 로드맵까지 한 번에 정리했습니다.",
      en: "Know your exact legal weekly hours by TOPIK level (10–35 hrs/wk), how to file Part-Time Work Permission online, and post-graduation D-10 / E-7 visa paths.",
      zh: "详细解析按TOPIK等级划分的合法打工时长、网申许可流程以及毕业后D-10/E-7留韩就业通道。",
      ja: "TOPIK級別の合法バイト時間、オンライン許可申請、卒業後のD-10/E-7ビザ移行を解説。",
      vi: "Quy định số giờ làm thêm theo cấp TOPIK, cách xin giấy phép và lộ trình xin visa D-10/E-7.",
    },
    keyStats: [
      { labelKo: "TOPIK 3~4급+ 학기중", labelEn: "TOPIK 3–4+ Term", value: "주 25~30시간" },
      { labelKo: "방학 중 근무", labelEn: "Vacation Hours", value: "제한 없음" },
      { labelKo: "필수 사전 절차", labelEn: "Required Step", value: "시간제취업 허가" },
      { labelKo: "졸업 후 구직비자", labelEn: "Post-Grad Visa", value: "D-10 → E-7 / F-2" },
    ],
    sections: [
      {
        headingKo: "1. 반드시 출입국 '시간제 취업 허가'를 먼저 받아야 합니다",
        headingEn: "1. Always File Part-Time Work Permission Before Your First Shift",
        bodyKo: [
          "고용주와 표준근로계약서를 작성한 뒤 대학 유학생 담당자의 확인서를 받아 하이코리아(HiKorea)에서 온라인 신청하면 됩니다. 허가 없이 배달대행·건설현장·유흥업소 등에서 일할 경우 강제출국 사유가 되므로 반드시 규정을 지켜야 합니다.",
        ],
        bodyEn: [
          "Submit your employment contract and university international office confirmation online via HiKorea before starting work. Unauthorized work, delivery gigs, or restricted industries can jeopardize visa renewal.",
        ],
      },
    ],
    faqs: [
      {
        qKo: "방학 중에도 주당 근무시간 제한이 있나요?",
        aKo: "시간제 취업 허가를 받은 D-2 유학생이 TOPIK 요건을 충족하면 공휴일·주말 및 정규 방학 기간에는 근무시간 제한 없이 합법적으로 일할 수 있습니다.",
        qEn: "Are there hour limits during summer/winter breaks?",
        aEn: "With approved part-time work permission and required TOPIK proficiency, D-2 students may work unlimited hours during weekends, public holidays, and official school vacations.",
      },
    ],
    relatedLinks: [
      { href: "/partners", labelKo: "비자·행정·취업 제휴 파트너 →", labelEn: "Visa & Career Partners →" },
      { href: "/study-in-korea", labelKo: "Study in Korea 허브 →", labelEn: "Study in Korea Hub →" },
    ],
  },
  {
    slug: "us-cs-admissions-reality-392-gpa-1540-sat",
    category: "admissions-data",
    featured: false,
    readTimeMin: 5,
    updatedAt: "2026-12-10",
    badgeKo: "미국 CS 합격·불합격 실측",
    badgeEn: "US CS Admissions Data",
    title: {
      ko: "미국 CS(컴퓨터공학) 입시 현실 — GPA 3.92 · SAT 1540으로 실제 어디 붙고 어디 떨어졌나?",
      en: "US Computer Science Admissions Reality: Where 3.92 GPA + 1540 SAT Applicants Actually Got Accepted vs Rejected",
      zh: "美国CS本科申请真相：GPA 3.92 + SAT 1540 真实录取与被拒院校大盘点",
      ja: "アメリカ大学CS専攻のリアル：GPA 3.92・SAT 1540で実際に受かった大学・落ちた大学",
      vi: "Thực tế tuyển sinh ngành Khoa học Máy tính Mỹ với GPA 3.92 và SAT 1540",
    },
    summary: {
      ko: "CrossAdmit 31,200+건 합격·대기·불합격 DB에서 GPA 3.92 · SAT 1540 CS 지원자들의 최다 불합격 벽(Stanford·Harvard·MIT)과 최다 합격 대학(UC·Duke·Yale)을 실측했습니다.",
      en: "Real data from 31,200+ admissions cases showing the exact rejection walls (Stanford, Harvard, MIT) and top acceptances for high-stat CS applicants.",
      zh: "基于31,200+真实录取/拒信档案，揭秘高分CS申请者的真实录取与拒录分布。",
      ja: "31,200件以上の実データから高スペックCS志願者の合格・不合格リアル分布を分析。",
      vi: "Dữ liệu thực tế từ hơn 31.200 hồ sơ trúng tuyển và bị từ chối ngành CS tại Mỹ.",
    },
    keyStats: [
      { labelKo: "최다 불합격 벽 1위", labelEn: "#1 Rejection Wall", value: "Stanford (49건)" },
      { labelKo: "최다 불합격 벽 2~3위", labelEn: "#2–3 Rejection Walls", value: "Harvard · MIT" },
      { labelKo: "최다 합격 대학군", labelEn: "Top Acceptances", value: "UC · Duke · Yale" },
      { labelKo: "실측 분석 DB", labelEn: "Scanned Records", value: "31,200+건" },
    ],
    sections: [
      {
        headingKo: "1. 만점에 가까운 내신·SAT도 CS에서는 기본 입장권",
        headingEn: "1. Near-Perfect Stats Are Only the Baseline for CS",
        bodyKo: [
          "CrossAdmit 스펙 매칭기(`/match`)로 GPA 3.92 · SAT 1540 · CS 지원자 유사 표본을 조회해 보면 Stanford(49건 불합격), Harvard(33건), MIT(29건), Princeton(24건) 순으로 높은 벽을 보입니다. 반드시 Reach/Target/Safety 포트폴리오를 실제 데이터 기반으로 분산해야 합니다.",
        ],
        bodyEn: [
          "Running 3.92 GPA + 1540 SAT CS through CrossAdmit's Spec Matcher reveals heavy rejection walls at Stanford (49), Harvard (33), MIT (29), and Princeton (24)—proving why balancing Reach, Target, and Safety lists with real twin profiles is critical.",
        ],
      },
    ],
    faqs: [
      {
        qKo: "내 GPA·SAT나 한국 내신·수능으로 무료로 매칭해 볼 수 있나요?",
        aKo: "네! crossadmit.com/match 페이지에서 로그인 없이 3초 만에 내 스펙과 99% 유사한 실제 지원자들의 합격·대기·불합격 리스트 전체를 무료로 확인할 수 있습니다.",
        qEn: "Can I match my own GPA & SAT for free?",
        aEn: "Yes—visit crossadmit.com/match with zero login to see your top admitted/rejected schools and 99% twin applicant profiles in 3 seconds.",
      },
    ],
    relatedLinks: [
      { href: "/match", labelKo: "🎯 3초 무료 스펙 매칭기 바로 해보기 →", labelEn: "🎯 Try Free Spec Matcher Now →" },
      { href: "/vs/stanford-vs-uc-berkeley", labelKo: "Stanford vs UC Berkeley 동시합격 →", labelEn: "Stanford vs UC Berkeley Cross-Admit →" },
    ],
  },
  {
    slug: "vietnam-china-students-korea-300k-guide",
    category: "study-in-korea",
    featured: false,
    readTimeMin: 5,
    updatedAt: "2026-12-10",
    badgeKo: "2026 유학생 30.7만 리포트",
    badgeEn: "2026 Korea 300K Report",
    title: {
      ko: "2026 한국 외국인 유학생 30.7만 시대 — 베트남(1위)·중국(2위) 학생이 가장 많이 선택하는 대학 & 학과",
      en: "Korea Passes 307,000 International Students in 2026: Top Universities Chosen by Vietnamese, Chinese & Global Applicants",
      zh: "2026在韩留学生突破30.7万：越南(第1)与中国(第2)学生最青睐的韩国大学与专业盘点",
      ja: "2026年 韓国の外国人留学生30.7万人突破！ベトナム・中国・アジア学生に人気の大学＆専攻",
      vi: "Hàn Quốc vượt mốc 307.000 du học sinh năm 2026: Top đại học được sinh viên Việt Nam & Trung Quốc chọn nhiều nhất",
    },
    summary: {
      ko: "2026년 교육부 통계 기준 사상 최초 베트남 1위(31.5%), 중국 2위(25.7%), 우즈베키스탄·네팔·몽골 급성장! 국가별 선호 대학과 취업 유망 전공을 정리했습니다.",
      en: "Ministry of Education 2026 stats show Vietnam (#1, 31.5%) and China (#2, 25.7%) leading Korea's 307K international student boom. See top-chosen schools & majors.",
      zh: "2026韩国教育部最新统计：越南占31.5%跃居第一，中国占25.7%稳居学位生第一。盘点最受欢迎院校与就业专业。",
      ja: "韓国教育部2026年統計の最新トレンドと留学生に人気の学部・就職ルートをまとめました。",
      vi: "Sinh viên Việt Nam lần đầu đứng #1 (31,5%) tại Hàn Quốc năm 2026 — xem top trường và ngành học hot nhất.",
    },
    keyStats: [
      { labelKo: "2026 총 유학생", labelEn: "2026 Total Students", value: "307,464명" },
      { labelKo: "1위 베트남", labelEn: "#1 Vietnam", value: "31.5% (96.8K)" },
      { labelKo: "2위 중국", labelEn: "#2 China", value: "25.7% (78.9K)" },
      { labelKo: "아시아권 비중", labelEn: "Asia Share", value: "92.1%" },
    ],
    sections: [
      {
        headingKo: "1. 학위 과정(중국 1위) vs 어학연수(베트남 1위) 뚜렷한 선택 차이",
        headingEn: "1. Degree Programs (China #1) vs Language Programs (Vietnam #1)",
        bodyKo: [
          "정규 학사·석·박사 학위 과정에서는 중국 유학생이 연세대·고려대·성균관대·경희대·중앙대·한양대 경영·미디어·컴퓨터공학 중심으로 가장 큰 비중을 차지하며, 베트남 유학생은 어학연수(D-4)와 공학·관광·비즈니스 학위 진학을 중심으로 폭발적으로 증가하고 있습니다.",
        ],
        bodyEn: [
          "Chinese students continue to lead full degree enrollments in Business, Media, and CS across Yonsei, Korea Univ, SKKU, Kyung Hee, Chung-Ang, and Hanyang, while Vietnamese students lead rapid growth across language institutes (D-4) and career-focused degree programs.",
        ],
      },
    ],
    faqs: [
      {
        qKo: "외국인 유학생에게 가장 취업이 잘 되는 한국 대학 전공은 무엇인가요?",
        aKo: "컴퓨터공학·AI·반도체·기계공학 등 STEM 계열과 글로벌경영·무역·콘텐츠/미디어 분야가 졸업 후 E-7 취업비자 전환율이 가장 높습니다.",
        qEn: "Which Korean university majors have the highest E-7 job placement rate?",
        aEn: "Computer Science, AI, Semiconductor/Mechanical Engineering, International Business, and Trade/Media show the strongest E-7 work visa conversion rates in Korea.",
      },
    ],
    relatedLinks: [
      { href: "/study-in-korea", labelKo: "한국 유학 252개 대학 탐색 →", labelEn: "Explore 252 Korean Universities →" },
      { href: "/partners", labelKo: "유학생 서비스 파트너 입점 문의 →", labelEn: "Partner with CrossAdmit →" },
    ],
  },
];

export function getGuideBySlug(slug: string): GuideArticle | undefined {
  return GUIDE_ARTICLES.find((g) => g.slug === slug);
}
