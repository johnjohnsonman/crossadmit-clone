"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, ArrowRight, AlertCircle } from "lucide-react";
import { PASS_STORAGE_KEY } from "@/lib/premium";
import { useApp } from "@/components/AppContext";

function PremiumSuccessInner() {
  const { lang } = useApp();
  const isKo = lang === "ko";
  const searchParams = useSearchParams();
  const checkoutId = searchParams.get("checkout_id") || "";
  const nextPath = searchParams.get("next") || "/raw";

  const [status, setStatus] = useState<"verifying" | "success" | "pending">("verifying");
  const [tierLabel, setTierLabel] = useState<string>(isKo ? "3년 패스" : "3-Year Pass");
  const [message, setMessage] = useState<string>("");

  useEffect(() => {
    if (!checkoutId) {
      setStatus("pending");
      setMessage(
        isKo
          ? "결제 확인 ID가 전달되지 않았습니다. 결제하신 이메일로 /premium에서 복원할 수 있습니다."
          : "No checkout ID was provided. You can restore your pass anytime on /premium using your checkout email."
      );
      return;
    }

    let cancelled = false;
    const verify = async (attempt = 1) => {
      try {
        const res = await fetch("/api/entitlement", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ checkoutId }),
        });
        const json = await res.json();
        if (cancelled) return;
        if (json.success && json.unlocked) {
          setTierLabel(
            json.tier === "pro"
              ? isKo
                ? "Pro 평생 패스"
                : "Pro Lifetime Pass"
              : isKo
              ? "3년 패스"
              : "3-Year Pass"
          );
          try {
            window.localStorage.setItem(PASS_STORAGE_KEY, JSON.stringify(json));
          } catch {
            // ignore
          }
          setStatus("success");
          return;
        }
        if (attempt < 4) {
          setTimeout(() => void verify(attempt + 1), 1500);
        } else {
          setStatus("pending");
          setMessage(
            json.error ||
              (isKo
                ? "결제 확인이 잠시 지연되고 있습니다. 잠시 후 /premium 페이지에서 결제 이메일로 즉시 복원하실 수 있습니다."
                : "Payment verification is taking a moment. You can restore access anytime on /premium using your email.")
          );
        }
      } catch {
        if (!cancelled) {
          setStatus("pending");
          setMessage(
            isKo
              ? "일시적인 네트워크 오류입니다. 새로고침하시거나 /premium에서 이메일로 복원해 주세요."
              : "Temporary network error. Please refresh or restore your pass via email on /premium."
          );
        }
      }
    };

    void verify(1);
    return () => {
      cancelled = true;
    };
  }, [checkoutId, isKo]);

  return (
    <main className="max-w-xl mx-auto px-4 py-16">
      <div className="nb-box bg-white p-8 text-center space-y-5">
        {status === "verifying" && (
          <>
            <Loader2 className="w-10 h-10 animate-spin mx-auto text-[#FDE047]" />
            <h1 className="text-xl font-black">
              {isKo ? "결제 내역을 확인하고 권한을 열고 있습니다..." : "Verifying payment and unlocking access..."}
            </h1>
            <p className="text-xs text-stone-500 font-semibold">
              {isKo ? "잠시만 기다려 주세요 (보통 1~3초 소요)." : "Please wait a moment (usually 1–3 seconds)."}
            </p>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-500" />
            <div className="space-y-1">
              <span className="inline-block rounded-md bg-[#A3E635] text-[#111111] px-2.5 py-0.5 text-xs font-black">
                UNLOCKED · {tierLabel}
              </span>
              <h1 className="text-2xl font-black text-[#111111] pt-1">
                {isKo ? "CrossAdmit 패스 활성화 완료!" : "CrossAdmit Pass Activated!"}
              </h1>
            </div>
            <p className="text-sm font-medium text-stone-600">
              {isKo
                ? "이제 101,800+건 전체 합격·복수합격 로우 데이터와 3~6개 대학 동시 비교, CSV·JSON 내보내기를 제한 없이 이용하실 수 있습니다."
                : "You now have full access to 101,800+ verified admissions & cross-admit records, 3–6 school multi-compare, and CSV/JSON exports."}
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-2.5">
              <Link
                href={nextPath.startsWith("/") ? nextPath : "/raw"}
                className="nb-btn bg-[#18181B] text-[#FDE047] px-6 py-3 text-sm font-black inline-flex items-center gap-1.5"
              >
                <span>{isKo ? "전체 로우 데이터 바로 보기" : "Explore Full Raw Dataset"}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/vs"
                className="nb-btn bg-white px-5 py-3 text-sm font-black"
              >
                {isKo ? "대학 비교 (VS)" : "Compare Universities (VS)"}
              </Link>
            </div>
          </>
        )}

        {status === "pending" && (
          <>
            <AlertCircle className="w-10 h-10 mx-auto text-amber-500" />
            <h1 className="text-xl font-black">
              {isKo ? "결제 확인 대기 중" : "Verification Pending"}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-stone-600 leading-relaxed">
              {message}
            </p>
            <Link
              href="/premium"
              className="nb-btn inline-flex items-center gap-1.5 bg-[#FDE047] text-[#111111] px-5 py-2.5 text-xs font-black"
            >
              <span>{isKo ? "이메일로 패스 복원하기 →" : "Restore Pass via Email →"}</span>
            </Link>
          </>
        )}
      </div>
    </main>
  );
}

export default function PremiumSuccessPage() {
  return (
    <Suspense
      fallback={
        <main className="max-w-xl mx-auto px-4 py-16">
          <div className="nb-box bg-white p-8 text-center text-sm font-black">
            Verifying payment...
          </div>
        </main>
      }
    >
      <PremiumSuccessInner />
    </Suspense>
  );
}
