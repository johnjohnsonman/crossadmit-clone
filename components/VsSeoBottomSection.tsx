"use client";

import Link from "next/link";
import { usePageEffectiveLang } from "./usePageEffectiveLang";
import { getVsCopy, tpl } from "@/lib/vsI18n";
import type { Lang } from "@/lib/types";

interface RelatedMatchupItem {
  id: string;
  slug1: string;
  slug2: string;
  university1Ko: string;
  university1En: string;
  university1Ja?: string;
  university2Ko: string;
  university2En: string;
  university2Ja?: string;
  percentage1: number;
  percentage2: number;
  totalAdmitted: number;
}

interface RelatedHubItem {
  slug: string;
  titleKo: string;
  titleEn: string;
  titleJa?: string;
}

interface OfficialStatsSnippet {
  tuitionAnnualKrw?: number;
  scholarshipPerStudentKrw?: number;
  dormRate?: number;
  employmentRate?: number;
  campusTransitKo?: string;
  campusTransitEn?: string;
}

interface Props {
  leftNameKo: string;
  leftNameEn: string;
  leftNameJa?: string;
  leftShort: string;
  rightNameKo: string;
  rightNameEn: string;
  rightNameJa?: string;
  rightShort: string;
  leftStats?: OfficialStatsSnippet;
  rightStats?: OfficialStatsSnippet;
  leftPct: number;
  rightPct: number;
  totalAdmitted: number;
  hasRealPageData: boolean;
  relatedMatchups: RelatedMatchupItem[];
  relatedHubs: RelatedHubItem[];
  ssrLang?: Lang;
}

export default function VsSeoBottomSection({
  leftNameKo,
  leftNameEn,
  leftNameJa,
  leftShort,
  rightNameKo,
  rightNameEn,
  rightNameJa,
  rightShort,
  leftStats,
  rightStats,
  leftPct,
  rightPct,
  totalAdmitted,
  hasRealPageData,
  relatedMatchups,
  relatedHubs,
  ssrLang,
}: Props) {
  const lang = usePageEffectiveLang(ssrLang);
  const isKo = lang === "ko";
  const isJa = lang === "ja";
  const vc = getVsCopy(lang);
  const leftLabel = isKo ? leftNameKo : isJa && leftNameJa ? leftNameJa : leftNameEn;
  const rightLabel = isKo ? rightNameKo : isJa && rightNameJa ? rightNameJa : rightNameEn;
  const hasKrOfficialCompare = Boolean(
    isKo &&
      (leftStats?.tuitionAnnualKrw ||
        rightStats?.tuitionAnnualKrw ||
        leftStats?.employmentRate ||
        rightStats?.employmentRate)
  );

  return (
    <section className="max-w-6xl mx-auto px-4 pb-8 space-y-6">
      {/* Visible Data-Backed FAQ + Freshness Signal */}
      <div className="nb-box bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-black text-[#111111]">
            {tpl(vc.faqHeading, { left: leftLabel, right: rightLabel })}
          </h2>
          <span className="rounded-md bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-xs font-bold text-stone-600">
            {vc.updatedCycle}
          </span>
        </div>
        <div className="divide-y divide-stone-100">
          <div className="py-2.5 first:pt-0 space-y-1">
            <h3 className="text-sm font-black text-[#111111]">
              {tpl(vc.faqQ1, { left: leftLabel, right: rightLabel })}
            </h3>
            <p className="text-sm font-medium text-stone-600 leading-relaxed">
              {hasRealPageData
                ? tpl(vc.faqA1Data, {
                    n: totalAdmitted,
                    left: leftLabel,
                    lp: leftPct,
                    right: rightLabel,
                    rp: rightPct,
                  })
                : tpl(vc.faqA1Empty, { left: leftLabel, right: rightLabel })}
            </p>
          </div>
          <div className="py-2.5 space-y-1">
            <h3 className="text-sm font-black text-[#111111]">
              {tpl(vc.faqQ2, { left: isKo ? leftNameKo : leftShort, right: isKo ? rightNameKo : rightShort })}
            </h3>
            <p className="text-sm font-medium text-stone-600 leading-relaxed">
              {vc.faqA2}
            </p>
          </div>
          {hasKrOfficialCompare && (
            <>
              <div className="py-2.5 space-y-1">
                <h3 className="text-sm font-black text-[#111111]">
                  {leftNameKo}와 {rightNameKo}의 등록금·장학금·기숙사·취업률은 어떻게 다른가요?
                </h3>
                <p className="text-sm font-medium text-stone-600 leading-relaxed">
                  대학알리미 공식 공시 기준{" "}
                  <strong>{leftNameKo}</strong>는{" "}
                  {[
                    leftStats?.tuitionAnnualKrw ? `연간 평균 등록금 ${leftStats.tuitionAnnualKrw}만원` : null,
                    leftStats?.scholarshipPerStudentKrw ? `1인당 장학금 연 ${leftStats.scholarshipPerStudentKrw}만원` : null,
                    leftStats?.employmentRate ? `졸업생 취업률 ${leftStats.employmentRate}%` : null,
                    leftStats?.dormRate ? `기숙사 수용률 ${leftStats.dormRate}%` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  이며, <strong>{rightNameKo}</strong>는{" "}
                  {[
                    rightStats?.tuitionAnnualKrw ? `연간 평균 등록금 ${rightStats.tuitionAnnualKrw}만원` : null,
                    rightStats?.scholarshipPerStudentKrw ? `1인당 장학금 연 ${rightStats.scholarshipPerStudentKrw}만원` : null,
                    rightStats?.employmentRate ? `졸업생 취업률 ${rightStats.employmentRate}%` : null,
                    rightStats?.dormRate ? `기숙사 수용률 ${rightStats.dormRate}%` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  입니다. 상단 비교표에서 교통·입지와 두 대학의 핵심 강점까지 한눈에 비교할 수 있습니다.
                </p>
              </div>
              <div className="py-2.5 last:pb-0 space-y-1">
                <h3 className="text-sm font-black text-[#111111]">
                  {leftNameKo} · {rightNameKo} 수시·정시 추가합격(전화추합)과 실제 합격자 스펙은 어디서 확인하나요?
                </h3>
                <p className="text-sm font-medium text-stone-600 leading-relaxed">
                  이 페이지 상단의 <strong>복수합격 원본 DB</strong>에서 수시(학종·교과·논술) 및 정시 전형별 실제 합격·등록·추합 사례와 내신·수능 백분위 스펙을 바로 필터링할 수 있습니다. 두 대학 간 복수합격 시 이탈 비율(크로스어드밋 스코어)이 높을수록 추가합격(추합·전화추합) 회전율 역시 활발한 경향을 보입니다.
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      {/* SSR Related Matchups & Parent Ranking Hubs */}
      {(relatedMatchups.length > 0 || relatedHubs.length > 0) && (
        <div className="nb-box bg-white p-5 space-y-4">
          {relatedMatchups.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black text-[#111111]">
                  {vc.relatedMatchupsTitle}
                </h2>
                <Link href="/vs" className="text-xs font-black text-stone-500 hover:underline">
                  {vc.allMatchupsArrow}
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {relatedMatchups.map((c) => (
                  <Link
                    key={c.id}
                    href={`/vs/${encodeURIComponent(c.slug1)}-vs-${encodeURIComponent(c.slug2)}`}
                    className="rounded-xl border border-stone-200 bg-[#FAFAF9] hover:border-[#FDE047] p-3 space-y-1.5 transition block group"
                  >
                    <div className="text-xs font-black text-[#111111] group-hover:underline truncate">
                      {isKo
                        ? `${c.university1Ko} vs ${c.university2Ko}`
                        : isJa && (c.university1Ja || c.university2Ja)
                        ? `${c.university1Ja || c.university1En} vs ${c.university2Ja || c.university2En}`
                        : `${c.university1En} vs ${c.university2En}`}
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold text-stone-500 tabular">
                      <span>
                        {c.percentage1}% : {c.percentage2}%
                      </span>
                      <span>n={c.totalAdmitted}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {relatedHubs.length > 0 && (
            <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center gap-2">
              <span className="text-xs font-black text-stone-500">
                {vc.rankingHubsLabel}
              </span>
              {relatedHubs.map((h) => (
                <Link
                  key={h.slug}
                  href={`/rankings/${h.slug}`}
                  className="rounded-lg border border-stone-200 bg-[#FAFAF9] hover:border-[#FDE047] px-2.5 py-1 text-xs font-bold text-stone-700 transition"
                >
                  {isKo
                    ? h.titleKo.replace(/\s*\(2026–2027\)/, "")
                    : isJa && h.titleJa
                    ? h.titleJa.replace(/\s*\(2026–2027\)/, "")
                    : h.titleEn.replace(/\s*\(2026–2027\)/, "")}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
