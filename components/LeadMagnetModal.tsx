"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X, FileDown, CheckCircle2, Sparkles, ArrowRight } from "lucide-react";
import { useApp } from "./AppContext";
import { getUi12 } from "@/lib/locales12";

interface LeadMagnetModalProps {
  sourcePath: string;
}

const DISMISS_KEY = "ca_lead_magnet_dismissed_v1";

export default function LeadMagnetModal({ sourcePath }: LeadMagnetModalProps) {
  const { lang } = useApp();
  const isKo = lang === "ko";
  const ui = getUi12(lang);
  const [open, setOpen] = useState(false);
  const [pillVisible, setPillVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [targetUni, setTargetUni] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(DISMISS_KEY) === "1") {
        setPillVisible(true);
        return;
      }
    } catch {
      // ignore
    }
    const timer = window.setTimeout(() => {
      setPillVisible(true);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, []);

  const handleClose = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      setErr(isKo ? "올바른 이메일 주소를 입력해 주세요." : "Please enter a valid email address.");
      return;
    }
    setErr(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/guides/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          need: "checklist_lead_magnet",
          intake: "2026-2027",
          contact: email.trim(),
          targetUni: targetUni.trim() || "Top Target Universities",
          lang,
          sourcePath,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErr(json.error || (isKo ? "잠시 후 다시 시도해 주세요." : "Please try again."));
        return;
      }
      setDone(true);
      try {
        window.localStorage.setItem(DISMISS_KEY, "1");
      } catch {
        // ignore
      }
    } catch {
      setErr(ui.common.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Non-intrusive bottom-right floating pill */}
      {pillVisible && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-4 right-4 z-40 rounded-full border-2 border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] shadow-[4px_4px_0_#18181B] px-4 py-2.5 text-xs font-black inline-flex items-center gap-2 cursor-pointer transition hover:-translate-y-0.5"
        >
          <FileDown className="w-4 h-4" />
          <span>
            {isKo ? "2026 합격선 · 유학 스타터킷 PDF 무료" : "Free 2026 Admissions & Korea PDF Kit"}
          </span>
        </button>
      )}

      {/* Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={handleClose}
        >
          <div
            className="w-full max-w-md rounded-2xl border-2 border-[#18181B] bg-white shadow-[8px_8px_0_#18181B] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#18181B] text-white px-5 py-4 flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-black text-[#FDE047]">
                <Sparkles className="w-4 h-4" />
                <span>{isKo ? "무료 입시 · 유학 리포트 받기" : "FREE ADMISSIONS STARTER KIT"}</span>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close"
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              {done ? (
                <div className="space-y-4 text-center py-2">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <div className="space-y-1">
                    <h3 className="text-lg font-black text-[#111111]">
                      {isKo ? "스타터킷 다운로드가 준비되었습니다!" : "Your Starter Kit is Ready!"}
                    </h3>
                    <p className="text-xs font-medium text-stone-600">
                      {isKo
                        ? "아래 버튼에서 PDF를 즉시 저장하세요. 83,577건 전체 합격자 로우 데이터는 CrossAdmit Pass로 한 번에 열람할 수 있습니다."
                        : "Download your PDF kit below. Unlock all 83,577+ verified admission records & CSV exports anytime with CrossAdmit Pass."}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <a
                      href="/resources/Study-in-Korea-2026-Starter-Kit.pdf"
                      download
                      className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2.5 text-xs font-black inline-flex items-center justify-center gap-1.5"
                    >
                      <FileDown className="w-4 h-4" />
                      <span>{isKo ? "2026 스타터킷 PDF 즉시 다운로드" : "Download 2026 Starter Kit PDF"}</span>
                    </a>
                    <Link
                      href="/premium"
                      onClick={handleClose}
                      className="nb-btn bg-[#A3E635] text-[#111111] px-4 py-2.5 text-xs font-black inline-flex items-center justify-center gap-1.5"
                    >
                      <span>{isKo ? "크로스어드밋 시즌 패스 보기 (4,500원)" : "Explore CrossAdmit Season Pass ($4.5)"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div className="space-y-1">
                    <h3 className="text-lg font-black text-[#111111] leading-snug">
                      {isKo
                        ? "2026 실측 합격 요약 & 한국 유학 스타터킷 PDF"
                        : "Get the 2026 Admissions & Study-in-Korea PDF Kit"}
                    </h3>
                    <p className="text-xs font-medium text-stone-600 leading-relaxed">
                      {isKo
                        ? "SKY·의치한약수·해외 명문대 동시합격 요약과 GKS·비자·생활비 D-Day 체크리스트 PDF를 이메일로 무료 제공해 드립니다."
                        : "Includes dual-admit benchmarks, GKS scholarship timelines, D-2/D-4 visa steps, and 1-year budget templates."}
                    </p>
                  </div>

                  {err && (
                    <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                      {err}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={isKo ? "이메일 주소 (예: you@gmail.com)" : "Your email (e.g. you@gmail.com)"}
                      className="w-full rounded-xl border-2 border-[#18181B] px-3.5 py-2.5 text-sm font-bold outline-none"
                    />
                    <input
                      type="text"
                      value={targetUni}
                      onChange={(e) => setTargetUni(e.target.value)}
                      placeholder={
                        isKo ? "목표 대학/전공 (선택, 예: 연세대 경영 / 의대)" : "Target university / major (optional)"
                      }
                      className="w-full rounded-xl border border-stone-300 focus:border-[#18181B] px-3.5 py-2 text-xs font-bold outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full nb-btn bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] py-3 text-xs sm:text-sm font-black cursor-pointer disabled:opacity-60"
                  >
                    {submitting
                      ? isKo
                        ? "준비 중..."
                        : "Preparing PDF..."
                      : isKo
                      ? "무료 PDF 스타터킷 즉시 받기 →"
                      : "Unlock Free PDF Starter Kit →"}
                  </button>
                  <p className="text-[11px] text-center text-stone-400 font-semibold">
                    {isKo ? "스팸 없음 · 1클릭 수신 거부 가능" : "Zero spam · Unsubscribe anytime"}
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
