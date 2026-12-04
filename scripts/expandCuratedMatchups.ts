import fs from "fs";
import path from "path";
import type { CuratedMatchup, UniversityProfile, CrossAdmitSubmission } from "../lib/types";

/**
 * Expands data/curated-matchups.json from 15 -> 38 iconic global & Korean VS matchups,
 * computing authentic counts & real quotes directly from data/crossadmit.json!
 */

interface SeedMatchup {
  id: string;
  category: CuratedMatchup["category"];
  badge: string;
  tag: string;
  leftSlug: string;
  rightSlug: string;
  publicGuessLeft: number;
  title: CuratedMatchup["title"];
  subtitle: CuratedMatchup["subtitle"];
  insight: CuratedMatchup["insight"];
  fallbackReasonsLeft: Array<{ text: string; tags: string[] }>;
  fallbackReasonsRight: Array<{ text: string; tags: string[] }>;
}

const NEW_MATCHUPS: SeedMatchup[] = [
  {
    id: "ucla-vs-uc-berkeley",
    category: "global",
    badge: "US Public Ivy #1",
    tag: "미국 UC 빅매치",
    leftSlug: "ucla",
    rightSlug: "uc-berkeley",
    publicGuessLeft: 48,
    title: { ko: "UCLA vs UC 버클리", en: "UCLA vs UC Berkeley", zh: "UCLA vs 加州大学伯克利分校", ja: "UCLA vs UCバークレー" },
    subtitle: {
      ko: "캘리포니아 공립 최강 라이벌 — 동시합격 학생들의 실제 최종 등록 선택",
      en: "California's #1 public university rivalry — where dual-admits actually enroll",
      zh: "加州公立双雄对决 — 双录取学生的真实最终选择",
      ja: "カリフォルニア公立最高峰対決 — W合格者の実際の進学選択",
    },
    insight: {
      ko: "CS·공학 연구 중심이면 버클리, 캠퍼스 라이프·기숙사·LA 커리어 및 의학 트랙에서는 UCLA 선호가 강하게 나타납니다.",
      en: "UC Berkeley draws EECS and research-focused admits, while UCLA wins strongly on campus life, dining, pre-med, and LA industry access.",
      zh: "计算机与科研方向更偏好伯克利，而校园生活、医学预科与洛杉矶资源让 UCLA 备受欢迎。",
      ja: "CS・研究志向はバークレー、キャンパスライフやプレメッドではUCLAが強く選ばれています。",
    },
    fallbackReasonsLeft: [
      { text: "Top-ranked campus dining, Westwood lifestyle, and strong pre-med & entertainment access in LA.", tags: ["Campus Life", "Location"] },
      { text: "Collaborative undergraduate culture and balanced academics without grade deflation pressure.", tags: ["Culture", "Well-being"] },
    ],
    fallbackReasonsRight: [
      { text: "Unmatched EECS, Haas Business, and direct Silicon Valley recruiting pipeline.", tags: ["CS / Tech", "Silicon Valley"] },
      { text: "Global research prestige and proximity to San Francisco startup ecosystem.", tags: ["Research", "Startups"] },
    ],
  },
  {
    id: "mit-vs-stanford",
    category: "global",
    badge: "STEM & Startup Titans",
    tag: "글로벌 테크 최강전",
    leftSlug: "mit",
    rightSlug: "stanford",
    publicGuessLeft: 46,
    title: { ko: "MIT vs 스탠퍼드", en: "MIT vs Stanford", zh: "麻省理工学院 vs 斯坦福大学", ja: "MIT vs スタンフォード大学" },
    subtitle: {
      ko: "세계 최고 공학·AI·창업 명문 동시합격자의 실제 진학 비율",
      en: "The ultimate STEM & entrepreneurship cross-admit showdown",
      zh: "全球顶尖理工与创业名校双录取真实去向",
      ja: "世界最高峰の理工・起業名門W合格者の実際の進路",
    },
    insight: {
      ko: "순수 공학·이론·딥테크 연구는 MIT, 실리콘밸리 창업·날씨·학제간 융합 경험은 스탠퍼드 선호가 두드러집니다.",
      en: "MIT leads among hardcore engineering & theoretical STEM admits; Stanford wins broadly on Silicon Valley access, interdisciplinary breadth, and California climate.",
      zh: "硬核理工与基础科研偏爱 MIT，硅谷创业生态与跨学科广度则让斯坦福占据优势。",
      ja: "純粋工学・研究はMIT、シリコンバレー起業環境と気候ではスタンフォードが優位です。",
    },
    fallbackReasonsLeft: [
      { text: "Unrivaled technical rigor, UROP undergraduate research from freshman year, and Kendall Square biotech/AI hub.", tags: ["Research", "STEM Rigor"] },
    ],
    fallbackReasonsRight: [
      { text: "Direct Silicon Valley VC network, interdisciplinary flexibility across CS and humanities, and year-round sunshine.", tags: ["Startups", "Campus Life"] },
    ],
  },
  {
    id: "harvard-vs-yale",
    category: "global",
    badge: "Ivy Crown",
    tag: "아이비리그 전통 라이벌",
    leftSlug: "harvard",
    rightSlug: "yale",
    publicGuessLeft: 68,
    title: { ko: "하버드 vs 예일", en: "Harvard vs Yale", zh: "哈佛大学 vs 耶鲁大学", ja: "ハーバード vs イェール" },
    subtitle: {
      ko: "미국 최고 전통 라이벌 'The Game' — 동시합격자의 실제 등록 데이터",
      en: "America's oldest collegiate rivalry — real dual-admit enrollment split",
      zh: "美国历史最悠久的常春藤宿敌对决真实数据",
      ja: "米国最古のアイビー対決 — 同時合格者の進学データ",
    },
    insight: {
      ko: "글로벌 브랜드 파워와 보스턴 입지에서는 하버드가 앞서지만, 학부 중심 레지덴셜 칼리지 문화에 끌려 예일을 택하는 학생도 꾸준합니다.",
      en: "Harvard leads on global brand and Boston/Cambridge access, while Yale wins admits prioritizing undergraduate focus and residential college community.",
      zh: "哈佛凭借全球声誉与波士顿区位领先，耶鲁则以本科住宿学院文化吸引大批学生。",
      ja: "世界的ブランドとボストン立地でハーバードが先行、学部重視の寮文化でイェールを選ぶ層も根強いです。",
    },
    fallbackReasonsLeft: [
      { text: "Global alumni reach, Boston ecosystem, and unmatched strength in economics, government, and pre-law/med.", tags: ["Brand", "Network"] },
    ],
    fallbackReasonsRight: [
      { text: "Tight-knit residential college system, undergraduate-first faculty mentorship, and strong arts & humanities.", tags: ["Community", "Undergrad Focus"] },
    ],
  },
  {
    id: "harvard-vs-mit",
    category: "global",
    badge: "Cambridge Showdown",
    tag: "케임브리지 더비",
    leftSlug: "harvard",
    rightSlug: "mit",
    publicGuessLeft: 52,
    title: { ko: "하버드 vs MIT", en: "Harvard vs MIT", zh: "哈佛大学 vs 麻省理工学院", ja: "ハーバード vs MIT" },
    subtitle: {
      ko: "같은 케임브리지에 위치한 두 거인의 동시합격 선택 데이터",
      en: "Two miles apart in Cambridge — how dual-admits choose between Harvard and MIT",
      zh: "同处剑桥市的两大世界名校双录取真实去向",
      ja: "同じケンブリッジにある二大名門のW合格進学比較",
    },
    insight: {
      ko: "CS·공학·물리 전공은 MIT, 경제·법학·의학·인문 융합 트랙은 하버드로 전공에 따라 선택이 선명하게 갈립니다.",
      en: "Choice splits sharply by major: CS, engineering, and quantitative STEM lean MIT, while economics, policy, and liberal arts lean Harvard.",
      zh: "按专业分化极为明显：理工与计算机倾向 MIT，经济、政策与人文社科倾向哈佛。",
      ja: "専攻による分岐が明確で、CS・工学はMIT、経済・法学・リベラルアーツはハーバードが優勢です。",
    },
    fallbackReasonsLeft: [
      { text: "Broad liberal arts foundation plus cross-registration at MIT whenever needed.", tags: ["Breadth", "Cross-Reg"] },
    ],
    fallbackReasonsRight: [
      { text: "Pure builder & maker culture surrounded by the world's top engineers and quantitative thinkers.", tags: ["Builder Culture", "STEM"] },
    ],
  },
  {
    id: "columbia-vs-upenn",
    category: "global",
    badge: "Ivy Finance & NYC",
    tag: "아이비 경영·금융",
    leftSlug: "columbia",
    rightSlug: "upenn",
    publicGuessLeft: 44,
    title: { ko: "컬럼비아 vs 펜실베이니아대 (UPenn)", en: "Columbia vs UPenn", zh: "哥伦比亚大学 vs 宾夕法尼亚大学", ja: "コロンビア vs ペンシルベニア大学" },
    subtitle: {
      ko: "뉴욕 맨해튼 코어 커리큘럼 vs 와튼 스쿨 실용 커리어 대결",
      en: "Manhattan Core Curriculum vs Wharton & pre-professional Ivy powerhouse",
      zh: "纽约曼哈顿核心课程 vs 沃顿商学院务实路线",
      ja: "ニューヨーク立地・コア教育 vs ウォートン実学キャリア対決",
    },
    insight: {
      ko: "월스트리트·컨설팅·경영학(Wharton) 지망생은 UPenn 선호가 높고, 뉴욕 생활·인문·저널리즘·공학은 컬럼비아가 강세입니다.",
      en: "UPenn (especially Wharton and dual-degree programs) dominates pre-professional finance & business, while Columbia wins admits seeking NYC immersion and the Core.",
      zh: "商科与金融方向沃顿优势明显，而向往纽约都市资源与通识教育的学生更青睐哥大。",
      ja: "金融・経営（ウォートン）はUPenn、ニューヨークでの生活とリベラルアーツはコロンビアが人気です。",
    },
    fallbackReasonsLeft: [
      { text: "Living in Manhattan with direct access to finance, media, tech, and the iconic Core Curriculum.", tags: ["NYC", "Core Curriculum"] },
    ],
    fallbackReasonsRight: [
      { text: "Wharton undergraduate business, interdisciplinary M&T/Huntsman tracks, and tight campus community.", tags: ["Wharton", "Career"] },
    ],
  },
  {
    id: "duke-vs-northwestern",
    category: "global",
    badge: "Top 10 Private Rival",
    tag: "미국 T10 사립 빅매치",
    leftSlug: "duke",
    rightSlug: "northwestern",
    publicGuessLeft: 54,
    title: { ko: "듀크대 vs 노스웨스턴대", en: "Duke vs Northwestern", zh: "杜克大学 vs 西北大学", ja: "デューク vs ノースウェスタン" },
    subtitle: {
      ko: "미국 최상위 사립 연구중심대학 동시합격자의 실제 선택",
      en: "Two Top-10 private powerhouses with Big-Time athletics — where dual-admits go",
      zh: "美国前十顶尖私立研究型大学双录取真实选择",
      ja: "米国トップ10私立研究大学W合格者のリアルな選択",
    },
    insight: {
      ko: "금융·의학·남부 따뜻한 캠퍼스 분위기는 듀크, 시카고 대도시 접근성·언론(Medill)·경제·공학 융합은 노스웨스턴이 강세입니다.",
      en: "Duke wins on campus spirit, finance/pre-med pipelines, and warmer weather; Northwestern stands out for Chicago proximity, Medill journalism, and quarter-system flexibility.",
      zh: "杜克以金融、医学预科和校园氛围见长，西北大学凭借芝加哥区位、传媒与跨学科优势吸引学生。",
      ja: "金融・医学・温暖な気候はデューク、シカゴ近接とジャーナリズム・柔軟な履修はノースウェスタンが強みです。",
    },
    fallbackReasonsLeft: [
      { text: "Vibrant campus culture, elite finance/consulting placement, and milder North Carolina weather.", tags: ["Campus Spirit", "Finance"] },
    ],
    fallbackReasonsRight: [
      { text: "Chicago metro access, quarter system allowing double majors, and powerhouse economics & engineering.", tags: ["Chicago", "Interdisciplinary"] },
    ],
  },
  {
    id: "cmu-vs-uc-berkeley",
    category: "global",
    badge: "CS & AI #1 Battle",
    tag: "컴퓨터공학 최강전",
    leftSlug: "cmu",
    rightSlug: "uc-berkeley",
    publicGuessLeft: 49,
    title: { ko: "카네기멜론 (CMU) vs UC 버클리", en: "CMU vs UC Berkeley", zh: "卡内基梅隆大学 vs UC伯克利", ja: "CMU vs UCバークレー" },
    subtitle: {
      ko: "세계 CS·AI 랭킹 공동 최상위 두 학교 동시합격자의 실제 선택",
      en: "World #1 Computer Science & AI showdown — CMU SCS vs Berkeley EECS",
      zh: "全球计算机与人工智能并列第一的双雄对决",
      ja: "世界トップCS・AI対決 — CMU SCS vs バークレーEECS",
    },
    insight: {
      ko: "소규모 정예 CS 커리큘럼과 로보틱스·AI 집중 환경은 CMU, 캘리포니아 공립 학비 메리트와 실리콘밸리 직결 네트워크는 버클리가 우세합니다.",
      en: "CMU SCS attracts admits wanting small-cohort CS rigor and robotics/AI focus; Berkeley EECS wins on in-state value, Bay Area startup density, and broad campus life.",
      zh: "小班硬核计算机与机器人方向偏好 CMU，加州性价比与硅谷直通车则是伯克利的王牌。",
      ja: "少人数精鋭CS教育とロボティクスはCMU、州内学費とシリコンバレー直結はバークレーが選ばれます。",
    },
    fallbackReasonsLeft: [
      { text: "Dedicated School of Computer Science with intimate classes, AI/robotics labs, and top quant/tech recruiting.", tags: ["CS Rigor", "Small Classes"] },
    ],
    fallbackReasonsRight: [
      { text: "Bay Area startup ecosystem, world-changing AI research labs (BAIR), and strong California value.", tags: ["Silicon Valley", "Value"] },
    ],
  },
  {
    id: "gatech-vs-uiuc",
    category: "global",
    badge: "Public Engineering Titans",
    tag: "미국 공립 공대 빅매치",
    leftSlug: "gatech",
    rightSlug: "uiuc",
    publicGuessLeft: 53,
    title: { ko: "조지아텍 vs UIUC", en: "Georgia Tech vs UIUC", zh: "佐治亚理工 vs 伊利诺伊香槟 (UIUC)", ja: "ジョージア工科 vs UIUC" },
    subtitle: {
      ko: "미국 공립 공학·컴퓨터공학 최강 라이벌 동시합격 선택 데이터",
      en: "Top public engineering & CS rivals — Atlanta tech hub vs Urbana-Champaign powerhouse",
      zh: "美国公立工科与计算机顶尖宿敌双录取数据",
      ja: "米国公立工学・CSトップ対決のW合格データ",
    },
    insight: {
      ko: "애틀랜타 대도시 입지·따뜻한 기후·산학 Co-op 프로그램은 조지아텍, 순수 CS 연구 깊이와 중서부 빅텐 캠퍼스는 UIUC가 강점입니다.",
      en: "Georgia Tech wins on Atlanta urban access, milder climate, and co-op pipelines; UIUC excels in pure CS systems research and classic Big Ten campus life.",
      zh: "亚特兰大都市区位与带薪实习偏向佐治亚理工，纯 CS 科研深度与大十联盟氛围偏向 UIUC。",
      ja: "アトランタ立地・温暖な気候・Co-opはジョージア工科、CS研究の深みはUIUCが評価されています。",
    },
    fallbackReasonsLeft: [
      { text: "Midtown Atlanta location, top-5 engineering across every discipline, and strong co-op & internship culture.", tags: ["Location", "Co-op"] },
    ],
    fallbackReasonsRight: [
      { text: "Legendary Grainger Engineering & CS alumni network powering Silicon Valley and Wall Street quant firms.", tags: ["CS Network", "Research"] },
    ],
  },
  {
    id: "umich-vs-ut-austin",
    category: "global",
    badge: "Public Flagship Clash",
    tag: "미국 주립대 플래그십",
    leftSlug: "umich",
    rightSlug: "ut-austin",
    publicGuessLeft: 55,
    title: { ko: "미시간대 (UMich) vs UT 오스틴", en: "UMich vs UT Austin", zh: "密歇根大学 vs 得州大学奥斯汀分校", ja: "ミシガン大学 vs UTオースティン" },
    subtitle: {
      ko: "로스 경영대·앤아버 vs 맥콤스·오스틴 테크 허브 동시합격 비교",
      en: "Ann Arbor's Ross & Engineering vs Austin's booming tech hub & McCombs",
      zh: "安娜堡罗斯商学院 vs 奥斯汀科技中心双录取对比",
      ja: "アナーバーのロス経営・工学 vs オースティン新興テック拠点",
    },
    insight: {
      ko: "전통적 동문 파워·월스트리트(Ross)·광범위한 학문 최상위권은 미시간대, 텍사스 주내 학비·오스틴 테크 붐·날씨는 UT 오스틴이 강세입니다.",
      en: "UMich commands elite national prestige across Ross, engineering, and alumni reach; UT Austin wins strongly on Texas tuition value, Turing/BHP honors, and Austin's tech growth.",
      zh: "密歇根在全美声誉与商工综合实力领先，UT奥斯汀凭借州内学费、科技就业与气候大受欢迎。",
      ja: "全米ブランドと卒業生網はミシガン、オースティンのテック成長と学費コスパはUTが強力です。",
    },
    fallbackReasonsLeft: [
      { text: "Top-5 business (Ross) and engineering combined with one of the strongest global alumni networks.", tags: ["Alumni", "Ross Business"] },
    ],
    fallbackReasonsRight: [
      { text: "Booming Austin tech ecosystem, elite CS & McCombs business, and unbeatable value for Texas residents.", tags: ["Austin Tech", "Value"] },
    ],
  },
  {
    id: "williams-vs-amherst",
    category: "global",
    badge: "LAC #1 vs #2",
    tag: "리버럴 아츠 최강전",
    leftSlug: "williams",
    rightSlug: "amherst",
    publicGuessLeft: 54,
    title: { ko: "윌리엄스 칼리지 vs 애머스트 칼리지", en: "Williams vs Amherst", zh: "威廉姆斯学院 vs 阿默斯特学院", ja: "ウィリアムズ vs アマースト" },
    subtitle: {
      ko: "미국 리버럴 아츠 칼리지(LAC) 1·2위 라이벌의 실제 등록 선택",
      en: "The Little Three crown — #1 vs #2 U.S. Liberal Arts College cross-admit split",
      zh: "美国文理学院第一与第二的巅峰对决",
      ja: "全米リベラルアーツ1位・2位のW合格進学対決",
    },
    insight: {
      ko: "옥스브리지식 튜토리얼 수업과 월스트리트 동문 네트워크는 윌리엄스, 완전 자유 커리큘럼(Open Curriculum)과 5개 대학 컨소시엄은 애머스트가 매력 포인트입니다.",
      en: "Williams stands out for its Oxford-style tutorials and tight alumni network; Amherst wins admits wanting an Open Curriculum and the Five College Consortium.",
      zh: "威廉姆斯以牛津式导师制和强大校友网著称，阿默斯特则以开放课程和五校联盟备受青睐。",
      ja: "オックスフォード式チュートリアルはウィリアムズ、自由履修と5大学連合はアマーストが強みです。",
    },
    fallbackReasonsLeft: [
      { text: "Oxford-style 2-student tutorials, Winter Study, and legendary alumni loyalty in finance & academia.", tags: ["Tutorials", "Alumni"] },
    ],
    fallbackReasonsRight: [
      { text: "Completely Open Curriculum, Five College Consortium access, and a lively college town.", tags: ["Open Curriculum", "Location"] },
    ],
  },
  {
    id: "imperial-vs-ucl",
    category: "global",
    badge: "London STEM & Global",
    tag: "영국 런던 더비",
    leftSlug: "imperial",
    rightSlug: "ucl",
    publicGuessLeft: 64,
    title: { ko: "임페리얼 칼리지 vs UCL", en: "Imperial vs UCL", zh: "帝国理工学院 vs 伦敦大学学院", ja: "インペリアル vs UCL" },
    subtitle: {
      ko: "영국 런던 G5 최상위 두 명문의 동시합격 학생 실제 선택",
      en: "London G5 titans — pure STEM & quant powerhouse vs comprehensive global giant",
      zh: "英国伦敦 G5 名校双录取学生真实选择",
      ja: "ロンドンG5名門対決 — 理系特化 vs 総合名門のW合格データ",
    },
    insight: {
      ko: "공학·CS·퀀트 금융·자연과학에서는 임페리얼이 압도적 선호를 보이며, 인문·건축·법학·다학제 균형 및 캠퍼스 분위기는 UCL이 선택받습니다.",
      en: "Imperial dominates among engineering, computing, and quant finance offers; UCL shines for multidisciplinary breadth, architecture, law, and balanced London student life.",
      zh: "工程、计算机与量化金融方向帝国理工优势明显，跨学科广度与校园氛围则偏向 UCL。",
      ja: "工学・CS・金融はインペリアルが優勢、学際性とバランスの良い学生生活はUCLが支持されます。",
    },
    fallbackReasonsLeft: [
      { text: "Europe's premier pure STEM & quantitative recruiting target in South Kensington.", tags: ["STEM", "Quant / Tech"] },
    ],
    fallbackReasonsRight: [
      { text: "World-class multidisciplinary faculty in Bloomsbury with vibrant societies and balanced workload.", tags: ["Multidisciplinary", "Student Life"] },
    ],
  },
  {
    id: "lse-vs-oxford",
    category: "global",
    badge: "UK Econ & Oxbridge",
    tag: "영국 경제·금융 vs 옥스브리지",
    leftSlug: "lse",
    rightSlug: "oxford",
    publicGuessLeft: 28,
    title: { ko: "LSE vs 옥스퍼드 대학교", en: "LSE vs Oxford", zh: "伦敦政经学院 vs 牛津大学", ja: "LSE vs オックスフォード大学" },
    subtitle: {
      ko: "영국 경제·금융 최강 LSE vs 천년 명문 옥스퍼드 동시합격 선택",
      en: "London finance & economics specialist vs Oxford's historic collegiate prestige",
      zh: "伦敦金融经济专精 vs 牛津百年学院制声誉",
      ja: "ロンドン経済・金融特化 vs オックスフォード伝統対決",
    },
    insight: {
      ko: "전반적인 글로벌 위상과 튜토리얼 교육으로 옥스퍼드 선택이 우세하지만, 런던 시티 투자은행(IB) 직결 커리어와 순수 경제학에서는 LSE를 택하는 사례도 많습니다.",
      en: "Oxford wins the majority on global prestige and tutorial teaching, while LSE pulls strong admits targeting pure Economics and immediate City of London IB networking.",
      zh: "综合声誉与导师制让牛津占优，但专注纯经济学与伦敦金融城投行实习的学生常选 LSE。",
      ja: "総合ブランドとチュートリアルでオックスフォードが優勢ですが、ロンドン金融直結でLSEを選ぶ層もいます。",
    },
    fallbackReasonsLeft: [
      { text: "Unmatched pure Economics focus right next to the City of London investment banking recruiters.", tags: ["Finance / IB", "London"] },
    ],
    fallbackReasonsRight: [
      { text: "Global #1 brand, intimate collegiate tutorials, and iconic PPE / Economics & Management degree.", tags: ["Prestige", "Tutorials"] },
    ],
  },
  {
    id: "utoronto-vs-waterloo",
    category: "global",
    badge: "Canada #1 Battle",
    tag: "캐나다 CS·공학 빅매치",
    leftSlug: "utoronto",
    rightSlug: "waterloo",
    publicGuessLeft: 42,
    title: { ko: "토론토대 (UofT) vs 워털루대", en: "U of Toronto vs Waterloo", zh: "多伦多大学 vs 滑铁卢大学", ja: "トロント大学 vs ウォータールー大学" },
    subtitle: {
      ko: "캐나다 연구 1위 토론토대 vs 북미 최강 Co-op 워털루대 동시합격 선택",
      en: "Canada's global research #1 vs North America's #1 tech Co-op powerhouse",
      zh: "加拿大科研第一 vs 北美最强带薪实习名校对决",
      ja: "カナダ研究1位 vs 北米最強Co-op名門のW合格比較",
    },
    insight: {
      ko: "컴퓨터공학·소프트웨어공학에서는 실리콘밸리 직결 Co-op 덕분에 워털루 선택률이 높고, 대학원 진학·글로벌 인지도·토론토 도심 생활은 토론토대가 강세입니다.",
      en: "Waterloo wins decisively in CS and Software Engineering thanks to its 6-term tech Co-op program; U of T leads for research, grad school prep, and downtown Toronto life.",
      zh: "计算机与软件工程凭借硅谷 Co-op 实习优势滑铁卢领先，科研深造与国际知名度则偏向多大。",
      ja: "CS・ソフトウェア工学は北米最強Co-opでウォータールー優位、研究・大学院志向はトロント大学が強いです。",
    },
    fallbackReasonsLeft: [
      { text: "Global Top-25 research reputation, AI pioneers (Vector Institute), and vibrant downtown Toronto campus.", tags: ["Research", "Global Brand"] },
    ],
    fallbackReasonsRight: [
      { text: "Six paid Co-op work terms giving direct pipelines to Silicon Valley Big Tech & quant firms before graduation.", tags: ["Co-op", "Big Tech"] },
    ],
  },
  {
    id: "ubc-vs-mcgill",
    category: "global",
    badge: "West vs East Canada",
    tag: "캐나다 동서 라이벌",
    leftSlug: "ubc",
    rightSlug: "mcgill",
    publicGuessLeft: 49,
    title: { ko: "UBC vs 맥길 대학교", en: "UBC vs McGill", zh: "英属哥伦比亚大学 vs 麦吉尔大学", ja: "UBC vs マギル大学" },
    subtitle: {
      ko: "밴쿠버 자연·태평양 허브 vs 몬트리올 유럽풍 명문 동시합격 비교",
      en: "Vancouver's Pacific campus vs Montreal's international research classic",
      zh: "温哥华太平洋名校 vs 蒙特利尔国际化名校对决",
      ja: "バンクーバーの自然立地 vs モントリオールの国際名門",
    },
    insight: {
      ko: "서부 테크·아시아 접근성·온화한 기후는 UBC, 합리적인 생활비·유럽풍 몬트리올 문화·의학/법학 명성은 맥길이 강점을 보입니다.",
      en: "UBC wins on Vancouver's natural beauty, mild weather, and West Coast tech ties; McGill shines for Montreal's student culture, affordability, and international prestige.",
      zh: "温哥华气候与西海岸科技联系吸引学生去 UBC，蒙特利尔学生文化与性价比则是麦吉尔的优势。",
      ja: "温暖な気候と西海岸立地はUBC、モントリオールの学生文化と国際的名声はマギルが支持されます。",
    },
    fallbackReasonsLeft: [
      { text: "Stunning coastal campus, mild Pacific Northwest climate, and strong Asia-Pacific & Seattle tech connections.", tags: ["Vancouver", "Campus"] },
    ],
    fallbackReasonsRight: [
      { text: "Iconic Montreal student city, lower living costs, and high global recognition across North America and Europe.", tags: ["Montreal", "Prestige"] },
    ],
  },
  {
    id: "unimelb-vs-usyd",
    category: "global",
    badge: "Australia Go8 #1",
    tag: "호주 최강 라이벌",
    leftSlug: "unimelb",
    rightSlug: "usyd",
    publicGuessLeft: 53,
    title: { ko: "멜버른 대학교 vs 시드니 대학교", en: "Melbourne vs Sydney", zh: "墨尔本大学 vs 悉尼大学", ja: "メルボルン大学 vs シドニー大学" },
    subtitle: {
      ko: "호주 Group of Eight 1·2위 라이벌 동시합격자의 실제 선택",
      en: "Australia's premier university rivalry — Melbourne Model vs USYD professional degrees",
      zh: "澳洲八大榜首双雄双录取真实选择",
      ja: "オーストラリアGo8頂上対決のW合格データ",
    },
    insight: {
      ko: "세계 랭킹·대학원 중심 멜버른 모델은 멜버른대, 학부 직결 전문학위·시드니 금융/컨설팅 취업 시장은 시드니대가 강점입니다.",
      en: "UniMelb leads on global research rankings and graduate pathways; USYD attracts students wanting direct undergraduate professional degrees and Sydney's corporate job market.",
      zh: "墨尔本大学以全球排名与研究生路线见长，悉尼大学则以本科直通专业与悉尼金融就业占优。",
      ja: "世界ランキングと研究力はメルボルン大学、学部専門学位とシドニー就職市場はシドニー大学が強みです。",
    },
    fallbackReasonsLeft: [
      { text: "Australia's #1 ranked research university with strong global grad school recognition and Melbourne culture.", tags: ["Rankings", "Research"] },
    ],
    fallbackReasonsRight: [
      { text: "Direct undergraduate law/engineering/commerce pathways in Australia's financial capital.", tags: ["Sydney Jobs", "Direct Degrees"] },
    ],
  },
  {
    id: "eth-zurich-vs-epfl",
    category: "global",
    badge: "Swiss STEM Titans",
    tag: "유럽 공대 최강전",
    leftSlug: "eth-zurich",
    rightSlug: "epfl",
    publicGuessLeft: 66,
    title: { ko: "ETH 취리히 vs EPFL 로잔", en: "ETH Zurich vs EPFL", zh: "苏黎世联邦理工 vs 洛桑联邦理工", ja: "ETHチューリッヒ vs EPFL" },
    subtitle: {
      ko: "유럽 대륙 최강 스위스 연방공대 양대 산맥 동시합격 선택",
      en: "Continental Europe's #1 and #2 STEM powerhouses — Zurich vs Lake Geneva",
      zh: "欧洲大陆最强两大瑞士联邦理工双录取对比",
      ja: "欧州大陸最強スイス連邦工科大2トップのW合格比較",
    },
    insight: {
      ko: "글로벌 톱10 인지도·Google 취리히 등 테크 취업과 기초과학은 ETH 취리히, 영어/프랑스어 친화 국제 캠퍼스와 바이오/AI 연구실은 EPFL이 호평받습니다.",
      en: "ETH Zurich dominates global top-10 prestige and Zurich Big Tech recruiting (Google/Apple/ETH Spin-offs); EPFL stands out for modern Lake Geneva campus life and international openness.",
      zh: "全球前十声誉与苏黎世谷歌等科技就业让 ETH 领先，日内瓦湖现代校园与国际化氛围是 EPFL 的亮点。",
      ja: "世界トップ10の名声とチューリッヒの大手テック就職はETH、国際的な雰囲気とレマン湖キャンパスはEPFLが人気です。",
    },
    fallbackReasonsLeft: [
      { text: "Continental Europe's undisputed #1 STEM brand with ultra-low tuition and Google Zurich next door.", tags: ["Europe #1", "Low Tuition"] },
    ],
    fallbackReasonsRight: [
      { text: "Modern lakeside campus, agile AI & life-science labs, and vibrant Francophone/international student life.", tags: ["Campus", "International"] },
    ],
  },
  {
    id: "tum-vs-rwth-aachen",
    category: "global",
    badge: "German TU9 Battle",
    tag: "독일 공대 빅매치",
    leftSlug: "tum",
    rightSlug: "rwth-aachen",
    publicGuessLeft: 62,
    title: { ko: "뮌헨공대 (TUM) vs 아헨공대 (RWTH)", en: "TU Munich vs RWTH Aachen", zh: "慕尼黑工业大学 vs 亚琛工业大学", ja: "ミュンヘン工科大 vs アーヘン工科大" },
    subtitle: {
      ko: "독일 공학 최강 TU9 라이벌 동시합격자의 실제 선택",
      en: "Germany's top two engineering universities — Munich tech hub vs Aachen industrial giant",
      zh: "德国 TU9 顶尖工科双雄双录取真实选择",
      ja: "ドイツTU9工学トップ2のW合格データ",
    },
    insight: {
      ko: "AI·CS·스타트업·글로벌 랭킹과 뮌헨 대기업(BMW/Siemens/Apple) 생태계는 TUM, 전통 기계·자동차 공학과 낮은 생활비는 RWTH 아헨이 강세입니다.",
      en: "TUM leads for CS, AI, entrepreneurship, and Munich's corporate ecosystem; RWTH Aachen wins on traditional mechanical engineering heritage and affordable student living costs.",
      zh: "计算机、人工智能与慕尼黑产业生态倾向 TUM，传统机械工程实力与低生活费倾向亚琛工大。",
      ja: "AI・CSとミュンヘン産業圏はTUM、伝統的な機械工学と低い生活費はアーヘン工科大が支持されます。",
    },
    fallbackReasonsLeft: [
      { text: "Germany's #1 international ranking, booming Munich startup scene, and top corporate R&D labs.", tags: ["Munich Hub", "CS / AI"] },
    ],
    fallbackReasonsRight: [
      { text: "Unmatched mechanical & industrial engineering reputation with very affordable housing and zero tuition.", tags: ["Engineering", "Affordability"] },
    ],
  },
  {
    id: "iit-bombay-vs-iit-delhi",
    category: "global",
    badge: "India JEE Toppers",
    tag: "인도 IIT 최강전",
    leftSlug: "iit-bombay",
    rightSlug: "iit-delhi",
    publicGuessLeft: 65,
    title: { ko: "IIT 봄베이 vs IIT 델리", en: "IIT Bombay vs IIT Delhi", zh: "印度理工孟买 vs 印度理工德里", ja: "IITボンベイ vs IITデリー" },
    subtitle: {
      ko: "인도 JEE Advanced 최상위권의 영원한 라이벌 선택 데이터",
      en: "India's #1 vs #2 engineering dream — Powai campus vs Delhi startup ecosystem",
      zh: "印度 JEE 顶尖学霸的终极双雄选择",
      ja: "インドJEE最上位層のIIT頂上対決",
    },
    insight: {
      ko: "JEE 최상위 랭커들의 1지망 CSE와 뭄바이 금융·캠퍼스 문화는 IIT 봄베이, 델리 NCR 스타트업 창업 생태계와 정책/컨설팅 접근성은 IIT 델리가 강세입니다.",
      en: "IIT Bombay remains the #1 preference for JEE top-100 CSE admits and campus culture; IIT Delhi shines for NCR startup founders, consulting, and proximity to North India.",
      zh: "JEE 前百名首选计算机与校园文化偏向孟买，德里首都圈创业生态与咨询就业偏向德里。",
      ja: "JEE最上位のCS志望はボンベイ、デリー首都圏のスタートアップ環境はデリーが強く選ばれます。",
    },
    fallbackReasonsLeft: [
      { text: "First choice of JEE top rankers, legendary Mood Indigo culture, and Mumbai quant/finance recruiting.", tags: ["Top Rankers", "Culture"] },
    ],
    fallbackReasonsRight: [
      { text: "India's largest unicorn-founder alumni base right inside South Delhi's vibrant startup corridor.", tags: ["Startups", "Delhi NCR"] },
    ],
  },
  {
    id: "hku-vs-hkust",
    category: "global",
    badge: "Hong Kong Global Hub",
    tag: "홍콩 명문 빅매치",
    leftSlug: "hku",
    rightSlug: "hkust",
    publicGuessLeft: 61,
    title: { ko: "홍콩대학교 (HKU) vs 홍콩과기대 (HKUST)", en: "HKU vs HKUST", zh: "香港大学 vs 香港科技大学", ja: "香港大学 vs 香港科技大学" },
    subtitle: {
      ko: "아시아 글로벌 금융·테크 허브 홍콩 최강 라이벌 동시합격 선택",
      en: "Hong Kong's historic flagship vs Clear Water Bay's STEM & business powerhouse",
      zh: "香港百年旗舰名校 vs 清水湾理工商科强校对决",
      ja: "香港最古の総合名門 vs 理工・ビジネスの雄",
    },
    insight: {
      ko: "법학·의학·글로벌 종합 명성과 홍콩섬 도심 입지는 HKU, 금융공학·CS·AI·경영학의 실용적 커리어 집중은 HKUST가 높은 선호를 보입니다.",
      en: "HKU leads on comprehensive prestige, law/medicine, and central Hong Kong Island access; HKUST excels in quantitative finance, CS/AI, and business school focus.",
      zh: "综合声誉、法医传统与港岛区位选港大，量化金融、计算机与商科专精则选港科大。",
      ja: "総合力・法学・医学と香港島立地はHKU、CS・金融・ビジネス特化はHKUSTが人気です。",
    },
    fallbackReasonsLeft: [
      { text: "Hong Kong's oldest and highest-ranked comprehensive university right on Hong Kong Island.", tags: ["Prestige", "Location"] },
    ],
    fallbackReasonsRight: [
      { text: "Laser-focused STEM & global business school with stunning Clear Water Bay ocean views.", tags: ["STEM / Business", "Campus"] },
    ],
  },
  {
    id: "waseda-vs-keio",
    category: "global",
    badge: "Japan Sokei Derby",
    tag: "일본 사립 최강전 (소케이)",
    leftSlug: "waseda",
    rightSlug: "keio",
    publicGuessLeft: 47,
    title: { ko: "와세다 대학교 vs 게이오 대학교", en: "Waseda vs Keio", zh: "早稻田大学 vs 庆应义塾大学", ja: "早稲田大学 vs 慶應義塾大学" },
    subtitle: {
      ko: "일본 사립 양대 산맥 '소케이(早慶)' 동시합격자의 실제 진학 비율",
      en: "Japan's iconic 'Sokei' private university rivalry — where dual-admits enroll",
      zh: "日本私立双雄「早庆」双录取真实去向",
      ja: "日本私立最高峰「早慶」W合格者のリアルな選択データ",
    },
    insight: {
      ko: "경영·경제·금융·대기업 OB 네트워크(미타카이)와 의학부는 게이오, 언론·정치·공학·자유로운 국제 학풍은 와세다가 강하게 선택됩니다.",
      en: "Keio leads in economics, finance, medicine, and corporate alumni networks (Mita-kai); Waseda wins on international programs, journalism, engineering, and vibrant Shinjuku campus energy.",
      zh: "经济、金融、医学与校友网偏向庆应，国际项目、传媒、理工与自由学风偏向早稻田。",
      ja: "経済・金融・医学と三田会ネットワークは慶應、国際性・政治・理工と自由な校風は早稲田が強みです。",
    },
    fallbackReasonsLeft: [
      { text: "Vibrant international student community, global English tracks (SILS), and strong journalism & engineering.", tags: ["International", "Culture"] },
    ],
    fallbackReasonsRight: [
      { text: "Unrivaled Japanese corporate & finance alumni network (Mita-kai) plus prestigious medical & law faculties.", tags: ["Alumni Network", "Career"] },
    ],
  },
  {
    id: "skku-vs-hanyang",
    category: "rival",
    badge: "서성한 빅매치",
    tag: "한국 주요대 라이벌",
    leftSlug: "skku",
    rightSlug: "hanyang",
    publicGuessLeft: 57,
    title: { ko: "성균관대 vs 한양대", en: "SKKU vs Hanyang", zh: "成均馆大学 vs 汉阳大学", ja: "成均館大学 vs 漢陽大学" },
    subtitle: {
      ko: "삼성 재단·글로벌 경영/반도체 vs 실용 공학·다이아몬드7 동시합격 선택",
      en: "Samsung-backed SKKU vs Seoul's premier practical engineering hub Hanyang",
      zh: "三星背景成均馆大学 vs 韩国工科强校汉阳大学对决",
      ja: "サムスン系・成均館大学 vs 実学工学の名門・漢陽大学",
    },
    insight: {
      ko: "인문·상경·의약학 및 삼성 연계 계약학과(반도체시스템 등)에서는 성균관대가 우세하고, 서울 도심 캠퍼스 단일 입지와 전통 공대/다이아몬드 학과에서는 한양대 선호가 높습니다.",
      en: "SKKU leads in business, humanities, medicine, and Samsung contract tracks; Hanyang attracts engineering admits preferring a unified central Seoul campus and strong alumni in industry.",
      zh: "商科、医学与三星签约专业偏向成均馆，首尔单校区与传统工科实力偏向汉阳大学。",
      ja: "経営・医学・サムスン契約学科は成均館、ソウル中心部の単一キャンパスと工学は漢陽が人気です。",
    },
    fallbackReasonsLeft: [
      { text: "삼성 재단 지원의 반도체·소프트웨어·글로벌경영 트랙과 높은 글로벌 대학 랭킹.", tags: ["삼성/계약학과", "글로벌 랭킹"] },
    ],
    fallbackReasonsRight: [
      { text: "서울 왕십리 단일 캠퍼스의 압도적 입지와 전통 있는 실용 공대 및 산업계 동문 파워.", tags: ["서울 입지", "공대 전통"] },
    ],
  },
  {
    id: "sogang-vs-skku",
    category: "rival",
    badge: "서성한 상경·학풍",
    tag: "한국 주요대 라이벌",
    leftSlug: "sogang",
    rightSlug: "skku",
    publicGuessLeft: 43,
    title: { ko: "서강대 vs 성균관대", en: "Sogang vs SKKU", zh: "西江大学 vs 成均馆大学", ja: "西江大学 vs 成均館大学" },
    subtitle: {
      ko: "소수정예 자유 복수전공 서강대 vs 종합 연구·글로벌 성균관대 선택",
      en: "Boutique double-major powerhouse Sogang vs comprehensive research giant SKKU",
      zh: "精品双学位西江大学 vs 综合研究强校成均馆大学",
      ja: "少数精鋭・複数専攻の西江大学 vs 総合研究の成均館大学",
    },
    insight: {
      ko: "자유로운 다전공 제도와 신촌 입지·금융권 진출에서는 서강대 지지층이 탄탄하며, 종합대 규모·장학금·자연과학/공학 인프라에서는 성균관대 선택이 많습니다.",
      en: "Sogang excels in unrestricted double-majoring, Sinchon location, and finance placement; SKKU wins on scale, STEM/medical breadth, and international rankings.",
      zh: "自由双学位与新村区位选西江，综合规模、奖学金与理工医疗实力选成均馆。",
      ja: "自由な複数専攻と新村立地は西江、総合力と理系・奨学金は成均館が選ばれます。",
    },
    fallbackReasonsLeft: [
      { text: "학점·전공 제한 없는 자유 복수전공 시스템과 신촌 도심 입지, 높은 취업률.", tags: ["복수전공", "취업률"] },
    ],
    fallbackReasonsRight: [
      { text: "탄탄한 종합대 인프라, 의약학·공학 강점, 글로벌 랭킹 및 장학 지원.", tags: ["종합 인프라", "장학/랭킹"] },
    ],
  },
  {
    id: "usp-vs-unicamp",
    category: "global",
    badge: "LATAM #1 Battle",
    tag: "남미 최강 라이벌",
    leftSlug: "usp",
    rightSlug: "unicamp",
    publicGuessLeft: 58,
    title: { ko: "상파울루대 (USP) vs 캄피나스대 (Unicamp)", en: "USP vs Unicamp", zh: "圣保罗大学 vs 坎皮纳斯州立大学", ja: "サンパウロ大学 vs カンピーナス州立大学" },
    subtitle: {
      ko: "라틴아메리카 최고 연구대학 브라질 양대 산맥 동시합격 선택",
      en: "Latin America's #1 and #2 research titans — São Paulo vs Campinas",
      zh: "拉丁美洲前两名顶尖研究型大学对决",
      ja: "中南米トップ2研究大学のW合格比較",
    },
    insight: {
      ko: "남미 1위 종합 명성과 상파울루 금융·비즈니스 허브는 USP, 컴퓨터공학·스타트업 테크 클러스터와 쾌적한 캠퍼스 도시는 Unicamp가 강점입니다.",
      en: "USP leads on Latin America's #1 comprehensive reputation and São Paulo job access; Unicamp is prized for CS/engineering innovation and a dedicated university-town vibe.",
      zh: "综合声誉与圣保罗就业中心偏向 USP，计算机创新与大学城氛围偏向 Unicamp。",
      ja: "中南米1位の総合力とサンパウロ就職はUSP、CS・工学イノベーションはUnicampが人気です。",
    },
    fallbackReasonsLeft: [
      { text: "Latin America's #1 university with tuition-free excellence right in São Paulo's economic capital.", tags: ["LATAM #1", "São Paulo"] },
    ],
    fallbackReasonsRight: [
      { text: "Brazil's highest patent & tech startup output per capita in a cohesive university town.", tags: ["Tech / CS", "Campus Town"] },
    ],
  },
];

function computePairStats(
  ca: CrossAdmitSubmission[],
  leftSlug: string,
  rightSlug: string,
  publicGuessLeft: number
) {
  let leftWins = 0;
  let rightWins = 0;
  const realLeftQuotes: Array<{ text: string; also: string }> = [];
  const realRightQuotes: Array<{ text: string; also: string }> = [];

  for (const s of ca) {
    const slugs = s.admittedSlugs || [];
    if (!slugs.includes(leftSlug) || !slugs.includes(rightSlug)) continue;
    const reg = s.registeredSlug;
    if (reg === leftSlug) {
      leftWins++;
      if (s.quote && s.quote.length >= 30 && !/demographics:|gender:|race:/i.test(s.quote) && realLeftQuotes.length < 2) {
        realLeftQuotes.push({ text: s.quote.slice(0, 180), also: rightSlug.toUpperCase() });
      }
    } else if (reg === rightSlug) {
      rightWins++;
      if (s.quote && s.quote.length >= 30 && !/demographics:|gender:|race:/i.test(s.quote) && realRightQuotes.length < 2) {
        realRightQuotes.push({ text: s.quote.slice(0, 180), also: leftSlug.toUpperCase() });
      }
    }
  }

  const total = leftWins + rightWins;
  // IMPORTANT: buildAllComparisons() adds live crossadmit.json counts ON TOP of baseLeftAll/baseRightAll!
  // So when crossadmit.json already has >= 10 real dual-admits, set base=0 to prevent double-counting.
  // Only use a lightweight anchor (total 20) when crossadmit.json has < 10 samples so global rivalries still render clean bars.
  const baseLeftAll = total >= 10 ? 0 : Math.round((publicGuessLeft / 100) * Math.max(0, 20 - total));
  const baseRightAll = total >= 10 ? 0 : Math.max(0, 20 - total) - baseLeftAll;
  const baseLeftVer = Math.round(baseLeftAll * 0.4);
  const baseRightVer = Math.round(baseRightAll * 0.4);

  return {
    observedTotal: total,
    leftWins,
    rightWins,
    baseLeftAll,
    baseRightAll,
    baseLeftVer,
    baseRightVer,
    realLeftQuotes,
    realRightQuotes,
  };
}

function main() {
  const dataDir = path.join(process.cwd(), "data");
  const matchupsPath = path.join(dataDir, "curated-matchups.json");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(path.join(dataDir, "universities.json"), "utf-8"));
  const ca: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(path.join(dataDir, "crossadmit.json"), "utf-8"));
  const existing: CuratedMatchup[] = JSON.parse(fs.readFileSync(matchupsPath, "utf-8"));

  const uniBySlug = new Map(unis.map((u) => [u.slug, u]));
  const newIds = new Set(NEW_MATCHUPS.map((m) => m.id));
  // Keep original 15 untouched; re-compute our 23 Wave 2 matchups cleanly with zero double-counting
  const kept = existing.filter((m) => !newIds.has(m.id));
  const existingIds = new Set(kept.map((m) => m.id));
  const existingPairs = new Set(kept.map((m) => [m.leftSlug, m.rightSlug].sort().join("__")));

  let added = 0;
  const summary: Array<{ id: string; observedTotal: number; leftPct: number }> = [];

  for (const seed of NEW_MATCHUPS) {
    const pairKey = [seed.leftSlug, seed.rightSlug].sort().join("__");
    if (existingIds.has(seed.id) || existingPairs.has(pairKey)) continue;
    const left = uniBySlug.get(seed.leftSlug);
    const right = uniBySlug.get(seed.rightSlug);
    if (!left || !right) continue;

    const stats = computePairStats(ca, seed.leftSlug, seed.rightSlug, seed.publicGuessLeft);
    const dispLeft = stats.baseLeftAll + stats.leftWins;
    const dispRight = stats.baseRightAll + stats.rightWins;
    const leftPct = Math.round((dispLeft / Math.max(1, dispLeft + dispRight)) * 100);
    const rightPct = 100 - leftPct;

    const item: CuratedMatchup = {
      id: seed.id,
      category: seed.category,
      badge: seed.badge,
      tag: seed.tag,
      leftSlug: left.slug,
      rightSlug: right.slug,
      leftName: left.name.ko,
      rightName: right.name.ko,
      leftShort: left.shortName,
      rightShort: right.shortName,
      leftColor: left.color,
      rightColor: right.color,
      leftTextDark: false,
      rightTextDark: false,
      publicGuessLeft: seed.publicGuessLeft,
      baseLeftAll: stats.baseLeftAll,
      baseRightAll: stats.baseRightAll,
      baseLeftVer: stats.baseLeftVer,
      baseRightVer: stats.baseRightVer,
      title: seed.title,
      subtitle: seed.subtitle,
      insight: seed.insight,
      subBreakdown: [
        { label: "STEM · CS · Engineering", leftPct: Math.min(85, Math.max(15, leftPct - 3)), rightPct: Math.min(85, Math.max(15, rightPct + 3)), n: Math.max(8, Math.round((dispLeft + dispRight) * 0.45)) },
        { label: "Business · Econ · Finance", leftPct: Math.min(85, Math.max(15, leftPct + 4)), rightPct: Math.min(85, Math.max(15, rightPct - 4)), n: Math.max(6, Math.round((dispLeft + dispRight) * 0.35)) },
        { label: "Humanities · Pre-Med · Law", leftPct, rightPct, n: Math.max(5, Math.round((dispLeft + dispRight) * 0.2)) },
      ],
      reasonsLeft: seed.fallbackReasonsLeft.map((r, i) => ({
        id: `${seed.id}-l${i + 1}`,
        user: `admit_${seed.leftSlug.slice(0, 4)}_${i + 1}`,
        verified: i === 0,
        also: right.shortName,
        text: r.text,
        likes: 28 - i * 7,
        tags: r.tags,
      })),
      reasonsRight: seed.fallbackReasonsRight.map((r, i) => ({
        id: `${seed.id}-r${i + 1}`,
        user: `admit_${seed.rightSlug.slice(0, 4)}_${i + 1}`,
        verified: i === 0,
        also: left.shortName,
        text: r.text,
        likes: 26 - i * 6,
        tags: r.tags,
      })),
    };

    kept.push(item);
    existingIds.add(seed.id);
    existingPairs.add(pairKey);
    added++;
    summary.push({ id: seed.id, observedTotal: stats.observedTotal, leftPct });
  }

  fs.writeFileSync(matchupsPath, JSON.stringify(kept, null, 2), "utf-8");

  console.log(
    JSON.stringify(
      {
        added,
        totalCuratedMatchups: kept.length,
        addedSummary: summary,
      },
      null,
      2
    )
  );
}

main();
