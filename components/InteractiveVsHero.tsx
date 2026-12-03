"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  BarChart3,
  FilePlus2,
  Building2,
  Database,
  ChevronDown,
  ChevronUp,
  BadgeCheck,
  ExternalLink,
} from "lucide-react";
import { useApp } from "./AppContext";
import { formatUniversityName, formatShortLabel } from "@/lib/i18n";
import UniversityEmblem from "./UniversityEmblem";
import UniversityAutocomplete, { type AutocompleteUniversity } from "./UniversityAutocomplete";
import type { Lang, LocalizedText, WorldRegion } from "@/lib/types";

interface VsStatsResult {
  leftPct: number;
  rightPct: number;
  choseLeft: number;
  choseRight: number;
  totalAdmitted: number;
  ciMargin: string;
  dataSource: "curated" | "direct" | "estimated";
  matchedComparisonId: string | null;
}

interface RawPairRow {
  id: string;
  detailHref?: string;
  year?: number | null;
  admissionType?: string;
  registeredUniversity: string;
  registeredNameLocalized?: LocalizedText;
  registeredRegion?: WorldRegion;
  registeredLogoUrl?: string;
  registeredSlug?: string;
  registeredMajor: string;
  admittedUniversities: string[];
  admittedDetails?: Array<{
    name: LocalizedText;
    displayName: string;
    shortName: string;
    slug?: string;
    region?: WorldRegion;
    logoUrl?: string;
  }>;
  review?: string;
  quote?: string;
  specs?: {
    gpa?: string;
    testScore?: string;
    extracurricular?: string;
    scholarship?: string;
  };
  verified?: boolean;
  date?: string;
  choiceSide?: "LEFT" | "RIGHT" | "OTHER";
}

const DEFAULT_PAIRS_BY_LANG: Record<Lang, [string, string]> = {
  ko: ["snu", "yonsei"],
  en: ["harvard", "stanford"],
  zh: ["tsinghua", "peking"],
  ja: ["utokyo", "kyoto"],
};

const QUICK_PRESETS: Array<{ label: string; left: string; right: string }> = [
  { label: "의대 vs 서울대", left: "med", right: "snu" },
  { label: "약대 vs 서울대", left: "pharm", right: "snu" },
  { label: "한의대 vs 서울대", left: "oriental", right: "snu" },
  { label: "서울대 vs 연세대", left: "snu", right: "yonsei" },
  { label: "연세대 vs 고려대", left: "yonsei", right: "korea" },
  { label: "KAIST vs 서울대", left: "kaist", right: "snu" },
  { label: "Harvard vs Stanford", left: "harvard", right: "stanford" },
  { label: "UC Berkeley vs UCLA", left: "uc-berkeley", right: "ucla" },
];

export default function InteractiveVsHero({
  universities,
}: {
  universities: AutocompleteUniversity[];
}) {
  const { lang, verifiedOnly } = useApp();
  const [leftSlug, setLeftSlug] = useState<string>("snu");
  const [rightSlug, setRightSlug] = useState<string>("yonsei");
  const [stats, setStats] = useState<VsStatsResult>({
    leftPct: 56,
    rightPct: 44,
    choseLeft: 208,
    choseRight: 163,
    totalAdmitted: 371,
    ciMargin: "±5.0%",
    dataSource: "curated",
    matchedComparisonId: "snu-vs-yonsei-intl",
  });
  const [pairRows, setPairRows] = useState<RawPairRow[]>([]);
  const [totalPairCount, setTotalPairCount] = useState<number>(0);
  const [rawPageHref, setRawPageHref] = useState<string | null>(null);
  const [previewFilter, setPreviewFilter] = useState<"ALL" | "LEFT" | "RIGHT">("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    const [dLeft, dRight] = DEFAULT_PAIRS_BY_LANG[lang] || ["snu", "yonsei"];
    setLeftSlug(dLeft);
    setRightSlug(dRight);
  }, [lang]);

  useEffect(() => {
    if (!leftSlug || !rightSlug || leftSlug === rightSlug) return;
    let active = true;
    setLoading(true);
    setPreviewFilter("ALL");
    setExpandedId(null);
    fetch(
      `/api/vs?left=${encodeURIComponent(leftSlug)}&right=${encodeURIComponent(rightSlug)}&verified=${
        verifiedOnly ? "true" : "false"
      }`
    )
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json.success) {
          if (json.stats) setStats(json.stats);
          const rows: RawPairRow[] = Array.isArray(json.pairSubmissions) ? json.pairSubmissions : [];
          setPairRows(rows);
          setTotalPairCount(json.totalPairSubmissionsCount ?? rows.length);
          setRawPageHref(json.rawPageHref || null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [leftSlug, rightSlug, verifiedOnly]);

  const leftUni = universities.find((u) => u.slug === leftSlug) || universities[0];
  const rightUni = universities.find((u) => u.slug === rightSlug) || universities[1];

  const previewCounts = useMemo(() => {
    let l = 0;
    let r = 0;
    if (!leftUni || !rightUni) return { left: 0, right: 0 };
    for (const row of pairRows) {
      if (row.choiceSide === "LEFT") l++;
      else if (row.choiceSide === "RIGHT") r++;
      else if (row.registeredSlug === leftUni.slug || row.registeredUniversity === leftUni.name.ko) l++;
      else if (row.registeredSlug === rightUni.slug || row.registeredUniversity === rightUni.name.ko) r++;
    }
    return { left: l, right: r };
  }, [pairRows, leftUni, rightUni]);

  const filteredPreview = useMemo(() => {
    if (!leftUni || !rightUni) return [];
    return pairRows.filter((row) => {
      const isLeft =
        row.choiceSide === "LEFT" ||
        (!row.choiceSide &&
          (row.registeredSlug === leftUni.slug || row.registeredUniversity === leftUni.name.ko));
      const isRight =
        row.choiceSide === "RIGHT" ||
        (!row.choiceSide &&
          (row.registeredSlug === rightUni.slug || row.registeredUniversity === rightUni.name.ko));
      if (previewFilter === "LEFT") return isLeft;
      if (previewFilter === "RIGHT") return isRight;
      return true;
    });
  }, [pairRows, previewFilter, leftUni, rightUni]);

  const handleSwap = () => {
    setLeftSlug(rightSlug);
    setRightSlug(leftSlug);
  };

  if (!leftUni || !rightUni) {
    return (
      <section className="nb-box bg-white p-12 text-center text-sm font-bold text-stone-500">
        대학 비교기를 불러오는 중입니다...
      </section>
    );
  }

  const pairUrl = `/vs/${encodeURIComponent(leftUni.slug)}-vs-${encodeURIComponent(rightUni.slug)}`;
  const leftWins = stats.leftPct >= stats.rightPct;
  const leftDisplayName = formatUniversityName(leftUni.name, lang, leftUni.countryCode);
  const rightDisplayName = formatUniversityName(rightUni.name, lang, rightUni.countryCode);
  const leftShortDisplay = formatShortLabel(leftUni.shortName, lang);
  const rightShortDisplay = formatShortLabel(rightUni.shortName, lang);
  const isKo = lang === "ko";

  return (
    <section className="nb-box bg-white p-6 sm:p-10 space-y-8">
      {/* Clean Focused Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block bg-[#FDE047] border border-[#18181B] rounded-md px-2.5 py-0.5 text-xs font-black">
              CROSS-ADMIT VS · {isKo ? `48개국 ${universities.length || 410}개 대학` : `${universities.length || 410} Global Universities`}
            </span>
            <Link
              href="/tier"
              className="inline-block bg-[#18181B] text-[#A3E635] hover:bg-stone-800 rounded-md px-2.5 py-0.5 text-xs font-black transition"
            >
              {isKo ? "🏆 선호도 티어표 · 16강 월드컵 →" : "🏆 Preference Tiers & Bracket →"}
            </Link>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {isKo
              ? "두 대학에 동시 합격하면 어디를 선택할까?"
              : "Which university do dual admits choose?"}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-stone-600 leading-relaxed max-w-2xl">
            {isKo ? (
              <>
                <strong className="text-[#111111] bg-[#FEF9C3] px-1.5 py-0.5 rounded">
                  Cross-Admit(크로스어드밋)
                </strong>
                은 미국·해외 입시에서 가장 신뢰하는{" "}
                <strong className="text-[#111111]">실제 대학 선호도(Revealed Preference)</strong>{" "}
                지표입니다. 인위적인 대학 순위가 아니라, 두 학교에 동시 합격한 학생들의 진짜 최종 선택으로 증명합니다.
              </>
            ) : (
              <>
                <strong className="text-[#111111] bg-[#FEF9C3] px-1.5 py-0.5 rounded">
                  Cross-Admit
                </strong>{" "}
                is the gold-standard metric of{" "}
                <strong className="text-[#111111]">revealed university preference</strong> used across U.S. &amp; global admissions—measuring where dual-admitted students actually enroll.
              </>
            )}
          </p>
        </div>
        <div className="text-xs sm:text-sm font-bold text-stone-600 bg-stone-100 border border-stone-200 rounded-lg px-3.5 py-2 tabular self-start shrink-0">
          {stats.dataSource === "estimated"
            ? isKo
              ? "Yield 모델 추정 · 첫 기록 참여 가능"
              : "Yield model estimate · Be the first to submit"
            : isKo
            ? `실측 표본 n=${stats.totalAdmitted.toLocaleString()} · 95% CI ${stats.ciMargin}`
            : `Sample n=${stats.totalAdmitted.toLocaleString()} · 95% CI ${stats.ciMargin}`}
        </div>
      </div>

      {/* Spacious Centered Logo vs Logo Stage */}
      <div className="grid grid-cols-1 md:grid-cols-11 gap-6 items-center">
        {/* LEFT UNIVERSITY */}
        <div className="md:col-span-5 bg-[#FAFAF9] border border-stone-200 rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
          <UniversityEmblem
            shortName={leftShortDisplay}
            color={leftUni.color}
            logoUrl={leftUni.logoUrl}
            countryCode={leftUni.countryCode}
            size="xl"
          />

          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black tracking-tight">
              {leftDisplayName}
            </h2>
            <div className="text-xs font-semibold text-stone-500">
              {leftUni.city}, {leftUni.country}
            </div>
          </div>

          <div
            className={`text-5xl sm:text-6xl font-black tracking-tight tabular leading-none transition-opacity ${
              loading ? "opacity-40" : ""
            }`}
            style={{ color: leftWins ? leftUni.color : "#71717A" }}
          >
            {stats.leftPct}%
          </div>

          <div className="w-full pt-2 space-y-1.5 text-left">
            <UniversityAutocomplete
              universities={universities}
              selectedSlug={leftUni.slug}
              excludeSlug={rightUni.slug}
              onSelect={(u) => setLeftSlug(u.slug)}
              placeholder="대학 A 검색 (예: 서울대, Harvard)..."
            />
            {!["med", "dent", "pharm", "oriental", "vet"].includes(leftUni.slug) && (
              <div className="flex justify-end">
                <Link
                  href={`/univ/${leftUni.slug}`}
                  className="text-xs font-bold text-stone-500 hover:text-[#111111] inline-flex items-center gap-1"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{leftUni.shortName} 라운지</span>
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* CENTER VS + SWAP */}
        <div className="md:col-span-1 flex md:flex-col items-center justify-center gap-3">
          <div className="w-14 h-14 rounded-full bg-[#18181B] text-[#FDE047] flex items-center justify-center font-black text-lg shadow-md">
            VS
          </div>
          <button
            type="button"
            onClick={handleSwap}
            className="border border-stone-300 hover:border-[#18181B] bg-white rounded-lg px-3 py-1.5 text-xs font-bold text-stone-700 hover:text-[#111111] inline-flex items-center gap-1 cursor-pointer transition"
            title="좌우 대학 바꾸기"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span className="md:hidden">바꾸기</span>
          </button>
        </div>

        {/* RIGHT UNIVERSITY */}
        <div className="md:col-span-5 bg-[#FAFAF9] border border-stone-200 rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
          <UniversityEmblem
            shortName={rightUni.shortName}
            color={rightUni.color}
            logoUrl={rightUni.logoUrl}
            countryCode={rightUni.countryCode}
            size="xl"
          />

          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black tracking-tight">
              {rightDisplayName}
            </h2>
            <div className="text-xs font-semibold text-stone-500">
              {rightUni.city}, {rightUni.country}
            </div>
          </div>

          <div
            className={`text-5xl sm:text-6xl font-black tracking-tight tabular leading-none transition-opacity ${
              loading ? "opacity-40" : ""
            }`}
            style={{ color: !leftWins ? rightUni.color : "#71717A" }}
          >
            {stats.rightPct}%
          </div>

          <div className="w-full pt-2 space-y-1.5 text-left">
            <UniversityAutocomplete
              universities={universities}
              selectedSlug={rightUni.slug}
              excludeSlug={leftUni.slug}
              onSelect={(u) => setRightSlug(u.slug)}
              placeholder="대학 B 검색 (예: 연세대, Stanford)..."
            />
            {!["med", "dent", "pharm", "oriental", "vet"].includes(rightUni.slug) && (
              <div className="flex justify-end">
                <Link
                  href={`/univ/${rightUni.slug}`}
                  className="text-xs font-bold text-stone-500 hover:text-[#111111] inline-flex items-center gap-1"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{rightUni.shortName} 라운지</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sleek Full-Width Percentage Bar */}
      <div className="space-y-4">
        <div className="h-11 rounded-xl border-2 border-[#18181B] bg-stone-100 flex text-sm font-black tabular overflow-hidden">
          <div
            className="flex items-center justify-start pl-4 text-white transition-all duration-300 truncate"
            style={{ width: `${stats.leftPct}%`, backgroundColor: leftUni.color }}
          >
            {leftDisplayName} {stats.leftPct}%
          </div>
          <div
            className="flex items-center justify-end pr-4 text-white transition-all duration-300 truncate"
            style={{ width: `${stats.rightPct}%`, backgroundColor: rightUni.color }}
          >
            {stats.rightPct}% {rightDisplayName}
          </div>
        </div>

        {/* Clean Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_PRESETS.map((p) => {
              const active = leftUni.slug === p.left && rightUni.slug === p.right;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setLeftSlug(p.left);
                    setRightSlug(p.right);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition border ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                      : "bg-stone-100 hover:bg-[#FEF9C3] text-stone-700 border-stone-200"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`${pairUrl}#raw-data`}
              className="nb-btn bg-[#18181B] text-[#FDE047] px-5 py-2.5 text-sm font-black inline-flex items-center gap-1.5"
            >
              <BarChart3 className="w-4 h-4" />
              <span>상세 비교 · 로우 데이터 전체 보기 →</span>
            </Link>
            <Link
              href={`/crossadmit/register?left=${encodeURIComponent(leftUni.slug)}&right=${encodeURIComponent(
                rightUni.slug
              )}`}
              className="nb-btn bg-[#A3E635] text-[#111111] px-4 py-2.5 text-sm font-black inline-flex items-center gap-1.5"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>내 선택 기록</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Immediate Raw Selection Dataset Preview right underneath VS */}
      <div className="border-t-2 border-stone-200 pt-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-black text-[#111111]">
              <Database className="w-4 h-4 text-stone-700" />
              <span>
                {leftUni.shortName} vs {rightUni.shortName} 실제 선택 로우 데이터
              </span>
            </span>
            <span className="rounded-md bg-stone-100 border border-stone-300 px-2 py-0.5 text-xs font-black tabular text-stone-700">
              {loading ? "로딩중..." : `${totalPairCount.toLocaleString()}건`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewFilter("ALL")}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                previewFilter === "ALL"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-50"
              }`}
            >
              전체 ({pairRows.length})
            </button>
            <button
              type="button"
              onClick={() => setPreviewFilter("LEFT")}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                previewFilter === "LEFT"
                  ? "text-white border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-50"
              }`}
              style={previewFilter === "LEFT" ? { backgroundColor: leftUni.color } : undefined}
            >
              {leftUni.shortName} 선택 ({previewCounts.left})
            </button>
            <button
              type="button"
              onClick={() => setPreviewFilter("RIGHT")}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                previewFilter === "RIGHT"
                  ? "text-white border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-50"
              }`}
              style={previewFilter === "RIGHT" ? { backgroundColor: rightUni.color } : undefined}
            >
              {rightUni.shortName} 선택 ({previewCounts.right})
            </button>
            <Link
              href={
                rawPageHref ||
                `/raw?left=${encodeURIComponent(leftUni.slug)}&right=${encodeURIComponent(rightUni.slug)}`
              }
              className="rounded-lg border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] px-3 py-1 text-xs font-black text-[#111111] transition"
            >
              이 조합 쫙 보기 →
            </Link>
            <Link
              href="/raw"
              className="rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-3 py-1 text-xs font-bold text-stone-700 transition"
            >
              전체 5,000+ 로우 데이터
            </Link>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 overflow-hidden bg-white">
          {loading && pairRows.length === 0 ? (
            <div className="p-6 text-center text-xs font-bold text-stone-500">
              동시합격 실제 선택 데이터를 불러오는 중입니다...
            </div>
          ) : filteredPreview.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <div className="text-xs sm:text-sm font-bold text-stone-600">
                {pairRows.length === 0
                  ? "아직 이 조합의 개별 실측 기록이 없습니다. 첫 번째 동시합격 선택을 기록해 보세요!"
                  : "선택한 필터 조건의 기록이 없습니다."}
              </div>
              {pairRows.length === 0 && (
                <Link
                  href={`/crossadmit/register?left=${encodeURIComponent(leftUni.slug)}&right=${encodeURIComponent(
                    rightUni.slug
                  )}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#18181B] bg-[#A3E635] px-3 py-1.5 text-xs font-black text-[#111111]"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>첫 기록 남기기 →</span>
                </Link>
              )}
            </div>
          ) : (
            <div className={`overflow-x-auto transition-opacity ${loading ? "opacity-50" : ""}`}>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAFAF9] border-b border-stone-200 text-[11px] font-black text-stone-500">
                    <th className="py-2.5 px-3 w-[64px]">{isKo ? "연도" : "Year"}</th>
                    <th className="py-2.5 px-3 w-[112px]">{isKo ? "전형" : "Round"}</th>
                    <th className="py-2.5 px-3 min-w-[180px]">{isKo ? "최종 선택 (대학·전공)" : "Enrolled (School · Major)"}</th>
                    <th className="py-2.5 px-3 min-w-[140px]">{isKo ? "함께 합격" : "Also Admitted"}</th>
                    <th className="py-2.5 px-3 min-w-[150px]">{isKo ? "스펙 (내신·수능·GPA)" : "Stats (GPA · Test)"}</th>
                    <th className="py-2.5 px-3 min-w-[200px]">{isKo ? "선택 사유 / 후기" : "Review / Reason"}</th>
                    <th className="py-2.5 px-2 w-[32px]" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs">
                  {filteredPreview.slice(0, 6).map((row) => {
                    const isLeftChoice =
                      row.choiceSide === "LEFT" ||
                      (!row.choiceSide &&
                        (row.registeredSlug === leftUni.slug || row.registeredUniversity === leftUni.name.ko));
                    const isRightChoice =
                      row.choiceSide === "RIGHT" ||
                      (!row.choiceSide &&
                        (row.registeredSlug === rightUni.slug || row.registeredUniversity === rightUni.name.ko));
                    const choiceColor = isLeftChoice
                      ? leftUni.color
                      : isRightChoice
                      ? rightUni.color
                      : "#18181B";
                    const enrolledDisplay = row.registeredNameLocalized
                      ? formatUniversityName(row.registeredNameLocalized, lang, row.registeredRegion)
                      : row.registeredUniversity;
                    const others =
                      row.admittedDetails && row.admittedDetails.length > 0
                        ? row.admittedDetails
                            .filter((d) => d.slug !== row.registeredSlug && d.displayName !== row.registeredUniversity)
                            .map((d) =>
                              lang === "ko"
                                ? formatUniversityName(d.name, lang, d.region)
                                : d.shortName || formatUniversityName(d.name, lang, d.region)
                            )
                        : (row.admittedUniversities || []).filter((u) => u !== row.registeredUniversity);
                    const specParts = [
                      row.specs?.gpa,
                      row.specs?.testScore,
                      row.specs?.scholarship,
                    ].filter(Boolean);
                    const fullReview = row.review || row.quote || "";
                    const isExpanded = expandedId === row.id;

                    return (
                      <Fragment key={row.id}>
                        <tr
                          onClick={() => setExpandedId(isExpanded ? null : row.id)}
                          className={`cursor-pointer transition ${
                            isExpanded ? "bg-[#FEFCE8]" : "hover:bg-stone-50"
                          }`}
                        >
                          <td className="py-2.5 px-3 font-black tabular text-stone-700 align-top">
                            {row.year ? `${row.year}` : "-"}
                          </td>
                          <td className="py-2.5 px-3 align-top">
                            <span className="inline-block rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700 whitespace-nowrap">
                              {row.admissionType && row.admissionType !== "-" ? row.admissionType : isKo ? "일반전형" : "Regular"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 align-top">
                            <div className="flex items-start gap-1.5">
                              {row.registeredLogoUrl ? (
                                <img
                                  src={row.registeredLogoUrl}
                                  alt={enrolledDisplay}
                                  loading="lazy"
                                  className="w-4 h-4 object-contain mt-0.5 shrink-0"
                                />
                              ) : (
                                <span
                                  className="mt-1 w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: choiceColor }}
                                />
                              )}
                              <div className="min-w-0">
                                <div className="font-black text-[#111111] flex items-center gap-1 flex-wrap">
                                  <span>{enrolledDisplay}</span>
                                  {row.verified && (
                                    <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  )}
                                </div>
                                <div className="text-[11px] font-semibold text-stone-500 truncate max-w-[180px]">
                                  {row.registeredMajor || (isKo ? "전공 미기재" : "Undeclared")}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 align-top">
                            <div className="flex flex-wrap gap-1">
                              {others.slice(0, 2).map((u) => (
                                <span
                                  key={u}
                                  className="rounded bg-white border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-600"
                                >
                                  {u}
                                </span>
                              ))}
                              {others.length > 2 && (
                                <span className="text-[11px] font-bold text-stone-400">
                                  +{others.length - 2}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 align-top">
                            {specParts.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {specParts.slice(0, 2).map((sp, i) => (
                                  <span
                                    key={i}
                                    className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[11px] font-bold text-sky-900"
                                  >
                                    {sp}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11px] text-stone-400">스펙 미기재</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 align-top text-stone-700 font-medium">
                            <p className="line-clamp-2 leading-relaxed">
                              {fullReview || "복수합격 후 최종 선택 등록"}
                            </p>
                          </td>
                          <td className="py-2.5 px-2 align-top text-stone-400">
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-[#111111]" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-[#FEFCE8]/70">
                            <td colSpan={7} className="px-4 py-3.5 border-t border-amber-200/70">
                              <div className="space-y-2.5 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[11px] font-black">
                                      {row.year ? `${row.year}학년도` : "연도 미기재"}
                                    </span>
                                    <span className="rounded bg-white border border-stone-300 px-2 py-0.5 text-[11px] font-bold">
                                      {row.admissionType && row.admissionType !== "-"
                                        ? row.admissionType
                                        : "일반전형"}
                                    </span>
                                    <span className="font-black text-[#111111]">
                                      최종 선택: {row.registeredUniversity} ({row.registeredMajor})
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {row.detailHref && (
                                      <Link
                                        href={row.detailHref}
                                        className="inline-flex items-center gap-1 rounded-md border border-[#18181B] bg-white hover:bg-[#FDE047] px-2.5 py-1 text-[11px] font-black"
                                      >
                                        <span>개별 상세 보기</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </Link>
                                    )}
                                  </div>
                                </div>
                                {others.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] font-black text-stone-500">
                                      동시 합격 대학:
                                    </span>
                                    {others.map((u) => (
                                      <span
                                        key={u}
                                        className="rounded bg-white border border-stone-300 px-2 py-0.5 text-[11px] font-bold text-stone-700"
                                      >
                                        {u}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                {(row.specs?.gpa ||
                                  row.specs?.testScore ||
                                  row.specs?.scholarship ||
                                  row.specs?.extracurricular) && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] font-black text-stone-500">상세 스펙:</span>
                                    {row.specs?.gpa && (
                                      <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                                        내신/GPA: {row.specs.gpa}
                                      </span>
                                    )}
                                    {row.specs?.testScore && (
                                      <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                                        시험: {row.specs.testScore}
                                      </span>
                                    )}
                                    {row.specs?.scholarship && (
                                      <span className="rounded bg-lime-100 border border-lime-300 px-2 py-0.5 text-[11px] font-bold text-lime-900">
                                        장학: {row.specs.scholarship}
                                      </span>
                                    )}
                                    {row.specs?.extracurricular && (
                                      <span className="rounded bg-stone-100 border border-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-700">
                                        활동: {row.specs.extracurricular}
                                      </span>
                                    )}
                                  </div>
                                )}
                                {fullReview && (
                                  <div className="rounded-lg bg-white border border-stone-200 p-3 text-xs font-medium text-stone-800 leading-relaxed whitespace-pre-line">
                                    {fullReview}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>

              <div className="bg-[#FAFAF9] border-t border-stone-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-stone-500">
                  행을 클릭하면 원문 후기와 상세 스펙이 펼쳐집니다 · 최근{" "}
                  {Math.min(6, filteredPreview.length)}건 미리보기
                </span>
                <Link
                  href={
                    rawPageHref ||
                    `/raw?left=${encodeURIComponent(leftUni.slug)}&right=${encodeURIComponent(
                      rightUni.slug
                    )}`
                  }
                  className="font-black text-[#111111] hover:underline inline-flex items-center gap-1"
                >
                  <span>
                    전체 {totalPairCount.toLocaleString()}건 로우 데이터 전용 페이지에서 쫙 보기 →
                  </span>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
