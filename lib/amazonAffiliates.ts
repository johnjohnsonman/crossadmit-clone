export type AmazonCountryCode = "US" | "GB" | "JP" | "CA" | "DE" | "FR" | "ES" | "SG";

export interface AmazonMarketplace {
  country: AmazonCountryCode;
  flag: string;
  domain: string;
  label: string;
  tag: string;
  primeStudentPath: string;
}

/**
 * Connected Amazon Associates regional marketplaces (8 approved accounts).
 * Env overrides allow switching tracking tags anytime without code edits.
 */
export const AMAZON_MARKETPLACES: Record<AmazonCountryCode, AmazonMarketplace> = {
  US: {
    country: "US",
    flag: "🇺🇸",
    domain: "www.amazon.com",
    label: "Amazon.com",
    tag: process.env.NEXT_PUBLIC_AMAZON_US_TAG?.trim() || "furniblog0e-20",
    primeStudentPath: "/joinstudent",
  },
  GB: {
    country: "GB",
    flag: "🇬🇧",
    domain: "www.amazon.co.uk",
    label: "Amazon.co.uk",
    tag: process.env.NEXT_PUBLIC_AMAZON_GB_TAG?.trim() || "chairpedia0f-21",
    primeStudentPath: "/joinstudent",
  },
  JP: {
    country: "JP",
    flag: "🇯🇵",
    domain: "www.amazon.co.jp",
    label: "Amazon.co.jp",
    tag: process.env.NEXT_PUBLIC_AMAZON_JP_TAG?.trim() || "furniblogjp-22",
    primeStudentPath: "/joinstudent",
  },
  CA: {
    country: "CA",
    flag: "🇨🇦",
    domain: "www.amazon.ca",
    label: "Amazon.ca",
    tag: process.env.NEXT_PUBLIC_AMAZON_CA_TAG?.trim() || "chairpedia-20",
    primeStudentPath: "/joinstudent",
  },
  DE: {
    country: "DE",
    flag: "🇩🇪",
    domain: "www.amazon.de",
    label: "Amazon.de",
    tag: process.env.NEXT_PUBLIC_AMAZON_DE_TAG?.trim() || "chairpedia-21",
    primeStudentPath: "/joinstudent",
  },
  FR: {
    country: "FR",
    flag: "🇫🇷",
    domain: "www.amazon.fr",
    label: "Amazon.fr",
    tag: process.env.NEXT_PUBLIC_AMAZON_FR_TAG?.trim() || "chairpedia01-21",
    primeStudentPath: "/joinstudent",
  },
  ES: {
    country: "ES",
    flag: "🇪🇸",
    domain: "www.amazon.es",
    label: "Amazon.es",
    tag: process.env.NEXT_PUBLIC_AMAZON_ES_TAG?.trim() || "chairpedia05-21",
    primeStudentPath: "/joinstudent",
  },
  SG: {
    country: "SG",
    flag: "🇸🇬",
    domain: "www.amazon.sg",
    label: "Amazon.sg",
    tag: process.env.NEXT_PUBLIC_AMAZON_SG_TAG?.trim() || "furniblog-22",
    primeStudentPath: "/prime",
  },
};

export const AMAZON_COUNTRY_LIST: AmazonCountryCode[] = [
  "US",
  "GB",
  "JP",
  "CA",
  "DE",
  "FR",
  "ES",
  "SG",
];

export function resolveAmazonCountry(
  lang?: string | null,
  visitorCountry?: string | null
): AmazonCountryCode {
  const cc = (visitorCountry || "").trim().toUpperCase();
  if (cc === "UK") return "GB";
  if (cc && cc in AMAZON_MARKETPLACES) return cc as AmazonCountryCode;
  const l = (lang || "").trim().toLowerCase();
  if (l === "ja") return "JP";
  if (l === "es") return "ES";
  if (l === "de") return "DE";
  if (l === "fr") return "FR";
  return "US";
}

export function getAmazonMarketplace(country: AmazonCountryCode): AmazonMarketplace {
  return AMAZON_MARKETPLACES[country] || AMAZON_MARKETPLACES.US;
}

/**
 * Amazon Associates Operating Agreement-compliant search link builder.
 * Always links directly to official Amazon marketplace with valid associate tag.
 */
export function buildAmazonSearchUrl(query: string, country: AmazonCountryCode): string {
  const mp = getAmazonMarketplace(country);
  const url = new URL(`https://${mp.domain}/s`);
  url.searchParams.set("k", query.trim());
  url.searchParams.set("tag", mp.tag);
  return url.toString();
}

export function buildPrimeStudentUrl(country: AmazonCountryCode): string {
  const mp = getAmazonMarketplace(country);
  const url = new URL(`https://${mp.domain}${mp.primeStudentPath}`);
  url.searchParams.set("tag", mp.tag);
  return url.toString();
}

export const AMAZON_HERO_IMAGES = {
  merch: "/images/store/hero-merch.webp",
  prime: "/images/store/hero-prime.webp",
  dormTech: "/images/store/hero-dorm-tech.webp",
  korea: "/images/store/hero-korea.webp",
} as const;

export function getAmazonItemImage(itemId: string): string {
  return `/images/store/${itemId}.webp`;
}

export function buildUniversityMerchQuery(
  universityNameEn: string,
  itemType: "hoodie" | "apparel" | "hat" | "pennant" = "hoodie"
): string {
  const clean = universityNameEn
    .replace(/\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const hasUniWord = /\b(university|college|institute)\b/i.test(clean);
  switch (itemType) {
    case "hat":
      return `${clean} official baseball cap`;
    case "pennant":
      return `${clean} wall pennant flag`;
    case "apparel":
      return `${clean} official crewneck sweatshirt`;
    default:
      return hasUniWord ? `${clean} official hoodie sweatshirt` : `${clean} university hoodie sweatshirt`;
  }
}

export type AmazonStoreCategory = "merch" | "dorm" | "tech" | "books" | "korea";

export interface AmazonStudentItem {
  id: string;
  category: AmazonStoreCategory;
  tracks?: Array<
    "all" | "med" | "dent" | "pharm" | "vet" | "oriental" | "law" | "mba" | "grad" | "undergrad"
  >;
  emoji: string;
  badge: string;
  accentBg: string;
  titleKo: string;
  titleEn: string;
  titleZh: string;
  titleJa: string;
  descKo: string;
  descEn: string;
  descZh: string;
  descJa: string;
  searchQuery: string;
  searchQueryJa?: string;
}

export const AMAZON_STUDENT_ITEMS: AmazonStudentItem[] = [
  // ── 1. UNIVERSITY OFFICIAL MERCH & APPAREL (4%) ──
  {
    id: "merch-ivy-hoodie",
    category: "merch",
    tracks: ["undergrad", "all"],
    emoji: "🎓",
    badge: "ADMIT FAVORITE",
    accentBg: "#FEF08A",
    titleKo: "하버드 · 스탠포드 · MIT 공식 대학 후드티",
    titleEn: "Official Ivy & Top-20 University Hoodies",
    titleZh: "哈佛·斯坦福·MIT 官方大学卫衣",
    titleJa: "ハーバード・スタンフォード公式パーカー",
    descKo: "합격 발표 직후 신입생·학부모가 가장 먼저 찾는 공식 라이선스 캠퍼스 후드티 & 스웨트셔츠.",
    descEn: "Officially licensed college hoodies and crewnecks — the #1 celebration gift right after acceptance day.",
    descZh: "录取季新生和家长最常购买的官方授权名校卫衣与连帽衫。",
    descJa: "合格発表直後に最も選ばれる公式ライセンスの大学パーカー。",
    searchQuery: "official college university licensed hoodie sweatshirt",
    searchQueryJa: "大学 公式 パーカー スウェット",
  },
  {
    id: "merch-uc-gear",
    category: "merch",
    tracks: ["undergrad", "all"],
    emoji: "🐻",
    badge: "CAMPUS SPIRIT",
    accentBg: "#BAE6FD",
    titleKo: "UCLA · UC 버클리 · NYU 캠퍼스 맨투맨 & 모자",
    titleEn: "UCLA, UC Berkeley & NYU Campus Apparel",
    titleZh: "UCLA · 伯克利 · NYU 校园卫衣与棒球帽",
    titleJa: "UCLA・UCバークレー・NYU キャンパスグッズ",
    descKo: "미국 서부·동부 인기 주립대·사립대 공식 캠퍼스 의류, 자수 볼캡, 기숙사 배너 모음.",
    descEn: "Top-selling college sweatshirts, embroidered caps, and campus flags for top US & UK universities.",
    descZh: "热门美国名校官方运动衫、刺绣棒球帽与宿舍挂旗。",
    descJa: "人気米国の名門大学公式スウェット・キャップ・ペナント。",
    searchQuery: "UCLA UC Berkeley NYU official sweatshirt cap",
    searchQueryJa: "UCLA NYU カレッジ スウェット キャップ",
  },
  {
    id: "merch-backpack",
    category: "merch",
    tracks: ["undergrad", "grad", "mba", "law", "all"],
    emoji: "🎒",
    badge: "EVERYDAY CARRY",
    accentBg: "#E9D5FF",
    titleKo: "노스페이스 · 잔스포츠 캠퍼스 16인치 노트북 백팩",
    titleEn: "The North Face Borealis / Recon Laptop Backpack",
    titleZh: "北面 Borealis / Recon 大学笔记本双肩包",
    titleJa: "ザ・ノース・フェイス 通学ノートPCバックパック",
    descKo: "전 세계 대학 캠퍼스 점유율 1위. 16인치 노트북·아이패드·텀블러를 편하게 수납하는 인체공학 백팩.",
    descEn: "Campus-favorite ergonomic backpack with padded 16-inch laptop sleeve and heavy textbook support.",
    descZh: "欧美校园高人气护脊双肩包，配16英寸加厚电脑隔层。",
    descJa: "世界中のキャンパスで定番の16インチPC対応バックパック。",
    searchQuery: "The North Face Borealis laptop backpack college",
    searchQueryJa: "ノースフェイス リュック 通学 PC 大学",
  },
  {
    id: "merch-hydroflask",
    category: "merch",
    tracks: ["undergrad", "all"],
    emoji: "🥤",
    badge: "CAMPUS STAPLE",
    accentBg: "#BBF7D0",
    titleKo: "오왈라 · 하이드로플라스크 보냉 캠퍼스 텀블러",
    titleEn: "Owala FreeSip & Hydro Flask Insulated Bottle",
    titleZh: "Owala / Hydro Flask 校园保温水杯",
    titleJa: "Owala・Hydro Flask キャンパス保冷ボトル",
    descKo: "도서관·강의실 필수템. 가방 안에서 새지 않는 락킹 리드와 24시간 보냉 스테인리스 보틀.",
    descEn: "Leak-proof insulated water bottles built for long library sessions and campus walks.",
    descZh: "图书馆与上课必备防漏保温杯，24小时长效保冷。",
    descJa: "講義や図書館の定番、漏れ防止ロック付き保冷ボトル。",
    searchQuery: "Owala FreeSip insulated water bottle 32 oz",
    searchQueryJa: "Hydro Flask 水筒 32oz 保冷",
  },

  // ── 2. DORM MOVE-IN ESSENTIALS (3%–8% Home/Bedding) ──
  {
    id: "dorm-mattress-topper",
    category: "dorm",
    tracks: ["undergrad", "all"],
    emoji: "🛏️",
    badge: "MOVE-IN #1",
    accentBg: "#FED7AA",
    titleKo: "기숙사 Twin XL 젤 메모리폼 매트리스 토퍼",
    titleEn: "Twin XL Gel Memory Foam Dorm Mattress Topper",
    titleZh: "美国大学宿舍 Twin XL 凝胶记忆棉床垫",
    titleJa: "大学寮向け 低反発ジェルマットレストッパー",
    descKo: "딱딱한 대학 기숙사 침대를 호텔 침대로 바꿔주는 신입생 입주 만족도 1위 필수템.",
    descEn: "Turns standard dorm beds into restful sleep — #1 move-in upgrade recommended by upperclassmen.",
    descZh: "把硬邦邦的宿舍床瞬间升级为舒适睡眠空间的新生必备神器。",
    descJa: "硬い学生寮のベッドを快適にする定番マットレストッパー。",
    searchQuery: "Twin XL gel memory foam mattress topper dorm 3 inch",
    searchQueryJa: "低反発 マットレストッパー シングル 寮",
  },
  {
    id: "dorm-power-tower",
    category: "dorm",
    tracks: ["undergrad", "grad", "all"],
    emoji: "🔌",
    badge: "DORM MUST-HAVE",
    accentBg: "#FDE68A",
    titleKo: "서지 보호 12구 USB-C 타워형 기숙사 멀티탭",
    titleEn: "Surge Protector Power Strip Tower with USB-C",
    titleZh: "防雷击带USB-C大学宿舍立式插线板",
    titleJa: "サージ保護 USB-C付き タワー型電源タップ",
    descKo: "콘센트 부족한 기숙사 책상 필수품. 노트북·모니터·스탠드·휴대폰을 깔끔하게 한 번에 충전.",
    descEn: "Long-cord dorm power tower with surge protection and fast USB-C ports for cramped desk setups.",
    descZh: "解决宿舍插座不足，同时满足电脑、台灯、手机快充。",
    descJa: "コンセント不足の寮デスクに必須のUSB-C対応タワー電源タップ。",
    searchQuery: "surge protector power strip tower USB C 10ft dorm",
    searchQueryJa: "電源タップ タワー USB-C 雷ガード",
  },
  {
    id: "dorm-desk-lamp",
    category: "dorm",
    tracks: ["undergrad", "med", "law", "grad", "all"],
    emoji: "💡",
    badge: "NIGHT STUDY",
    accentBg: "#FEF9C3",
    titleKo: "눈부심 방지 LED 학습용 스탠드 (색온도·밝기 조절)",
    titleEn: "Eye-Care LED Study Desk Lamp with Dimmer",
    titleZh: "护眼可调光LED宿舍学习台灯",
    titleJa: "調光・調色 目に優しいLEDデスクライト",
    descKo: "기숙사 룸메이트 방해 없이 밤샘 과제·시험 공부할 수 있는 무플리커 학습용 LED 스탠드.",
    descEn: "Flicker-free eye-care study lamp with adjustable color temperature for late-night exam prep.",
    descZh: "无频闪护眼色温调节，深夜复习不打扰室友。",
    descJa: "夜の試験勉強でも目が疲れにくい無段階調光LEDライト。",
    searchQuery: "LED desk lamp eye caring dimmer USB college dorm",
    searchQueryJa: "LED デスクライト 目に優しい 調光 学習",
  },
  {
    id: "dorm-laundry-caddy",
    category: "dorm",
    tracks: ["undergrad", "all"],
    emoji: "🧺",
    badge: "DORM LIFE",
    accentBg: "#E0E7FF",
    titleKo: "기숙사 세탁 백팩 + 메쉬 샤워 캐디 세트",
    titleEn: "Dorm Laundry Backpack & Mesh Shower Caddy",
    titleZh: "宿舍背负式洗衣袋 + 沥水洗漱篮",
    titleJa: "学生寮 ランドリーバッグ＆メッシュシャワーカゴ",
    descKo: "지하 세탁실 오갈 때 두 손이 자유로운 어깨끈 세탁 백팩과 건조 빠른 공용 샤워실 바구니.",
    descEn: "Hands-free backpack laundry hamper and quick-dry mesh shower tote built for dorm halls.",
    descZh: "解放双手的双肩洗衣袋与快干浴室收纳篮，宿舍楼层通勤必备。",
    descJa: "ランドリールーム移動に便利な背負える洗濯バッグ＆シャワーカゴ。",
    searchQuery: "college dorm laundry backpack heavy duty mesh shower caddy",
    searchQueryJa: "ランドリーバッグ リュック シャワーバスケット 寮",
  },

  // ── 3. CAMPUS STUDY TECH (High-Ticket Basket Multiplier) ──
  {
    id: "tech-anc-headphones",
    category: "tech",
    tracks: ["undergrad", "med", "law", "mba", "grad", "all"],
    emoji: "🎧",
    badge: "LIBRARY #1",
    accentBg: "#DBEAFE",
    titleKo: "Sony WH-1000XM5 / Bose QuietComfort 노이즈캔슬링 헤드폰",
    titleEn: "Sony WH-1000XM5 / Bose QuietComfort ANC Headphones",
    titleZh: "索尼 WH-1000XM5 / Bose 降噪耳机",
    titleJa: "Sony WH-1000XM5 / Bose ノイズキャンセリングヘッドホン",
    descKo: "시끄러운 기숙사·카페·도서관에서 즉시 몰입 환경을 만들어주는 전 세계 대학생 최다 구매 헤드폰.",
    descEn: "Block out dorm chatter and busy cafés during finals week with industry-leading noise cancellation.",
    descZh: "期末周宿舍与咖啡厅沉浸式学习必备主动降噪耳机。",
    descJa: "寮やカフェでも一瞬で集中モードに入れる定番ANCヘッドホン。",
    searchQuery: "Sony WH-1000XM5 noise cancelling headphones",
    searchQueryJa: "ソニー WH-1000XM5 ノイズキャンセリング",
  },
  {
    id: "tech-ipad-pencil",
    category: "tech",
    tracks: ["undergrad", "med", "dent", "pharm", "grad", "all"],
    emoji: "📱",
    badge: "NOTE TAKING",
    accentBg: "#F3E8FF",
    titleKo: "Apple iPad Air + Apple Pencil (대학 필기·PDF 필수)",
    titleEn: "Apple iPad Air & Apple Pencil for Lecture Notes",
    titleZh: "Apple iPad Air + Apple Pencil 大学记笔记神器",
    titleJa: "Apple iPad Air ＆ Apple Pencil 講義ノート定番",
    descKo: "의대·공대·경영대 PDF 슬라이드 필기와 GoodNotes 정리에 가장 많이 쓰이는 캠퍼스 표준 조합.",
    descEn: "The campus standard for annotating lecture PDFs, anatomy diagrams, and problem sets.",
    descZh: "医学、理工及商科课件PDF批注与GoodNotes手写笔记标配。",
    descJa: "講義PDFへの書き込みやGoodNotes整理のキャンパス標準セット。",
    searchQuery: "Apple iPad Air M2 M3 student Apple Pencil",
    searchQueryJa: "Apple iPad Air Apple Pencil 大学",
  },
  {
    id: "tech-anker-gan",
    category: "tech",
    tracks: ["undergrad", "grad", "mba", "law", "med", "all"],
    emoji: "⚡",
    badge: "ALL-IN-ONE",
    accentBg: "#FEF08A",
    titleKo: "Anker 100W GaN 3포트 초고속 충전기 + 대용량 보조배터리",
    titleEn: "Anker 100W GaN USB-C Charger & Power Bank",
    titleZh: "Anker 100W 氮化镓多口快充头 + 充电宝",
    titleJa: "Anker 100W GaN 急速充電器＆モバイルバッテリー",
    descKo: "맥북·아이패드·스마트폰을 어댑터 1개로 동시 고속충전. 무거운 노트북 벽돌 충전기를 대체합니다.",
    descEn: "Charge your MacBook, iPad, and phone from one compact brick between back-to-back lectures.",
    descZh: "一个氮化镓充电头搞定电脑、平板与手机，告别笨重原装电源。",
    descJa: "MacBook・iPad・スマホを1台で同時急速充電できる超小型充電器。",
    searchQuery: "Anker 100W GaN USB C charger laptop fast charging",
    searchQueryJa: "Anker 100W GaN USB-C 充電器",
  },
  {
    id: "tech-portable-ssd",
    category: "tech",
    tracks: ["grad", "undergrad", "mba", "all"],
    emoji: "💾",
    badge: "RESEARCH / LAB",
    accentBg: "#CCFBF1",
    titleKo: "Samsung T7 Shield / SanDisk Extreme 2TB 외장 SSD",
    titleEn: "Samsung T7 Shield / SanDisk 2TB Portable SSD",
    titleZh: "三星 T7 Shield / 闪迪 2TB 移动固态硬盘",
    titleJa: "Samsung T7 Shield / SanDisk 2TB 外付けSSD",
    descKo: "논문·데이터셋·영상 프로젝트 백업용 방수·충격방지 초고속 외장 SSD.",
    descEn: "Rugged, high-speed backup drive for lab datasets, thesis drafts, and media projects.",
    descZh: "论文数据、代码库与视频作业高速抗摔备份盘。",
    descJa: "研究データや卒論・動画制作のバックアップに最適な高速外付けSSD。",
    searchQuery: "Samsung T7 Shield 2TB portable SSD",
    searchQueryJa: "Samsung T7 Shield 2TB 外付けSSD",
  },
  {
    id: "tech-ti84-calc",
    category: "tech",
    tracks: ["undergrad", "all"],
    emoji: "🧮",
    badge: "STEM / AP / SAT",
    accentBg: "#FCE7F3",
    titleKo: "Texas Instruments TI-84 Plus CE 공학용 그래프 계산기",
    titleEn: "Texas Instruments TI-84 Plus CE Graphing Calculator",
    titleZh: "德州仪器 TI-84 Plus CE 彩色图形计算器",
    titleJa: "TI-84 Plus CE グラフ関数電卓 (SAT/AP公認)",
    descKo: "SAT · ACT · AP Calculus · 대학 미적분/통계학 공식 허용 그래프 계산기 표준 모델.",
    descEn: "Official exam-approved graphing calculator for SAT, ACT, AP Calculus, and college statistics.",
    descZh: "SAT、ACT、AP微积分及大学理工数学官方认可标准计算器。",
    descJa: "SAT・ACT・AP数学・大学微積分で公認の定番グラフ電卓。",
    searchQuery: "Texas Instruments TI-84 Plus CE graphing calculator",
    searchQueryJa: "TI-84 Plus CE グラフ電卓",
  },

  // ── 4. TRACK-SPECIFIC ADMISSIONS & GRAD BOOKS (4.5% Books!) ──
  {
    id: "book-sat-prep",
    category: "books",
    tracks: ["undergrad", "all"],
    emoji: "📘",
    badge: "DIGITAL SAT",
    accentBg: "#DBEAFE",
    titleKo: "Official Digital SAT Study Guide & Erica Meltzer 필독서",
    titleEn: "Official Digital SAT Study Guide & Erica Meltzer Prep",
    titleZh: "官方 Digital SAT 备考指南 & Erica Meltzer 阅读语法",
    titleJa: "公式 Digital SAT スタディガイド＆対策本",
    descKo: "미국 상위권 대학 1500+ 합격생들이 가장 많이 추천한 Digital SAT 공식 기출·리딩 교재.",
    descEn: "Top-recommended Digital SAT prep books cited by 1500+ scorers in CrossAdmit's dataset.",
    descZh: "CrossAdmit 1500+高分录取生最常推荐的机考SAT官方教材。",
    descJa: "CrossAdmit合格者（1500+点層）が最も推奨するDigital SAT公式問題集。",
    searchQuery: "Official Digital SAT Study Guide College Board Erica Meltzer",
    searchQueryJa: "Official Digital SAT Study Guide",
  },
  {
    id: "book-med-littmann",
    category: "books",
    tracks: ["med", "dent", "vet"],
    emoji: "🩺",
    badge: "MED SCHOOL #1",
    accentBg: "#CCFBF1",
    titleKo: "3M Littmann Classic III 청진기 (의대·예과·임상 표준)",
    titleEn: "3M Littmann Classic III Monitoring Stethoscope",
    titleZh: "3M Littmann Classic III 听诊器（医学院标配）",
    titleJa: "3M リットマン クラシックIII 聴診器（医学部定番）",
    descKo: "전 세계 의대 합격생 화이트코트 세리머니·임상실습 필수 표준 청진기.",
    descEn: "The gold-standard stethoscope for incoming medical students and White Coat Ceremony gifts.",
    descZh: "全球医学院新生白大褂仪式与临床实习标准听诊器。",
    descJa: "世界中の医学生・臨床実習で選ばれる標準モデル聴診器。",
    searchQuery: "3M Littmann Classic III Monitoring Stethoscope",
    searchQueryJa: "リットマン クラシックIII 聴診器",
  },
  {
    id: "book-med-mcat",
    category: "books",
    tracks: ["med", "dent", "pharm"],
    emoji: "🧬",
    badge: "PRE-MED / MD",
    accentBg: "#D1FAE5",
    titleKo: "Kaplan MCAT 7권 풀세트 & First Aid USMLE Step 1",
    titleEn: "Kaplan MCAT Complete 7-Book Set & First Aid USMLE",
    titleZh: "Kaplan MCAT 7本全套教材 & First Aid USMLE",
    titleJa: "Kaplan MCAT 7冊セット＆First Aid USMLE",
    descKo: "미국 의전원(MD/DO) 합격을 위한 MCAT 종합 7권 세트 및 의대 본과 바이블 First Aid.",
    descEn: "Complete 7-book MCAT subject review set and First Aid USMLE essential for pre-med & MD tracks.",
    descZh: "北美医学院申请MCAT全科7册套装及医学考试圣经First Aid。",
    descJa: "米国医学部受験の王道MCAT7冊セット＆USMLE必携書。",
    searchQuery: "Kaplan MCAT Complete 7-Book Subject Review",
    searchQueryJa: "Kaplan MCAT Complete 7-Book",
  },
  {
    id: "book-law-lsat",
    category: "books",
    tracks: ["law"],
    emoji: "⚖️",
    badge: "LAW SCHOOL / JD",
    accentBg: "#E0E7FF",
    titleKo: "PowerScore LSAT Bible & The Loophole (로스쿨 T14 필독)",
    titleEn: "PowerScore LSAT Logical Reasoning Bible & The Loophole",
    titleZh: "PowerScore LSAT 圣经 & The Loophole（法学院T14必备）",
    titleJa: "PowerScore LSAT バイブル＆ロースクール対策本",
    descKo: "미국 T14 로스쿨 170+ 고득점자들이 꼽는 LSAT 논리추론 필독서 및 1L 입학 전 필독 가이드.",
    descEn: "Top-rated LSAT prep bibles and 1L prep guides trusted by T14 law school admits.",
    descZh: "美国T14法学院170+高分录取者高频推荐的LSAT核心教材。",
    descJa: "米国T14ロースクール合格者が定番として挙げるLSAT対策書。",
    searchQuery: "PowerScore LSAT Logical Reasoning Bible Loophole",
    searchQueryJa: "PowerScore LSAT Bible",
  },
  {
    id: "book-mba-gmat",
    category: "books",
    tracks: ["mba"],
    emoji: "💼",
    badge: "M7 MBA / GMAT",
    accentBg: "#FEF3C7",
    titleKo: "GMAT Official Guide Focus Edition & Case in Point",
    titleEn: "GMAT Official Guide Focus Edition & Case in Point",
    titleZh: "GMAT Focus 官方指南 & Case in Point（M7商学院）",
    titleJa: "GMAT Focus 公式ガイド＆Case in Point (MBA必携)",
    descKo: "하버드·스탠포드·와튼 등 M7 MBA 입시 GMAT Focus 공식 문제집 및 컨설팅 케이스 인터뷰 바이블.",
    descEn: "Official GMAT Focus Edition bundle plus consulting interview prep for incoming MBA admits.",
    descZh: "M7顶级商学院GMAT Focus官方真题集及管理咨询案例面试圣经。",
    descJa: "M7 MBA受験のGMAT Focus公式ガイド＆ケース面接必携本。",
    searchQuery: "GMAT Official Guide Focus Edition bundle",
    searchQueryJa: "GMAT Official Guide Focus Edition",
  },
  {
    id: "book-grad-gre",
    category: "books",
    tracks: ["grad"],
    emoji: "🔬",
    badge: "MS / PhD",
    accentBg: "#EDE9FE",
    titleKo: "ETS Official GRE Super Power Pack & 대학원 연구 필독서",
    titleEn: "ETS Official GRE Super Power Pack (MS / PhD)",
    titleZh: "ETS 官方 GRE 备考套装（硕博申请必备）",
    titleJa: "ETS 公式 GRE スーパーパワーパック (大学院留学)",
    descKo: "미국·유럽 석박사(MS/PhD) 지원 필수 ETS 공식 GRE 기출 3권 합본 패키지.",
    descEn: "Official 3-book ETS GRE prep bundle for competitive MS & PhD graduate admissions.",
    descZh: "欧美理工与社科硕博申请必刷ETS官方GRE三件套。",
    descJa: "海外大学院（MS/PhD）出願に向けたETS公式GRE対策3冊セット。",
    searchQuery: "ETS Official GRE Super Power Pack",
    searchQueryJa: "ETS Official GRE Super Power Pack",
  },

  // ── 5. STUDY IN KOREA ARRIVAL ESSENTIALS (4%–4.5%) ──
  {
    id: "kr-ttmik",
    category: "korea",
    tracks: ["undergrad", "grad", "all"],
    emoji: "📖",
    badge: "KOREAN #1",
    accentBg: "#DCFCE7",
    titleKo: "Talk To Me In Korean (TTMIK) 한국어 교재 & 워크북",
    titleEn: "Talk To Me In Korean (TTMIK) Textbook & Workbook",
    titleZh: "Talk To Me In Korean 韩国语畅销教材与练习册",
    titleJa: "Talk To Me In Korean 韓国語テキスト＆ワークブック",
    descKo: "외국인 유학생 아마존 한국어 베스트셀러 1위. 입국 전 기초 회화·문법을 가장 쉽게 끝내는 시리즈.",
    descEn: "Amazon's #1 Korean language series for international students preparing for Seoul campus life.",
    descZh: "亚马逊畅销榜第一的外国人学韩语教材，赴韩前快速打牢口语与语法。",
    descJa: "韓国留学前の独学に大人気のベストセラー韓国語教材シリーズ。",
    searchQuery: "Talk To Me In Korean Level 1 textbook workbook",
    searchQueryJa: "韓国語 テキスト TOPIK 入門 できる韓国語",
  },
  {
    id: "kr-topik",
    category: "korea",
    tracks: ["undergrad", "grad", "all"],
    emoji: "🏆",
    badge: "GKS / SCHOLARSHIP",
    accentBg: "#FEF08A",
    titleKo: "TOPIK II 중·고급 기출 문제집 & 필수 어휘집 (장학금 대비)",
    titleEn: "TOPIK II Official Practice Tests & Vocabulary Guide",
    titleZh: "TOPIK II 中高级真题集与高频词汇（奖学金冲刺）",
    titleJa: "TOPIK II 公式過去問・単語集（奨学金対策）",
    descKo: "한국 대학 외국인 등록금 30~100% 감면 장학금 기준인 TOPIK 4~6급 취득 핵심 수험서.",
    descEn: "Target TOPIK Level 4–6 to unlock 30%–100% international tuition scholarships at Korean universities.",
    descZh: "冲刺韩国大学30%–100%学费减免奖学金（TOPIK 4–6级）必备真题书。",
    descJa: "韓国大学の学費減免奨学金（TOPIK4〜6級）取得に必須の対策本。",
    searchQuery: "TOPIK II Korean proficiency test study guide book",
    searchQueryJa: "TOPIK II 韓国語能力試験 過去問 単語",
  },
  {
    id: "kr-adapter",
    category: "korea",
    tracks: ["undergrad", "grad", "all"],
    emoji: "🔋",
    badge: "220V TYPE C/F",
    accentBg: "#BAE6FD",
    titleKo: "한국 220V (Type C/F) 접지 멀티어댑터 + USB-C PD",
    titleEn: "South Korea Type C/F 220V Travel Power Adapter",
    titleZh: "韩国 220V 欧标/德标(Type C/F) USB-C 转换插头",
    titleJa: "韓国 220V (SE/Cタイプ) USB-C 変換プラグ",
    descKo: "미국(110V)·일본(100V)·영국에서 한국 유학 올 때 노트북·폰을 안전하게 쓰는 Type F 접지 어댑터.",
    descEn: "Grounded Type C/F power adapter with USB-C PD ports essential for US, UK & Japan laptops in Korea.",
    descZh: "美标/英标/日标设备赴韩留学必备安全接地转换插头（带USB-C快充）。",
    descJa: "日本・米国から韓国留学へ行く際の必須SE/Cタイプ変換プラグ。",
    searchQuery: "South Korea travel power adapter Type F C USB C",
    searchQueryJa: "韓国 変換プラグ SEタイプ Cタイプ USB-C",
  },
  {
    id: "kr-packing",
    category: "korea",
    tracks: ["undergrad", "grad", "all"],
    emoji: "🧳",
    badge: "FLIGHT PREP",
    accentBg: "#FED7AA",
    titleKo: "유학 장기체류 압축 파우치 세트 + 디지털 수하물 저울",
    titleEn: "Compression Packing Cubes & Digital Luggage Scale",
    titleZh: "长途留学压缩收纳袋 + 便携电子行李秤",
    titleJa: "長期留学 圧縮パッキングキューブ＆携帯ラゲッジスケール",
    descKo: "23kg 수하물 초과 요금을 막고 사계절 옷을 깔끔하게 압축하는 유학생 출국 필수 세트.",
    descEn: "Save $100+ in airline overweight baggage fees and pack four seasons of clothes into two suitcases.",
    descZh: "避免机场超重罚款，把四季衣物轻松装进两个托运箱。",
    descJa: "超過手荷物料金を防ぎ、四季の服をコンパクトに収める留学定番セット。",
    searchQuery: "compression packing cubes digital luggage scale travel",
    searchQueryJa: "旅行 圧縮トラベルポーチ ラゲッジスケール",
  },
];

export function getAmazonItemsByCategory(
  category: AmazonStoreCategory | "all"
): AmazonStudentItem[] {
  if (category === "all") return AMAZON_STUDENT_ITEMS;
  return AMAZON_STUDENT_ITEMS.filter((i) => i.category === category);
}

export function getAmazonPicksForTrack(track?: string | null, limit = 4): AmazonStudentItem[] {
  const t = (track || "").toLowerCase();
  if (t === "med" || t === "dent" || t === "pharm" || t === "oriental" || t === "vet") {
    const picked = AMAZON_STUDENT_ITEMS.filter(
      (i) => i.id.startsWith("book-med-") || i.id === "tech-ipad-pencil" || i.id === "tech-anc-headphones"
    );
    return picked.slice(0, limit);
  }
  if (t === "law") {
    const picked = AMAZON_STUDENT_ITEMS.filter(
      (i) => i.id === "book-law-lsat" || i.id === "tech-anc-headphones" || i.id === "merch-backpack" || i.id === "dorm-desk-lamp"
    );
    return picked.slice(0, limit);
  }
  if (t === "mba") {
    const picked = AMAZON_STUDENT_ITEMS.filter(
      (i) => i.id === "book-mba-gmat" || i.id === "tech-anker-gan" || i.id === "tech-anc-headphones" || i.id === "merch-backpack"
    );
    return picked.slice(0, limit);
  }
  if (t === "grad") {
    const picked = AMAZON_STUDENT_ITEMS.filter(
      (i) => i.id === "book-grad-gre" || i.id === "tech-portable-ssd" || i.id === "tech-anc-headphones" || i.id === "tech-anker-gan"
    );
    return picked.slice(0, limit);
  }
  return AMAZON_STUDENT_ITEMS.filter((i) =>
    ["book-sat-prep", "merch-ivy-hoodie", "dorm-mattress-topper", "tech-anc-headphones"].includes(i.id)
  ).slice(0, limit);
}

export function trackAmazonClick(
  itemId: string,
  country: AmazonCountryCode,
  sourcePath: string,
  lang: string
): void {
  try {
    const payload = JSON.stringify({
      partnerId: `amazon_${country.toLowerCase()}_${itemId}`,
      context: "amazon_store",
      sourcePath,
      lang,
    });
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon("/api/affiliate/click", payload);
      return;
    }
    void fetch("/api/affiliate/click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    });
  } catch {
    // non-blocking
  }
}
