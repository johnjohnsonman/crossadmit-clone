"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquare, PenSquare, ThumbsUp, BarChart3 } from "lucide-react";
import { BOARD_LABELS, type CommunityPost } from "@/lib/communityTypes";
import type { Lang } from "@/lib/types";

export default function VsRelatedCommunityStrip({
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
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const isKo = lang === "ko";

  useEffect(() => {
    const loc = lang === "ko" ? "ko" : lang === "ja" ? "ja" : lang === "zh" ? "zh" : "en";
    fetch(
      `/api/community?pair=${encodeURIComponent(`${leftSlug},${rightSlug}`)}&locale=${loc}&limit=4`
    )
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && Array.isArray(j.posts)) setPosts(j.posts);
      })
      .catch(() => {});
  }, [leftSlug, rightSlug, lang]);

  const composeHref = `/lounge?compose=1&school1=${encodeURIComponent(leftSlug)}&school2=${encodeURIComponent(rightSlug)}&name1=${encodeURIComponent(leftDisplay)}&name2=${encodeURIComponent(rightDisplay)}`;

  return (
    <section className="nb-box bg-white p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-black text-[#111111] flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4" />
            <span>
              {isKo
                ? `${leftDisplay} · ${rightDisplay} 관련 익명 커뮤니티`
                : `Community Discussions: ${leftDisplay} & ${rightDisplay}`}
            </span>
          </h3>
          <p className="text-xs text-stone-500 mt-0.5">
            {isKo
              ? "재학생·합격생·학부모에게 로그인 없이 바로 질문하거나 고민 투표를 올려보세요."
              : "Ask students, admits, or parents anonymously — no login required."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/lounge"
            className="rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 text-xs font-bold text-stone-700 transition"
          >
            {isKo ? "전체 커뮤니티 →" : "All Posts →"}
          </Link>
          <Link
            href={composeHref}
            className="nb-btn bg-[#18181B] text-[#FDE047] px-3.5 py-1.5 text-xs font-black inline-flex items-center gap-1.5"
          >
            <PenSquare className="w-3.5 h-3.5" />
            <span>{isKo ? "이 대결로 글·투표 올리기" : "Post This Matchup"}</span>
          </Link>
        </div>
      </div>

      {posts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {posts.map((p) => (
            <Link
              key={p.id}
              href={`/lounge/${encodeURIComponent(p.id)}`}
              className="rounded-xl border border-stone-200 hover:border-[#18181B] bg-[#FAFAF9] hover:bg-white p-3.5 space-y-1.5 transition block group"
            >
              <div className="flex items-center gap-1.5 text-[10px] font-bold">
                <span className="rounded bg-stone-200/80 px-1.5 py-0.5 text-stone-700">
                  {isKo
                    ? (BOARD_LABELS[p.board] || BOARD_LABELS.free).ko
                    : (BOARD_LABELS[p.board] || BOARD_LABELS.free).en}
                </span>
                {p.poll && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900 inline-flex items-center gap-0.5">
                    <BarChart3 className="w-2.5 h-2.5" />
                    <span>{isKo ? "투표" : "Poll"}</span>
                  </span>
                )}
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#111111] group-hover:underline line-clamp-2 leading-snug">
                {p.title}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-stone-500 tabular">
                <span>{p.author}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-0.5">
                  <ThumbsUp className="w-3 h-3" />
                  {p.likes}
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <MessageSquare className="w-3 h-3" />
                  {p.comments.length}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
