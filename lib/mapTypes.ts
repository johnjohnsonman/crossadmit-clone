import type { WorldRegion } from "./types";

export interface LocalizedLabel4 {
  ko: string;
  en: string;
  ja: string;
  zh: string;
}

export interface MapTopRivalMini {
  slug: string;
  name: LocalizedLabel4;
  shortName: string;
  logoUrl?: string;
  total: number;
  wins: number;
  losses: number;
  winRate: number; // 0-100 (% choosing this university over rival)
  pairSlug: string;
}

export interface MapUniSummary {
  slug: string;
  name: LocalizedLabel4;
  shortName: string;
  country: string;
  countryCode: string;
  region: WorldRegion;
  city: string;
  citySlug: string;
  lat: number;
  lng: number;
  color: string;
  logoUrl?: string;
  hasMedical: boolean;
  // Core CrossAdmit metrics (shown directly on Hover & Left Drawer!)
  crossAdmitRate: number; // CrossAdmit Revealed Preference / Win Rate (%)
  rateSource: "measured" | "estimated";
  globalRank: number; // 1..7054
  countryRank: number; // 1..N within countryCode
  dbCount: number; // total records touching this university in LiveWire DB
  enrolledCount: number;
  crossAdmitTotal: number; // total head-to-head cross-admit matchups
  topRival?: {
    slug: string;
    shortName: string;
    koName: string;
    total: number;
    winRate: number;
    pairSlug: string;
  };
}

export interface MapCityHub {
  slug: string;
  name: LocalizedLabel4;
  country: string;
  countryCode: string;
  region: WorldRegion;
  lat: number;
  lng: number;
  universityCount: number;
  totalDbCount: number;
  avgCrossAdmitRate: number;
  topUniversitySlug: string;
  summary: LocalizedLabel4;
  universitySlugs: string[];
  featured: boolean; // included in /map/[city] SSG & sitemap
}

export interface MapRecentRecord {
  id: string;
  dh: string;
  yr: number;
  at: string;
  mj: string;
  st: "등록" | "합격" | "대기" | "지원" | "불합격";
  gp?: string;
  ts?: string;
  sc?: string;
  aa: Array<{ s?: string; n: string; m?: string }>;
  rv?: string;
}

export interface MapUniDetail {
  slug: string;
  rivals: MapTopRivalMini[];
  topMajors: Array<{ major: string; count: number; pct: number }>;
  topAdmissionTypes: Array<{ label: string; count: number; pct: number }>;
  recentRecords: MapRecentRecord[];
  crossAdmitWins: number;
  crossAdmitLosses: number;
  waitlistedCount: number;
  rejectedCount: number;
  alsoAdmittedCount: number;
}

export interface MapSummaryBundle {
  version: number;
  builtAt: string;
  totalUniversities: number;
  totalDbRecords: number;
  totalCities: number;
  universities: MapUniSummary[];
  cities: MapCityHub[];
}
