"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Map as MapIcon,
  Search,
  ArrowRight,
  Database,
  Building2,
  Award,
  Trophy,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "./AppContext";
import { pickText, formatUniversityName, formatShortLabel } from "@/lib/i18n";
import InteractiveVsHero from "./InteractiveVsHero";
import UniversityEmblem from "./UniversityEmblem";
import type { ComputedComparison } from "@/lib/dataStore";
import type { UniversityNotice, WorldRegion } from "@/lib/types";
import type { LiveWireRecord } from "@/app/api/livewire/route";

interface CompactUniversity {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  country: string;
  countryCode: string;
  region: WorldRegion;
  city: string;
  color: string;
  logoUrl?: string;
  yieldRate: number;
  members: number;
  hasMedical: boolean;
  topNotice: UniversityNotice | null;
}

const REGION_FLAG: Record<string, string> = {
  KR: "🇰🇷",
  US: "🇺🇸",
  UK: "🇬🇧",
  CA: "🇨🇦",
  JP: "🇯🇵",
  CN: "🇨🇳",
  ASIA: "🌏",
  EU: "🇪🇺",
  AU: "🇦🇺",
  IN: "🇮🇳",
  LATAM: "🌎",
  MEA: "🌍",
};

export default function CrossAdmitHomeClient() {
  const { lang, verifiedOnly, toggleVerifiedOnly, t } = useApp();
  const [comparisons, setComparisons] = useState<ComputedComparison[]>([]);
  const [universities, setUniversities] = useState<CompactUniversity[]>([]);
  const [recentRaw, setRecentRaw] = useState<LiveWireRecord[]>([]);
  const [totalRawCount, setTotalRawCount] = useState<number>(10041);
  const [category, setCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showAllVs, setShowAllVs] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [caRes, uniRes, rawRes] = await Promise.all([
          fetch(`/api/crossadmit?verified=${verifiedOnly ? "true" : "false"}`),
          fetch("/api/universities?compact=true&includeTracks=true"),
          fetch("/api/livewire"),
        ]);
        const caJson = await caRes.json();
        const uniJson = await uniRes.json();
        const rawJson = await rawRes.json();
        if (!active) return;
        if (caJson.success) setComparisons(caJson.comparisons || []);
        if (uniJson.success) setUniversities(uniJson.universities || []);
        if (rawJson.success) {
          setTotalRawCount(rawJson.summary?.total || rawJson.stats?.ALL || 10041);
          const multi = (rawJson.records || []).filter((r: LiveWireRecord) => r.offerCount >= 2);
          // Show a balanced mix of KR & Global raw dataset rows
          const kr = multi.filter((r: LiveWireRecord) => r.registeredRegion === "KR").slice(0, 4);
          const gl = multi.filter((r: LiveWireRecord) => r.registeredRegion !== "KR").slice(0, 4);
          const mixed: LiveWireRecord[] = [];
          for (let i = 0; i < 4; i++) {
            if (kr[i]) mixed.push(kr[i]);
            if (gl[i]) mixed.push(gl[i]);
          }
          setRecentRaw(mixed);
        }
      } catch (err) {
        console.error("[Home] Load error:", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [verifiedOnly]);

  const uniBySlug = useMemo(
    () => new Map(universities.map((u) => [u.slug, u])),
    [universities]
  );

  const filteredComparisons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return comparisons.filter((c) => {
      if (!c.isCurated && (c.percentage1 === 100 || c.percentage2 === 100)) return false;
      if (category !== "all" && c.category !== category) return false;
      if (!q) return true;
      return (
        c.university1.toLowerCase().includes(q) ||
        c.university2.toLowerCase().includes(q) ||
        c.title.ko.toLowerCase().includes(q) ||
        c.title.en.toLowerCase().includes(q) ||
        c.title.zh.toLowerCase().includes(q) ||
        c.title.ja.toLowerCase().includes(q) ||
        c.tag.toLowerCase().includes(q)
      );
    });
  }, [comparisons, category, searchQuery]);

  const visibleComparisons = showAllVs
    ? filteredComparisons
    : filteredComparisons.slice(0, 12);

  const catKeys = ["all", "medical", "global", "koreaStudy", "rival", "contract"] as const;

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-10">
      {/* 1. CORE HERO: Interactive Logo vs Logo Comparator */}
      <InteractiveVsHero universities={universities} />

      {/* 2. CORE PRODUCT: Focused CrossAdmit VS Grid */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <span className="text-[11px] font-black text-stone-500 uppercase tracking-wider">
              CROSS-ADMIT VS STATISTICS
            </span>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              주요 대학 복수합격 VS 선택 통계
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full border-2 border-[#111111] bg-white pl-8 pr-3 py-1.5 text-xs font-bold focus:outline-none focus:bg-[#FEF9C3]"
              />
            </div>
            <button
              type="button"
              onClick={toggleVerifiedOnly}
              className={`nb-btn px-2.5 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                verifiedOnly ? "bg-[#FDE047] text-[#111111]" : "bg-white text-stone-700"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{verifiedOnly ? "인증 표본만" : "전체 표본"}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {catKeys.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setCategory(key);
                setShowAllVs(false);
              }}
              className={`nb-btn px-3 py-1.5 text-xs font-black cursor-pointer ${
                category === key ? "bg-[#111111] text-[#FDE047]" : "bg-white text-[#111111]"
              }`}
            >
              {t.cats[key]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleComparisons.map((c) => {
            const u1 = c.slug1 ? uniBySlug.get(c.slug1) : undefined;
            const u2 = c.slug2 ? uniBySlug.get(c.slug2) : undefined;
            const targetHref =
              c.slug1 && c.slug2 ? `/vs/${c.slug1}-vs-${c.slug2}` : `/crossadmit/${c.id}`;
            const short1Display = formatShortLabel(c.short1, lang);
            const short2Display = formatShortLabel(c.short2, lang);
            return (
              <Link
                key={c.id}
                href={targetHref}
                className="bg-white border-2 border-stone-200 hover:border-[#18181B] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 hover:shadow-[0_6px_0_#18181B] hover:-translate-y-0.5 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold bg-stone-100 text-stone-700 rounded-md px-2.5 py-0.5">
                      {c.tag}
                    </span>
                    <span className="font-bold text-stone-500 tabular">
                      {lang === "ko" ? `표본 n=${c.totalAdmitted.toLocaleString()}` : `n=${c.totalAdmitted.toLocaleString()}`}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <UniversityEmblem
                      shortName={short1Display}
                      color={u1?.color || "#1D4ED8"}
                      logoUrl={u1?.logoUrl}
                      size="md"
                    />
                    <span className="text-xs font-black bg-[#18181B] text-[#FDE047] rounded-full w-8 h-8 flex items-center justify-center shrink-0">
                      VS
                    </span>
                    <UniversityEmblem
                      shortName={short2Display}
                      color={u2?.color || "#0F766E"}
                      logoUrl={u2?.logoUrl}
                      size="md"
                    />
                    <h3 className="text-base sm:text-lg font-black leading-snug ml-1 line-clamp-2">
                      {u1 && u2 && !c.isCurated
                        ? `${formatUniversityName(u1.name, lang, u1.countryCode)} vs ${formatUniversityName(u2.name, lang, u2.countryCode)}`
                        : pickText(c.title, lang)}
                    </h3>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex justify-between text-sm font-black tabular">
                    <span style={{ color: c.percentage1 >= c.percentage2 ? u1?.color || "#111" : "#71717A" }}>
                      {short1Display} {c.percentage1}%
                    </span>
                    <span style={{ color: c.percentage2 > c.percentage1 ? u2?.color || "#111" : "#71717A" }}>
                      {c.percentage2}% {short2Display}
                    </span>
                  </div>
                  <div className="h-3.5 rounded-full bg-stone-100 flex overflow-hidden">
                    <div style={{ width: `${c.percentage1}%`, backgroundColor: c.color1 }} />
                    <div style={{ width: `${c.percentage2}%`, backgroundColor: c.color2 }} />
                  </div>
                  <div className="flex justify-between items-center text-xs font-semibold text-stone-500 pt-1">
                    <span className="tabular">95% CI {c.ciMargin}</span>
                    <span className="text-[#111111] font-black">
                      {lang === "ko" ? "상세 비교 →" : "Details →"}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {filteredComparisons.length > 12 && !showAllVs && (
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => setShowAllVs(true)}
              className="nb-btn bg-white px-5 py-2 text-xs font-black cursor-pointer"
            >
              VS 통계 더 보기 ({filteredComparisons.length - 12}건 더 있음)
            </button>
          </div>
        )}

        {filteredComparisons.length === 0 && !loading && (
          <div className="nb-box bg-white p-8 text-center text-sm font-black">
            검색 결과가 없습니다. 상단 VS 비교기에서 원하는 두 대학을 직접 선택해 보세요.
          </div>
        )}
      </section>

      {/* 3. RAW DATASET PREVIEW TABLE (Tabular Open-Dataset Feel) */}
      <section className="nb-box bg-white overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 bg-[#111111] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[#FDE047]" />
            <div>
              <h2 className="text-sm sm:text-base font-black">
                실측 복수합격 로우 데이터셋 (Raw Dataset Preview)
              </h2>
              <p className="text-[11px] text-stone-300 font-semibold">
                총 {totalRawCount.toLocaleString()}건의 실측 합격·등록·스펙·후기 원본 데이터 · 국가별 필터 / 지도 / CSV 지원
              </p>
            </div>
          </div>
          <Link
            href="/raw"
            className="nb-btn bg-[#FDE047] text-[#111111] px-3.5 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <span>
              {lang === "ko"
                ? `전체 로우 데이터 열기 (${totalRawCount.toLocaleString()}건)`
                : `Open Full Raw Dataset (${totalRawCount.toLocaleString()})`}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#FEF9C3] border-b-2 border-[#111111] text-[11px] font-black text-stone-800">
                <th className="text-left px-3 py-2.5 whitespace-nowrap">{lang === "ko" ? "연도" : "Year"}</th>
                <th className="text-left px-3 py-2.5 whitespace-nowrap">{lang === "ko" ? "국가" : "Region"}</th>
                <th className="text-left px-3 py-2.5 whitespace-nowrap">
                  {lang === "ko" ? "최종 등록 (Enrolled)" : "Enrolled"}
                </th>
                <th className="text-left px-3 py-2.5 whitespace-nowrap">
                  {lang === "ko" ? "동시 합격 (Also Admitted)" : "Also Admitted"}
                </th>
                <th className="text-left px-3 py-2.5 whitespace-nowrap">
                  {lang === "ko" ? "스펙 (GPA · 시험)" : "Stats (GPA · Test)"}
                </th>
                <th className="text-left px-3 py-2.5">{lang === "ko" ? "후기 요약" : "Review"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 font-mono">
              {recentRaw.map((r) => (
                <tr key={r.id} className="hover:bg-[#FFFBEB] transition">
                  <td className="px-3 py-2.5 font-bold tabular whitespace-nowrap">{r.year}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap font-sans font-bold">
                    {REGION_FLAG[r.registeredRegion] || "🌐"} {r.registeredRegion}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap font-sans">
                    <Link
                      href={r.detailHref}
                      className="font-black hover:underline inline-flex items-center gap-1.5"
                    >
                      {r.registeredLogoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={r.registeredLogoUrl}
                          alt={r.registeredShort}
                          className="w-5 h-5 object-contain bg-white border border-[#111111] p-0.5 shrink-0"
                        />
                      ) : (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: r.registeredColor }}
                        />
                      )}
                      <span>
                        {r.registeredNameLocalized
                          ? formatUniversityName(r.registeredNameLocalized, lang, r.registeredRegion)
                          : r.registeredUniversity}
                      </span>
                    </Link>
                    <span className="text-stone-500 text-[11px] ml-1.5">{r.major}</span>
                  </td>
                  <td className="px-3 py-2.5 font-sans">
                    <div className="flex flex-wrap gap-1">
                      {r.alsoAdmitted.slice(0, 3).map((a, i) =>
                        r.registeredSlug && a.slug ? (
                          <Link
                            key={i}
                            href={`/vs/${r.registeredSlug}-vs-${a.slug}`}
                            className="bg-stone-100 hover:bg-[#FDE047] border border-[#111111]/40 px-1.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap"
                          >
                            {a.shortName}
                          </Link>
                        ) : (
                          <span
                            key={i}
                            className="bg-stone-100 border border-stone-300 px-1.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap"
                          >
                            {a.shortName}
                          </span>
                        )
                      )}
                      {r.alsoAdmitted.length > 3 && (
                        <span className="text-[10px] font-bold text-stone-400">
                          +{r.alsoAdmitted.length - 3}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-[11px] font-semibold text-stone-700">
                    {[r.gpa ? `GPA ${r.gpa}` : "", r.testScore || "", r.scholarship || ""]
                      .filter(Boolean)
                      .slice(0, 2)
                      .join(" · ") || "—"}
                  </td>
                  <td className="px-3 py-2.5 font-sans text-stone-600 max-w-[260px] truncate">
                    {r.review ? `“${r.review}”` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Minimal 4-Card Utility Strip (Rankings / Tier Studio / Map / Lounges) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Link
          href="/rankings"
          className="nb-box-sm bg-[#FDE047] hover:bg-[#FEF08A] p-4 flex items-center justify-between gap-3 transition"
        >
          <div className="space-y-0.5">
            <div className="text-xs font-black inline-flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              <span>글로벌 Cross-Admit 랭킹</span>
            </div>
            <p className="text-[11px] font-bold text-[#111111]/75">
              410개 대학 실측 선호도·직접 맞대결 승률 순위표
            </p>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </Link>

        <Link
          href="/tier"
          className="nb-box-sm bg-white hover:bg-[#FEF9C3] p-4 flex items-center justify-between gap-3 transition"
        >
          <div className="space-y-0.5">
            <div className="text-xs font-black inline-flex items-center gap-1.5">
              <Trophy className="w-4 h-4" />
              <span>티어표 · 16강 월드컵</span>
            </div>
            <p className="text-[11px] font-semibold text-stone-600">
              S~D 티어표·틱톡/쇼츠/인스타 카드 30초 제작
            </p>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </Link>

        <Link
          href="/map"
          className="nb-box-sm bg-white hover:bg-[#FEF9C3] p-4 flex items-center justify-between gap-3 transition"
        >
          <div className="space-y-0.5">
            <div className="text-xs font-black inline-flex items-center gap-1.5">
              <MapIcon className="w-4 h-4" />
              <span>글로벌 대학 지도</span>
            </div>
            <p className="text-[11px] font-semibold text-stone-600">
              전 세계 48개국 410개 대학 캠퍼스·통계 탐색
            </p>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </Link>

        <Link
          href="/lounge"
          className="nb-box-sm bg-white hover:bg-[#FEF9C3] p-4 flex items-center justify-between gap-3 transition"
        >
          <div className="space-y-0.5">
            <div className="text-xs font-black inline-flex items-center gap-1.5">
              <Building2 className="w-4 h-4" />
              <span>대학별 라운지 (410개교)</span>
            </div>
            <p className="text-[11px] font-semibold text-stone-600">
              로그인 없는 자유게시판·캠퍼스 유튜브·합격 DB
            </p>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </Link>
      </section>
    </main>
  );
}
