"use client";

import React, { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Database,
  Search,
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FilePlus2,
  BarChart3,
  Plus,
  X,
  Sparkles,
} from "lucide-react";
import type { LiveWireRecord } from "@/app/api/livewire/route";
import UniversityEmblem from "./UniversityEmblem";
import { useApp } from "./AppContext";
import { formatUniversityName } from "@/lib/i18n";

interface CompanionSchool {
  slug: string;
  name: string;
  shortName: string;
  color: string;
  logoUrl?: string;
  count: number;
}

interface SchoolStatsPayload {
  total: number;
  enrolled: number;
  coAdmitOther: number;
  topCompanions: CompanionSchool[];
}

export default function SchoolRawDbPanel({
  schoolSlug,
  schoolName,
  schoolShortName,
  schoolColor,
  initialRows = 12,
  onCountLoaded,
}: {
  schoolSlug: string;
  schoolName: string;
  schoolShortName: string;
  schoolColor: string;
  initialRows?: number;
  onCountLoaded?: (count: number) => void;
}) {
  const { lang } = useApp();
  const [records, setRecords] = useState<LiveWireRecord[]>([]);
  const [stats, setStats] = useState<SchoolStatsPayload | null>(null);
  const [typeFacets, setTypeFacets] = useState<Array<{ label: string; count: number }>>([]);
  const [loading, setLoading] = useState(true);

  const [roleFilter, setRoleFilter] = useState<"ALL" | "ENROLLED" | "CO_ADMIT">("ALL");
  const [companionSlug, setCompanionSlug] = useState<string | null>(null);
  const [yearFilter, setYearFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [specsOnly, setSpecsOnly] = useState<boolean>(false);
  const [query, setQuery] = useState<string>("");
  const [visibleCount, setVisibleCount] = useState<number>(initialRows);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setRoleFilter("ALL");
    setCompanionSlug(null);
    setYearFilter("ALL");
    setTypeFilter("ALL");
    setSpecsOnly(false);
    setQuery("");
    setVisibleCount(initialRows);
    setExpandedId(null);

    fetch(`/api/livewire?school=${encodeURIComponent(schoolSlug)}`)
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json.success) {
          const list: LiveWireRecord[] = json.records || [];
          setRecords(list);
          setStats(json.schoolStats || null);
          setTypeFacets(json.admissionTypeFacets || []);
          if (onCountLoaded) onCountLoaded(list.length);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolSlug, initialRows]);

  const availableYears = useMemo(() => {
    const set = new Set<number>();
    for (const r of records) {
      if (r.year) set.add(r.year);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [records]);

  const activeCompanion = useMemo(
    () => stats?.topCompanions.find((c) => c.slug === companionSlug) || null,
    [stats, companionSlug]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      const isEnrolledHere = r.registeredSlug?.toLowerCase() === schoolSlug.toLowerCase();
      if (roleFilter === "ENROLLED" && !isEnrolledHere) return false;
      if (roleFilter === "CO_ADMIT" && isEnrolledHere) return false;

      if (companionSlug) {
        const hasComp =
          r.registeredSlug?.toLowerCase() === companionSlug.toLowerCase() ||
          r.alsoAdmitted.some((a) => a.slug?.toLowerCase() === companionSlug.toLowerCase());
        if (!hasComp) return false;
      }

      if (yearFilter !== "ALL" && String(r.year) !== yearFilter) return false;
      if (typeFilter !== "ALL" && r.admissionType !== typeFilter) return false;
      if (specsOnly && !r.gpa && !r.testScore && !r.scholarship) return false;

      if (q) {
        const hay = [
          r.registeredUniversity,
          r.registeredShort,
          r.major,
          r.admissionType,
          r.gpa || "",
          r.testScore || "",
          r.scholarship || "",
          r.review || "",
          ...r.alsoAdmitted.map((a) => `${a.name} ${a.shortName}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [records, schoolSlug, roleFilter, companionSlug, yearFilter, typeFilter, specsOnly, query]);

  const rawPageHref = companionSlug
    ? `/raw?left=${encodeURIComponent(schoolSlug)}&right=${encodeURIComponent(companionSlug)}`
    : `/raw?school=${encodeURIComponent(schoolSlug)}`;

  const registerHref = companionSlug
    ? `/crossadmit/register?left=${encodeURIComponent(schoolSlug)}&right=${encodeURIComponent(
        companionSlug
      )}`
    : `/crossadmit/register?left=${encodeURIComponent(schoolSlug)}`;

  const visibleRows = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - visibleRows.length);

  return (
    <section id="school-raw-db" className="nb-box bg-white overflow-hidden">
      {/* Dark Header Ribbon */}
      <div className="bg-[#18181B] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-0.5 text-xs font-black">
            <Database className="w-3.5 h-3.5" />
            <span>자동 연동 합격 DB</span>
          </span>
          <h2 className="text-base sm:text-lg font-black tracking-tight">
            {schoolName} 포함 실제 합격 · 복수합격 로우 데이터
          </h2>
          <span className="rounded-md bg-white/10 border border-white/15 px-2.5 py-0.5 text-xs font-black tabular text-[#FDE047]">
            {loading ? "로딩중..." : `${filtered.length.toLocaleString()}건`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={rawPageHref}
            className="rounded-lg bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] px-3 py-1.5 text-xs font-black"
          >
            전용 페이지에서 쫙 보기 →
          </Link>
          <Link
            href={registerHref}
            className="rounded-lg bg-[#A3E635] hover:bg-[#bef264] text-[#111111] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>내 합격 기록 추가</span>
          </Link>
        </div>
      </div>

      {/* Inline Filter Bar */}
      <div className="p-3.5 sm:p-4 bg-[#FAFAF9] border-b border-stone-200 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Enrolled vs Co-admit role pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setRoleFilter("ALL");
                setVisibleCount(initialRows);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                roleFilter === "ALL"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
              }`}
            >
              전체 포함 ({(stats?.total ?? records.length).toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleFilter("ENROLLED");
                setVisibleCount(initialRows);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                roleFilter === "ENROLLED"
                  ? "text-white border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
              }`}
              style={roleFilter === "ENROLLED" ? { backgroundColor: schoolColor } : undefined}
            >
              ✓ {schoolShortName} 최종 등록 ({(stats?.enrolled ?? 0).toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleFilter("CO_ADMIT");
                setVisibleCount(initialRows);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                roleFilter === "CO_ADMIT"
                  ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
              }`}
            >
              합격 후 타교 선택 ({(stats?.coAdmitOther ?? 0).toLocaleString()})
            </button>
          </div>

          {/* Year + Type + Specs + Search */}
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setVisibleCount(initialRows);
              }}
              className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-bold"
            >
              <option value="ALL">전체 연도</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  {y}학년도
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setVisibleCount(initialRows);
              }}
              className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-bold max-w-[145px]"
            >
              <option value="ALL">전체 전형</option>
              {typeFacets.map((t) => (
                <option key={t.label} value={t.label}>
                  {t.label} ({t.count})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setSpecsOnly((v) => !v);
                setVisibleCount(initialRows);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer ${
                specsOnly
                  ? "bg-[#38BDF8] text-[#111111] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300"
              }`}
            >
              스펙 포함
            </button>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleCount(initialRows);
                }}
                placeholder="학과·내신·수능·후기 검색..."
                className="rounded-lg border border-stone-300 bg-white pl-8 pr-2.5 py-1 text-xs font-bold w-48 focus:outline-none focus:border-[#18181B]"
              />
            </div>
          </div>
        </div>

        {/* Companion Co-Admitted Schools Strip */}
        {stats && stats.topCompanions.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/80 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-black text-stone-500">동시합격 조합으로 좁히기:</span>
              {stats.topCompanions.map((comp) => {
                const active = companionSlug === comp.slug;
                return (
                  <button
                    key={comp.slug}
                    type="button"
                    onClick={() => {
                      setCompanionSlug(active ? null : comp.slug);
                      setVisibleCount(initialRows);
                    }}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-bold cursor-pointer transition ${
                      active
                        ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                        : "bg-white hover:bg-[#FEF9C3] border-stone-200 hover:border-[#18181B] text-stone-700"
                    }`}
                  >
                    {active ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3 text-stone-400" />}
                    {comp.logoUrl && (
                      <span className="w-3.5 h-3.5 rounded bg-white p-[1px] inline-flex items-center justify-center shrink-0">
                        <img
                          src={comp.logoUrl}
                          alt={comp.shortName}
                          loading="lazy"
                          className="w-full h-full object-contain"
                        />
                      </span>
                    )}
                    <span>{comp.name}</span>
                    <span className="opacity-70 tabular">({comp.count})</span>
                  </button>
                );
              })}
            </div>

            {activeCompanion && (
              <Link
                href={`/vs/${encodeURIComponent(schoolSlug)}-vs-${encodeURIComponent(
                  activeCompanion.slug
                )}`}
                className="inline-flex items-center gap-1 rounded-md bg-[#18181B] text-[#FDE047] px-2.5 py-1 text-[11px] font-black shrink-0"
              >
                <BarChart3 className="w-3 h-3" />
                <span>
                  {schoolShortName} vs {activeCompanion.shortName} 통계 →
                </span>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Table Content */}
      {loading ? (
        <div className="p-10 text-center text-xs sm:text-sm font-bold text-stone-500">
          {schoolName} 합격·복수합격 로우 데이터를 불러오는 중입니다...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center space-y-3">
          <div className="text-sm font-black text-stone-700">
            {records.length === 0
              ? `아직 ${schoolName}의 개별 합격 기록이 없습니다. 첫 번째 기록을 남겨보세요!`
              : "선택한 필터 조건에 맞는 기록이 없습니다."}
          </div>
          <Link
            href={registerHref}
            className="nb-btn inline-flex items-center gap-1.5 bg-[#A3E635] text-[#111111] px-4 py-2 text-xs font-black"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>{schoolName} 첫 합격 기록 남기기 →</span>
          </Link>
        </div>
      ) : (
        <>
          {/* Mobile Zero-Horizontal-Scroll Card Feed (< 768px) */}
          <div className="md:hidden divide-y divide-stone-200">
            {visibleRows.map((row) => {
              const isExpanded = expandedId === row.id;
              const specTags = [
                row.gpa ? `내신/GPA ${row.gpa}` : null,
                row.testScore || null,
                row.apIb || null,
              ].filter(Boolean) as string[];
              const regDisplay = row.registeredNameLocalized
                ? formatUniversityName(row.registeredNameLocalized, lang, row.registeredRegion)
                : row.registeredUniversity;

              return (
                <article
                  key={`m-school-${row.id}`}
                  onClick={() => setExpandedId(isExpanded ? null : row.id)}
                  className={`p-3.5 space-y-2 cursor-pointer transition ${
                    isExpanded ? "bg-[#FEFCE8]" : "bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-xs font-black text-stone-800 tabular">{row.year}</span>
                      <span className="rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700">
                        {row.admissionType && row.admissionType !== "-" ? row.admissionType : "일반"}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-black tabular border ${
                          row.offerCount >= 4
                            ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                            : row.offerCount === 3
                            ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                            : row.offerCount === 2
                            ? "bg-sky-50 text-sky-900 border-sky-200"
                            : "bg-stone-50 text-stone-500 border-stone-200"
                        }`}
                      >
                        {row.offerCount >= 2 ? `${row.offerCount}관왕` : "단독"}
                      </span>
                    </div>
                    <Link
                      href={row.detailHref}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-black text-[#111111] shrink-0"
                    >
                      <span>상세</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>

                  <div className="flex items-start gap-2">
                    <UniversityEmblem
                      shortName={row.registeredShort}
                      color={row.registeredColor}
                      logoUrl={row.registeredLogoUrl}
                      countryCode={row.registeredCountryCode}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[14.5px] font-black text-[#111111] flex items-center gap-1 flex-wrap break-words">
                        <span>{regDisplay}</span>
                        {row.verified && <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                      </div>
                      <div className="text-xs font-semibold text-stone-500 break-words">{row.major}</div>
                    </div>
                  </div>

                  {row.alsoAdmitted.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[11px] font-black text-stone-400">함께 합격</span>
                      {row.alsoAdmitted.map((other) => {
                        const isCurrentSchool = other.slug?.toLowerCase() === schoolSlug.toLowerCase();
                        return (
                          <span
                            key={`m-${row.id}-${other.name}`}
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold ${
                              isCurrentSchool
                                ? "bg-[#FEF08A] border-[#18181B] text-[#111111] font-black"
                                : "bg-white border-stone-200 text-stone-700"
                            }`}
                          >
                            {other.logoUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={other.logoUrl}
                                alt={other.shortName}
                                loading="lazy"
                                className="w-3.5 h-3.5 object-contain shrink-0"
                              />
                            )}
                            <span>{other.shortName}</span>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {(specTags.length > 0 || row.scholarship) && (
                    <div className="flex flex-wrap gap-1">
                      {specTags.map((sp, i) => (
                        <span
                          key={i}
                          className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[11px] font-bold text-sky-900"
                        >
                          {sp}
                        </span>
                      ))}
                      {row.scholarship && (
                        <span className="rounded bg-lime-100 border border-lime-300 px-1.5 py-0.5 text-[11px] font-bold text-lime-900">
                          {row.scholarship}
                        </span>
                      )}
                    </div>
                  )}

                  <p className={`text-[13px] font-medium text-stone-700 leading-relaxed break-words ${isExpanded ? "" : "line-clamp-3"}`}>
                    {row.review || (row.offerCount >= 2 ? "복수합격 후 최종 선택 등록" : "합격 기록")}
                  </p>
                </article>
              );
            })}
          </div>

          {/* Desktop Full Table (>= 768px) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFAF9] border-b border-stone-200 text-[11px] font-black text-stone-500">
                  <th className="py-2.5 px-3 w-[60px]">연도</th>
                  <th className="py-2.5 px-2.5 w-[98px]">전형</th>
                  <th className="py-2.5 px-2.5 w-[68px]">합격수</th>
                  <th className="py-2.5 px-3 min-w-[200px]">최종 선택 (대학·전공)</th>
                  <th className="py-2.5 px-3 min-w-[180px]">함께 합격한 대학</th>
                  <th className="py-2.5 px-3 min-w-[155px]">스펙 (내신·수능·GPA)</th>
                  <th className="py-2.5 px-3 min-w-[220px]">선택 사유 / 후기</th>
                  <th className="py-2.5 px-2 w-[40px]" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs">
                {visibleRows.map((row) => {
                  const isExpanded = expandedId === row.id;
                  const specTags = [
                    row.gpa ? `내신/GPA ${row.gpa}` : null,
                    row.testScore || null,
                    row.apIb || null,
                  ].filter(Boolean) as string[];

                  return (
                    <Fragment key={row.id}>
                      <tr
                        onClick={() => setExpandedId(isExpanded ? null : row.id)}
                        className={`cursor-pointer transition ${
                          isExpanded ? "bg-[#FEFCE8]" : "hover:bg-stone-50"
                        }`}
                      >
                        <td className="py-2.5 px-3 font-black tabular text-stone-800 align-top">
                          {row.year}
                        </td>
                        <td className="py-2.5 px-2.5 align-top">
                          <span className="inline-block rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700 whitespace-nowrap">
                            {row.admissionType && row.admissionType !== "-" ? row.admissionType : "일반"}
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 align-top whitespace-nowrap">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-black tabular border ${
                              row.offerCount >= 4
                                ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                                : row.offerCount === 3
                                ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                                : row.offerCount === 2
                                ? "bg-sky-50 text-sky-900 border-sky-200"
                                : "bg-stone-50 text-stone-500 border-stone-200"
                            }`}
                          >
                            {row.offerCount >= 2 ? `${row.offerCount}관왕` : "단독"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <div className="flex items-start gap-2">
                            <UniversityEmblem
                              shortName={row.registeredShort}
                              color={row.registeredColor}
                              logoUrl={row.registeredLogoUrl}
                              countryCode={row.registeredCountryCode}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-black text-[#111111] flex items-center gap-1 flex-wrap leading-snug">
                                <span>
                                  {row.registeredNameLocalized
                                    ? formatUniversityName(row.registeredNameLocalized, lang, row.registeredRegion)
                                    : row.registeredUniversity}
                                </span>
                                {row.verified && (
                                  <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                )}
                              </div>
                              <div className="text-[11px] font-semibold text-stone-500 truncate max-w-[180px]">
                                {row.major}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          {row.alsoAdmitted.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {row.alsoAdmitted.map((other) => {
                                const isCurrentSchool =
                                  other.slug?.toLowerCase() === schoolSlug.toLowerCase();
                                return (
                                  <span
                                    key={`${row.id}-${other.name}`}
                                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold ${
                                      isCurrentSchool
                                        ? "bg-[#FEF08A] border-[#18181B] text-[#111111] font-black"
                                        : "bg-white border-stone-200 text-stone-700"
                                    }`}
                                  >
                                    {other.logoUrl && (
                                      <img
                                        src={other.logoUrl}
                                        alt={other.shortName}
                                        loading="lazy"
                                        className="w-3.5 h-3.5 object-contain shrink-0"
                                      />
                                    )}
                                    <span>{other.shortName}</span>
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-[11px] text-stone-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <div className="flex flex-wrap gap-1">
                            {specTags.slice(0, 2).map((sp, i) => (
                              <span
                                key={i}
                                className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[11px] font-bold text-sky-900"
                              >
                                {sp}
                              </span>
                            ))}
                            {row.scholarship && (
                              <span className="rounded bg-lime-100 border border-lime-300 px-1.5 py-0.5 text-[11px] font-bold text-lime-900">
                                {row.scholarship}
                              </span>
                            )}
                            {specTags.length === 0 && !row.scholarship && (
                              <span className="text-[11px] text-stone-400">-</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 align-top text-stone-700 font-medium leading-relaxed">
                          <p className="line-clamp-2">
                            {row.review || (
                              <span className="text-stone-400">
                                {row.offerCount >= 2 ? "복수합격 후 최종 선택 등록" : "합격 기록"}
                              </span>
                            )}
                          </p>
                        </td>
                        <td className="py-2.5 px-2 align-top text-center">
                          <div className="inline-flex items-center gap-0.5">
                            <Link
                              href={row.detailHref}
                              onClick={(e) => e.stopPropagation()}
                              className="p-1 rounded hover:bg-stone-200 text-stone-500 hover:text-[#111111]"
                              title="개별 상세 페이지 (로고 트로피 보드)"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-[#111111]" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
                            )}
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-[#FEFCE8]/80">
                          <td colSpan={8} className="px-4 py-3.5 border-t border-amber-200">
                            <div className="space-y-2.5 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[11px] font-black">
                                    {row.year}학년도 · {row.admissionType}
                                  </span>
                                  <span className="font-black text-[#111111]">
                                    최종 선택: {row.registeredUniversity} ({row.major})
                                  </span>
                                </div>
                                <Link
                                  href={row.detailHref}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#18181B] bg-white hover:bg-[#FDE047] px-2.5 py-1 text-[11px] font-black"
                                >
                                  <span>합격 로고 트로피 상세 보기</span>
                                  <ExternalLink className="w-3 h-3" />
                                </Link>
                              </div>

                              {row.alsoAdmitted.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-black text-stone-500">
                                    전체 합격 ({row.offerCount}관왕):
                                  </span>
                                  <span className="inline-flex items-center gap-1 rounded bg-[#18181B] text-white px-2 py-0.5 text-[11px] font-black">
                                    ✓ {row.registeredUniversity}
                                  </span>
                                  {row.alsoAdmitted.map((other) => (
                                    <span
                                      key={other.name}
                                      className="inline-flex items-center gap-1 rounded bg-white border border-stone-300 px-2 py-0.5 text-[11px] font-bold text-stone-700"
                                    >
                                      {other.logoUrl && (
                                        <img
                                          src={other.logoUrl}
                                          alt={other.shortName}
                                          loading="lazy"
                                          className="w-3.5 h-3.5 object-contain"
                                        />
                                      )}
                                      <span>{other.name}</span>
                                    </span>
                                  ))}
                                </div>
                              )}

                              {row.review && (
                                <div className="rounded-lg bg-white border border-stone-200 p-3 text-xs font-medium text-stone-800 leading-relaxed whitespace-pre-line">
                                  {row.review}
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
          </div>

          {/* Footer: One-Click Expand All + Dedicated Page + Contribute CTA */}
          <div className="px-4 py-3 bg-[#FAFAF9] border-t border-stone-200 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {remaining > 0 ? (
                <button
                  type="button"
                  onClick={() => setVisibleCount(filtered.length)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#18181B] bg-[#18181B] text-[#FDE047] px-3.5 py-1.5 text-xs font-black cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    전체 {filtered.length.toLocaleString()}건 여기서 다 펼치기 (+{remaining.toLocaleString()}건)
                  </span>
                </button>
              ) : (
                <span className="font-bold text-stone-500">
                  {schoolName} 조건 일치 {filtered.length.toLocaleString()}건 모두 표시 중
                </span>
              )}
              <Link
                href={rawPageHref}
                className="rounded-lg border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] px-3 py-1.5 text-xs font-black"
              >
                로우 데이터 전용 페이지에서 크게 보기 →
              </Link>
            </div>

            <Link
              href={registerHref}
              className="inline-flex items-center gap-1 font-black text-[#111111] hover:underline"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>나도 {schoolShortName} 합격·복수합격 기록 남기기 →</span>
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
