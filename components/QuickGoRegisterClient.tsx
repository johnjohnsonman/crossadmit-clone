"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Search,
  Share2,
  Sparkles,
  ArrowRight,
  Database,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { trackGaEvent } from "@/lib/analytics";
import AmazonContextualShelf from "@/components/AmazonContextualShelf";
import { pickText } from "@/lib/i18n";
import type { WorldRegion } from "@/lib/types";

interface QuickUni {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  country: string;
  region: WorldRegion;
  color: string;
}

interface LiveSplitPreview {
  pairSlug: string;
  leftName: string;
  rightName: string;
  leftPct: number;
  rightPct: number;
  totalAdmitted: number;
  leftColor: string;
  rightColor: string;
}

const KR_QUICK_SLUGS = [
  "snu",
  "yonsei",
  "korea",
  "kaist",
  "postech",
  "skku",
  "hanyang",
  "sogang",
  "cau",
  "khu",
  "hufs",
  "uos",
  "ewha",
  "konkuk",
  "dongguk",
  "hongik",
  "pnu",
  "knu",
];

const GLOBAL_QUICK_SLUGS = [
  "harvard",
  "stanford",
  "mit",
  "uc-berkeley",
  "ucla",
  "columbia",
  "upenn",
  "oxford",
  "cambridge",
  "utokyo",
  "nus",
  "utoronto",
];

export default function QuickGoRegisterClient() {
  const searchParams = useSearchParams();
  const { lang } = useApp();
  const [uiLang, setUiLang] = useState<"ko" | "en">(lang === "ko" ? "ko" : "en");

  useEffect(() => {
    const qLang = searchParams.get("lang");
    if (qLang === "en" || qLang === "ko") {
      setUiLang(qLang);
    } else if (lang === "ko") {
      setUiLang("ko");
    }
  }, [lang, searchParams]);

  const isKo = uiLang === "ko";

  const [universities, setUniversities] = useState<QuickUni[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [enrolledSlug, setEnrolledSlug] = useState<string>("");
  const [admissionYear, setAdmissionYear] = useState<number | null>(null);
  const [showSpecs, setShowSpecs] = useState(false);
  const [specTrack, setSpecTrack] = useState<"US" | "KR">("KR");
  const [admissionType, setAdmissionType] = useState("");
  const [majorText, setMajorText] = useState("");
  const [gpaText, setGpaText] = useState("");
  const [testScoreText, setTestScoreText] = useState("");
  const [apIbText, setApIbText] = useState("");
  const [scholarshipText, setScholarshipText] = useState("");
  const [ecText, setEcText] = useState("");
  const [reasonText, setReasonText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Post-submit state
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [submittedSummary, setSubmittedSummary] = useState<{
    enrolledName: string;
    enrolledNameEn: string;
    admittedNames: string[];
    pairSlug: string | null;
  } | null>(null);
  const [liveSplit, setLiveSplit] = useState<LiveSplitPreview | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/universities?mode=register")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data.success && Array.isArray(data.universities)) {
          const list: QuickUni[] = data.universities;
          setUniversities(list);

          const left = searchParams.get("left");
          const right = searchParams.get("right");
          if (left && right) {
            const l = list.find((u) => u.slug === left);
            const r = list.find((u) => u.slug === right);
            if (l && r) {
              setSelectedSlugs([l.slug, r.slug]);
              setEnrolledSlug(l.slug);
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, [searchParams]);

  const uniMap = useMemo(() => new Map(universities.map((u) => [u.slug, u])), [universities]);

  const selectedList = useMemo(
    () => selectedSlugs.map((s) => uniMap.get(s)).filter(Boolean) as QuickUni[],
    [selectedSlugs, uniMap]
  );

  const quickChips = useMemo(() => {
    const slugs = isKo ? KR_QUICK_SLUGS : GLOBAL_QUICK_SLUGS;
    return slugs.map((s) => uniMap.get(s)).filter(Boolean) as QuickUni[];
  }, [isKo, uniMap]);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return universities
      .filter(
        (u) =>
          u.name.ko.toLowerCase().includes(q) ||
          u.name.en.toLowerCase().includes(q) ||
          u.shortName.toLowerCase().includes(q) ||
          u.slug.toLowerCase().includes(q) ||
          u.country.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [search, universities]);

  const toggleUni = (u: QuickUni) => {
    setErrorMsg("");
    if (selectedSlugs.includes(u.slug)) {
      const next = selectedSlugs.filter((s) => s !== u.slug);
      setSelectedSlugs(next);
      if (enrolledSlug === u.slug) {
        setEnrolledSlug(next[0] || "");
      }
      return;
    }
    if (selectedSlugs.length >= 6) {
      setErrorMsg(isKo ? "최대 6개 대학까지 선택할 수 있습니다." : "You can select up to 6 universities.");
      return;
    }
    const next = [...selectedSlugs, u.slug];
    setSelectedSlugs(next);
    if (!enrolledSlug) setEnrolledSlug(u.slug);
  };

  const enrolledUniObj = enrolledSlug ? uniMap.get(enrolledSlug) : selectedList[0];

  useEffect(() => {
    if (!enrolledUniObj) return;
    setSpecTrack(enrolledUniObj.region === "KR" ? "KR" : "US");
  }, [enrolledUniObj?.slug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (selectedList.length < 1) {
      setErrorMsg(
        isKo
          ? "합격한 대학을 1개 이상 선택해 주세요."
          : "Please select at least 1 admitted university."
      );
      return;
    }

    if (!admissionYear) {
      setErrorMsg(
        isKo
          ? "입학 연도를 선택해 주세요 (필수)."
          : "Please select your admission year (required)."
      );
      return;
    }

    const enrolledUni = uniMap.get(enrolledSlug) || selectedList[0];
    setSubmitting(true);

    try {
      const admittedUniversities = selectedList.map((u) => u.name.ko);
      const admittedSlugs = selectedList.map((u) => u.slug);
      const cleanMajor = majorText.trim();
      const admittedMajors: Record<string, string> = {};
      if (cleanMajor) {
        admittedMajors[enrolledUni.name.ko] = cleanMajor;
      }

      const cleanGpa = gpaText.trim();
      const cleanTest = testScoreText.trim();
      const cleanApIb = apIbText.trim();
      const cleanScholarship = scholarshipText.trim();
      const cleanEc = ecText.trim();
      const specsPayload =
        cleanGpa || cleanTest || cleanApIb || cleanScholarship || cleanEc
          ? {
              ...(cleanGpa ? { gpa: cleanGpa } : {}),
              ...(cleanTest ? { testScore: cleanTest } : {}),
              ...(cleanApIb ? { apIb: cleanApIb } : {}),
              ...(cleanScholarship && cleanScholarship !== "없음" && cleanScholarship !== "None"
                ? { scholarship: cleanScholarship }
                : {}),
              ...(cleanEc ? { extracurriculars: cleanEc.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 5) } : {}),
            }
          : undefined;

      const res = await fetch("/api/crossadmit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admittedUniversities,
          registeredUniversity: enrolledUni.name.ko,
          admittedSlugs,
          registeredSlug: enrolledUni.slug,
          admittedMajors,
          registeredMajor: cleanMajor,
          reasonTags: [],
          quote: reasonText.trim(),
          verified: false,
          year: admissionYear,
          ...(admissionType.trim() ? { admissionType: admissionType.trim() } : {}),
          ...(specsPayload ? { specs: specsPayload } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.id) {
        setErrorMsg(json.error || (isKo ? "저장에 실패했습니다. 다시 시도해 주세요." : "Could not save. Please try again."));
        return;
      }

      const otherUni = selectedList.find((u) => u.slug !== enrolledUni.slug) || null;
      const pairSlug = otherUni ? `${enrolledUni.slug}-vs-${otherUni.slug}` : null;

      trackGaEvent("admission_submit_complete", {
        pair: pairSlug || enrolledUni.slug,
        admitted_count: selectedList.length,
        enrolled_slug: enrolledUni.slug,
      });

      setSubmittedId(json.id);
      setSubmittedSummary({
        enrolledName: pickText(enrolledUni.name, uiLang),
        enrolledNameEn: enrolledUni.name.en,
        admittedNames: selectedList.map((u) => pickText(u.name, uiLang)),
        pairSlug,
      });

      // Immediately fetch live VS split when 2+ schools were entered
      if (otherUni) {
        fetch(`/api/vs?left=${encodeURIComponent(enrolledUni.slug)}&right=${encodeURIComponent(otherUni.slug)}`)
          .then((r) => r.json())
          .then((vs) => {
            if (vs?.success && vs?.stats) {
              setLiveSplit({
                pairSlug: vs.pairSlug || pairSlug || `${enrolledUni.slug}-vs-${otherUni.slug}`,
                leftName: pickText(vs.left.name, uiLang),
                rightName: pickText(vs.right.name, uiLang),
                leftPct: vs.stats.leftPct,
                rightPct: vs.stats.rightPct,
                totalAdmitted: vs.stats.totalAdmitted,
                leftColor: vs.left.color || "#18181B",
                rightColor: vs.right.color || "#52525B",
              });
            }
          })
          .catch(() => {});
      }
    } catch {
      setErrorMsg(isKo ? "네트워크 오류가 발생했습니다. 다시 시도해 주세요." : "Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${typeof window !== "undefined" ? window.location.origin : "https://www.crossadmit.com"}/go`;
    const msg = liveSplit
      ? isKo
        ? `[2027 입시 실시간 선택률] ${liveSplit.leftName} ${liveSplit.leftPct.toFixed(1)}% vs ${liveSplit.rightName} ${liveSplit.rightPct.toFixed(1)}% — 나도 로그인 없이 10초 등록하기: ${shareUrl}`
        : `[CrossAdmit Live Split] ${liveSplit.leftName} ${liveSplit.leftPct.toFixed(1)}% vs ${liveSplit.rightName} ${liveSplit.rightPct.toFixed(1)}% — Add your 10s choice (no login): ${shareUrl}`
      : isKo
        ? `2027 입시 최종 등록 대학, 로그인 없이 10초 만에 익명 기록하고 실시간 통계 보기 → ${shareUrl}`
        : `Add your admitted & enrolled university in 10 seconds (no login) and see live CrossAdmit stats → ${shareUrl}`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const resetForm = () => {
    setSubmittedId(null);
    setSubmittedSummary(null);
    setLiveSplit(null);
    setSelectedSlugs([]);
    setEnrolledSlug("");
    setMajorText("");
    setReasonText("");
    setSearch("");
    setErrorMsg("");
  };

  return (
    <main className="max-w-xl mx-auto px-4 py-5 sm:py-8 space-y-5">
      {/* Compact Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 bg-[#111111] text-[#A3E635] px-2.5 py-1 text-[11px] font-black tracking-wide">
          <Sparkles className="w-3.5 h-3.5" />
          {isKo ? "2027 입시 시즌 · 로그인 없음 · 100% 익명" : "2027 ADMISSIONS · NO LOGIN · ANONYMOUS"}
        </span>
        <button
          type="button"
          onClick={() => setUiLang(isKo ? "en" : "ko")}
          className="border-2 border-[#111111] bg-white px-2.5 py-1 text-[11px] font-black cursor-pointer hover:bg-[#FDE047]"
        >
          {isKo ? "EN" : "한국어"}
        </button>
      </div>

      {/* Hero Header */}
      <header className="nb-box bg-[#FDE047] p-5 sm:p-6 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight text-[#111111]">
          {isKo
            ? "합격 축하합니다! 최종 등록 학교를 10초 만에 남겨주세요"
            : "Congrats! Share your admitted & enrolled school in 10s"}
        </h1>
        <p className="text-xs sm:text-sm font-bold text-[#111111]/80 leading-relaxed">
          {isKo
            ? "회원가입·로그인 없이 합격한 학교와 최종 등록 학교만 탭하면 실시간 대학 선택 통계에 바로 반영됩니다."
            : "No sign-up needed. Tap your admitted universities and final enrolled choice to update live CrossAdmit data instantly."}
        </p>
      </header>

      {submittedId && submittedSummary ? (
        /* ── SUCCESS & INSTANT LIVE SPLIT PAYOFF ── */
        <section className="nb-box bg-white p-6 space-y-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-xl font-black text-[#111111]">
                {isKo ? "등록 완료! 실시간 통계에 반영됐어요" : "Recorded! Live stats updated"}
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-stone-600 mt-1">
                {isKo
                  ? `최종 등록: ${submittedSummary.enrolledName} (합격: ${submittedSummary.admittedNames.join(", ")})`
                  : `Enrolled: ${submittedSummary.enrolledName} (Admitted: ${submittedSummary.admittedNames.join(", ")})`}
              </p>
            </div>
          </div>

          {liveSplit && (
            <div className="bg-[#FAFAF9] border-2 border-[#111111] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-black">
                <span>{isKo ? "방금 참여한 조합 실시간 선택률" : "Live Head-to-Head Split"}</span>
                <span className="text-stone-500">n={liveSplit.totalAdmitted.toLocaleString()}</span>
              </div>
              <div className="h-10 rounded-lg border-2 border-[#111111] bg-stone-100 flex text-xs font-black overflow-hidden">
                <div
                  className="flex items-center pl-3 text-white truncate"
                  style={{ width: `${liveSplit.leftPct}%`, backgroundColor: liveSplit.leftColor }}
                >
                  {liveSplit.leftName} {liveSplit.leftPct.toFixed(1)}%
                </div>
                <div
                  className="flex items-center justify-end pr-3 text-white truncate"
                  style={{ width: `${liveSplit.rightPct}%`, backgroundColor: liveSplit.rightColor }}
                >
                  {liveSplit.rightPct.toFixed(1)}% {liveSplit.rightName}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {submittedSummary.pairSlug && (
              <Link
                href={`/vs/${encodeURIComponent(submittedSummary.pairSlug)}`}
                className="nb-btn bg-[#A3E635] text-[#111111] w-full py-3.5 px-4 text-sm font-black flex items-center justify-center gap-2"
              >
                <span>{isKo ? "이 조합 상세 VS 비교 & 후기 보기" : "View full VS comparison & reviews"}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
            <Link
              href={`/raw?sort=latest&submitted=${encodeURIComponent(submittedId)}`}
              className="nb-btn bg-[#111111] text-white w-full py-3.5 px-4 text-sm font-black flex items-center justify-center gap-2"
            >
              <Database className="w-4 h-4 text-[#FDE047]" />
              <span>{isKo ? "내 기록이 올라간 실시간 데이터 보기" : "See your record live in Raw Dataset"}</span>
            </Link>
            <button
              type="button"
              onClick={handleShare}
              className="nb-btn bg-[#FDE047] text-[#111111] w-full py-3 px-4 text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              <span>
                {copied
                  ? isKo
                    ? "공유 문구+링크 복사 완료!"
                    : "Copied share message & link!"
                  : isKo
                    ? "입시 친구에게 링크 공유하기"
                    : "Share with admitted friends"}
              </span>
            </button>
          </div>

          <AmazonContextualShelf
            mode="congrats"
            sourcePath="/crossadmit/register"
            uniNameEn={submittedSummary.enrolledNameEn}
            uniLabel={submittedSummary.enrolledName}
          />

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-stone-500 underline underline-offset-4 hover:text-[#111111] cursor-pointer"
            >
              {isKo ? "다른 결과 하나 더 등록하기" : "Submit another result"}
            </button>
          </div>
        </section>
      ) : (
        /* ── SINGLE-SCREEN 10-SECOND FORM ── */
        <form onSubmit={handleSubmit} className="nb-box bg-white p-5 sm:p-6 space-y-6">
          {errorMsg && (
            <div className="bg-[#FF4D8D] text-white px-4 py-2.5 text-xs font-black border-2 border-[#111111]">
              {errorMsg}
            </div>
          )}

          {/* 1. Admitted Universities */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base sm:text-lg font-black text-[#111111]">
                {isKo ? "1. 합격한 대학을 모두 골라주세요" : "1. Select universities you got into"}
              </h2>
              <span className="bg-[#A3E635] border-2 border-[#111111] px-2 py-0.5 text-[11px] font-black shrink-0">
                {selectedList.length} / 6
              </span>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isKo
                    ? "대학 이름 검색 (전 세계 1,142개 대학 지원 — 예: 연세대, KAIST, Stanford)"
                    : "Search 1,142+ universities (e.g. SNU, Stanford, MIT, Oxford)"
                }
                className="w-full border-2 border-[#111111] pl-10 pr-9 py-2.5 text-sm font-bold focus:outline-none focus:bg-[#FFFBEB]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-[#111111]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Search Dropdown Results */}
            {search.trim().length > 0 && (
              <div className="border-2 border-[#111111] bg-[#FAFAF9] p-2 max-h-48 overflow-y-auto space-y-1">
                {searchResults.length === 0 ? (
                  <p className="text-xs font-semibold text-stone-500 px-2 py-2">
                    {isKo ? "검색 결과가 없습니다. 영문명이나 줄임말로 검색해 보세요." : "No matches found."}
                  </p>
                ) : (
                  searchResults.map((u) => {
                    const active = selectedSlugs.includes(u.slug);
                    return (
                      <button
                        key={u.slug}
                        type="button"
                        onClick={() => {
                          toggleUni(u);
                          setSearch("");
                        }}
                        className={`w-full text-left px-3 py-2 text-xs font-black flex items-center justify-between cursor-pointer ${
                          active ? "bg-[#111111] text-[#FDE047]" : "bg-white hover:bg-[#FFFBEB]"
                        }`}
                      >
                        <span className="truncate">
                          {pickText(u.name, uiLang)}{" "}
                          <span className="font-semibold opacity-70">({u.country})</span>
                        </span>
                        <span>{active ? "✓" : "+"}</span>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {/* Quick Tap Popular Chips */}
            {loadingList ? (
              <p className="text-xs font-semibold text-stone-400">
                {isKo ? "대학 목록 불러오는 중..." : "Loading universities..."}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {quickChips.map((u) => {
                  const active = selectedSlugs.includes(u.slug);
                  return (
                    <button
                      key={u.slug}
                      type="button"
                      onClick={() => toggleUni(u)}
                      className={`px-3 py-1.5 text-xs font-black border-2 border-[#111111] cursor-pointer transition-colors ${
                        active
                          ? "bg-[#111111] text-[#FDE047]"
                          : "bg-white text-[#111111] hover:bg-[#FFFBEB]"
                      }`}
                    >
                      {active ? "✓ " : ""}
                      {pickText(u.name, uiLang)}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Selected Pills */}
            {selectedList.length > 0 && (
              <div className="bg-[#FFFBEB] border-2 border-dashed border-[#111111] p-3 flex flex-wrap gap-1.5">
                {selectedList.map((u) => (
                  <span
                    key={u.slug}
                    className="inline-flex items-center gap-1.5 bg-white border-2 border-[#111111] px-2.5 py-1 text-xs font-black"
                  >
                    {pickText(u.name, uiLang)}
                    <button
                      type="button"
                      onClick={() => toggleUni(u)}
                      className="text-stone-500 hover:text-[#111111] cursor-pointer"
                      aria-label="Remove"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 2. Final Enrolled School */}
          <div className="space-y-2.5 border-t-2 border-stone-200 pt-5">
            <h2 className="text-base sm:text-lg font-black text-[#111111]">
              {isKo ? "2. 최종 등록(선택)한 학교를 탭하세요" : "2. Tap the school you enrolled in"}
            </h2>
            {selectedList.length === 0 ? (
              <p className="text-xs font-semibold text-stone-500">
                {isKo
                  ? "위에서 합격한 대학을 먼저 선택하면 여기에 버튼이 나타납니다."
                  : "Pick your admitted school(s) above first."}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {selectedList.map((u) => {
                  const chosen = enrolledSlug === u.slug;
                  return (
                    <button
                      key={u.slug}
                      type="button"
                      onClick={() => setEnrolledSlug(u.slug)}
                      className={`p-3.5 text-left border-2 border-[#111111] flex items-center justify-between gap-2 cursor-pointer transition-all ${
                        chosen
                          ? "bg-[#A3E635] text-[#111111] shadow-[3px_3px_0px_#111111]"
                          : "bg-white text-[#111111] hover:bg-stone-50"
                      }`}
                    >
                      <span className="text-sm font-black truncate">{pickText(u.name, uiLang)}</span>
                      <span className="text-xs font-black shrink-0">
                        {chosen ? (isKo ? "✓ 최종 등록" : "✓ Enrolled") : isKo ? "선택" : "Pick"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. REQUIRED Admission Year */}
          <div className="space-y-2.5 border-t-2 border-stone-200 pt-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-black text-[#111111]">
                {isKo ? "3. 입학 연도를 선택하세요" : "3. Admission year"}
              </h2>
              <span className="bg-[#111111] text-[#FDE047] px-2 py-0.5 text-[10px] font-black shrink-0">
                {isKo ? "필수" : "REQUIRED"}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[2027, 2026, 2025, 2024, 2023, 2022].map((yr) => {
                const active = admissionYear === yr;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      setAdmissionYear(yr);
                      setErrorMsg("");
                    }}
                    className={`px-3.5 py-2 text-xs font-black tabular border-2 border-[#111111] cursor-pointer transition-all ${
                      active
                        ? "bg-[#111111] text-[#FDE047] shadow-[2px_2px_0px_#A3E635]"
                        : "bg-white text-[#111111] hover:bg-[#FFFBEB]"
                    }`}
                  >
                    {yr === 2022 ? (isKo ? "2022 이전" : "2022-") : `${yr}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Optional Collapsible Specs & Details */}
          <div className="border-t-2 border-stone-200 pt-4 space-y-3">
            <button
              type="button"
              onClick={() => setShowSpecs((v) => !v)}
              className="w-full flex items-center justify-between gap-2 rounded-xl border-2 border-dashed border-stone-400 hover:border-[#111111] bg-[#FAFAF9] hover:bg-[#FEFCE8] px-4 py-3 text-left cursor-pointer transition"
            >
              <div>
                <div className="text-sm font-black text-[#111111]">
                  {isKo ? "+ 상세 스펙 · 전공 · 이유 입력 (선택)" : "+ Add major, specs & reason (optional)"}
                </div>
                <div className="text-[11px] font-semibold text-stone-500">
                  {isKo
                    ? "비워두고 바로 등록해도 됩니다. 입력하면 로우데이터에 정량 스펙이 함께 반영됩니다."
                    : "Skip to finish in 10s, or add quantified stats for the raw dataset."}
                </div>
              </div>
              {showSpecs ? (
                <ChevronUp className="w-4 h-4 text-[#111111] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#111111] shrink-0" />
              )}
            </button>

            {showSpecs && (
              <div className="rounded-xl border-2 border-[#111111] bg-[#FAFAF9] p-4 space-y-4">
                {/* US vs KR track toggle */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["KR", "US"] as const).map((trk) => (
                    <button
                      key={trk}
                      type="button"
                      onClick={() => {
                        setSpecTrack(trk);
                        setAdmissionType("");
                      }}
                      className={`px-3 py-1.5 text-xs font-black border-2 border-[#111111] cursor-pointer transition ${
                        specTrack === trk
                          ? "bg-[#111111] text-[#FDE047]"
                          : "bg-white text-stone-700 hover:bg-stone-100"
                      }`}
                    >
                      {trk === "KR"
                        ? isKo
                          ? "🇰🇷 한국 입시 (내신·수능)"
                          : "🇰🇷 Korea (GPA·CSAT)"
                        : isKo
                          ? "🇺🇸 미국·해외 (GPA·SAT·AP)"
                          : "🇺🇸 US / Global (GPA·SAT)"}
                    </button>
                  ))}
                </div>

                {/* Admission Round Chips */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-black text-stone-600">
                    {isKo ? "전형 구분" : "Admission Round"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(specTrack === "US"
                      ? ["ED", "EA", "REA", "RD", "Transfer"]
                      : ["학종", "교과", "논술", "정시", "특기자", "편입"]
                    ).map((round) => {
                      const active = admissionType === round;
                      return (
                        <button
                          key={round}
                          type="button"
                          onClick={() => setAdmissionType(active ? "" : round)}
                          className={`px-2.5 py-1 text-xs font-bold border border-[#111111] cursor-pointer ${
                            active ? "bg-[#A3E635] text-[#111111] font-black" : "bg-white text-stone-700 hover:bg-[#FFFBEB]"
                          }`}
                        >
                          {round}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Major */}
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-stone-600">
                    {isKo ? "최종 등록 전공 / 학과" : "Major / Department"}
                  </label>
                  <input
                    type="text"
                    value={majorText}
                    onChange={(e) => setMajorText(e.target.value.slice(0, 60))}
                    placeholder={
                      specTrack === "US"
                        ? "e.g. Computer Science, Economics, Bio"
                        : isKo
                          ? "예: 컴퓨터공학부, 경영학과, 의예과"
                          : "e.g. Computer Science, Medicine"
                    }
                    className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3 py-2 text-sm font-semibold focus:outline-none"
                  />
                </div>

                {/* Quantified Spec Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-black text-stone-600">
                      {specTrack === "US" ? "GPA (4.0 만점)" : isKo ? "내신 등급 (1.0~9.0)" : "GPA (1.0–9.0)"}
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={gpaText}
                      onChange={(e) => setGpaText(e.target.value.slice(0, 20))}
                      placeholder={specTrack === "US" ? "예: 3.95" : "예: 1.25"}
                      className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3 py-2 text-sm font-semibold tabular focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-black text-stone-600">
                      {specTrack === "US" ? "SAT / ACT 점수" : isKo ? "수능 등급 / 백분위" : "CSAT / Test Score"}
                    </label>
                    <input
                      type="text"
                      value={testScoreText}
                      onChange={(e) => setTestScoreText(e.target.value.slice(0, 40))}
                      placeholder={specTrack === "US" ? "예: SAT 1550 / ACT 35" : "예: 국1 수1 영1 과1"}
                      className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3 py-2 text-sm font-semibold tabular focus:outline-none"
                    />
                  </div>
                  {specTrack === "US" && (
                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-[11px] font-black text-stone-600">AP / IB</label>
                      <input
                        type="text"
                        value={apIbText}
                        onChange={(e) => setApIbText(e.target.value.slice(0, 40))}
                        placeholder="예: AP 10과목 (5점 8개) / IB 42"
                        className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3 py-2 text-sm font-semibold focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {/* Scholarship Chips */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-black text-stone-600">
                    {isKo ? "장학금 여부" : "Scholarship"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(isKo ? ["없음", "전액", "반액", "일부"] : ["None", "Full", "Half", "Partial"]).map((sc) => {
                      const active = scholarshipText === sc;
                      return (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => setScholarshipText(active ? "" : sc)}
                          className={`px-2.5 py-1 text-xs font-bold border border-[#111111] cursor-pointer ${
                            active ? "bg-[#FDE047] text-[#111111] font-black" : "bg-white text-stone-700 hover:bg-stone-100"
                          }`}
                        >
                          {sc}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* EC & Reason */}
                <div className="space-y-2">
                  <input
                    type="text"
                    value={ecText}
                    onChange={(e) => setEcText(e.target.value.slice(0, 120))}
                    placeholder={
                      isKo ? "주요 비교과/수상 (쉼표로 구분, 선택)" : "Key ECs / awards (comma-separated, optional)"
                    }
                    className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3 py-2 text-sm font-semibold focus:outline-none"
                  />
                  <input
                    type="text"
                    value={reasonText}
                    onChange={(e) => setReasonText(e.target.value.slice(0, 140))}
                    placeholder={
                      isKo ? "한 줄 선택 이유 (예: 장학금, 통학 거리, 진로)" : "One-line reason (e.g. aid, location, program)"
                    }
                    className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3 py-2 text-sm font-semibold focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Big Primary Submit */}
          <button
            type="submit"
            disabled={submitting || selectedList.length === 0 || !admissionYear}
            className="nb-btn bg-[#111111] text-[#FDE047] hover:bg-[#27272A] disabled:opacity-40 w-full py-4 px-5 text-base font-black flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>
              {submitting
                ? isKo
                  ? "실시간 통계 반영 중..."
                  : "Saving to live stats..."
                : isKo
                  ? "로그인 없이 10초 등록 완료 →"
                  : "Submit anonymously (no login) →"}
            </span>
          </button>

          <p className="text-[11px] font-semibold text-stone-500 text-center">
            {isKo
              ? "개인정보·이메일·전화번호를 묻지 않습니다. 복수합격은 VS 통계에, 단수합격은 최신 합격 DB에 자동 반영됩니다."
              : "Zero personal info collected. Multi-admits update live VS splits instantly."}
          </p>
        </form>
      )}
    </main>
  );
}
