import type { Lang, WorldRegion } from "./types";

const ES_COUNTRIES = new Set(["MX", "CL", "AR", "CO", "ES", "PE", "UY", "EC"]);
const ZH_COUNTRIES = new Set(["CN", "TW", "HK", "MO"]);

interface RegionLike {
  region?: WorldRegion | string;
  countryCode?: string;
}

/**
 * Resolves the canonical SSR language for a VS comparison page so search crawlers
 * (Googlebot US/UK/JP/KR/LatAm/etc.) receive 100% pure native-language HTML
 * instead of Korean UI chrome mixed into English/Japanese pages.
 */
export function resolveVsNativeLang(left?: RegionLike | null, right?: RegionLike | null): Lang {
  if (!left || !right) return "en";
  if (left.region === "KR" && right.region === "KR") return "ko";
  const lCc = String(left.countryCode || "").toUpperCase();
  const rCc = String(right.countryCode || "").toUpperCase();
  if (lCc === "JP" && rCc === "JP") return "ja";
  if (ZH_COUNTRIES.has(lCc) && ZH_COUNTRIES.has(rCc)) return "zh";
  if (lCc === "BR" && rCc === "BR") return "pt";
  if (ES_COUNTRIES.has(lCc) && ES_COUNTRIES.has(rCc)) return "es";
  if (lCc === "VN" && rCc === "VN") return "vi";
  return "en";
}

/**
 * Resolves the canonical SSR language for a single university lounge/hub page.
 */
export function resolveUniNativeLang(uni?: RegionLike | null): Lang {
  if (!uni) return "en";
  if (uni.region === "KR") return "ko";
  const cc = String(uni.countryCode || "").toUpperCase();
  if (cc === "JP") return "ja";
  if (ZH_COUNTRIES.has(cc)) return "zh";
  if (cc === "BR") return "pt";
  if (ES_COUNTRIES.has(cc)) return "es";
  if (cc === "VN") return "vi";
  return "en";
}
