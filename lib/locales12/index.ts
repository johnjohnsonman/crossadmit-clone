import type { Lang } from "../types";
import type { Ui12Dict } from "./types";
import { KO_UI } from "./ko";
import { EN_UI } from "./en";
import { JA_UI } from "./ja";
import { ZH_UI } from "./zh";
import { ES_UI } from "./es";
import { FR_UI } from "./fr";
import { DE_UI } from "./de";
import { PT_UI } from "./pt";
import { VI_UI } from "./vi";
import { ID_UI } from "./id";
import { TH_UI } from "./th";
import { HI_UI } from "./hi";

export type { Ui12Dict };

export const UI12: Record<Lang, Ui12Dict> = {
  ko: KO_UI,
  en: EN_UI,
  ja: JA_UI,
  zh: ZH_UI,
  es: ES_UI,
  fr: FR_UI,
  de: DE_UI,
  pt: PT_UI,
  vi: VI_UI,
  id: ID_UI,
  th: TH_UI,
  hi: HI_UI,
};

export function getUi12(lang: Lang): Ui12Dict {
  return UI12[lang] || EN_UI;
}

export function fmt12(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`
  );
}

const APPLIED_LABEL_12: Record<Lang, string> = {
  ko: "지원",
  en: "Applied",
  ja: "出願",
  zh: "申请",
  es: "Postulado",
  fr: "Candidat",
  de: "Beworben",
  pt: "Inscrito",
  vi: "Đã nộp",
  id: "Daftar",
  th: "สมัครแล้ว",
  hi: "आवेदित",
};

export function localizeAppliedLabel(lang: Lang): string {
  return APPLIED_LABEL_12[lang] || "Applied";
}

/** Localizes raw Korean/English admission status strings cleanly across all 12 languages */
export function localizeStatus(raw: string | undefined | null, lang: Lang): string {
  const c = getUi12(lang).common;
  const s = (raw || "").trim().toLowerCase();
  if (!s) return c.admitted;
  if (s.includes("등록") || s.includes("enroll") || s.includes("commit") || s.includes("attend")) return c.enrolled;
  if (s.includes("불합") || s.includes("reject") || s.includes("탈락") || s.includes("denied")) return c.rejected;
  if (s.includes("대기") || s.includes("waitlist") || s.includes("예비")) return c.waitlisted;
  if (s.includes("지원") || s.includes("applied") || s.includes("pending") || s.includes("interview")) return localizeAppliedLabel(lang);
  if (s.includes("합격") || s.includes("추합") || s.includes("admit") || s.includes("accept")) return c.admitted;
  return raw || c.admitted;
}

const ADMISSION_TYPE_12: Record<string, Record<Lang, string>> = {
  regular: {
    ko: "일반", en: "Regular", ja: "一般", zh: "常规", es: "Regular", fr: "Régulier",
    de: "Regulär", pt: "Regular", vi: "Chính quy", id: "Reguler", th: "ปกติ", hi: "नियमित",
  },
  susi: {
    ko: "수시", en: "Early (Susi)", ja: "随時(Susi)", zh: "随时批次", es: "Temprana (Susi)", fr: "Anticipée (Susi)",
    de: "Früh (Susi)", pt: "Antecipada (Susi)", vi: "Xét sớm (Susi)", id: "Awal (Susi)", th: "รอบต้น (Susi)", hi: "प्रारंभिक (Susi)",
  },
  jeongsi: {
    ko: "정시", en: "Regular (CSAT)", ja: "定時(修能)", zh: "统考批次", es: "Regular (CSAT)", fr: "Concours (CSAT)",
    de: "Regulär (CSAT)", pt: "Regular (CSAT)", vi: "Thi tuyển (CSAT)", id: "Reguler (CSAT)", th: "รอบสอบกลาง", hi: "नियमित (CSAT)",
  },
  transfer: {
    ko: "편입", en: "Transfer", ja: "編入", zh: "转学", es: "Transferencia", fr: "Transfert",
    de: "Wechsel", pt: "Transferência", vi: "Chuyển tiếp", id: "Transfer", th: "โอนย้าย", hi: "ट्रांसफर",
  },
  early: {
    ko: "얼리(EA/ED)", en: "Early (EA/ED)", ja: "早期(EA/ED)", zh: "早申(EA/ED)", es: "Early (EA/ED)", fr: "Early (EA/ED)",
    de: "Early (EA/ED)", pt: "Early (EA/ED)", vi: "Nộp sớm (EA/ED)", id: "Early (EA/ED)", th: "Early (EA/ED)", hi: "अर्ली (EA/ED)",
  },
  international: {
    ko: "외국인·재외국민", en: "International", ja: "外国人選抜", zh: "国际生", es: "Internacional", fr: "International",
    de: "International", pt: "Internacional", vi: "Quốc tế", id: "Internasional", th: "นานาชาติ", hi: "अंतर्राष्ट्रीय",
  },
  grad: {
    ko: "대학원", en: "Graduate", ja: "大学院", zh: "研究生", es: "Posgrado", fr: "Master/PhD",
    de: "Master/PhD", pt: "Pós-graduação", vi: "Sau đại học", id: "Pascasarjana", th: "บัณฑิตศึกษา", hi: "स्नातकोत्तर",
  },
  waitlist_admit: {
    ko: "추가합격", en: "Off Waitlist", ja: "補欠合格", zh: "候补转正", es: "Lista de espera", fr: "Liste d'attente",
    de: "Nachrücker", pt: "Chamada extra", vi: "Bổ sung", id: "Daftar tunggu", th: "เรียกสำรอง", hi: "प्रतीक्षा से प्रवेश",
  },
};

/** Translates raw Korean/English admissionType tokens (e.g., "일반", "수시 학종", "정시 가군", "RD", "EA") into all 12 languages so zero Hangul leaks on non-KO pages */
export function localizeAdmissionType(raw: string | undefined | null, lang: Lang): string {
  const text = (raw || "").trim();
  if (!text) return ADMISSION_TYPE_12.regular[lang] || "Regular";
  if (lang === "ko") return text;
  // If already pure ASCII/Latin without Hangul, keep clean standardized tags like "EA", "ED", "RD", "UCAS"
  if (!/[가-힣]/.test(text)) {
    const low = text.toLowerCase();
    if (low === "regular" || low === "general") return ADMISSION_TYPE_12.regular[lang] || text;
    if (low === "transfer") return ADMISSION_TYPE_12.transfer[lang] || text;
    if (low === "international") return ADMISSION_TYPE_12.international[lang] || text;
    return text;
  }
  if (text.includes("편입")) return ADMISSION_TYPE_12.transfer[lang];
  if (text.includes("외국인") || text.includes("재외") || text.includes("글로벌")) return ADMISSION_TYPE_12.international[lang];
  if (text.includes("대학원") || text.includes("석사") || text.includes("박사")) return ADMISSION_TYPE_12.grad[lang];
  if (text.includes("추합") || text.includes("추가")) return ADMISSION_TYPE_12.waitlist_admit[lang];
  if (text.includes("정시") || text.includes("수능") || text.includes("가군") || text.includes("나군") || text.includes("다군")) return ADMISSION_TYPE_12.jeongsi[lang];
  if (text.includes("수시") || text.includes("학종") || text.includes("교과") || text.includes("논술") || text.includes("특기자")) return ADMISSION_TYPE_12.susi[lang];
  if (text.includes("얼리") || text.includes("조기")) return ADMISSION_TYPE_12.early[lang];
  return ADMISSION_TYPE_12.regular[lang];
}
