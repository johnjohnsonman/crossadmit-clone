"use client";

import { useEffect, useMemo, useState } from "react";
import {
  MessageSquare,
  ThumbsUp,
  Send,
  CornerDownRight,
  Flag,
  Trash2,
  ShieldCheck,
  Flame,
  Clock,
  Scale,
} from "lucide-react";
import { useApp } from "./AppContext";
import { useRouteLang } from "./usePageEffectiveLang";
import { getVsCopy, tpl, type VsCopy } from "@/lib/vsI18n";

interface VsDebateReply {
  id: string;
  author: string;
  stanceSlug: string;
  verifiedUni?: string;
  text: string;
  likes: number;
  createdAt: string;
}

interface VsDebateComment {
  id: string;
  pairKey: string;
  author: string;
  stanceSlug: string;
  verifiedUni?: string;
  text: string;
  likes: number;
  reports: number;
  hasPassword?: boolean;
  replies: VsDebateReply[];
  createdAt: string;
}

interface Props {
  leftSlug: string;
  rightSlug: string;
  leftName: string;
  rightName: string;
  leftShort: string;
  rightShort: string;
  leftColor: string;
  rightColor: string;
  leftLogoUrl?: string;
  rightLogoUrl?: string;
}

function formatRelativeTime(iso: string, vc: VsCopy): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "";
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return vc.justNow;
  if (diffMin < 60) return tpl(vc.minsAgo, { n: diffMin });
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return tpl(vc.hoursAgo, { n: diffHr });
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${mm}.${dd}`;
}

export default function VsDebateComments({
  leftSlug,
  rightSlug,
  leftName,
  rightName,
  leftShort,
  rightShort,
  leftColor,
  rightColor,
  leftLogoUrl,
  rightLogoUrl,
}: Props) {
  const { verifiedUniversity } = useApp();
  const lang = useRouteLang();
  const vc = getVsCopy(lang);

  const [comments, setComments] = useState<VsDebateComment[]>([]);
  const [stanceCounts, setStanceCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  // Composer state — stance is REQUIRED (user must pick left university, right university, or neutral)
  const [stanceSlug, setStanceSlug] = useState<string>("");
  const [author, setAuthor] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [text, setText] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  // Filter & sort
  const [sortBy, setSortBy] = useState<"best" | "latest">("best");
  const [filterStance, setFilterStance] = useState<string>("ALL");

  // Reply state
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyStance, setReplyStance] = useState<string>("neutral");
  const [replyAuthor, setReplyAuthor] = useState<string>("");
  const [replyText, setReplyText] = useState<string>("");
  const [replyBusy, setReplyBusy] = useState(false);

  // Delete state + browser auto-author token (lets authors delete without password on same browser!)
  const [deleteOpenId, setDeleteOpenId] = useState<string | null>(null);
  const [deletePw, setDeletePw] = useState<string>("");
  const [myCommentIds, setMyCommentIds] = useState<Record<string, boolean>>({});
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [reportedIds, setReportedIds] = useState<Record<string, boolean>>({});

  const getOrCreateAuthorToken = (): string => {
    if (typeof window === "undefined") return "";
    let t = window.localStorage.getItem("ca_author_token_v1") || "";
    if (!t) {
      t = `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem("ca_author_token_v1", t);
    }
    return t;
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = JSON.parse(window.localStorage.getItem("ca_vs_my_comments_v1") || "{}") as Record<string, boolean>;
      if (saved && typeof saved === "object") setMyCommentIds(saved);
    } catch {
      // ignore
    }
  }, []);

  const neutralLabel = vc.neutral;

  const loadComments = async () => {
    try {
      const res = await fetch(
        `/api/vs/comments?left=${encodeURIComponent(leftSlug)}&right=${encodeURIComponent(rightSlug)}`
      );
      const j = await res.json();
      if (j.success) {
        setComments(j.comments || []);
        setStanceCounts(j.stanceCounts || {});
      }
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadComments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leftSlug, rightSlug]);

  const lKey = leftSlug.toLowerCase();
  const rKey = rightSlug.toLowerCase();
  const leftVotes = stanceCounts[lKey] || 0;
  const rightVotes = stanceCounts[rKey] || 0;
  const neutralVotes = stanceCounts.neutral || 0;
  const totalVotes = leftVotes + rightVotes + neutralVotes;

  const leftVotePct = totalVotes > 0 ? Math.round((leftVotes / totalVotes) * 100) : 0;
  const rightVotePct = totalVotes > 0 ? Math.round((rightVotes / totalVotes) * 100) : 0;
  const neutralVotePct = totalVotes > 0 ? Math.max(0, 100 - leftVotePct - rightVotePct) : 0;

  const visibleComments = useMemo(() => {
    const filtered =
      filterStance === "ALL"
        ? comments
        : comments.filter((c) => c.stanceSlug.toLowerCase() === filterStance);
    if (sortBy === "best") {
      return [...filtered].sort(
        (a, b) =>
          b.likes - a.likes ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [comments, filterStance, sortBy]);

  const renderStanceBadge = (slug: string) => {
    const k = slug.toLowerCase();
    if (k === lKey) {
      return (
        <span
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-black text-white"
          style={{ backgroundColor: leftColor || "#1D4ED8" }}
        >
          <span>{leftName}</span>
        </span>
      );
    }
    if (k === rKey) {
      return (
        <span
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-black text-white"
          style={{ backgroundColor: rightColor || "#B91C1C" }}
        >
          <span>{rightName}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-black bg-stone-200 text-stone-800 border border-stone-300">
        <span>{neutralLabel}</span>
      </span>
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!stanceSlug) {
      setErrorMsg(
        tpl(vc.errChooseStance, { left: leftName, right: rightName, neutral: neutralLabel })
      );
      return;
    }
    if (text.trim().length < 2) {
      setErrorMsg(vc.errMinChars);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/vs/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          left: leftSlug,
          right: rightSlug,
          stanceSlug,
          author: author.trim() || vc.anonymous,
          verifiedUni: verifiedUniversity?.shortName,
          text: text.trim(),
          password: password.trim() || undefined,
          authorToken: getOrCreateAuthorToken(),
        }),
      });
      const j = await res.json();
      if (!res.ok || !j.success) {
        setErrorMsg(j.error || vc.errSubmitFail);
        return;
      }
      if (j.comment?.id && typeof window !== "undefined") {
        setMyCommentIds((prev) => {
          const next = { ...prev, [j.comment.id]: true };
          try {
            window.localStorage.setItem("ca_vs_my_comments_v1", JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }
      setText("");
      await loadComments();
    } catch {
      setErrorMsg(vc.errNetwork);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async (commentId: string, replyId?: string) => {
    const key = replyId ? `${commentId}:${replyId}` : commentId;
    if (likedIds[key]) return;
    setLikedIds((prev) => ({ ...prev, [key]: true }));
    try {
      const res = await fetch("/api/vs/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "like",
          left: leftSlug,
          right: rightSlug,
          commentId,
          replyId,
        }),
      });
      const j = await res.json();
      if (j.success && j.comment) {
        setComments((prev) => prev.map((c) => (c.id === commentId ? j.comment : c)));
      }
    } catch {
      // ignore
    }
  };

  const handleReplySubmit = async (commentId: string) => {
    if (replyText.trim().length < 2) return;
    setReplyBusy(true);
    try {
      const res = await fetch("/api/vs/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reply",
          left: leftSlug,
          right: rightSlug,
          commentId,
          stanceSlug: replyStance,
          author: replyAuthor.trim() || vc.anonymous,
          verifiedUni: verifiedUniversity?.shortName,
          text: replyText.trim(),
        }),
      });
      const j = await res.json();
      if (j.success && j.comment) {
        setComments((prev) => prev.map((c) => (c.id === commentId ? j.comment : c)));
        setReplyText("");
        setReplyOpenId(null);
      }
    } finally {
      setReplyBusy(false);
    }
  };

  const handleReport = async (commentId: string) => {
    if (reportedIds[commentId]) return;
    setReportedIds((prev) => ({ ...prev, [commentId]: true }));
    const res = await fetch("/api/vs/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "report",
        left: leftSlug,
        right: rightSlug,
        commentId,
      }),
    });
    const j = await res.json();
    if (j.success && j.hidden) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    }
  };

  const handleDelete = async (commentId: string, directByToken = false) => {
    if (!directByToken && !deletePw.trim()) return;
    const res = await fetch("/api/vs/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "delete",
        left: leftSlug,
        right: rightSlug,
        commentId,
        password: directByToken ? undefined : deletePw.trim(),
        authorToken: getOrCreateAuthorToken(),
      }),
    });
    const j = await res.json();
    if (j.success) {
      setDeleteOpenId(null);
      setDeletePw("");
      await loadComments();
    } else {
      alert(j.error || vc.errWrongPin);
    }
  };

  return (
    <section
      id="vs-debate"
      aria-label="Anonymous VS debate comments"
      className="nb-box bg-white overflow-hidden"
    >
      {/* Header */}
      <div className="bg-[#18181B] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#FDE047]" />
            <h2 className="text-base sm:text-lg font-black">
              {tpl(vc.debateTitle, { left: leftShort, right: rightShort })}
            </h2>
            <span className="rounded-md bg-[#FDE047] text-[#111111] px-2 py-0.5 text-xs font-black tabular">
              {totalVotes.toLocaleString()}
            </span>
          </div>
          <p className="text-xs text-stone-300 font-medium">
            {vc.debateSubtitle}
          </p>
        </div>

        {/* Live Comment Vote Tally */}
        {totalVotes > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-black tabular">
            <span
              className="rounded px-2 py-1 text-white"
              style={{ backgroundColor: leftColor || "#1D4ED8" }}
            >
              {leftShort} {leftVotes} ({leftVotePct}%)
            </span>
            <span
              className="rounded px-2 py-1 text-white"
              style={{ backgroundColor: rightColor || "#B91C1C" }}
            >
              {rightShort} {rightVotes} ({rightVotePct}%)
            </span>
            <span className="rounded px-2 py-1 bg-stone-700 text-stone-200">
              {neutralLabel} {neutralVotes} ({neutralVotePct}%)
            </span>
          </div>
        )}
      </div>

      {/* Live Proportional Vote Bar (when >=1 comment exists) */}
      {totalVotes > 0 && (
        <div className="h-2.5 w-full flex bg-stone-200 border-b border-stone-300 overflow-hidden">
          {leftVotes > 0 && (
            <div style={{ width: `${leftVotePct}%`, backgroundColor: leftColor || "#1D4ED8" }} />
          )}
          {neutralVotes > 0 && <div style={{ width: `${neutralVotePct}%`, backgroundColor: "#A8A29E" }} />}
          {rightVotes > 0 && (
            <div style={{ width: `${rightVotePct}%`, backgroundColor: rightColor || "#B91C1C" }} />
          )}
        </div>
      )}

      {/* Composer Form */}
      <form onSubmit={handleSubmit} className="p-4 sm:p-5 bg-[#FAFAF9] border-b border-stone-200 space-y-3.5">
        {/* Step 1: REQUIRED Vote Choice (University Name / University Name / Neutral — NO "어디 편") */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-[#111111]">
            <Scale className="w-3.5 h-3.5 text-amber-600" />
            <span>
              {vc.castVoteRequired}
            </span>
            <span className="text-[11px] font-bold text-rose-600">*</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {/* Left University Button */}
            <button
              type="button"
              onClick={() => {
                setStanceSlug(lKey);
                setErrorMsg("");
              }}
              className={`rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-black border-2 transition cursor-pointer flex items-center justify-center gap-2 ${
                stanceSlug === lKey
                  ? "text-white border-[#111111] shadow-[3px_3px_0px_#111111]"
                  : "bg-white text-[#111111] border-stone-300 hover:border-[#111111]"
              }`}
              style={stanceSlug === lKey ? { backgroundColor: leftColor || "#1D4ED8" } : undefined}
            >
              {leftLogoUrl && (
                <span className="w-5 h-5 rounded bg-white p-0.5 inline-flex items-center justify-center shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={leftLogoUrl} alt={leftShort} className="w-full h-full object-contain" />
                </span>
              )}
              <span className="truncate">{leftName}</span>
            </button>

            {/* Right University Button */}
            <button
              type="button"
              onClick={() => {
                setStanceSlug(rKey);
                setErrorMsg("");
              }}
              className={`rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-black border-2 transition cursor-pointer flex items-center justify-center gap-2 ${
                stanceSlug === rKey
                  ? "text-white border-[#111111] shadow-[3px_3px_0px_#111111]"
                  : "bg-white text-[#111111] border-stone-300 hover:border-[#111111]"
              }`}
              style={stanceSlug === rKey ? { backgroundColor: rightColor || "#B91C1C" } : undefined}
            >
              {rightLogoUrl && (
                <span className="w-5 h-5 rounded bg-white p-0.5 inline-flex items-center justify-center shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={rightLogoUrl} alt={rightShort} className="w-full h-full object-contain" />
                </span>
              )}
              <span className="truncate">{rightName}</span>
            </button>

            {/* Neutral Button */}
            <button
              type="button"
              onClick={() => {
                setStanceSlug("neutral");
                setErrorMsg("");
              }}
              className={`rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-black border-2 transition cursor-pointer flex items-center justify-center gap-1.5 ${
                stanceSlug === "neutral"
                  ? "bg-[#18181B] text-[#FDE047] border-[#111111] shadow-[3px_3px_0px_#111111]"
                  : "bg-white text-stone-700 border-stone-300 hover:border-[#111111]"
              }`}
            >
              <span>{neutralLabel}</span>
            </button>
          </div>
        </div>

        {/* Step 2: Optional Nickname + Delete Password */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            maxLength={20}
            placeholder={vc.nicknamePlaceholder}
            className="rounded-lg border border-stone-300 focus:border-[#18181B] bg-white px-3 py-1.5 text-xs font-bold w-40 sm:w-44 focus:outline-none"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={16}
            placeholder={vc.deletePinPlaceholder}
            className="rounded-lg border border-stone-300 focus:border-[#18181B] bg-white px-3 py-1.5 text-xs font-bold w-40 sm:w-44 focus:outline-none"
          />
          {verifiedUniversity && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#A3E635] border border-[#18181B] px-2 py-1 text-[11px] font-black text-[#111111]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{tpl(vc.verifiedStudentAuto, { name: verifiedUniversity.shortName })}</span>
            </span>
          )}
        </div>

        {/* Step 3: Textarea + Submit */}
        <div className="flex flex-col sm:flex-row gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder={tpl(vc.debateInputPlaceholder, { left: leftShort, right: rightShort })}
            className="flex-1 rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-white px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#111111] focus:outline-none resize-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="nb-btn bg-[#FDE047] hover:bg-[#FACC15] text-[#111111] px-5 py-2.5 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? "..." : vc.postBtn}</span>
          </button>
        </div>

        {errorMsg && (
          <p className="text-xs font-black text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {errorMsg}
          </p>
        )}
      </form>

      {/* Filter & Sort Toolbar */}
      <div className="px-4 sm:px-5 py-3 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2 bg-white">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: "ALL", label: `${vc.tabAll} (${totalVotes})` },
            { key: lKey, label: `${leftShort} (${leftVotes})` },
            { key: rKey, label: `${rightShort} (${rightVotes})` },
            { key: "neutral", label: `${neutralLabel} (${neutralVotes})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterStance(tab.key)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                filterStance === tab.key
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSortBy("best")}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer ${
              sortBy === "best"
                ? "bg-[#FEF08A] text-[#111111] border-[#18181B]"
                : "bg-white text-stone-600 border-stone-300"
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{vc.sortBest}</span>
          </button>
          <button
            type="button"
            onClick={() => setSortBy("latest")}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer ${
              sortBy === "latest"
                ? "bg-[#FEF08A] text-[#111111] border-[#18181B]"
                : "bg-white text-stone-600 border-stone-300"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{vc.sortLatest}</span>
          </button>
        </div>
      </div>

      {/* Comments List */}
      <div className="divide-y divide-stone-200">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-stone-400">
            {vc.loadingComments}
          </div>
        ) : visibleComments.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <div className="text-sm font-black text-stone-700">
              {tpl(vc.emptyCommentsTitle, { left: leftShort, right: rightShort })}
            </div>
            <p className="text-xs font-medium text-stone-400">
              {vc.emptyCommentsSub}
            </p>
          </div>
        ) : (
          visibleComments.map((c) => (
            <div key={c.id} className="p-4 sm:p-5 space-y-2.5 hover:bg-[#FAFAF9]/60 transition">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {renderStanceBadge(c.stanceSlug)}
                  <span className="text-xs font-black text-[#111111]">{c.author}</span>
                  {c.verifiedUni && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-black text-emerald-800">
                      <ShieldCheck className="w-3 h-3" />
                      {c.verifiedUni}
                    </span>
                  )}
                  <span className="text-[11px] font-semibold text-stone-400">
                    {formatRelativeTime(c.createdAt, vc)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleLike(c.id)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-black cursor-pointer transition ${
                      likedIds[c.id]
                        ? "bg-[#FEF08A] border-[#18181B] text-[#111111]"
                        : "bg-white border-stone-200 text-stone-600 hover:border-[#18181B]"
                    }`}
                  >
                    <ThumbsUp className="w-3 h-3" />
                    <span className="tabular">{c.likes}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyOpenId(replyOpenId === c.id ? null : c.id);
                      setReplyStance(stanceSlug || "neutral");
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white hover:border-[#18181B] px-2 py-0.5 text-[11px] font-bold text-stone-600 cursor-pointer"
                  >
                    <CornerDownRight className="w-3 h-3" />
                    <span>{`${vc.replyBtn}${c.replies.length ? ` (${c.replies.length})` : ""}`}</span>
                  </button>
                  {(c.hasPassword || myCommentIds[c.id]) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (myCommentIds[c.id]) {
                          if (window.confirm(vc.confirmDeleteMine)) {
                            void handleDelete(c.id, true);
                          }
                          return;
                        }
                        setDeleteOpenId(deleteOpenId === c.id ? null : c.id);
                        setDeletePw("");
                      }}
                      className="text-stone-400 hover:text-rose-600 p-0.5 cursor-pointer"
                      title={myCommentIds[c.id] ? vc.deleteMyComment : vc.deleteWithPin}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleReport(c.id)}
                    className={`p-0.5 cursor-pointer ${
                      reportedIds[c.id] ? "text-rose-500" : "text-stone-300 hover:text-rose-500"
                    }`}
                    title={vc.reportTitle}
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-xs sm:text-sm font-medium text-stone-800 leading-relaxed whitespace-pre-line">
                {c.text}
              </p>

              {/* Inline Delete Confirm */}
              {deleteOpenId === c.id && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="password"
                    value={deletePw}
                    onChange={(e) => setDeletePw(e.target.value)}
                    placeholder={vc.enterPinPlaceholder}
                    className="rounded border border-stone-300 px-2.5 py-1 text-xs font-bold w-44"
                  />
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="rounded bg-rose-600 text-white px-2.5 py-1 text-xs font-black cursor-pointer"
                  >
                    {vc.confirmDeleteBtn}
                  </button>
                </div>
              )}

              {/* Replies List */}
              {c.replies.length > 0 && (
                <div className="pl-4 sm:pl-6 pt-2 space-y-2 border-l-2 border-stone-200">
                  {c.replies.map((r) => (
                    <div key={r.id} className="bg-stone-50 rounded-xl px-3.5 py-2.5 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {renderStanceBadge(r.stanceSlug)}
                          <span className="text-[11px] font-black text-[#111111]">{r.author}</span>
                          <span className="text-[10px] font-semibold text-stone-400">
                            {formatRelativeTime(r.createdAt, vc)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleLike(c.id, r.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-black text-stone-500 hover:text-[#111111] cursor-pointer"
                        >
                          <ThumbsUp className="w-3 h-3" />
                          <span>{r.likes}</span>
                        </button>
                      </div>
                      <p className="text-xs font-medium text-stone-700 leading-relaxed whitespace-pre-line">
                        {r.text}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Inline Reply Composer */}
              {replyOpenId === c.id && (
                <div className="pl-4 sm:pl-6 pt-2 space-y-2 border-l-2 border-[#18181B]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { k: lKey, lbl: leftShort },
                      { k: rKey, lbl: rightShort },
                      { k: "neutral", lbl: neutralLabel },
                    ].map((opt) => (
                      <button
                        key={opt.k}
                        type="button"
                        onClick={() => setReplyStance(opt.k)}
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-black cursor-pointer ${
                          replyStance === opt.k
                            ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                            : "bg-white text-stone-600 border-stone-300"
                        }`}
                      >
                        {opt.lbl}
                      </button>
                    ))}
                    <input
                      type="text"
                      value={replyAuthor}
                      onChange={(e) => setReplyAuthor(e.target.value)}
                      maxLength={20}
                      placeholder={vc.replyNickname}
                      className="rounded border border-stone-300 px-2 py-0.5 text-[11px] font-bold w-28"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      maxLength={350}
                      placeholder={vc.replyPlaceholder}
                      className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-[#18181B]"
                    />
                    <button
                      type="button"
                      disabled={replyBusy}
                      onClick={() => handleReplySubmit(c.id)}
                      className="rounded-lg bg-[#18181B] text-[#FDE047] px-3.5 py-1.5 text-xs font-black cursor-pointer shrink-0"
                    >
                      {vc.replySubmit}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
