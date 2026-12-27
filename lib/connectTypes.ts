import type { LocalizedText, WorldRegion } from "./types";

export type ConnectPurposeKey = "admissions" | "abroad" | "career" | "med";

export interface ConnectSchoolBadge {
  slug?: string;
  name: LocalizedText;
  shortName: string;
  country: string;
  countryCode: string;
  region: WorldRegion;
  logoUrl?: string;
  color: string;
  major: string;
  majorEn?: string;
  status: "enrolled" | "graduated" | "admitted" | "applied";
  year?: number;
  admissionType?: string;
}

export interface ConnectReview {
  id: string;
  author: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface ConnectQna {
  id: string;
  author: string;
  question: string;
  answer?: string;
  createdAt: string;
}

export interface ConnectCareer {
  org: string;
  role: string;
  comment?: string;
}

export interface ConnectMentor {
  id: string;
  legacyPartnerId?: number;
  /** Display nickname ONLY (never real name, email, or login ID) */
  nickname: string;
  /** "student" | "leave" | "graduated" | "admit" */
  academicStatus: "student" | "leave" | "graduated" | "admit";
  /** True for newly-registered 2026-2027 mentors or legacy active (is_delete=0) */
  isActiveLegacy: boolean;
  /** "live_2026" (new) | "legacy_active" (148) | "legacy_open" (210, ordered after active) */
  tier: "live_2026" | "legacy_active" | "legacy_open";
  /** Primary displayed school (enrolled/graduated first, else first admitted) */
  primarySchool: ConnectSchoolBadge;
  /** All verified schools (enrolled + graduated + co-admitted) */
  schools: ConnectSchoolBadge[];
  greeting: string;
  intro: string;
  serviceTime?: string;
  /** Meeting formats & advice topics */
  tagsKo: string[];
  tagsEn: string[];
  purposes: ConnectPurposeKey[];
  /** Suggested fee in KRW (0 = free Q&A / negotiable) */
  priceKrw: number;
  priceCareerKrw?: number;
  isAdmissionMentor: boolean;
  isCareerMentor: boolean;
  verifiedSchool: boolean;
  viewCount: number;
  reviews: ConnectReview[];
  qnas: ConnectQna[];
  careers: ConnectCareer[];
  registeredYear: number;
  createdAt: string;
  /** Private notification contact — stripped before any public API response! */
  privateContact?: string;
  /** Optional delete PIN / owner browser token hashes — stripped publicly! */
  hasPassword?: boolean;
  passwordHash?: string;
  authorTokenHash?: string;
}

export interface ConnectRequestRecord {
  id: string;
  mentorId: string;
  mentorNickname: string;
  mentorSchool: string;
  mentorMajor: string;
  requesterNick: string;
  requesterRole: "applicant" | "student" | "parent" | "exchange" | "other";
  topic: string;
  preferredFormat: "text" | "video" | "offline";
  message: string;
  replyContact: string;
  isPassHolder?: boolean;
  createdAt: string;
  status: "pending" | "notified" | "matched";
}

export function sanitizePublicMentor(
  m: ConnectMentor
): Omit<ConnectMentor, "privateContact" | "passwordHash" | "authorTokenHash"> {
  const {
    privateContact: _hidden,
    passwordHash: _pw,
    authorTokenHash: _tok,
    ...pub
  } = m;
  void _hidden;
  void _pw;
  void _tok;
  return pub;
}

export const PURPOSE_LABELS: Record<
  ConnectPurposeKey | "all",
  { ko: string; en: string; ja: string; zh: string }
> = {
  all: { ko: "전체 선배", en: "All Mentors", ja: "すべて", zh: "全部前辈" },
  admissions: { ko: "🎓 입시·학과 탐색", en: "🎓 Admissions & Major", ja: "🎓 入試・学部相談", zh: "🎓 申请与专业" },
  abroad: { ko: "✈️ 유학·MBA·교환", en: "✈️ Study Abroad & MBA", ja: "✈️ 留学・MBA・交換", zh: "✈️ 留学与MBA" },
  med: { ko: "🏥 의치한수·간호", en: "🏥 Med & Health", ja: "🏥 医歯薬・看護", zh: "🏥 医学与护理" },
  career: { ko: "💼 취업·진로", en: "💼 Careers & Grad", ja: "💼 就活・進路", zh: "💼 就业与发展" },
};
