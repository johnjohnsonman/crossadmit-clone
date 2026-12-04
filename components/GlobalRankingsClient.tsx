"use client";

import { useEffect, useState } from "react";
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
import { formatUniversityName } from "@/lib/i18n";
import type { RankedUniversityRow } from "@/app/api/rankings/route";

const REGIONS = [
  { id: "ALL", labelKo: "🌍 전체", labelEn: "🌍 All" },
  { id: "US", labelKo: "🇺🇸 미국", labelEn: "🇺🇸 US" },
  { id: "KR", labelKo: "🇰🇷 한국", labelEn: "🇰🇷 Korea" },
  { id: "UK", labelKo: "🇬🇧 영국", labelEn: "🇬🇧 UK" },
  { id: "EU", labelKo: "🇪🇺 유럽", labelEn: "🇪🇺 Europe" },
  { id: "CA", labelKo: "🇨🇦 캐나다", labelEn: "🇨🇦 Canada" },
  { id: "JP", labelKo: "🇯🇵 일본", labelEn: "🇯🇵 Japan" },
  { id: "CN", labelKo: "🇨🇳 중국", labelEn: "🇨🇳 China" },
  { id: "IN", labelKo: "🇮🇳 인도", labelEn: "🇮🇳 India" },
  { id: "ASIA", labelKo: "🌏 아시아", labelEn: "🌏 Asia" },
  { id: "AU", labelKo: "🇦🇺 호주·NZ", labelEn: "🇦🇺 AU/NZ" },
  { id: "LATAM", labelKo: "🌎 중남미", labelEn: "🌎 LATAM" },
  { id: "MEA", labelKo: "🌍 중동·아프리카", labelEn: "🌍 MEA" },
];

const SORTS = [
  { id: "preference", labelKo: "🏆 Cross-Admit 선호도순", labelEn: "🏆 Preference Index", icon: Trophy },
  { id: "winrate", labelKo: "⚔️ 실측 맞대결 승률순", labelEn: "⚔️ Direct H2H Win %", icon: Swords },
  { id: "samples", labelKo: "📊 최다 합격 표본순", labelEn: "📊 Most Records", icon: Database },
  { id: "selectivity", labelKo: "🔥 공식 입시 난이도순", labelEn: "🔥 Selectivity", icon: Flame },
];

export default function GlobalRankingsClient() {
  const { lang } = useApp();
  const isKo = lang === "ko";

  const [region, setRegion] = useState("ALL");
  const [sort, setSort] = useState("preference");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<RankedUniversityRow[]>([]);
  const [meta, setMeta] = useState({
    totalUniversities: 806,
    totalCountries: 120,
    totalCrossAdmitRecords: 0,
    totalAdmissionsRecords: 0,
    regionCounts: {} as Record<string, number>,
  });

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
          totalUniversities: data.totalUniversities || 806,
          totalCountries: data.totalCountries || 120,
          totalCrossAdmitRecords: data.totalCrossAdmitRecords || 0,
          totalAdmissionsRecords: data.totalAdmissionsRecords || 0,
          regionCounts: data.regionCounts || {},
        });
        setPage(1);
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
                REVEALED PREFERENCE LEADERBOARD
              </span>
              <span className="rounded-md bg-white/10 text-stone-200 border border-white/20 px-2.5 py-0.5 text-[11px] font-bold">
                {meta.totalUniversities} Universities · {meta.totalCountries} Countries
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
              {isKo
                ? "글로벌 Cross-Admit 대학 선호도 랭킹"
                : "Global Cross-Admit Revealed Preference Rankings"}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 font-medium leading-relaxed">
              {isKo
                ? "미국·해외 입시에서 대학의 진짜 선호도를 재는 'Cross-Admit(복수합격 시 실제 선택률)' 지표와 실제 합격 DB·정부 공식 공시를 통합한 전 세계 410개 대학 순위표입니다."
                : "Rankings powered by Revealed Preference (Cross-Admit) — where students admitted to multiple universities actually choose to enroll — combined with live admissions datasets and official government disclosures."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-center">
              <div className="text-[10px] font-bold text-stone-400">
                {isKo ? "동시합격 실측" : "Cross-Admit"}
              </div>
              <div className="text-lg font-black text-[#FDE047] tabular">
                {meta.totalCrossAdmitRecords.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-center">
              <div className="text-[10px] font-bold text-stone-400">
                {isKo ? "실제 합격 DB" : "Admissions DB"}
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
              <span>{isKo ? "내 티어표 만들기" : "Make Your Tier List"}</span>
            </Link>
          </div>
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
              placeholder={
                isKo
                  ? "대학명, 국가, 도시 검색 (예: Stanford, 서울대, Oxford, IIT, 도쿄대)..."
                  : "Search university, city, or country (e.g. Stanford, Oxford, ETH, IIT, SNU)..."
              }
              className="w-full rounded-xl border-2 border-[#18181B] bg-[#FAFAF9] pl-9 pr-3 py-2 text-xs sm:text-sm font-bold text-[#111111] focus:outline-none focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SORTS.map((s) => {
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
                  {isKo ? s.labelKo : s.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {REGIONS.map((r) => {
            const active = region === r.id;
            const cnt = meta.regionCounts[r.id];
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setRegion(r.id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                  active
                    ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                    : "bg-[#FAFAF9] text-stone-700 border-stone-200 hover:border-stone-500"
                }`}
              >
                <span>{isKo ? r.labelKo : r.labelEn}</span>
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
            {isKo ? "전 세계 Cross-Admit 선호도 순위를 집계 중입니다..." : "Computing global Cross-Admit rankings..."}
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="p-12 text-center text-sm font-bold text-stone-500">
            {isKo ? "검색 조건에 맞는 대학이 없습니다." : "No universities match your search."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-[#18181B] bg-[#FAFAF9] text-[11px] font-black text-stone-500 uppercase">
                  <th className="py-3 px-3.5 w-14 text-center">#</th>
                  <th className="py-3 px-3.5">{isKo ? "대학" : "University"}</th>
                  <th className="py-3 px-3.5 w-44">{isKo ? "Cross-Admit 선호 지수" : "Preference Index"}</th>
                  <th className="py-3 px-3.5 w-36">{isKo ? "직접 맞대결 전적" : "Direct H2H"}</th>
                  <th className="py-3 px-3.5 w-36">{isKo ? "공식 입시·재학생" : "Official Stats"}</th>
                  <th className="py-3 px-3.5 w-24 text-right">{isKo ? "합격 DB" : "DB"}</th>
                  <th className="py-3 px-3.5 w-48 text-right">{isKo ? "주요 라이벌 VS" : "Top Rival VS"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-xs">
                {pagedRows.map((u, idx) => {
                  const rank = (page - 1) * pageSize + idx + 1;
                  const displayName = formatUniversityName(u.name, lang, u.region);
                  const rivalLabel = u.topRival
                    ? isKo && u.topRival.region === "KR"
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
                            <span className="text-[10px] text-stone-400">Yield {u.yieldRate}%</span>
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
                        {u.officialStats?.competitionRate != null ? (
                          <div>
                            <span className="font-black text-[#111111]">
                              {u.officialStats.competitionRate}:1
                            </span>
                            <div className="text-[10px] text-stone-500 font-semibold">
                              대학알리미 {u.officialStats.year ?? 2026}
                            </div>
                          </div>
                        ) : u.officialStats?.acceptanceRate != null ? (
                          <div>
                            <span className="font-black text-[#111111]">
                              {u.officialStats.acceptanceRate}% Accept
                            </span>
                            <div className="text-[10px] text-stone-500 font-semibold">
                              IPEDS {u.officialStats.year ?? ""}
                            </div>
                          </div>
                        ) : u.officialStats?.totalStudents != null ? (
                          <div>
                            <span className="font-black text-[#111111]">
                              {u.officialStats.totalStudents.toLocaleString()}
                            </span>
                            <div className="text-[10px] text-stone-500 font-semibold">
                              {isKo ? "공식 재학생" : "Students"}
                            </div>
                          </div>
                        ) : (
                          <span className="text-stone-400 font-semibold">—</span>
                        )}
                      </td>

                      <td className="py-3 px-3.5 text-right tabular">
                        <Link
                          href={`/raw?school=${encodeURIComponent(u.slug)}`}
                          className="font-black text-[#111111] hover:underline"
                        >
                          {u.admissionsCount.toLocaleString()}
                          {isKo ? "건" : ""}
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
                              <span>{isKo ? "라운지" : "Lounge"}</span>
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
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="border-t border-stone-200 bg-[#FAFAF9] px-4 py-3 flex items-center justify-between text-xs font-bold">
            <span className="text-stone-500">
              {isKo
                ? `총 ${rows.length}개교 중 ${(page - 1) * pageSize + 1}–${Math.min(
                    rows.length,
                    page * pageSize
                  )}위`
                : `Showing ${(page - 1) * pageSize + 1}–${Math.min(
                    rows.length,
                    page * pageSize
                  )} of ${rows.length} universities`}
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
            <span>
              {isKo
                ? "내 복수합격 선택이 전 세계 Cross-Admit 순위를 바꿉니다"
                : "Your dual-admit decision shapes global Cross-Admit rankings"}
            </span>
          </div>
          <p className="text-xs font-bold text-[#111111]/75">
            {isKo
              ? "로그인 없이 30초 만에 합격 기록을 남기고 내 목표 대학의 실시간 선택률을 확인하세요."
              : "Submit your real offer choices in 30 seconds — zero login required."}
          </p>
        </div>
        <Link
          href="/crossadmit/register"
          className="nb-btn bg-[#18181B] text-[#FDE047] px-5 py-2.5 text-xs font-black whitespace-nowrap"
        >
          {isKo ? "+ 동시합격 기록 남기기" : "+ Log My Cross-Admit"}
        </Link>
      </section>
    </main>
  );
}
