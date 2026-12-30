export type CoreLang = "ko" | "en" | "zh" | "ja";

export type Lang =
  | CoreLang
  | "es"
  | "fr"
  | "de"
  | "pt"
  | "vi"
  | "id"
  | "th"
  | "hi";

export type LocalizedText = Record<CoreLang, string>;

export type MajorTrack =
  | "medical"
  | "stem"
  | "business"
  | "contract"
  | "humanities"
  | "intl"
  | "arts"
  | "law";

export type WorldRegion =
  | "KR"
  | "US"
  | "UK"
  | "JP"
  | "CN"
  | "ASIA"
  | "CA"
  | "AU"
  | "EU"
  | "IN"
  | "LATAM"
  | "MEA";

export interface UniversityMajor {
  name: string;
  nameEn: string;
  nameJa?: string;
  nameZh?: string;
  track: MajorTrack;
}

export interface UniversityNotice {
  id: string;
  dday: string;
  urgent: boolean;
  tag: string;
  source: string;
  sourceUrl: string;
  date: string;
  title: LocalizedText;
  summary: LocalizedText;
}

export interface UniversityNewsItem {
  id: string;
  source: string;
  sourceUrl: string;
  date: string;
  tag: string;
  title: LocalizedText;
}

export interface UniversityPhoto {
  id: string;
  title: string;
  author: string;
  imageUrl?: string;
  fallbackGradient: string;
  icon: string;
  likes: number;
  createdAt: string;
}

export interface UniversityVideo {
  id: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  tag: string;
  youtubeId?: string;
  searchQuery: string;
  bg: string;
}

export interface LoungeComment {
  id: string;
  user: string;
  text: string;
  createdAt: string;
}

export interface LoungePost {
  id: string;
  user: string;
  badge: string;
  title: string;
  content?: string;
  tag: string;
  likes: number;
  comments: number;
  commentList?: LoungeComment[];
  hasPassword?: boolean;
  passwordHash?: string;
  createdAt: string;
}

export interface LifeQAItem {
  id: string;
  q: string;
  a: string;
  tag: string;
  user: string;
  likes: number;
  createdAt: string;
}

export interface StudyInKoreaInfo {
  englishTrack: boolean;
  gksAvailable: boolean;
  tuitionSummary: string;
  topikRequirement: string;
  deadlineLabel: string;
}

export interface UniversityProfile {
  slug: string;
  name: LocalizedText;
  shortName: string;
  country: string;
  countryCode: string;
  region: WorldRegion;
  city: string;
  lat: number;
  lng: number;
  color: string;
  type: "국립" | "사립" | "해외" | "통합";
  website: string;
  rssUrl?: string;
  hasMedical: boolean;
  studyInKorea?: StudyInKoreaInfo;
  majors: UniversityMajor[];
  yieldRate: number;
  officialStats?: {
    acceptanceRate?: number;
    officialYieldRate?: number;
    competitionRate?: number;
    fillRate?: number;
    susiRatio?: number;
    jeongsiRatio?: number;
    hakjongRatio?: number;
    gyogwaRatio?: number;
    suneungRatio?: number;
    totalStudents?: number;
    applied?: number;
    admitted?: number;
    enrolled?: number;
    /** Annual average tuition in 10,000 KRW units (e.g. 418 = 연 418만원) */
    tuitionAnnualKrw?: number;
    /** Average annual scholarship per student in 10,000 KRW units (e.g. 365 = 연 365만원) */
    scholarshipPerStudentKrw?: number;
    /** Dormitory capacity / acceptance rate in % (e.g. 28.4 = 28.4%) */
    dormRate?: number;
    /** Graduate employment rate in % (e.g. 68.5 = 68.5%) */
    employmentRate?: number;
    /** Short campus transit & location highlight */
    campusTransitKo?: string;
    campusTransitEn?: string;
    year?: number;
    source?: string;
  };
  /** 3–4 promotional strength highlights showcased on /univ and /vs */
  highlights?: Array<{
    icon: string;
    labelKo: string;
    labelEn: string;
    detailKo: string;
    detailEn: string;
  }>;
  members: number;
  logoUrl?: string;
  coverPhotoUrl?: string;
  coverGradient: string;
  description: LocalizedText;
  notices: UniversityNotice[];
  news: UniversityNewsItem[];
  gallery: UniversityPhoto[];
  youtube: UniversityVideo[];
  freePosts: LoungePost[];
  lifeQA: LifeQAItem[];
  careerPosts: LoungePost[];
}

export interface CrossAdmitSpecs {
  gpa?: string;
  testScore?: string;
  apIb?: string;
  extracurriculars?: string[];
  scholarship?: string;
  demographics?: string;
}

export interface CrossAdmitSubmission {
  id: string;
  admittedUniversities: string[];
  registeredUniversity: string;
  admittedSlugs?: string[];
  registeredSlug?: string;
  waitlistedUniversities?: string[];
  appliedUniversities?: string[];
  rejectedUniversities?: string[];
  waitlistedSlugs?: string[];
  appliedSlugs?: string[];
  rejectedSlugs?: string[];
  admittedMajors: Record<string, string>;
  registeredMajor: string;
  majorTracks?: Record<string, MajorTrack>;
  reasonTags?: string[];
  quote?: string;
  review?: string;
  specs?: CrossAdmitSpecs;
  admissionType?: string;
  subreddit?: string;
  verified?: boolean;
  year?: number;
  username?: string;
  authorTokenHash?: string;
  passwordHash?: string;
  hasPassword?: boolean;
  source?: "direct" | "public-archive" | "seed";
  sourceHash?: string;
  createdAt: string;
}

export interface CuratedMatchup {
  id: string;
  heroFor?: Lang[];
  category: "medical" | "global" | "koreaStudy" | "rival" | "contract";
  badge: string;
  tag: string;
  leftSlug: string;
  rightSlug: string;
  leftName: string;
  rightName: string;
  leftShort: string;
  rightShort: string;
  leftColor: string;
  rightColor: string;
  leftTextDark?: boolean;
  rightTextDark?: boolean;
  publicGuessLeft: number;
  baseLeftAll: number;
  baseRightAll: number;
  baseLeftVer: number;
  baseRightVer: number;
  title: LocalizedText;
  subtitle: LocalizedText;
  insight: LocalizedText;
  subBreakdown: Array<{
    label: string;
    leftPct: number;
    rightPct: number;
    n: number;
  }>;
  reasonsLeft: Array<{
    id: string;
    user: string;
    verified: boolean;
    also: string;
    text: string;
    likes: number;
    tags: string[];
  }>;
  reasonsRight: Array<{
    id: string;
    user: string;
    verified: boolean;
    also: string;
    text: string;
    likes: number;
    tags: string[];
  }>;
}

export interface AdmissionRecord {
  id: string;
  university: string;
  universityEn: string;
  universitySlug?: string;
  major: string;
  year: number;
  admissionType: string;
  status: "합격" | "등록" | "대기" | "지원" | "불합격";
  createdAt: Date | string;
  source: "web" | "generated" | "verified" | "user";
  username?: string;
  alsoAdmitted?: string[];
  waitlistedSchools?: string[];
  appliedSchools?: string[];
  rejectedSchools?: string[];
  testScores?: {
    type: string;
    score?: string;
  };
  gpa?: {
    unweighted?: string;
    weighted?: string;
    ap?: string[];
    dualEnrollment?: string;
  };
  specialSkills?: string[];
  scholarships?: string[];
  review?: string;
  authorTokenHash?: string;
  passwordHash?: string;
  hasPassword?: boolean;
  likes?: number;
  comments?: Comment[];
}

export interface Comment {
  id: string;
  author: string;
  content: string;
  createdAt: Date | string;
  isAnonymous?: boolean;
}

export interface AdmissionFilters {
  university?: string;
  major?: string;
  year?: number;
  admissionType?: string;
  status?: "합격" | "등록" | "대기" | "지원" | "불합격";
}

export interface ForumPost {
  id: string;
  university: string;
  title: string;
  category: string;
  views: number;
  likes: number;
  date: string;
  content?: string;
}

export interface FamousAlumni {
  id: string;
  name: string;
  university: string;
  major?: string;
  description: string;
  imageUrl?: string;
}

export interface UniversityInfo {
  id: string;
  name: string;
  nameEn: string;
  location: string;
  type: "국립" | "사립" | "외국";
  images: string[];
  description: string;
}
