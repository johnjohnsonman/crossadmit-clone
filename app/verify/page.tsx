"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Mail,
  KeyRound,
  CheckCircle2,
  Building2,
  FilePlus2,
  CreditCard,
  Lock,
  LogOut,
  AlertCircle,
} from "lucide-react";
import { useApp } from "@/components/AppContext";

interface MatchedUniPreview {
  slug: string | null;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  color: string;
  country: string;
}

const SAMPLE_EMAILS = [
  { label: "서울대 (.ac.kr)", email: "applicant@snu.ac.kr" },
  { label: "연세대 (.ac.kr)", email: "student@yonsei.ac.kr" },
  { label: "Stanford (.edu)", email: "admit@stanford.edu" },
  { label: "Oxford (.ac.uk)", email: "scholar@ox.ac.uk" },
  { label: "도쿄대 (.ac.jp)", email: "student@u-tokyo.ac.jp" },
];

export default function VerifyUniversityPage() {
  const { verifiedUniversity, setVerifiedUniversity, clearVerifiedUniversity } = useApp();

  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [deliveryMode, setDeliveryMode] = useState<"email" | "preview" | null>(null);
  const [matchedUni, setMatchedUni] = useState<MatchedUniPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", email }),
      });
      const json = await res.json();
      if (!json.success) {
        setError(json.error || "인증 코드 발송에 실패했습니다.");
        return;
      }
      setMatchedUni(json.university || null);
      setDeliveryMode(json.deliveryMode || "preview");
      setDemoCode(json.demoCode || null);
      setStep(2);
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm", email, code }),
      });
      const json = await res.json();
      if (!json.success) {
        setError(json.error || "인증 코드 확인에 실패했습니다.");
        return;
      }
      setVerifiedUniversity({
        slug: json.universitySlug,
        name: json.universityName,
        shortName: json.shortName,
        domain: json.domain,
        token: json.token,
        verifiedAt: json.verifiedAt,
      });
      setCode("");
      setDemoCode(null);
      setStep(1);
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-4 py-8 sm:py-12 space-y-6">
      {/* Header Banner */}
      <section className="nb-box bg-[#FDE047] p-6 sm:p-8 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="bg-[#111111] text-[#A3E635] px-2.5 py-1 text-xs font-black inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>ACADEMIC EMAIL VERIFICATION</span>
          </span>
          <span className="bg-white border-2 border-[#111111] px-2.5 py-0.5 text-xs font-black">
            ZERO PII · 이메일 미저장 원칙
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
          학교 이메일(.ac.kr / .edu) 재학·합격 인증
        </h1>
        <p className="text-xs sm:text-sm font-semibold text-stone-800 leading-relaxed">
          전 세계 108개 주요 대학 및 공인 학술 도메인(.ac.kr, .edu, .ac.uk, .ac.jp, .edu.cn, .edu.sg, .ca 등)으로 소속을 인증하면, 복수합격 기록과 라운지 게시글에 <strong>인증 표본 배지(Verified)</strong>가 부여됩니다.
        </p>
      </section>

      {/* Already Verified State */}
      {verifiedUniversity ? (
        <section className="nb-box bg-white p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-[2.5px] border-[#111111] pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-[#A3E635] border-[2.5px] border-[#111111] flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-[#111111]" />
              </div>
              <div>
                <div className="text-xs font-black text-emerald-700">VERIFIED ACADEMIC MEMBER</div>
                <h2 className="text-xl font-black">
                  {verifiedUniversity.name} ({verifiedUniversity.shortName})
                </h2>
                <div className="text-xs font-bold text-stone-500">
                  인증 도메인: @{verifiedUniversity.domain} · 인증 일시:{" "}
                  {new Date(verifiedUniversity.verifiedAt).toLocaleDateString("ko-KR")}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={clearVerifiedUniversity}
              className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>인증 해제</span>
            </button>
          </div>

          <div className="bg-[#FEF9C3] border-2 border-[#111111] p-4 text-xs font-semibold text-stone-800 leading-relaxed">
            현재 브라우저 세션에 서명된 인증 토큰이 활성화되었습니다. 이제 복수합격 기록을 등록하시면{" "}
            <strong>인증 표본 필터(Verified Only)</strong> 통계에 우선 반영됩니다.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              href="/crossadmit/register"
              className="nb-btn bg-[#A3E635] p-3.5 text-xs font-black flex items-center justify-center gap-1.5"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>복수합격 기록하기</span>
            </Link>
            {verifiedUniversity.slug && (
              <Link
                href={`/univ/${verifiedUniversity.slug}`}
                className="nb-btn bg-[#FDE047] p-3.5 text-xs font-black flex items-center justify-center gap-1.5"
              >
                <Building2 className="w-4 h-4" />
                <span>{verifiedUniversity.shortName} 라운지 이동</span>
              </Link>
            )}
            <Link
              href="/card"
              className="nb-btn bg-white p-3.5 text-xs font-black flex items-center justify-center gap-1.5"
            >
              <CreditCard className="w-4 h-4" />
              <span>입시 기록 카드 발급</span>
            </Link>
          </div>
        </section>
      ) : (
        <section className="nb-box bg-white p-6 sm:p-8 space-y-5">
          {/* Step Indicator */}
          <div className="flex items-center gap-2 text-xs font-black">
            <span
              className={`px-2.5 py-1 border-2 border-[#111111] ${
                step === 1 ? "bg-[#111111] text-[#FDE047]" : "bg-[#A3E635] text-[#111111]"
              }`}
            >
              STEP 1 · 학교 이메일 입력
            </span>
            <span className="text-stone-400">→</span>
            <span
              className={`px-2.5 py-1 border-2 border-[#111111] ${
                step === 2 ? "bg-[#111111] text-[#FDE047]" : "bg-stone-100 text-stone-500"
              }`}
            >
              STEP 2 · 6자리 코드 확인
            </span>
          </div>

          {error && (
            <div className="border-2 border-[#111111] bg-red-50 text-red-800 px-4 py-3 text-xs font-bold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleRequestCode} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-black block">학교 공식 이메일 주소</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@snu.ac.kr 또는 student@stanford.edu"
                    className="w-full border-[2.5px] border-[#111111] pl-10 pr-4 py-3 text-sm font-bold focus:outline-none focus:bg-[#FEF9C3]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-black text-stone-500">
                  지원되는 학교 이메일 예시
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_EMAILS.map((s) => (
                    <button
                      key={s.email}
                      type="button"
                      onClick={() => {
                        setEmail(s.email);
                        setError("");
                      }}
                      className="border-2 border-[#111111] bg-[#FFFBEB] hover:bg-[#FEF9C3] px-2.5 py-1 text-xs font-bold cursor-pointer"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="nb-btn bg-[#111111] text-[#FDE047] w-full py-3.5 text-sm font-black cursor-pointer disabled:opacity-60"
              >
                {loading ? "도메인 확인 및 코드 생성 중..." : "6자리 인증 코드 받기 →"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleConfirmCode} className="space-y-4">
              {matchedUni && (
                <div className="border-[2.5px] border-[#111111] bg-[#FFFBEB] p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-black text-stone-500">인식된 소속 대학</div>
                    <div className="text-base font-black">
                      {matchedUni.name.ko} ({matchedUni.shortName})
                    </div>
                    <div className="text-xs font-bold text-stone-600">{email}</div>
                  </div>
                  <span
                    className="px-3 py-1.5 border-2 border-[#111111] text-white text-xs font-black"
                    style={{ backgroundColor: matchedUni.color }}
                  >
                    {matchedUni.shortName}
                  </span>
                </div>
              )}

              {deliveryMode === "preview" && demoCode && (
                <div className="border-[2.5px] border-[#111111] bg-[#A3E635]/40 p-4 space-y-1.5">
                  <div className="text-xs font-black text-[#111111]">
                    즉시 인증 코드 안내 (메일 발송 전 즉시 확인 가능)
                  </div>
                  <div className="text-xs font-bold text-stone-800 flex items-center justify-between flex-wrap gap-2">
                    <span>
                      발급된 6자리 인증 코드:{" "}
                      <strong className="bg-[#111111] text-[#FDE047] px-2 py-0.5 text-sm tracking-widest">
                        {demoCode}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setCode(demoCode)}
                      className="nb-btn bg-white px-2.5 py-1 text-xs font-black cursor-pointer"
                    >
                      코드 자동 입력
                    </button>
                  </div>
                </div>
              )}

              {deliveryMode === "email" && (
                <div className="border-2 border-[#111111] bg-[#FEF9C3] p-3 text-xs font-bold">
                  {email} 메일함으로 6자리 인증 코드를 발송했습니다. 스팸함도 함께 확인해 주세요.
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-black block">6자리 인증 코드 입력</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    inputMode="numeric"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="w-full border-[2.5px] border-[#111111] pl-10 pr-4 py-3 text-lg font-black tracking-[0.35em] focus:outline-none focus:bg-[#FEF9C3]"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setError("");
                  }}
                  className="nb-btn bg-white px-4 py-3 text-xs font-black cursor-pointer"
                >
                  ← 이메일 변경
                </button>
                <button
                  type="submit"
                  disabled={loading || code.length !== 6}
                  className="nb-btn bg-[#A3E635] text-[#111111] flex-1 py-3 text-sm font-black cursor-pointer disabled:opacity-60"
                >
                  {loading ? "확인 중..." : "인증 완료하기 ✓"}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Privacy Guarantee */}
      <section className="nb-box-sm bg-white p-5 flex items-start gap-3">
        <Lock className="w-5 h-5 text-[#111111] shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs">
          <div className="font-black">개인정보 비저장(Zero-PII) 보안 원칙</div>
          <p className="text-stone-600 font-semibold leading-relaxed">
            입력하신 이메일 주소는 일회용 해시 키로만 메모리에서 10분간 확인되며, 데이터베이스나 디스크에 원문 이메일이 절대 저장되지 않습니다. 인증 완료 후에는 소속 대학 도메인 정보와 서명 토큰만 보관됩니다.
          </p>
        </div>
      </section>
    </main>
  );
}
