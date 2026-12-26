import type { CoreLang, Lang, LocalizedText } from "./types";

export interface LanguageOption {
  code: Lang;
  shortCode: string;
  flag: string;
  nativeName: string;
  englishName: string;
  regionGroup: "East Asia" | "Global & Europe" | "South & SE Asia";
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "ko", shortCode: "KO", flag: "🇰🇷", nativeName: "한국어", englishName: "Korean", regionGroup: "East Asia" },
  { code: "en", shortCode: "EN", flag: "🇺🇸", nativeName: "English", englishName: "English", regionGroup: "Global & Europe" },
  { code: "zh", shortCode: "ZH", flag: "🇨🇳", nativeName: "简体中文", englishName: "Chinese (Simplified)", regionGroup: "East Asia" },
  { code: "ja", shortCode: "JA", flag: "🇯🇵", nativeName: "日本語", englishName: "Japanese", regionGroup: "East Asia" },
  { code: "es", shortCode: "ES", flag: "🇪🇸", nativeName: "Español", englishName: "Spanish", regionGroup: "Global & Europe" },
  { code: "fr", shortCode: "FR", flag: "🇫🇷", nativeName: "Français", englishName: "French", regionGroup: "Global & Europe" },
  { code: "de", shortCode: "DE", flag: "🇩🇪", nativeName: "Deutsch", englishName: "German", regionGroup: "Global & Europe" },
  { code: "pt", shortCode: "PT", flag: "🇧🇷", nativeName: "Português", englishName: "Portuguese", regionGroup: "Global & Europe" },
  { code: "vi", shortCode: "VI", flag: "🇻🇳", nativeName: "Tiếng Việt", englishName: "Vietnamese", regionGroup: "South & SE Asia" },
  { code: "id", shortCode: "ID", flag: "🇮🇩", nativeName: "Bahasa Indonesia", englishName: "Indonesian", regionGroup: "South & SE Asia" },
  { code: "th", shortCode: "TH", flag: "🇹🇭", nativeName: "ไทย", englishName: "Thai", regionGroup: "South & SE Asia" },
  { code: "hi", shortCode: "HI", flag: "🇮🇳", nativeName: "हिन्दी", englishName: "Hindi", regionGroup: "South & SE Asia" },
];

export const SUPPORTED_LANG_CODES: Lang[] = SUPPORTED_LANGUAGES.map((l) => l.code);

export function isSupportedLang(value: string | null | undefined): value is Lang {
  if (!value) return false;
  return (SUPPORTED_LANG_CODES as string[]).includes(value);
}

/**
 * Maps each UI language setting to its primary default region/country
 * so switching language in the Navbar immediately surfaces that country's universities, DB, VS, and videos.
 */
export function getDefaultRegionForLang(
  lang: Lang
): "US" | "JP" | "KR" | "CA" | "EU" | "CN" | "IN" | "LATAM" | "ASIA" {
  switch (lang) {
    case "ko":
      return "KR";
    case "ja":
      return "JP";
    case "zh":
      return "CN";
    case "hi":
      return "IN";
    case "es":
    case "pt":
      return "LATAM";
    case "de":
    case "fr":
      return "EU";
    case "vi":
    case "id":
    case "th":
      return "ASIA";
    case "en":
    default:
      return "US";
  }
}

/**
 * Exact default Raw Dataset scope (country-level where available, otherwise region-level)
 * so every visitor's default/selected language immediately surfaces their home universities!
 * Format: "CC:<ISO2>" for exact country (e.g. "CC:FR", "CC:DE", "CC:JP", "CC:KR", "CC:US")
 * or "<REGION>" for multi-country regions (e.g. "EU", "LATAM", "ASIA").
 */
export function getDefaultRawScopeForLang(lang: Lang): string {
  switch (lang) {
    case "ko":
      return "CC:KR";
    case "ja":
      return "CC:JP";
    case "fr":
      return "CC:FR";
    case "de":
      return "CC:DE";
    case "zh":
      return "CC:CN";
    case "hi":
      return "CC:IN";
    case "pt":
      return "CC:BR";
    case "es":
      return "CC:ES";
    case "id":
      return "CC:ID";
    case "th":
      return "CC:TH";
    case "vi":
      return "CC:VN";
    case "en":
    default:
      return "CC:US";
  }
}

export function getDefaultWorldCupScopeForLang(lang: Lang): string {
  switch (lang) {
    case "ko":
      return "CC:KR";
    case "ja":
      return "CC:JP";
    case "zh":
      return "CC:CN";
    case "hi":
      return "CC:IN";
    case "pt":
      return "CC:BR";
    case "es":
      return "REG:LATAM";
    case "de":
      return "CC:DE";
    case "fr":
      return "CC:FR";
    case "vi":
    case "id":
    case "th":
      return "REG:ASIA";
    case "en":
    default:
      return "GLOBAL";
  }
}

export interface UIStrings {
  flag: string;
  code: string;
  label: string;
  nav: {
    home: string;
    raw: string;
    match?: string;
    rankings: string;
    tier: string;
    map: string;
    lounge: string;
    admissions: string;
    register: string;
    registerShort: string;
    registerMobile: string;
    verify: string;
    card: string;
    selectLanguage: string;
    searchLanguage: string;
    noLanguageFound: string;
  };
  regions: {
    ALL: string;
    GLOBAL: string;
    KR: string;
    US: string;
    UK: string;
    EU: string;
    CA: string;
    JP: string;
    CN: string;
    IN: string;
    ASIA: string;
    AU: string;
    LATAM: string;
    MEA: string;
  };
  hero: {
    countriesLabel: string;
    universitiesLabel: string;
    tierLink: string;
    headline: string;
    subHighlight: string;
    subMid: string;
    subStrong: string;
    subAfter: string;
    estimatedBadge: string;
    samplePrefix: string;
    searchLeft: string;
    searchRight: string;
    loungeSuffix: string;
    swapTitle: string;
    swapLabel: string;
    detailRawCta: string;
    logChoiceCta: string;
    rawSectionSuffix: string;
    loading: string;
    loadingHero: string;
    countSuffix: string;
    filterAll: string;
    filterChoose: string;
    viewThisPair: string;
    allRawLink: string;
    loadingRows: string;
    emptyPair: string;
    emptyFilter: string;
    firstLogCta: string;
    colYear: string;
    colRound: string;
    colEnrolled: string;
    colAlso: string;
    colSpecs: string;
    colReview: string;
    regularRound: string;
    undeclared: string;
    noSpecs: string;
    defaultReview: string;
    clickHint: string;
    previewPrefix: string;
    viewAllPairRawPrefix: string;
    viewAllPairRawSuffix: string;
    yearSuffix: string;
    yearUnknown: string;
    finalChoiceLabel: string;
    alsoAdmittedLabel: string;
    detailSpecsLabel: string;
    specGpa: string;
    specTest: string;
    specAid: string;
    specActivity: string;
    viewDetailBtn: string;
  };
  home: {
    vsSectionKicker: string;
    vsSectionTitle: string;
    verifiedOnlyBtn: string;
    allSamplesBtn: string;
    samplePrefix: string;
    detailsLink: string;
    moreVsPrefix: string;
    moreVsSuffix: string;
    noSearchResults: string;
    rawPreviewTitle: string;
    rawPreviewDescPrefix: string;
    rawPreviewDescSuffix: string;
    openFullRawPrefix: string;
    openFullRawSuffix: string;
    colYear: string;
    colRegion: string;
    colEnrolled: string;
    colAlso: string;
    colSpecs: string;
    colReview: string;
    cardRankingsTitle: string;
    cardRankingsDesc: string;
    cardTierTitle: string;
    cardTierDesc: string;
    cardMapTitle: string;
    cardMapDesc: string;
    cardLoungeTitle: string;
    cardLoungeDesc: string;
  };
  rankings: {
    badge: string;
    title: string;
    desc: string;
    universitiesUnit: string;
    countriesUnit: string;
    statCrossAdmit: string;
    statAdmissions: string;
    makeTierBtn: string;
    searchPlaceholder: string;
    sortPreference: string;
    sortWinrate: string;
    sortSamples: string;
    sortSelectivity: string;
    loading: string;
    empty: string;
    colUniv: string;
    colPrefIndex: string;
    colDirectH2h: string;
    colOfficialStats: string;
    colDb: string;
    colTopRival: string;
    studentsLabel: string;
    recordsUnit: string;
    loungeBtn: string;
    showingOf: string;
    bottomTitle: string;
    bottomDesc: string;
    bottomCta: string;
  };
  tier: {
    heroBadge: string;
    heroTitle: string;
    heroDesc: string;
    tabTier: string;
    tabBracket: string;
    tabShorts: string;
    tierTitle: string;
    tierDesc: string;
    downloadPng: string;
    exporting: string;
    tierDescs: Record<"S" | "A" | "B" | "C" | "D", string>;
    bracketTitle: string;
    bracketDesc: string;
    roundFinal: string;
    roundSemi: string;
    roundQuarter: string;
    roundOfSuffix: string;
    restartBracket: string;
    championBadge: string;
    matchAgreeLabel: string;
    shortsTitle: string;
    shortsDesc: string;
    copyCaption: string;
    copiedCaption: string;
    hideResult: string;
    showResult: string;
  };
  raw: {
    kicker: string;
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    schoolSearchPlaceholder: string;
    popularSchools: string;
    resetFilters: string;
    exportCsv: string;
    copyLink: string;
    copiedLink: string;
    allOffers: string;
    specsOnly: string;
    reviewOnly: string;
    scholarshipOnly: string;
    sortRich: string;
    sortYearDesc: string;
    sortYearAsc: string;
    sortOffersDesc: string;
    sortUnivAsc: string;
    expandAll: string;
    collapseAll: string;
    loading: string;
    empty: string;
    colYear: string;
    colRegion: string;
    colRound: string;
    colEnrolled: string;
    colAlso: string;
    colSpecs: string;
    colReview: string;
    loadMore: string;
    backToTop: string;
  };
  map: {
    kicker: string;
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    studyKoreaFilter: string;
    medicalFilter: string;
    openLounge: string;
    compareVs: string;
    officialSite: string;
    yieldLabel: string;
    membersLabel: string;
    loading: string;
    showingCountSuffix: string;
  };
  footer: {
    desc: string;
    platformTitle: string;
    trendingTitle: string;
    linkVs: string;
    linkRankings: string;
    linkRaw: string;
    linkTier: string;
    linkGlobalEn: string;
  };
  common: {
    noMatchUniv: string;
    searchUnivPlaceholder: string;
    tickerLive: string;
    tickerTooltip: string;
    pause: string;
    play: string;
    notFoundTitle: string;
    notFoundDesc: string;
    goHome: string;
    backToAll: string;
  };
  // Legacy top-level keys (kept 100% compatible)
  verifiedOn: string;
  verifiedOff: string;
  heroTag: string;
  votePrompt: string;
  pickThis: string;
  guessVsActual: string;
  publicGuess: string;
  realAdmit: string;
  retryVote: string;
  goDetail: string;
  contribBadge: string;
  contribTitleA: string;
  contribTitleHi: string;
  contribTitleB: string;
  contribDesc: string;
  contribCta: string;
  enrolledLabel: string;
  admittedTag: string;
  admittedShort: string;
  alsoAdmittedHeader: string;
  verifiedSeal: string;
  cardBannerTag: string;
  mapPromoTitle: string;
  mapPromoDesc: string;
  mapPromoCta: string;
  loungeSubtitle: string;
  autoSyncBadge: string;
  allLoungesCta: string;
  searchPlaceholder: string;
  cats: {
    all: string;
    medical: string;
    global: string;
    koreaStudy: string;
    rival: string;
    contract: string;
  };
  loungeTabs: {
    free: string;
    notices: string;
    news: string;
    gallery: string;
    youtube: string;
    admissions: string;
    life: string;
    career: string;
  };
  loungeCoreLabel: string;
  loungeExtraLabel: string;
  studyKoreaCalendarTitle: string;
  reasonChips: string[];
}

const KO: UIStrings = {
  flag: "🇰🇷",
  code: "KO",
  label: "한국어",
  nav: {
    home: "대학 비교 (VS)",
    raw: "로우 데이터",
    match: "스펙 매칭",
    rankings: "글로벌 랭킹",
    tier: "티어표·월드컵",
    map: "대학 지도",
    lounge: "대학 라운지",
    admissions: "합격 DB",
    register: "내 기록 남기기",
    registerShort: "기록하기",
    registerMobile: "+ 내 복수합격 기록하기",
    verify: "학교 인증",
    card: "입시 기록 카드",
    selectLanguage: "언어 선택",
    searchLanguage: "언어 검색 (예: 한국어, 日本語, 中文, English)...",
    noLanguageFound: "일치하는 언어가 없습니다.",
  },
  regions: {
    ALL: "🌍 전체",
    GLOBAL: "🌍 전 세계 TOP",
    KR: "🇰🇷 한국",
    US: "🇺🇸 미국",
    UK: "🇬🇧 영국",
    EU: "🇪🇺 유럽",
    CA: "🇨🇦 캐나다",
    JP: "🇯🇵 일본",
    CN: "🇨🇳 중국",
    IN: "🇮🇳 인도",
    ASIA: "🌏 아시아",
    AU: "🇦🇺 호주·NZ",
    LATAM: "🌎 중남미",
    MEA: "🌍 중동·아프리카",
  },
  hero: {
    countriesLabel: "170개국",
    universitiesLabel: "개 대학",
    tierLink: "🏆 선호도 티어표 · 16강 월드컵 →",
    headline: "두 대학에 동시 합격하면 어디를 선택할까?",
    subHighlight: "Cross-Admit(크로스어드밋)",
    subMid: "은 미국·해외 입시에서 가장 신뢰하는 ",
    subStrong: "실제 대학 선호도(Revealed Preference)",
    subAfter: " 지표입니다. 인위적인 대학 순위가 아니라, 두 학교에 동시 합격한 학생들의 진짜 최종 선택으로 증명합니다.",
    estimatedBadge: "Yield 모델 추정 · 첫 기록 참여 가능",
    samplePrefix: "실측 표본",
    searchLeft: "대학 A 검색 (예: 서울대, Harvard, 도쿄대)...",
    searchRight: "대학 B 검색 (예: 연세대, Stanford, 칭화대)...",
    loungeSuffix: "라운지",
    swapTitle: "좌우 대학 바꾸기",
    swapLabel: "바꾸기",
    detailRawCta: "상세 비교 · 로우 데이터 전체 보기 →",
    logChoiceCta: "내 선택 기록",
    rawSectionSuffix: "실제 선택 로우 데이터",
    loading: "로딩중...",
    loadingHero: "대학 비교기를 불러오는 중입니다...",
    countSuffix: "건",
    filterAll: "전체",
    filterChoose: "선택",
    viewThisPair: "이 조합 쫙 보기 →",
    allRawLink: "전체 8,000+ 클린 데이터",
    loadingRows: "동시합격 실제 선택 데이터를 불러오는 중입니다...",
    emptyPair: "아직 이 조합의 개별 실측 기록이 없습니다. 첫 번째 동시합격 선택을 기록해 보세요!",
    emptyFilter: "선택한 필터 조건의 기록이 없습니다.",
    firstLogCta: "첫 기록 남기기 →",
    colYear: "연도",
    colRound: "전형",
    colEnrolled: "최종 선택 (대학·전공)",
    colAlso: "함께 합격",
    colSpecs: "스펙 (내신·수능·GPA)",
    colReview: "선택 사유 / 후기",
    regularRound: "일반전형",
    undeclared: "전공 미기재",
    noSpecs: "스펙 미기재",
    defaultReview: "복수합격 후 최종 선택 등록",
    clickHint: "행을 클릭하면 원문 후기와 상세 스펙이 펼쳐집니다",
    previewPrefix: "최근",
    viewAllPairRawPrefix: "전체",
    viewAllPairRawSuffix: "건 로우 데이터 전용 페이지에서 쫙 보기 →",
    yearSuffix: "학년도",
    yearUnknown: "연도 미기재",
    finalChoiceLabel: "최종 선택:",
    alsoAdmittedLabel: "동시 합격 대학:",
    detailSpecsLabel: "상세 스펙:",
    specGpa: "내신/GPA:",
    specTest: "시험:",
    specAid: "장학:",
    specActivity: "활동:",
    viewDetailBtn: "개별 상세 보기",
  },
  home: {
    vsSectionKicker: "CROSS-ADMIT VS STATISTICS",
    vsSectionTitle: "주요 대학 복수합격 VS 선택 통계",
    verifiedOnlyBtn: "인증 표본만",
    allSamplesBtn: "전체 표본",
    samplePrefix: "표본",
    detailsLink: "상세 비교 →",
    moreVsPrefix: "VS 통계 더 보기 (",
    moreVsSuffix: "건 더 있음)",
    noSearchResults: "검색 결과가 없습니다. 상단 VS 비교기에서 원하는 두 대학을 직접 선택해 보세요.",
    rawPreviewTitle: "실측 복수합격 로우 데이터셋 (Raw Dataset Preview)",
    rawPreviewDescPrefix: "총 ",
    rawPreviewDescSuffix: "건의 실측 합격·등록·스펙·후기 원본 데이터 · 국가별 필터 / CSV 지원",
    openFullRawPrefix: "전체 로우 데이터 열기 (",
    openFullRawSuffix: "건)",
    colYear: "연도",
    colRegion: "국가",
    colEnrolled: "최종 등록 (Enrolled)",
    colAlso: "동시 합격 (Also Admitted)",
    colSpecs: "스펙 (GPA · 시험)",
    colReview: "후기 요약",
    cardRankingsTitle: "글로벌 크로스어드밋 스코어 랭킹",
    cardRankingsDesc: "7,054개 대학 크로스어드밋 스코어 · 맞대결 순위표",
    cardTierTitle: "티어표 · 16강 월드컵",
    cardTierDesc: "S~D 티어표·쇼츠/릴스 카드 30초 제작",
    cardMapTitle: "글로벌 대학 지도",
    cardMapDesc: "전 세계 170개국 7,054개 대학 캠퍼스·통계 탐색",
    cardLoungeTitle: "대학별 라운지 (7,054개교)",
    cardLoungeDesc: "로그인 없는 자유게시판·캠퍼스 유튜브·합격 DB",
  },
  rankings: {
    badge: "CROSSADMIT SCORE LEADERBOARD",
    title: "글로벌 크로스어드밋 스코어 랭킹",
    desc: "복수합격자의 실제 최종 등록 데이터를 수치화한 '크로스어드밋 스코어(CrossAdmit Score)'와 실제 합격 DB·공식 통계를 통합한 전 세계 7,054개 대학 순위표입니다.",
    universitiesUnit: "개 대학",
    countriesUnit: "개국",
    statCrossAdmit: "크로스어드밋 실측",
    statAdmissions: "실제 합격 DB",
    makeTierBtn: "내 티어표 만들기",
    searchPlaceholder: "대학명, 국가, 도시 검색 (예: Stanford, 서울대, 도쿄대, 칭화대, Oxford)...",
    sortPreference: "🏆 크로스어드밋 스코어순",
    sortWinrate: "⚔️ 맞대결 스코어순",
    sortSamples: "📊 최다 합격 표본순",
    sortSelectivity: "🔥 공식 입시 난이도순",
    loading: "전 세계 크로스어드밋 스코어를 집계 중입니다...",
    empty: "검색 조건에 맞는 대학이 없습니다.",
    colUniv: "대학",
    colPrefIndex: "크로스어드밋 스코어",
    colDirectH2h: "맞대결 스코어",
    colOfficialStats: "공식 입시·재학생",
    colDb: "합격 DB",
    colTopRival: "주요 라이벌 VS",
    studentsLabel: "공식 재학생",
    recordsUnit: "건",
    loungeBtn: "라운지",
    showingOf: "개교 표시 중",
    bottomTitle: "내 합격 기록 1건이 전 세계 크로스어드밋 스코어를 바꿉니다",
    bottomDesc: "로그인 없이 10초 만에 합격 기록을 남기고 내 목표 대학의 실시간 크로스어드밋 스코어를 확인하세요.",
    bottomCta: "+ 10초 익명 기록 남기기",
  },
  tier: {
    heroBadge: "VIRAL STUDIO · TIER LIST & BRACKET",
    heroTitle: "글로벌 대학 선호도 티어표 · 16강 월드컵 · 쇼츠 스튜디오",
    heroDesc: "실측 Cross-Admit 데이터 기반 S~D 티어표와 이상형 월드컵, 유튜브 쇼츠·인스타 릴스 카드까지 한 번에 제작하세요.",
    tabTier: "🏆 S~D 티어표",
    tabBracket: "⚔️ 16강 월드컵",
    tabShorts: "🎬 쇼츠·릴스 카드",
    tierTitle: "실측 선호도 기반 S~D 대학 티어표",
    tierDesc: "지역별 상위 대학을 선호도 기준으로 자동 배치했습니다. 고화질 PNG로 바로 저장할 수 있습니다.",
    downloadPng: "PNG 이미지 저장",
    exporting: "이미지 생성 중...",
    tierDescs: {
      S: "최상위 압도적 선호 (Top 10%)",
      A: "최상위 명문 선호",
      B: "상위권 핵심 선호",
      C: "우수 거점·특성화",
      D: "지역·전공 강점",
    },
    bracketTitle: "동시합격 이상형 월드컵",
    bracketDesc: "두 대학에 동시 합격했다면 어디를 선택할까요? 매 라운드마다 실제 통계와 내 선택을 비교해 드립니다.",
    roundFinal: "🏆 결승전 (FINAL)",
    roundSemi: "🔥 4강전 (SEMIFINAL)",
    roundQuarter: "⚡ 8강전 (QUARTERFINAL)",
    roundOfSuffix: "강전",
    restartBracket: "새 대진 시작",
    championBadge: "최종 우승 대학",
    matchAgreeLabel: "실제 통계 일치율",
    shortsTitle: "쇼츠 · 릴스 · 틱톡 카드 스튜디오",
    shortsDesc: "9:16 세로형 퀴즈/VS/스펙 카드를 고화질 PNG로 바로 저장하고 SNS에 공유하세요.",
    copyCaption: "SNS 캡션 복사",
    copiedCaption: "복사 완료!",
    hideResult: "결과 숨김 (퀴즈 모드)",
    showResult: "결과 표시",
  },
  raw: {
    kicker: "OPEN ADMISSIONS RAW DATASET",
    title: "실제 합격·복수합격 로우 데이터셋",
    subtitle: "전 세계 170개국 주요 대학의 실측 복수합격 선택, 스펙, 장학금 및 합격 후기 원본 데이터셋을 검색하고 CSV로 내보낼 수 있습니다.",
    searchPlaceholder: "전공, 스펙(SAT/GPA/수능), 장학금, 후기 키워드 검색...",
    schoolSearchPlaceholder: "대학명 검색·추가 (예: 서울대, 도쿄대, 칭화대, Stanford)...",
    popularSchools: "인기 대학 빠른 필터",
    resetFilters: "필터 초기화",
    exportCsv: "CSV 내보내기",
    copyLink: "필터 링크 복사",
    copiedLink: "복사됨",
    allOffers: "전체 합격",
    specsOnly: "스펙 포함만",
    reviewOnly: "후기 포함만",
    scholarshipOnly: "장학금 포함만",
    sortRich: "정보 풍부순",
    sortYearDesc: "최신 연도순",
    sortYearAsc: "오래된 연도순",
    sortOffersDesc: "최다 동시합격순",
    sortUnivAsc: "대학명순",
    expandAll: "후기 전체 펼치기",
    collapseAll: "후기 접기",
    loading: "실제 합격 데이터셋을 불러오는 중입니다...",
    empty: "조건에 맞는 합격 기록이 없습니다. 필터를 완화해 보세요.",
    colYear: "연도",
    colRegion: "지역",
    colRound: "전형",
    colEnrolled: "최종 등록 (대학·전공)",
    colAlso: "동시 합격 대학",
    colSpecs: "스펙·장학금",
    colReview: "후기·사유",
    loadMore: "더 불러오기",
    backToTop: "맨 위로",
  },
  map: {
    kicker: "INTERACTIVE GLOBAL CAMPUS ATLAS",
    title: "전 세계 대학 지도 (170개국 7,054개교)",
    subtitle: "한국·일본·중국·미국·유럽 등 전 세계 7,054개 주요 대학의 캠퍼스 위치, 선호도, 입시 공지를 지도에서 바로 탐색하세요.",
    searchPlaceholder: "대학명, 도시, 국가 검색 (한국어/영어/中文/日本語)...",
    studyKoreaFilter: "🇰🇷 Study in Korea 영어트랙",
    medicalFilter: "🏥 의대 보유 대학",
    openLounge: "대학 라운지 열기 →",
    compareVs: "VS 비교하기",
    officialSite: "공식 홈페이지",
    yieldLabel: "크로스어드밋 스코어",
    membersLabel: "커뮤니티",
    loading: "전 세계 대학 지도를 불러오는 중입니다...",
    showingCountSuffix: "개 대학 표시 중",
  },
  footer: {
    desc: "전 세계 170개국 7,054개 주요 대학(미국 1,259 · 일본 686 · 인도 509 · 중국 328 · 한국 252개교 등)의 복수합격 선택 통계, 실측 합격 데이터셋, 세계 대학 지도 및 캠퍼스 라운지 아카이브입니다.",
    platformTitle: "플랫폼",
    trendingTitle: "인기 비교 & 글로벌",
    linkVs: "대학 비교 (VS)",
    linkRankings: "글로벌 Cross-Admit 랭킹",
    linkRaw: "실제 합격 데이터셋 (Raw DB)",
    linkTier: "티어표 · 16강 월드컵 · 숏폼 카드",
    linkGlobalEn: "English Global Home (/en)",
  },
  common: {
    noMatchUniv: "일치하는 대학이 없습니다.",
    searchUnivPlaceholder: "대학명 입력 (자동완성)...",
    tickerLive: "실시간 동시합격",
    tickerTooltip: "복수합격 실시간 전광판 전체 보기",
    pause: "일시정지",
    play: "재생",
    notFoundTitle: "요청하신 페이지를 찾을 수 없습니다",
    notFoundDesc: "이전 주소이거나 이동된 페이지입니다. 아래 메뉴에서 7,054개 글로벌 대학 비교와 합격 DB를 바로 탐색하세요.",
    goHome: "홈으로 이동 →",
    backToAll: "전체 목록으로",
  },
  verifiedOn: "✓ 인증 데이터만",
  verifiedOff: "전체 데이터",
  heroTag: "FEATURED COMPARISON · 2027",
  votePrompt:
    "두 대학에 동시 합격했을 때 어느 쪽을 더 많이 선택할까요? 예상되는 쪽을 눌러 실제 복수합격자 통계를 확인해 보세요.",
  pickThis: "예상 선택 →",
  guessVsActual: "일반 예측 vs 실제 복수합격자 등록 비율",
  publicGuess: "일반 예측 투표",
  realAdmit: "실제 복수합격자 최종 등록",
  retryVote: "다시 비교",
  goDetail: "세부 통계 · 선택 사유 보기 →",
  contribBadge: "2027 입시 데이터 아카이브",
  contribTitleA: "복수합격 선택을 기록하고 ",
  contribTitleHi: "나의 입시 리포트",
  contribTitleB: "를 저장하세요",
  contribDesc:
    "동시 합격한 대학 중 최종 등록한 학교를 익명으로 기록합니다. 후배들에게 유용한 통계가 쌓이며, 깔끔한 개인 기록 카드를 받으실 수 있습니다.",
  contribCta: "내 선택 기록하기 (15초) →",
  enrolledLabel: "최종 등록 (ENROLLED)",
  admittedTag: "동시 합격 (미등록)",
  admittedShort: "합격",
  alsoAdmittedHeader: "동시 합격 대학 (Also Admitted)",
  verifiedSeal: "✓ 합격 인증됨",
  cardBannerTag: "2027 ADMISSION RECORD",
  mapPromoTitle: "전 세계 7,054개 명문 대학을 지도에서 한눈에 탐색하세요",
  mapPromoDesc:
    "국가·지역별 점프, Study in Korea 영어트랙·GKS 장학 대학 필터, 캠퍼스 대표사진과 최근 공지 D-Day까지 지도에서 바로 확인할 수 있습니다.",
  mapPromoCta: "🗺️ 세계 지도로 대학 찾기 →",
  loungeSubtitle:
    "전 세계 7,054개 대학 커뮤니티 · 공지·뉴스·사진·유튜브 통합 라운지",
  autoSyncBadge: "매일 자동 수집 · 다국어 요약",
  allLoungesCta: "전체 대학 라운지 →",
  searchPlaceholder: "대학명, 학과, 국가 검색 (예: 서울대, Stanford, 도쿄대, 칭화대)...",
  cats: {
    all: "전체 비교",
    medical: "메디컬 · 이공계",
    global: "글로벌 대학",
    koreaStudy: "한국 유학 (Study in KR)",
    rival: "국내 주요 비교",
    contract: "계약학과 · 특성화",
  },
  loungeTabs: {
    free: "자유게시판",
    notices: "학교 공지사항",
    news: "뉴스",
    gallery: "사진",
    youtube: "유튜브 영상",
    admissions: "합격·진학 DB",
    life: "생활·장학 Q&A",
    career: "커리어·동문",
  },
  loungeCoreLabel: "기본 게시판",
  loungeExtraLabel: "추천 게시판",
  studyKoreaCalendarTitle: "Study in Korea 외국인 입시 일정",
  reasonChips: [
    "장학금·학비",
    "전공·학과 선호",
    "취업·진로 아웃풋",
    "학교 네임밸류",
    "통학 거리·위치",
    "연구·대학원 진학",
    "캠퍼스·학풍",
    "복수전공·커리큘럼",
    "동문·선배 네트워크",
    "글로벌·교환학생",
  ],
};

const EN: UIStrings = {
  flag: "🇺🇸",
  code: "EN",
  label: "English",
  nav: {
    home: "Compare (VS)",
    raw: "Raw Dataset",
    match: "Spec Match",
    rankings: "Rankings",
    tier: "Tiers & Bracket",
    map: "World Map",
    lounge: "Univ. Lounges",
    admissions: "Admissions DB",
    register: "Submit Record",
    registerShort: "Submit",
    registerMobile: "+ Log My Cross-Admit",
    verify: "Verify Email",
    card: "Record Card",
    selectLanguage: "Language",
    searchLanguage: "Search languages (e.g. 中文, 日本語, Español)...",
    noLanguageFound: "No matching language.",
  },
  regions: {
    ALL: "🌍 All",
    GLOBAL: "🌍 Global TOP",
    KR: "🇰🇷 Korea",
    US: "🇺🇸 US",
    UK: "🇬🇧 UK",
    EU: "🇪🇺 Europe",
    CA: "🇨🇦 Canada",
    JP: "🇯🇵 Japan",
    CN: "🇨🇳 China",
    IN: "🇮🇳 India",
    ASIA: "🌏 Asia",
    AU: "🇦🇺 AU/NZ",
    LATAM: "🌎 LATAM",
    MEA: "🌍 MEA",
  },
  hero: {
    countriesLabel: "170 Countries",
    universitiesLabel: "Universities",
    tierLink: "🏆 Preference Tiers & Bracket →",
    headline: "Which university do dual admits choose?",
    subHighlight: "Cross-Admit",
    subMid: " is the gold-standard metric of ",
    subStrong: "revealed university preference",
    subAfter: " used across U.S. & global admissions—measuring where dual-admitted students actually enroll.",
    estimatedBadge: "Yield model estimate · Be the first to submit",
    samplePrefix: "Sample",
    searchLeft: "Search University A (e.g. Harvard, SNU, UTokyo)...",
    searchRight: "Search University B (e.g. Stanford, Tsinghua)...",
    loungeSuffix: "Lounge",
    swapTitle: "Swap universities",
    swapLabel: "Swap",
    detailRawCta: "Full Breakdown & Raw Data →",
    logChoiceCta: "Log My Choice",
    rawSectionSuffix: "Real Cross-Admit Raw Data",
    loading: "Loading...",
    loadingHero: "Loading university comparator...",
    countSuffix: "records",
    filterAll: "All",
    filterChoose: "Chose",
    viewThisPair: "View Full Pair →",
    allRawLink: "All 8,000+ Verified Records",
    loadingRows: "Loading real cross-admit decisions...",
    emptyPair: "No direct records for this pair yet. Be the first to log your cross-admit choice!",
    emptyFilter: "No records match the selected filter.",
    firstLogCta: "Submit First Record →",
    colYear: "Year",
    colRound: "Round",
    colEnrolled: "Enrolled (School · Major)",
    colAlso: "Also Admitted",
    colSpecs: "Stats (GPA · Test)",
    colReview: "Review / Reason",
    regularRound: "Regular",
    undeclared: "Undeclared",
    noSpecs: "No stats listed",
    defaultReview: "Enrolled after multiple offers",
    clickHint: "Click any row to expand full review and stats",
    previewPrefix: "Previewing latest",
    viewAllPairRawPrefix: "Open all",
    viewAllPairRawSuffix: "records in Raw Dataset →",
    yearSuffix: "",
    yearUnknown: "Year N/A",
    finalChoiceLabel: "Enrolled:",
    alsoAdmittedLabel: "Also Admitted:",
    detailSpecsLabel: "Applicant Stats:",
    specGpa: "GPA:",
    specTest: "Test:",
    specAid: "Aid:",
    specActivity: "Activities:",
    viewDetailBtn: "View Details",
  },
  home: {
    vsSectionKicker: "CROSS-ADMIT VS STATISTICS",
    vsSectionTitle: "Head-to-Head Cross-Admit Statistics",
    verifiedOnlyBtn: "Verified Only",
    allSamplesBtn: "All Samples",
    samplePrefix: "Sample",
    detailsLink: "Details →",
    moreVsPrefix: "Load More VS Matchups (",
    moreVsSuffix: " more)",
    noSearchResults: "No matching comparisons. Try selecting any two universities directly in the comparator above.",
    rawPreviewTitle: "Real Cross-Admit Raw Dataset Preview",
    rawPreviewDescPrefix: "Explore ",
    rawPreviewDescSuffix: " real admission, enrollment, stats & review records · Country filters & CSV export",
    openFullRawPrefix: "Open Full Raw Dataset (",
    openFullRawSuffix: ")",
    colYear: "Year",
    colRegion: "Region",
    colEnrolled: "Enrolled",
    colAlso: "Also Admitted",
    colSpecs: "Stats (GPA · Test)",
    colReview: "Review",
    cardRankingsTitle: "Global CrossAdmit Score Rankings",
    cardRankingsDesc: "7,054 universities ranked by official CrossAdmit Score",
    cardTierTitle: "Tier List & 16-School Bracket",
    cardTierDesc: "Build S–D tier charts & viral short-form cards in 30s",
    cardMapTitle: "Global University Map",
    cardMapDesc: "Explore 7,054 campuses across 170 countries on an interactive atlas",
    cardLoungeTitle: "University Lounges (7,054)",
    cardLoungeDesc: "Open forums, official YouTube channels & admissions databases",
  },
  rankings: {
    badge: "CROSSADMIT SCORE LEADERBOARD",
    title: "Global CrossAdmit Score Rankings",
    desc: "Rankings powered by the official CrossAdmit Score — where students admitted to multiple universities actually choose to enroll — across 7,054 universities in 170 countries.",
    universitiesUnit: "Universities",
    countriesUnit: "Countries",
    statCrossAdmit: "CrossAdmit",
    statAdmissions: "Admissions DB",
    makeTierBtn: "Make Your Tier List",
    searchPlaceholder: "Search university, city, or country (e.g. Stanford, Oxford, UTokyo, Tsinghua, SNU)...",
    sortPreference: "🏆 CrossAdmit Score",
    sortWinrate: "⚔️ H2H CrossAdmit Score",
    sortSamples: "📊 Most Records",
    sortSelectivity: "🔥 Selectivity",
    loading: "Computing global CrossAdmit Scores...",
    empty: "No universities match your search.",
    colUniv: "University",
    colPrefIndex: "CrossAdmit Score",
    colDirectH2h: "H2H Score",
    colOfficialStats: "Official Stats",
    colDb: "DB",
    colTopRival: "Top Rival VS",
    studentsLabel: "Students",
    recordsUnit: "",
    loungeBtn: "Lounge",
    showingOf: "universities",
    bottomTitle: "Your decision shapes the global CrossAdmit Score",
    bottomDesc: "Submit your real offer choices in 10 seconds — zero login required.",
    bottomCta: "+ Log My Result (10s)",
  },
  tier: {
    heroBadge: "VIRAL STUDIO · TIER LIST & BRACKET",
    heroTitle: "University Preference Tier List · 16-School Bracket · Shorts Studio",
    heroDesc: "Generate data-backed S–D tier lists, play a 16-school World Cup bracket, and export vertical 9:16 cards for YouTube Shorts & Instagram Reels.",
    tabTier: "🏆 S–D Tier List",
    tabBracket: "⚔️ 16-School Bracket",
    tabShorts: "🎬 Shorts / Reels Cards",
    tierTitle: "Revealed Preference S–D Tier List",
    tierDesc: "Top regional universities automatically grouped by revealed preference. Export crisp PNG images anytime.",
    downloadPng: "Download PNG",
    exporting: "Exporting...",
    tierDescs: {
      S: "Elite Top Preference (Top 10%)",
      A: "Premier Tier Preference",
      B: "Strong High-Demand Tier",
      C: "Leading Flagship & Specialist",
      D: "Regional & Major Leaders",
    },
    bracketTitle: "Cross-Admit 16-School Bracket",
    bracketDesc: "Admitted to both — which one would you pick? Compare every pick against real cross-admit statistics.",
    roundFinal: "🏆 FINAL",
    roundSemi: "🔥 SEMIFINAL",
    roundQuarter: "⚡ QUARTERFINAL",
    roundOfSuffix: " Round",
    restartBracket: "New Bracket",
    championBadge: "Your Champion",
    matchAgreeLabel: "Agreement with Real Data",
    shortsTitle: "Shorts · Reels · TikTok Card Studio",
    shortsDesc: "Export crisp 9:16 vertical quiz, VS, and applicant-stats cards as PNGs ready to share.",
    copyCaption: "Copy Caption",
    copiedCaption: "Copied!",
    hideResult: "Hide Result (Quiz Mode)",
    showResult: "Show Result",
  },
  raw: {
    kicker: "OPEN ADMISSIONS RAW DATASET",
    title: "Real Cross-Admit & Admissions Raw Dataset",
    subtitle: "Search, filter, and export real admission outcomes, multi-offer choices, GPA/test stats, scholarships, and applicant reviews across 170 countries.",
    searchPlaceholder: "Search major, stats (SAT/GPA/IB), scholarship, or review...",
    schoolSearchPlaceholder: "Filter by university (e.g. Stanford, UTokyo, Tsinghua, SNU)...",
    popularSchools: "Quick School Filters",
    resetFilters: "Reset",
    exportCsv: "Export CSV",
    copyLink: "Copy Filter URL",
    copiedLink: "Copied",
    allOffers: "All Offers",
    specsOnly: "With Stats",
    reviewOnly: "With Review",
    scholarshipOnly: "With Aid",
    sortRich: "Most Detailed",
    sortYearDesc: "Newest Year",
    sortYearAsc: "Oldest Year",
    sortOffersDesc: "Most Offers",
    sortUnivAsc: "University A–Z",
    expandAll: "Expand All Reviews",
    collapseAll: "Collapse Reviews",
    loading: "Loading real admissions dataset...",
    empty: "No records match your filters. Try loosening the criteria.",
    colYear: "Year",
    colRegion: "Region",
    colRound: "Round",
    colEnrolled: "Enrolled (School · Major)",
    colAlso: "Also Admitted",
    colSpecs: "Stats & Aid",
    colReview: "Review / Notes",
    loadMore: "Load More",
    backToTop: "Back to Top",
  },
  map: {
    kicker: "INTERACTIVE GLOBAL CAMPUS ATLAS",
    title: "Global University Map (7,054 Universities · 170 Countries)",
    subtitle: "Explore campuses across Korea, Japan, China, US, Europe & worldwide with preference scores, photos, and admission calendars.",
    searchPlaceholder: "Search university, city, or country...",
    studyKoreaFilter: "🇰🇷 Study in Korea (English Track)",
    medicalFilter: "🏥 Has Medical School",
    openLounge: "Open University Lounge →",
    compareVs: "Compare VS",
    officialSite: "Official Website",
    yieldLabel: "CrossAdmit Score",
    membersLabel: "Members",
    loading: "Loading world university map...",
    showingCountSuffix: "universities shown",
  },
  footer: {
    desc: "Global archive of 7,054 leading universities across 170 countries (1,259 US, 686 Japan, 509 India, 328 China, 252 Korea & more) — cross-admit preference statistics, real admissions dataset, world campus atlas & university lounges.",
    platformTitle: "Platform",
    trendingTitle: "Trending & Global",
    linkVs: "Compare Universities (VS)",
    linkRankings: "Global Cross-Admit Rankings",
    linkRaw: "Real Admissions Raw Dataset",
    linkTier: "Tier List · 16-School Bracket · Shorts",
    linkGlobalEn: "English Global Home (/en)",
  },
  common: {
    noMatchUniv: "No matching universities found.",
    searchUnivPlaceholder: "Search university...",
    tickerLive: "LIVE DECISIONS",
    tickerTooltip: "View full live cross-admit stream",
    pause: "Pause",
    play: "Play",
    notFoundTitle: "Page not found",
    notFoundDesc: "This URL may have moved. Explore 7,054 global universities, head-to-head comparisons, and live admissions records below.",
    goHome: "Go to Homepage →",
    backToAll: "Back to All",
  },
  verifiedOn: "✓ Verified Only",
  verifiedOff: "All Records",
  heroTag: "FEATURED COMPARISON · 2027",
  votePrompt:
    "When admitted to both institutions, which do students choose? Select your prediction to reveal actual cross-admit enrollment.",
  pickThis: "Predict →",
  guessVsActual: "Public Prediction vs Actual Cross-Admit Enrollment",
  publicGuess: "Public Prediction",
  realAdmit: "Actual Committed Admits",
  retryVote: "Reset",
  goDetail: "View Breakdown & Reasons →",
  contribBadge: "CLASS OF 2027 ARCHIVE",
  contribTitleA: "Record your admission outcomes & save your ",
  contribTitleHi: "2027 Record Card",
  contribTitleB: "",
  contribDesc:
    "Contribute anonymously to real cross-admit statistics for future applicants and download a clean summary card of your admissions.",
  contribCta: "Submit My Record (15s) →",
  enrolledLabel: "ENROLLED",
  admittedTag: "Admitted (Not Enrolled)",
  admittedShort: "Admitted",
  alsoAdmittedHeader: "Also Admitted",
  verifiedSeal: "✓ VERIFIED",
  cardBannerTag: "2027 ADMISSION RECORD",
  mapPromoTitle: "Explore 7,054 Global Universities on an Interactive World Map",
  mapPromoDesc:
    "Jump by region, filter for Study in Korea English tracks & GKS scholarships, and inspect campus photos, yield rates, and admission deadlines directly on the map.",
  mapPromoCta: "🗺️ Open World University Map →",
  loungeSubtitle:
    "7,054 Global University Lounges · Official Notices, News, Campus Photos & YouTube Hub",
  autoSyncBadge: "Auto-Synced Daily · Multilingual",
  allLoungesCta: "All University Lounges →",
  searchPlaceholder: "Search university, major, or country (e.g., SNU, Stanford, UTokyo, Tsinghua)...",
  cats: {
    all: "All Comparisons",
    global: "Global Universities",
    koreaStudy: "Study in Korea",
    medical: "Med & STEM",
    rival: "Korea Domestic",
    contract: "Tech & Sponsored",
  },
  loungeTabs: {
    free: "Community",
    notices: "Official Notices",
    news: "News",
    gallery: "Photos",
    youtube: "YouTube",
    admissions: "Admission DB",
    life: "Dorm & Aid Q&A",
    career: "Career & Alumni",
  },
  loungeCoreLabel: "Core Boards",
  loungeExtraLabel: "Recommended",
  studyKoreaCalendarTitle: "Study in Korea Admission Deadlines",
  reasonChips: [
    "Scholarship / Aid",
    "Stronger Major",
    "Career & Placement",
    "Prestige & Brand",
    "Location & Commute",
    "Research & Grad School",
    "Campus & Vibe",
    "Flexible Curriculum",
    "Alumni Network",
    "Global & Exchange",
  ],
};

const ZH: UIStrings = {
  flag: "🇨🇳",
  code: "ZH",
  label: "简体中文",
  nav: {
    home: "大学对比 (VS)",
    raw: "原始录取库",
    match: "背景匹配",
    rankings: "全球偏好榜",
    tier: "梯度榜·世界杯",
    map: "世界大学地图",
    lounge: "大学社区",
    admissions: "录取档案",
    register: "提交录取记录",
    registerShort: "提交记录",
    registerMobile: "+ 记录我的多校录取去向",
    verify: "校园邮箱认证",
    card: "录取记录卡",
    selectLanguage: "选择语言",
    searchLanguage: "搜索语言（如：中文、日本語、한국어、English）...",
    noLanguageFound: "未找到匹配的语言。",
  },
  regions: {
    ALL: "🌍 全部地区",
    GLOBAL: "🌍 全球 TOP",
    KR: "🇰🇷 韩国",
    US: "🇺🇸 美国",
    UK: "🇬🇧 英国",
    EU: "🇪🇺 欧洲",
    CA: "🇨🇦 加拿大",
    JP: "🇯🇵 日本",
    CN: "🇨🇳 中国",
    IN: "🇮🇳 印度",
    ASIA: "🌏 亚洲",
    AU: "🇦🇺 澳新",
    LATAM: "🌎 拉美",
    MEA: "🌍 中东与非洲",
  },
  hero: {
    countriesLabel: "170个国家",
    universitiesLabel: "所大学",
    tierLink: "🏆 偏好梯度榜 · 16强世界杯 →",
    headline: "同时被两所大学录取时，学生最终会选择哪一所？",
    subHighlight: "Cross-Admit（双录取偏好）",
    subMid: "是美国及全球留学圈最具公信力的 ",
    subStrong: "真实大学偏好（Revealed Preference）",
    subAfter: " 指标。不依赖主观打分，而是用同时手握两校 Offer 的学生真实最终入读选择来证明。",
    estimatedBadge: "入读率模型估算 · 欢迎提交首条真实记录",
    samplePrefix: "实测样本",
    searchLeft: "搜索大学 A（如：清华大学、哈佛大学、首尔大学）...",
    searchRight: "搜索大学 B（如：北京大学、斯坦福大学、东京大学）...",
    loungeSuffix: "社区",
    swapTitle: "互换左右大学",
    swapLabel: "互换",
    detailRawCta: "详细对比 · 查看全部原始记录 →",
    logChoiceCta: "记录我的选择",
    rawSectionSuffix: "真实双录取选择原始数据",
    loading: "加载中...",
    loadingHero: "正在加载大学对比工具...",
    countSuffix: "条",
    filterAll: "全部",
    filterChoose: "选择了",
    viewThisPair: "查看该组合全部记录 →",
    allRawLink: "全部 8,000+ 真实记录",
    loadingRows: "正在加载真实双录取选择数据...",
    emptyPair: "该组合暂无个体实测记录，欢迎成为第一位记录者！",
    emptyFilter: "当前筛选条件下暂无记录。",
    firstLogCta: "提交首条记录 →",
    colYear: "年份",
    colRound: "批次",
    colEnrolled: "最终入读（大学·专业）",
    colAlso: "同时录取",
    colSpecs: "背景（GPA · 标化）",
    colReview: "选择理由 / 评价",
    regularRound: "常规录取",
    undeclared: "未注明专业",
    noSpecs: "未填背景",
    defaultReview: "获得多校录取后最终入读",
    clickHint: "点击任意行可展开完整评价与背景详情",
    previewPrefix: "预览最新",
    viewAllPairRawPrefix: "在原始数据库查看全部",
    viewAllPairRawSuffix: "条记录 →",
    yearSuffix: "届",
    yearUnknown: "年份未知",
    finalChoiceLabel: "最终入读：",
    alsoAdmittedLabel: "同时录取大学：",
    detailSpecsLabel: "详细背景：",
    specGpa: "GPA/成绩：",
    specTest: "考试：",
    specAid: "奖学金：",
    specActivity: "活动：",
    viewDetailBtn: "查看详情",
  },
  home: {
    vsSectionKicker: "CROSS-ADMIT VS 实测统计",
    vsSectionTitle: "热门高校双录取 VS 选择统计",
    verifiedOnlyBtn: "仅看认证样本",
    allSamplesBtn: "全部样本",
    samplePrefix: "样本",
    detailsLink: "查看详情 →",
    moreVsPrefix: "查看更多 VS 对比（还有 ",
    moreVsSuffix: " 组）",
    noSearchResults: "未找到匹配的对比，请直接在上方 VS 对比器中选择任意两所大学。",
    rawPreviewTitle: "真实双录取原始数据集预览 (Raw Dataset)",
    rawPreviewDescPrefix: "收录 ",
    rawPreviewDescSuffix: " 条真实录取、入读去向、标化背景与就读评价 · 支持按国家筛选与 CSV 导出",
    openFullRawPrefix: "打开完整原始数据库 (",
    openFullRawSuffix: "条)",
    colYear: "年份",
    colRegion: "地区",
    colEnrolled: "最终入读 (Enrolled)",
    colAlso: "同时录取 (Also Admitted)",
    colSpecs: "背景 (GPA · 标化)",
    colReview: "评价摘要",
    cardRankingsTitle: "全球 Cross-Admit 偏好榜",
    cardRankingsDesc: "7,054 所高校真实偏好指数与直接对战胜率排名",
    cardTierTitle: "梯度榜 · 16强世界杯",
    cardTierDesc: "30秒生成 S~D 大学梯度图与短视频对比卡片",
    cardMapTitle: "全球大学互动地图",
    cardMapDesc: "在地图上探索 120 国 7,054 所高校校园与数据",
    cardLoungeTitle: "大学专属社区 (7,054所)",
    cardLoungeDesc: "免登录交流板、官方 YouTube 频道与录取数据",
  },
  rankings: {
    badge: "真实录取偏好排行榜",
    title: "全球 Cross-Admit 大学偏好排行榜",
    desc: "基于多校录取学生的真实最终选择率（Revealed Preference），结合真实录取数据库与官方统计，全面评估全球 170 个国家 7,054 所高校的真实受欢迎程度。",
    universitiesUnit: "所大学",
    countriesUnit: "个国家",
    statCrossAdmit: "双录取实测",
    statAdmissions: "录取档案数",
    makeTierBtn: "制作我的梯度榜",
    searchPlaceholder: "搜索大学、城市或国家（如：清华大学、哈佛、东京大学、首尔大学）...",
    sortPreference: "🏆 偏好指数排序",
    sortWinrate: "⚔️ 直接对战胜率",
    sortSamples: "📊 录取样本最多",
    sortSelectivity: "🔥 录取难度排序",
    loading: "正在计算全球 Cross-Admit 偏好排名...",
    empty: "没有符合搜索条件的大学。",
    colUniv: "大学",
    colPrefIndex: "CrossAdmit 评分",
    colDirectH2h: "对战评分",
    colOfficialStats: "官方数据·在校生",
    colDb: "录取库",
    colTopRival: "热门对手 VS",
    studentsLabel: "官方在校生",
    recordsUnit: "条",
    loungeBtn: "社区",
    showingOf: "所大学",
    bottomTitle: "你的多校录取选择，将影响全球大学偏好排名",
    bottomDesc: "无需登录，30 秒匿名记录你的 Offer 选择并查看目标高校实时胜率。",
    bottomCta: "+ 提交我的双录取记录",
  },
  tier: {
    heroBadge: "创意工作室 · 梯度榜与世界杯",
    heroTitle: "全球大学偏好梯度榜 · 16强世界杯 · 短视频卡片",
    heroDesc: "一键生成数据驱动的 S~D 大学梯度图、参与 16 强录取世界杯，并导出高清 9:16 竖屏卡片。",
    tabTier: "🏆 S~D 梯度榜",
    tabBracket: "⚔️ 16强世界杯",
    tabShorts: "🎬 短视频卡片",
    tierTitle: "基于真实偏好的 S~D 大学梯度榜",
    tierDesc: "按地区自动排列顶级名校梯度，支持一键导出高清 PNG 图片。",
    downloadPng: "导出 PNG 图片",
    exporting: "正在生成图片...",
    tierDescs: {
      S: "顶级绝对首选 (Top 10%)",
      A: "一线名校首选",
      B: "高人气核心名校",
      C: "区域旗舰与特色强校",
      D: "专业及地区优势院校",
    },
    bracketTitle: "双录取 16 强理想型世界杯",
    bracketDesc: "同时拿到两所名校 Offer 你会怎么选？每一轮实时对比你的直觉与真实数据。",
    roundFinal: "🏆 总决赛 (FINAL)",
    roundSemi: "🔥 半决赛 (SEMIFINAL)",
    roundQuarter: "⚡ 八强赛 (QUARTERFINAL)",
    roundOfSuffix: "强赛",
    restartBracket: "重新开始",
    championBadge: "你的最终冠军",
    matchAgreeLabel: "与真实数据一致率",
    shortsTitle: "短视频 · Reels · 小红书卡片工作室",
    shortsDesc: "一键生成高清 9:16 问答/VS/背景对比图，直接下载分享到各大社交平台。",
    copyCaption: "复制社交文案",
    copiedCaption: "已复制！",
    hideResult: "隐藏答案（竞猜模式）",
    showResult: "显示结果",
  },
  raw: {
    kicker: "开放录取原始数据集",
    title: "真实录取与双录取原始数据库",
    subtitle: "检索、筛选并导出全球 120 国名校的真实录取去向、GPA/标化成绩、奖学金与申请者评价。",
    searchPlaceholder: "搜索专业、标化（SAT/GPA/托福）、奖学金或评价关键词...",
    schoolSearchPlaceholder: "搜索并添加大学（如：清华大学、首尔大学、斯坦福）...",
    popularSchools: "热门大学快捷筛选",
    resetFilters: "重置筛选",
    exportCsv: "导出 CSV",
    copyLink: "复制筛选链接",
    copiedLink: "已复制",
    allOffers: "全部录取",
    specsOnly: "仅含标化背景",
    reviewOnly: "仅含文字评价",
    scholarshipOnly: "仅含奖学金",
    sortRich: "信息最完整",
    sortYearDesc: "年份最新",
    sortYearAsc: "年份最早",
    sortOffersDesc: "录取数最多",
    sortUnivAsc: "大学名称",
    expandAll: "展开全部评价",
    collapseAll: "收起评价",
    loading: "正在加载真实录取数据集...",
    empty: "暂无符合条件的录取记录，请尝试放宽筛选条件。",
    colYear: "年份",
    colRegion: "地区",
    colRound: "批次",
    colEnrolled: "最终入读（大学·专业）",
    colAlso: "同时录取",
    colSpecs: "背景与奖学金",
    colReview: "评价与理由",
    loadMore: "加载更多",
    backToTop: "返回顶部",
  },
  map: {
    kicker: "全球高校交互式地图",
    title: "世界大学地图（170国 · 7,054所高校）",
    subtitle: "在交互式地图上探索中国、韩国、日本、美国、欧洲等全球 7,054 所高校的位置、偏好指数与校园实拍。",
    searchPlaceholder: "搜索大学名、城市或国家（支持中/英/韩/日）...",
    studyKoreaFilter: "🇰🇷 韩国留学全英文授课",
    medicalFilter: "🏥 设有医学院",
    openLounge: "进入大学社区 →",
    compareVs: "发起 VS 对比",
    officialSite: "学校官网",
    yieldLabel: "CrossAdmit 评分",
    membersLabel: "社区人数",
    loading: "正在加载世界大学地图...",
    showingCountSuffix: "所大学显示中",
  },
  footer: {
    desc: "覆盖全球 170 个国家 7,054 所主要高校（含美国 1,259、日本 686、印度 509、中国 328、韩国 252 所等）的双录取偏好统计、真实录取数据库、世界大学地图与校园社区。",
    platformTitle: "核心功能",
    trendingTitle: "热门对比与全球入口",
    linkVs: "大学对比 (VS)",
    linkRankings: "全球 Cross-Admit 偏好榜",
    linkRaw: "真实录取原始数据库 (Raw DB)",
    linkTier: "梯度榜 · 16强世界杯 · 短视频卡片",
    linkGlobalEn: "English Global Home (/en)",
  },
  common: {
    noMatchUniv: "未找到匹配的大学。",
    searchUnivPlaceholder: "输入大学名称（自动补全）...",
    tickerLive: "实时双录取播报",
    tickerTooltip: "查看全部实时录取播报",
    pause: "暂停",
    play: "继续",
    notFoundTitle: "页面未找到",
    notFoundDesc: "该链接可能已更新或移动。请点击下方入口继续探索全球 7,054 所高校的对比与录取数据。",
    goHome: "返回首页 →",
    backToAll: "返回列表",
  },
  verifiedOn: "✓ 仅看认证",
  verifiedOff: "全部数据",
  heroTag: "精选数据对比 · 2027",
  votePrompt:
    "同时录取两所大学时，学生实际会选择哪一所？点击您的预测即可查看真实双录取统计。",
  pickThis: "选择预测 →",
  guessVsActual: "大众预测 vs 真实双录取最终入读",
  publicGuess: "大众预测",
  realAdmit: "真实双录取入读比例",
  retryVote: "重置",
  goDetail: "查看细分统计与理由 →",
  contribBadge: "2027 录取数据共建",
  contribTitleA: "匿名记录您的多校录取去向，保存 ",
  contribTitleHi: "2027 录取档案卡",
  contribTitleB: "",
  contribDesc:
    "为后续申请者提供真实的双录取统计参考，提交后即可生成简洁的个人录取记录卡片。",
  contribCta: "记录我的录取去向 (15秒) →",
  enrolledLabel: "最终入读 (ENROLLED)",
  admittedTag: "同时录取 (未入读)",
  admittedShort: "录取",
  alsoAdmittedHeader: "同时录取大学 (Also Admitted)",
  verifiedSeal: "✓ 已认证",
  cardBannerTag: "2027 录取记录档案",
  mapPromoTitle: "在交互式世界地图上探索 7,054 所全球名校",
  mapPromoDesc:
    "支持按国家/地区跳转，筛选韩国留学英文授课与 GKS 奖学金院校，点击地图标记即可查看校园实拍与截止倒计时。",
  mapPromoCta: "🗺️ 打开世界大学地图 →",
  loungeSubtitle:
    "全球 7,054 所高校交流社区 · 官方公告、新闻、校园实拍与 YouTube 视频聚合",
  autoSyncBadge: "每日自动同步 · 多语言支持",
  allLoungesCta: "全部大学社区 →",
  searchPlaceholder: "搜索大学、专业或国家（如：清华大学、首尔大学、东京大学、哈佛）...",
  cats: {
    all: "全部对比",
    global: "全球高校",
    koreaStudy: "韩国留学",
    medical: "医学 · 理工",
    rival: "韩国本土",
    contract: "契约 · 特色学科",
  },
  loungeTabs: {
    free: "自由讨论",
    notices: "官方公告",
    news: "校园新闻",
    gallery: "校园照片",
    youtube: "YouTube 视频",
    admissions: "录取数据",
    life: "宿舍与奖学金",
    career: "就业与校友",
  },
  loungeCoreLabel: "基础板块",
  loungeExtraLabel: "推荐板块",
  studyKoreaCalendarTitle: "韩国留学申请截止日程",
  reasonChips: [
    "奖学金与学费",
    "专业与学科偏好",
    "就业与去向",
    "院校声誉",
    "地理位置与通勤",
    "科研与深造",
    "校园氛围",
    "课程与双学位",
    "校友网络",
    "国际交流",
  ],
};

const JA: UIStrings = {
  flag: "🇯🇵",
  code: "JA",
  label: "日本語",
  nav: {
    home: "大学比較 (VS)",
    raw: "生データDB",
    match: "スペック比較",
    rankings: "世界ランキング",
    tier: "ティア表・W杯",
    map: "世界大学マップ",
    lounge: "大学ラウンジ",
    admissions: "合格DB",
    register: "記録を登録",
    registerShort: "記録登録",
    registerMobile: "+ W合格の進学先を記録",
    verify: "大学メール認証",
    card: "進学記録カード",
    selectLanguage: "言語を選択",
    searchLanguage: "言語を検索（例：日本語、한국어、中文、English）...",
    noLanguageFound: "一致する言語が見つかりません。",
  },
  regions: {
    ALL: "🌍 すべて",
    GLOBAL: "🌍 世界 TOP",
    KR: "🇰🇷 韓国",
    US: "🇺🇸 アメリカ",
    UK: "🇬🇧 イギリス",
    EU: "🇪🇺 ヨーロッパ",
    CA: "🇨🇦 カナダ",
    JP: "🇯🇵 日本",
    CN: "🇨🇳 中国",
    IN: "🇮🇳 インド",
    ASIA: "🌏 アジア",
    AU: "🇦🇺 豪州・NZ",
    LATAM: "🌎 中南米",
    MEA: "🌍 中東・アフリカ",
  },
  hero: {
    countriesLabel: "170カ国",
    universitiesLabel: "大学",
    tierLink: "🏆 選好度ティア表・16校W杯 →",
    headline: "2つの大学にW合格したら、どちらに進学する？",
    subHighlight: "Cross-Admit（クロスアドミット）",
    subMid: "は欧米の大学入試で最も信頼される ",
    subStrong: "真の大学選好度（Revealed Preference）",
    subAfter: " 指標です。主観的なランキングではなく、両校に同時合格した受験生の実際の最終進学先で証明します。",
    estimatedBadge: "歩留まりモデル推計・最初の記録を投稿可能",
    samplePrefix: "実測標本",
    searchLeft: "大学Aを検索（例：東京大学、ハーバード、ソウル大）...",
    searchRight: "大学Bを検索（例：京都大学、スタンフォード、清華大）...",
    loungeSuffix: "ラウンジ",
    swapTitle: "左右の大学を入れ替え",
    swapLabel: "入替",
    detailRawCta: "詳細比較・生データをすべて見る →",
    logChoiceCta: "進学先を記録",
    rawSectionSuffix: "実際のW合格・選択生データ",
    loading: "読み込み中...",
    loadingHero: "大学比較ツールを読み込んでいます...",
    countSuffix: "件",
    filterAll: "すべて",
    filterChoose: "進学",
    viewThisPair: "この組み合わせを全件表示 →",
    allRawLink: "全 8,000+ 件の実測データ",
    loadingRows: "実際のW合格選択データを読み込んでいます...",
    emptyPair: "この組み合わせの個別実測データはまだありません。最初の記録を投稿してみませんか？",
    emptyFilter: "選択した条件に一致する記録はありません。",
    firstLogCta: "最初の記録を投稿 →",
    colYear: "年度",
    colRound: "入試方式",
    colEnrolled: "最終進学（大学・専攻）",
    colAlso: "同時合格",
    colSpecs: "スコア（GPA・試験）",
    colReview: "選択理由・レビュー",
    regularRound: "一般入試",
    undeclared: "専攻未記入",
    noSpecs: "スコア未記入",
    defaultReview: "複数合格のうえ最終進学",
    clickHint: "行をクリックすると全文レビューと詳細スコアが開きます",
    previewPrefix: "最新",
    viewAllPairRawPrefix: "全",
    viewAllPairRawSuffix: "件を生データ専用ページで見る →",
    yearSuffix: "年度",
    yearUnknown: "年度不明",
    finalChoiceLabel: "最終進学：",
    alsoAdmittedLabel: "同時合格大学：",
    detailSpecsLabel: "詳細スコア：",
    specGpa: "GPA/評定：",
    specTest: "試験：",
    specAid: "奨学金：",
    specActivity: "課外活動：",
    viewDetailBtn: "詳細を見る",
  },
  home: {
    vsSectionKicker: "CROSS-ADMIT VS 実測統計",
    vsSectionTitle: "主要大学 W合格 VS 進学選択統計",
    verifiedOnlyBtn: "認証済のみ",
    allSamplesBtn: "全標本",
    samplePrefix: "標本",
    detailsLink: "詳細比較 →",
    moreVsPrefix: "VS統計をさらに表示（残り ",
    moreVsSuffix: "件）",
    noSearchResults: "一致する比較が見つかりません。上部のVS比較ツールで任意の2大学を選択してください。",
    rawPreviewTitle: "実測 W合格 生データセット プレビュー (Raw Dataset)",
    rawPreviewDescPrefix: "全 ",
    rawPreviewDescSuffix: " 件の実際の合格・進学・スコア・体験記データ · 国別フィルター・CSV出力対応",
    openFullRawPrefix: "全生データを開く (",
    openFullRawSuffix: "件)",
    colYear: "年度",
    colRegion: "地域",
    colEnrolled: "最終進学 (Enrolled)",
    colAlso: "同時合格 (Also Admitted)",
    colSpecs: "スコア (GPA・試験)",
    colReview: "レビュー要約",
    cardRankingsTitle: "世界 Cross-Admit ランキング",
    cardRankingsDesc: "7,054大学の真の選好度・直接対決勝率ランキング",
    cardTierTitle: "ティア表・16校ワールドカップ",
    cardTierDesc: "S〜Dティア表・ショート動画用カードを30秒で作成",
    cardMapTitle: "世界大学マップ",
    cardMapDesc: "世界170カ国・7,054大学のキャンパスと統計を探索",
    cardLoungeTitle: "大学別ラウンジ (7,054校)",
    cardLoungeDesc: "登録不要の掲示板・公式YouTube・合格データベース",
  },
  rankings: {
    badge: "真の大学選好度リーダーボード",
    title: "世界 Cross-Admit 大学選好度ランキング",
    desc: "複数校に同時合格した受験生が実際にどちらへ進学したか（Revealed Preference）と合格DB・公式統計を統合した、世界170カ国7,054大学の順位表です。",
    universitiesUnit: "大学",
    countriesUnit: "カ国",
    statCrossAdmit: "W合格実測",
    statAdmissions: "合格データ",
    makeTierBtn: "ティア表を作る",
    searchPlaceholder: "大学名・都市・国を検索（例：東京大学、京都大学、ハーバード、ソウル大）...",
    sortPreference: "🏆 選好度スコア順",
    sortWinrate: "⚔️ 直接対決勝率順",
    sortSamples: "📊 合格標本数順",
    sortSelectivity: "🔥 入試難易度順",
    loading: "世界の Cross-Admit ランキングを集計しています...",
    empty: "検索条件に一致する大学がありません。",
    colUniv: "大学",
    colPrefIndex: "CrossAdmitスコア",
    colDirectH2h: "直接対決スコア",
    colOfficialStats: "公式統計・学生数",
    colDb: "合格DB",
    colTopRival: "主要ライバル VS",
    studentsLabel: "公式学生数",
    recordsUnit: "件",
    loungeBtn: "ラウンジ",
    showingOf: "大学を表示中",
    bottomTitle: "あなたのW合格の選択が、世界の大学ランキングを動かします",
    bottomDesc: "ログイン不要・30秒で匿名投稿。志望校のリアルタイム選択率を確認しましょう。",
    bottomCta: "+ W合格の選択を記録する",
  },
  tier: {
    heroBadge: "クリエイタースタジオ · ティア表＆W杯",
    heroTitle: "大学選好度ティア表・16校ワールドカップ・ショート動画スタジオ",
    heroDesc: "実測データに基づくS〜Dティア表、16校トーナメント、YouTubeショート/リール用9:16カードを手軽に作成できます。",
    tabTier: "🏆 S〜D ティア表",
    tabBracket: "⚔️ 16校ワールドカップ",
    tabShorts: "🎬 ショート動画カード",
    tierTitle: "実測選好度に基づく S〜D 大学ティア表",
    tierDesc: "地域ごとの主要大学を選好度順に自動配置。高画質PNGとしてそのまま保存できます。",
    downloadPng: "PNG画像を保存",
    exporting: "画像を作成中...",
    tierDescs: {
      S: "圧倒的トップ選好 (Top 10%)",
      A: "最難関・名門選好",
      B: "上位人気コア層",
      C: "有力拠点・特色校",
      D: "地域・専門分野の強豪",
    },
    bracketTitle: "W合格 16校ワールドカップ",
    bracketDesc: "両方に合格したらどちらを選ぶ？各ラウンドで自分の感覚と実測統計を比較できます。",
    roundFinal: "🏆 決勝戦 (FINAL)",
    roundSemi: "🔥 準決勝 (SEMIFINAL)",
    roundQuarter: "⚡ 準々決勝 (QUARTERFINAL)",
    roundOfSuffix: "回戦",
    restartBracket: "新しく始める",
    championBadge: "あなたの優勝大学",
    matchAgreeLabel: "実測データとの一致率",
    shortsTitle: "ショート・リール・TikTok カードスタジオ",
    shortsDesc: "9:16縦型のクイズ/VS/スコアカードをPNGで出力してSNSにすぐ共有できます。",
    copyCaption: "SNSキャプションをコピー",
    copiedCaption: "コピーしました！",
    hideResult: "結果を隠す（クイズモード）",
    showResult: "結果を表示",
  },
  raw: {
    kicker: "オープン入試・生データセット",
    title: "実測 合格・W合格 生データセット",
    subtitle: "世界170カ国の主要大学における実際の進学選択、GPA/試験スコア、奨学金、受験生レビューを検索・CSV出力できます。",
    searchPlaceholder: "専攻・スコア（SAT/GPA/共通テスト）・奨学金・レビューを検索...",
    schoolSearchPlaceholder: "大学名で絞り込み（例：東京大学、早稲田、ハーバード、ソウル大）...",
    popularSchools: "人気大学クイックフィルター",
    resetFilters: "リセット",
    exportCsv: "CSV出力",
    copyLink: "条件URLをコピー",
    copiedLink: "コピー完了",
    allOffers: "全合格データ",
    specsOnly: "スコアありのみ",
    reviewOnly: "レビューありのみ",
    scholarshipOnly: "奨学金ありのみ",
    sortRich: "情報充実順",
    sortYearDesc: "新しい年度順",
    sortYearAsc: "古い年度順",
    sortOffersDesc: "合格校数順",
    sortUnivAsc: "大学名順",
    expandAll: "レビューをすべて開く",
    collapseAll: "レビューを閉じる",
    loading: "合格生データセットを読み込んでいます...",
    empty: "条件に一致する記録がありません。フィルターを緩めてみてください。",
    colYear: "年度",
    colRegion: "地域",
    colRound: "方式",
    colEnrolled: "最終進学（大学・専攻）",
    colAlso: "同時合格大学",
    colSpecs: "スコア・奨学金",
    colReview: "レビュー・理由",
    loadMore: "さらに読み込む",
    backToTop: "トップへ戻る",
  },
  map: {
    kicker: "インタラクティブ世界大学アトラス",
    title: "世界大学マップ（170カ国・7,054大学）",
    subtitle: "日本・韓国・中国・アメリカ・ヨーロッパなど世界7,054大学のキャンパス位置、選好指数、最新お知らせを地図上で探索できます。",
    searchPlaceholder: "大学名・都市・国を検索（日本語/英語/한국어/中文）...",
    studyKoreaFilter: "🇰🇷 韓国留学 英語トラック",
    medicalFilter: "🏥 医学部あり",
    openLounge: "大学ラウンジを開く →",
    compareVs: "VS比較する",
    officialSite: "公式サイト",
    yieldLabel: "CrossAdmitスコア",
    membersLabel: "コミュニティ",
    loading: "世界大学マップを読み込んでいます...",
    showingCountSuffix: "大学を表示中",
  },
  footer: {
    desc: "世界170カ国・7,054の主要大学（米国1,259・日本686・インド509・中国328・韓国252校など）のW合格選択統計、実測合格データセット、世界大学マップ＆キャンパスラウンジのアーカイブです。",
    platformTitle: "プラットフォーム",
    trendingTitle: "人気の比較・グローバル",
    linkVs: "大学比較 (VS)",
    linkRankings: "世界 Cross-Admit ランキング",
    linkRaw: "実測合格生データ (Raw DB)",
    linkTier: "ティア表・16校W杯・ショートカード",
    linkGlobalEn: "English Global Home (/en)",
  },
  common: {
    noMatchUniv: "一致する大学が見つかりません。",
    searchUnivPlaceholder: "大学名を入力（自動補完）...",
    tickerLive: "リアルタイムW合格",
    tickerTooltip: "リアルタイム合格速報をすべて見る",
    pause: "一時停止",
    play: "再生",
    notFoundTitle: "ページが見つかりません",
    notFoundDesc: "URLが変更されたか移動された可能性があります。以下から7,054大学の比較と合格DBをご覧いただけます。",
    goHome: "ホームへ戻る →",
    backToAll: "一覧に戻る",
  },
  verifiedOn: "✓ 認証済のみ",
  verifiedOff: "全データ",
  heroTag: "注目データ比較 · 2027",
  votePrompt:
    "両大学に同時合格した場合、どちらに進学する人が多いでしょうか？予想を選んで実際の統計を確認できます。",
  pickThis: "予想を選ぶ →",
  guessVsActual: "一般予想 vs 実際のW合格進学率",
  publicGuess: "一般予想",
  realAdmit: "実際のW合格・最終進学",
  retryVote: "リセット",
  goDetail: "詳細データと選択理由を見る →",
  contribBadge: "2027 入試データアーカイブ",
  contribTitleA: "複数合格の進学先を記録して ",
  contribTitleHi: "2027 入試記録カード",
  contribTitleB: "を保存",
  contribDesc:
    "後輩の進路選択に役立つリアルな統計を匿名で蓄積します。登録後に落ち着いたデザインの記録カードを発行できます。",
  contribCta: "自分の選択を記録する (15秒) →",
  enrolledLabel: "最終進学 (ENROLLED)",
  admittedTag: "同時合格 (未進学)",
  admittedShort: "合格",
  alsoAdmittedHeader: "同時合格大学 (Also Admitted)",
  verifiedSeal: "✓ 認証済",
  cardBannerTag: "2027 入試記録レポート",
  mapPromoTitle: "世界7,054の名門大学をインタラクティブ地図で探索",
  mapPromoDesc:
    "地域ジャンプ、韓国留学（英語トラック・GKS奨学金）フィルター、キャンパス写真や出願締切D-Dayを地図上で確認できます。",
  mapPromoCta: "🗺️ 世界大学マップを開く →",
  loungeSubtitle:
    "世界7,054大学のコミュニティ · 公式お知らせ・ニュース・写真・YouTube集約",
  autoSyncBadge: "毎日自動収集 · 多言語対応",
  allLoungesCta: "全大学ラウンジ →",
  searchPlaceholder: "大学名・学部・国を検索（例：東京大学、ソウル大、清華大、Harvard）...",
  cats: {
    all: "すべて",
    global: "グローバル大学",
    koreaStudy: "韓国留学",
    medical: "医学・理工",
    rival: "韓国国内",
    contract: "契約・特化分野",
  },
  loungeTabs: {
    free: "自由掲示板",
    notices: "公式お知らせ",
    news: "ニュース",
    gallery: "写真",
    youtube: "YouTube動画",
    admissions: "合格・進学DB",
    life: "寮・奨学金Q&A",
    career: "キャリア・OB",
  },
  loungeCoreLabel: "基本掲示板",
  loungeExtraLabel: "おすすめ掲示板",
  studyKoreaCalendarTitle: "韓国留学 出願締切カレンダー",
  reasonChips: [
    "奨学金・学費",
    "専攻・学部志望",
    "就職・進路実績",
    "ブランド・知名度",
    "立地・通学",
    "研究・大学院進学",
    "キャンパス・校風",
    "カリキュラム・柔軟性",
    "OB・人脈",
    "留学・グローバル",
  ],
};

// Helper to build scalable global language packs cleanly on top of EN defaults
type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};

function mergeLocale(base: UIStrings, patch: DeepPartial<UIStrings>): UIStrings {
  return {
    ...base,
    ...patch,
    nav: { ...base.nav, ...(patch.nav || {}) },
    regions: { ...base.regions, ...(patch.regions || {}) },
    hero: { ...base.hero, ...(patch.hero || {}) },
    home: { ...base.home, ...(patch.home || {}) },
    rankings: { ...base.rankings, ...(patch.rankings || {}) },
    tier: {
      ...base.tier,
      ...(patch.tier || {}),
      tierDescs: { ...base.tier.tierDescs, ...(patch.tier?.tierDescs || {}) },
    },
    raw: { ...base.raw, ...(patch.raw || {}) },
    map: { ...base.map, ...(patch.map || {}) },
    footer: { ...base.footer, ...(patch.footer || {}) },
    common: { ...base.common, ...(patch.common || {}) },
    cats: { ...base.cats, ...(patch.cats || {}) },
    loungeTabs: { ...base.loungeTabs, ...(patch.loungeTabs || {}) },
    reasonChips: (patch.reasonChips as string[] | undefined) || base.reasonChips,
  };
}

const ES = mergeLocale(EN, {
  flag: "🇪🇸",
  code: "ES",
  label: "Español",
  nav: {
    home: "Comparar (VS)",
    raw: "Datos Reales",
    rankings: "Rankings",
    tier: "Tiers y Copa",
    map: "Mapa Mundial",
    lounge: "Comunidades",
    register: "Registrar Admisión",
    registerShort: "Registrar",
    registerMobile: "+ Registrar mi admisión",
    verify: "Verificar correo",
    selectLanguage: "Idioma",
    searchLanguage: "Buscar idioma...",
  },
  hero: {
    headline: "¿Qué universidad eligen quienes ingresan a ambas?",
    tierLink: "🏆 Tiers de Preferencia y Copa →",
    detailRawCta: "Ver desglose y datos reales →",
    logChoiceCta: "Registrar elección",
    colYear: "Año",
    colRound: "Tipo",
    colEnrolled: "Universidad elegida",
    colAlso: "También admitido",
    colSpecs: "Perfil (GPA · Test)",
    colReview: "Motivo / Reseña",
  },
  home: {
    vsSectionTitle: "Estadísticas Cross-Admit (VS)",
    detailsLink: "Ver detalles →",
    rawPreviewTitle: "Vista previa de datos reales de admisión",
  },
  rankings: {
    title: "Ranking Global Cross-Admit por Preferencia Real",
    searchPlaceholder: "Buscar universidad, ciudad o país...",
    colUniv: "Universidad",
    colPrefIndex: "Índice de Preferencia",
    colDirectH2h: "Cara a Cara",
    colOfficialStats: "Datos Oficiales",
    colTopRival: "Rival Principal VS",
    bottomCta: "+ Registrar mi decisión",
  },
  map: {
    title: "Mapa Mundial de Universidades (7,054 · 170 países)",
    openLounge: "Abrir comunidad →",
  },
  footer: {
    platformTitle: "Plataforma",
    trendingTitle: "Tendencias y Global",
  },
});

const FR = mergeLocale(EN, {
  flag: "🇫🇷",
  code: "FR",
  label: "Français",
  nav: {
    home: "Comparer (VS)",
    raw: "Données Brutes",
    rankings: "Classements",
    tier: "Tiers & Tournoi",
    map: "Carte Mondiale",
    lounge: "Communautés",
    register: "Soumettre",
    registerShort: "Soumettre",
    registerMobile: "+ Enregistrer mon choix",
    verify: "Vérifier l'e-mail",
    selectLanguage: "Langue",
    searchLanguage: "Rechercher une langue...",
  },
  hero: {
    headline: "Quelle université choisissent les doubles admis ?",
    tierLink: "🏆 Classement Tiers & Tournoi →",
    detailRawCta: "Voir l'analyse et les données →",
    logChoiceCta: "Enregistrer mon choix",
  },
  home: {
    vsSectionTitle: "Statistiques Cross-Admit (VS)",
    detailsLink: "Détails →",
  },
  rankings: {
    title: "Classement Mondial Cross-Admit (Préférence Révélée)",
    searchPlaceholder: "Rechercher une université, ville ou pays...",
    colUniv: "Université",
    colPrefIndex: "Indice de Préférence",
    bottomCta: "+ Partager mon choix",
  },
  map: {
    title: "Carte Mondiale des Universités (1 037 · 120 pays)",
  },
});

const DE = mergeLocale(EN, {
  flag: "🇩🇪",
  code: "DE",
  label: "Deutsch",
  nav: {
    home: "Vergleich (VS)",
    raw: "Rohdaten",
    rankings: "Rankings",
    tier: "Tiers & Turnier",
    map: "Weltkarte",
    lounge: "Uni-Foren",
    register: "Eintragen",
    registerShort: "Eintragen",
    registerMobile: "+ Entscheidung eintragen",
    verify: "Uni-E-Mail prüfen",
    selectLanguage: "Sprache",
    searchLanguage: "Sprache suchen...",
  },
  hero: {
    headline: "Welche Universität wählen Mehrfach-Zugelassene?",
    tierLink: "🏆 Präferenz-Tiers & Turnier →",
    detailRawCta: "Details & Rohdaten ansehen →",
    logChoiceCta: "Wahl eintragen",
  },
  home: {
    vsSectionTitle: "Cross-Admit VS-Statistiken",
    detailsLink: "Details →",
  },
  rankings: {
    title: "Globales Cross-Admit Präferenz-Ranking",
    searchPlaceholder: "Universität, Stadt oder Land suchen...",
    colUniv: "Universität",
    colPrefIndex: "Präferenz-Index",
  },
  map: {
    title: "Weltkarte der Universitäten (1.037 · 120 Länder)",
  },
});

const PT = mergeLocale(EN, {
  flag: "🇧🇷",
  code: "PT",
  label: "Português",
  nav: {
    home: "Comparar (VS)",
    raw: "Dados Brutos",
    rankings: "Rankings",
    tier: "Tiers e Copa",
    map: "Mapa Mundial",
    lounge: "Comunidades",
    register: "Registrar",
    registerShort: "Registrar",
    registerMobile: "+ Registrar aprovação",
    selectLanguage: "Idioma",
    searchLanguage: "Buscar idioma...",
  },
  hero: {
    headline: "Qual universidade os aprovados em ambas escolhem?",
    tierLink: "🏆 Tiers de Preferência e Copa →",
    detailRawCta: "Ver análise e dados reais →",
    logChoiceCta: "Registrar escolha",
  },
  rankings: {
    title: "Ranking Global Cross-Admit de Preferência Real",
    searchPlaceholder: "Buscar universidade, cidade ou país...",
    colUniv: "Universidade",
  },
  map: {
    title: "Mapa Mundial de Universidades (1.037 · 170 países)",
  },
});

const VI = mergeLocale(EN, {
  flag: "🇻🇳",
  code: "VI",
  label: "Tiếng Việt",
  nav: {
    home: "So sánh (VS)",
    raw: "Dữ liệu gốc",
    rankings: "Bảng xếp hạng",
    tier: "Tier & Đấu cúp",
    map: "Bản đồ ĐH",
    lounge: "Diễn đàn ĐH",
    register: "Gửi kết quả",
    registerShort: "Gửi kết quả",
    selectLanguage: "Ngôn ngữ",
    searchLanguage: "Tìm ngôn ngữ...",
  },
  hero: {
    headline: "Trúng tuyển cả 2 trường, sinh viên chọn trường nào?",
    tierLink: "🏆 Bảng Tier & Đấu cúp 16 trường →",
    detailRawCta: "Xem phân tích & dữ liệu gốc →",
    logChoiceCta: "Ghi lại lựa chọn",
  },
  rankings: {
    title: "Bảng xếp hạng Cross-Admit Toàn cầu",
    searchPlaceholder: "Tìm trường đại học, thành phố hoặc quốc gia...",
    colUniv: "Đại học",
  },
  map: {
    title: "Bản đồ Đại học Thế giới (1.037 trường · 120 quốc gia)",
  },
});

const ID = mergeLocale(EN, {
  flag: "🇮🇩",
  code: "ID",
  label: "Bahasa Indonesia",
  nav: {
    home: "Bandingkan (VS)",
    raw: "Data Mentah",
    rankings: "Peringkat",
    tier: "Tier & Turnamen",
    map: "Peta Kampus",
    lounge: "Forum Kampus",
    register: "Kirim Data",
    registerShort: "Kirim Data",
    selectLanguage: "Bahasa",
    searchLanguage: "Cari bahasa...",
  },
  hero: {
    headline: "Diterima di dua universitas, mana yang dipilih?",
    tierLink: "🏆 Tier Preferensi & Turnamen →",
    detailRawCta: "Lihat analisis & data lengkap →",
    logChoiceCta: "Catat pilihan saya",
  },
  rankings: {
    title: "Peringkat Preferensi Universitas Global Cross-Admit",
    searchPlaceholder: "Cari universitas, kota, atau negara...",
    colUniv: "Universitas",
  },
  map: {
    title: "Peta Universitas Dunia (1.037 Kampus · 120 Negara)",
  },
});

const TH = mergeLocale(EN, {
  flag: "🇹🇭",
  code: "TH",
  label: "ไทย",
  nav: {
    home: "เปรียบเทียบ (VS)",
    raw: "ฐานข้อมูลจริง",
    rankings: "อันดับโลก",
    tier: "เทียร์ & แข่งขัน",
    map: "แผนที่มหาลัย",
    lounge: "คอมมูนิตี้",
    register: "บันทึกผลสอบ",
    registerShort: "บันทึกผล",
    selectLanguage: "ภาษา",
    searchLanguage: "ค้นหาภาษา...",
  },
  hero: {
    headline: "สอบติดพร้อมกัน 2 มหาวิทยาลัย นักเรียนเลือกที่ไหน?",
    tierLink: "🏆 ตารางเทียร์ & ทัวร์นาเมนต์ 16 ทีม →",
    detailRawCta: "ดูสถิติและข้อมูลจริงทั้งหมด →",
    logChoiceCta: "บันทึกการตัดสินใจ",
  },
  rankings: {
    title: "อันดับความนิยมมหาวิทยาลัยโลก Cross-Admit",
    searchPlaceholder: "ค้นหามหาวิทยาลัย เมือง หรือประเทศ...",
    colUniv: "มหาวิทยาลัย",
  },
  map: {
    title: "แผนที่มหาวิทยาลัยทั่วโลก (7,054 แห่ง · 170 ประเทศ)",
  },
});

const HI = mergeLocale(EN, {
  flag: "🇮🇳",
  code: "HI",
  label: "हिन्दी",
  nav: {
    home: "तुलना (VS)",
    raw: "रॉ डेटासेट",
    rankings: "ग्लोबल रैंकिंग",
    tier: "टियर और ब्रैकेट",
    map: "विश्व मानचित्र",
    lounge: "कैंपस फोरम",
    register: "रिकॉर्ड जोड़ें",
    registerShort: "रिकॉर्ड जोड़ें",
    selectLanguage: "भाषा",
    searchLanguage: "भाषा खोजें...",
  },
  hero: {
    headline: "दोनों विश्वविद्यालयों में प्रवेश मिलने पर छात्र किसे चुनते हैं?",
    tierLink: "🏆 प्राथमिकता टियर लिस्ट और टूर्नामेंट →",
    detailRawCta: "पूरा विवरण और रॉ डेटा देखें →",
    logChoiceCta: "अपना चुनाव दर्ज करें",
  },
  rankings: {
    title: "ग्लोबल Cross-Admit विश्वविद्यालय प्राथमिकता रैंकिंग",
    searchPlaceholder: "विश्वविद्यालय, शहर या देश खोजें (जैसे: IIT, Stanford, Oxford)...",
    colUniv: "विश्वविद्यालय",
  },
  map: {
    title: "विश्व विश्वविद्यालय मानचित्र (7,054 विश्वविद्यालय · 170 देश)",
  },
});

export const I18N: Record<Lang, UIStrings> = {
  ko: KO,
  en: EN,
  zh: ZH,
  ja: JA,
  es: ES,
  fr: FR,
  de: DE,
  pt: PT,
  vi: VI,
  id: ID,
  th: TH,
  hi: HI,
};

export function pickText(text: LocalizedText | string | undefined, lang: Lang): string {
  if (!text) return "";
  if (typeof text === "string") return text;
  if (lang === "ko" || lang === "en" || lang === "zh" || lang === "ja") {
    return text[lang] || text.en || text.ko;
  }
  return text.en || text.ko;
}

/**
 * Smart university name formatting:
 * - "ko": Korean universities in Korean, overseas universities in Korean/English (keeps clean official labels)
 * - "zh": Official Simplified Chinese name (Wikidata-enriched) with English fallback
 * - "ja": Official Japanese name (Wikidata-enriched) with English fallback
 * - "en" & other global languages: Official English name
 */
export function formatUniversityName(
  name: LocalizedText | string | undefined,
  lang: Lang,
  regionOrCountryCode?: string
): string {
  if (!name) return "";
  if (typeof name === "string") return name;
  const code = (regionOrCountryCode || "").trim().toUpperCase();
  const isKoreanUni = code === "KR" || code === "SOUTH KOREA" || code === "KOREA";
  const isEastAsian = isKoreanUni || code === "JP" || code === "CN" || code === "HK" || code === "TW" || code === "MO";
  if (lang === "ko") {
    return isEastAsian ? name.ko || name.en : name.en || name.ko;
  }
  if (lang === "zh") {
    return name.zh || name.en || name.ko;
  }
  if (lang === "ja") {
    return name.ja || name.en || name.ko;
  }
  return name.en || name.ko;
}

const TRACK_SHORT_LOCALIZED: Record<string, Record<CoreLang, string>> = {
  의대: { ko: "의대", en: "Med School", zh: "医学院", ja: "医学部" },
  치대: { ko: "치대", en: "Dental", zh: "牙医学院", ja: "歯学部" },
  약대: { ko: "약대", en: "Pharmacy", zh: "药学院", ja: "薬学部" },
  한의대: { ko: "한의대", en: "Korean Med", zh: "韩医学院", ja: "韓医学部" },
  수의대: { ko: "수의대", en: "Vet School", zh: "兽医学院", ja: "獣医学部" },
  서울대: { ko: "서울대", en: "SNU", zh: "首尔大", ja: "ソウル大" },
  연세대: { ko: "연세대", en: "Yonsei", zh: "延世大", ja: "延世大" },
  고려대: { ko: "고려대", en: "Korea U.", zh: "高丽大", ja: "高麗大" },
};

export function formatShortLabel(shortName: string, lang: Lang): string {
  const entry = TRACK_SHORT_LOCALIZED[shortName];
  if (!entry) return shortName;
  if (lang === "ko" || lang === "en" || lang === "zh" || lang === "ja") {
    return entry[lang];
  }
  return entry.en;
}
