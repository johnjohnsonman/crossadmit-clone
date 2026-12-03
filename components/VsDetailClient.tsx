"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toPng } from "html-to-image";
import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  ExternalLink,
  FilePlus2,
  MapPin,
  CheckCircle2,
  Bell,
  Newspaper,
  BookOpen,
  Share2,
  Check,
  Download,
  Image as ImageIcon,
  Database,
  Search,
  ChevronDown,
  ChevronRight,
  Award,
} from "lucide-react";
import { useApp } from "./AppContext";
import { pickText, formatUniversityName } from "@/lib/i18n";
import UniversityEmblem from "./UniversityEmblem";
import UniversityAutocomplete, { type AutocompleteUniversity } from "./UniversityAutocomplete";
import type { UniversityProfile, CrossAdmitSubmission, LocalizedText, WorldRegion } from "@/lib/types";

interface VsReasonItem {
  id: string;
  user: string;
  year?: number;
  major?: string;
  admissionType?: string;
  specSummary?: string;
  verified: boolean;
  also: string;
  coAdmitted?: string[];
  text: string;
  likes: number;
  tags: string[];
  scope?: "direct" | "school" | "curated";
  detailHref?: string;
}

interface VsApiResponse {
  success: boolean;
  pairSlug: string;
  left: UniversityProfile;
  right: UniversityProfile;
  isTrackLeft?: boolean;
  isTrackRight?: boolean;
  rawPageHref?: string;
  stats: {
    leftPct: number;
    rightPct: number;
    choseLeft: number;
    choseRight: number;
    totalAdmitted: number;
    ciMargin: string;
    dataSource: "curated" | "direct" | "estimated";
    matchedComparisonId: string | null;
  };
  subBreakdown: Array<{ label: string; leftPct: number; rightPct: number; n: number }>;
  reasonsLeft: VsReasonItem[];
  reasonsRight: VsReasonItem[];
  pairSubmissions: Array<
    CrossAdmitSubmission & {
      detailHref?: string;
      choiceSide?: "LEFT" | "RIGHT" | "OTHER";
      registeredNameLocalized?: LocalizedText;
      registeredRegion?: WorldRegion;
      registeredLogoUrl?: string;
      admittedDetails?: Array<{
        name: LocalizedText;
        displayName: string;
        shortName: string;
        slug?: string;
        region?: WorldRegion;
        logoUrl?: string;
      }>;
    }
  >;
  totalPairSubmissionsCount?: number;
  relatedPairs: Array<{
    pairSlug: string;
    leftName: { ko: string; en: string; zh: string; ja: string };
    rightName: { ko: string; en: string; zh: string; ja: string };
    leftShort: string;
    rightShort: string;
  }>;
}

function ReasonColumnPanel({
  uni,
  displayName,
  reasons,
  registerHref,
  lang,
}: {
  uni: UniversityProfile;
  displayName: string;
  reasons: VsReasonItem[];
  registerHref: string;
  lang: "ko" | "en" | "zh" | "ja";
}) {
  const [scopeFilter, setScopeFilter] = useState<"all" | "direct">("all");
  const [tagFilter, setTagFilter] = useState<string>("ALL");
  const [visibleCount, setVisibleCount] = useState<number>(4);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  // Reset pagination when university changes
  useEffect(() => {
    setScopeFilter("all");
    setTagFilter("ALL");
    setVisibleCount(4);
    setExpandedIds({});
  }, [uni.slug, reasons.length]);

  const directCount = useMemo(
    () => reasons.filter((r) => r.scope === "direct").length,
    [reasons]
  );

  const topTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of reasons) {
      if (scopeFilter === "direct" && r.scope !== "direct") continue;
      for (const tg of r.tags || []) {
        counts.set(tg, (counts.get(tg) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [reasons, scopeFilter]);

  const filtered = useMemo(() => {
    return reasons.filter((r) => {
      if (scopeFilter === "direct" && r.scope !== "direct") return false;
      if (tagFilter !== "ALL" && !(r.tags || []).includes(tagFilter)) return false;
      return true;
    });
  }, [reasons, scopeFilter, tagFilter]);

  const visibleItems = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - visibleCount);

  return (
    <div className="nb-box bg-white overflow-hidden flex flex-col">
      {/* Brand Header */}
      <div
        className="px-4 py-3 border-b-[2.5px] border-[#111111] text-white flex flex-wrap items-center justify-between gap-2"
        style={{ backgroundColor: uni.color }}
      >
        <div className="min-w-0">
          <h3 className="font-black text-sm sm:text-base truncate">
            {lang === "en" ? `Why ${displayName}` : `${displayName} 선택 사유 · 합격자 후기`}
          </h3>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {directCount > 0 && (
            <span className="rounded-md bg-[#FDE047] text-[#111111] px-2 py-0.5 text-[11px] font-black tabular">
              {lang === "en" ? `Direct ${directCount}` : `직접 동시합격 ${directCount}건`}
            </span>
          )}
          <span className="rounded-md bg-black/25 text-white px-2 py-0.5 text-[11px] font-black tabular">
            {lang === "en" ? `${reasons.length} total` : `총 ${reasons.length}건`}
          </span>
        </div>
      </div>

      {/* Scope & Topic Keyword Filter Bar */}
      {(directCount > 0 || topTags.length > 0) && (
        <div className="px-4 py-2.5 bg-[#FAFAF9] border-b border-stone-200 space-y-2">
          {directCount > 0 && directCount < reasons.length && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setScopeFilter("all");
                  setTagFilter("ALL");
                  setVisibleCount(4);
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-black cursor-pointer transition ${
                  scopeFilter === "all"
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300 hover:border-stone-500"
                }`}
              >
                {lang === "en" ? `All Reviews (${reasons.length})` : `전체 후기 (${reasons.length})`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setScopeFilter("direct");
                  setTagFilter("ALL");
                  setVisibleCount(4);
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-black cursor-pointer transition ${
                  scopeFilter === "direct"
                    ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300 hover:border-stone-500"
                }`}
              >
                {lang === "en" ? `Direct Cross-Admit (${directCount})` : `직접 동시합격만 (${directCount})`}
              </button>
            </div>
          )}

          {topTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setTagFilter("ALL");
                  setVisibleCount(4);
                }}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold cursor-pointer border transition ${
                  tagFilter === "ALL"
                    ? "bg-stone-800 text-white border-stone-800"
                    : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                }`}
              >
                #전체
              </button>
              {topTags.map(([tg, cnt]) => (
                <button
                  key={tg}
                  type="button"
                  onClick={() => {
                    setTagFilter((prev) => (prev === tg ? "ALL" : tg));
                    setVisibleCount(6);
                  }}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold cursor-pointer border transition ${
                    tagFilter === tg
                      ? "bg-[#FDE047] text-[#111111] border-[#18181B] font-black"
                      : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                  }`}
                >
                  #{tg} <span className="opacity-70">{cnt}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reason Cards List */}
      <div className="p-4 space-y-3">
        {visibleItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-[#FAFAF9] p-6 text-center space-y-2">
            <p className="text-xs sm:text-sm font-bold text-stone-500">
              {lang === "en"
                ? "No reviews match this filter yet."
                : "선택한 조건에 맞는 후기가 아직 없습니다."}
            </p>
            {(scopeFilter !== "all" || tagFilter !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setScopeFilter("all");
                  setTagFilter("ALL");
                }}
                className="text-xs font-black underline cursor-pointer text-[#111111]"
              >
                필터 초기화
              </button>
            )}
          </div>
        ) : (
          visibleItems.map((c) => {
            const isLong = c.text.length > 210;
            const isExpanded = Boolean(expandedIds[c.id]);
            const coList =
              c.coAdmitted && c.coAdmitted.length > 0
                ? c.coAdmitted
                : c.also
                ? c.also
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                : [];

            return (
              <article
                key={c.id}
                className="rounded-xl border border-stone-200 hover:border-[#18181B] bg-[#FFFDF7] p-3.5 space-y-2.5 transition"
              >
                {/* Row 1: Structured Badges */}
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    {c.scope === "direct" ? (
                      <span className="rounded bg-[#A3E635] border border-[#18181B] px-1.5 py-0.5 text-[10px] font-black text-[#111111]">
                        {lang === "en" ? "Direct Cross-Admit" : "직접 동시합격"}
                      </span>
                    ) : c.scope === "curated" ? (
                      <span className="rounded bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[10px] font-black text-amber-900">
                        {lang === "en" ? "Key Takeaway" : "핵심 요약"}
                      </span>
                    ) : (
                      <span className="rounded bg-stone-100 border border-stone-300 px-1.5 py-0.5 text-[10px] font-black text-stone-700">
                        {lang === "en" ? "Enrolled Student" : "합격자 후기"}
                      </span>
                    )}

                    {c.year && (
                      <span className="rounded bg-stone-800 text-white px-1.5 py-0.5 text-[10px] font-black tabular">
                        {c.year}
                      </span>
                    )}

                    {c.major ? (
                      <span className="text-xs font-black text-[#111111] truncate max-w-[200px]">
                        {c.major}
                      </span>
                    ) : (
                      <span className="text-xs font-black text-[#111111] truncate max-w-[200px]">
                        {c.scope === "curated" ? `@${c.user}` : c.user}
                      </span>
                    )}

                    {c.admissionType && (
                      <span className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-bold text-sky-900">
                        {c.admissionType}
                      </span>
                    )}

                    {c.verified && (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                        aria-label="Verified"
                      />
                    )}
                  </div>

                  {c.detailHref && (
                    <Link
                      href={c.detailHref}
                      className="text-[11px] font-black text-stone-500 hover:text-[#111111] hover:underline shrink-0"
                    >
                      {lang === "en" ? "Details →" : "상세 보기 →"}
                    </Link>
                  )}
                </div>

                {/* Row 2: Specs & Co-admitted Chips (cleanly separated, never colliding) */}
                {(c.specSummary || coList.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {c.specSummary && (
                      <span className="rounded-md bg-white border border-stone-200 px-2 py-0.5 font-mono font-bold text-stone-700">
                        {c.specSummary}
                      </span>
                    )}
                    {coList.length > 0 && (
                      <span className="inline-flex flex-wrap items-center gap-1 text-stone-500 font-bold">
                        <span className="text-[10px] text-stone-400">
                          {lang === "en" ? "Also admitted:" : "동시합격:"}
                        </span>
                        {coList.slice(0, 4).map((school, idx) => (
                          <span
                            key={`${school}-${idx}`}
                            className="rounded-md bg-white border border-stone-200 px-1.5 py-0.5 text-[10px] font-bold text-stone-700"
                          >
                            {school}
                          </span>
                        ))}
                        {coList.length > 4 && (
                          <span className="text-[10px] text-stone-400 font-bold">
                            +{coList.length - 4}
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                )}

                {/* Row 3: Review Body with Clean Expand/Collapse */}
                <div className="space-y-1.5">
                  <p
                    className={`text-xs sm:text-[13px] font-medium text-stone-800 leading-relaxed whitespace-pre-line ${
                      isLong && !isExpanded ? "line-clamp-4" : ""
                    }`}
                  >
                    {c.text}
                  </p>
                  {isLong && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedIds((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                      }
                      className="text-[11px] font-black text-stone-600 hover:text-[#111111] inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>
                        {isExpanded
                          ? lang === "en"
                            ? "Show less"
                            : "간략히 접기"
                          : lang === "en"
                          ? "Read full review"
                          : "전문 더 보기"}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  )}
                </div>

                {/* Row 4: Auto-extracted Topic Tags */}
                {c.tags && c.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    {c.tags.map((tg) => (
                      <button
                        key={tg}
                        type="button"
                        onClick={() => {
                          setTagFilter((prev) => (prev === tg ? "ALL" : tg));
                          setVisibleCount(6);
                        }}
                        className="rounded-full bg-stone-100 hover:bg-[#FEF08A] px-2 py-0.5 text-[10px] font-bold text-stone-600 hover:text-[#111111] cursor-pointer transition"
                      >
                        #{tg}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Pagination & Contribution Footer */}
      <div className="px-4 py-3 bg-[#FAFAF9] border-t border-stone-200 space-y-2.5">
        {filtered.length > 4 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-stone-500 tabular">
              {lang === "en"
                ? `Showing ${Math.min(visibleCount, filtered.length)} of ${filtered.length}`
                : `현재 ${Math.min(visibleCount, filtered.length)} / ${filtered.length}건 표시 중`}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {remaining > 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 5)}
                  className="nb-btn bg-[#18181B] text-[#FDE047] px-3 py-1.5 text-xs font-black cursor-pointer"
                >
                  {lang === "en"
                    ? `Load +${Math.min(5, remaining)} more`
                    : `+${Math.min(5, remaining)}건 더 보기`}
                </button>
              )}
              {remaining > 5 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount(filtered.length)}
                  className="nb-btn bg-white text-[#111111] px-3 py-1.5 text-xs font-black cursor-pointer"
                >
                  {lang === "en" ? `Show all (${filtered.length})` : `전체 ${filtered.length}건 펼치기`}
                </button>
              )}
              {visibleCount > 4 && remaining === 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount(4)}
                  className="nb-btn bg-white text-stone-700 px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  {lang === "en" ? "Collapse" : "4건만 보기"}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
          <span className="text-stone-500 font-semibold">
            {lang === "en"
              ? `Admitted to ${displayName}? Share why you chose it.`
              : `${displayName}에 합격하셨나요? 선택 이유를 남겨보세요.`}
          </span>
          <Link
            href={registerHref}
            className="font-black text-[#111111] hover:underline shrink-0 inline-flex items-center gap-1"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>{lang === "en" ? "Add reason →" : "내 선택 사유 남기기 →"}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VsDetailClient({
  leftSlug,
  rightSlug,
}: {
  leftSlug: string;
  rightSlug: string;
}) {
  const router = useRouter();
  const { lang, verifiedOnly, t } = useApp();

  const [allUnis, setAllUnis] = useState<AutocompleteUniversity[]>([]);
  const [data, setData] = useState<VsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [imgErr, setImgErr] = useState<Record<string, boolean>>({});
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const scoreboardRef = useRef<HTMLElement | null>(null);

  // Raw Selection Dataset Table filters (placed directly beneath VS Hero)
  const [choiceFilter, setChoiceFilter] = useState<"ALL" | "LEFT" | "RIGHT">("ALL");
  const [yearFilter, setYearFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [specsOnly, setSpecsOnly] = useState<boolean>(false);
  const [rawQuery, setRawQuery] = useState<string>("");
  const [rawVisible, setRawVisible] = useState<number>(15);
  const [expandedRawId, setExpandedRawId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/universities?compact=true&includeTracks=true")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setAllUnis(json.universities || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setChoiceFilter("ALL");
    setYearFilter("ALL");
    setTypeFilter("ALL");
    setSpecsOnly(false);
    setRawQuery("");
    setRawVisible(15);
    setExpandedRawId(null);
    fetch(
      `/api/vs?left=${encodeURIComponent(leftSlug)}&right=${encodeURIComponent(rightSlug)}&verified=${
        verifiedOnly ? "true" : "false"
      }`
    )
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json.success) setData(json);
        else setData(null);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [leftSlug, rightSlug, verifiedOnly]);

  const rawSubmissions = data?.pairSubmissions || [];
  const leftMeta = data?.left;
  const rightMeta = data?.right;

  const availableYears = useMemo(() => {
    const s = new Set<number>();
    for (const r of rawSubmissions) {
      if (r.year) s.add(r.year);
    }
    return Array.from(s).sort((a, b) => b - a);
  }, [rawSubmissions]);

  const availableTypes = useMemo(() => {
    const s = new Set<string>();
    for (const r of rawSubmissions) {
      if (r.admissionType && r.admissionType !== "-") s.add(r.admissionType);
    }
    return Array.from(s);
  }, [rawSubmissions]);

  const choiceCounts = useMemo(() => {
    let l = 0;
    let r = 0;
    if (!leftMeta || !rightMeta) return { left: 0, right: 0 };
    for (const s of rawSubmissions) {
      if (s.choiceSide === "LEFT") l++;
      else if (s.choiceSide === "RIGHT") r++;
      else if (s.registeredSlug === leftMeta.slug || s.registeredUniversity === leftMeta.name.ko) l++;
      else if (s.registeredSlug === rightMeta.slug || s.registeredUniversity === rightMeta.name.ko) r++;
    }
    return { left: l, right: r };
  }, [rawSubmissions, leftMeta, rightMeta]);

  const filteredRawRows = useMemo(() => {
    if (!leftMeta || !rightMeta) return [];
    const q = rawQuery.trim().toLowerCase();
    return rawSubmissions.filter((s) => {
      const isLeft =
        s.choiceSide === "LEFT" ||
        (!s.choiceSide &&
          (s.registeredSlug === leftMeta.slug || s.registeredUniversity === leftMeta.name.ko));
      const isRight =
        s.choiceSide === "RIGHT" ||
        (!s.choiceSide &&
          (s.registeredSlug === rightMeta.slug || s.registeredUniversity === rightMeta.name.ko));
      if (choiceFilter === "LEFT" && !isLeft) return false;
      if (choiceFilter === "RIGHT" && !isRight) return false;
      if (yearFilter !== "ALL" && String(s.year || "") !== yearFilter) return false;
      if (typeFilter !== "ALL" && (s.admissionType || "-") !== typeFilter) return false;
      if (specsOnly && !s.specs?.gpa && !s.specs?.testScore && !s.specs?.scholarship) return false;
      if (q) {
        const hay = [
          s.registeredUniversity,
          s.registeredMajor,
          s.admissionType || "",
          s.specs?.gpa || "",
          s.specs?.testScore || "",
          s.specs?.scholarship || "",
          s.review || "",
          s.quote || "",
          ...(s.admittedUniversities || []),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rawSubmissions, choiceFilter, yearFilter, typeFilter, specsOnly, rawQuery, leftMeta, rightMeta]);

  const navigatePair = (nextLeft: string, nextRight: string) => {
    router.push(`/vs/${encodeURIComponent(nextLeft)}-vs-${encodeURIComponent(nextRight)}`);
  };

  const handleCopyShareLink = async () => {
    try {
      const shareUrl = typeof window !== "undefined" ? window.location.href : "";
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadScoreboardPng = async () => {
    if (!scoreboardRef.current || !data) return;
    setExportingPng(true);
    try {
      const pngUrl = await toPng(scoreboardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#FFFFFF",
      });
      const link = document.createElement("a");
      link.download = `crossadmit-${data.left.slug}-vs-${data.right.slug}.png`;
      link.href = pngUrl;
      link.click();
    } catch (err) {
      console.error("PNG export failed:", err);
    } finally {
      setExportingPng(false);
    }
  };

  if (loading && !data) {
    return (
      <main className="max-w-6xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-10 text-center text-sm font-black">
          두 대학의 비교 통계와 일반 정보를 불러오는 중입니다...
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="max-w-6xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-10 text-center space-y-4">
          <h1 className="text-xl font-black">해당 대학 조합을 찾을 수 없습니다.</h1>
          <Link href="/" className="nb-btn inline-block bg-[#FDE047] px-4 py-2 text-xs font-black">
            ← 메인 비교기로 돌아가기
          </Link>
        </div>
      </main>
    );
  }

  const { left, right, stats, subBreakdown, reasonsLeft, reasonsRight, pairSubmissions, relatedPairs } =
    data;
  const leftDisplay = formatUniversityName(left.name, lang, left.countryCode);
  const rightDisplay = formatUniversityName(right.name, lang, right.countryCode);
  const totalPairCount = data.totalPairSubmissionsCount ?? pairSubmissions.length;
  const leftWins = stats.leftPct >= stats.rightPct;

  const formatOfficialRate = (u: UniversityProfile) => {
    const s = u.officialStats;
    if (s?.competitionRate != null) {
      const fill = s.fillRate != null ? ` · 충원율 ${s.fillRate}%` : "";
      const yr = s.year ? ` (대학알리미 ${s.year})` : "";
      return `경쟁률 ${s.competitionRate}:1${fill}${yr}`;
    }
    if (s?.acceptanceRate != null) {
      const yld = s.officialYieldRate != null ? ` · Yield ${s.officialYieldRate}%` : "";
      const yr = s.year ? ` (IPEDS ${s.year})` : "";
      return `합격률 ${s.acceptanceRate}%${yld}${yr}`;
    }
    return "대학 입학처 공시 기준";
  };

  const formatApplicantCounts = (u: UniversityProfile) => {
    const s = u.officialStats;
    if (s?.applied && s?.enrolled) {
      if (s.admitted) {
        return `${s.applied.toLocaleString()}명 지원 · ${s.admitted.toLocaleString()}명 합격 · ${s.enrolled.toLocaleString()}명 등록`;
      }
      return `${s.applied.toLocaleString()}명 지원 · ${s.enrolled.toLocaleString()}명 입학`;
    }
    return "대학 입학처 공시 기준";
  };

  const formatAdmissionMix = (u: UniversityProfile) => {
    const s = u.officialStats;
    if (s?.susiRatio != null || s?.jeongsiRatio != null) {
      const main = [
        s.susiRatio != null ? `수시 ${s.susiRatio}%` : null,
        s.jeongsiRatio != null ? `정시 ${s.jeongsiRatio}%` : null,
      ]
        .filter(Boolean)
        .join(" · ");
      const subParts = [
        s.hakjongRatio != null ? `학종 ${s.hakjongRatio}%` : null,
        s.gyogwaRatio != null ? `교과 ${s.gyogwaRatio}%` : null,
        s.suneungRatio != null ? `수능 ${s.suneungRatio}%` : null,
      ].filter(Boolean);
      return subParts.length > 0 ? `${main} (${subParts.join(" · ")})` : main;
    }
    return u.region === "KR" ? "대학 입학처 모집요강 기준" : "해외 입학사정관제 (Holistic / Early·Regular)";
  };

  const specRows: Array<{ label: string; leftVal: string; rightVal: string }> = [
    {
      label: "국가 / 도시",
      leftVal: `${left.city}, ${left.country}`,
      rightVal: `${right.city}, ${right.country}`,
    },
    {
      label: "설립 구분",
      leftVal: left.type,
      rightVal: right.type,
    },
    {
      label: "동시합격 평균 선택률 (Yield)",
      leftVal: left.officialStats?.officialYieldRate
        ? `${left.officialStats.officialYieldRate}% (IPEDS ${left.officialStats.year} 공식)`
        : `${left.yieldRate}%`,
      rightVal: right.officialStats?.officialYieldRate
        ? `${right.officialStats.officialYieldRate}% (IPEDS ${right.officialStats.year} 공식)`
        : `${right.yieldRate}%`,
    },
    {
      label: "공식 경쟁률 / 합격률",
      leftVal: formatOfficialRate(left),
      rightVal: formatOfficialRate(right),
    },
    {
      label: "공식 지원 · 입학(등록) 인원",
      leftVal: formatApplicantCounts(left),
      rightVal: formatApplicantCounts(right),
    },
    ...(left.officialStats?.susiRatio != null || right.officialStats?.susiRatio != null
      ? [
          {
            label: "수시 · 정시 / 전형별 선발 비율",
            leftVal: formatAdmissionMix(left),
            rightVal: formatAdmissionMix(right),
          },
        ]
      : []),
    ...(left.officialStats?.totalStudents || right.officialStats?.totalStudents
      ? [
          {
            label: "재학생 규모 (공시)",
            leftVal: left.officialStats?.totalStudents
              ? `${left.officialStats.totalStudents.toLocaleString()}명`
              : "-",
            rightVal: right.officialStats?.totalStudents
              ? `${right.officialStats.totalStudents.toLocaleString()}명`
              : "-",
          },
        ]
      : []),
    {
      label: "의과대학 (Medical)",
      leftVal: left.hasMedical ? "보유 (Medical School)" : "미보유",
      rightVal: right.hasMedical ? "보유 (Medical School)" : "미보유",
    },
    {
      label: "영어트랙 / Study in Korea",
      leftVal: left.studyInKorea
        ? `${left.studyInKorea.englishTrack ? "영어트랙 운영" : "한국어 위주"} · ${
            left.studyInKorea.gksAvailable ? "GKS 가능" : "일반"
          }`
        : "해외 정규 영어/현지 커리큘럼",
      rightVal: right.studyInKorea
        ? `${right.studyInKorea.englishTrack ? "영어트랙 운영" : "한국어 위주"} · ${
            right.studyInKorea.gksAvailable ? "GKS 가능" : "일반"
          }`
        : "해외 정규 영어/현지 커리큘럼",
    },
    {
      label: "어학 요건 / 참고 등록금",
      leftVal: left.studyInKorea
        ? `${left.studyInKorea.topikRequirement} / ${left.studyInKorea.tuitionSummary}`
        : "공식 입학처 요강 기준",
      rightVal: right.studyInKorea
        ? `${right.studyInKorea.topikRequirement} / ${right.studyInKorea.tuitionSummary}`
        : "공식 입학처 요강 기준",
    },
    {
      label: "최근 공식 공지 마감",
      leftVal: left.notices[0]?.dday || "상시",
      rightVal: right.notices[0]?.dday || "상시",
    },
    {
      label: "라운지 커뮤니티 멤버",
      leftVal: `${left.members.toLocaleString()}명`,
      rightVal: `${right.members.toLocaleString()}명`,
    },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-7">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t.nav.home}</span>
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="nb-btn bg-[#FDE047] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{copiedLink ? "링크 복사됨" : "비교 링크 복사"}</span>
          </button>
          <a
            href={`/api/og/vs?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(right.slug)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>OG 카드 보기</span>
          </a>
          <button
            type="button"
            onClick={handleDownloadScoreboardPng}
            disabled={exportingPng}
            className="nb-btn bg-[#A3E635] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportingPng ? "PNG 생성 중..." : "PNG 저장"}</span>
          </button>
          <Link
            href={`/univ/${left.slug}`}
            className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{left.shortName} 라운지</span>
          </Link>
          <Link
            href={`/univ/${right.slug}`}
            className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{right.shortName} 라운지</span>
          </Link>
        </div>
      </div>

      {/* 1. Spacious, High-Contrast Logo vs Logo Hero Scoreboard */}
      <section ref={scoreboardRef} className="nb-box bg-white p-6 sm:p-10 space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="bg-[#FDE047] border border-[#18181B] rounded-md px-2.5 py-0.5 text-xs font-black">
            HEAD-TO-HEAD COMPARISON
          </span>
          <span className="bg-stone-100 border border-stone-200 rounded-lg px-3 py-1 text-xs sm:text-sm font-bold text-stone-600 tabular">
            {stats.dataSource === "estimated"
              ? "Yield 모델 추정 · 첫 실측 기록 참여 가능"
              : `실측 표본 n=${stats.totalAdmitted.toLocaleString()} · 95% CI ${stats.ciMargin}`}
          </span>
        </div>

        <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-center">
          {pickText(left.name, lang)} <span className="text-stone-400">vs</span>{" "}
          {pickText(right.name, lang)}
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-11 gap-6 items-center">
          {/* Left School */}
          <div className="md:col-span-5 bg-[#FAFAF9] border border-stone-200 rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
            <UniversityEmblem
              shortName={left.shortName}
              color={left.color}
              logoUrl={left.logoUrl}
              countryCode={left.countryCode}
              size="xl"
            />
            <div className="space-y-0.5">
              <div className="text-lg sm:text-xl font-black">{leftDisplay}</div>
              <div className="text-xs font-semibold text-stone-500">
                {left.city}, {left.country}
              </div>
            </div>
            <div>
              <div
                className="text-5xl sm:text-6xl font-black tabular leading-none"
                style={{ color: leftWins ? left.color : "#71717A" }}
              >
                {stats.leftPct}%
              </div>
              <div className="text-xs font-bold text-stone-500 mt-1.5">
                {stats.choseLeft > 0 ? `${stats.choseLeft}명 선택` : "선택 비율"}
              </div>
            </div>
            {allUnis.length > 0 && (
              <div className="w-full pt-1 text-left">
                <UniversityAutocomplete
                  universities={allUnis}
                  selectedSlug={left.slug}
                  excludeSlug={right.slug}
                  onSelect={(u) => navigatePair(u.slug, right.slug)}
                  placeholder="대학 A 변경..."
                />
              </div>
            )}
          </div>

          {/* Center VS + Swap */}
          <div className="md:col-span-1 flex md:flex-col items-center justify-center gap-3">
            <div className="w-14 h-14 rounded-full bg-[#18181B] text-[#FDE047] flex items-center justify-center font-black text-lg shadow-md">
              VS
            </div>
            <button
              type="button"
              onClick={() => navigatePair(right.slug, left.slug)}
              className="border border-stone-300 hover:border-[#18181B] bg-white rounded-lg px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              title="좌우 바꾸기"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Right School */}
          <div className="md:col-span-5 bg-[#FAFAF9] border border-stone-200 rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
            <UniversityEmblem
              shortName={right.shortName}
              color={right.color}
              logoUrl={right.logoUrl}
              countryCode={right.countryCode}
              size="xl"
            />
            <div className="space-y-0.5">
              <div className="text-lg sm:text-xl font-black">{rightDisplay}</div>
              <div className="text-xs font-semibold text-stone-500">
                {right.city}, {right.country}
              </div>
            </div>
            <div>
              <div
                className="text-5xl sm:text-6xl font-black tabular leading-none"
                style={{ color: !leftWins ? right.color : "#71717A" }}
              >
                {stats.rightPct}%
              </div>
              <div className="text-xs font-bold text-stone-500 mt-1.5">
                {stats.choseRight > 0 ? `${stats.choseRight}명 선택` : "선택 비율"}
              </div>
            </div>
            {allUnis.length > 0 && (
              <div className="w-full pt-1 text-left">
                <UniversityAutocomplete
                  universities={allUnis}
                  selectedSlug={right.slug}
                  excludeSlug={left.slug}
                  onSelect={(u) => navigatePair(left.slug, u.slug)}
                  placeholder="대학 B 변경..."
                />
              </div>
            )}
          </div>
        </div>

        {/* Full-Width Sleek Split Bar */}
        <div className="h-11 rounded-xl border-2 border-[#18181B] bg-stone-100 flex text-sm font-black tabular overflow-hidden">
          <div
            className="flex items-center pl-4 text-white truncate"
            style={{ width: `${stats.leftPct}%`, backgroundColor: left.color }}
          >
            {leftDisplay} {stats.leftPct}%
          </div>
          <div
            className="flex items-center justify-end pr-4 text-white truncate"
            style={{ width: `${stats.rightPct}%`, backgroundColor: right.color }}
          >
            {stats.rightPct}% {rightDisplay}
          </div>
        </div>

        <div className="bg-[#18181B] text-white rounded-xl px-5 py-3.5 text-xs sm:text-sm font-semibold flex flex-wrap items-center justify-between gap-3">
          <span>
            두 대학에 동시 합격하셨나요? 익명으로 최종 등록 대학을 기록하면 통계가 실시간으로 정교해집니다.
          </span>
          <Link
            href={`/crossadmit/register?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(
              right.slug
            )}`}
            className="bg-[#A3E635] text-[#111111] rounded-lg px-4 py-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 shrink-0"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>이 조합으로 내 선택 기록하기 →</span>
          </Link>
        </div>
      </section>

      {/* 2. RAW SELECTION DATASET TABLE (IMMEDIATELY BELOW VS SCOREBOARD) */}
      <section id="raw-data" className="nb-box bg-white overflow-hidden">
        <div className="px-5 py-4 bg-[#18181B] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[#FDE047]" />
            <div>
              <h2 className="text-base sm:text-lg font-black">
                실제 선택 로우 데이터 자세히 보기 ({totalPairCount.toLocaleString()}건)
              </h2>
              <p className="text-xs text-stone-300 font-medium">
                {leftDisplay} · {rightDisplay} 동시합격자의 연도·전형·최종선택·스펙·후기 원본 데이터 (행 클릭 시 원문 펼침)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={
                data.rawPageHref ||
                `/raw?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(right.slug)}`
              }
              className="bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] rounded-lg px-3.5 py-1.5 text-xs font-black"
            >
              전용 페이지에서 쫙 보기 →
            </Link>
            <Link
              href="/raw"
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-lg px-3 py-1.5 text-xs font-bold"
            >
              전체 5,000+ 데이터
            </Link>
          </div>
        </div>

        {/* Inline Filters: Enrolled Choice + Year + Admission Type + Specs + Search */}
        <div className="p-4 bg-[#FAFAF9] border-b border-stone-200 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setChoiceFilter("ALL");
                  setRawVisible(15);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-black cursor-pointer transition ${
                  choiceFilter === "ALL"
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300"
                }`}
              >
                전체 ({pairSubmissions.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setChoiceFilter("LEFT");
                  setRawVisible(15);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-black cursor-pointer transition ${
                  choiceFilter === "LEFT"
                    ? "text-white border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300"
                }`}
                style={choiceFilter === "LEFT" ? { backgroundColor: left.color } : undefined}
              >
                {left.shortName} 선택 ({choiceCounts.left})
              </button>
              <button
                type="button"
                onClick={() => {
                  setChoiceFilter("RIGHT");
                  setRawVisible(15);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-black cursor-pointer transition ${
                  choiceFilter === "RIGHT"
                    ? "text-white border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300"
                }`}
                style={choiceFilter === "RIGHT" ? { backgroundColor: right.color } : undefined}
              >
                {right.shortName} 선택 ({choiceCounts.right})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={yearFilter}
                onChange={(e) => {
                  setYearFilter(e.target.value);
                  setRawVisible(15);
                }}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold"
              >
                <option value="ALL">전체 연도</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}년
                  </option>
                ))}
              </select>

              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setRawVisible(15);
                }}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold"
              >
                <option value="ALL">전체 전형</option>
                {availableTypes.map((tp) => (
                  <option key={tp} value={tp}>
                    {tp}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setSpecsOnly((v) => !v);
                  setRawVisible(15);
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-black cursor-pointer ${
                  specsOnly
                    ? "bg-[#38BDF8] text-[#111111] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300"
                }`}
              >
                스펙 포함만
              </button>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={rawQuery}
                  onChange={(e) => {
                    setRawQuery(e.target.value);
                    setRawVisible(15);
                  }}
                  placeholder="학과·내신·수능·후기 검색..."
                  className="rounded-lg border border-stone-300 bg-white pl-8 pr-3 py-1.5 text-xs font-bold w-48 focus:outline-none focus:border-[#18181B]"
                />
              </div>
            </div>
          </div>
        </div>

        {filteredRawRows.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <div className="text-sm font-black text-stone-700">
              {pairSubmissions.length === 0
                ? "아직 이 조합의 개별 실측 기록이 없습니다. 첫 번째 동시합격 선택을 기록해 보세요!"
                : "선택한 필터 조건에 맞는 기록이 없습니다."}
            </div>
            {pairSubmissions.length === 0 && (
              <Link
                href={`/crossadmit/register?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(
                  right.slug
                )}`}
                className="nb-btn inline-flex items-center gap-1.5 bg-[#A3E635] px-4 py-2 text-xs font-black mt-2"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>첫 기록 남기기 →</span>
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className="bg-stone-100 border-b-2 border-[#18181B] text-xs font-black text-stone-700 whitespace-nowrap">
                    <th className="w-8 px-2.5 py-3 text-center">#</th>
                    <th className="px-3 py-3 text-left">연도</th>
                    <th className="px-3 py-3 text-left">전형</th>
                    <th className="px-3 py-3 text-left">최종 선택 (대학 · 전공)</th>
                    <th className="px-3 py-3 text-left">함께 합격한 대학</th>
                    <th className="px-3 py-3 text-left">스펙 (내신 · 수능 · GPA · 장학)</th>
                    <th className="px-3 py-3 text-left">선택 사유 / 후기</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {filteredRawRows.slice(0, rawVisible).map((s) => {
                    const isLeftChoice =
                      s.choiceSide === "LEFT" ||
                      (!s.choiceSide &&
                        (s.registeredSlug === left.slug || s.registeredUniversity === left.name.ko));
                    const isRightChoice =
                      s.choiceSide === "RIGHT" ||
                      (!s.choiceSide &&
                        (s.registeredSlug === right.slug || s.registeredUniversity === right.name.ko));
                    const choiceColor = isLeftChoice
                      ? left.color
                      : isRightChoice
                        ? right.color
                        : "#18181B";
                    const matchedUniLogo = allUnis.find(
                      (u) => u.slug === s.registeredSlug || u.name.ko === s.registeredUniversity
                    )?.logoUrl;
                    const choiceLogo =
                      s.registeredLogoUrl ||
                      matchedUniLogo ||
                      (isLeftChoice ? left.logoUrl : isRightChoice ? right.logoUrl : undefined);
                    const enrolledDisplay = s.registeredNameLocalized
                      ? formatUniversityName(s.registeredNameLocalized, lang, s.registeredRegion)
                      : s.registeredUniversity;
                    const expanded = expandedRawId === s.id;
                    const specParts = [
                      s.specs?.gpa || "",
                      s.specs?.testScore || "",
                      s.specs?.apIb || "",
                      s.specs?.scholarship ? `🏆 ${s.specs.scholarship}` : "",
                    ].filter(Boolean);
                    const others =
                      s.admittedDetails && s.admittedDetails.length > 0
                        ? s.admittedDetails
                            .filter((d) => d.slug !== s.registeredSlug && d.displayName !== s.registeredUniversity)
                            .map((d) =>
                              lang === "ko"
                                ? formatUniversityName(d.name, lang, d.region)
                                : d.shortName || formatUniversityName(d.name, lang, d.region)
                            )
                        : s.admittedUniversities.filter((u) => u !== s.registeredUniversity);
                    const reviewText = s.review || s.quote || "";

                    return (
                      <React.Fragment key={s.id}>
                        <tr
                          onClick={() => setExpandedRawId(expanded ? null : s.id)}
                          className={`cursor-pointer transition ${
                            expanded ? "bg-[#FFFBEB]" : "hover:bg-stone-50"
                          }`}
                        >
                          <td className="px-2.5 py-3 text-center text-stone-400">
                            {expanded ? (
                              <ChevronDown className="w-4 h-4 inline text-[#111111]" />
                            ) : (
                              <ChevronRight className="w-4 h-4 inline" />
                            )}
                          </td>
                          <td className="px-3 py-3 font-mono font-bold tabular whitespace-nowrap">
                            {s.year || "—"}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <span className="bg-stone-100 border border-stone-300 rounded px-2 py-0.5 text-[11px] font-bold text-stone-700">
                              {s.admissionType || "수시/정시"}
                            </span>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              {choiceLogo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={choiceLogo}
                                  alt={s.registeredUniversity}
                                  className="w-6 h-6 object-contain bg-white border border-stone-300 rounded p-0.5 shrink-0"
                                />
                              ) : (
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: choiceColor }}
                                />
                              )}
                              <div>
                                <div className="font-black" style={{ color: choiceColor }}>
                                  {enrolledDisplay}
                                </div>
                                <div className="text-[11px] font-semibold text-stone-500">
                                  {s.registeredMajor || (lang === "ko" ? "전공 미상" : "Undeclared")}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap gap-1 max-w-[230px]">
                              {others.slice(0, 3).map((o, idx) => (
                                <span
                                  key={idx}
                                  className="bg-stone-100 border border-stone-300 rounded px-1.5 py-0.5 text-[11px] font-semibold text-stone-700 whitespace-nowrap"
                                >
                                  {o}
                                </span>
                              ))}
                              {others.length > 3 && (
                                <span className="text-[11px] font-mono text-stone-400">
                                  +{others.length - 3}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 font-mono text-xs font-semibold text-stone-800 whitespace-nowrap max-w-[230px] truncate">
                            {specParts.length > 0 ? specParts.slice(0, 2).join(" · ") : "—"}
                          </td>
                          <td className="px-3 py-3 text-xs text-stone-600 max-w-[260px] truncate">
                            {reviewText || "—"}
                          </td>
                        </tr>

                        {expanded && (
                          <tr className="bg-[#FFFBEB] border-b border-stone-300">
                            <td colSpan={7} className="p-4 sm:p-5 space-y-3">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                                <div className="bg-white border border-stone-300 rounded-xl p-3 space-y-1.5">
                                  <div className="text-[10px] font-mono font-bold text-stone-500">
                                    ADMISSION RESULT ({s.year || "—"} · {s.admissionType || "일반"})
                                  </div>
                                  <div className="font-black text-sm" style={{ color: choiceColor }}>
                                    ✓ 최종 선택: {s.registeredUniversity} ({s.registeredMajor})
                                  </div>
                                  <div className="text-stone-600 font-semibold">
                                    동시 합격 ({others.length}곳): {others.join(", ")}
                                  </div>
                                </div>

                                <div className="bg-white border border-stone-300 rounded-xl p-3 space-y-1.5">
                                  <div className="text-[10px] font-mono font-bold text-stone-500">
                                    SPECS & BACKGROUND
                                  </div>
                                  <div className="font-mono font-bold text-stone-800">
                                    {specParts.length > 0 ? specParts.join(" · ") : "스펙 미기재"}
                                  </div>
                                  {s.specs?.extracurriculars && s.specs.extracurriculars.length > 0 && (
                                    <div className="flex flex-wrap gap-1 pt-1">
                                      {s.specs.extracurriculars.map((ec, i) => (
                                        <span
                                          key={i}
                                          className="bg-stone-100 border border-stone-200 rounded px-1.5 py-0.5 text-[11px] font-semibold inline-flex items-center gap-0.5"
                                        >
                                          <Award className="w-3 h-3 text-stone-500" />
                                          {ec}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                <div className="bg-white border border-stone-300 rounded-xl p-3 space-y-1.5">
                                  <div className="text-[10px] font-mono font-bold text-stone-500">
                                    FULL REVIEW / SELECTION REASON
                                  </div>
                                  <p className="text-xs sm:text-sm font-medium text-stone-800 leading-relaxed">
                                    {reviewText ? `“${reviewText}”` : "등록된 후기가 없습니다."}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
                                <div className="flex gap-2">
                                  <Link
                                    href={s.detailHref || `/card/${s.id}`}
                                    className="nb-btn bg-[#18181B] text-[#FDE047] px-3 py-1.5 text-xs"
                                  >
                                    개별 상세 페이지 →
                                  </Link>
                                  <Link
                                    href={`/card/${s.id}`}
                                    className="nb-btn bg-white px-3 py-1.5 text-xs"
                                  >
                                    입시 기록 카드
                                  </Link>
                                </div>
                                <span className="font-mono text-[10px] text-stone-500">
                                  ID: {s.id}
                                </span>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {rawVisible < filteredRawRows.length && (
              <div className="p-3.5 bg-[#FAFAF9] border-t border-stone-200 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setRawVisible(filteredRawRows.length)}
                  className="nb-btn bg-[#18181B] text-[#FDE047] px-5 py-2 text-xs font-black cursor-pointer"
                >
                  전체 {filteredRawRows.length.toLocaleString()}건 한 번에 다 펼치기 (현재{" "}
                  {Math.min(rawVisible, filteredRawRows.length)}건)
                </button>
                <Link
                  href={
                    data.rawPageHref ||
                    `/raw?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(right.slug)}`
                  }
                  className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-2 text-xs font-black"
                >
                  로우 데이터 전용 페이지에서 크게 보기 →
                </Link>
              </div>
            )}
          </>
        )}
      </section>

      {/* 3. AUTOMATIC GENERAL INFO SIDE-BY-SIDE COMPARISON TABLE */}
      <section className="nb-box bg-white overflow-hidden">
        <div className="px-5 py-4 bg-[#111111] text-[#FDE047] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-black">두 대학 일반 정보 한눈에 비교</h2>
          <span className="text-xs font-bold text-stone-300">
            전 세계 144개 대학 DB 기반 자동 비교표
          </span>
        </div>

        {/* Campus Photos Side-by-Side */}
        <div className="grid grid-cols-1 md:grid-cols-2 border-b-[3px] border-[#111111]">
          {[left, right].map((u, idx) => (
            <div
              key={u.slug}
              className={`p-4 flex flex-col gap-3 ${idx === 0 ? "md:border-r-[3px] border-[#111111]" : ""}`}
            >
              <div
                className="h-44 relative border-[2.5px] border-[#111111] p-3.5 flex flex-col justify-between text-white overflow-hidden"
                style={{ background: u.coverGradient }}
              >
                {u.coverPhotoUrl && !imgErr[u.slug] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={u.coverPhotoUrl}
                    alt={u.name.en}
                    onError={() => setImgErr((p) => ({ ...p, [u.slug]: true }))}
                    className="absolute inset-0 w-full h-full object-cover opacity-75"
                  />
                )}
                <div className="relative z-10 flex justify-between items-center text-xs font-black">
                  <span className="bg-[#111111] text-[#FDE047] px-2 py-0.5">{u.shortName}</span>
                  <span className="bg-white text-[#111111] border border-[#111111] px-2 py-0.5">
                    {u.country}
                  </span>
                </div>
                <div className="relative z-10 flex items-end gap-2.5 self-start max-w-full">
                  {u.logoUrl && (
                    <div className="w-14 h-14 bg-white border-2 border-[#111111] shadow-[3px_3px_0px_#111111] p-2 flex items-center justify-center shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={u.logoUrl}
                        alt={u.shortName}
                        className="max-w-full max-h-full w-auto h-auto object-contain"
                      />
                    </div>
                  )}
                  <div className="bg-[#111111]/85 px-3 py-1.5 min-w-0">
                    <div className="text-sm font-black truncate">
                      {formatUniversityName(u.name, lang, u.countryCode)}
                    </div>
                    <div className="text-[11px] text-stone-300 flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {u.city}, {u.country}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <p className="text-xs font-semibold text-stone-700 leading-relaxed">
                {pickText(u.description, lang)}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/univ/${u.slug}`}
                  className="nb-btn bg-[#FDE047] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{u.shortName} 라운지 바로가기 →</span>
                </Link>
                <a
                  href={u.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
                >
                  <span>공식 사이트</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* Structured Spec Rows */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-[#FEF9C3] border-b-[2.5px] border-[#111111]">
                <th className="text-left p-3.5 font-black w-1/4 border-r-2 border-[#111111]">비교 항목</th>
                <th className="text-left p-3.5 font-black w-[37.5%] border-r-2 border-[#111111]">
                  {leftDisplay}
                </th>
                <th className="text-left p-3.5 font-black w-[37.5%]">
                  {rightDisplay}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-[#111111]/15">
              {specRows.map((row) => (
                <tr key={row.label} className="hover:bg-[#FFFBEB]">
                  <td className="p-3.5 font-black text-stone-700 bg-[#FFFBEB]/70 border-r-2 border-[#111111]/20">
                    {row.label}
                  </td>
                  <td className="p-3.5 font-bold border-r-2 border-[#111111]/20">{row.leftVal}</td>
                  <td className="p-3.5 font-bold">{row.rightVal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Side-by-Side Majors Comparison */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[left, right].map((u) => (
          <div key={u.slug} className="nb-box bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black inline-flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" />
                <span>
                  {formatUniversityName(u.name, lang, u.countryCode)} 대표 학과 ({u.majors.length})
                </span>
              </h3>
              <span
                className="w-3 h-3 rounded-full border border-[#111111]"
                style={{ backgroundColor: u.color }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {u.majors.map((m) => (
                <span
                  key={m.name}
                  className="text-xs font-bold bg-[#FFFBEB] border-2 border-[#111111] px-2.5 py-1"
                >
                  {lang === "ko" ? m.name : m.nameEn}
                </span>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* 4. Sub-Breakdown & Selection Reasons */}
      {subBreakdown.length > 0 && (
        <section className="nb-box bg-white p-5 space-y-3">
          <h2 className="text-base font-black">세부 학과 · 전형별 선택 비율</h2>
          {subBreakdown.map((sub, i) => (
            <div key={i} className="space-y-1">
              <div className="flex justify-between text-xs font-black tabular">
                <span>
                  {sub.label} <span className="text-stone-400 font-bold">(n={sub.n})</span>
                </span>
                <span>
                  {sub.leftPct}% : {sub.rightPct}%
                </span>
              </div>
              <div className="h-4 border-2 border-[#111111] flex overflow-hidden">
                <div style={{ width: `${sub.leftPct}%`, backgroundColor: left.color }} />
                <div style={{ width: `${sub.rightPct}%`, backgroundColor: right.color }} />
              </div>
            </div>
          ))}
        </section>
      )}

      {(reasonsLeft.length > 0 || reasonsRight.length > 0) && (
        <section id="selection-reasons" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-[#111111]">
                {lang === "en"
                  ? "Selection Reasons & Student Reviews"
                  : "합격자 선택 사유 · 실제 후기 비교"}
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-stone-500">
                {lang === "en"
                  ? "Filter by direct cross-admit decisions or topic keywords, and expand to read full reviews."
                  : "직접 동시합격 사유와 해당 대학 합격자 후기를 키워드별로 필터링하고 더 보기로 끝까지 읽어보세요."}
              </p>
            </div>
            <span className="text-xs font-black text-stone-500 tabular">
              {leftDisplay} {reasonsLeft.length}건 · {rightDisplay} {reasonsRight.length}건
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <ReasonColumnPanel
              uni={left}
              displayName={leftDisplay}
              reasons={reasonsLeft}
              registerHref={`/crossadmit/register?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(right.slug)}`}
              lang={lang}
            />
            <ReasonColumnPanel
              uni={right}
              displayName={rightDisplay}
              reasons={reasonsRight}
              registerHref={`/crossadmit/register?left=${encodeURIComponent(right.slug)}&right=${encodeURIComponent(left.slug)}`}
              lang={lang}
            />
          </div>
        </section>
      )}

      {/* 5. Side-by-Side Official Notices & News */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[left, right].map((u) => (
          <div key={u.slug} className="nb-box bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b-2 border-[#111111] pb-2">
              <h3 className="text-sm font-black inline-flex items-center gap-1.5">
                <Bell className="w-4 h-4" />
                <span>{formatUniversityName(u.name, lang, u.countryCode)} 최근 공지 · 뉴스</span>
              </h3>
              <Link href={`/univ/${u.slug}`} className="text-xs font-black underline">
                전체 보기 →
              </Link>
            </div>
            <div className="space-y-2.5">
              {u.notices.slice(0, 2).map((n) => (
                <div key={n.id} className="bg-[#FFFBEB] border-2 border-[#111111] p-3 space-y-1">
                  <div className="flex justify-between text-[11px] font-black">
                    <span className="bg-[#FDE047] border border-[#111111] px-1.5 tabular">
                      {n.dday} · {n.tag}
                    </span>
                    <span className="text-stone-500">{n.date}</span>
                  </div>
                  <div className="text-xs font-black leading-snug">{pickText(n.title, lang)}</div>
                </div>
              ))}
              {u.news.slice(0, 1).map((nw) => (
                <div key={nw.id} className="bg-white border-2 border-[#111111] p-3 space-y-1">
                  <div className="text-[11px] font-black text-blue-700 inline-flex items-center gap-1">
                    <Newspaper className="w-3 h-3" />
                    <span>
                      {nw.source} · {nw.date}
                    </span>
                  </div>
                  <div className="text-xs font-bold leading-snug">{pickText(nw.title, lang)}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* 7. Related Comparisons */}
      {relatedPairs.length > 0 && (
        <section className="nb-box bg-[#FEF9C3] p-5 space-y-3">
          <h2 className="text-sm font-black">비슷한 대학 비교 더 보기</h2>
          <div className="flex flex-wrap gap-2">
            {relatedPairs.map((rp) => (
              <Link
                key={rp.pairSlug}
                href={`/vs/${rp.pairSlug}`}
                className="nb-btn bg-white px-3 py-2 text-xs font-black"
              >
                {pickText(rp.leftName, lang)} vs {pickText(rp.rightName, lang)} →
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
