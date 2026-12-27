"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Sparkles,
  Unlock,
  X,
} from "lucide-react";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { trackGaEvent } from "@/lib/analytics";
import type { Lang } from "@/lib/types";

interface Props {
  sourcePath: string;
  leftSlug?: string;
  rightSlug?: string;
  leftLabel?: string;
  rightLabel?: string;
}

interface G2GCopy {
  badge: string;
  title: string;
  subtitle: string;
  trust1: string;
  trust2: string;
  trust3: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Desc: string;
  demoPickA: string;
  demoPickB: string;
  demoEnrolled: string;
  demoLocked: string;
  demoUnlocked: string;
  demoFreeDays: string;
  ctaPrimary: string;
  ctaLater: string;
  floatingPill: string;
}

const COPY: Record<Lang, G2GCopy> = {
  ko: {
    badge: "로그인 없음 · 10초 컷 · 100% 익명",
    title: "내 합격 기록 1건만 남기면, 전체 스펙·후기 바로 무료 오픈!",
    subtitle: "회원가입도 이메일도 필요 없습니다. 클릭 3번으로 105,700+ 합격 스펙과 3~6개교 다자비교가 7일간 무료 열립니다.",
    trust1: "로그인·가입 ZERO",
    trust2: "진짜 10초 완료",
    trust3: "100% 익명 보장",
    step1Title: "1. 합격 대학 선택 (3초)",
    step1Desc: "합격한 대학을 톡톡 선택",
    step2Title: "2. 최종 등록 클릭 (4초)",
    step2Desc: "실제 진학 대학 1번 클릭",
    step3Title: "3. 즉시 전체 오픈! (3초)",
    step3Desc: "7일간 모든 스펙·후기 무료 체험",
    demoPickA: "대학 A",
    demoPickB: "대학 B",
    demoEnrolled: "✓ 최종 등록",
    demoLocked: "잠김 · 합격 스펙 & 후기",
    demoUnlocked: "🔓 즉시 열림! 105,700+ 합격 DB",
    demoFreeDays: "7일 무료 체험",
    ctaPrimary: "로그인 없이 10초 입력하고 바로 열기 →",
    ctaLater: "나중에 볼게요",
    floatingPill: "🎁 10초 익명 입력 → 전체 스펙 무료 오픈",
  },
  en: {
    badge: "NO LOGIN · 10 SECONDS · 100% ANONYMOUS",
    title: "Share 1 Decision in 10s → Unlock Everything Free Instantly",
    subtitle: "No sign-up, no email required. 3 quick clicks unlock 105,700+ real admitted stats, reviews & 3–6 school matrices for 7 days.",
    trust1: "Zero Sign-up",
    trust2: "10 Seconds Flat",
    trust3: "100% Anonymous",
    step1Title: "1. Pick Admitted Schools (3s)",
    step1Desc: "Tap the schools you got into",
    step2Title: "2. Tap Final Choice (4s)",
    step2Desc: "Mark where you enrolled",
    step3Title: "3. Instant Unlock! (3s)",
    step3Desc: "7-day free full trial",
    demoPickA: "School A",
    demoPickB: "School B",
    demoEnrolled: "✓ Enrolled",
    demoLocked: "Locked · Admitted Specs & Reviews",
    demoUnlocked: "🔓 Unlocked! 105,700+ Real Profiles",
    demoFreeDays: "7-Day Free Trial",
    ctaPrimary: "Unlock Free in 10s (No Login) →",
    ctaLater: "Maybe later",
    floatingPill: "🎁 10s No-Login Share → Unlock All Free",
  },
  pt: {
    badge: "SEM LOGIN · 10 SEGUNDOS · 100% ANÔNIMO",
    title: "Compartilhe 1 Aprovação em 10s → Libere Tudo Grátis Agora",
    subtitle: "Sem cadastro nem e-mail. Em 3 cliques você libera 101.500+ notas, bolsas e avaliações reais por 30 dias.",
    trust1: "Sem Cadastro",
    trust2: "Só 10 Segundos",
    trust3: "100% Anônimo",
    step1Title: "1. Escolha Universidades (3s)",
    step1Desc: "Toque onde foi aprovado",
    step2Title: "2. Marque sua Escolha (4s)",
    step2Desc: "1 clique na matrícula final",
    step3Title: "3. Acesso Liberado! (3s)",
    step3Desc: "30 dias grátis sem limites",
    demoPickA: "Univ. A",
    demoPickB: "Univ. B",
    demoEnrolled: "✓ Escolhida",
    demoLocked: "Bloqueado · Notas e Avaliações",
    demoUnlocked: "🔓 Liberado! 101.500+ Registros Reais",
    demoFreeDays: "30 Dias Grátis",
    ctaPrimary: "Liberar Grátis em 10s (Sem Login) →",
    ctaLater: "Ver depois",
    floatingPill: "🎁 10s Sem Login → Liberar Tudo Grátis",
  },
  vi: {
    badge: "KHÔNG CẦN ĐĂNG NHẬP · 10 GIÂY · ẨN DANH 100%",
    title: "Nhập 1 Kết Quả Trong 10 Giây → Mở Khóa Miễn Phí Toàn Bộ!",
    subtitle: "Không cần tài khoản hay email. Chỉ 3 cú chạm mở ngay 101.500+ hồ sơ điểm số, học bổng và đánh giá thật trong 30 ngày.",
    trust1: "Không Cần Đăng Nhập",
    trust2: "Chỉ 10 Giây",
    trust3: "Ẩn Danh 100%",
    step1Title: "1. Chọn Trường Đã Đậu (3s)",
    step1Desc: "Chạm chọn các trường trúng tuyển",
    step2Title: "2. Chọn Trường Nhập Học (4s)",
    step2Desc: "1 chạm xác nhận lựa chọn cuối",
    step3Title: "3. Mở Khóa Ngay! (3s)",
    step3Desc: "Miễn phí toàn bộ 30 ngày",
    demoPickA: "Trường A",
    demoPickB: "Trường B",
    demoEnrolled: "✓ Nhập học",
    demoLocked: "Đang khóa · Điểm số & Đánh giá",
    demoUnlocked: "🔓 Đã mở khóa! 101.500+ Hồ sơ thật",
    demoFreeDays: "30 Ngày Miễn Phí",
    ctaPrimary: "Mở Khóa Miễn Phí Trong 10s →",
    ctaLater: "Để sau",
    floatingPill: "🎁 10s Ẩn Danh → Mở Toàn Bộ Miễn Phí",
  },
  ja: {
    badge: "ログイン不要 · 10秒完結 · 完全匿名",
    title: "合格結果を1件シェアするだけ → 全データを今すぐ無料解放！",
    subtitle: "会員登録もメールも一切不要。3タップで101,500+件の実測スペック・レビュー・複数校比較が30日間無料に。",
    trust1: "登録・ログイン不要",
    trust2: "たった10秒",
    trust3: "完全匿名",
    step1Title: "1. 合格校を選択 (3秒)",
    step1Desc: "合格した大学をタップ",
    step2Title: "2. 進学先をクリック (4秒)",
    step2Desc: "最終決定した大学を選択",
    step3Title: "3. 即時フル解放！ (3秒)",
    step3Desc: "30日間すべて無料で閲覧",
    demoPickA: "大学 A",
    demoPickB: "大学 B",
    demoEnrolled: "✓ 進学先",
    demoLocked: "ロック中 · 合格実績とレビュー",
    demoUnlocked: "🔓 即時解放！101,500+件の実測DB",
    demoFreeDays: "30日間無料",
    ctaPrimary: "ログイン不要10秒で今すぐ無料解放 →",
    ctaLater: "あとで見る",
    floatingPill: "🎁 10秒匿名入力 → 全データ無料解放",
  },
  zh: {
    badge: "免登录 · 10秒完成 · 100%匿名",
    title: "10秒匿名分享1条录取 → 立即免费解锁全部数据！",
    subtitle: "无需注册、无需邮箱。仅需3次点击，立即免费解锁101,500+真实成绩背景、评价与多校对比（30天畅享）。",
    trust1: "免登录注册",
    trust2: "10秒极速完成",
    trust3: "100%匿名",
    step1Title: "1. 选择录取院校 (3秒)",
    step1Desc: "点选你同时录取的大学",
    step2Title: "2. 点击最终去向 (4秒)",
    step2Desc: "1键标记最终入读院校",
    step3Title: "3. 立即全部解锁！(3秒)",
    step3Desc: "30天免费查看全部背景与评价",
    demoPickA: "大学 A",
    demoPickB: "大学 B",
    demoEnrolled: "✓ 最终入读",
    demoLocked: "已锁定 · 成绩背景与评价",
    demoUnlocked: "🔓 已解锁！101,500+真实记录",
    demoFreeDays: "30天免费",
    ctaPrimary: "免登录10秒提交并立即解锁 →",
    ctaLater: "稍后再说",
    floatingPill: "🎁 10秒匿名提交 → 免费解锁全部数据",
  },
  es: {
    badge: "SIN REGISTRO · 10 SEGUNDOS · 100% ANÓNIMO",
    title: "Comparte 1 Admisión en 10s → Desbloquea Todo Gratis Ya",
    subtitle: "Sin cuenta ni correo. En 3 clics accedes gratis por 30 días a 101.500+ calificaciones, becas y reseñas reales.",
    trust1: "Sin Registro",
    trust2: "Solo 10 Segundos",
    trust3: "100% Anónimo",
    step1Title: "1. Elige Universidades (3s)",
    step1Desc: "Toca donde fuiste admitido",
    step2Title: "2. Marca tu Elección (4s)",
    step2Desc: "1 clic en tu matrícula final",
    step3Title: "3. ¡Acceso Inmediato! (3s)",
    step3Desc: "30 días gratis sin límites",
    demoPickA: "Univ. A",
    demoPickB: "Univ. B",
    demoEnrolled: "✓ Elegida",
    demoLocked: "Bloqueado · Notas y Reseñas",
    demoUnlocked: "🔓 ¡Desbloqueado! 101.500+ Registros",
    demoFreeDays: "30 Días Gratis",
    ctaPrimary: "Desbloquear Gratis en 10s →",
    ctaLater: "Más tarde",
    floatingPill: "🎁 10s Sin Login → Desbloquear Gratis",
  },
  fr: {
    badge: "SANS COMPTE · 10 SECONDES · 100% ANONYME",
    title: "Partagez 1 Choix en 10s → Tout Débloquer Gratuitement",
    subtitle: "Sans inscription ni e-mail. 3 clics suffisent pour débloquer 101 500+ dossiers, notes et avis pendant 30 jours.",
    trust1: "Sans Inscription",
    trust2: "10 Secondes Chrono",
    trust3: "100% Anonyme",
    step1Title: "1. Choisissez vos Écoles (3s)",
    step1Desc: "Sélectionnez vos admissions",
    step2Title: "2. Validez votre Choix (4s)",
    step2Desc: "1 clic sur l'école choisie",
    step3Title: "3. Accès Immédiat ! (3s)",
    step3Desc: "30 jours d'accès gratuit",
    demoPickA: "École A",
    demoPickB: "École B",
    demoEnrolled: "✓ Inscrit",
    demoLocked: "Verrouillé · Notes & Avis",
    demoUnlocked: "🔓 Débloqué ! 101 500+ Dossiers",
    demoFreeDays: "30 Jours Gratuits",
    ctaPrimary: "Débloquer Gratuitement en 10s →",
    ctaLater: "Plus tard",
    floatingPill: "🎁 10s Anonyme → Tout Débloquer",
  },
  de: {
    badge: "OHNE LOGIN · 10 SEKUNDEN · 100% ANONYM",
    title: "1 Ergebnis in 10s teilen → Alles Sofort Gratis Freischalten",
    subtitle: "Keine Registrierung, keine E-Mail. 3 Klicks öffnen 101.500+ echte Noten, Berichte & Multi-VS für 30 Tage.",
    trust1: "Ohne Konto",
    trust2: "Nur 10 Sekunden",
    trust3: "100% Anonym",
    step1Title: "1. Unis auswählen (3s)",
    step1Desc: "Zulassungen antippen",
    step2Title: "2. Wahl markieren (4s)",
    step2Desc: "1 Klick auf finale Uni",
    step3Title: "3. Sofort Frei! (3s)",
    step3Desc: "30 Tage kostenloser Vollzugang",
    demoPickA: "Uni A",
    demoPickB: "Uni B",
    demoEnrolled: "✓ Gewählt",
    demoLocked: "Gesperrt · Noten & Berichte",
    demoUnlocked: "🔓 Freigeschaltet! 101.500+ Daten",
    demoFreeDays: "30 Tage Gratis",
    ctaPrimary: "In 10s Gratis Freischalten →",
    ctaLater: "Später",
    floatingPill: "🎁 10s Ohne Login → Alles Gratis",
  },
  id: {
    badge: "TANPA LOGIN · 10 DETIK · 100% ANONIM",
    title: "Bagikan 1 Pilihan dalam 10 Detik → Buka Semua Gratis!",
    subtitle: "Tanpa daftar atau email. 3 klik langsung membuka 101.500+ data nilai, beasiswa & ulasan nyata selama 30 hari.",
    trust1: "Tanpa Login",
    trust2: "Hanya 10 Detik",
    trust3: "100% Anonim",
    step1Title: "1. Pilih Kampus (3d)",
    step1Desc: "Ketuk kampus yang menerima",
    step2Title: "2. Pilih Tujuan Akhir (4d)",
    step2Desc: "1 klik kampus pilihanmu",
    step3Title: "3. Langsung Terbuka! (3d)",
    step3Desc: "Gratis akses penuh 30 hari",
    demoPickA: "Kampus A",
    demoPickB: "Kampus B",
    demoEnrolled: "✓ Dipilih",
    demoLocked: "Terkunci · Nilai & Ulasan",
    demoUnlocked: "🔓 Terbuka! 101.500+ Data Nyata",
    demoFreeDays: "30 Hari Gratis",
    ctaPrimary: "Buka Gratis dalam 10 Detik →",
    ctaLater: "Nanti saja",
    floatingPill: "🎁 10 Detik Tanpa Login → Buka Gratis",
  },
  th: {
    badge: "ไม่ต้องล็อกอิน · 10 วินาที · ไม่ระบุตัวตน 100%",
    title: "แชร์ผลสอบติด 1 รายการใน 10 วิ → ปลดล็อกทั้งหมดฟรีทันที!",
    subtitle: "ไม่ต้องสมัครสมาชิกหรือใช้อีเมล คลิก 3 ครั้งเปิดดูข้อมูลคะแนนและรีวิวจริงกว่า 101,500+ รายการฟรี 30 วัน",
    trust1: "ไม่ต้องล็อกอิน",
    trust2: "แค่ 10 วินาที",
    trust3: "ไม่ระบุตัวตน 100%",
    step1Title: "1. เลือกมหาลัยที่ติด (3วิ)",
    step1Desc: "แตะเลือกสถาบันที่สอบติด",
    step2Title: "2. เลือกที่เรียนจริง (4วิ)",
    step2Desc: "คลิก 1 ครั้งเลือกที่ยืนยันสิทธิ์",
    step3Title: "3. ปลดล็อกทันที! (3วิ)",
    step3Desc: "ดูข้อมูลทั้งหมดฟรี 30 วัน",
    demoPickA: "มหาลัย A",
    demoPickB: "มหาลัย B",
    demoEnrolled: "✓ เลือกเรียน",
    demoLocked: "ล็อกอยู่ · คะแนนและรีวิวจริง",
    demoUnlocked: "🔓 ปลดล็อกแล้ว! ข้อมูล 101,500+",
    demoFreeDays: "ฟรี 30 วัน",
    ctaPrimary: "ปลดล็อกฟรีใน 10 วิ (ไม่ต้องล็อกอิน) →",
    ctaLater: "ไว้ทีหลัง",
    floatingPill: "🎁 10 วิ ไม่ล็อกอิน → ปลดล็อกฟรีทั้งหมด",
  },
  hi: {
    badge: "बिना लॉगिन · 10 सेकंड · 100% गुमनाम",
    title: "10 सेकंड में 1 परिणाम साझा करें → सब कुछ तुरंत मुफ्त खोलें!",
    subtitle: "कोई साइन-अप या ईमेल नहीं। 3 क्लिक में 101,500+ वास्तविक स्कोर, छात्रवृत्ति और समीक्षाएँ 30 दिनों के लिए मुफ्त।",
    trust1: "बिना लॉगिन",
    trust2: "सिर्फ 10 सेकंड",
    trust3: "100% गुमनाम",
    step1Title: "1. कॉलेज चुनें (3s)",
    step1Desc: "चयनित कॉलेजों पर टैप करें",
    step2Title: "2. अंतिम चयन (4s)",
    step2Desc: "1 क्लिक से अपनी पसंद चुनें",
    step3Title: "3. तुरंत अनलॉक! (3s)",
    step3Desc: "30 दिन पूरा डेटा मुफ्त",
    demoPickA: "कॉलेज A",
    demoPickB: "कॉलेज B",
    demoEnrolled: "✓ चयनित",
    demoLocked: "लॉक · स्कोर और समीक्षाएँ",
    demoUnlocked: "🔓 अनलॉक! 101,500+ वास्तविक डेटा",
    demoFreeDays: "30 दिन मुफ्त",
    ctaPrimary: "10 सेकंड में मुफ्त अनलॉक करें →",
    ctaLater: "बाद में",
    floatingPill: "🎁 10s बिना लॉगिन → सब कुछ मुफ्त",
  },
};

const DISMISS_KEY = "ca_g2g_guide_dismissed_at_v1";
const COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

export default function GiveToGetGuideModal({
  sourcePath,
  leftSlug,
  rightSlug,
  leftLabel,
  rightLabel,
}: Props) {
  const { lang } = useApp();
  const { unlocked, loading: entLoading } = usePassEntitlement();
  const copy = COPY[lang] || COPY.en;

  const [open, setOpen] = useState(false);
  const [pillVisible, setPillVisible] = useState(false);
  const [animStep, setAnimStep] = useState<0 | 1 | 2>(0);

  // Build direct 10-second /go URL with prefilled schools + unlock intent + returnTo
  const goParams = new URLSearchParams({ unlock: "1", returnTo: sourcePath, ref: "g2g_popup" });
  if (leftSlug) goParams.set("left", leftSlug);
  if (rightSlug) goParams.set("right", rightSlug);
  const goHref = `/go?${goParams.toString()}`;

  const labelA = leftLabel || copy.demoPickA;
  const labelB = rightLabel || copy.demoPickB;

  // Smart non-intrusive auto-open once per 3 days (on 30% scroll or after 8s)
  useEffect(() => {
    if (entLoading || unlocked) return;

    let dismissedRecently = false;
    try {
      const ts = Number(window.localStorage.getItem(DISMISS_KEY) || "0");
      if (ts && Date.now() - ts < COOLDOWN_MS) dismissedRecently = true;
    } catch {
      // ignore
    }

    if (dismissedRecently) {
      setPillVisible(true);
      return;
    }

    let triggered = false;
    const triggerOpen = () => {
      if (triggered) return;
      triggered = true;
      setOpen(true);
      setPillVisible(true);
      trackGaEvent("g2g_guide_modal_open", { source_path: sourcePath, trigger: "auto" });
    };

    const timer = window.setTimeout(triggerOpen, 8000);
    const onScroll = () => {
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      if (docH > 200 && window.scrollY / docH >= 0.3) {
        triggerOpen();
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [entLoading, unlocked, sourcePath]);

  // Animate 3-step visual demo smoothly every 2.2s while modal is open
  useEffect(() => {
    if (!open) return;
    setAnimStep(0);
    const iv = window.setInterval(() => {
      setAnimStep((s) => ((s + 1) % 3) as 0 | 1 | 2);
    }, 2200);
    return () => window.clearInterval(iv);
  }, [open]);

  if (entLoading || unlocked) return null;

  const dismiss = () => {
    setOpen(false);
    setPillVisible(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* Subtle floating trigger pill after dismiss */}
      {pillVisible && !open && (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            trackGaEvent("g2g_guide_modal_open", { source_path: sourcePath, trigger: "pill" });
          }}
          className="fixed bottom-4 left-4 z-40 rounded-full border-2 border-[#18181B] bg-[#A3E635] hover:bg-[#BEF264] text-[#111111] shadow-[4px_4px_0_#18181B] px-3.5 py-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition hover:-translate-y-0.5 max-w-[calc(100vw-2rem)]"
        >
          <Unlock className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{copy.floatingPill}</span>
        </button>
      )}

      {/* Animated 10-Second No-Login Give-to-Get Guide Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
          onClick={dismiss}
          role="dialog"
          aria-modal="true"
          aria-label={copy.title}
        >
          <div
            className="w-full max-w-lg rounded-2xl border-[3px] border-[#18181B] bg-white shadow-[8px_8px_0_#18181B] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Dark High-Contrast Header */}
            <div className="bg-[#18181B] text-white px-5 py-4 flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#A3E635] text-[#111111] px-2.5 py-0.5 text-[11px] font-black">
                  <Sparkles className="w-3 h-3" />
                  <span>{copy.badge}</span>
                </div>
                <h2 className="text-base sm:text-lg font-black leading-snug">
                  {copy.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Close"
                className="rounded-lg bg-white/10 hover:bg-white/20 p-1.5 text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs sm:text-sm font-semibold text-stone-600 leading-relaxed">
                {copy.subtitle}
              </p>

              {/* Live Animated 3-Step Visual Preview Screen */}
              <div className="rounded-2xl border-2 border-[#18181B] bg-[#FAFAF9] p-4 space-y-3">
                {/* Step Indicator Pills (clickable) */}
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { idx: 0 as const, title: copy.step1Title },
                    { idx: 1 as const, title: copy.step2Title },
                    { idx: 2 as const, title: copy.step3Title },
                  ].map((st) => (
                    <button
                      key={st.idx}
                      type="button"
                      onClick={() => setAnimStep(st.idx)}
                      className={`rounded-lg px-2 py-1.5 text-[10px] sm:text-[11px] font-black text-center border transition cursor-pointer ${
                        animStep === st.idx
                          ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                          : "bg-white text-stone-500 border-stone-200 hover:border-stone-400"
                      }`}
                    >
                      {st.title}
                    </button>
                  ))}
                </div>

                {/* Animated Interactive Mini-UI */}
                <div className="rounded-xl border border-stone-200 bg-white p-3.5 space-y-3 min-h-[132px] flex flex-col justify-between">
                  {/* Row 1: Two School Cards */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div
                      className={`rounded-xl border-2 p-2.5 transition-all duration-300 ${
                        animStep === 0
                          ? "border-[#18181B] bg-[#FEFCE8] scale-[1.02] shadow-[2px_2px_0_#18181B]"
                          : animStep >= 1
                            ? "border-[#18181B] bg-[#ECFCCB] shadow-[2px_2px_0_#18181B]"
                            : "border-stone-200 bg-stone-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-black text-[#111111] truncate">{labelA}</span>
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 transition-all duration-300 ${
                            animStep >= 0 ? "text-emerald-600 scale-100" : "text-stone-300 scale-75"
                          }`}
                        />
                      </div>
                      <div className="mt-1.5 h-5 flex items-center">
                        {animStep >= 1 ? (
                          <span className="rounded bg-[#18181B] text-[#A3E635] px-1.5 py-0.5 text-[10px] font-black">
                            {copy.demoEnrolled}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-stone-500">{copy.step1Desc}</span>
                        )}
                      </div>
                    </div>

                    <div
                      className={`rounded-xl border-2 p-2.5 transition-all duration-300 ${
                        animStep === 0
                          ? "border-[#18181B] bg-[#FEFCE8] scale-[1.02] shadow-[2px_2px_0_#18181B]"
                          : "border-stone-200 bg-stone-50 opacity-85"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-black text-[#111111] truncate">{labelB}</span>
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                      </div>
                      <div className="mt-1.5 h-5 flex items-center">
                        <span className="text-[10px] font-bold text-stone-400">
                          {animStep === 1 ? copy.step2Desc : "✓ Admitted"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Instant Lock -> Unlock Progress Bar */}
                  <div
                    className={`rounded-xl border-2 px-3 py-2 flex items-center justify-between gap-2 transition-all duration-300 ${
                      animStep === 2
                        ? "border-[#18181B] bg-[#A3E635] text-[#111111] scale-[1.01]"
                        : "border-stone-200 bg-stone-100 text-stone-500"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {animStep === 2 ? (
                        <Unlock className="w-4 h-4 shrink-0 animate-bounce" />
                      ) : (
                        <Lock className="w-4 h-4 shrink-0" />
                      )}
                      <span className="text-xs font-black truncate">
                        {animStep === 2 ? copy.demoUnlocked : copy.demoLocked}
                      </span>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-black shrink-0 ${
                        animStep === 2
                          ? "bg-[#18181B] text-[#FDE047]"
                          : "bg-white text-stone-400 border border-stone-200"
                      }`}
                    >
                      {animStep === 2 ? copy.demoFreeDays : `${(animStep + 1) * 33}%`}
                    </span>
                  </div>
                </div>
              </div>

              {/* 3 Trust Badges */}
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { icon: ShieldCheck, label: copy.trust1 },
                  { icon: Clock, label: copy.trust2 },
                  { icon: CheckCircle2, label: copy.trust3 },
                ].map((b, i) => {
                  const Icon = b.icon;
                  return (
                    <div
                      key={i}
                      className="rounded-lg border border-stone-200 bg-[#FAFAF9] px-2 py-1.5 text-[11px] font-black text-stone-700 inline-flex items-center justify-center gap-1"
                    >
                      <Icon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">{b.label}</span>
                    </div>
                  );
                })}
              </div>

              {/* Primary CTA + Dismiss */}
              <div className="space-y-2 pt-1">
                <Link
                  href={goHref}
                  onClick={() => {
                    trackGaEvent("vs_submit_cta_click", {
                      source_path: sourcePath,
                      placement: "g2g_animated_modal",
                    });
                    setOpen(false);
                  }}
                  className="nb-btn w-full bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] py-3 px-4 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5"
                >
                  <span>{copy.ctaPrimary}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
                <button
                  type="button"
                  onClick={dismiss}
                  className="w-full text-center text-xs font-bold text-stone-400 hover:text-stone-700 py-1 cursor-pointer"
                >
                  {copy.ctaLater}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
