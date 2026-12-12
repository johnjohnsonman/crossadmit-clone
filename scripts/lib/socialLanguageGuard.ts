import path from "path";

export type SocialLang = "ko" | "en" | "ja" | "zh" | "vi" | "es" | "pt" | "ar";

const LANG_TO_YT_BCP47: Record<SocialLang, string> = {
  ko: "ko",
  en: "en",
  ja: "ja",
  zh: "zh-Hans",
  vi: "vi",
  es: "es",
  pt: "pt-BR",
  ar: "ar",
};

const KO_BANNED_EN_BOILERPLATE = [
  /#collegeadmissions\b/i,
  /#collegerankings\b/i,
  /#collegeresults\b/i,
  /Play the 16-School World Cup/i,
  /Full \d+-University Global Rankings/i,
];

export function inferSocialLang(filePath: string, explicitLang?: string): SocialLang | null {
  const norm = (explicitLang || "").toLowerCase().trim();
  if (norm.startsWith("ko")) return "ko";
  if (norm.startsWith("ja")) return "ja";
  if (norm.startsWith("zh")) return "zh";
  if (norm.startsWith("vi")) return "vi";
  if (norm.startsWith("es")) return "es";
  if (norm.startsWith("pt")) return "pt";
  if (norm.startsWith("ar")) return "ar";
  if (norm.startsWith("en")) return "en";

  const base = path.basename(filePath).toLowerCase();
  if (/(^|[-_])ko(\.json|$|-)/.test(base)) return "ko";
  if (/(^|[-_])ja(\.json|$|-)/.test(base)) return "ja";
  if (/(^|[-_])zh(\.json|$|-)/.test(base)) return "zh";
  if (/(^|[-_])vi(\.json|$|-)/.test(base)) return "vi";
  if (/(^|[-_])es(\.json|$|-)/.test(base)) return "es";
  if (/(^|[-_])pt(\.json|$|-)/.test(base)) return "pt";
  if (/(^|[-_])ar(\.json|$|-)/.test(base)) return "ar";
  if (/(^|[-_])en(-in|-us|-uk)?(\.json|$)/.test(base)) return "en";
  return null;
}

export function toYoutubeLanguageCode(lang: SocialLang | null): string | undefined {
  return lang ? LANG_TO_YT_BCP47[lang] : undefined;
}

export function assertSocialLanguageConsistency(opts: {
  platform: "instagram" | "youtube" | "threads" | "x";
  filePath: string;
  explicitLang?: string;
  fields: Record<string, string | string[] | undefined>;
  allowMixed?: boolean;
}): SocialLang | null {
  const lang = inferSocialLang(opts.filePath, opts.explicitLang);
  if (!lang || opts.allowMixed) return lang;

  const violations: string[] = [];

  for (const [fieldName, rawVal] of Object.entries(opts.fields)) {
    if (!rawVal) continue;
    const text = Array.isArray(rawVal) ? rawVal.join(" ") : rawVal;
    if (!text.trim()) continue;

    const hasHangul = /[\uAC00-\uD7A3]/.test(text);
    const hasArabic = /[\u0600-\u06FF]/.test(text);
    const hasHan = /[\u4E00-\u9FFF]/.test(text);
    const hasKana = /[\u3040-\u30FF]/.test(text);

    // Non-Korean content must NEVER contain Hangul (e.g. #크로스어드밋 or Korean sentences)
    if (lang !== "ko" && hasHangul) {
      violations.push(`${fieldName}: contains Hangul in a "${lang}" ${opts.platform} asset`);
    }

    // English content must NEVER mix Arabic, CJK, or Kana
    if (lang === "en" && (hasArabic || hasHan || hasKana)) {
      violations.push(`${fieldName}: contains non-Latin script (Arabic/CJK/Kana) in an "en" ${opts.platform} asset`);
    }

    // Arabic content must contain Arabic and never CJK/Hangul
    if (lang === "ar") {
      if (!hasArabic && fieldName !== "tags") {
        violations.push(`${fieldName}: missing Arabic script in an "ar" ${opts.platform} asset`);
      }
      if (hasHan || hasKana) {
        violations.push(`${fieldName}: contains CJK/Kana in an "ar" ${opts.platform} asset`);
      }
    }

    // Japanese content must contain Kana or Han (and never Hangul/Arabic)
    if (lang === "ja") {
      if (!hasKana && !hasHan && fieldName !== "tags") {
        violations.push(`${fieldName}: missing Japanese script in a "ja" ${opts.platform} asset`);
      }
      if (hasArabic) violations.push(`${fieldName}: contains Arabic in a "ja" ${opts.platform} asset`);
    }

    // Chinese content must contain Han and never Kana/Hangul/Arabic
    if (lang === "zh") {
      if (!hasHan && fieldName !== "tags") {
        violations.push(`${fieldName}: missing Chinese characters in a "zh" ${opts.platform} asset`);
      }
      if (hasKana || hasArabic) {
        violations.push(`${fieldName}: contains Kana/Arabic in a "zh" ${opts.platform} asset`);
      }
    }

    // Korean content must actually contain Hangul and avoid leftover English CTA boilerplate
    if (lang === "ko") {
      if (!hasHangul && fieldName !== "tags") {
        violations.push(`${fieldName}: missing Hangul in a "ko" ${opts.platform} asset`);
      }
      if (hasArabic || hasKana) {
        violations.push(`${fieldName}: contains Arabic/Kana in a "ko" ${opts.platform} asset`);
      }
      for (const rx of KO_BANNED_EN_BOILERPLATE) {
        if (rx.test(text)) {
          violations.push(`${fieldName}: contains untranslated English boilerplate (${rx.source}) in a "ko" asset`);
        }
      }
    }
  }

  if (violations.length > 0) {
    throw new Error(
      `LANGUAGE CONSISTENCY GUARD ABORT [${opts.platform}] (${path.basename(opts.filePath)}, lang=${lang}):\n  - ` +
        violations.join("\n  - ") +
        `\nFix the text to match the video language (or pass --allow-mixed-lang only if intentional).`
    );
  }

  return lang;
}
