"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Trophy,
  Search,
  Swords,
  Database,
  Flame,
  ArrowUpRight,
  Building2,
  Globe2,
} from "lucide-react";
import { useApp } from "./AppContext";
import UniversityEmblem from "./UniversityEmblem";
import { formatUniversityName, getDefaultRegionForLang } from "@/lib/i18n";
import { getUi12 } from "@/lib/locales12";
import { COUNTRY_LABELS_KO } from "@/lib/usNewsRankings";
import type { RankedUniversityRow } from "@/app/api/rankings/route";

const REGION_IDS = [
  "ALL",
  "US",
  "JP",
  "KR",
  "CA",
  "EU",
  "CN",
  "IN",
  "ASIA",
  "AU",
  "LATAM",
  "MEA",
] as const;

export default function GlobalRankingsClient() {
  const { lang, langChangeNonce, t } = useApp();
  const ui = getUi12(lang);

  const [region, setRegion] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const rParam = sp.get("region")?.toUpperCase();
      if (rParam && (REGION_IDS as readonly string[]).includes(rParam)) return rParam;
    }
    return getDefaultRegionForLang(lang);
  });
  const [sort, setSort] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const sParam = sp.get("sort")?.toLowerCase();
      if (sParam && ["preference", "winrate", "usnews", "samples"].includes(sParam)) return sParam;
    }
    return "preference";
  });

  // Auto-sync region only when user explicitly switches language via navbar (langChangeNonce > 0)
  useEffect(() => {
    if (langChangeNonce > 0) {
      setRegion(getDefaultRegionForLang(lang));
    }
  }, [lang, langChangeNonce]);
  const [search, setSearch] = useState(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("q") || "";
    }
    return "";
  });
  const [page, setPage] = useState(() => {
    if (typeof window !== "undefined") {
      const p = parseInt(new URLSearchParams(window.location.search).get("page") || "1", 10);
      if (Number.isFinite(p) && p >= 1) return p;
    }
    return 1;
  });
  const isFirstFetchRef = useRef(true);
  const urlMountedRef = useRef(false);

  // Sync region / sort / search / page to URL so Browser Back from /univ or /vs restores exact page & filters!
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!urlMountedRef.current) {
      urlMountedRef.current = true;
      return;
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("region", region);
      if (sort !== "preference") url.searchParams.set("sort", sort);
      else url.searchParams.delete("sort");
      if (search.trim()) url.searchParams.set("q", search.trim());
      else url.searchParams.delete("q");
      if (page > 1) url.searchParams.set("page", String(page));
      else url.searchParams.delete("page");
      const nextHref = `${url.pathname}${url.search}${url.hash}`;
      const curHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextHref !== curHref) {
        window.history.replaceState(window.history.state, "", nextHref);
      }
    } catch {
      // ignore
    }
  }, [region, sort, search, page]);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<RankedUniversityRow[]>([]);
  const [meta, setMeta] = useState({
    totalUniversities: 7054,
    totalCountries: 120,
    totalCrossAdmitRecords: 0,
    totalAdmissionsRecords: 0,
    regionCounts: {} as Record<string, number>,
  });

  const sorts = [
    { id: "preference", label: t.rankings.sortPreference, icon: Trophy },
    { id: "winrate", label: t.rankings.sortWinrate, icon: Swords },
    { id: "usnews", label: lang === "ko" ? "🏅 US News · 국가 순위순" : "🏅 US News & Country Rank", icon: Globe2 },
    { id: "samples", label: t.rankings.sortSamples, icon: Database },
  ];

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ region, sort });
    if (search.trim()) params.set("q", search.trim());

    fetch(`/api/rankings?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data.success) return;
        setRows(data.rankings || []);
        setMeta({
          totalUniversities: data.totalUniversities || 7054,
          totalCountries: data.totalCountries || 120,
          totalCrossAdmitRecords: data.totalCrossAdmitRecords || 0,
          totalAdmissionsRecords: data.totalAdmissionsRecords || 0,
          regionCounts: data.regionCounts || {},
        });
        if (isFirstFetchRef.current) {
          isFirstFetchRef.current = false;
        } else {
          setPage(1);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [region, sort, search]);

  const pageSize = 40;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pagedRows = rows.slice((page - 1) * pageSize, page * pageSize);

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-5">
      {/* Hero Banner */}
      <section className="nb-box bg-[#18181B] text-white p-5 sm:p-7 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-0.5 text-[11px] font-black tracking-wide">
                {t.rankings.badge}
              </span>
              <span className="rounded-md bg-white/10 text-stone-200 border border-white/20 px-2.5 py-0.5 text-[11px] font-bold">
                {meta.totalUniversities.toLocaleString()} {t.rankings.universitiesUnit} · {meta.totalCountries} {t.rankings.countriesUnit}
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
              {t.rankings.title}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 font-medium leading-relaxed">
              {t.rankings.desc}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-center">
              <div className="text-[10px] font-bold text-stone-400">
                {t.rankings.statCrossAdmit}
              </div>
              <div className="text-lg font-black text-[#FDE047] tabular">
                {meta.totalCrossAdmitRecords.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-center">
              <div className="text-[10px] font-bold text-stone-400">
                {t.rankings.statAdmissions}
              </div>
              <div className="text-lg font-black text-[#A3E635] tabular">
                {meta.totalAdmissionsRecords.toLocaleString()}
              </div>
            </div>
            <Link
              href="/tier"
              className="nb-btn bg-[#A3E635] text-[#111111] px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5"
            >
              <Trophy className="w-4 h-4" />
              <span>{ui.tools.tierTabBands}</span>
            </Link>
          </div>
        </div>

        {/* Rankings Sub-Menu Bar (Rate % Bands + 16-School World Cup) */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/15">
          <span className="rounded-lg bg-[#FDE047] text-[#111111] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5" />
            <span>{ui.lounge.rankingsTitle}</span>
          </span>
          <Link
            href="/tier"
            className="rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5 transition"
          >
            <span>📊</span>
            <span>{ui.tools.tierTabBands}</span>
          </Link>
          <Link
            href="/tier?tab=bracket"
            className="rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5 transition"
          >
            <span>⚔️</span>
            <span>{ui.tools.tierTabWorldCup}</span>
          </Link>
        </div>
      </section>

      {/* Filters & Sort */}
      <section className="nb-box bg-white p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.rankings.searchPlaceholder}
              className="w-full rounded-xl border-2 border-[#18181B] bg-[#FAFAF9] pl-9 pr-3 py-2 text-xs sm:text-sm font-bold text-[#111111] focus:outline-none focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {sorts.map((s) => {
              const active = sort === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSort(s.id)}
                  className={`rounded-xl border-2 px-3 py-2 text-xs font-black cursor-pointer transition ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                      : "bg-white text-stone-700 border-stone-200 hover:border-[#18181B]"
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {REGION_IDS.map((rid) => {
            const active = region === rid;
            const cnt = meta.regionCounts[rid];
            return (
              <button
                key={rid}
                type="button"
                onClick={() => setRegion(rid)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                  active
                    ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                    : "bg-[#FAFAF9] text-stone-700 border-stone-200 hover:border-stone-500"
                }`}
              >
                <span>{t.regions[rid]}</span>
                {cnt != null && <span className="ml-1 opacity-65 tabular">({cnt})</span>}
              </button>
            );
          })}
        </div>
      </section>

      {/* Leaderboard Table */}
      <section className="nb-box bg-white overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm font-black text-stone-500">
            {t.rankings.loading}
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="p-12 text-center text-sm font-bold text-stone-500">
            {t.rankings.empty}
          </div>
        ) : (
          <>
            {/* Mobile Zero-Horizontal-Scroll Ranking Cards (< 768px) */}
            <div className="md:hidden divide-y divide-stone-200">
              {pagedRows.map((u, idx) => {
                const rank = (page - 1) * pageSize + idx + 1;
                const displayName = formatUniversityName(u.name, lang, u.countryCode || u.region);
                const rivalLabel = u.topRival
                  ? lang === "ko" && u.topRival.region === "KR"
                    ? u.topRival.nameKo
                    : u.topRival.nameEn
                  : null;
                const cInfo = COUNTRY_LABELS_KO[u.countryCode] || {
                  flag: "🌐",
                  ko: u.country,
                  en: u.country,
                };
                const countryLabel = lang === "ko" ? cInfo.ko : cInfo.en;
                const showUsNat = u.countryCode === "US" && u.usNewsNationalRank != null;

                return (
                  <article key={`m-rank-${u.slug}`} className="p-3.5 space-y-2.5 bg-white">
                    <div className="flex items-start justify-between gap-2.5">
                      <Link href={`/univ/${u.slug}`} className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-lg font-black tabular text-xs shrink-0 ${
                            rank === 1
                              ? "bg-[#FDE047] text-[#111111] border-2 border-[#18181B]"
                              : rank === 2
                              ? "bg-stone-200 text-[#111111] border border-stone-400"
                              : rank === 3
                              ? "bg-amber-200 text-[#111111] border border-amber-500"
                              : "bg-stone-100 text-stone-600"
                          }`}
                        >
                          {rank}
                        </span>
                        <UniversityEmblem
                          shortName={u.shortName}
                          color={u.color}
                          logoUrl={u.logoUrl}
                          countryCode={u.countryCode}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-black text-[14.5px] text-[#111111] leading-snug break-words">
                            {displayName}
                          </div>
                          <div className="text-[11px] font-semibold text-stone-500 truncate">
                            {cInfo.flag} {u.city}, {countryLabel}
                          </div>
                        </div>
                      </Link>
                      <div className="text-right shrink-0">
                        <div className="text-base font-black tabular text-[#111111]">
                          {u.preferenceScore.toFixed(1)}%
                        </div>
                        <div className="text-[10px] font-bold text-stone-400 tabular">
                          {lang === "ko" ? "크로스어드밋 스코어" : "CrossAdmit Score"} {u.yieldRate}%
                        </div>
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-stone-200 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(8, u.preferenceScore))}%`,
                          backgroundColor: u.color || "#18181B",
                        }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {u.caTotal > 0 && (
                          <span className="rounded bg-stone-100 border border-stone-200 px-2 py-0.5 font-black text-[#111111] tabular">
                            {lang === "ko" ? "맞대결" : "H2H"} {u.caWinRate}% (n={u.caTotal})
                          </span>
                        )}
                        <span className="rounded bg-indigo-50 border border-indigo-200 px-2 py-0.5 font-bold text-indigo-800 tabular">
                          {showUsNat
                            ? `${countryLabel} #${u.usNewsNationalRank}`
                            : u.usNewsGlobalRank != null
                            ? `US News #${u.usNewsGlobalRank}`
                            : u.countryRank != null
                            ? `${countryLabel} #${u.countryRank}`
                            : countryLabel}
                        </span>
                        <Link
                          href={`/raw?school=${encodeURIComponent(u.slug)}`}
                          className="rounded bg-white border border-stone-200 px-2 py-0.5 font-bold text-stone-700 tabular"
                        >
                          DB {u.admissionsCount.toLocaleString()}
                        </Link>
                      </div>

                      {u.topRival && rivalLabel && (
                        <Link
                          href={`/vs/${encodeURIComponent(u.slug)}-vs-${encodeURIComponent(u.topRival.slug)}`}
                          className="rounded-lg border border-[#18181B] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-black text-[#111111] inline-flex items-center gap-1"
                        >
                          <span>vs {rivalLabel}</span>
                          <ArrowUpRight className="w-3 h-3 shrink-0" />
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Full Table (>= 768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-[#18181B] bg-[#FAFAF9] text-[11px] font-black text-stone-500 uppercase">
                  <th className="py-3 px-3.5 w-14 text-center">#</th>
                  <th className="py-3 px-3.5">{t.rankings.colUniv}</th>
                  <th className="py-3 px-3.5 w-44">{t.rankings.colPrefIndex}</th>
                  <th className="py-3 px-3.5 w-36">{t.rankings.colDirectH2h}</th>
                  <th className="py-3 px-3.5 w-44">
                    {lang === "ko" ? "US News · 국내 순위" : "US News & Domestic Rank"}
                  </th>
                  <th className="py-3 px-3.5 w-24 text-right">{t.rankings.colDb}</th>
                  <th className="py-3 px-3.5 w-48 text-right">{t.rankings.colTopRival}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-xs">
                {pagedRows.map((u, idx) => {
                  const rank = (page - 1) * pageSize + idx + 1;
                  const displayName = formatUniversityName(u.name, lang, u.countryCode || u.region);
                  const rivalLabel = u.topRival
                    ? lang === "ko" && u.topRival.region === "KR"
                      ? u.topRival.nameKo
                      : u.topRival.nameEn
                    : null;

                  return (
                    <tr key={u.slug} className="hover:bg-[#FFFBEB]/60 transition">
                      <td className="py-3 px-3.5 text-center">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-lg font-black tabular text-xs ${
                            rank === 1
                              ? "bg-[#FDE047] text-[#111111] border-2 border-[#18181B]"
                              : rank === 2
                              ? "bg-stone-200 text-[#111111] border border-stone-400"
                              : rank === 3
                              ? "bg-amber-200 text-[#111111] border border-amber-500"
                              : "text-stone-500"
                          }`}
                        >
                          {rank}
                        </span>
                      </td>

                      <td className="py-3 px-3.5">
                        <Link href={`/univ/${u.slug}`} className="flex items-center gap-3 group min-w-[200px]">
                          <UniversityEmblem
                            shortName={u.shortName}
                            color={u.color}
                            logoUrl={u.logoUrl}
                            countryCode={u.countryCode}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-black text-sm text-[#111111] group-hover:underline truncate">
                              {displayName}
                            </div>
                            <div className="text-[11px] font-semibold text-stone-500 truncate">
                              {u.city}, {u.country}
                            </div>
                          </div>
                        </Link>
                      </td>

                      <td className="py-3 px-3.5">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between font-black tabular">
                            <span className="text-[#111111]">{u.preferenceScore.toFixed(1)}%</span>
                            <span className="text-[10px] text-stone-400">
                              {lang === "ko" ? "스코어" : "Score"} {u.yieldRate}%
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-stone-200 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(8, u.preferenceScore))}%`,
                                backgroundColor: u.color || "#18181B",
                              }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3.5 tabular">
                        {u.caTotal > 0 ? (
                          <div>
                            <div className="font-black text-[#111111]">
                              {u.caWinRate}% <span className="text-stone-400 font-bold">(n={u.caTotal})</span>
                            </div>
                            <div className="text-[10px] font-bold text-stone-500">
                              {u.caWins}W – {u.caLosses}L
                            </div>
                          </div>
                        ) : (
                          <span className="text-stone-400 font-semibold">—</span>
                        )}
                      </td>

                      <td className="py-3 px-3.5 tabular">
                        {(() => {
                          const cInfo = COUNTRY_LABELS_KO[u.countryCode] || {
                            flag: "🌐",
                            ko: u.country,
                            en: u.country,
                          };
                          const countryLabel = lang === "ko" ? cInfo.ko : cInfo.en;
                          const showUsNat =
                            u.countryCode === "US" && u.usNewsNationalRank != null;

                          return (
                            <div className="space-y-0.5">
                              <div className="inline-flex items-center gap-1 font-black text-[#111111]">
                                <span>{cInfo.flag}</span>
                                <span>
                                  {showUsNat
                                    ? u.usNewsNationalType === "LAC"
                                      ? `${countryLabel} LAC #${u.usNewsNationalRank}`
                                      : `${countryLabel} #${u.usNewsNationalRank}`
                                    : u.countryRank != null
                                    ? `${countryLabel} #${u.countryRank}`
                                    : countryLabel}
                                </span>
                              </div>
                              <div className="text-[10px] font-bold">
                                {u.usNewsGlobalRank != null ? (
                                  <span
                                    className={
                                      u.usNewsGlobalRank <= 50
                                        ? "text-indigo-700"
                                        : u.usNewsGlobalRank <= 200
                                        ? "text-stone-700"
                                        : "text-stone-500"
                                    }
                                  >
                                    {lang === "ko"
                                      ? `US News 세계 #${u.usNewsGlobalRank}`
                                      : `US News Global #${u.usNewsGlobalRank}`}
                                  </span>
                                ) : showUsNat && u.usNewsNationalType === "LAC" ? (
                                  <span className="text-indigo-700">
                                    {lang === "ko"
                                      ? `US News 리버럴아츠 #${u.usNewsNationalRank}`
                                      : `US News LAC #${u.usNewsNationalRank}`}
                                  </span>
                                ) : u.countryTotal != null && u.countryTotal > 1 ? (
                                  <span className="text-stone-400">
                                    {lang === "ko"
                                      ? `크로스어드밋 국내 #${u.countryRank} / ${u.countryTotal}개교`
                                      : `CrossAdmit #${u.countryRank} of ${u.countryTotal} in ${cInfo.en}`}
                                  </span>
                                ) : (
                                  <span className="text-stone-400">
                                    {lang === "ko" ? "국가 대표 대학" : "National Flagship"}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </td>

                      <td className="py-3 px-3.5 text-right tabular">
                        <Link
                          href={`/raw?school=${encodeURIComponent(u.slug)}`}
                          className="font-black text-[#111111] hover:underline"
                        >
                          {u.admissionsCount.toLocaleString()}
                          {t.rankings.recordsUnit}
                        </Link>
                      </td>

                      <td className="py-3 px-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {u.topRival && rivalLabel ? (
                            <Link
                              href={`/vs/${encodeURIComponent(u.slug)}-vs-${encodeURIComponent(
                                u.topRival.slug
                              )}`}
                              className="rounded-lg border border-[#18181B] bg-[#FFFBEB] hover:bg-[#FDE047] px-2.5 py-1 text-[11px] font-black text-[#111111] inline-flex items-center gap-1 max-w-[160px]"
                              title={`${displayName} vs ${rivalLabel} (n=${u.topRival.total})`}
                            >
                              <span className="truncate">vs {rivalLabel}</span>
                              <ArrowUpRight className="w-3 h-3 shrink-0" />
                            </Link>
                          ) : (
                            <Link
                              href={`/univ/${u.slug}`}
                              className="rounded-lg border border-stone-300 bg-white hover:border-[#18181B] px-2.5 py-1 text-[11px] font-bold text-stone-700 inline-flex items-center gap-1"
                            >
                              <Building2 className="w-3 h-3" />
                              <span>{t.rankings.loungeBtn}</span>
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="border-t border-stone-200 bg-[#FAFAF9] px-4 py-3 flex items-center justify-between text-xs font-bold">
            <span className="text-stone-500 tabular">
              {(page - 1) * pageSize + 1}–{Math.min(rows.length, page * pageSize)} / {rows.length.toLocaleString()} {t.rankings.showingOf}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-stone-300 bg-white disabled:opacity-40 px-3 py-1 font-black cursor-pointer"
              >
                ←
              </button>
              <span className="px-2 font-black tabular">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-stone-300 bg-white disabled:opacity-40 px-3 py-1 font-black cursor-pointer"
              >
                →
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Bottom Discovery Banner */}
      <section className="nb-box bg-[#FDE047] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-sm sm:text-base font-black text-[#111111] flex items-center gap-1.5">
            <Globe2 className="w-4 h-4" />
            <span>{t.rankings.bottomTitle}</span>
          </div>
          <p className="text-xs font-bold text-[#111111]/75">
            {t.rankings.bottomDesc}
          </p>
        </div>
        <Link
          href="/crossadmit/register"
          className="nb-btn bg-[#18181B] text-[#FDE047] px-5 py-2.5 text-xs font-black whitespace-nowrap"
        >
          {t.rankings.bottomCta}
        </Link>
      </section>
    </main>
  );
}
