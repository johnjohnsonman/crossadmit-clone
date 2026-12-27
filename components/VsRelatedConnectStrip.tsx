"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Coffee, UserPlus, CheckCircle2, Star } from "lucide-react";
import UniversityEmblem from "./UniversityEmblem";
import type { ConnectMentor } from "@/lib/connectTypes";
import type { Lang } from "@/lib/types";

type PublicMentor = Omit<ConnectMentor, "privateContact">;

export default function VsRelatedConnectStrip({
  leftSlug,
  rightSlug,
  leftDisplay,
  rightDisplay,
  lang,
}: {
  leftSlug: string;
  rightSlug: string;
  leftDisplay: string;
  rightDisplay: string;
  lang: Lang;
}) {
  const [mentors, setMentors] = useState<PublicMentor[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loaded, setLoaded] = useState(false);
  const isKo = lang === "ko";

  useEffect(() => {
    let active = true;
    const seed = Math.floor(Math.random() * 999_999) + 1;
    fetch(`/api/connect?pair=${encodeURIComponent(`${leftSlug},${rightSlug}`)}&sort=random&seed=${seed}&limit=4`)
      .then((r) => r.json())
      .then((j) => {
        if (!active) return;
        if (j?.success && Array.isArray(j.mentors)) {
          setMentors(j.mentors);
          setTotal(Number(j.total || j.mentors.length));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [leftSlug, rightSlug]);

  if (!loaded) return null;

  const applyHref = `/connect/apply?school=${encodeURIComponent(leftSlug)}`;

  if (mentors.length === 0) {
    return (
      <section className="nb-box bg-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-black text-[#111111] flex items-center gap-1.5">
            <Coffee className="w-4 h-4 text-amber-600" />
            <span>
              {isKo
                ? `${leftDisplay} · ${rightDisplay} 학과 선배 커넥팅`
                : `1:1 Senior Connect: ${leftDisplay} & ${rightDisplay}`}
            </span>
          </h3>
          <p className="text-xs text-stone-500">
            {isKo
              ? "두 학교 재학생·졸업생이라면 30초 선배 등록하고 후배 질문에 답해 보세요 (전체 합격 DB 30일 무료)."
              : "Studying at either school? Register as a senior mentor in 30s (no login, 30-day Raw DB unlock)."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/connect"
            className="rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 text-xs font-bold text-stone-700 transition"
          >
            {isKo ? "전체 커넥팅 보기 →" : "Browse All →"}
          </Link>
          <Link
            href={applyHref}
            className="nb-btn bg-[#FDE047] text-[#111111] px-3.5 py-1.5 text-xs font-black inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{isKo ? "첫 선배 등록하기" : "Be First Mentor"}</span>
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="nb-box bg-white p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-black text-[#111111] flex items-center gap-1.5">
            <Coffee className="w-4 h-4 text-amber-600" />
            <span>
              {isKo
                ? `${leftDisplay} · ${rightDisplay} 실제 재학생·졸업생 커넥팅 (${total}명)`
                : `Talk 1:1 with ${leftDisplay} & ${rightDisplay} Students (${total})`}
            </span>
          </h3>
          <p className="text-xs text-stone-500 mt-0.5">
            {isKo
              ? "점수표만 보고 결정하지 마세요 — 해당 학교·학과 선배에게 로그인 없이 1:1 질문을 남길 수 있습니다."
              : "Don't decide from rankings alone — send a 1:1 question directly to verified students & alumni."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/connect"
            className="rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 text-xs font-bold text-stone-700 transition"
          >
            {isKo ? `전체 선배 보기 →` : "All Mentors →"}
          </Link>
          <Link
            href={applyHref}
            className="nb-btn bg-[#FDE047] text-[#111111] px-3.5 py-1.5 text-xs font-black inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{isKo ? "선배 등록 (30초)" : "Join as Mentor"}</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {mentors.map((m) => {
          const primaryName = isKo ? m.primarySchool.name.ko : m.primarySchool.name.en;
          return (
            <Link
              key={m.id}
              href={`/connect/${encodeURIComponent(m.id)}`}
              className="ca-board-row rounded-xl border border-stone-200 hover:border-[#18181B] bg-[#FAFAF9] p-3.5 space-y-2 transition block group"
            >
              <div className="flex items-start gap-2.5">
                <UniversityEmblem
                  shortName={m.primarySchool.shortName}
                  logoUrl={m.primarySchool.logoUrl}
                  color={m.primarySchool.color}
                  countryCode={m.primarySchool.countryCode}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs sm:text-sm font-black text-[#111111] truncate group-hover:underline">
                      {primaryName}
                    </span>
                    {m.verifiedSchool && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    )}
                  </div>
                  <div className="text-xs font-bold text-stone-600 truncate">
                    {m.primarySchool.major || (isKo ? "전공 멘토" : "Major Mentor")} · {m.nickname}
                  </div>
                </div>
                {m.reviews.length > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-amber-600 shrink-0">
                    <Star className="w-3 h-3 fill-current" />
                    {m.reviews.length}
                  </span>
                )}
              </div>

              {(m.greeting || m.intro) && (
                <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
                  {m.greeting || m.intro}
                </p>
              )}

              <div className="flex items-center justify-between text-[11px] font-bold text-stone-500 pt-0.5">
                <span className="truncate">
                  {m.tagsKo.slice(0, 2).join(" · ") || (isKo ? "학과·입시 Q&A" : "Major & Admissions Q&A")}
                </span>
                <span className="text-[#111111] font-black shrink-0 ml-2">
                  {isKo ? "1:1 질문 →" : "Ask 1:1 →"}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
