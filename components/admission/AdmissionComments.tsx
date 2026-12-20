"use client";

import { useState } from "react";
import { Comment } from "@/lib/types";
import { useApp } from "@/components/AppContext";

interface Props {
  admissionId: string;
  comments: Comment[];
}

export default function AdmissionComments({ admissionId, comments: initialComments }: Props) {
  const { lang } = useApp();
  const isKo = lang === "ko";
  const [comments, setComments] = useState<Comment[]>(initialComments);
  const [newComment, setNewComment] = useState("");
  const [author, setAuthor] = useState("");
  const [password, setPassword] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/admissions/${admissionId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "comment",
          comment: {
            author: isAnonymous ? (isKo ? "익명" : "Anonymous") : author || (isKo ? "익명" : "Anonymous"),
            content: newComment,
            isAnonymous,
          },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setComments(data.comments || comments);
        setNewComment("");
        setAuthor("");
        setPassword("");
      } else {
        console.error("Failed to submit comment");
      }
    } catch (error) {
      console.error("Error submitting comment:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="nb-box bg-white p-6">
      <h2 className="text-lg font-black text-[#111111] mb-4">
        {isKo ? `댓글 (${comments.length})` : `Comments (${comments.length})`}
      </h2>

      {/* Comment list */}
      <div className="space-y-3 mb-6">
        {comments.length === 0 ? (
          <p className="text-stone-500 text-sm font-medium">
            {isKo ? "아직 댓글이 없습니다." : "No comments yet. Be the first to ask or share."}
          </p>
        ) : (
          comments.map((comment) => (
            <div
              key={comment.id}
              className="p-4 bg-[#FAFAF9] rounded-xl border border-stone-200"
            >
              <div className="flex items-start justify-between mb-1.5">
                <span className="text-sm font-black text-[#111111]">
                  {comment.author}
                </span>
                <span className="text-xs font-bold text-stone-500">
                  {new Date(comment.createdAt).toLocaleDateString(isKo ? "ko-KR" : "en-US")}
                </span>
              </div>
              <p className="text-stone-700 text-sm leading-relaxed">{comment.content}</p>
            </div>
          ))
        )}
      </div>

      {/* Comment form */}
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-stone-300 rounded-xl focus:outline-none focus:border-[#FDE047] text-sm text-[#111111] placeholder:text-stone-400"
            rows={3}
            placeholder={
              isKo
                ? "합격자에게 궁금한 점이나 댓글을 작성해주세요"
                : "Ask a question or leave a comment..."
            }
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="rounded"
            />
            <span className="text-xs font-bold text-stone-600">
              {isKo ? "익명" : "Anonymous"}
            </span>
          </label>
          {!isAnonymous && (
            <div className="flex-1 min-w-[160px]">
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full px-3 py-1.5 border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#FDE047] text-[#111111] placeholder:text-stone-400"
                placeholder={isKo ? "닉네임" : "Nickname"}
              />
            </div>
          )}
          <div className="w-40">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              className="w-full px-3 py-1.5 border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#FDE047] text-[#111111] placeholder:text-stone-400"
              placeholder={isKo ? "비밀번호 (선택)" : "PIN (optional)"}
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2 bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-xs font-black cursor-pointer"
          >
            {isSubmitting
              ? isKo
                ? "등록 중..."
                : "Posting..."
              : isKo
              ? "댓글 쓰기"
              : "Post Comment"}
          </button>
        </div>
      </form>
    </div>
  );
}
