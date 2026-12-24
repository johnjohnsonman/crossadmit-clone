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
      fr: "Faculté de Droit (JD)",
      de: "Jura / Law School (JD)",
      pt: "Direito (JD)",
      vi: "Trường Luật (JD)",
      id: "Sekolah Hukum (JD)",
      th: "นิติศาสตร์ (JD)",
      hi: "लॉ स्कूल (JD)",
    },
    shortLabel: {
      ko: "로스쿨",
      en: "Law (JD)",
      zh: "法学院",
      ja: "ロースクール",
      es: "Derecho",
      fr: "Droit",
      de: "Jura",
      pt: "Direito",
      vi: "Luật",
      id: "Hukum",
      th: "นิติฯ",
      hi: "लॉ",
    },
    description: {
      ko: "국내 법학전문대학원 · 미국 T14 로스쿨(JD/LSAT) 합격·동시합격 DB",
      en: "US T14 JD/LSAT & Korean Law School cross-admit records",
      zh: "美国T14法学院(JD/LSAT)与韩国法学院真实双录取数据库",
      ja: "米国T14ロースクール(JD/LSAT)・韓国法科大学院の合格DB",
      es: "Datos de admisión de facultades de derecho T14 (JD/LSAT)",
      fr: "Données d'admission en droit T14 (JD/LSAT)",
      de: "Zulassungsdaten für Jura & T14 Law Schools (JD/LSAT)",
      pt: "Dados de admissão em Direito T14 (JD/LSAT)",
      vi: "Dữ liệu trúng tuyển trường Luật T14 (JD/LSAT)",
      id: "Data penerimaan Sekolah Hukum T14 (JD/LSAT)",
      th: "ข้อมูลรับเข้านิติศาสตร์ T14 (JD/LSAT)",
      hi: "टी14 लॉ स्कूल (JD/LSAT) प्रवेश रिकॉर्ड",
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
      ja: "MBA (経営大学院)",
      es: "MBA",
      fr: "MBA",
      de: "MBA",
      pt: "MBA",
      vi: "MBA",
      id: "MBA",
      th: "MBA",
      hi: "MBA",
    },
    shortLabel: {
      ko: "MBA",
      en: "MBA",
      zh: "MBA",
      ja: "MBA",
      es: "MBA",
      fr: "MBA",
      de: "MBA",
      pt: "MBA",
      vi: "MBA",
      id: "MBA",
      th: "MBA",
      hi: "MBA",
    },
    description: {
      ko: "글로벌 M7(HBS·Stanford GSB·Wharton 등) · 국내외 MBA GMAT/GRE DB",
      en: "Global M7 (HBS, GSB, Wharton) & international MBA decisions",
      zh: "全球 M7 商学院 (HBS、GSB、沃顿) 与国际 MBA 录取数据",
      ja: "世界M7 (HBS・GSB・ウォートン) および国際MBA合格データ",
      es: "Datos reales de MBA global M7 (HBS, GSB, Wharton)",
      fr: "Admissions MBA M7 (HBS, GSB, Wharton) et internationales",
      de: "Globale M7-MBA-Zulassungen (HBS, GSB, Wharton)",
      pt: "Admissões MBA global M7 (HBS, GSB, Wharton)",
      vi: "Dữ liệu trúng tuyển MBA M7 toàn cầu",
      id: "Data penerimaan MBA M7 global",
      th: "ข้อมูลรับเข้า MBA ระดับโลก M7",
      hi: "ग्लोबल M7 और अंतर्राष्ट्रीय MBA प्रवेश डेटा",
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
      fr: "Médecine (MD)",
      de: "Medizin (MD)",
      pt: "Medicina (MD)",
      vi: "Trường Y (MD)",
      id: "Kedokteran (MD)",
      th: "แพทยศาสตร์ (MD)",
      hi: "मेडिकल स्कूल (MD)",
    },
    shortLabel: {
      ko: "의대·의전원",
      en: "Med (MD)",
      zh: "医学院",
      ja: "医学部",
      es: "Medicina",
      fr: "Médecine",
      de: "Medizin",
      pt: "Medicina",
      vi: "Y khoa",
      id: "Kedokteran",
      th: "แพทย์",
      hi: "मेडिकल",
    },
    description: {
      ko: "전국 의과대학 · 의학전문대학원 · 미국 MD/MCAT 실측 합격·VS DB",
      en: "Medical Schools (MD/MCAT) & Korean pre-med/med-grad decisions",
      zh: "美国MD/MCAT医学院与韩国医学院真实录取与双录取对比",
      ja: "医学部・米国MD/MCATの実測合格・併願比較データベース",
      es: "Datos de facultades de medicina (MD/MCAT)",
      fr: "Données d'admission en médecine (MD/MCAT)",
      de: "Zulassungsdaten für Medizin (MD/MCAT)",
      pt: "Dados de admissão em Medicina (MD/MCAT)",
      vi: "Dữ liệu trúng tuyển ngành Y (MD/MCAT)",
      id: "Data penerimaan Kedokteran (MD/MCAT)",
      th: "ข้อมูลรับเข้าแพทยศาสตร์ (MD/MCAT)",
      hi: "मेडिकल स्कूल (MD/MCAT) प्रवेश रिकॉर्ड",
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
      fr: "Dentaire (DDS)",
      de: "Zahnmedizin (DDS)",
      pt: "Odontologia",
      vi: "Nha khoa (DDS)",
      id: "Kedokteran Gigi",
      th: "ทันตแพทยศาสตร์",
      hi: "डेंटल (DDS)",
    },
    shortLabel: {
      ko: "치대·치전원",
      en: "Dental (DDS)",
      zh: "牙医学院",
      ja: "歯学部",
      es: "Odontología",
      fr: "Dentaire",
      de: "Zahnmed.",
      pt: "Odontologia",
      vi: "Nha khoa",
      id: "Gigi",
      th: "ทันตฯ",
      hi: "डेंटल",
    },
    description: {
      ko: "전국 치과대학 · 치의학전문대학원(치전원) · 해외 Dental School(DDS/DMD) DB",
      en: "Dental Schools (DDS/DMD) & Korean dental graduate school records",
      zh: "牙医学院 (DDS/DMD) 与韩国齿科大学真实录取数据",
      ja: "歯学部・海外Dental School (DDS/DMD) 合格データ",
      es: "Datos de facultades de odontología (DDS/DMD)",
      fr: "Données d'admission en chirurgie dentaire (DDS/DMD)",
      de: "Zulassungsdaten für Zahnmedizin (DDS/DMD)",
      pt: "Dados de admissão em Odontologia (DDS/DMD)",
      vi: "Dữ liệu trúng tuyển Nha khoa (DDS/DMD)",
      id: "Data penerimaan Kedokteran Gigi (DDS/DMD)",
      th: "ข้อมูลรับเข้าทันตแพทยศาสตร์ (DDS/DMD)",
      hi: "डेंटल स्कूल (DDS/DMD) प्रवेश रिकॉर्ड",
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
      fr: "Pharmacie",
      de: "Pharmazie",
      pt: "Farmácia",
      vi: "Dược học",
      id: "Farmasi",
      th: "เภสัชศาสตร์",
      hi: "फ़ार्मेसी",
    },
    shortLabel: {
      ko: "약대",
      en: "Pharmacy",
      zh: "药学院",
      ja: "薬学部",
      es: "Farmacia",
      fr: "Pharmacie",
      de: "Pharmazie",
      pt: "Farmácia",
      vi: "Dược",
      id: "Farmasi",
      th: "เภสัชฯ",
      hi: "फ़ार्मेसी",
    },
    description: {
      ko: "전국 37개 약학대학 · 해외 PharmD 동시합격 및 스펙 DB",
      en: "Pharmacy & PharmD cross-admit records",
      zh: "药学院与海外 PharmD 真实双录取数据",
      ja: "薬学部・海外PharmDの合格・併願データ",
      es: "Datos de admisión en Farmacia y PharmD",
      fr: "Données d'admission en Pharmacie (PharmD)",
      de: "Zulassungsdaten für Pharmazie (PharmD)",
      pt: "Dados de admissão em Farmácia (PharmD)",
      vi: "Dữ liệu trúng tuyển ngành Dược (PharmD)",
      id: "Data penerimaan Farmasi (PharmD)",
      th: "ข้อมูลรับเข้าเภสัชศาสตร์ (PharmD)",
      hi: "फ़ार्मेसी और PharmD प्रवेश रिकॉर्ड",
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
      fr: "Méd. Coréenne",
      de: "Korean. Medizin",
      pt: "Med. Coreana",
      vi: "Y học Cổ truyền",
      id: "Kedokteran Korea",
      th: "การแพทย์เกาหลี",
      hi: "कोरियाई चिकित्सा",
    },
    shortLabel: {
      ko: "한의대",
      en: "Oriental Med",
      zh: "韩医",
      ja: "韓医",
      es: "Med. Coreana",
      fr: "Méd. Cor.",
      de: "Kor. Med.",
      pt: "Med. Coreana",
      vi: "Đông y",
      id: "Med. Korea",
      th: "แพทย์เกาหลี",
      hi: "ओरिएंटल मेड",
    },
    description: {
      ko: "전국 12개 한의과대학 동시합격 · 서울대/약대 비교 DB",
      en: "Korean Oriental Medicine schools cross-admit records",
      zh: "韩国12所韩医学院双录取对比数据",
      ja: "韓国12韓医学部の合格・併願比較データ",
      es: "Datos de facultades de Medicina Tradicional Coreana",
      fr: "Données des facultés de médecine traditionnelle coréenne",
      de: "Zulassungsdaten für Koreanische Medizin",
      pt: "Dados de Medicina Tradicional Coreana",
      vi: "Dữ liệu trúng tuyển Y học Cổ truyền Hàn Quốc",
      id: "Data penerimaan Kedokteran Tradisional Korea",
      th: "ข้อมูลรับเข้าการแพทย์แผนเกาหลี",
      hi: "कोरियाई पारंपरिक चिकित्सा प्रवेश रिकॉर्ड",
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
      fr: "Vétérinaire",
      de: "Tiermedizin",
      pt: "Veterinária",
      vi: "Thú y",
      id: "Kedokteran Hewan",
      th: "สัตวแพทยศาสตร์",
      hi: "पशु चिकित्सा",
    },
    shortLabel: {
      ko: "수의대",
      en: "Vet (DVM)",
      zh: "兽医",
      ja: "獣医",
      es: "Veterinaria",
      fr: "Vétérinaire",
      de: "Tiermed.",
      pt: "Veterinária",
      vi: "Thú y",
      id: "Hewan",
      th: "สัตวแพทย์",
      hi: "वेट (DVM)",
    },
    description: {
      ko: "전국 10개 수의과대학 · 해외 수의학(DVM) 합격 기록 DB",
      en: "Veterinary Medicine (DVM) admissions records",
      zh: "兽医学院 (DVM) 真实录取记录数据库",
      ja: "獣医学部 (DVM) 合格記録データベース",
      es: "Datos de admisión en Medicina Veterinaria (DVM)",
      fr: "Données d'admission en médecine vétérinaire (DVM)",
      de: "Zulassungsdaten für Tiermedizin (DVM)",
      pt: "Dados de admissão em Medicina Veterinária (DVM)",
      vi: "Dữ liệu trúng tuyển ngành Thú y (DVM)",
      id: "Data penerimaan Kedokteran Hewan (DVM)",
      th: "ข้อมูลรับเข้าสัตวแพทยศาสตร์ (DVM)",
      hi: "पशु चिकित्सा (DVM) प्रवेश रिकॉर्ड",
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
      fr: "Master / Doctorat",
      de: "Master / Promotion",
      pt: "Pós / PhD",
      vi: "Thạc sĩ / Tiến sĩ",
      id: "Pascasarjana / PhD",
      th: "บัณฑิตศึกษา (ป.โท/เอก)",
      hi: "मास्टर्स / पीएचडी",
    },
    shortLabel: {
      ko: "석·박사 대학원",
      en: "Grad / PhD",
      zh: "硕博",
      ja: "大学院",
      es: "Posgrado",
      fr: "Master/PhD",
      de: "Master/PhD",
      pt: "Pós/PhD",
      vi: "Cao học",
      id: "S2 / S3",
      th: "ป.โท/เอก",
      hi: "पीजी / PhD",
    },
    description: {
      ko: "국내외 석사(MS/MA) · 박사(PhD) · 이공계 연구실 대학원 합격 DB",
      en: "Global Master's (MS/MA) & PhD graduate admissions records",
      zh: "全球硕士 (MS/MA) 与博士 (PhD) 研究生录取数据",
      ja: "国内外の修士(MS/MA)・博士(PhD)大学院合格データベース",
      es: "Datos de admisión de Maestría (MS/MA) y Doctorado (PhD)",
      fr: "Données d'admission Master (MS/MA) et Doctorat (PhD)",
      de: "Zulassungsdaten für Master (MS/MA) und Promotion (PhD)",
      pt: "Dados de admissão Mestrado (MS/MA) e Doutorado (PhD)",
      vi: "Dữ liệu trúng tuyển Thạc sĩ (MS/MA) và Tiến sĩ (PhD)",
      id: "Data penerimaan Magister (MS/MA) dan Doktor (PhD)",
      th: "ข้อมูลรับเข้าปริญญาโท (MS/MA) และปริญญาเอก (PhD)",
      hi: "ग्लोबल मास्टर्स (MS/MA) और पीएचडी प्रवेश रिकॉर्ड",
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
