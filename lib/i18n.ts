import { Lang, LocalizedText } from "./types";

export interface UIStrings {
  flag: string;
  code: string;
  label: string;
  nav: {
    home: string;
    map: string;
    lounge: string;
    admissions: string;
    register: string;
    card: string;
  };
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

export const I18N: Record<Lang, UIStrings> = {
  ko: {
    flag: "🇰🇷",
    code: "KR",
    label: "한국어",
    nav: {
      home: "선택 통계 DB",
      map: "세계 지도 찾기",
      lounge: "대학 라운지",
      admissions: "합격 DB",
      register: "내 기록 남기기",
      card: "입시 기록 카드",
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
    mapPromoTitle: "전 세계 108개 명문 대학을 지도에서 한눈에 탐색하세요",
    mapPromoDesc:
      "국가·지역별 점프, Study in Korea 영어트랙·GKS 장학 대학 필터, 캠퍼스 대표사진과 최근 공지 D-Day까지 지도에서 바로 확인할 수 있습니다.",
    mapPromoCta: "🗺️ 세계 지도로 대학 찾기 →",
    loungeSubtitle:
      "해외대 커뮤니티 · 한국 유학(Study in Korea) 공지·뉴스·사진·유튜브 통합 라운지",
    autoSyncBadge: "매일 자동 수집 · 다국어 요약",
    allLoungesCta: "전체 대학 라운지 →",
    searchPlaceholder: "대학명, 학과, 국가 검색 (예: 서울대, Stanford, 의예과)...",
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
      "전공 적성",
      "장학금·학비",
      "연구·취업 아웃풋",
      "입지·통학",
      "학풍·캠퍼스",
      "영어트랙·유학환경",
    ],
  },
  en: {
    flag: "🇺🇸",
    code: "EN",
    label: "English",
    nav: {
      home: "Cross-Admit DB",
      map: "World Map",
      lounge: "Univ. Lounges",
      admissions: "Admissions DB",
      register: "Submit Record",
      card: "Record Card",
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
    mapPromoTitle: "Explore 108+ Global & Korean Universities on an Interactive World Map",
    mapPromoDesc:
      "Jump by region, filter for Study in Korea English tracks & GKS scholarships, and inspect campus photos, yield rates, and admission deadlines directly on the map.",
    mapPromoCta: "🗺️ Open World University Map →",
    loungeSubtitle:
      "Global University Communities · Auto-Synced Notices, News, Campus Photos & YouTube Hub",
    autoSyncBadge: "Auto-Synced Daily · AI Summary",
    allLoungesCta: "All University Lounges →",
    searchPlaceholder: "Search university, major, or country (e.g., SNU, Stanford, CS)...",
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
      "Major Fit",
      "Scholarship / Aid",
      "Research & Career",
      "Location",
      "Campus Culture",
      "English Track",
    ],
  },
  zh: {
    flag: "🇨🇳",
    code: "ZH",
    label: "中文",
    nav: {
      home: "录取选择库",
      map: "世界大学地图",
      lounge: "大学社区",
      admissions: "录取档案",
      register: "提交记录",
      card: "录取记录卡",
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
    mapPromoTitle: "在交互式世界地图上探索 108+ 所全球与韩国名校",
    mapPromoDesc:
      "支持按国家/地区跳转，筛选韩国留学英文授课与 GKS 奖学金院校，点击地图标记即可查看校园实拍与截止倒计时。",
    mapPromoCta: "🗺️ 打开世界大学地图 →",
    loungeSubtitle:
      "全球高校交流社区 · 韩国留学公告、新闻、校园照片与 YouTube 视频自动聚合",
    autoSyncBadge: "每日自动同步 · 中文摘要",
    allLoungesCta: "全部大学社区 →",
    searchPlaceholder: "搜索大学、专业或国家（如：首尔大、Stanford、计算机）...",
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
      "专业匹配",
      "奖学金与学费",
      "科研与就业",
      "地理位置",
      "校园氛围",
      "全英文授课",
    ],
  },
  ja: {
    flag: "🇯🇵",
    code: "JA",
    label: "日本語",
    nav: {
      home: "進学統計DB",
      map: "世界大学マップ",
      lounge: "大学ラウンジ",
      admissions: "合格DB",
      register: "記録を登録",
      card: "進学記録カード",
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
    mapPromoTitle: "世界108以上の名門大学をインタラクティブ地図で探索",
    mapPromoDesc:
      "地域ジャンプ、韓国留学（英語トラック・GKS奨学金）フィルター、キャンパス写真や出願締切D-Dayを地図上で確認できます。",
    mapPromoCta: "🗺️ 世界大学マップを開く →",
    loungeSubtitle:
      "海外大コミュニティ ＋ 韓国留学向け公式お知らせ・ニュース・写真・YouTube集約",
    autoSyncBadge: "毎日自動収集 · 日本語要約",
    allLoungesCta: "全大学ラウンジ →",
    searchPlaceholder: "大学名・学部・国を検索（例：ソウル大、Stanford、東京大）...",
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
      "専攻適性",
      "奨学金・学費",
      "研究・就職実績",
      "立地・アクセス",
      "校風・キャンパス",
      "英語トラック",
    ],
  },
};

export function pickText(text: LocalizedText | string, lang: Lang): string {
  if (typeof text === "string") return text;
  return text[lang] || text.en || text.ko;
}

/**
 * Smart university name formatting:
 * - "en": always English (never Hangul)
 * - "ko": Korean universities in Korean, overseas universities in English
 * - "zh" / "ja": localized name with English fallback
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
  if (lang === "en") return name.en || name.ko;
  if (lang === "ko") {
    return isKoreanUni ? name.ko || name.en : name.en || name.ko;
  }
  return name[lang] || name.en || name.ko;
}

const TRACK_SHORT_EN: Record<string, string> = {
  의대: "Med School",
  치대: "Dental",
  약대: "Pharmacy",
  한의대: "Oriental Med",
  수의대: "Vet School",
  서울대: "SNU",
  연세대: "Yonsei",
  고려대: "Korea U.",
};

export function formatShortLabel(shortName: string, lang: Lang): string {
  if (lang === "ko") return shortName;
  return TRACK_SHORT_EN[shortName] || shortName;
}
