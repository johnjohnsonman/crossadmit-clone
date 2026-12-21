"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Crown,
  Lock,
  Plus,
  Search,
  Sparkles,
  Trophy,
  X,
  ArrowRight,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { formatShortLabel, formatUniversityName } from "@/lib/i18n";
import UniversityEmblem from "./UniversityEmblem";
import type { PickerUniversity } from "@/lib/homeSnapshot";
import type {
  MultiVsCell,
  MultiVsRankRow,
  MultiVsSchoolLite,
} from "@/app/api/vs/multi/route";

interface MultiVsApiResponse {
  success: boolean;
  count: number;
  totalPairSamples: number;
  schools: MultiVsSchoolLite[];
  ranking: MultiVsRankRow[];
  matrix: Record<string, Record<string, MultiVsCell>>;
}

const PRESET_PACKS: Array<{
  id: string;
  labelKo: string;
  labelEn: string;
  slugs: string[];
}> = [
  {
    id: "kr-sky-top6",
    labelKo: "🇰🇷 SKY + 카·포·성 (6개)",
    labelEn: "🇰🇷 Korea Top 6 (SNU·YS·KU·KAIST)",
    slugs: ["snu", "yonsei", "korea", "kaist", "postech", "skku"],
  },
  {
    id: "kr-mid-top6",
    labelKo: "🇰🇷 서·성·한·중·경·외 (6개)",
    labelEn: "🇰🇷 Seoul Private Top 6",
    slugs: ["sogang", "skku", "hanyang", "cau", "khu", "hufs"],
  },
  {
    id: "us-ivy-6",
    labelKo: "🇺🇸 하버드·스탠포드·MIT·예일·프린스턴·컬럼비아",
    labelEn: "🇺🇸 HYPSM + Columbia (6)",
    slugs: ["harvard", "stanford", "mit", "yale", "princeton", "columbia"],
  },
  {
    id: "us-uc-5",
    labelKo: "🇺🇸 UC 5개교 (버클리·UCLA·UCSD·UCI·UCSB)",
    labelEn: "🇺🇸 UC Top 5 (UCB·UCLA·UCSD·UCI·UCSB)",
    slugs: ["uc-berkeley", "ucla", "ucsd", "uci", "ucsb"],
  },
  {
    id: "jp-top5",
    labelKo: "🇯🇵 도쿄·교토·와세다·게이오·오사카 (5개)",
    labelEn: "🇯🇵 Japan Top 5 (UTokyo·Kyoto·Waseda·Keio)",
    slugs: ["utokyo", "kyoto", "waseda", "keio", "osaka"],
  },
];

export default function MultiSchoolVsMatrix({
  universities,
  initialSlugs,
}: {
  universities: PickerUniversity[];
  initialSlugs?: string[];
}) {
  const { lang } = useApp();
  const isKo = lang === "ko";
  const { unlocked, startCheckout } = usePassEntitlement();

  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(() =>
    initialSlugs && initialSlugs.length >= 3
      ? initialSlugs.slice(0, 6)
      : lang === "ko"
      ? ["snu", "yonsei", "korea", "kaist"]
      : ["harvard", "stanford", "mit", "yale"]
  );
  const [search, setSearch] = useState("");
  const [data, setData] = useState<MultiVsApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);

  useEffect(() => {
    if (selectedSlugs.length < 3) return;
    let active = true;
    setLoading(true);
    fetch(`/api/vs/multi?slugs=${encodeURIComponent(selectedSlugs.join(","))}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: MultiVsApiResponse | null) => {
        if (active && j?.success) setData(j);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedSlugs]);

  const uniBySlug = useMemo(
    () => new Map(universities.map((u) => [u.slug, u])),
    [universities]
  );

  const searchMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return universities
      .filter(
        (u) =>
          !selectedSlugs.includes(u.slug) &&
          (u.name.ko.toLowerCase().includes(q) ||
            u.name.en.toLowerCase().includes(q) ||
            u.shortName.toLowerCase().includes(q) ||
            u.slug.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [search, universities, selectedSlugs]);

  const addSchool = (slug: string) => {
    if (selectedSlugs.length >= 6 || selectedSlugs.includes(slug)) return;
    setSelectedSlugs((prev) => [...prev, slug]);
    setSearch("");
  };

  const removeSchool = (slug: string) => {
    if (selectedSlugs.length <= 3) return;
    setSelectedSlugs((prev) => prev.filter((s) => s !== slug));
  };

  const handleInstantUnlock = async () => {
    setCheckingOut(true);
    const res = await startCheckout("season", { returnPath: "/vs?mode=multi" });
    if (!res.ok) {
      setCheckingOut(false);
      window.location.href = "/premium";
    }
  };

  const schoolMap = useMemo(() => {
    const m = new Map<string, MultiVsSchoolLite>();
    for (const s of data?.schools || []) m.set(s.slug, s);
    return m;
  }, [data]);

  const topWinner = data?.ranking?.[0] ? schoolMap.get(data.ranking[0].slug) : null;

  return (
    <section className="nb-box bg-white overflow-hidden">
      {/* Header Bar */}
      <div className="bg-[#18181B] text-white px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-[#FDE047] text-[#111111] px-2.5 py-0.5 text-[11px] font-black">
              <Crown className="w-3.5 h-3.5" />
              <span>PRO · 3~6 MULTI-VS MATRIX</span>
            </span>
            {unlocked ? (
              <span className="inline-flex items-center gap-1 rounded bg-[#A3E635] text-[#111111] px-2 py-0.5 text-[10px] font-black">
                <CheckCircle2 className="w-3 h-3" />
                <span>{isKo ? "패스 활성화됨" : "PASS UNLOCKED"}</span>
              </span>
            ) : (
              <span className="rounded bg-white/10 text-stone-300 px-2 py-0.5 text-[10px] font-bold">
                {isKo ? "2개 비교 무료 · 3~6개 다자 비교 Pro" : "2 Schools Free · 3–6 Schools Pro"}
              </span>
            )}
          </div>
          <h2 className="text-lg sm:text-2xl font-black tracking-tight">
            {isKo
              ? "3~6개 대학 동시 다자 비교 (수시 6장 · 가나다군 · 복수합격 매트릭스)"
              : "Compare 3–6 Universities Side-by-Side (All-vs-All Matrix)"}
          </h2>
        </div>
        <div className="text-xs font-black text-[#FDE047] tabular">
          {selectedSlugs.length} / 6 {isKo ? "대학 선택됨" : "Selected"}
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        {/* 1. Preset Packs + Interactive 3-6 Picker */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-black text-stone-500 mr-1">
              {isKo ? "인기 조합:" : "Presets:"}
            </span>
            {PRESET_PACKS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedSlugs(p.slugs)}
                className="rounded-lg border border-stone-300 hover:border-[#18181B] bg-[#FAFAF9] hover:bg-[#FEF9C3] px-2.5 py-1 text-xs font-black text-[#111111] cursor-pointer transition"
              >
                {isKo ? p.labelKo : p.labelEn}
              </button>
            ))}
          </div>

          {/* Selected School Pills + Add Input */}
          <div className="rounded-2xl border-2 border-[#18181B] bg-[#FAFAF9] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {selectedSlugs.map((slug, idx) => {
                const u = uniBySlug.get(slug);
                const label = u
                  ? formatUniversityName(u.name, lang, u.countryCode)
                  : slug.toUpperCase();
                return (
                  <div
                    key={slug}
                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#18181B] bg-white px-3 py-1.5 text-xs font-black text-[#111111]"
                  >
                    <span className="w-5 h-5 rounded-md bg-[#18181B] text-[#FDE047] text-[10px] font-black flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span>{label}</span>
                    {selectedSlugs.length > 3 && (
                      <button
                        type="button"
                        onClick={() => removeSchool(slug)}
                        aria-label={`Remove ${label}`}
                        className="ml-0.5 rounded-full hover:bg-stone-200 p-0.5 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5 text-stone-500" />
                      </button>
                    )}
                  </div>
                );
              })}

              {selectedSlugs.length < 6 && (
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      isKo
                        ? `+ 대학 추가 (${selectedSlugs.length}/6 · 예: 성균관대, 한양대, MIT...)`
                        : `+ Add university (${selectedSlugs.length}/6 · e.g. MIT, UCLA...)`
                    }
                    className="w-full rounded-xl border border-stone-300 focus:border-[#18181B] bg-white pl-9 pr-3 py-1.5 text-xs font-bold outline-none"
                  />
                  {searchMatches.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-xl border-2 border-[#18181B] bg-white shadow-xl divide-y divide-stone-100 max-h-56 overflow-y-auto">
                      {searchMatches.map((u) => (
                        <button
                          key={u.slug}
                          type="button"
                          onClick={() => addSchool(u.slug)}
                          className="w-full px-3 py-2 text-left hover:bg-[#FEF9C3] flex items-center justify-between text-xs font-black cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Plus className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{formatUniversityName(u.name, lang, u.countryCode)}</span>
                          </span>
                          <span className="text-stone-400">{u.shortName}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. Free Always-Visible #1 Winner Teaser */}
        {loading && !data ? (
          <div className="rounded-2xl border border-stone-200 bg-[#FAFAF9] p-10 text-center text-sm font-black text-stone-500">
            {isKo ? "다자 비교 매트릭스 계산 중..." : "Computing N×N Cross-Admit Matrix..."}
          </div>
        ) : data && topWinner ? (
          <div className="space-y-6">
            <div className="rounded-2xl border-2 border-[#18181B] bg-[#FEF9C3] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#18181B] text-[#FDE047] flex items-center justify-center shrink-0">
                  <Trophy className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-800">
                    {isKo
                      ? `선택한 ${data.count}개 대학 중 종합 선호도 1위`
                      : `#1 Overall Winner Across ${data.count} Schools`}
                  </div>
                  <div className="text-lg sm:text-2xl font-black text-[#111111]">
                    #1 {formatUniversityName(topWinner.name, lang, topWinner.countryCode)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4 tabular">
                <div className="text-right">
                  <div className="text-[10px] font-black text-stone-600 uppercase">
                    {isKo ? "평균 맞대결 승률" : "Avg Win Rate"}
                  </div>
                  <div className="text-2xl font-black text-[#111111]">
                    {data.ranking[0].avgWinPct.toFixed(1)}%
                  </div>
                </div>
                <div className="text-right border-l border-amber-400 pl-4">
                  <div className="text-[10px] font-black text-stone-600 uppercase">
                    {isKo ? "그룹 누적 표본" : "Group Sample"}
                  </div>
                  <div className="text-lg font-black text-[#111111]">
                    n={data.totalPairSamples.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Pro-Gated Full #1~#6 Leaderboard + N×N Pairwise Matrix */}
            <div className="relative">
              <div className={unlocked ? "space-y-6" : "space-y-6 select-none blur-[6px] pointer-events-none opacity-80"}>
                {/* #1 ~ #N Leaderboard */}
                <div className="space-y-2.5">
                  <h3 className="text-sm font-black text-[#111111]">
                    {isKo ? `전체 ${data.count}개 대학 종합 순위` : `Full ${data.count}-School Preference Ranking`}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {data.ranking.map((row) => {
                      const s = schoolMap.get(row.slug);
                      if (!s) return null;
                      return (
                        <div
                          key={row.slug}
                          className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center shrink-0 ${
                                row.rank === 1
                                  ? "bg-[#18181B] text-[#FDE047]"
                                  : "bg-white border border-stone-300 text-[#111111]"
                              }`}
                            >
                              #{row.rank}
                            </span>
                            <UniversityEmblem
                              shortName={formatShortLabel(s.shortName, lang)}
                              color={s.color}
                              logoUrl={s.logoUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-black text-[#111111] truncate">
                                {formatUniversityName(s.name, lang, s.countryCode)}
                              </div>
                              <div className="text-[11px] font-bold text-stone-500 tabular">
                                {row.wins}W · {row.losses}L · n={row.totalSampleSize.toLocaleString()}
                              </div>
                            </div>
                          </div>
                          <div className="text-base font-black text-[#111111] tabular shrink-0">
                            {row.avgWinPct.toFixed(1)}%
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* N x N Pairwise Win-Rate Matrix */}
                <div className="space-y-2.5">
                  <h3 className="text-sm font-black text-[#111111]">
                    {isKo
                      ? `${data.count}×${data.count} 전체 맞대결 승률 매트릭스 (행 기준 승률)`
                      : `${data.count}×${data.count} Head-to-Head Matrix (Row Win %)`}
                  </h3>
                  <div className="overflow-x-auto rounded-xl border-2 border-[#18181B]">
                    <table className="w-full text-xs border-collapse min-w-[520px]">
                      <thead>
                        <tr className="bg-[#18181B] text-white">
                          <th className="p-2.5 text-left font-black">
                            {isKo ? "행(선택) vs 열" : "Row vs Col"}
                          </th>
                          {data.schools.map((col) => (
                            <th key={col.slug} className="p-2.5 text-center font-black">
                              {formatShortLabel(col.shortName, lang)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200">
                        {data.schools.map((row) => (
                          <tr key={row.slug} className="bg-white">
                            <td className="p-2.5 font-black text-[#111111] bg-[#FAFAF9] border-r border-stone-200 whitespace-nowrap">
                              {formatShortLabel(row.shortName, lang)}
                            </td>
                            {data.schools.map((col) => {
                              if (row.slug === col.slug) {
                                return (
                                  <td
                                    key={col.slug}
                                    className="p-2.5 text-center bg-stone-100 text-stone-400 font-black"
                                  >
                                    —
                                  </td>
                                );
                              }
                              const cell = data.matrix[row.slug]?.[col.slug];
                              if (!cell) return <td key={col.slug} className="p-2.5 text-center">-</td>;
                              const bg =
                                cell.winPct >= 60
                                  ? "bg-emerald-50 text-emerald-900"
                                  : cell.winPct <= 40
                                  ? "bg-rose-50 text-rose-900"
                                  : "bg-amber-50 text-amber-900";
                              return (
                                <td key={col.slug} className={`p-2 text-center border-l border-stone-100 ${bg}`}>
                                  <Link
                                    href={`/vs/${cell.pairSlug}`}
                                    className="block hover:underline tabular"
                                  >
                                    <div className="font-black text-sm">{cell.winPct.toFixed(1)}%</div>
                                    <div className="text-[10px] font-bold opacity-75">
                                      {cell.isRealData ? `n=${cell.totalAdmitted}` : isKo ? "추정" : "est"}
                                    </div>
                                  </Link>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Paywall Overlay for Free Users */}
              {!unlocked && (
                <div className="absolute inset-0 flex items-center justify-center p-4">
                  <div className="nb-box bg-white max-w-md w-full p-6 text-center space-y-4 shadow-2xl">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-[#18181B] text-[#FDE047] flex items-center justify-center">
                      <Lock className="w-6 h-6" />
                    </div>
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1 rounded bg-[#A3E635] border border-[#18181B] px-2.5 py-0.5 text-[10px] font-black text-[#111111]">
                        <Sparkles className="w-3 h-3" />
                        <span>{isKo ? "무료 데이터 입력 또는 $9.90 패스" : "FREE W/ 1 ENTRY OR $9.90 PASS"}</span>
                      </span>
                      <h3 className="text-lg sm:text-xl font-black text-[#111111]">
                        {isKo
                          ? `${data.count}개 대학 전체 순위 & ${data.count}×${data.count} 매트릭스 열기`
                          : `Unlock Full ${data.count}-School Ranking & ${data.count}×${data.count} Matrix`}
                      </h3>
                      <p className="text-xs font-medium text-stone-600 leading-relaxed">
                        {isKo
                          ? "2개 대학 1:1 비교는 평생 무료입니다. 내 합격 데이터 1건만 익명으로 남기면 30일간 무료로 즉시 열리고, 입력 없이 바로 보고 싶으면 $9.90 3년 패스로 열 수 있습니다."
                          : "2-school comparisons are always free. Share 1 anonymous admission result to unlock 3–6 school matrices + 101,501+ raw records free for 30 days, or skip input with the $9.90 3-Year Pass."}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2.5">
                      <Link
                        href={`/crossadmit/register?unlock=1&returnTo=${encodeURIComponent(
                          typeof window !== "undefined"
                            ? `${window.location.pathname}${window.location.search}`
                            : "/vs"
                        )}`}
                        className="nb-btn bg-[#A3E635] hover:bg-[#bef264] text-[#111111] w-full py-3.5 text-sm font-black inline-flex items-center justify-center gap-1.5"
                      >
                        <span>
                          {isKo
                            ? "🎁 내 합격 1건 입력하고 무료로 바로 열기 (30일)"
                            : "🎁 Share 1 Result & Unlock Free Now (30 Days)"}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        disabled={checkingOut}
                        onClick={() => void handleInstantUnlock()}
                        className="nb-btn bg-[#18181B] text-[#FDE047] hover:bg-stone-800 w-full py-3 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>
                          {checkingOut
                            ? isKo
                              ? "결제창 여는 중..."
                              : "Opening Checkout..."
                            : isKo
                            ? "⚡ 또는 입력 없이 $9.90 3년 패스로 바로 열기"
                            : "⚡ Or skip input — $9.90 3-Year Pass"}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <Link
                        href="/premium"
                        className="text-xs font-bold text-stone-500 hover:text-[#111111] underline inline-flex items-center justify-center gap-1"
                      >
                        <span>{isKo ? "패스 혜택 자세히 보기 / 이미 결제한 패스 복원" : "View Pass Details / Restore Pass"}</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
