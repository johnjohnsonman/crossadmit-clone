export type PassTier = "season" | "pro";

export interface PassEntitlement {
  unlocked: boolean;
  tier: PassTier | "g2g" | "free";
  email?: string;
  orderId?: string;
  unlockedAt?: string;
  expiresAt?: string;
}

export const FREE_RAW_LIMIT = 30;
export const PASS_COOKIE_NAME = "ca_pass_v1";
export const G2G_COOKIE_NAME = "ca_g2g_v1";
export const PASS_STORAGE_KEY = "crossadmit_pass_v1";

export const PASS_PLANS: Record<
  PassTier,
  {
    tier: PassTier;
    priceUsd: number;
    priceDisplayUsd: string;
    priceDisplayKrw: string;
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
    priceUsd: 9.9,
    priceDisplayUsd: "$9.90",
    priceDisplayKrw: "약 ₩13,900",
    periodKo: "3년 무제한 이용권 · 1회 결제 (자동갱신 없음)",
    periodEn: "3-Year All-Access Pass · One-time (No auto-renewal)",
    badgeKo: "론칭 특가 · 3년 무제한 (수시·정시·편입·대학원)",
    badgeEn: "LAUNCH SPECIAL · 3-YEAR PASS",
    nameKo: "CrossAdmit 3년 패스",
    nameEn: "CrossAdmit 3-Year Pass",
    exportLimit: 1000,
  },
  pro: {
    tier: "pro",
    priceUsd: 29,
    priceDisplayUsd: "$29",
    priceDisplayKrw: "약 ₩39,000",
    periodKo: "평생 소장 · 1회 결제 (학부모·컨설턴트 추천)",
    periodEn: "Lifetime Access · One-time (Parents & Counselors)",
    badgeKo: "무제한 리서치 · 컨설턴트용",
    badgeEn: "LIFETIME PRO · COUNSELORS",
    nameKo: "CrossAdmit Pro 패스",
    nameEn: "Pro & Counselor Pass",
    exportLimit: 5000,
  },
};
