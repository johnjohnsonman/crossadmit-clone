"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ThumbsUp,
  MessageSquare,
  BarChart3,
  Trash2,
  Share2,
  Check,
  ExternalLink,
  Send,
  Sparkles,
  Languages,
} from "lucide-react";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { PASS_STORAGE_KEY } from "@/lib/premium";
import CommunityFlairPicker, { type FlairSelection } from "./CommunityFlairPicker";
import { usePageEffectiveLang } from "./usePageEffectiveLang";
import { pickLang } from "@/lib/siteTranslations";
import UniversityEmblem from "./UniversityEmblem";
import {
  BOARD_LABELS,
  ROLE_LABELS,
  type AuthorRoleKey,
  type CommunityPost,
} from "@/lib/communityTypes";
import type { Lang } from "@/lib/types";

function formatPostDate(iso: string, lang: Lang): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
    const diffMs = Date.now() - d.getTime();
    const diffMin = Math.floor(diffMs / 60_000);
    if (diffMin >= 0 && diffMin < 60) {
      return lang === "ko" ? `${Math.max(1, diffMin)}분 전` : `${Math.max(1, diffMin)}m ago`;
    }
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr >= 0 && diffHr < 24) {
      return lang === "ko" ? `${diffHr}시간 전` : `${diffHr}h ago`;
    }
    return d.toISOString().slice(0, 10);
  } catch {
    return iso.slice(0, 10);
  }
}

function pickLabel4(
  map: { ko: string; en: string; ja: string; zh: string },
  lang: Lang
): string {
  if (lang === "ko") return map.ko;
  if (lang === "ja") return map.ja;
  if (lang === "zh") return map.zh;
  return map.en;
}

export default function CommunityPostDetailClient({
  initialPost,
  initialRelated = [],
  ssrLang,
}: {
  initialPost: CommunityPost;
  initialRelated?: CommunityPost[];
  ssrLang?: Lang;
}) {
  const router = useRouter();
  const { lang: appLang } = useApp();
  const { refresh: refreshEntitlement } = usePassEntitlement();
  const lang = usePageEffectiveLang(ssrLang || appLang);
  const isKo = lang === "ko";

  const [post, setPost] = useState<CommunityPost>(initialPost);
  const [related] = useState<CommunityPost[]>(initialRelated);
  const [liked, setLiked] = useState(false);
  const [votedOptId, setVotedOptId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // 1-Click Auto-Translate state (for cross-border exchange & global discussions!)
  const [translatedPost, setTranslatedPost] = useState<{ title: string; content: string } | null>(null);
  const [showTranslatedPost, setShowTranslatedPost] = useState(false);
  const [translatingPost, setTranslatingPost] = useState(false);
  const [translatedComments, setTranslatedComments] = useState<Record<string, { text: string; shown: boolean }>>({});
  const [translatingCommentId, setTranslatingCommentId] = useState<string | null>(null);

  // Comment form
  const [commentText, setCommentText] = useState("");
  const [commentAuthor, setCommentAuthor] = useState("");
  const [commentRole, setCommentRole] = useState<AuthorRoleKey>("anon");
  const [commentSchool, setCommentSchool] = useState("");
  const [commentPin, setCommentPin] = useState("");
  const [commentFlair, setCommentFlair] = useState<FlairSelection>({ enabled: false, label: "", verified: false });
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [g2gUnlockedNotice, setG2gUnlockedNotice] = useState(false);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<{ type: "post" | "comment"; id?: string } | null>(null);
  const [deletePin, setDeletePin] = useState("");
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedVote = window.localStorage.getItem(`ca_comm_vote_${post.id}`);
      if (savedVote) setVotedOptId(savedVote);
      const savedLike = window.localStorage.getItem(`ca_comm_like_${post.id}`);
      if (savedLike === "1") setLiked(true);
      const savedNick = window.localStorage.getItem("ca_guest_nick");
      if (savedNick) setCommentAuthor(savedNick);
    } catch {
      // ignore
    }
  }, [post.id]);

  const uniDisplayName =
    lang === "ko"
      ? post.universityNameKo || post.universityNameEn
      : lang === "ja"
      ? post.universityNameJa || post.universityNameEn
      : post.universityNameEn || post.universityNameKo;

  const totalVotes = post.poll
    ? post.poll.options.reduce((s, o) => s + o.votes, 0)
    : 0;

  const handleLikePost = async () => {
    if (liked) return;
    setLiked(true);
    setPost((prev) => ({ ...prev, likes: prev.likes + 1 }));
    try {
      window.localStorage.setItem(`ca_comm_like_${post.id}`, "1");
      const res = await fetch(`/api/community/${encodeURIComponent(post.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "like" }),
      });
      const json = await res.json();
      if (json.success && json.post) setPost(json.post);
    } catch {
      // optimistic state stays
    }
  };

  const handleVote = async (optionId: string) => {
    if (votedOptId) return;
    setVotedOptId(optionId);
    setPost((prev) =>
      prev.poll
        ? {
            ...prev,
            poll: {
              options: prev.poll.options.map((o) =>
                o.id === optionId ? { ...o, votes: o.votes + 1 } : o
              ),
            },
          }
        : prev
    );
    try {
      window.localStorage.setItem(`ca_comm_vote_${post.id}`, optionId);
      const res = await fetch(`/api/community/${encodeURIComponent(post.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "vote", optionId }),
      });
      const json = await res.json();
      if (json.success && json.post) setPost(json.post);
    } catch {
      // ignore
    }
  };

  const targetTranslateLang = lang === "ko" ? "ko" : lang === "ja" ? "ja" : lang === "zh" ? "zh" : "en";
  const postNeedsTranslate =
    post.locale !== targetTranslateLang || post.board === "exchange";

  const handleToggleTranslatePost = async () => {
    if (translatedPost) {
      setShowTranslatedPost((v) => !v);
      return;
    }
    if (translatingPost) return;
    setTranslatingPost(true);
    try {
      const joined = `${post.title}\n\n__CA_SPLIT__\n\n${post.content}`;
      const res = await fetch("/api/community/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: joined, target: targetTranslateLang }),
      });
      const json = await res.json();
      if (json?.success && typeof json.translatedText === "string") {
        const parts = json.translatedText.split(/__CA_SPLIT__/i);
        setTranslatedPost({
          title: (parts[0] || post.title).trim(),
          content: (parts[1] || json.translatedText).trim(),
        });
        setShowTranslatedPost(true);
      }
    } catch {
      // ignore
    } finally {
      setTranslatingPost(false);
    }
  };

  const handleToggleTranslateComment = async (commentId: string, rawText: string) => {
    const existing = translatedComments[commentId];
    if (existing) {
      setTranslatedComments((prev) => ({
        ...prev,
        [commentId]: { ...existing, shown: !existing.shown },
      }));
      return;
    }
    if (translatingCommentId === commentId) return;
    setTranslatingCommentId(commentId);
    try {
      const res = await fetch("/api/community/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: rawText, target: targetTranslateLang }),
      });
      const json = await res.json();
      if (json?.success && typeof json.translatedText === "string") {
        setTranslatedComments((prev) => ({
          ...prev,
          [commentId]: { text: json.translatedText, shown: true },
        }));
      }
    } catch {
      // ignore
    } finally {
      setTranslatingCommentId(null);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || submitting) return;
    setSubmitting(true);
    setStatusMsg(null);
    try {
      if (commentAuthor.trim()) {
        try {
          window.localStorage.setItem("ca_guest_nick", commentAuthor.trim());
        } catch {
          // ignore
        }
      }
      const res = await fetch(`/api/community/${encodeURIComponent(post.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "comment",
          text: commentText.trim(),
          author: commentAuthor.trim() || undefined,
          role: commentRole,
          schoolLabel: commentSchool.trim() || undefined,
          authorFlair: commentFlair.enabled && commentFlair.label ? commentFlair.label : undefined,
          authorFlairVerified: commentFlair.enabled && commentFlair.verified ? true : undefined,
          password: commentPin.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (json.success && json.post) {
        setPost(json.post);
        setCommentText("");
        setCommentPin("");
        try {
          const days = Number(json.g2gUnlockedDays) || 30;
          const now = Date.now();
          window.localStorage.setItem(
            PASS_STORAGE_KEY,
            JSON.stringify({
              unlocked: true,
              tier: "g2g",
              orderId: `g2g-community_comment-${now.toString(36)}`,
              unlockedAt: new Date(now).toISOString(),
              expiresAt: new Date(now + days * 24 * 60 * 60 * 1000).toISOString(),
            })
          );
        } catch {
          // ignore
        }
        void refreshEntitlement();
        setG2gUnlockedNotice(true);
      } else {
        setStatusMsg(json.error || (isKo ? "댓글 등록에 실패했습니다." : "Failed to post comment."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLikeComment = async (commentId: string) => {
    setPost((prev) => ({
      ...prev,
      comments: prev.comments.map((c) =>
        c.id === commentId ? { ...c, likes: c.likes + 1 } : c
      ),
    }));
    try {
      await fetch(`/api/community/${encodeURIComponent(post.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "likeComment", commentId }),
      });
    } catch {
      // ignore
    }
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget || !deletePin.trim()) return;
    setDeleteErr(null);
    const res = await fetch(`/api/community/${encodeURIComponent(post.id)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        deleteTarget.type === "post"
          ? { action: "delete", password: deletePin.trim() }
          : { action: "deleteComment", commentId: deleteTarget.id, password: deletePin.trim() }
      ),
    });
    const json = await res.json();
    if (!json.success) {
      setDeleteErr(json.error || (isKo ? "비밀번호가 맞지 않습니다." : "Incorrect PIN."));
      return;
    }
    if (deleteTarget.type === "post") {
      router.push("/lounge");
      return;
    }
    if (json.post) setPost(json.post);
    setDeleteTarget(null);
    setDeletePin("");
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 py-5 sm:py-7 space-y-5">
      {/* Slim Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Link
            href="/lounge"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 font-bold text-stone-700 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>
              {pickLang(lang, {
                ko: "커뮤니티 목록",
                en: "Community Feed",
                ja: "コミュニティ一覧",
                zh: "社区列表",
              })}
            </span>
          </Link>
          {post.universitySlug && uniDisplayName && (
            <Link
              href={`/univ/${encodeURIComponent(post.universitySlug)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 font-bold text-stone-700 transition"
            >
              <span>{uniDisplayName}</span>
              <ExternalLink className="w-3 h-3 text-stone-400" />
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 font-bold text-stone-600 cursor-pointer transition"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
          <span>{copied ? (isKo ? "링크 복사됨" : "Copied") : isKo ? "링크 복사" : "Share"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* MAIN ARTICLE + COMMENTS */}
        <div className="lg:col-span-8 space-y-4">
          <article className="nb-box bg-white p-5 sm:p-6 space-y-4">
            {/* Category + School Flair Row */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-stone-100 border border-stone-300 px-2.5 py-0.5 text-xs font-bold text-stone-700">
                {pickLabel4(BOARD_LABELS[post.board] || BOARD_LABELS.free, lang)}
              </span>

              {post.universitySlug && uniDisplayName && (
                <Link
                  href={`/univ/${encodeURIComponent(post.universitySlug)}`}
                  className="inline-flex items-center gap-1.5 rounded-md bg-stone-50 hover:bg-[#FEF9C3] border border-stone-200 px-2 py-0.5 text-xs font-bold text-stone-800 transition"
                >
                  {post.universityLogo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={post.universityLogo}
                      alt={post.universityShort || ""}
                      className="w-4 h-4 object-contain bg-white rounded-sm p-0.5"
                    />
                  )}
                  <span>{uniDisplayName}</span>
                </Link>
              )}

              {post.compareSlug && (post.compareNameKo || post.compareNameEn) && (
                <>
                  <span className="text-[11px] font-black text-stone-400">vs</span>
                  <Link
                    href={`/univ/${encodeURIComponent(post.compareSlug)}`}
                    className="inline-flex items-center gap-1 rounded-md bg-stone-50 hover:bg-[#FEF9C3] border border-stone-200 px-2 py-0.5 text-xs font-bold text-stone-800 transition"
                  >
                    <span>{isKo ? post.compareNameKo || post.compareNameEn : post.compareNameEn || post.compareNameKo}</span>
                  </Link>
                </>
              )}
            </div>

            {/* Title + 1-Click Auto-Translate */}
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#111111] leading-snug flex-1 min-w-0">
                {showTranslatedPost && translatedPost ? translatedPost.title : post.title}
              </h1>
              {postNeedsTranslate && (
                <button
                  type="button"
                  onClick={handleToggleTranslatePost}
                  disabled={translatingPost}
                  className="rounded-lg border border-stone-300 bg-stone-50 hover:border-[#18181B] px-2.5 py-1.5 text-xs font-bold text-stone-700 inline-flex items-center gap-1.5 cursor-pointer shrink-0 ca-chip-hover"
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>
                    {translatingPost
                      ? isKo
                        ? "번역 중..."
                        : "Translating..."
                      : showTranslatedPost
                      ? isKo
                        ? "원문 보기"
                        : "Original"
                      : isKo
                      ? "한글 번역"
                      : lang === "ja"
                      ? "日本語に翻訳"
                      : "Translate"}
                  </span>
                </button>
              )}
            </div>

            {/* Meta Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-stone-200 text-xs text-stone-500">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-stone-800">{post.author}</span>
                {post.authorFlair && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-black border ${
                      post.authorFlairVerified
                        ? "bg-emerald-100 text-emerald-950 border-emerald-300"
                        : "bg-amber-100 text-amber-950 border-amber-300"
                    }`}
                  >
                    <span>🎓 {post.authorFlair}</span>
                    {post.authorFlairVerified && <span>✓</span>}
                  </span>
                )}
                {post.authorRole !== "anon" && (
                  <span className="rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-600">
                    {pickLabel4(ROLE_LABELS[post.authorRole], lang)}
                  </span>
                )}
                {post.authorSchool && (
                  <span className="text-stone-500 font-medium">· {post.authorSchool}</span>
                )}
                <span>·</span>
                <span className="tabular">{formatPostDate(post.createdAt, lang)}</span>
                <span>·</span>
                <span className="tabular">
                  {isKo ? `조회 ${post.views.toLocaleString()}` : `${post.views.toLocaleString()} views`}
                </span>
              </div>

              {post.hasPassword && (
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget({ type: "post" });
                    setDeletePin("");
                    setDeleteErr(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-400 hover:text-rose-600 cursor-pointer transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isKo ? "삭제" : "Delete"}</span>
                </button>
              )}
            </div>

            {/* Optional Spec Summary Strip */}
            {post.specSummary && (
              <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-bold text-stone-500">
                    {isKo ? "작성자 스펙" : "Applicant Stats"}
                  </div>
                  <div className="font-mono font-bold text-stone-800 text-sm">
                    {post.specSummary}
                  </div>
                </div>
                <Link
                  href={`/raw${post.universitySlug ? `?school=${encodeURIComponent(post.universitySlug)}` : ""}`}
                  className="text-xs font-bold text-stone-600 hover:text-[#111111] underline"
                >
                  {isKo ? "비슷한 스펙 실측 DB 비교 →" : "Compare with Real Admissions DB →"}
                </Link>
              </div>
            )}

            {/* Post Body */}
            <div className="text-sm sm:text-[15px] leading-[1.8] text-stone-800 whitespace-pre-wrap break-words">
              {showTranslatedPost && translatedPost ? translatedPost.content : post.content}
            </div>

            {/* Optional Embedded Anonymous Poll + Real CrossAdmit DB Reality Check */}
            {post.poll && post.poll.options.length >= 2 && (
              <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-[#111111] inline-flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4" />
                    <span>{isKo ? "익명 투표" : "Anonymous Poll"}</span>
                  </span>
                  <span className="font-mono text-stone-500 tabular">
                    {totalVotes.toLocaleString()}{isKo ? "명 참여" : " votes"}
                  </span>
                </div>

                <div className="space-y-2">
                  {post.poll.options.map((opt) => {
                    const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                    const isPicked = votedOptId === opt.id;
                    const showResults = Boolean(votedOptId) || totalVotes >= 15;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={Boolean(votedOptId)}
                        onClick={() => handleVote(opt.id)}
                        className={`relative w-full text-left rounded-lg border px-3.5 py-2.5 overflow-hidden transition ${
                          isPicked
                            ? "border-[#18181B] bg-white font-black"
                            : votedOptId
                            ? "border-stone-200 bg-white/80 cursor-default"
                            : "border-stone-300 bg-white hover:border-[#18181B] cursor-pointer"
                        }`}
                      >
                        {showResults && (
                          <div
                            className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                              isPicked ? "bg-[#FDE047]/45" : "bg-stone-200/60"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <div className="relative flex items-center justify-between gap-2 text-xs sm:text-sm">
                          <span className="font-bold text-[#111111] flex items-center gap-1.5">
                            {isPicked && <Check className="w-3.5 h-3.5 shrink-0" />}
                            <span>{opt.label}</span>
                          </span>
                          {showResults && (
                            <span className="font-mono font-black text-xs text-stone-700 tabular shrink-0">
                              {pct}% ({opt.votes.toLocaleString()})
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Natural CrossAdmit Real-Data Comparison (shown when VS pair has measured data) */}
                {post.vsReality && (
                  <div className="pt-2.5 border-t border-stone-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-stone-700 inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                        <span>
                          {isKo
                            ? `참고: 실제 복수합격자 최종 선택 (표본 n=${post.vsReality.totalSample})`
                            : `Real Cross-Admit Outcome (n=${post.vsReality.totalSample})`}
                        </span>
                      </span>
                      <Link
                        href={`/vs/${encodeURIComponent(post.vsReality.pairSlug)}`}
                        className="font-bold text-stone-600 hover:text-[#111111] underline"
                      >
                        {isKo ? "상세 VS 데이터 보기 →" : "Full VS Data →"}
                      </Link>
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold tabular">
                      <span>
                        {isKo ? post.vsReality.leftNameKo : post.vsReality.leftNameEn}{" "}
                        <strong>{post.vsReality.leftPct}%</strong>
                      </span>
                      <span>
                        <strong>{post.vsReality.rightPct}%</strong>{" "}
                        {isKo ? post.vsReality.rightNameKo : post.vsReality.rightNameEn}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full overflow-hidden flex bg-stone-200">
                      <div className="bg-[#18181B]" style={{ width: `${post.vsReality.leftPct}%` }} />
                      <div className="bg-[#FDE047]" style={{ width: `${post.vsReality.rightPct}%` }} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Action Bar */}
            <div className="pt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleLikePost}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs sm:text-sm font-black transition cursor-pointer ${
                  liked
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-white hover:bg-stone-50 text-stone-800 border-stone-300"
                }`}
              >
                <ThumbsUp className="w-4 h-4" />
                <span>{isKo ? "추천" : "Upvote"}</span>
                <span className="font-mono tabular">{post.likes.toLocaleString()}</span>
              </button>

              <span className="text-xs font-bold text-stone-500 inline-flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4" />
                <span>
                  {isKo ? `댓글 ${post.comments.length}` : `${post.comments.length} comments`}
                </span>
              </span>
            </div>
          </article>

          {/* ANONYMOUS COMMENTS */}
          <section className="nb-box bg-white p-5 sm:p-6 space-y-4">
            <h2 className="text-sm sm:text-base font-black text-[#111111]">
              {isKo ? `댓글 (${post.comments.length})` : `Comments (${post.comments.length})`}
            </h2>

            {/* Zero-Login Comment Composer */}
            <form onSubmit={handleCommentSubmit} className="space-y-2.5 pb-4 border-b border-stone-200">
              <div className="flex flex-wrap items-center gap-1.5">
                {(["anon", "student", "admit", "applicant", "parent", "alumni"] as AuthorRoleKey[]).map(
                  (r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setCommentRole(r)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-bold cursor-pointer transition ${
                        commentRole === r
                          ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                          : "bg-stone-50 text-stone-600 border-stone-200 hover:border-stone-400"
                      }`}
                    >
                      {pickLabel4(ROLE_LABELS[r], lang)}
                    </button>
                  )
                )}
              </div>

              <CommunityFlairPicker isKo={isKo} compact onChange={setCommentFlair} />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={commentAuthor}
                  onChange={(e) => setCommentAuthor(e.target.value)}
                  maxLength={20}
                  placeholder={isKo ? "닉네임 (비우면 익명)" : "Nickname (optional)"}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium focus:outline-none focus:border-[#18181B]"
                />
                <input
                  type="text"
                  value={commentSchool}
                  onChange={(e) => setCommentSchool(e.target.value)}
                  maxLength={24}
                  placeholder={isKo ? "소속 대학 표시 (선택)" : "Your school tag (optional)"}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium focus:outline-none focus:border-[#18181B]"
                />
                <input
                  type="password"
                  value={commentPin}
                  onChange={(e) => setCommentPin(e.target.value)}
                  maxLength={12}
                  placeholder={isKo ? "삭제 비밀번호 (선택)" : "Delete PIN (optional)"}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium focus:outline-none focus:border-[#18181B]"
                />
              </div>

              <div className="flex gap-2">
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  rows={2}
                  placeholder={
                    isKo
                      ? "로그인 없이 자유롭게 의견을 남겨보세요..."
                      : "Write an anonymous comment (no login required)..."
                  }
                  className="flex-1 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#18181B] resize-y"
                />
                <button
                  type="submit"
                  disabled={submitting || !commentText.trim()}
                  className="nb-btn bg-[#18181B] text-[#FDE047] disabled:opacity-50 px-4 py-2 text-xs font-black inline-flex items-center gap-1.5 self-end cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isKo ? "등록" : "Post"}</span>
                </button>
              </div>
              {statusMsg && <p className="text-xs font-bold text-rose-600">{statusMsg}</p>}
              {g2gUnlockedNotice && (
                <div className="rounded-lg border border-emerald-400 bg-emerald-100 px-3 py-2 text-xs font-black text-emerald-950 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {isKo
                      ? "🎉 답변 감사해요! 10만+ 전체 합격 DB가 30일 무료 해제되었습니다."
                      : "🎉 Thanks for contributing! Full 100K+ Raw DB unlocked for 30 days."}
                  </span>
                  <Link href="/raw" className="underline font-black">
                    {isKo ? "합격 DB 보러가기 →" : "Browse Raw DB →"}
                  </Link>
                </div>
              )}
            </form>

            {/* Comment List */}
            {post.comments.length === 0 ? (
              <p className="py-6 text-center text-xs text-stone-500 font-medium">
                {isKo
                  ? "아직 댓글이 없습니다. 첫 번째 의견을 남겨보세요."
                  : "No comments yet. Share the first perspective."}
              </p>
            ) : (
              <div className="divide-y divide-stone-100">
                {post.comments.map((c) => (
                  <div key={c.id} className="py-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-stone-800">{c.author}</span>
                        {c.role !== "anon" && (
                          <span className="rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[10px] font-bold text-stone-600">
                            {pickLabel4(ROLE_LABELS[c.role], lang)}
                          </span>
                        )}
                        {c.authorFlair && (
                          <span
                            className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-black border ${
                              c.authorFlairVerified
                                ? "bg-emerald-100 text-emerald-950 border-emerald-300"
                                : "bg-amber-100 text-amber-950 border-amber-300"
                            }`}
                          >
                            <span>🎓 {c.authorFlair}</span>
                            {c.authorFlairVerified && <span>✓</span>}
                          </span>
                        )}
                        {c.schoolLabel && !c.authorFlair && (
                          <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                            {c.schoolLabel}
                          </span>
                        )}
                        <span className="text-stone-400 tabular">
                          {formatPostDate(c.createdAt, lang)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {(/[가-힣]/.test(c.text) !== (targetTranslateLang === "ko")) && (
                          <button
                            type="button"
                            onClick={() => handleToggleTranslateComment(c.id, c.text)}
                            disabled={translatingCommentId === c.id}
                            className="inline-flex items-center gap-0.5 text-[11px] font-bold text-stone-500 hover:text-[#111111] cursor-pointer"
                          >
                            <Languages className="w-3 h-3" />
                            <span>
                              {translatingCommentId === c.id
                                ? "..."
                                : translatedComments[c.id]?.shown
                                ? isKo
                                  ? "원문"
                                  : "Orig"
                                : isKo
                                ? "번역"
                                : "Translate"}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleLikeComment(c.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-500 hover:text-[#111111] cursor-pointer"
                        >
                          <ThumbsUp className="w-3 h-3" />
                          <span className="tabular">{c.likes}</span>
                        </button>
                        {c.hasPassword && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget({ type: "comment", id: c.id });
                              setDeletePin("");
                              setDeleteErr(null);
                            }}
                            className="text-stone-400 hover:text-rose-600 cursor-pointer"
                            aria-label="Delete comment"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-stone-800 leading-relaxed whitespace-pre-wrap break-words">
                      {translatedComments[c.id]?.shown ? translatedComments[c.id].text : c.text}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* MINIMAL RIGHT SIDEBAR (2 CLEAN CARDS ONLY) */}
        <aside className="lg:col-span-4 space-y-4">
          {post.universitySlug && uniDisplayName && (
            <div className="nb-box bg-white p-4 space-y-3">
              <div className="flex items-center gap-3">
                <UniversityEmblem
                  shortName={post.universityShort || uniDisplayName.slice(0, 4)}
                  color={post.universityColor || "#18181B"}
                  logoUrl={post.universityLogo}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="text-sm font-black text-[#111111] truncate">{uniDisplayName}</div>
                  <div className="text-[11px] text-stone-500 font-medium">
                    {isKo ? "대학 게시판 · 실측 합격 DB" : "University Board & Real DB"}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href={`/univ/${encodeURIComponent(post.universitySlug)}`}
                  className="rounded-lg border border-stone-300 bg-[#FAFAF9] hover:bg-[#FEF9C3] py-2 text-center text-xs font-bold text-stone-800 transition"
                >
                  {isKo ? "대학 게시판" : "School Board"}
                </Link>
                <Link
                  href={`/univ/${encodeURIComponent(post.universitySlug)}?tab=db`}
                  className="rounded-lg bg-[#18181B] text-[#FDE047] py-2 text-center text-xs font-black transition"
                >
                  {isKo ? "합격 DB 보기" : "Admissions DB"}
                </Link>
              </div>
            </div>
          )}

          {related.length > 0 && (
            <div className="nb-box bg-white p-4 space-y-2.5">
              <h3 className="text-xs font-black text-[#111111]">
                {isKo ? "함께 읽는 커뮤니티 글" : "Related Discussions"}
              </h3>
              <div className="divide-y divide-stone-100">
                {related.map((r) => (
                  <Link
                    key={r.id}
                    href={`/lounge/${encodeURIComponent(r.id)}`}
                    className="block py-2.5 hover:text-[#111111] group"
                  >
                    <div className="text-xs font-bold text-stone-800 group-hover:underline line-clamp-2 leading-snug">
                      {r.title}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-stone-400 mt-1 tabular">
                      <span>{pickLabel4(BOARD_LABELS[r.board] || BOARD_LABELS.free, lang)}</span>
                      <span>·</span>
                      <span>👍 {r.likes}</span>
                      <span>·</span>
                      <span>💬 {r.comments.length}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Delete PIN Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <form
            onSubmit={handleConfirmDelete}
            onClick={(e) => e.stopPropagation()}
            className="nb-box bg-white max-w-sm w-full p-5 space-y-3"
          >
            <h3 className="text-sm font-black text-[#111111]">
              {isKo ? "삭제 비밀번호 확인" : "Enter Delete PIN"}
            </h3>
            <input
              type="password"
              value={deletePin}
              onChange={(e) => setDeletePin(e.target.value)}
              placeholder={isKo ? "작성 시 입력한 비밀번호" : "PIN set when posting"}
              autoFocus
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs font-bold"
            />
            {deleteErr && <p className="text-xs font-bold text-rose-600">{deleteErr}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                {isKo ? "취소" : "Cancel"}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-rose-600 text-white px-4 py-1.5 text-xs font-black cursor-pointer"
              >
                {isKo ? "삭제" : "Delete"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
