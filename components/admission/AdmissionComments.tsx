"use client";

import { useEffect, useState } from "react";
import { MessageSquare, Send, Trash2 } from "lucide-react";
import type { Comment } from "@/lib/types";
import { useApp } from "@/components/AppContext";
import { getUi12 } from "@/lib/locales12";
import CommunityFlairPicker, { type FlairSelection } from "@/components/CommunityFlairPicker";

interface ExtendedComment extends Comment {
  flair?: string;
  flairVerified?: boolean;
  hasPassword?: boolean;
}

interface Props {
  admissionId: string;
  comments: ExtendedComment[];
}

function getOrCreateAuthorToken(): string {
  if (typeof window === "undefined") return "";
  try {
    let tok = window.localStorage.getItem("ca_author_token_v1") || "";
    if (!tok) {
      tok = `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem("ca_author_token_v1", tok);
    }
    return tok;
  } catch {
    return "";
  }
}

export default function AdmissionComments({ admissionId, comments: initialComments }: Props) {
  const { lang } = useApp();
  const isKo = lang === "ko";
  const ui = getUi12(lang);
  const [comments, setComments] = useState<ExtendedComment[]>(initialComments);
  const [newComment, setNewComment] = useState("");
  const [author, setAuthor] = useState("");
  const [password, setPassword] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [flair, setFlair] = useState<FlairSelection>({ enabled: false, label: "", verified: false });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusErr, setStatusErr] = useState<string | null>(null);
  const [myIds, setMyIds] = useState<Record<string, boolean>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletePin, setDeletePin] = useState("");

  useEffect(() => {
    setComments(initialComments);
  }, [initialComments]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      setMyIds(JSON.parse(window.localStorage.getItem("ca_my_db_cmts_v1") || "{}") as Record<string, boolean>);
    } catch {
      // ignore
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || isSubmitting) return;
    setStatusErr(null);
    setIsSubmitting(true);

    try {
      const authorToken = getOrCreateAuthorToken();
      const response = await fetch(`/api/admissions/${encodeURIComponent(admissionId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "comment",
          comment: {
            author: isAnonymous ? ui.common.anonymous : author.trim() || ui.common.anonymous,
            content: newComment.trim(),
            isAnonymous,
            password: password.trim() || undefined,
            authorToken: authorToken || undefined,
            ...(flair.enabled && flair.label
              ? { flair: flair.label, flairVerified: flair.verified }
              : {}),
          },
        }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        if (Array.isArray(data.comments)) {
          setComments(data.comments);
        }
        if (data.comment?.id) {
          setMyIds((prev) => {
            const next = { ...prev, [data.comment.id]: true };
            try {
              window.localStorage.setItem("ca_my_db_cmts_v1", JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
        }
        setNewComment("");
        setPassword("");
      } else {
        setStatusErr(data.error || (isKo ? "댓글 등록에 실패했습니다." : "Failed to submit comment."));
      }
    } catch {
      setStatusErr(isKo ? "네트워크 오류가 발생했습니다." : "Network error.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    setStatusErr(null);
    const authorToken = getOrCreateAuthorToken();
    try {
      const res = await fetch(`/api/admissions/${encodeURIComponent(admissionId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "deleteComment",
          commentId,
          password: deletePin.trim() || undefined,
          authorToken: authorToken || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (Array.isArray(data.comments)) setComments(data.comments);
        setDeletingId(null);
        setDeletePin("");
      } else {
        setStatusErr(data.error || (isKo ? "비밀번호가 일치하지 않습니다." : "Invalid PIN."));
      }
    } catch {
      setStatusErr(isKo ? "삭제 중 오류가 발생했습니다." : "Delete failed.");
    }
  };

  return (
    <section id="comments" className="nb-box bg-white p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base sm:text-lg font-black text-[#111111] flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-amber-600" />
          <span>
            {ui.raw.commentsTitle} ({comments.length})
          </span>
        </h2>
        <span className="text-[11px] font-bold text-stone-400">
          {isKo ? "로그인 없음 · 익명 질문 가능" : "No login · Anonymous Q&A"}
        </span>
      </div>

      {/* Comment list */}
      <div className="space-y-2.5">
        {comments.length === 0 ? (
          <p className="text-stone-500 text-xs sm:text-sm font-medium py-3 text-center bg-[#FAFAF9] rounded-xl border border-stone-200">
            {isKo
              ? "아직 댓글이 없습니다. 이 합격자의 스펙·학과·선택 사유에 대해 첫 질문을 남겨보세요!"
              : ui.polls.noComments}
          </p>
        ) : (
          comments.map((comment) => {
            const canQuickDel = Boolean(myIds[comment.id] || comment.hasPassword);
            const isDelOpen = deletingId === comment.id;
            return (
              <div
                key={comment.id}
                className="p-3.5 bg-[#FAFAF9] rounded-xl border border-stone-200 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-black text-[#111111]">
                      {comment.author}
                    </span>
                    {comment.flair && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-[#FEF9C3] border border-amber-300 px-1.5 py-0.5 text-[10px] font-black text-[#111111]">
                        <span>🎓 {comment.flair}</span>
                        {comment.flairVerified && <span className="text-emerald-700">✓</span>}
                      </span>
                    )}
                    <span className="text-[11px] font-bold text-stone-400">
                      {new Date(comment.createdAt).toLocaleDateString(isKo ? "ko-KR" : "en-US")}
                    </span>
                  </div>
                  {canQuickDel && (
                    <button
                      type="button"
                      onClick={() => {
                        if (myIds[comment.id]) {
                          void handleDelete(comment.id);
                        } else {
                          setDeletingId(isDelOpen ? null : comment.id);
                          setDeletePin("");
                        }
                      }}
                      className="text-stone-400 hover:text-rose-600 p-1 cursor-pointer"
                      title={isKo ? "댓글 삭제" : "Delete comment"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-stone-700 text-xs sm:text-sm leading-relaxed whitespace-pre-line break-words">
                  {comment.content}
                </p>

                {isDelOpen && (
                  <div className="pt-2 flex items-center gap-2">
                    <input
                      type="password"
                      value={deletePin}
                      onChange={(e) => setDeletePin(e.target.value)}
                      placeholder={isKo ? "삭제 비밀번호 4자" : "Delete PIN"}
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold w-32"
                    />
                    <button
                      type="button"
                      onClick={() => void handleDelete(comment.id)}
                      className="rounded-lg bg-rose-600 text-white px-2.5 py-1 text-xs font-black cursor-pointer"
                    >
                      {isKo ? "삭제" : "Delete"}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Comment form */}
      <form onSubmit={handleSubmit} className="space-y-3 pt-2 border-t border-stone-200">
        <CommunityFlairPicker isKo={isKo} compact onChange={setFlair} />

        <textarea
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          className="w-full px-3.5 py-2.5 border border-stone-300 rounded-xl focus:outline-none focus:border-[#18181B] text-sm text-[#111111] placeholder:text-stone-400 bg-white"
          rows={3}
          placeholder={
            isKo
              ? "이 합격 사례에 대해 궁금한 점이나 응원을 남겨보세요 (로그인 불필요)..."
              : ui.raw.commentPh
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="rounded"
              />
              <span className="text-xs font-bold text-stone-600">{ui.common.anonymous}</span>
            </label>
            {!isAnonymous && (
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value.slice(0, 20))}
                className="px-2.5 py-1.5 border border-stone-300 rounded-lg text-xs font-bold w-32 bg-white text-[#111111]"
                placeholder={ui.polls.nickPh}
              />
            )}
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value.slice(0, 12))}
              autoComplete="new-password"
              className="px-2.5 py-1.5 border border-stone-300 rounded-lg text-xs font-bold w-36 bg-white text-[#111111]"
              placeholder={isKo ? "삭제 비번 4자 (선택)" : ui.polls.pinPh}
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !newComment.trim()}
            className="nb-btn px-4 py-2 bg-[#18181B] hover:bg-stone-800 text-[#FDE047] disabled:opacity-50 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isSubmitting ? ui.polls.posting : ui.common.post}</span>
          </button>
        </div>

        {statusErr && <p className="text-xs font-bold text-rose-600">{statusErr}</p>}
      </form>
    </section>
  );
}
