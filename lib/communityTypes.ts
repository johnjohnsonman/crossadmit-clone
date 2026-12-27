export type CommunityBoardKey =
  | "free"
  | "vs"
  | "exchange"
  | "specs"
  | "life"
  | "career"
  | "parent";

export type CommunityLocaleKey = "ko" | "en" | "ja" | "zh";

export type AuthorRoleKey =
  | "anon"
  | "student"
  | "admit"
  | "applicant"
  | "parent"
  | "alumni";

export interface CommunityPollOption {
  id: string;
  label: string;
  slug?: string;
  votes: number;
}

export interface CommunityComment {
  id: string;
  author: string;
  role: AuthorRoleKey;
  schoolLabel?: string;
  schoolSlug?: string;
  authorFlair?: string;
  authorFlairVerified?: boolean;
  text: string;
  likes: number;
  createdAt: string;
  hasPassword?: boolean;
  passwordHash?: string;
}

export interface CommunityVsRealityCheck {
  pairSlug: string;
  leftSlug: string;
  rightSlug: string;
  leftNameKo: string;
  leftNameEn: string;
  rightNameKo: string;
  rightNameEn: string;
  leftPct: number;
  rightPct: number;
  totalSample: number;
}

export interface CommunityPost {
  id: string;
  board: CommunityBoardKey;
  locale: CommunityLocaleKey;
  title: string;
  content: string;
  author: string;
  authorRole: AuthorRoleKey;
  authorSchool?: string;
  authorFlair?: string;
  authorFlairVerified?: boolean;
  universitySlug?: string;
  universityNameKo?: string;
  universityNameEn?: string;
  universityNameJa?: string;
  universityShort?: string;
  universityLogo?: string;
  universityColor?: string;
  compareSlug?: string;
  compareNameKo?: string;
  compareNameEn?: string;
  specSummary?: string;
  poll?: {
    options: CommunityPollOption[];
  };
  likes: number;
  views: number;
  comments: CommunityComment[];
  createdAt: string;
  source: "user" | "univ" | "poll";
  hasPassword?: boolean;
  passwordHash?: string;
  vsReality?: CommunityVsRealityCheck | null;
}

export function sanitizeCommunityPost(post: CommunityPost): CommunityPost {
  const { passwordHash: _ph, ...rest } = post;
  void _ph;
  return {
    ...rest,
    hasPassword: Boolean(post.hasPassword || post.passwordHash),
    comments: (post.comments || []).map((c) => {
      const { passwordHash: _cph, ...cRest } = c;
      void _cph;
      return {
        ...cRest,
        hasPassword: Boolean(c.hasPassword || c.passwordHash),
      };
    }),
  };
}

export const BOARD_LABELS: Record<
  CommunityBoardKey | "all" | "hot",
  { ko: string; en: string; ja: string; zh: string }
> = {
  all: { ko: "전체", en: "All", ja: "すべて", zh: "全部" },
  hot: { ko: "인기", en: "Hot", ja: "人気", zh: "热门" },
  vs: { ko: "고민·VS", en: "Decide / VS", ja: "進学相談・VS", zh: "选校·VS" },
  exchange: { ko: "✈️ 교환·유학", en: "✈️ Exchange & Abroad", ja: "✈️ 交換留学・海外", zh: "✈️ 交换与留学" },
  free: { ko: "자유", en: "General", ja: "雑談", zh: "自由讨论" },
  specs: { ko: "입결·스펙", en: "Stats & Chances", ja: "合格ライン", zh: "录取背景" },
  life: { ko: "캠퍼스·생활", en: "Campus Life", ja: "キャンパス生活", zh: "校园生活" },
  career: { ko: "취업·진로", en: "Careers", ja: "就活・進路", zh: "就业·发展" },
  parent: { ko: "학부모", en: "Parents", ja: "保護者", zh: "家长交流" },
};

export const ROLE_LABELS: Record<
  AuthorRoleKey,
  { ko: string; en: string; ja: string; zh: string }
> = {
  anon: { ko: "익명", en: "Anon", ja: "匿名", zh: "匿名" },
  student: { ko: "재학생", en: "Student", ja: "在学生", zh: "在读生" },
  admit: { ko: "합격생", en: "Admitted", ja: "合格者", zh: "录取生" },
  applicant: { ko: "수험생", en: "Applicant", ja: "受験生", zh: "申请者" },
  parent: { ko: "학부모", en: "Parent", ja: "保護者", zh: "家长" },
  alumni: { ko: "졸업생", en: "Alumni", ja: "卒業生", zh: "校友" },
};

export function localizeLegacyTag(rawTag: string | undefined, locale: string): string {
  const t = (rawTag || "").trim();
  const isKo = locale === "ko";
  const isJa = locale === "ja";
  const isZh = locale === "zh";
  const pick = (ko: string, en: string, ja: string, zh: string) =>
    isKo ? ko : isJa ? ja : isZh ? zh : en;

  if (!t || t === "일반" || /general/i.test(t)) return pick("자유", "General", "雑談", "自由");
  if (/입시|합격|admit|admission/i.test(t)) return pick("입결·스펙", "Admissions", "入試・合格", "录取");
  if (/생활|기숙사|dorm|campus|life/i.test(t)) return pick("캠퍼스·생활", "Campus & Dorm", "キャンパス", "校园生活");
  if (/수강|학점|course|class|major/i.test(t)) return pick("수강·학업", "Academics", "履修・学業", "课程学业");
  if (/유학|장학|국제|abroad|aid|scholar/i.test(t)) return pick("유학·장학", "Aid & Abroad", "留学・奨学", "留学奖学");
  if (/취업|진로|인턴|career|job/i.test(t)) return pick("취업·유학", "Careers", "就活・進路", "就业发展");
  if (/학부모|parent/i.test(t)) return pick("학부모", "Parents", "保護者", "家长");
  if (/질문|q&a|qa/i.test(t)) return pick("질문", "Q&A", "質問", "问答");
  if (/고민|vs|poll/i.test(t)) return pick("고민·VS", "Decide / VS", "相談・VS", "选校VS");
  // Avoid leaking raw Korean tag on non-Korean pages
  if (!isKo && /[가-힣]/.test(t)) return pick("자유", "General", "雑談", "自由");
  return t;
}

export function mapLegacyTagToBoard(rawTag?: string, fallback: CommunityBoardKey = "free"): CommunityBoardKey {
  const t = (rawTag || "").toLowerCase();
  if (/교환|유학|exchange|study abroad|어학당|gks|international/.test(t)) return "exchange";
  if (/vs|고민|poll|비교|선택/.test(t)) return "vs";
  if (/입시|합격|스펙|입결|admit|stat|chance/.test(t)) return "specs";
  if (/생활|기숙사|수강|학점|캠퍼스|dorm|campus|life|housing/.test(t)) return "life";
  if (/취업|진로|인턴|career|job|intern/.test(t)) return "career";
  if (/학부모|parent/.test(t)) return "parent";
  return fallback;
}
