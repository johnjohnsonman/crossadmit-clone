export interface RankingHubConfig {
  slug: string;
  localePrimary: "en" | "ko" | "ja" | "zh";
  badge: string;
  titleEn: string;
  titleKo: string;
  titleJa?: string;
  seoTitle: string;
  seoDescription: string;
  introEn: string;
  introKo: string;
  introJa?: string;
  schoolSlugs: string[];
  keywords: string[];
}

export const RANKING_HUBS: RankingHubConfig[] = [
  {
    slug: "ivy-league",
    localePrimary: "en",
    badge: "US · IVY LEAGUE",
    titleEn: "Ivy League Cross-Admit Rankings (2026–2027)",
    titleKo: "아이비리그 8개교 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "Ivy League Cross-Admit Rankings (2026–2027): Most Preferred Ivies",
    seoDescription:
      "Which Ivy League schools win head-to-head cross-admit battles? Compare Harvard, Yale, Princeton, Columbia, UPenn, Brown, Dartmouth, and Cornell by real enrollment preference (2026–2027).",
    introEn:
      "Ranked by observed head-to-head Cross-Admit enrollment preference among students admitted to multiple Ivy League universities.",
    introKo:
      "아이비리그 8개 대학에 동시 합격한 학생들이 실제로 어느 학교를 최종 선택했는지 실측 선호도 순위로 비교합니다.",
    schoolSlugs: ["harvard", "princeton", "yale", "upenn", "columbia", "brown", "dartmouth", "cornell"],
    keywords: [
      "ivy league cross admit",
      "most preferred ivy league schools 2026",
      "ivy league yield rate ranking",
      "harvard vs yale vs princeton cross admit",
      "아이비리그 동시합격 순위",
    ],
  },
  {
    slug: "hypsm",
    localePrimary: "en",
    badge: "US · HYPSM",
    titleEn: "HYPSM Cross-Admit Rankings (2026–2027)",
    titleKo: "HYPSM 5대 대학 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "HYPSM Cross-Admit Rankings (2026–2027): Harvard vs Stanford vs MIT",
    seoDescription:
      "Real revealed-preference comparison across Harvard, Stanford, MIT, Yale, and Princeton (HYPSM). See who wins dual-admit matchups in 2026–2027.",
    introEn:
      "When students get into two or more of Harvard, Stanford, MIT, Yale, and Princeton, where do they actually commit?",
    introKo:
      "하버드·스탠포드·MIT·예일·프린스턴(HYPSM) 동시합격자들의 실제 최종 등록 선택 데이터를 한눈에 비교합니다.",
    schoolSlugs: ["harvard", "stanford", "mit", "princeton", "yale"],
    keywords: [
      "hypsm cross admit",
      "harvard vs stanford vs mit cross admit",
      "hypsm rankings 2026",
      "HYPSM 동시합격",
    ],
  },
  {
    slug: "uc-schools",
    localePrimary: "en",
    badge: "US · UC SYSTEM",
    titleEn: "UC Schools Ranked by CrossAdmit Score (2026–2027)",
    titleKo: "미국 UC 계열 대학 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "UC Schools Ranked by CrossAdmit Score (2026–2027): UCLA vs Berkeley",
    seoDescription:
      "Compare UC Berkeley, UCLA, UCSD, UCSB, UCI, UC Davis, UCSC, and UCR by real Cross-Admit preference and head-to-head enrollment stats (2026–2027).",
    introEn:
      "How University of California campuses stack up when admitted students hold multiple UC offers — led by UCLA vs UC Berkeley.",
    introKo:
      "UCLA·UC 버클리·UCSD·UCSB·UCI·UC 데이비스 등 캘리포니아 주립대(UC) 동시합격 실제 선택률 순위입니다.",
    schoolSlugs: ["uc-berkeley", "ucla", "ucsd", "ucsb", "uci", "uc-davis", "ucsc", "ucr"],
    keywords: [
      "uc schools cross admit",
      "ucla vs uc berkeley cross admit",
      "uc rankings by preference 2026",
      "UC 계열 대학 순위",
    ],
  },
  {
    slug: "us-top-30",
    localePrimary: "en",
    badge: "US · TOP UNIVERSITIES",
    titleEn: "US Top 30 Universities by Cross-Admit Preference (2026–2027)",
    titleKo: "미국 TOP 30 대학 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "US Top 30 Universities Cross-Admit Rankings (2026–2027 Data)",
    seoDescription:
      "Revealed-preference leaderboard of the top 30 US national universities based on real dual-admit enrollment choices rather than magazine formulas.",
    introEn:
      "Unlike subjective magazine polls, this Top 30 US ranking reflects where cross-admitted students actually pay their enrollment deposit.",
    introKo:
      "단순 평가 순위가 아닌, 미국 최상위 30개 대학 동시합격자들이 실제로 예치금을 납부하고 진학한 실측 선호도 랭킹입니다.",
    schoolSlugs: [
      "harvard", "stanford", "mit", "princeton", "yale", "caltech", "uchicago", "upenn",
      "columbia", "duke", "brown", "dartmouth", "jhu", "northwestern", "cornell", "rice",
      "vanderbilt", "washu", "uc-berkeley", "ucla", "cmu", "notre-dame", "georgetown",
      "emory", "umich", "usc", "nyu", "uva", "unc", "gatech",
    ],
    keywords: [
      "us university cross admit rankings 2026",
      "revealed preference college rankings",
      "top 30 us universities yield rate",
      "미국 대학 동시합격 순위",
    ],
  },
  {
    slug: "us-computer-science",
    localePrimary: "en",
    badge: "US · COMPUTER SCIENCE",
    titleEn: "Best US Computer Science Schools by CrossAdmit Score (2026–2027)",
    titleKo: "미국 컴퓨터공학(CS) 최상위 대학 동시합격 랭킹 (2026–2027)",
    seoTitle: "Best US CS Schools Cross-Admit Rankings (2026–2027): MIT vs Stanford vs CMU",
    seoDescription:
      "Where dual-admitted Computer Science & AI students actually enroll: MIT, Stanford, CMU, UC Berkeley EECS, Caltech, UIUC, Georgia Tech, Cornell, and UW.",
    introEn:
      "Comparing top US Computer Science and EECS powerhouses by real student preference, Silicon Valley recruiting, and tuition ROI.",
    introKo:
      "MIT·스탠포드·CMU·버클리 EECS·칼텍·UIUC·조지아텍 등 미국 최상위 CS/AI 대학의 동시합격 선호도를 비교합니다.",
    schoolSlugs: [
      "mit", "stanford", "cmu", "uc-berkeley", "caltech", "harvard", "princeton",
      "cornell", "gatech", "uiuc", "umich", "ut-austin", "uw", "ucla", "purdue",
    ],
    keywords: [
      "best cs schools cross admit",
      "mit vs stanford vs cmu cs",
      "berkeley eecs vs cmu cs",
      "미국 컴공 대학 순위",
    ],
  },
  {
    slug: "us-liberal-arts",
    localePrimary: "en",
    badge: "US · LIBERAL ARTS (LAC)",
    titleEn: "Top Liberal Arts Colleges by Cross-Admit Preference (2026–2027)",
    titleKo: "미국 리버럴아츠 칼리지(LAC) 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "Top Liberal Arts Colleges Cross-Admit Rankings (2026–2027): Williams vs Amherst",
    seoDescription:
      "Head-to-head Cross-Admit comparison of top US Liberal Arts Colleges: Williams, Amherst, Swarthmore, Pomona, Bowdoin, Wellesley, Middlebury, and Carleton.",
    introEn:
      "Real dual-admit preference across America's premier undergraduate-focused Liberal Arts Colleges.",
    introKo:
      "윌리엄스·앰허스트·스워스모어·포모나 등 미국 최상위 리버럴아츠 칼리지(LAC) 동시합격 선택 통계입니다.",
    schoolSlugs: ["williams", "amherst", "swarthmore", "pomona", "bowdoin", "wellesley", "middlebury", "carleton"],
    keywords: [
      "liberal arts colleges cross admit",
      "williams vs amherst vs swarthmore",
      "top lac rankings 2026",
      "미국 리버럴아츠 순위",
    ],
  },
  {
    slug: "us-public",
    localePrimary: "en",
    badge: "US · PUBLIC IVIES",
    titleEn: "Best US Public Universities by CrossAdmit Score (2026–2027)",
    titleKo: "미국 퍼블릭 아이비·주립대 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "Best US Public Universities Cross-Admit Rankings (2026–2027): Public Ivies",
    seoDescription:
      "Compare UC Berkeley, UCLA, UMich, UVA, UNC, Georgia Tech, UT Austin, UIUC, UCSD, UW, and Purdue by real Cross-Admit preference.",
    introEn:
      "How America's top flagship public universities perform in head-to-head cross-admit matchups.",
    introKo:
      "UC 버클리·UCLA·미시간·UVA·UNC·조지아텍·UT 오스틴 등 미국 최상위 주립대(Public Ivies) 동시합격 랭킹입니다.",
    schoolSlugs: ["uc-berkeley", "ucla", "umich", "uva", "unc", "gatech", "ut-austin", "uiuc", "ucsd", "uw", "purdue"],
    keywords: [
      "public ivy cross admit",
      "best us public universities 2026",
      "umich vs uva vs berkeley",
      "미국 주립대 순위",
    ],
  },
  {
    slug: "us-mba",
    localePrimary: "en",
    badge: "GLOBAL · MBA & BUSINESS",
    titleEn: "Top Business & MBA Universities Cross-Admit Rankings (2026–2027)",
    titleKo: "글로벌 최상위 MBA · 경영대학 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "Top MBA & Business Schools Cross-Admit Rankings (2026–2027): HBS, GSB, Wharton",
    seoDescription:
      "Cross-Admit preference leaderboard for elite business & MBA feeder universities: Harvard, Stanford, UPenn Wharton, MIT Sloan, Columbia, UChicago Booth, Northwestern, NYU Stern, HEC Paris, and INSEAD.",
    introEn:
      "Revealed enrollment preference among top MBA & undergraduate business school cross-admits targeting IB, MBB consulting, and tech PM.",
    introKo:
      "하버드·스탠포드·와튼·MIT·컬럼비아·시카고·NYU 스턴·INSEAD·HEC 파리 등 글로벌 경영·MBA 최상위 대학 비교입니다.",
    schoolSlugs: [
      "harvard", "stanford", "upenn", "mit", "uchicago", "columbia", "northwestern",
      "uc-berkeley", "nyu", "umich", "hec-paris", "insead", "bocconi",
    ],
    keywords: [
      "mba cross admit rankings 2026",
      "hbs vs gsb vs wharton cross admit",
      "top business schools revealed preference",
      "글로벌 MBA 동시합격 순위",
    ],
  },
  {
    slug: "us-law",
    localePrimary: "en",
    badge: "US · LAW (T14)",
    titleEn: "Top US Law Schools (T14) Cross-Admit Rankings (2026–2027)",
    titleKo: "미국 T14 로스쿨 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "T14 Law Schools Cross-Admit Rankings (2026–2027): Yale, Stanford, Harvard, UChicago",
    seoDescription:
      "Compare T14 law school cross-admit preference across Yale, Stanford, Harvard, UChicago, Columbia, NYU, UPenn, UVA, UMich, UC Berkeley, Duke, Cornell, Northwestern, and Georgetown.",
    introEn:
      "Head-to-head enrollment choices among T14 law school cross-admits weighing BigLaw placement, clerkships, and merit scholarships.",
    introKo:
      "예일·스탠포드·하버드·시카고·컬럼비아·NYU·유펜 등 미국 T14 로스쿨 동시합격 선택 선호도 랭킹입니다.",
    schoolSlugs: [
      "yale", "stanford", "harvard", "uchicago", "columbia", "nyu", "upenn",
      "uva", "umich", "uc-berkeley", "duke", "northwestern", "cornell", "georgetown",
    ],
    keywords: [
      "t14 law school cross admit",
      "yale vs harvard vs stanford law",
      "law school revealed preference 2026",
      "미국 로스쿨 T14 순위",
    ],
  },
  {
    slug: "us-premed",
    localePrimary: "en",
    badge: "US · PRE-MED & MED",
    titleEn: "Best US Pre-Med & Medical Universities by Cross-Admit (2026–2027)",
    titleKo: "미국 의대 · Pre-Med 최상위 대학 동시합격 랭킹 (2026–2027)",
    seoTitle: "Best US Pre-Med & Medical Universities Cross-Admit Rankings (2026–2027)",
    seoDescription:
      "Where pre-med & MD cross-admits enroll: Harvard, Stanford, Johns Hopkins, UPenn, Columbia, Duke, WashU, Yale, Rice, Northwestern, and UCLA.",
    introEn:
      "Comparing America's strongest pre-med and medical-center universities by real student cross-admit preference.",
    introKo:
      "하버드·스탠포드·존스홉킨스·유펜·듀크·워슈·라이스·UCLA 등 미국 의대·Pre-Med 강호 대학 선호도 비교입니다.",
    schoolSlugs: [
      "harvard", "stanford", "jhu", "upenn", "columbia", "yale", "duke",
      "washu", "northwestern", "rice", "vanderbilt", "ucla", "emory",
    ],
    keywords: [
      "best pre med schools cross admit",
      "johns hopkins vs duke vs washu premed",
      "us medical school preference 2026",
      "미국 의대 프리메드 순위",
    ],
  },
  {
    slug: "korea-sky",
    localePrimary: "ko",
    badge: "KR · SKY · 서성한 · 중경외시",
    titleEn: "Top Korean Universities Cross-Admit Rankings (SKY & Seoul Top 15, 2026–2027)",
    titleKo: "한국 SKY · 서성한 · 중경외시 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "2026–2027 한국 주요 대학 동시합격 선호도 랭킹 (SKY·서성한·중경외시)",
    seoDescription:
      "서울대·연세대·고려대(SKY), KAIST·포스텍, 서강대·성균관대·한양대, 중앙대·경희대·외대·시립대·이화여대 동시합격 실제 등록 선택률 순위(2026–2027).",
    introEn:
      "Real enrollment choices among dual-admitted Korean students across SKY, KAIST, POSTECH, and Seoul's top 15 universities.",
    introKo:
      "서울대·연세대·고려대(SKY), 카이스트·포스텍, 서성한, 중경외시, 건동홍 동시합격자들의 실제 최종 등록 선택 통계입니다.",
    schoolSlugs: [
      "snu", "kaist", "postech", "yonsei", "korea", "skku", "sogang", "hanyang",
      "cau", "khu", "hufs", "uos", "ewha", "konkuk", "dongguk", "hongik",
    ],
    keywords: [
      "한국 대학 동시합격 순위",
      "연세대 고려대 동시합격",
      "서성한 선호도 순위",
      "중경외시 동시합격",
      "sky university rankings korea 2026",
    ],
  },
  {
    slug: "korea-medical",
    localePrimary: "ko",
    badge: "KR · 의대 · 치대 · 약대",
    titleEn: "Korean Medical School Cross-Admit Rankings (Big 5 & National Med, 2026–2027)",
    titleKo: "한국 의대(빅5·인서울·지거국) 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "2026–2027 한국 의대 동시합격 선호도 랭킹 (설의·연의·카의·성의·울의)",
    seoDescription:
      "서울대·연세대·가톨릭대·성균관대·울산대(빅5 의대) 및 고려대·한양대·중앙대·경희대·아주대·인하대·부산대·경북대 의예과 동시합격 선호도 비교.",
    introEn:
      "Cross-Admit enrollment preference across Korea's top medical universities (Big 5 hospitals and national flagship medical schools).",
    introKo:
      "서울대·연세대·가톨릭대·성균관대·울산대(빅5 의대)와 주요 의과대학의 실제 복수합격 등록 선호도 랭킹입니다.",
    schoolSlugs: [
      "snu", "yonsei", "catholic-med", "skku", "ulsan-med", "korea", "hanyang",
      "cau", "khu", "ajou", "inha", "gachon", "pnu", "knu",
    ],
    keywords: [
      "한국 의대 서열 동시합격",
      "빅5 의대 선호도",
      "서울대 의대 연세대 의대 비교",
      "의대 크로스어드밋 스코어 2026",
    ],
  },
  {
    slug: "korea-stem",
    localePrimary: "ko",
    badge: "KR · 이공계 · 과기원",
    titleEn: "Top Korean STEM & Engineering Universities Cross-Admit Rankings (2026–2027)",
    titleKo: "한국 이공계 · 과기원(KAIST·포스텍·서울대 공대) 동시합격 랭킹 (2026–2027)",
    seoTitle: "2026–2027 한국 공대 · 과기원 동시합격 랭킹 (서울대·KAIST·포스텍·유니스트)",
    seoDescription:
      "서울대 공대, KAIST, POSTECH, 연세대·고려대 공대, 성균관대·한양대 공대, UNIST, GIST, DGIST, KENTECH 이공계 크로스어드밋 스코어 비교.",
    introEn:
      "Comparing Korea's leading science & engineering institutes (SNU, KAIST, POSTECH, UNIST, GIST, DGIST, SKKU, Hanyang) by real cross-admit preference.",
    introKo:
      "서울대·KAIST·포스텍·연고대 공대·성대·한양대·UNIST·GIST·DGIST·켄텍 이공계 동시합격자들의 실제 선택 통계입니다.",
    schoolSlugs: ["snu", "kaist", "postech", "yonsei", "korea", "skku", "hanyang", "unist", "gist", "dgist", "kentech", "inha", "ajou"],
    keywords: [
      "카이스트 포스텍 동시합격",
      "서울대 공대 카이스트 비교",
      "한국 공대 순위 2026",
      "유니스트 지스트 디지스트 비교",
    ],
  },
  {
    slug: "uk-russell-group",
    localePrimary: "en",
    badge: "UK · RUSSELL GROUP",
    titleEn: "UK Russell Group Cross-Admit Rankings (2026–2027)",
    titleKo: "영국 러셀그룹(옥스브리지·LSE·임페리얼) 동시합격 랭킹 (2026–2027)",
    seoTitle: "UK Russell Group Cross-Admit Rankings (2026–2027): Oxford, Cambridge, LSE, Imperial",
    seoDescription:
      "Compare UCAS firm-choice preference across Oxford, Cambridge, Imperial, LSE, UCL, King's College London, Edinburgh, Warwick, Manchester, Bristol, and Durham.",
    introEn:
      "Where UCAS offer-holders actually place their Firm Choice among the UK's top Russell Group universities.",
    introKo:
      "옥스퍼드·케임브리지·임페리얼·LSE·UCL·에든버러·워릭 등 영국 러셀그룹 대학의 실제 진학 선택 순위입니다.",
    schoolSlugs: [
      "oxford", "cambridge", "imperial", "lse", "ucl", "kcl", "edinburgh",
      "warwick", "manchester", "bristol", "durham", "st-andrews", "bath",
    ],
    keywords: [
      "uk russell group cross admit",
      "oxford vs cambridge vs lse vs imperial",
      "ucas firm choice rankings 2026",
      "영국 대학 러셀그룹 순위",
    ],
  },
  {
    slug: "japan",
    localePrimary: "ja",
    badge: "JP · 旧帝大 · 東京一工 · 早慶",
    titleEn: "Top Japanese Universities Cross-Admit Rankings (UTokyo, Kyoto, Waseda, Keio, 2026–2027)",
    titleKo: "일본 주요 대학(도쿄대·교토대·와세다·게이오) W합격 선호도 랭킹 (2026–2027)",
    titleJa: "日本主要大学 W合格人気ランキング（旧帝大・東京一工・早慶 2026–2027）",
    seoTitle: "日本 大学 W合格人気ランキング (2026–2027) | 東大・京大・早稲田・慶應 進学先実測",
    seoDescription:
      "東京大学・京都大学・東京科学大学・一橋大学・大阪大学・東北大学・早稲田大学・慶應義塾大学のW合格（両方合格）実測進学先データ比較（2026–2027）。",
    introEn:
      "Observed W-admit (W合格) enrollment choices across Japan's former Imperial Universities and top private institutions (Waseda & Keio).",
    introKo:
      "도쿄대·교토대·도쿄과학대·오사카대·히토쓰바시대·와세다·게이오 등 일본 주요 대학 W합격 실제 등록 순위입니다.",
    introJa:
      "東大・京大・東京科学大・一橋大・旧帝大および早稲田・慶應にW合格（両方合格）した受験生が実際にどちらへ進学したかを実測データで比較します。",
    schoolSlugs: [
      "utokyo", "kyoto", "science-tokyo", "osaka", "hitotsubashi", "tohoku",
      "nagoya", "kyushu", "hokkaido", "keio", "waseda",
    ],
    keywords: [
      "W合格 どっち",
      "早稲田 慶應 W合格",
      "東大 京大 併願",
      "旧帝大 人気ランキング",
      "japan university cross admit",
    ],
  },
  {
    slug: "japan-sokei-march",
    localePrimary: "ja",
    badge: "JP · 早慶上理 · MARCH",
    titleEn: "Japan Private Top Universities (Waseda, Keio, Sophia, MARCH) W-Admit Rankings (2026–2027)",
    titleKo: "일본 사립 명문(소케이·조치·MARCH) W합격 선호도 랭킹 (2026–2027)",
    titleJa: "早慶上理・MARCH W合格人気ランキング（2026–2027 実測）",
    seoTitle: "早慶上理・MARCH W合格どっちを選ぶ？実測進学先ランキング (2026–2027)",
    seoDescription:
      "早稲田・慶應・上智・ICU・東京理科大およびMARCH（明治・青山学院・立教・中央・法政）にW合格した受験生の実際の進学先比率を比較します。",
    introEn:
      "Where dual-admitted Japanese private university applicants actually enroll across Waseda, Keio, Sophia, ICU, TUS, and MARCH (Meiji, Aoyama, Rikkyo, Chuo, Hosei).",
    introKo:
      "와세다·게이오·소피아·도쿄이과대 및 MARCH(메이지·아오야마·릿쿄·주오·호세이) 동시합격 실제 선택률 순위입니다.",
    introJa:
      "早稲田・慶應・上智・ICU・東京理科大およびMARCH（明治・青学・立教・中央・法政）のW合格で実際に選ばれている大学を実測データで一覧比較します。",
    schoolSlugs: [
      "keio", "waseda", "sophia", "icu-jp", "tus", "meiji", "rikkyo", "aoyama", "chuo", "hosei",
    ],
    keywords: [
      "早慶 W合格 どっち",
      "MARCH W合格 ランキング",
      "明治 青学 立教 どっち",
      "早稲田 慶應 進学率",
      "早慶上理 MARCH 比較",
    ],
  },
  {
    slug: "japan-kankandoritsu",
    localePrimary: "ja",
    badge: "JP · 関西国公立 · 関関同立",
    titleEn: "Kansai Top Universities (Kyoto, Osaka, Kobe, Kankandoritsu) W-Admit Rankings (2026–2027)",
    titleKo: "일본 간사이 명문(교토·오사카·고베·칸칸도리츠) W합격 랭킹 (2026–2027)",
    titleJa: "関関同立・関西国公立（京大・阪大・神大）W合格ランキング（2026–2027）",
    seoTitle: "関関同立・京阪神 W合格どっちを選ぶ？実測進学先ランキング (2026–2027)",
    seoDescription:
      "京都大学・大阪大学・神戸大学と関関同立（同志社・立命館・関西学院・関西大学）のW合格実測進学先データを比較します。",
    introEn:
      "Observed W-admit enrollment choices across Kansai's leading national and private universities (Kyoto, Osaka, Kobe, Doshisha, Ritsumeikan, Kwansei Gakuin, Kansai).",
    introKo:
      "교토대·오사카대·고베대 및 칸칸도리츠(도시샤·리쓰메이칸·간세이가쿠인·간사이대) W합격 실제 등록 순위입니다.",
    introJa:
      "京都大学・大阪大学・神戸大学と関関同立（同志社・立命館・関西学院・関西大学）のW合格で実際に選ばれている進学先を実測データで比較します。",
    schoolSlugs: ["kyoto", "osaka", "kobe", "doshisha", "ritsumeikan", "kwansei", "kansai"],
    keywords: [
      "関関同立 W合格 どっち",
      "同志社 立命館 どっち",
      "関学 関大 比較",
      "京阪神 関関同立 併願",
    ],
  },
  {
    slug: "china-c9",
    localePrimary: "zh",
    badge: "CN · C9 联盟",
    titleEn: "China C9 League Cross-Admit Rankings (Tsinghua, Peking, Fudan, SJTU, 2026–2027)",
    titleKo: "중국 C9 연맹(칭화대·베이징대·푸단대·상하이교통대) 동시합격 랭킹 (2026–2027)",
    seoTitle: "China C9 League Cross-Admit Rankings (2026–2027) | 中国C9高校双录取排名",
    seoDescription:
      "Revealed enrollment preference across China's C9 League: Tsinghua, Peking, Fudan, Shanghai Jiao Tong, Zhejiang, USTC, Nanjing, HIT, and Xi'an Jiaotong.",
    introEn:
      "Where dual-admitted students choose to enroll across China's elite C9 League universities.",
    introKo:
      "칭화대·베이징대·푸단대·상하이교통대·저장대·중국과학기술대 등 중국 C9 최상위 대학 동시합격 선호도 랭킹입니다.",
    schoolSlugs: ["tsinghua", "peking", "fudan", "sjtu", "zju", "ustc", "nanjing", "hit", "xjtu"],
    keywords: [
      "china c9 league cross admit",
      "tsinghua vs peking cross admit",
      "中国C9大学双录取排名",
      "중국 대학 C9 순위",
    ],
  },
  {
    slug: "canada",
    localePrimary: "en",
    badge: "CA · TOP CANADIAN",
    titleEn: "Top Canadian Universities by CrossAdmit Score (2026–2027)",
    titleKo: "캐나다 주요 대학(토론토·워털루·UBC·맥길) 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "Top Canadian Universities Cross-Admit Rankings (2026–2027): UofT, Waterloo, UBC, McGill",
    seoDescription:
      "Compare University of Toronto, Waterloo, UBC, McGill, McMaster, Queen's, and UAlberta by real cross-admit enrollment preference.",
    introEn:
      "Head-to-head enrollment choices among Canada's leading research and co-op universities.",
    introKo:
      "토론토대·워털루·UBC·맥길·맥마스터·퀸즈대 등 캐나다 최상위 대학 동시합격 선택 통계입니다.",
    schoolSlugs: ["utoronto", "waterloo", "ubc", "mcgill", "mcmaster", "queens-ca", "ualberta"],
    keywords: [
      "canada university cross admit",
      "uoft vs waterloo vs ubc vs mcgill",
      "top canadian universities 2026",
      "캐나다 대학 순위",
    ],
  },
  {
    slug: "europe",
    localePrimary: "en",
    badge: "EU · CONTINENTAL EUROPE",
    titleEn: "Top European Universities Cross-Admit Rankings (2026–2027)",
    titleKo: "유럽 최상위 대학(ETH 취리히·TUM·HEC·보코니) 동시합격 랭킹 (2026–2027)",
    seoTitle: "Top European Universities Cross-Admit Rankings (2026–2027): ETH Zurich, TUM, HEC",
    seoDescription:
      "Revealed enrollment preference across continental Europe's premier universities: ETH Zurich, EPFL, TUM, LMU Munich, RWTH Aachen, HEC Paris, INSEAD, Bocconi, Sciences Po, TU Delft, and UvA.",
    introEn:
      "Comparing Europe's top engineering, economics, and business schools by real cross-admit student preference.",
    introKo:
      "ETH 취리히·EPFL·뮌헨공대(TUM)·HEC 파리·보코니·델프트공대 등 유럽 명문대 동시합격 선호도 순위입니다.",
    schoolSlugs: [
      "eth-zurich", "epfl", "tum", "lmu-munich", "rwth-aachen", "hec-paris",
      "insead", "bocconi", "sciences-po", "tu-delft", "uva-nl",
    ],
    keywords: [
      "europe university cross admit",
      "eth zurich vs epfl vs tum",
      "hec paris vs bocconi vs insead",
      "유럽 대학 순위 2026",
    ],
  },
  {
    slug: "india-iit",
    localePrimary: "en",
    badge: "IN · IIT · IISc · BITS",
    titleEn: "Top Indian IITs, IISc & BITS Cross-Admit Rankings (2026–2027)",
    titleKo: "인도 IIT · IISc · BITS 공대 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "Top Indian IITs & BITS Cross-Admit Rankings (2026–2027): IIT Bombay vs Delhi vs Madras",
    seoDescription:
      "Compare IIT Bombay, IIT Delhi, IIT Madras, IIT Kanpur, IIT Kharagpur, IIT Roorkee, IISc Bangalore, BITS Pilani, and IIIT Hyderabad by real student preference.",
    introEn:
      "Revealed preference across India's top engineering & science institutes based on real admit enrollment decisions.",
    introKo:
      "IIT 봄베이·델리·마드라스·칸푸르·IISc·BITS 필라니 등 인도 최상위 이공계 대학 선호도 순위입니다.",
    schoolSlugs: [
      "iit-bombay", "iit-delhi", "iit-madras", "iit-kanpur", "iit-kharagpur",
      "iit-roorkee", "iisc", "bits-pilani", "iiit-hyderabad",
    ],
    keywords: [
      "iit bombay vs iit delhi cross admit",
      "top iits preference ranking 2026",
      "bits pilani vs iiit hyderabad",
    ],
  },
  {
    slug: "asia-pacific",
    localePrimary: "en",
    badge: "APAC · SG · HK · AU",
    titleEn: "Top Asia-Pacific Universities Cross-Admit Rankings (NUS, HKU, Melbourne, 2026–2027)",
    titleKo: "아시아·태평양 명문대(NUS·HKU·멜버른·시드니) 동시합격 랭킹 (2026–2027)",
    seoTitle: "Top Asia-Pacific Universities Cross-Admit Rankings (2026–2027): NUS, NTU, HKU, Melbourne",
    seoDescription:
      "Compare NUS, NTU Singapore, HKU, CUHK, HKUST, University of Melbourne, Sydney, UNSW, and ANU by real Cross-Admit preference.",
    introEn:
      "Head-to-head enrollment choices across Singapore, Hong Kong, and Australia's flagship universities.",
    introKo:
      "싱가포르국립대(NUS)·난양공대(NTU)·홍콩대(HKU)·멜버른대·시드니대 등 아태권 명문대 동시합격 비교입니다.",
    schoolSlugs: ["nus", "ntu-sg", "hku", "hkust", "cuhk", "unimelb", "usyd", "unsw", "anu"],
    keywords: [
      "nus vs ntu cross admit",
      "hku vs cuhk vs hkust",
      "melbourne vs sydney university cross admit",
      "싱가포르 홍콩 호주 대학 순위",
    ],
  },
  {
    slug: "korea-seoseonghan-jungkyung",
    localePrimary: "ko",
    badge: "KR · 서성한 · 중경외시 · 건동홍",
    titleEn: "Seoul Top Private & Mid-Tier Universities Cross-Admit Rankings (SKKU, Sogang, Hanyang, CAU, KHU, 2026–2027)",
    titleKo: "서성한 · 중경외시 · 건동홍 동시합격 선호도 랭킹 (2026–2027 정시·수시)",
    seoTitle: "2026–2027 서성한·중경외시·건동홍 동시합격 선호도 랭킹 (실측 선택률)",
    seoDescription:
      "서강대·성균관대·한양대(서성한), 중앙대·경희대·한국외대·서울시립대·이화여대(중경외시이), 건국대·동국대·홍익대·인하대·아주대 실제 크로스어드밋 스코어 비교.",
    introEn:
      "Real dual-admit choices across Seoul's most competitive private & municipal universities: SKKU, Sogang, Hanyang, CAU, KHU, HUFS, UOS, Ewha, Konkuk, Dongguk, and Hongik.",
    introKo:
      "수시 추합·정시 가나다군에서 가장 많이 겹치는 서성한·중경외시·이화여대·건동홍·인하·아주대 동시합격자들의 실제 최종 등록 선택 통계입니다.",
    schoolSlugs: [
      "skku", "sogang", "hanyang", "cau", "khu", "uos", "hufs", "ewha",
      "konkuk", "dongguk", "hongik", "inha", "ajou", "kookmin", "soongsil", "sejong",
    ],
    keywords: [
      "서성한 동시합격 순위",
      "중경외시 동시합격 선호도",
      "건동홍 비교",
      "성균관대 한양대 서강대 어디",
      "중앙대 경희대 시립대 비교",
    ],
  },
  {
    slug: "korea-law-schools",
    localePrimary: "ko",
    badge: "KR · 법학전문대학원 (로스쿨)",
    titleEn: "Korean Law Schools (LEET) Cross-Admit Preference Rankings (2026–2027)",
    titleKo: "한국 법학전문대학원(로스쿨) 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "2026–2027 한국 로스쿨(법학전문대학원) 선호도·가나군 동시합격 랭킹",
    seoDescription:
      "서울대·연세대·고려대·성균관대·한양대·이화여대·경희대·중앙대·서울시립대·한국외대·부산대·경북대 등 국내 주요 법학전문대학원(로스쿨) 가·나군 동시합격 선호도 비교.",
    introEn:
      "Revealed preference among Korean Law School (LEET) dual-admits choosing between Group A and Group B offers across Korea's leading law schools.",
    introKo:
      "국내 법학전문대학원(로스쿨) 가·나군 동시합격자들의 실제 최종 등록 선택률과 변호사시험 아웃풋 기반 선호도 순위입니다.",
    schoolSlugs: [
      "snu", "yonsei", "korea", "skku", "hanyang", "ewha", "khu", "cau",
      "uos", "hufs", "konkuk", "pnu", "knu", "cnu", "jnu", "inha", "ajou",
    ],
    keywords: [
      "한국 로스쿨 서열 동시합격",
      "로스쿨 가나군 선택",
      "서울대 연세대 고려대 로스쿨",
      "성균관대 한양대 로스쿨 비교",
    ],
  },
  {
    slug: "us-engineering",
    localePrimary: "en",
    badge: "US · ENGINEERING",
    titleEn: "Best US Engineering Schools by CrossAdmit Score (2026–2027)",
    titleKo: "미국 공과대학(Engineering) 최상위 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "Best US Engineering Schools Cross-Admit Rankings (2026–2027): MIT, Stanford, Berkeley, GT",
    seoDescription:
      "Where dual-admitted Engineering students actually enroll across MIT, Stanford, Caltech, UC Berkeley, CMU, Georgia Tech, UMich, Cornell, UIUC, UT Austin, and Purdue.",
    introEn:
      "Head-to-head enrollment choices among dual-admitted undergraduate and graduate engineering students comparing MIT, Stanford, Caltech, Berkeley, CMU, Georgia Tech, and top public engineering schools.",
    introKo:
      "MIT·스탠포드·칼텍·버클리·CMU·조지아텍·미시간·코넬·UIUC·퍼듀 등 미국 최상위 공과대학 동시합격 선택 통계입니다.",
    schoolSlugs: [
      "mit", "stanford", "caltech", "uc-berkeley", "cmu", "princeton", "cornell",
      "gatech", "umich", "uiuc", "ut-austin", "purdue", "columbia", "ucla",
    ],
    keywords: [
      "best us engineering schools cross admit",
      "mit vs stanford vs caltech engineering",
      "georgia tech vs umich vs uiuc engineering",
      "berkeley vs cmu engineering cross admit",
    ],
  },
  {
    slug: "us-econ-finance",
    localePrimary: "en",
    badge: "US · ECON & WALL STREET FINANCE",
    titleEn: "Best US Economics & Finance Target Schools by Cross-Admit (2026–2027)",
    titleKo: "미국 경제·금융(월스트리트 타겟) 최상위 대학 동시합격 랭킹 (2026–2027)",
    seoTitle: "Top US Finance & Economics Target Schools Cross-Admit Rankings (2026–2027): Wharton, Harvard, Stern",
    seoDescription:
      "Compare Wall Street IB/PE/Quant target universities by real cross-admit preference: Harvard, UPenn Wharton, Princeton, MIT, Stanford, UChicago, Columbia, Yale, NYU Stern, Duke, and Cornell.",
    introEn:
      "Revealed enrollment preference among top undergraduate Economics, Finance, and Quant cross-admits targeting Wall Street IB, hedge funds, and consulting.",
    introKo:
      "하버드·유펜 와튼·프린스턴·시카고·컬럼비아·예일·NYU 스턴·듀크·코넬 등 월스트리트 타겟 경제·금융 명문대 동시합격 순위입니다.",
    schoolSlugs: [
      "harvard", "upenn", "stanford", "princeton", "mit", "uchicago", "columbia",
      "yale", "duke", "nyu", "cornell", "northwestern", "uc-berkeley", "umich",
    ],
    keywords: [
      "wharton vs harvard vs princeton finance",
      "wall street target schools cross admit",
      "nyu stern vs cornell dyson cross admit",
      "best economics colleges revealed preference 2026",
    ],
  },
  // ==================== BLUE-OCEAN SEO / GEO HUBS ====================
  {
    slug: "kr-junior-colleges",
    localePrimary: "ko",
    badge: "KR · 전문대학 취업·편입",
    titleEn: "Top Korean Junior & Vocational Colleges Cross-Admit Rankings (2026–2027)",
    titleKo: "한국 주요 전문대학 크로스어드밋 스코어 & 취업·편입 비교 (2026–2027)",
    seoTitle: "2026–2027 한국 전문대학 순위·동시합격 비교 (인하공전·동양미래·명지전문·한양여대·배화여대)",
    seoDescription:
      "인하공전·동양미래대·명지전문대·한양여대·배화여대·부천대·대림대·연성대·백석문화대·서울예대·동아방송예대 등 한국 주요 전문대학 실측 동시합격 선택률과 학과·취업 후기 비교.",
    introEn:
      "Real dual-admit enrollment preferences across South Korea's leading vocational and junior colleges (2-3 year tracks), covering practical employment, nursing, aviation, arts, and 4-year transfer outcomes.",
    introKo:
      "인하공전·동양미래대·명지전문대·한양여대·배화여대·백석문화대 등 수도권·전국 주요 전문대학 동시합격자들의 실제 최종 등록 선택 통계와 학과별 후기입니다.",
    schoolSlugs: [
      "inhatc", "dongyang", "mjc", "hywoman", "baewha", "seoularts", "dima",
      "daelim", "bc-kr", "yeonsung", "yuhan", "shingu", "induk", "sewc",
      "du-kr", "bscu", "sammyung-h", "kopo", "kiwu",
    ],
    keywords: [
      "전문대 순위 2026",
      "수도권 전문대 비교",
      "인하공전 동양미래대 명지전문대 비교",
      "명지전문대 배화여대 한양여대 동시합격",
      "전문대 편입 취업률 순위",
    ],
  },
  {
    slug: "kr-regional-national",
    localePrimary: "ko",
    badge: "KR · 지거국 & 지역 주요대",
    titleEn: "Korean Regional National & Major Local Universities Cross-Admit Rankings (2026–2027)",
    titleKo: "지거국(지방거점국립대) & 지역 주요 대학 동시합격 선호도 랭킹 (2026–2027)",
    seoTitle: "2026–2027 지거국(지방거점국립대)·지역 주요대 순위 및 동시합격 비교 (부산대·경북대·전북대·충남대)",
    seoDescription:
      "부산대·경북대·전남대·충남대·전북대·충북대·강원대·경상국립대·제주대(지거국 9개교)와 부경대·인천대·동아대·영남대·계명대·경성대 등 지역 주요 대학 실제 동시합격 선호도 비교.",
    introEn:
      "Head-to-head enrollment choices across South Korea's 9 Flagship Regional National Universities (지거국) and top regional private universities, factoring in public tuition ROI and regional public-enterprise quotas.",
    introKo:
      "등록금 가성비와 공기업 지역인재 채용 메리트로 인기 높은 지거국 9개교(부산·경북·전남·충남·전북·충북·강원·경상국립·제주대) 및 주요 지역 대학의 실측 동시합격 비교입니다.",
    schoolSlugs: [
      "pnu", "knu", "jnu", "cnu-daejeon", "jbnu", "cbnu", "kangwon", "gnu", "jejunu",
      "pknu", "inu", "donga", "yu", "kmu", "chosun", "wku", "ks-kr",
    ],
    keywords: [
      "지거국 순위 2026",
      "지방거점국립대 동시합격",
      "부산대 경북대 충남대 전북대 비교",
      "동아대 경성대 부경대 비교",
      "지역인재 공기업 대학 추천",
    ],
  },
  {
    slug: "kr-new-majors",
    localePrimary: "ko",
    badge: "KR · 2026–2027 무전공 · 신설·첨단학과",
    titleEn: "Korea 2026–2027 New Majors, Undeclared (무전공) & AI/Semiconductor Track Universities",
    titleKo: "2026–2027 신설·첨단학과 & 무전공(자유전공학부) 인기 대학 비교",
    seoTitle: "2026–2027 무전공(자유전공학부)·AI·반도체 신설 첨단학과 대학 순위 및 입결 비교",
    seoDescription:
      "2025~2027 대거 신설된 자유전공학부(무전공·전공자율선택제), 계약학과(반도체·배터리), AI·데이터·첨단융합학과 보유 주요 대학의 실측 동시합격 선택률과 재학생 후기.",
    introEn:
      "Comparing leading Korean universities expanding undeclared (무전공 / 자유전공학부), AI, semiconductor contract, and cutting-edge interdisciplinary majors for the 2026–2027 admissions cycle.",
    introKo:
      "과거 입결 데이터가 부족한 2026~2027 신설 무전공(자유전공학부) 및 AI·반도체·첨단융합학과 주요 대학의 실측 선호도·복수합격 데이터와 재학생 커뮤니티 Q&A를 모았습니다.",
    schoolSlugs: [
      "snu", "yonsei", "korea", "kaist", "postech", "unist", "skku", "sogang",
      "hanyang", "cau", "khu", "uos", "konkuk", "dongguk", "ajou", "inha", "gachon",
    ],
    keywords: [
      "무전공 입결 2026 2027",
      "자유전공학부 대학 비교",
      "반도체 계약학과 동시합격 순위",
      "신설학과 AI 융합 대학 비교",
      "전공자율선택제 대학 순위",
    ],
  },
  {
    slug: "us-community-college-transfer",
    localePrimary: "en",
    badge: "US · COMMUNITY COLLEGE TRANSFER",
    titleEn: "Best US Universities for Community College Transfer Students (2026–2027)",
    titleKo: "미국 커뮤니티 칼리지(CC) 편입 인기 TOP 대학 비교 (UCLA·버클리·UVA, 2026–2027)",
    seoTitle: "Best US Transfer Destinations from Community College (2026–2027): UCLA, Berkeley, UCSD, UVA",
    seoDescription:
      "Compare top transfer-friendly US public & private universities for Community College (SMC, De Anza, NVCC) transfer students: UCLA, UC Berkeley, UCSD, UCI, UCSB, UC Davis, UVA, UMich, UT Austin, and USC.",
    introEn:
      "Revealed enrollment preferences among transfer students moving from US Community Colleges (California CCC TAG/TAP, Virginia NVCC, Texas CC) into top 4-year universities.",
    introKo:
      "산타모니카 칼리지(SMC)·디안자 칼리지(De Anza) 등 미국 커뮤니티 칼리지에서 4년제 명문대(UC 계열·USC·UVA·미시간·UT오스틴)로 편입하는 학생들의 실측 선택 통계입니다.",
    schoolSlugs: [
      "ucla", "uc-berkeley", "ucsd", "uci", "ucsb", "uc-davis", "usc",
      "umich", "uva", "unc", "ut-austin", "gatech", "uf", "uw", "nyu",
    ],
    keywords: [
      "community college transfer to ucla vs berkeley",
      "smc to ucla transfer stats 2026",
      "de anza to uc berkeley transfer",
      "best uc transfer schools cross admit",
      "미국 커뮤니티 칼리지 편입 순위",
    ],
  },
  {
    slug: "kr-exchange-universities",
    localePrimary: "en",
    badge: "GLOBAL · EXCHANGE IN KOREA",
    titleEn: "Best Korean Universities for Foreign Exchange & Study Abroad Students (2026–2027)",
    titleKo: "외국인 교환학생·유학생이 가장 선호하는 한국 대학 랭킹 (2026–2027)",
    seoTitle: "Best Korean Universities for Exchange Students (2026–2027): Yonsei vs Korea U vs SNU vs SKKU",
    seoDescription:
      "Compare Yonsei, Korea University, SNU, SKKU, Hanyang, Sogang, Ewha, Kyung Hee, CAU, HUFS, KAIST, and Pusan National for international exchange semesters, English courses, dorms, and real student Q&A.",
    introEn:
      "Choosing a semester exchange or degree program in South Korea? Compare top Korean host universities by student preference, English-taught courses, campus life, and cross-border student Q&A.",
    introKo:
      "미국·유럽·일본 교환학생과 유학생들이 가장 많이 지원하는 한국 주요 대학의 영어 강의, 기숙사, 캠퍼스 분위기 및 실제 교환학생 Q&A 허브입니다.",
    schoolSlugs: [
      "yonsei", "korea", "snu", "skku", "hanyang", "sogang", "ewha",
      "khu", "cau", "hufs", "kaist", "pnu", "uos", "konkuk",
    ],
    keywords: [
      "yonsei vs korea university exchange",
      "best university for exchange in korea 2026",
      "study abroad in seoul snu vs yonsei vs ku",
      "korean university english courses exchange",
      "한국 교환학생 대학 비교",
    ],
  },
];

export function getRankingHubBySlug(slug: string): RankingHubConfig | undefined {
  return RANKING_HUBS.find((h) => h.slug === slug);
}

export function getHubsForUniversity(uniSlug: string, limit = 4): RankingHubConfig[] {
  const s = (uniSlug || "").toLowerCase();
  return RANKING_HUBS.filter((h) => h.schoolSlugs.includes(s)).slice(0, limit);
}
