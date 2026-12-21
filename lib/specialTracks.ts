import type { Lang } from "./types";
import type { MultiLangMap } from "./siteTranslations";
import { pickLang } from "./siteTranslations";

export type SpecialTrackKey =
  | "law"
  | "mba"
  | "med"
  | "dent"
  | "pharm"
  | "oriental"
  | "vet"
  | "grad";

export interface SpecialTrackConfig {
  key: SpecialTrackKey;
  icon: string;
  label: MultiLangMap;
  shortLabel: MultiLangMap;
  description: MultiLangMap;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  vsPairHref?: string;
}

export const SPECIAL_TRACKS: SpecialTrackConfig[] = [
  {
    key: "law",
    icon: "⚖️",
    label: {
      ko: "로스쿨 (법전원·JD)",
      en: "Law School (JD)",
      zh: "法学院 (JD/Law)",
      ja: "ロースクール (JD)",
      es: "Derecho (JD)",
      pt: "Direito (JD)",
    },
    shortLabel: {
      ko: "로스쿨",
      en: "Law (JD)",
      zh: "法学院",
      ja: "ロースクール",
      es: "Derecho",
      pt: "Direito",
    },
    description: {
      ko: "국내 법학전문대학원 · 미국 T14 로스쿨(JD/LSAT) 합격·동시합격 DB",
      en: "US T14 JD/LSAT & Korean Law School cross-admit records",
    },
    accentBg: "bg-indigo-50",
    accentText: "text-indigo-900",
    accentBorder: "border-indigo-300",
  },
  {
    key: "mba",
    icon: "💼",
    label: {
      ko: "MBA (경영전문)",
      en: "MBA",
      zh: "MBA 商学院",
      ja: "MBA",
      es: "MBA",
      pt: "MBA",
    },
    shortLabel: {
      ko: "MBA",
      en: "MBA",
      zh: "MBA",
      ja: "MBA",
      es: "MBA",
      pt: "MBA",
    },
    description: {
      ko: "글로벌 M7(HBS·Stanford GSB·Wharton 등) · 국내외 MBA GMAT/GRE DB",
      en: "Global M7 (HBS, GSB, Wharton) & international MBA decisions",
    },
    accentBg: "bg-amber-50",
    accentText: "text-amber-950",
    accentBorder: "border-amber-300",
  },
  {
    key: "med",
    icon: "🩺",
    label: {
      ko: "의대 · 의전원 (MD)",
      en: "Med School (MD)",
      zh: "医学院 (MD)",
      ja: "医学部・医科大学院",
      es: "Medicina (MD)",
      pt: "Medicina (MD)",
    },
    shortLabel: {
      ko: "의대·의전원",
      en: "Med (MD)",
      zh: "医学院",
      ja: "医学部・MD",
      es: "Medicina",
      pt: "Medicina",
    },
    description: {
      ko: "전국 의과대학 · 의학전문대학원 · 미국 MD/MCAT 실측 합격·VS DB",
      en: "Medical Schools (MD/MCAT) & Korean pre-med/med-grad decisions",
    },
    accentBg: "bg-emerald-50",
    accentText: "text-emerald-900",
    accentBorder: "border-emerald-300",
    vsPairHref: "/vs/med-vs-snu",
  },
  {
    key: "dent",
    icon: "🦷",
    label: {
      ko: "치대 · 치전원 (DDS)",
      en: "Dental (DDS)",
      zh: "牙医学院 (DDS)",
      ja: "歯学部・歯学大学院",
      es: "Odontología",
      pt: "Odontologia",
    },
    shortLabel: {
      ko: "치대·치전원",
      en: "Dental (DDS)",
      zh: "牙医学院",
      ja: "歯学部・DDS",
      es: "Odontología",
      pt: "Odontologia",
    },
    description: {
      ko: "전국 치과대학 · 치의학전문대학원(치전원) · 해외 Dental School(DDS/DMD) DB",
      en: "Dental Schools (DDS/DMD) & Korean dental graduate school records",
    },
    accentBg: "bg-violet-50",
    accentText: "text-violet-900",
    accentBorder: "border-violet-300",
    vsPairHref: "/vs/dent-vs-snu",
  },
  {
    key: "pharm",
    icon: "💊",
    label: {
      ko: "약대 (PharmD)",
      en: "Pharmacy",
      zh: "药学院",
      ja: "薬学部",
      es: "Farmacia",
      pt: "Farmácia",
    },
    shortLabel: {
      ko: "약대",
      en: "Pharmacy",
      zh: "药学院",
      ja: "薬学部",
      es: "Farmacia",
      pt: "Farmácia",
    },
    description: {
      ko: "전국 37개 약학대학 · 해외 PharmD 동시합격 및 스펙 DB",
      en: "Pharmacy & PharmD cross-admit records",
    },
    accentBg: "bg-sky-50",
    accentText: "text-sky-900",
    accentBorder: "border-sky-300",
    vsPairHref: "/vs/pharm-vs-snu",
  },
  {
    key: "oriental",
    icon: "🌿",
    label: {
      ko: "한의대",
      en: "Korean Medicine",
      zh: "韩医学院",
      ja: "韓医学部",
      es: "Med. Coreana",
      pt: "Med. Coreana",
    },
    shortLabel: {
      ko: "한의대",
      en: "Oriental Med",
      zh: "韩医",
      ja: "韓医",
      es: "Med. Coreana",
      pt: "Med. Coreana",
    },
    description: {
      ko: "전국 12개 한의과대학 동시합격 · 서울대/약대 비교 DB",
      en: "Korean Oriental Medicine schools cross-admit records",
    },
    accentBg: "bg-lime-50",
    accentText: "text-lime-900",
    accentBorder: "border-lime-300",
    vsPairHref: "/vs/oriental-vs-snu",
  },
  {
    key: "vet",
    icon: "🐾",
    label: {
      ko: "수의대 (DVM)",
      en: "Veterinary",
      zh: "兽医学院",
      ja: "獣医学部",
      es: "Veterinaria",
      pt: "Veterinária",
    },
    shortLabel: {
      ko: "수의대",
      en: "Vet (DVM)",
      zh: "兽医",
      ja: "獣医",
      es: "Veterinaria",
      pt: "Veterinária",
    },
    description: {
      ko: "전국 10개 수의과대학 · 해외 수의학(DVM) 합격 기록 DB",
      en: "Veterinary Medicine (DVM) admissions records",
    },
    accentBg: "bg-teal-50",
    accentText: "text-teal-900",
    accentBorder: "border-teal-300",
    vsPairHref: "/vs/vet-vs-snu",
  },
  {
    key: "grad",
    icon: "🎓",
    label: {
      ko: "석·박사 대학원 (PhD/MS)",
      en: "Grad / PhD / MS",
      zh: "硕博研究生 (PhD/MS)",
      ja: "大学院 (修士・博士)",
      es: "Posgrado / PhD",
      pt: "Pós / PhD",
    },
    shortLabel: {
      ko: "석·박사 대학원",
      en: "Grad / PhD",
      zh: "硕博",
      ja: "大学院",
      es: "Posgrado",
      pt: "Pós/PhD",
    },
    description: {
      ko: "국내외 석사(MS/MA) · 박사(PhD) · 이공계 연구실 대학원 합격 DB",
      en: "Global Master's (MS/MA) & PhD graduate admissions records",
    },
    accentBg: "bg-stone-100",
    accentText: "text-stone-900",
    accentBorder: "border-stone-300",
  },
];

export const SPECIAL_TRACK_KEYS = new Set<string>(SPECIAL_TRACKS.map((t) => t.key));

export function isSpecialTrackKey(v: string | null | undefined): v is SpecialTrackKey {
  return Boolean(v && SPECIAL_TRACK_KEYS.has(v.toLowerCase()));
}

export function getSpecialTrackLabel(key: SpecialTrackKey, lang: Lang, short = false): string {
  const found = SPECIAL_TRACKS.find((t) => t.key === key);
  if (!found) return key;
  return pickLang(lang, short ? found.shortLabel : found.label);
}

export interface TrackMatchableRecord {
  major?: string;
  majorCategory?: string;
  programTrack?: string;
  admissionType?: string;
  testScore?: string;
  review?: string;
  alsoAdmitted?: Array<{ major?: string; name?: string }>;
}

const UNDERGRAD_CYCLE_RE =
  /수시|정시|학생부|논술|내신|수능|학부|\bsat\b|\bact\b|\bap\b|\bib\b|jee\s*(?:main|advanced)|a-level|abitur|共通テスト|ucas/i;

/**
 * Deterministic special-track matcher used identically across /raw filtering & live counters.
 * Strictly matches structured academic fields (major, admissionType, testScore, programTrack)
 * and NEVER leaks undergrad records simply because a review casually mentions "로스쿨" or "의대".
 */
export function matchesSpecialTrack(r: TrackMatchableRecord, track: SpecialTrackKey): boolean {
  const majorStr = `${r.major || ""}`;
  const alsoMajors = (r.alsoAdmitted || []).map((a) => a.major || "").join(" ");
  const cycleStr = `${r.admissionType || ""} ${r.testScore || ""}`;
  const core = `${majorStr} ${alsoMajors} ${cycleStr}`;
  const isUndergrad = UNDERGRAD_CYCLE_RE.test(cycleStr);

  switch (track) {
    case "law":
      if (isUndergrad) return false;
      return (
        r.programTrack === "law" ||
        /로스쿨|법학전문|법전원|law\s*school|\bjd\b|\bj\.d\.|\bllm\b|\blsat\b|\bleet\b/i.test(core)
      );
    case "mba":
      if (isUndergrad) return false;
      return (
        r.programTrack === "mba" ||
        /\bmba\b|경영전문대학원|\bgmat\b/i.test(core)
      );
    case "med": {
      const cleaned = core.replace(
        /한의예과?|한의학과?|한의대|치의예과?|치의학과?|치과대|치의학전문|치전원|수의예과?|수의학과?|수의대/g,
        " "
      );
      return (
        r.majorCategory === "의예·의학" ||
        /(?<![한치수])(?:의예|의학과|의과대|의학전문|의전원)|medical\s*school|\bmd\b|\bmcat\b|\bmeet\b/i.test(
          cleaned
        )
      );
    }
    case "dent":
      return (
        r.majorCategory === "치의예·치의학" ||
        /치의예|치의학|치과대|치의학전문|치전원|dental\s*school|\bdds\b|\bdmd\b|\bdeet\b/i.test(core)
      );
    case "pharm":
      return (
        r.majorCategory === "약학·약대" ||
        /약학|약대|제약학|pharmacy|pharmd|\bpeet\b/i.test(core)
      );
    case "oriental":
      return (
        r.majorCategory === "한의예·한의학" ||
        /한의예|한의학|한의대|oriental\s*medicine|korean\s*medicine/i.test(core)
      );
    case "vet":
      return (
        r.majorCategory === "수의예·수의학" ||
        /수의예|수의학|수의대|veterinary|\bdvm\b/i.test(core)
      );
    case "grad":
      if (isUndergrad) return false;
      if (r.programTrack === "law" || r.programTrack === "mba") return false;
      return (
        r.programTrack === "grad" ||
        /\bphd\b|\bph\.d\.|석사|박사|석박|대학원|master'?s|\bm\.s\.|\bm\.a\.|meng|mfe|mpp|mpa|\bms\b|\bgre\b/i.test(
          core
        )
      );
    default:
      return true;
  }
}
