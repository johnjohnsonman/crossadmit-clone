export type PassTier = "season" | "pro";

export interface PassEntitlement {
  unlocked: boolean;
  tier: PassTier | "free";
  email?: string;
  orderId?: string;
  unlockedAt?: string;
}

export const FREE_RAW_LIMIT = 30;
export const PASS_COOKIE_NAME = "ca_pass_v1";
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
    periodKo: "1년 이용권 · 1회 결제 (자동갱신 없음)",
    periodEn: "1-Year Pass · One-time payment (No auto-renewal)",
    badgeKo: "가장 인기 · 입시 시즌 추천",
    badgeEn: "MOST POPULAR · SEASON PASS",
    nameKo: "CrossAdmit 시즌 패스",
    nameEn: "Admissions Season Pass",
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
