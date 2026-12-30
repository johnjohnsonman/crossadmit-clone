export type PassTier = "season" | "pro";

export interface PassEntitlement {
  unlocked: boolean;
  tier: PassTier | "g2g" | "free";
  email?: string;
  orderId?: string;
  unlockedAt?: string;
  expiresAt?: string;
}

export const FREE_RAW_LIMIT = 8;
export const FREE_VS_RAW_LIMIT = 5;
export const FREE_UNIV_RAW_LIMIT = 8;
export const FREE_MATCH_LIMIT = 3;
export const G2G_ADMISSION_DAYS = 7;
export const G2G_MENTOR_DAYS = 30;
export const PASS_COOKIE_NAME = "ca_pass_v1";
export const G2G_COOKIE_NAME = "ca_g2g_v1";
export const PASS_STORAGE_KEY = "crossadmit_pass_v1";

export const PASS_PLANS: Record<
  PassTier,
  {
    tier: PassTier;
    priceUsd: number;
    priceDisplayUsd: string;
    originalPriceDisplayUsd?: string;
    priceDisplayKrw: string;
    originalPriceDisplayKrw?: string;
    periodKo: string;
    periodEn: string;
    badgeKo: string;
    badgeEn: string;
    nameKo: string;
    nameEn: string;
    exportLimit: number;
  }
> = {
  season: {
    tier: "season",
    priceUsd: 4.5,
    priceDisplayUsd: "$4.5",
    originalPriceDisplayUsd: "$9.9",
    priceDisplayKrw: "4,500원",
    originalPriceDisplayKrw: "9,900원",
    periodKo: "3년 무제한 이용권 · 1회 결제 (자동갱신 없음)",
    periodEn: "3-Year All-Access Pass · One-time (No auto-renewal)",
    badgeKo: "얼리버드 특가 · 55% 할인 (수시·정시·편입·대학원)",
    badgeEn: "EARLY BIRD · 55% OFF · 3-YEAR PASS",
    nameKo: "크로스어드밋 시즌 패스",
    nameEn: "CrossAdmit Season Pass",
    exportLimit: 1000,
  },
  pro: {
    tier: "pro",
    priceUsd: 29,
    priceDisplayUsd: "$29",
    priceDisplayKrw: "29,000원",
    periodKo: "평생 소장 · 1회 결제 (학부모·컨설턴트 추천)",
    periodEn: "Lifetime Access · One-time (Parents & Counselors)",
    badgeKo: "무제한 리서치 · 컨설턴트용",
    badgeEn: "LIFETIME ULTRA · COUNSELORS",
    nameKo: "크로스어드밋 Ultra 패스 (평생)",
    nameEn: "CrossAdmit Ultra Pass (Lifetime)",
    exportLimit: 5000,
  },
};
