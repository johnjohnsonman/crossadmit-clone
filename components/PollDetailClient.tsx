"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bookmark,
  Check,
  Clock,
  Edit3,
  Flame,
  Lock,
  MessageSquare,
  Plus,
  Send,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useApp } from "./AppContext";
import {
  POLL_CATEGORIES,
  SEED_DECISION_POLLS,
  type DecisionPoll,
  type PollComment,
} from "@/lib/decisionPolls";

function formatVoteCount(n: number, isKo: boolean): string {
  if (isKo) {
    if (n >= 10_000) return `${(n / 10_000).toFixed(1)}만`;
    return n.toLocaleString();
  }
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString();
}

function getOrCreateAuthorToken(): string {
  if (typeof window === "undefined") return "";
  let t = window.localStorage.getItem("ca_author_token_v1") || "";
  if (!t) {
    t = `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem("ca_author_token_v1", t);
  }
  return t;
}

export default function PollDetailClient({
  pollId,
  initialPoll,
}: {
  pollId: string;
  initialPoll?: DecisionPoll | null;
}) {
  const router = useRouter();
  const { lang } = useApp();
  const isKo = lang === "ko";

  const [poll, setPoll] = useState<DecisionPoll | null>(initialPoll || null);
  const [allPolls, setAllPolls] = useState<DecisionPoll[]>(() => SEED_DECISION_POLLS);
  const [comments, setComments] = useState<PollComment[]>([]);
  const [loading, setLoading] = useState(!initialPoll);
  const [loadingComments, setLoadingComments] = useState(true);

  const [votedMap, setVotedMap] = useState<Record<string, string>>({});
  const [bookmarks, setBookmarks] = useState<Record<string, boolean>>({});
  const [myPollIds, setMyPollIds] = useState<Record<string, boolean>>({});
  const [myCommentIds, setMyCommentIds] = useState<Record<string, boolean>>({});

  // Comment composer & filter
  const [filterStance, setFilterStance] = useState<string>("ALL");
  const [cmtStance, setCmtStance] = useState<string>("");
  const [cmtAuthor, setCmtAuthor] = useState("");
  const [cmtPw, setCmtPw] = useState("");
  const [cmtText, setCmtText] = useState("");
  const [cmtBusy, setCmtBusy] = useState(false);
  const [cmtErr, setCmtErr] = useState("");
  const [copied, setCopied] = useState(false);

  // Author edit state
  const [editingBody, setEditingBody] = useState(false);
  const [editBodyText, setEditBodyText] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        setVotedMap(JSON.parse(window.localStorage.getItem("ca_poll_votes_v1") || "{}"));
        setBookmarks(JSON.parse(window.localStorage.getItem("ca_poll_bm_v1") || "{}"));
        setMyPollIds(JSON.parse(window.localStorage.getItem("ca_my_polls_v1") || "{}"));
        setMyCommentIds(JSON.parse(window.localStorage.getItem("ca_my_poll_cmts_v1") || "{}"));
      } catch {
        // ignore
      }
    }

    let alive = true;
    setLoadingComments(true);

    Promise.all([
      fetch(`/api/polls?id=${encodeURIComponent(pollId)}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/polls").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([detail, list]) => {
        if (!alive) return;
        if (detail?.success && detail.poll) {
          setPoll(detail.poll);
          setComments(detail.comments || []);
        }
        if (list?.success && Array.isArray(list.polls)) {
          setAllPolls(list.polls);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) {
          setLoading(false);
          setLoadingComments(false);
        }
      });

    return () => {
      alive = false;
    };
  }, [pollId]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allPolls.length };
    for (const p of allPolls) counts[p.category] = (counts[p.category] || 0) + 1;
    return counts;
  }, [allPolls]);

  const relatedPolls = useMemo(() => {
    const others = allPolls.filter((p) => p.id !== pollId);
    const sameCat = poll ? others.filter((p) => p.category === poll.category) : [];
    const rest = others
      .filter((p) => !poll || p.category !== poll.category)
      .sort(
        (a, b) =>
          b.options.reduce((s, o) => s + o.votes, 0) -
          a.options.reduce((s, o) => s + o.votes, 0)
      );
    return [...sameCat, ...rest].slice(0, 7);
  }, [allPolls, poll, pollId]);

  const visibleComments = useMemo(() => {
    if (filterStance === "ALL") return comments;
    return comments.filter((c) => c.stanceId === filterStance);
  }, [comments, filterStance]);

  const handleVote = async (optionId: string) => {
    if (!poll || poll.closed || votedMap[poll.id]) return;

    const nextVoted = { ...votedMap, [poll.id]: optionId };
    setVotedMap(nextVoted);
    try {
      window.localStorage.setItem("ca_poll_votes_v1", JSON.stringify(nextVoted));
    } catch {
      // ignore
    }

    setPoll((prev) =>
      prev
        ? {
            ...prev,
            options: prev.options.map((o) =>
              o.id === optionId ? { ...o, votes: o.votes + 1 } : o
            ),
          }
        : prev
    );

    try {
      const res = await fetch("/api/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "vote", pollId: poll.id, optionId }),
      });
      const j = await res.json();
      if (j?.success && j.poll) setPoll(j.poll);
    } catch {
      // keep optimistic
    }
  };

  const toggleBookmark = () => {
    if (!poll) return;
    setBookmarks((prev) => {
      const next = { ...prev, [poll.id]: !prev[poll.id] };
      try {
        window.localStorage.setItem("ca_poll_bm_v1", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleCopyShare = async () => {
    const url = `${typeof window !== "undefined" ? window.location.origin : "https://www.crossadmit.com"}/poll/${encodeURIComponent(pollId)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poll) return;
    setCmtErr("");
    if (!cmtStance) {
      setCmtErr(
        isKo
          ? "어느 쪽 편인지(또는 중립) 먼저 선택해 주세요."
          : "Pick a side (or Neutral) before posting."
      );
      return;
    }
    if (cmtText.trim().length < 2) {
      setCmtErr(isKo ? "의견을 2자 이상 입력해 주세요." : "Write at least 2 characters.");
      return;
    }
    setCmtBusy(true);
    try {
      const res = await fetch("/api/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "comment",
          pollId: poll.id,
          stanceId: cmtStance,
          author: cmtAuthor.trim() || (isKo ? "익명" : "Anonymous"),
          password: cmtPw.trim() || undefined,
          authorToken: getOrCreateAuthorToken(),
          text: cmtText.trim(),
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.success || !j.comment) {
        setCmtErr(j?.error || "Failed to post comment.");
        return;
      }
      setComments((prev) => [j.comment, ...prev]);
      setPoll((prev) => (prev ? { ...prev, commentCount: prev.commentCount + 1 } : prev));
      setMyCommentIds((prev) => {
        const next = { ...prev, [j.comment.id]: true };
        try {
          window.localStorage.setItem("ca_my_poll_cmts_v1", JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setCmtText("");
    } finally {
      setCmtBusy(false);
    }
  };

  const handleDeleteComment = async (commentId: string, byToken: boolean) => {
    if (!poll) return;
    let pw: string | undefined;
    if (!byToken) {
      const entered = window.prompt(isKo ? "작성 시 입력한 비밀번호를 입력하세요:" : "Enter delete PIN:");
      if (!entered) return;
      pw = entered.trim();
    } else if (!window.confirm(isKo ? "내 댓글을 삭제할까요?" : "Delete your comment?")) {
      return;
    }
    const res = await fetch("/api/polls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "delete_comment",
        pollId: poll.id,
        commentId,
        password: pw,
        authorToken: getOrCreateAuthorToken(),
      }),
    });
    const j = await res.json();
    if (j?.success) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } else {
      alert(j?.error || (isKo ? "삭제 권한이 없습니다." : "Not authorized."));
    }
  };

  const handleAuthorAction = async (action: "edit" | "close" | "delete") => {
    if (!poll) return;
    if (action === "delete" && !window.confirm(isKo ? "이 고민 글을 삭제할까요?" : "Delete this dilemma?")) {
      return;
    }
    const res = await fetch("/api/polls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        pollId: poll.id,
        bodyText: action === "edit" ? editBodyText : undefined,
        authorToken: getOrCreateAuthorToken(),
      }),
    });
    const j = await res.json();
    if (!j?.success) {
      alert(j?.error || (isKo ? "권한이 없습니다." : "Not authorized."));
      return;
    }
    if (action === "delete") {
      router.push("/poll");
      return;
    }
    if (j.poll) {
      setPoll(j.poll);
      setEditingBody(false);
    }
  };

  const totalVotes = poll ? poll.options.reduce((s, o) => s + o.votes, 0) : 0;
  const myChoice = poll ? votedMap[poll.id] : undefined;

  return (
    <div className="min-h-screen bg-[#0D131D] text-slate-100 pb-16">
      <div className="max-w-[1440px] mx-auto px-4 pt-6 grid grid-cols-1 lg:grid-cols-[210px_1fr_310px] gap-6 items-start">
        {/* 1. LEFT STICKY CATEGORY SIDEBAR (Persistent Polymarket Navigation!) */}
        <aside className="lg:sticky lg:top-20 space-y-1 order-2 lg:order-1">
          <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 px-3 pb-1 hidden lg:block">
            {isKo ? "카테고리" : "Categories"}
          </div>
          <div className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {POLL_CATEGORIES.map((cat) => {
              const active = poll?.category === cat.key;
              const cnt = categoryCounts[cat.key] || 0;
              return (
                <Link
                  key={cat.key}
                  href={cat.key === "all" ? "/poll" : `/poll?cat=${cat.key}`}
                  className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold whitespace-nowrap transition ${
                    active
                      ? "bg-[#1F2A3C] text-white font-black border border-slate-600"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent"
                  }`}
                >
                  <span>{isKo ? cat.labelKo : cat.labelEn}</span>
                  <span
                    className={`text-xs tabular-nums ${
                      active ? "text-[#FDE047] font-black" : "text-slate-500"
                    }`}
                  >
                    {cnt}
                  </span>
                </Link>
              );
            })}
          </div>
        </aside>

        {/* 2. CENTER MAIN POLL STAGE + FULL STANCE DEBATE COMMENTS */}
        <main className="space-y-5 min-w-0 order-1 lg:order-2">
          {/* Top Breadcrumb + Action Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/poll"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#17202E] hover:bg-[#1F2B3E] border border-slate-700 px-3.5 py-2 text-xs font-black text-slate-200 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isKo ? "어디갈까요? 전체 보기" : "All Polls"}</span>
            </Link>

            {poll && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleBookmark}
                  className={`rounded-xl border px-3 py-2 text-xs font-black inline-flex items-center gap-1 cursor-pointer transition ${
                    bookmarks[poll.id]
                      ? "bg-[#FDE047] text-[#111111] border-[#FDE047]"
                      : "bg-[#17202E] text-slate-300 border-slate-700 hover:border-slate-500"
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" fill={bookmarks[poll.id] ? "currentColor" : "none"} />
                  <span>{isKo ? "저장" : "Save"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyShare()}
                  className="rounded-xl bg-[#17202E] hover:bg-[#1F2B3E] border border-slate-700 px-3.5 py-2 text-xs font-black text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#A3E635]" /> : <Share2 className="w-3.5 h-3.5" />}
                  <span>{copied ? (isKo ? "링크 복사 완료!" : "Link Copied!") : isKo ? "투표 링크 공유" : "Share Poll"}</span>
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="rounded-2xl border border-slate-800 bg-[#17202E] p-12 text-center text-sm font-bold text-slate-400">
              {isKo ? "고민 투표를 불러오는 중입니다..." : "Loading poll..."}
            </div>
          ) : !poll ? (
            <div className="rounded-2xl border border-slate-800 bg-[#17202E] p-12 text-center space-y-4">
              <div className="text-lg font-black text-white">
                {isKo ? "해당 고민을 찾을 수 없습니다." : "Poll not found."}
              </div>
              <Link
                href="/poll"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FDE047] text-[#111111] px-5 py-2.5 text-sm font-black"
              >
                <span>{isKo ? "전체 고민 보러가기" : "Back to Polls"}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <>
              {/* Main Dilemma & Voting Card */}
              <section className="rounded-3xl border border-slate-700/80 bg-[#17202E] p-5 sm:p-7 space-y-6 shadow-xl">
                <div className="flex items-start gap-4">
                  <div
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl shrink-0 flex items-center justify-center text-sm font-black text-white border border-white/15 shadow-lg"
                    style={{
                      background: `linear-gradient(135deg, ${poll.options[0]?.color || "#1D4ED8"} 50%, ${poll.options[1]?.color || "#B45309"} 50%)`,
                    }}
                  >
                    VS
                  </div>
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-400">
                      <span className="rounded-md bg-slate-800 text-[#FDE047] px-2 py-0.5 font-black">
                        {poll.author}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{poll.closed ? (isKo ? "투표 마감" : "Closed") : `D-${poll.daysLeft}`}</span>
                      </span>
                      <span className="tabular-nums">
                        · {isKo ? `총 ${formatVoteCount(totalVotes, true)}명 투표` : `${formatVoteCount(totalVotes, false)} votes`}
                      </span>
                    </div>
                    <h1 className="text-xl sm:text-3xl font-black text-white leading-tight tracking-tight">
                      {isKo ? poll.titleKo : poll.titleEn}
                    </h1>
                  </div>
                </div>

                {/* Dilemma Body + Author Edit/Close/Delete */}
                {(poll.bodyKo || poll.bodyEn || myPollIds[poll.id]) && (
                  <div className="rounded-2xl bg-[#101724] border border-slate-800 p-4 sm:p-5 space-y-3">
                    {editingBody ? (
                      <div className="space-y-2.5">
                        <textarea
                          rows={4}
                          value={editBodyText}
                          onChange={(e) => setEditBodyText(e.target.value)}
                          className="w-full rounded-xl bg-[#17202E] border border-slate-600 p-3 text-sm text-white outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingBody(false)}
                            className="rounded-lg bg-slate-800 px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                          >
                            {isKo ? "취소" : "Cancel"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAuthorAction("edit")}
                            className="rounded-lg bg-[#FDE047] text-[#111111] px-4 py-1.5 text-xs font-black cursor-pointer"
                          >
                            {isKo ? "저장" : "Save"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed whitespace-pre-line">
                        {isKo ? poll.bodyKo : poll.bodyEn}
                      </p>
                    )}

                    {poll.isUserCreated && myPollIds[poll.id] && !editingBody && (
                      <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-800 text-xs font-black">
                        <button
                          type="button"
                          onClick={() => {
                            setEditBodyText(poll.bodyKo || "");
                            setEditingBody(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-slate-200 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{isKo ? "본문 수정" : "Edit"}</span>
                        </button>
                        {!poll.closed && (
                          <button
                            type="button"
                            onClick={() => void handleAuthorAction("close")}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 px-3 py-1.5 text-amber-300 cursor-pointer"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>{isKo ? "투표 마감" : "Close Poll"}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleAuthorAction("delete")}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 px-3 py-1.5 text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isKo ? "삭제" : "Delete"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Big 1-Click Voting Options */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-black text-slate-400">
                    <span>
                      {myChoice
                        ? isKo
                          ? "✓ 투표가 반영되었습니다"
                          : "✓ Your vote has been counted"
                        : isKo
                        ? "로그인 없이 원하는 대학을 클릭해 바로 투표하세요"
                        : "Click an option to vote instantly (no login)"}
                    </span>
                  </div>

                  {poll.options.map((opt) => {
                    const pct = totalVotes > 0 ? (opt.votes / totalVotes) * 100 : 0;
                    const chosen = myChoice === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={Boolean(poll.closed)}
                        onClick={() => void handleVote(opt.id)}
                        className={`w-full relative overflow-hidden rounded-2xl border-2 px-5 py-4 text-left transition cursor-pointer disabled:opacity-60 ${
                          chosen
                            ? "border-[#FDE047] bg-[#1E2B40]"
                            : "border-slate-700 hover:border-slate-500 bg-[#101724]"
                        }`}
                      >
                        <div
                          className="absolute inset-y-0 left-0 opacity-30 transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: opt.color }}
                        />
                        <div className="relative z-10 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: opt.color }}
                            />
                            <span className="text-base sm:text-lg font-black text-white truncate">
                              {chosen ? "✓ " : ""}
                              {isKo ? opt.labelKo : opt.labelEn}
                            </span>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <div className="text-lg sm:text-xl font-black text-[#FDE047]">
                              {pct > 0 && pct < 1 ? "<1%" : `${pct.toFixed(1)}%`}
                            </div>
                            <div className="text-[11px] font-bold text-slate-400">
                              {opt.votes.toLocaleString()}{isKo ? "표" : " votes"}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Full Stance-Tagged Debate Comment Section */}
              <section className="rounded-3xl border border-slate-700/80 bg-[#17202E] p-5 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-[#FDE047]" />
                    <h2 className="text-lg font-black text-white">
                      {isKo ? `익명 토론 댓글 (${comments.length})` : `Anonymous Debate (${comments.length})`}
                    </h2>
                  </div>

                  {/* Filter pills by stance */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFilterStance("ALL")}
                      className={`rounded-lg px-2.5 py-1 text-xs font-black cursor-pointer ${
                        filterStance === "ALL"
                          ? "bg-[#FDE047] text-[#111111]"
                          : "bg-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      {isKo ? "전체" : "All"}
                    </button>
                    {poll.options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFilterStance(opt.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-black cursor-pointer ${
                          filterStance === opt.id
                            ? "bg-sky-500 text-white"
                            : "bg-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        {isKo ? opt.labelKo : opt.labelEn}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setFilterStance("neutral")}
                      className={`rounded-lg px-2.5 py-1 text-xs font-black cursor-pointer ${
                        filterStance === "neutral"
                          ? "bg-slate-200 text-[#111111]"
                          : "bg-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      {isKo ? "중립" : "Neutral"}
                    </button>
                  </div>
                </div>

                {/* Comment Composer (Stance Required, Nickname & PIN Optional, No Edit — Delete Only) */}
                <form
                  onSubmit={handlePostComment}
                  className="rounded-2xl bg-[#101724] border border-slate-800 p-4 space-y-3"
                >
                  <div className="text-xs font-black text-slate-300">
                    {isKo ? "어느 대학 편인가요? (필수 선택)" : "Pick your side (required)"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {poll.options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCmtStance(opt.id)}
                        className={`rounded-xl px-3.5 py-2 text-xs font-black border cursor-pointer transition ${
                          cmtStance === opt.id
                            ? "bg-[#FDE047] text-[#111111] border-[#FDE047]"
                            : "bg-[#17202E] text-slate-300 border-slate-700 hover:border-slate-500"
                        }`}
                      >
                        {isKo ? opt.labelKo : opt.labelEn}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setCmtStance("neutral")}
                      className={`rounded-xl px-3.5 py-2 text-xs font-black border cursor-pointer transition ${
                        cmtStance === "neutral"
                          ? "bg-slate-200 text-[#111111] border-slate-200"
                          : "bg-[#17202E] text-slate-300 border-slate-700 hover:border-slate-500"
                      }`}
                    >
                      {isKo ? "중립" : "Neutral"}
                    </button>
                  </div>

                  {cmtErr && <div className="text-xs font-bold text-rose-400">{cmtErr}</div>}

                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={cmtAuthor}
                      onChange={(e) => setCmtAuthor(e.target.value)}
                      placeholder={isKo ? "닉네임 (선택 · 기본 익명)" : "Nickname (optional)"}
                      className="rounded-xl bg-[#17202E] border border-slate-700 px-3 py-2 text-xs font-bold text-white outline-none"
                    />
                    <input
                      type="password"
                      value={cmtPw}
                      onChange={(e) => setCmtPw(e.target.value)}
                      placeholder={isKo ? "삭제용 비번 (선택)" : "Delete PIN (optional)"}
                      className="rounded-xl bg-[#17202E] border border-slate-700 px-3 py-2 text-xs font-bold text-white outline-none"
                    />
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={cmtText}
                      onChange={(e) => setCmtText(e.target.value)}
                      placeholder={
                        isKo
                          ? "재학생·합격생·경험자의 솔직한 조언을 남겨주세요..."
                          : "Share honest advice (no login needed)..."
                      }
                      className="flex-1 rounded-xl bg-[#17202E] border border-slate-700 focus:border-[#FDE047] px-3.5 py-2.5 text-sm font-medium text-white outline-none"
                    />
                    <button
                      type="submit"
                      disabled={cmtBusy}
                      className="rounded-xl bg-[#FDE047] hover:bg-[#fef08a] text-[#111111] px-5 py-2.5 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Send className="w-4 h-4" />
                      <span>{isKo ? "등록" : "Post"}</span>
                    </button>
                  </div>
                </form>

                {/* Comments Feed */}
                <div className="space-y-3">
                  {loadingComments ? (
                    <div className="text-xs text-slate-500 py-6 text-center">
                      {isKo ? "댓글 불러오는 중..." : "Loading comments..."}
                    </div>
                  ) : visibleComments.length === 0 ? (
                    <div className="text-xs text-slate-500 py-8 text-center rounded-2xl border border-dashed border-slate-800">
                      {isKo ? "아직 댓글이 없습니다. 첫 번째 조언을 남겨보세요!" : "No comments yet — be the first!"}
                    </div>
                  ) : (
                    visibleComments.map((c) => {
                      const matchedOpt = poll.options.find((o) => o.id === c.stanceId);
                      const stanceLabel = matchedOpt
                        ? isKo
                          ? matchedOpt.labelKo
                          : matchedOpt.labelEn
                        : isKo
                        ? "중립"
                        : "Neutral";
                      const canDelete = Boolean(myCommentIds[c.id] || c.hasPassword);
                      return (
                        <div
                          key={c.id}
                          className="rounded-2xl bg-[#101724] border border-slate-800 p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="rounded-md px-2.5 py-0.5 text-[11px] font-black text-white"
                                style={{ backgroundColor: matchedOpt?.color || "#475569" }}
                              >
                                {stanceLabel}
                              </span>
                              <span className="text-xs font-black text-slate-200">{c.author}</span>
                            </div>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteComment(c.id, Boolean(myCommentIds[c.id]))}
                                className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                                title={isKo ? "댓글 삭제" : "Delete comment"}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                            {c.text}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            </>
          )}
        </main>

        {/* 3. RIGHT STICKY DISCOVERY SIDEBAR (Keep Users Browsing Other Polls + Real VS Data!) */}
        <aside className="lg:sticky lg:top-20 space-y-4 order-3">
          {/* Direct Link to Matching Real Cross-Admit Statistical VS Page */}
          {poll?.relatedVsSlug && (
            <Link
              href={`/vs/${poll.relatedVsSlug}`}
              className="block rounded-2xl border-2 border-[#FDE047]/60 bg-gradient-to-br from-[#1B2436] to-[#131B29] hover:border-[#FDE047] p-4 space-y-2 transition group"
            >
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-[#FDE047]">
                <BarChart3 className="w-3.5 h-3.5" />
                <span>{isKo ? "실제 합격자 통계 데이터" : "REAL CROSS-ADMIT DATA"}</span>
              </div>
              <div className="text-sm font-black text-white group-hover:text-[#FDE047] transition">
                {isKo
                  ? "이 대학들 실제 동시합격 선택률 보러가기 →"
                  : "See real cross-admit enrollment split →"}
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                {isKo
                  ? "투표 의견과 함께 실제 등록자 스펙·비율까지 비교해 보세요."
                  : "Compare community votes against actual revealed enrollment stats."}
              </p>
            </Link>
          )}

          {/* Post Your Own Dilemma CTA */}
          <Link
            href="/poll?create=1"
            className="block rounded-2xl border border-[#A3E635]/40 bg-[#14231C] hover:border-[#A3E635] p-4 space-y-2 transition"
          >
            <div className="inline-flex items-center gap-1 text-[11px] font-black text-[#A3E635]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isKo ? "올리면 24시간 Pro 무료" : "UNLOCK 24H PRO FREE"}</span>
            </div>
            <div className="text-sm font-black text-white flex items-center justify-between">
              <span>{isKo ? "나도 내 고민 올리기" : "Post Your Own Dilemma"}</span>
              <Plus className="w-4 h-4 text-[#A3E635]" />
            </div>
          </Link>

          {/* Other Trending Polls (Polymarket Continuous Discovery Feed) */}
          <div className="rounded-2xl border border-slate-800 bg-[#151D2B] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-white">
                <Flame className="w-4 h-4 text-[#FDE047]" />
                <span>{isKo ? "지금 뜨거운 다른 고민" : "More Hot Dilemmas"}</span>
              </span>
              <Link href="/poll" className="text-[11px] font-bold text-slate-400 hover:text-[#FDE047]">
                {isKo ? "전체 →" : "All →"}
              </Link>
            </div>

            <div className="divide-y divide-slate-800/80">
              {relatedPolls.map((rp) => {
                const tot = rp.options.reduce((s, o) => s + o.votes, 0);
                const lead = [...rp.options].sort((a, b) => b.votes - a.votes)[0];
                const leadPct = tot > 0 && lead ? Math.round((lead.votes / tot) * 100) : 50;
                return (
                  <Link
                    key={rp.id}
                    href={`/poll/${rp.id}`}
                    className="block py-3 first:pt-1 last:pb-0 group space-y-1.5"
                  >
                    <div className="text-xs font-black text-slate-200 group-hover:text-[#FDE047] transition line-clamp-2 leading-snug">
                      {isKo ? rp.titleKo : rp.titleEn}
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 tabular-nums">
                      <span className="text-sky-300 font-black">
                        {isKo ? lead?.labelKo : lead?.labelEn} {leadPct}%
                      </span>
                      <span>
                        {isKo ? `투표 ${formatVoteCount(tot, true)}` : `${formatVoteCount(tot, false)} votes`} · D-{rp.daysLeft}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
