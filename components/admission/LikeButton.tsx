"use client";

import { useEffect, useState } from "react";
import { ThumbsUp } from "lucide-react";

interface Props {
  admissionId: string;
  initialLikes: number;
  compact?: boolean;
  onUpdated?: (likes: number) => void;
}

const LIKED_STORAGE_KEY = "ca_liked_db_v1";

function readLikedMap(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(LIKED_STORAGE_KEY) || "{}") as Record<string, boolean>;
  } catch {
    return {};
  }
}

export default function LikeButton({
  admissionId,
  initialLikes,
  compact = false,
  onUpdated,
}: Props) {
  const [likes, setLikes] = useState(initialLikes);
  const [isLiked, setIsLiked] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setLikes(initialLikes);
  }, [initialLikes]);

  useEffect(() => {
    const m = readLikedMap();
    if (m[admissionId]) setIsLiked(true);
  }, [admissionId]);

  const handleToggleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (isSubmitting) return;

    const nextLiked = !isLiked;
    const optimistic = Math.max(0, likes + (nextLiked ? 1 : -1));
    setIsLiked(nextLiked);
    setLikes(optimistic);
    setIsSubmitting(true);

    try {
      const m = readLikedMap();
      if (nextLiked) m[admissionId] = true;
      else delete m[admissionId];
      window.localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify(m));
    } catch {
      // ignore
    }

    try {
      const response = await fetch(`/api/admissions/${encodeURIComponent(admissionId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: nextLiked ? "like" : "unlike" }),
      });
      if (response.ok) {
        const data = await response.json();
        if (typeof data.likes === "number") {
          setLikes(data.likes);
          onUpdated?.(data.likes);
        }
      }
    } catch {
      // keep optimistic value
    } finally {
      setIsSubmitting(false);
    }
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleToggleLike}
        disabled={isSubmitting}
        title="도움이 됐어요 / 좋아요"
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-black tabular transition cursor-pointer ${
          isLiked
            ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
            : "bg-stone-50 text-stone-600 border-stone-200 hover:border-stone-400 hover:text-[#111111]"
        }`}
      >
        <ThumbsUp className={`w-3 h-3 ${isLiked ? "fill-current" : ""}`} />
        <span>{likes}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggleLike}
      disabled={isSubmitting}
      className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-1.5 text-xs sm:text-sm font-black tabular transition cursor-pointer ${
        isLiked
          ? "bg-[#FDE047] text-[#111111] border-[#18181B] shadow-[2px_2px_0_#18181B]"
          : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B] hover:bg-[#FFFBEB]"
      }`}
    >
      <ThumbsUp className={`w-4 h-4 ${isLiked ? "fill-current" : ""}`} />
      <span>{likes}</span>
    </button>
  );
}
