import type { Lang } from "./types";

export interface DecisionReasonTag {
  key: string;
  emoji: string;
  ko: string;
  en: string;
  ja: string;
  zh: string;
}

/**
 * 10 popular 1-click decision reason tags shared across /go and /crossadmit/register.
 * Clicking tags requires zero typing and still feeds structured reasonTags + clean review text.
 */
export const POPULAR_DECISION_REASON_TAGS: DecisionReasonTag[] = [
  {
    key: "scholarship",
    emoji: "💰",
    ko: "장학금·학비",
    en: "Scholarship / Aid",
    ja: "奨学金・学費",
    zh: "奖学金与学费",
  },
  {
    key: "major",
    emoji: "🎓",
    ko: "전공·학과 선호",
    en: "Stronger Major",
    ja: "専攻・学部志望",
    zh: "专业与学科偏好",
  },
  {
    key: "career",
    emoji: "💼",
    ko: "취업·진로 아웃풋",
    en: "Career & Placement",
    ja: "就職・進路実績",
    zh: "就业与去向",
  },
  {
    key: "prestige",
    emoji: "🏆",
    ko: "학교 네임밸류",
    en: "Prestige & Brand",
    ja: "ブランド・知名度",
    zh: "院校声誉",
  },
  {
    key: "location",
    emoji: "🚇",
    ko: "통학 거리·위치",
    en: "Location & Commute",
    ja: "立地・通学",
    zh: "地理位置与通勤",
  },
  {
    key: "research",
    emoji: "🔬",
    ko: "연구·대학원 진학",
    en: "Research & Grad School",
    ja: "研究・大学院進学",
    zh: "科研与深造",
  },
  {
    key: "campus",
    emoji: "🏫",
    ko: "캠퍼스·학풍",
    en: "Campus & Vibe",
    ja: "キャンパス・校風",
    zh: "校园氛围",
  },
  {
    key: "curriculum",
    emoji: "📚",
    ko: "복수전공·커리큘럼",
    en: "Flexible Curriculum",
    ja: "カリキュラム・柔軟性",
    zh: "课程与双学位",
  },
  {
    key: "network",
    emoji: "🤝",
    ko: "동문·선배 네트워크",
    en: "Alumni Network",
    ja: "OB・人脈",
    zh: "校友网络",
  },
  {
    key: "global",
    emoji: "🌍",
    ko: "글로벌·교환학생",
    en: "Global & Exchange",
    ja: "留学・グローバル",
    zh: "国际交流",
  },
];

export function pickReasonTagLabel(tag: DecisionReasonTag, lang: Lang | "ko" | "en"): string {
  if (lang === "ko") return tag.ko;
  if (lang === "ja") return tag.ja;
  if (lang === "zh") return tag.zh;
  return tag.en;
}
