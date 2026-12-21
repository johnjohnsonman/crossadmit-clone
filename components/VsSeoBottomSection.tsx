"use client";

import Link from "next/link";
import { useApp } from "./AppContext";
import { getVsCopy, tpl } from "@/lib/vsI18n";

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
  const vc = getVsCopy(lang);
  const leftLabel = isKo ? leftNameKo : leftNameEn;
  const rightLabel = isKo ? rightNameKo : rightNameEn;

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
          <div className="py-2.5 last:pb-0 space-y-1">
            <h3 className="text-sm font-black text-[#111111]">
              {tpl(vc.faqQ2, { left: isKo ? leftNameKo : leftShort, right: isKo ? rightNameKo : rightShort })}
            </h3>
            <p className="text-sm font-medium text-stone-600 leading-relaxed">
              {vc.faqA2}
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
