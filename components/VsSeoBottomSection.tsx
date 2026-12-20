"use client";

import Link from "next/link";
import { useApp } from "./AppContext";

interface RelatedMatchupItem {
  id: string;
  slug1: string;
  slug2: string;
  university1Ko: string;
  university1En: string;
  university2Ko: string;
  university2En: string;
  percentage1: number;
  percentage2: number;
  totalAdmitted: number;
}

interface RelatedHubItem {
  slug: string;
  titleKo: string;
  titleEn: string;
}

interface Props {
  leftNameKo: string;
  leftNameEn: string;
  leftShort: string;
  rightNameKo: string;
  rightNameEn: string;
  rightShort: string;
  leftPct: number;
  rightPct: number;
  totalAdmitted: number;
  hasRealPageData: boolean;
  relatedMatchups: RelatedMatchupItem[];
  relatedHubs: RelatedHubItem[];
}

export default function VsSeoBottomSection({
  leftNameKo,
  leftNameEn,
  leftShort,
  rightNameKo,
  rightNameEn,
  rightShort,
  leftPct,
  rightPct,
  totalAdmitted,
  hasRealPageData,
  relatedMatchups,
  relatedHubs,
}: Props) {
  const { lang } = useApp();
  const isKo = lang === "ko";

  return (
    <section className="max-w-6xl mx-auto px-4 pb-8 space-y-6">
      {/* Visible Data-Backed FAQ + Freshness Signal */}
      <div className="nb-box bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-black text-[#111111]">
            {isKo
              ? `${leftNameKo} vs ${rightNameKo} 핵심 요약 Q&A`
              : `${leftNameEn} vs ${rightNameEn} — Key Data FAQ`}
          </h2>
          <span className="rounded-md bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-xs font-bold text-stone-600">
            Updated 2026–2027 Cycle
          </span>
        </div>
        <div className="divide-y divide-stone-100">
          <div className="py-2.5 first:pt-0 space-y-1">
            <h3 className="text-sm font-black text-[#111111]">
              {isKo
                ? `Q. ${leftNameKo}와 ${rightNameKo}에 동시 합격하면 어디를 더 많이 선택하나요?`
                : `Q. Between ${leftNameEn} and ${rightNameEn}, which school do dual-admitted students choose?`}
            </h3>
            <p className="text-sm font-medium text-stone-600 leading-relaxed">
              {isKo
                ? hasRealPageData
                  ? `2026–2027 CrossAdmit 실측 동시합격 데이터(표본 n=${totalAdmitted}) 기준, ${leftNameKo} 선택률은 ${leftPct}%, ${rightNameKo} 선택률은 ${rightPct}%입니다.`
                  : `현재 두 대학 간 실측 동시합격 표본을 수집 중입니다. 동시 합격자라면 익명으로 실제 선택을 남겨 실시간 통계에 참여할 수 있습니다.`
                : hasRealPageData
                ? `Based on 2026–2027 CrossAdmit revealed preference data (n=${totalAdmitted}), ${leftPct}% of dual-admitted students choose ${leftNameEn} while ${rightPct}% choose ${rightNameEn}.`
                : `No verified dual-admit sample has been logged yet for ${leftNameEn} vs ${rightNameEn}. Admitted students can submit anonymously to start live tracking.`}
            </p>
          </div>
          <div className="py-2.5 last:pb-0 space-y-1">
            <h3 className="text-sm font-black text-[#111111]">
              {isKo
                ? `Q. 합격자들이 최종 등록을 결정할 때 가장 크게 보는 기준은 무엇인가요?`
                : `Q. What factors drive the final choice between ${leftShort} and ${rightShort}?`}
            </h3>
            <p className="text-sm font-medium text-stone-600 leading-relaxed">
              {isKo
                ? `실제 합격자 후기에서는 전공 커리큘럼·취업 및 진학 아웃풋, 장학금·등록금 차이, 통학 거리·캠퍼스 분위기 순으로 결정적 영향을 미치는 것으로 나타납니다.`
                : `Across verified applicant notes, the biggest deciding factors are net cost & financial aid packages, major-specific career placement, research access, and campus location.`}
            </p>
          </div>
        </div>
      </div>

      {/* SSR Related Matchups & Parent Ranking Hubs */}
      {(relatedMatchups.length > 0 || relatedHubs.length > 0) && (
        <div className="nb-box bg-white p-5 space-y-4">
          {relatedMatchups.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black text-[#111111]">
                  {isKo ? "연관 라이벌 동시합격 비교" : "Related Cross-Admit Matchups"}
                </h2>
                <Link href="/vs" className="text-xs font-black text-stone-500 hover:underline">
                  {isKo ? "전체 비교 →" : "All Matchups →"}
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
                {isKo ? "관련 랭킹 허브:" : "Ranking Hubs:"}
              </span>
              {relatedHubs.map((h) => (
                <Link
                  key={h.slug}
                  href={`/rankings/${h.slug}`}
                  className="rounded-lg border border-stone-200 bg-[#FAFAF9] hover:border-[#FDE047] px-2.5 py-1 text-xs font-bold text-stone-700 transition"
                >
                  {isKo
                    ? h.titleKo.replace(/\s*\(2026–2027\)/, "")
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
