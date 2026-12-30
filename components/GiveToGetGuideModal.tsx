"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, GraduationCap, Loader2, Unlock, X, Zap } from "lucide-react";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { PASS_PLANS } from "@/lib/premium";
import { trackGaEvent } from "@/lib/analytics";
import type { Lang } from "@/lib/types";

interface Props {
  sourcePath: string;
  leftSlug?: string;
  rightSlug?: string;
  leftLabel?: string;
  rightLabel?: string;
}

interface PopupCopy {
  title: string;
  freeTitle: string;
  freeSub: string;
  paidTitle: string;
  paidSub: string;
  closeLabel: string;
  pillLabel: string;
}

const COPY: Record<Lang, PopupCopy> = {
  ko: {
    title: "105,700+ 실측 합격 스펙 전체 보기",
    freeTitle: "내 등록 대학 입력하고 무료로 보기",
    freeSub: "로그인 없음 · 10초 익명 입력 → 7일 무료",
    paidTitle: "4,500원으로 3년 무제한 데이터 이용하기",
    paidSub: "1회 결제($4.5) · 자동결제 없음 · 바로 열림",
    closeLabel: "닫기",
    pillLabel: "🔓 무료 열기 · 4,500원 패스",
  },
  en: {
    title: "Unlock All 105,700+ Verified Admits",
    freeTitle: "Enter Your Enrolled College & View Free",
    freeSub: "No login · 10s anonymous → 7-day free access",
    paidTitle: "Get 3-Year Unlimited Data for $4.5",
    paidSub: "One-time payment · No auto-renewal · Instant",
    closeLabel: "Close",
    pillLabel: "🔓 Free Unlock · $4.5 Pass",
  },
  ja: {
    title: "105,700+件の実測合格データを全件解放",
    freeTitle: "進学先を入力して無料で見る",
    freeSub: "ログイン不要 · 10秒匿名入力 → 7日間無料",
    paidTitle: "$4.5で3年間データ無制限を使う",
    paidSub: "買い切り · 自動更新なし · 即時解放",
    closeLabel: "閉じる",
    pillLabel: "🔓 無料解放 · $4.5パス",
  },
  zh: {
    title: "解锁全部 105,700+ 真实录取数据",
    freeTitle: "输入我的入读大学 · 免费查看",
    freeSub: "免登录 · 10秒匿名提交 → 7天免费",
    paidTitle: "$4.5 享 3年无限查看全部数据",
    paidSub: "一次性买断 · 无自动续费 · 立即解锁",
    closeLabel: "关闭",
    pillLabel: "🔓 免费解锁 · $4.5通行证",
  },
  pt: {
    title: "Desbloqueie 105.700+ Dados Reais",
    freeTitle: "Informe sua Universidade e Veja Grátis",
    freeSub: "Sem login · 10s anônimo → 7 dias grátis",
    paidTitle: "3 Anos Ilimitados por $4.5",
    paidSub: "Pagamento único · Sem renovação · Imediato",
    closeLabel: "Fechar",
    pillLabel: "🔓 Ver Grátis · Passe $4.5",
  },
  vi: {
    title: "Mở Toàn Bộ 105.700+ Hồ Sơ Trúng Tuyển",
    freeTitle: "Nhập Trường Bạn Chọn & Xem Miễn Phí",
    freeSub: "Không đăng nhập · 10 giây ẩn danh → 7 ngày miễn phí",
    paidTitle: "Dùng Không Giới Hạn 3 Năm Chỉ $4.5",
    paidSub: "Trả 1 lần · Không tự gia hạn · Mở ngay",
    closeLabel: "Đóng",
    pillLabel: "🔓 Xem Miễn Phí · Gói $4.5",
  },
  es: {
    title: "Desbloquea 105.700+ Datos Reales",
    freeTitle: "Ingresa tu Universidad y Ver Gratis",
    freeSub: "Sin registro · 10s anónimo → 7 días gratis",
    paidTitle: "3 Años Ilimitados por $4.5",
    paidSub: "Pago único · Sin renovación · Al instante",
    closeLabel: "Cerrar",
    pillLabel: "🔓 Ver Gratis · Pase $4.5",
  },
  fr: {
    title: "Débloquez 105 700+ Dossiers Réels",
    freeTitle: "Saisir mon École et Voir Gratuitement",
    freeSub: "Sans compte · 10s anonyme → 7 jours gratuits",
    paidTitle: "3 Ans Illimités pour $4.5",
    paidSub: "Paiement unique · Sans abonnement · Immédiat",
    closeLabel: "Fermer",
    pillLabel: "🔓 Accès Gratuit · Pass $4.5",
  },
  de: {
    title: "Alle 105.700+ Echten Daten Freischalten",
    freeTitle: "Eigene Uni Eintragen & Gratis Ansehen",
    freeSub: "Ohne Login · 10s anonym → 7 Tage gratis",
    paidTitle: "3 Jahre Unbegrenzt für $4.5",
    paidSub: "Einmalzahlung · Kein Abo · Sofort frei",
    closeLabel: "Schließen",
    pillLabel: "🔓 Gratis · $4.5 Pass",
  },
  id: {
    title: "Buka Semua 105.700+ Data Penerimaan",
    freeTitle: "Isi Kampus Pilihanmu & Lihat Gratis",
    freeSub: "Tanpa login · 10 detik anonim → 7 hari gratis",
    paidTitle: "Akses 3 Tahun Tanpa Batas $4.5",
    paidSub: "Bayar 1x · Tanpa langganan · Langsung buka",
    closeLabel: "Tutup",
    pillLabel: "🔓 Gratis · Pass $4.5",
  },
  th: {
    title: "เปิดดูข้อมูลสอบติดจริงทั้งหมด 105,700+ รายการ",
    freeTitle: "กรอกมหาลัยที่เรียนจริงเพื่อดูฟรี",
    freeSub: "ไม่ต้องล็อกอิน · 10 วิ ไม่ระบุตัวตน → ฟรี 7 วัน",
    paidTitle: "ดูข้อมูลไม่จำกัด 3 ปี เพียง $4.5",
    paidSub: "จ่ายครั้งเดียว · ไม่ต่ออายุอัตโนมัติ · เปิดทันที",
    closeLabel: "ปิด",
    pillLabel: "🔓 ดูฟรี · พาส $4.5",
  },
  hi: {
    title: "105,700+ वास्तविक डेटा तुरंत खोलें",
    freeTitle: "अपना कॉलेज दर्ज करें और मुफ्त देखें",
    freeSub: "बिना लॉगिन · 10 सेकंड गुमनाम → 7 दिन मुफ्त",
    paidTitle: "$4.5 में 3 साल अनलिमिटेड डेटा पाएं",
    paidSub: "एक बार भुगतान · कोई ऑटो-रिन्यूअल नहीं",
    closeLabel: "बंद करें",
    pillLabel: "🔓 मुफ्त देखें · $4.5 पास",
  },
};

const DISMISS_KEY = "ca_g2g_guide_dismissed_at_v2";
const COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000;

export default function GiveToGetGuideModal({
  sourcePath,
  leftSlug,
  rightSlug,
}: Props) {
  const { lang } = useApp();
  const { unlocked, loading: entLoading, startCheckout } = usePassEntitlement();
  const copy = COPY[lang] || COPY.en;

  const [open, setOpen] = useState(false);
  const [pillVisible, setPillVisible] = useState(false);
  const [busyPay, setBusyPay] = useState(false);
  const [payErr, setPayErr] = useState<string | null>(null);

  const goParams = new URLSearchParams({ unlock: "1", returnTo: sourcePath, ref: "g2g_popup" });
  if (leftSlug) goParams.set("left", leftSlug);
  if (rightSlug) goParams.set("right", rightSlug);
  const goHref = `/go?${goParams.toString()}`;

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

    const timer = window.setTimeout(triggerOpen, 10000);
    const onScroll = () => {
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      if (docH > 260 && window.scrollY / docH >= 0.35) {
        triggerOpen();
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [entLoading, unlocked, sourcePath]);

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

  const handlePayClick = async () => {
    if (busyPay) return;
    setPayErr(null);
    setBusyPay(true);
    trackGaEvent("checkout_start", {
      source: "g2g_popup",
      tier: "season",
      price_usd: PASS_PLANS.season.priceUsd,
    });
    const res = await startCheckout("season", { returnPath: sourcePath || "/raw" });
    if (!res.ok) {
      setPayErr(res.error);
      setBusyPay(false);
    }
  };

  return (
    <>
      {pillVisible && !open && (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            trackGaEvent("g2g_guide_modal_open", { source_path: sourcePath, trigger: "pill" });
          }}
          className="fixed bottom-4 left-4 z-40 rounded-full border-2 border-[#18181B] bg-[#A3E635] hover:bg-[#BEF264] text-[#111111] shadow-[4px_4px_0_#18181B] px-4 py-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition hover:-translate-y-0.5 max-w-[calc(100vw-2rem)]"
        >
          <Unlock className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{copy.pillLabel}</span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={dismiss}
          role="dialog"
          aria-modal="true"
          aria-label={copy.title}
        >
          <div
            className="w-full max-w-md rounded-2xl border-[3px] border-[#18181B] bg-white shadow-[8px_8px_0_#18181B] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ultra-clean 1-line header */}
            <div className="bg-[#18181B] text-white px-5 py-4 flex items-center justify-between gap-3">
              <h2 className="text-base sm:text-lg font-black leading-snug">
                {copy.title}
              </h2>
              <button
                type="button"
                onClick={dismiss}
                aria-label={copy.closeLabel}
                className="rounded-lg bg-white/10 hover:bg-white/20 p-1.5 text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Clean 2-Choice Big CTA Buttons */}
            <div className="p-5 space-y-3">
              {payErr && (
                <div className="rounded-lg bg-red-50 border border-red-300 px-3 py-2 text-xs font-bold text-red-700">
                  {payErr}
                </div>
              )}

              {/* Option 1 (Primary — Data Collection): Submit Enrolled University & View Free */}
              <Link
                href={goHref}
                onClick={() => {
                  trackGaEvent("vs_submit_cta_click", {
                    source_path: sourcePath,
                    placement: "g2g_2choice_modal",
                  });
                  setOpen(false);
                }}
                className="block w-full rounded-xl border-[2.5px] border-[#18181B] bg-[#A3E635] hover:bg-[#BEF264] text-[#111111] shadow-[4px_4px_0_#18181B] active:translate-y-0.5 px-4 py-4 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm sm:text-base font-black">
                    <GraduationCap className="w-5 h-5 shrink-0" />
                    <span>{copy.freeTitle}</span>
                  </span>
                  <ArrowRight className="w-5 h-5 shrink-0" />
                </div>
                <p className="mt-1 pl-7 text-xs font-bold text-[#18181B]/80">
                  {copy.freeSub}
                </p>
              </Link>

              {/* Option 2 (Instant Paid): 3-Year Unlimited Pass */}
              <button
                type="button"
                disabled={busyPay}
                onClick={() => void handlePayClick()}
                className="block w-full text-left rounded-xl border-[2.5px] border-[#18181B] bg-[#18181B] hover:bg-stone-800 text-white shadow-[4px_4px_0_#FDE047] active:translate-y-0.5 px-4 py-4 transition cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm sm:text-base font-black text-[#FDE047]">
                    {busyPay ? (
                      <Loader2 className="w-5 h-5 shrink-0 animate-spin" />
                    ) : (
                      <Zap className="w-5 h-5 shrink-0" />
                    )}
                    <span>{copy.paidTitle}</span>
                  </span>
                  <ArrowRight className="w-5 h-5 shrink-0 text-[#FDE047]" />
                </div>
                <p className="mt-1 pl-7 text-xs font-bold text-stone-300">
                  {copy.paidSub}
                </p>
              </button>

              <button
                type="button"
                onClick={dismiss}
                className="w-full text-center text-xs font-bold text-stone-400 hover:text-stone-700 pt-1 cursor-pointer"
              >
                {copy.closeLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
