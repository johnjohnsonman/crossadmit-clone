"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import type { Lang, UniversityProfile } from "@/lib/types";
import type { VsReasonItem, ReasonDriverStat } from "@/lib/vsReasons";
import { getVsCopy, formatDriverTagLocalized, tpl } from "@/lib/vsI18n";

export interface VsReasonsMeta {
  leftTotal: number;
  leftDirectCount: number;
  leftDrivers: ReasonDriverStat[];
  rightTotal: number;
  rightDirectCount: number;
  rightDrivers: ReasonDriverStat[];
}

interface PaginatedReasonsResponse {
  success: boolean;
  items: VsReasonItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  allTotal: number;
  directCount: number;
  drivers: ReasonDriverStat[];
}

function formatDriverTag(tag: string, lang: Lang): string {
  return formatDriverTagLocalized(tag, lang);
}

function getPageNumbers(current: number, total: number): Array<number | "..."> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "..."> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("...");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("...");
  pages.push(total);
  return pages;
}

function ReasonCard({
  item,
  lang,
  onTagClick,
  compact = false,
}: {
  item: VsReasonItem;
  lang: Lang;
  onTagClick?: (tag: string) => void;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const vc = getVsCopy(lang);
  const threshold = compact ? 155 : 260;
  const isLong = item.text.length > threshold;
  const coList =
    item.coAdmitted && item.coAdmitted.length > 0
      ? item.coAdmitted
      : item.also
      ? item.also
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

  return (
    <article className="rounded-xl border border-stone-200 hover:border-[#18181B] bg-[#FFFDF7] p-3.5 space-y-2 transition">
      {/* Row 1: Structured Metadata Badges */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {item.scope === "direct" ? (
            <span className="rounded bg-[#A3E635] border border-[#18181B] px-1.5 py-0.5 text-[10px] font-black text-[#111111]">
              {vc.badgeDirect}
            </span>
          ) : item.scope === "curated" ? (
            <span className="rounded bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[10px] font-black text-amber-900">
              {vc.badgeCurated}
            </span>
          ) : (
            <span className="rounded bg-stone-100 border border-stone-300 px-1.5 py-0.5 text-[10px] font-black text-stone-700">
              {vc.badgeEnrolled}
            </span>
          )}

          {item.year && (
            <span className="rounded bg-stone-800 text-white px-1.5 py-0.5 text-[10px] font-black tabular">
              {item.year}
            </span>
          )}

          <span className="text-xs font-black text-[#111111] truncate max-w-[190px]">
            {item.major || (item.scope === "curated" ? `@${item.user}` : item.user)}
          </span>

          {item.admissionType && (
            <span className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-bold text-sky-900">
              {item.admissionType}
            </span>
          )}

          {item.verified && (
            <CheckCircle2
              className="w-3.5 h-3.5 text-emerald-600 shrink-0"
              aria-label="Verified"
            />
          )}
        </div>

        {item.detailHref && (
          <Link
            href={item.detailHref}
            className="text-[11px] font-black text-stone-500 hover:text-[#111111] hover:underline shrink-0"
          >
            {vc.detailsArrow}
          </Link>
        )}
      </div>

      {/* Row 2: Specs + Co-admitted School Chips */}
      {(item.specSummary || coList.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {item.specSummary && (
            <span className="rounded-md bg-white border border-stone-200 px-2 py-0.5 font-mono font-bold text-stone-700">
              {item.specSummary}
            </span>
          )}
          {coList.length > 0 && (
            <span className="inline-flex flex-wrap items-center gap-1 text-stone-500 font-bold">
              <span className="text-[10px] text-stone-400">
                {vc.alsoPrefix}
              </span>
              {coList.slice(0, 3).map((school, idx) => (
                <span
                  key={`${school}-${idx}`}
                  className="rounded-md bg-white border border-stone-200 px-1.5 py-0.5 text-[10px] font-bold text-stone-700"
                >
                  {school}
                </span>
              ))}
              {coList.length > 3 && (
                <span className="text-[10px] text-stone-400 font-bold">
                  +{coList.length - 3}
                </span>
              )}
            </span>
          )}
        </div>
      )}

      {/* Row 3: Body Text with Clean Clamp + Expand */}
      <div className="space-y-1">
        <p
          className={`text-xs sm:text-[13px] font-medium text-stone-800 leading-relaxed whitespace-pre-line ${
            isLong && !expanded ? (compact ? "line-clamp-3" : "line-clamp-5") : ""
          }`}
        >
          {item.text}
        </p>
        {isLong && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-[11px] font-black text-stone-600 hover:text-[#111111] inline-flex items-center gap-0.5 cursor-pointer"
          >
            <span>
              {expanded ? vc.showLess : vc.readMore}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
            />
          </button>
        )}
      </div>

      {/* Row 4: Clickable Topic Tags */}
      {item.tags && item.tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          {item.tags.map((tg) => (
            <button
              key={tg}
              type="button"
              onClick={() => onTagClick?.(tg)}
              className="rounded-full bg-stone-100 hover:bg-[#FEF08A] px-2 py-0.5 text-[10px] font-bold text-stone-600 hover:text-[#111111] cursor-pointer transition"
            >
              #{formatDriverTag(tg, lang)}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export default function VsReasonsSection({
  left,
  right,
  leftDisplay,
  rightDisplay,
  reasonsLeft,
  reasonsRight,
  reasonsMeta,
  verifiedOnly,
  lang,
}: {
  left: UniversityProfile;
  right: UniversityProfile;
  leftDisplay: string;
  rightDisplay: string;
  reasonsLeft: VsReasonItem[];
  reasonsRight: VsReasonItem[];
  reasonsMeta?: VsReasonsMeta;
  verifiedOnly: boolean;
  lang: Lang;
}) {
  const vc = getVsCopy(lang);
  const leftTotal = reasonsMeta?.leftTotal ?? reasonsLeft.length;
  const rightTotal = reasonsMeta?.rightTotal ?? reasonsRight.length;
  const leftDirect =
    reasonsMeta?.leftDirectCount ??
    reasonsLeft.filter((r) => r.scope === "direct").length;
  const rightDirect =
    reasonsMeta?.rightDirectCount ??
    reasonsRight.filter((r) => r.scope === "direct").length;
  const leftDrivers = reasonsMeta?.leftDrivers ?? [];
  const rightDrivers = reasonsMeta?.rightDrivers ?? [];

  // Dedicated Full Review Explorer Modal (Server-Paginated, Searchable, Sortable)
  const [modalOpen, setModalOpen] = useState(false);
  const [modalSide, setModalSide] = useState<"left" | "right">("left");
  const [modalScope, setModalScope] = useState<"all" | "direct">("all");
  const [modalTag, setModalTag] = useState<string>("ALL");
  const [modalSort, setModalSort] = useState<"recommended" | "newest" | "detailed">(
    "recommended"
  );
  const [modalSearchInput, setModalSearchInput] = useState("");
  const [modalQuery, setModalQuery] = useState("");
  const [modalPage, setModalPage] = useState(1);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalData, setModalData] = useState<PaginatedReasonsResponse | null>(null);

  const openExplorer = (
    side: "left" | "right",
    opts?: { tag?: string; scope?: "all" | "direct" }
  ) => {
    setModalSide(side);
    setModalScope(opts?.scope || "all");
    setModalTag(opts?.tag || "ALL");
    setModalSort("recommended");
    setModalSearchInput("");
    setModalQuery("");
    setModalPage(1);
    setModalOpen(true);
  };

  // Debounce search inside modal
  useEffect(() => {
    if (!modalOpen) return;
    const t = setTimeout(() => {
      setModalQuery(modalSearchInput.trim());
      setModalPage(1);
    }, 220);
    return () => clearTimeout(t);
  }, [modalSearchInput, modalOpen]);

  // ESC to close modal + lock background scroll
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [modalOpen]);

  // Fetch paginated slice from /api/vs/reasons
  useEffect(() => {
    if (!modalOpen) return;
    let cancelled = false;
    setModalLoading(true);
    const params = new URLSearchParams({
      left: left.slug,
      right: right.slug,
      side: modalSide,
      scope: modalScope,
      sort: modalSort,
      page: String(modalPage),
      limit: "10",
    });
    if (verifiedOnly) params.set("verified", "true");
    if (modalTag && modalTag !== "ALL") params.set("tag", modalTag);
    if (modalQuery) params.set("q", modalQuery);

    fetch(`/api/vs/reasons?${params.toString()}`)
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json?.success) {
          setModalData(json);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setModalLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    modalOpen,
    left.slug,
    right.slug,
    modalSide,
    modalScope,
    modalTag,
    modalSort,
    modalQuery,
    modalPage,
    verifiedOnly,
  ]);

  if (leftTotal === 0 && rightTotal === 0) return null;

  const activeModalUni = modalSide === "left" ? left : right;
  const activeModalDisplay = modalSide === "left" ? leftDisplay : rightDisplay;
  const pageList = modalData ? getPageNumbers(modalData.page, modalData.totalPages) : [];

  const renderColumn = (
    side: "left" | "right",
    uni: UniversityProfile,
    otherUni: UniversityProfile,
    displayName: string,
    previewItems: VsReasonItem[],
    total: number,
    directCount: number,
    drivers: ReasonDriverStat[]
  ) => (
    <div className="nb-box bg-white overflow-hidden flex flex-col">
      {/* Brand Header */}
      <div
        className="px-4 py-3 border-b-[2.5px] border-[#111111] text-white flex flex-wrap items-center justify-between gap-2"
        style={{ backgroundColor: uni.color }}
      >
        <h3 className="font-black text-sm sm:text-base truncate">
          {tpl(vc.whySchool, { name: displayName })}
        </h3>
        <div className="flex items-center gap-1.5 shrink-0">
          {directCount > 0 && (
            <button
              type="button"
              onClick={() => openExplorer(side, { scope: "direct" })}
              className="rounded-md bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] px-2 py-0.5 text-[11px] font-black tabular cursor-pointer transition"
            >
              {tpl(vc.directBadgeCount, { n: directCount })}
            </button>
          )}
          <span className="rounded-md bg-black/25 text-white px-2 py-0.5 text-[11px] font-black tabular">
            {tpl(vc.reviewsCount, { n: total })}
          </span>
        </div>
      </div>

      {/* Layer 1: Aggregated Key Decision Drivers Bar Chart (Scales to 10,000+ reviews!) */}
      {drivers.length > 0 && (
        <div className="px-4 py-3 bg-[#FAFAF9] border-b border-stone-200 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-black text-stone-700 inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {tpl(vc.topDriversLabel, { n: total.toLocaleString() })}
              </span>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {drivers.slice(0, 4).map((d) => (
              <button
                key={d.tag}
                type="button"
                onClick={() => openExplorer(side, { tag: d.tag })}
                className="text-left rounded-lg border border-stone-200 hover:border-[#18181B] bg-white px-2.5 py-2 space-y-1 cursor-pointer transition group"
              >
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-black text-stone-800 group-hover:text-[#111111] truncate">
                    #{formatDriverTag(d.tag, lang)}
                  </span>
                  <span className="font-black tabular text-stone-500 shrink-0">
                    {d.pct}% ({d.count})
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(8, d.pct))}%`,
                      backgroundColor: uni.color,
                    }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Layer 2: Fixed Compact Top 3 Representative Reviews (Never bloats page height!) */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between text-[11px] font-bold text-stone-500">
          <span>
            {tpl(vc.topRepReviews, { n: previewItems.length })}
          </span>
          {total > previewItems.length && (
            <button
              type="button"
              onClick={() => openExplorer(side)}
              className="font-black text-[#111111] hover:underline cursor-pointer"
            >
              {tpl(vc.moreReviewsBtn, { n: total - previewItems.length })}
            </button>
          )}
        </div>

        {previewItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-[#FAFAF9] p-5 text-center text-xs font-bold text-stone-500">
            {vc.noReviewsYet}
          </div>
        ) : (
          previewItems.slice(0, 3).map((item) => (
            <ReasonCard
              key={item.id}
              item={item}
              lang={lang}
              compact
              onTagClick={(tg) => openExplorer(side, { tag: tg })}
            />
          ))
        )}
      </div>

      {/* Layer 3 CTA: Open Dedicated Server-Paginated Searchable Explorer Modal */}
      <div className="px-4 py-3 bg-[#FAFAF9] border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => openExplorer(side)}
          className="nb-btn bg-[#18181B] text-[#FDE047] px-3.5 py-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          <span>
            {tpl(vc.exploreAllReviews, { n: total.toLocaleString() })}
          </span>
        </button>

        <Link
          href={`/crossadmit/register?left=${encodeURIComponent(uni.slug)}&right=${encodeURIComponent(
            otherUni.slug
          )}`}
          className="text-xs font-black text-stone-600 hover:text-[#111111] hover:underline inline-flex items-center gap-1"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span>{vc.addMine}</span>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <section id="selection-reasons" className="space-y-3.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#111111]">
              {vc.reasonsSectionTitle}
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-stone-500">
              {vc.reasonsSectionDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openExplorer("left")}
            className="nb-btn bg-[#FDE047] text-[#111111] px-3.5 py-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              {tpl(vc.searchAllReviewsBtn, { n: (leftTotal + rightTotal).toLocaleString() })}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {renderColumn(
            "left",
            left,
            right,
            leftDisplay,
            reasonsLeft,
            leftTotal,
            leftDirect,
            leftDrivers
          )}
          {renderColumn(
            "right",
            right,
            left,
            rightDisplay,
            reasonsRight,
            rightTotal,
            rightDirect,
            rightDrivers
          )}
        </div>
      </section>

      {/* DEDICATED FULL-SCREEN PAGINATED REVIEW EXPLORER MODAL */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white border-[2.5px] border-[#111111] shadow-[8px_8px_0px_#111111] rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header + University Switcher Tabs */}
            <div className="px-4 sm:px-5 py-3.5 bg-[#18181B] text-white flex items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setModalSide("left");
                    setModalTag("ALL");
                    setModalScope("all");
                    setModalPage(1);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs sm:text-sm font-black cursor-pointer transition border ${
                    modalSide === "left"
                      ? "text-white border-white"
                      : "bg-white/10 text-stone-300 border-white/15 hover:bg-white/20"
                  }`}
                  style={
                    modalSide === "left" ? { backgroundColor: left.color } : undefined
                  }
                >
                  {leftDisplay} ({leftTotal.toLocaleString()})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalSide("right");
                    setModalTag("ALL");
                    setModalScope("all");
                    setModalPage(1);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs sm:text-sm font-black cursor-pointer transition border ${
                    modalSide === "right"
                      ? "text-white border-white"
                      : "bg-white/10 text-stone-300 border-white/15 hover:bg-white/20"
                  }`}
                  style={
                    modalSide === "right" ? { backgroundColor: right.color } : undefined
                  }
                >
                  {rightDisplay} ({rightTotal.toLocaleString()})
                </button>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg bg-white/10 hover:bg-white/20 p-1.5 text-white cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sticky Search + Sort + Scope + Topic Chips Toolbar */}
            <div className="px-4 sm:px-5 py-3 bg-[#FAFAF9] border-b border-stone-200 space-y-2.5 shrink-0">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={modalSearchInput}
                    onChange={(e) => setModalSearchInput(e.target.value)}
                    placeholder={tpl(vc.modalSearchPlaceholder, { name: activeModalDisplay })}
                    className="w-full rounded-lg border border-stone-300 bg-white pl-9 pr-8 py-2 text-xs sm:text-sm font-bold focus:outline-none focus:border-[#18181B]"
                  />
                  {modalSearchInput && (
                    <button
                      type="button"
                      onClick={() => setModalSearchInput("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={modalSort}
                    onChange={(e) => {
                      setModalSort(
                        e.target.value as "recommended" | "newest" | "detailed"
                      );
                      setModalPage(1);
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-xs font-black cursor-pointer"
                  >
                    <option value="recommended">
                      {vc.sortRecommended}
                    </option>
                    <option value="newest">
                      {vc.sortNewest}
                    </option>
                    <option value="detailed">
                      {vc.sortDetailed}
                    </option>
                  </select>

                  {(modalData?.directCount ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalScope((s) => (s === "all" ? "direct" : "all"));
                        setModalPage(1);
                      }}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-black cursor-pointer transition whitespace-nowrap ${
                        modalScope === "direct"
                          ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                          : "bg-white text-stone-700 border-stone-300 hover:border-stone-500"
                      }`}
                    >
                      {tpl(vc.directOnlyBtn, { n: modalData?.directCount ?? 0 })}
                    </button>
                  )}
                </div>
              </div>

              {/* Topic Driver Chips */}
              {modalData && modalData.drivers.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setModalTag("ALL");
                      setModalPage(1);
                    }}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border cursor-pointer transition ${
                      modalTag === "ALL"
                        ? "bg-stone-900 text-white border-stone-900"
                        : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                    }`}
                  >
                    {vc.tagAll}
                  </button>
                  {modalData.drivers.map((d) => (
                    <button
                      key={d.tag}
                      type="button"
                      onClick={() => {
                        setModalTag((prev) => (prev === d.tag ? "ALL" : d.tag));
                        setModalPage(1);
                      }}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border cursor-pointer transition ${
                        modalTag === d.tag
                          ? "bg-[#FDE047] text-[#111111] border-[#18181B] font-black"
                          : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                      }`}
                    >
                      #{formatDriverTag(d.tag, lang)} <span className="opacity-70">{d.pct}%</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Scrollable Paginated Results List (Always max 10 DOM nodes!) */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-white">
              {modalLoading ? (
                <div className="py-12 text-center text-xs sm:text-sm font-black text-stone-500">
                  {vc.loadingReviews}
                </div>
              ) : !modalData || modalData.items.length === 0 ? (
                <div className="py-12 text-center space-y-2.5">
                  <p className="text-sm font-black text-stone-600">
                    {vc.noMatchingReviews}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setModalScope("all");
                      setModalTag("ALL");
                      setModalSearchInput("");
                      setModalQuery("");
                      setModalPage(1);
                    }}
                    className="nb-btn bg-[#FDE047] text-[#111111] px-3.5 py-1.5 text-xs font-black cursor-pointer"
                  >
                    {vc.resetFilters}
                  </button>
                </div>
              ) : (
                modalData.items.map((item) => (
                  <ReasonCard
                    key={item.id}
                    item={item}
                    lang={lang}
                    onTagClick={(tg) => {
                      setModalTag((prev) => (prev === tg ? "ALL" : tg));
                      setModalPage(1);
                    }}
                  />
                ))
              )}
            </div>

            {/* Sticky Numbered Pagination Footer (1, 2, 3 ... N — never infinite scroll bloat!) */}
            <div className="px-4 sm:px-5 py-3 bg-[#FAFAF9] border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="text-xs font-bold text-stone-600 tabular">
                {modalData && modalData.total > 0 ? (
                  <>
                    {tpl(vc.showingRange, {
                      start: (modalData.page - 1) * modalData.limit + 1,
                      end: Math.min(modalData.page * modalData.limit, modalData.total),
                      total: modalData.total.toLocaleString(),
                      page: modalData.page,
                      totalPages: modalData.totalPages,
                    })}
                  </>
                ) : (
                  vc.zeroItems
                )}
              </div>

              {modalData && modalData.totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={modalData.page <= 1}
                    onClick={() => setModalPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-stone-300 bg-white disabled:opacity-40 px-2 py-1 text-xs font-black inline-flex items-center gap-0.5 cursor-pointer disabled:cursor-not-allowed hover:border-[#18181B]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{vc.prevPage}</span>
                  </button>

                  {pageList.map((p, idx) =>
                    p === "..." ? (
                      <span
                        key={`dots-${idx}`}
                        className="px-1.5 text-xs font-bold text-stone-400"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setModalPage(p)}
                        className={`min-w-[28px] h-7 rounded-lg border text-xs font-black tabular cursor-pointer transition ${
                          p === modalData.page
                            ? "text-white border-[#18181B]"
                            : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
                        }`}
                        style={
                          p === modalData.page
                            ? { backgroundColor: activeModalUni.color }
                            : undefined
                        }
                      >
                        {p}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    disabled={modalData.page >= modalData.totalPages}
                    onClick={() =>
                      setModalPage((p) => Math.min(modalData.totalPages, p + 1))
                    }
                    className="rounded-lg border border-stone-300 bg-white disabled:opacity-40 px-2 py-1 text-xs font-black inline-flex items-center gap-0.5 cursor-pointer disabled:cursor-not-allowed hover:border-[#18181B]"
                  >
                    <span className="hidden sm:inline">{vc.nextPage}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
