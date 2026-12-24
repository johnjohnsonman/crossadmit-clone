"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Clock,
  Flame,
  MessageSquare,
  Plus,
  Search,
  Send,
  Share2,
  Check,
  Sparkles,
  Trash2,
  X,
  Edit3,
  CheckCircle2,
  Lock,
  Shuffle,
} from "lucide-react";
import { useApp } from "./AppContext";
import { pickLang } from "@/lib/siteTranslations";
import {
  POLL_CATEGORIES,
  SEED_DECISION_POLLS,
  type DecisionPoll,
  type PollCategoryKey,
  type PollComment,
} from "@/lib/decisionPolls";

type SortKey = "random" | "trending" | "closing" | "newest";
type QuickFilterKey = "all" | "close" | "kr" | "us" | "global" | "multi";

function seededPollScore(seed: number, id: string): number {
  let h = seed * 2654435761;
  for (let i = 0; i < id.length; i++) {
    h = Math.imul(h ^ id.charCodeAt(i), 1597334677);
  }
  return h >>> 0;
}

const US_CATS = new Set<string>(["ivy", "hypsm", "stem", "uc", "med", "biz", "scholarship", "lac"]);
const GLOBAL_CATS = new Set<string>(["uk_eu", "ca_asia", "kr_vs_global"]);
const KR_CATS = new Set<string>(["kr_sky", "kr_vs_global"]);

const QUICK_FILTERS: Array<{
  key: QuickFilterKey;
  labels: { ko: string; en: string; ja?: string; zh?: string; es?: string; fr?: string; de?: string; pt?: string };
}> = [
  { key: "all", labels: { ko: "전체", en: "All", ja: "すべて", zh: "全部", es: "Todos", fr: "Tous", de: "Alle", pt: "Todos" } },
  { key: "close", labels: { ko: "🔥 박빙", en: "🔥 Close", ja: "🔥 接戦", zh: "🔥 焦灼", es: "🔥 Reñido", fr: "🔥 Serré", de: "🔥 Knapp", pt: "🔥 Acirrado" } },
  { key: "kr", labels: { ko: "🇰🇷 한국", en: "🇰🇷 Korea", ja: "🇰🇷 韓国", zh: "🇰🇷 韩国", es: "🇰🇷 Corea", fr: "🇰🇷 Corée", de: "🇰🇷 Korea", pt: "🇰🇷 Coreia" } },
  { key: "us", labels: { ko: "🇺🇸 미국", en: "🇺🇸 US", ja: "🇺🇸 米国", zh: "🇺🇸 美国", es: "🇺🇸 EE.UU.", fr: "🇺🇸 États-Unis", de: "🇺🇸 USA", pt: "🇺🇸 EUA" } },
  { key: "global", labels: { ko: "🌍 글로벌", en: "🌍 Global", ja: "🌍 世界", zh: "🌍 全球", es: "🌍 Global", fr: "🌍 Monde", de: "🌍 Global", pt: "🌍 Global" } },
  { key: "multi", labels: { ko: "🎓 3관왕+", en: "🎓 3+ Offers", ja: "🎓 3校以上", zh: "🎓 3校+", es: "🎓 3+ Ofertas", fr: "🎓 3+ Offres", de: "🎓 3+ Zusagen", pt: "🎓 3+ Ofertas" } },
];

function isClosePoll(p: DecisionPoll): boolean {
  const total = p.options.reduce((s, o) => s + o.votes, 0);
  if (total <= 0 || p.options.length < 2) return false;
  const sorted = [...p.options].sort((a, b) => b.votes - a.votes);
  const gapPct = ((sorted[0].votes - sorted[1].votes) / total) * 100;
  return gapPct <= 18;
}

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

function CircularGauge({ pct, label, color }: { pct: number; label: string; color: string }) {
  const r = 23;
  const circ = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, pct));
  const dash = (clamped / 100) * circ;
  const displayPct = pct > 0 && pct < 1 ? "<1%" : `${Math.round(pct)}%`;

  return (
    <div className="flex flex-col items-center shrink-0">
      <div className="relative w-14 h-14 flex items-center justify-center">
        <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
          <circle
            cx="28"
            cy="28"
            r={r}
            fill="none"
            stroke="#273244"
            strokeWidth="4.5"
          />
          <circle
            cx="28"
            cy="28"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="4.5"
            strokeDasharray={`${dash} ${circ}`}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute text-xs font-black text-white tabular-nums">{displayPct}</span>
      </div>
      <span className="text-[10px] font-bold text-slate-400 max-w-[64px] truncate mt-0.5">
        {label}
      </span>
    </div>
  );
}

export default function DecisionPollsClient() {
  const { lang } = useApp();
  const isKo = lang === "ko";

  const [polls, setPolls] = useState<DecisionPoll[]>(() => SEED_DECISION_POLLS);
  const [quickFilter, setQuickFilter] = useState<QuickFilterKey>("all");
  const [sortBy, setSortBy] = useState<SortKey>("random");
  const [shuffleSeed, setShuffleSeed] = useState<number>(0);
  const [query, setQuery] = useState("");
  const [bookmarksOnly, setBookmarksOnly] = useState(false);

  // Local client states (zero-login!)
  const [votedMap, setVotedMap] = useState<Record<string, string>>({});
  const [bookmarks, setBookmarks] = useState<Record<string, boolean>>({});
  const [myPollIds, setMyPollIds] = useState<Record<string, boolean>>({});
  const [myCommentIds, setMyCommentIds] = useState<Record<string, boolean>>({});
  const [g2gBanner, setG2gBanner] = useState(false);

  // Create Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [cTitle, setCTitle] = useState("");
  const [cBody, setCBody] = useState("");
  const [cCat, setCCat] = useState<Exclude<PollCategoryKey, "all">>("kr_sky");
  const [cOpt0, setCOpt0] = useState("");
  const [cOpt1, setCOpt1] = useState("");
  const [cOpt2, setCOpt2] = useState("");
  const [cDays, setCDays] = useState(7);
  const [cAuthor, setCAuthor] = useState("");
  const [cPassword, setCPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState("");

  // Detail & Comments Modal state
  const [activePollId, setActivePollId] = useState<string | null>(null);
  const [activeComments, setActiveComments] = useState<PollComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [cmtStance, setCmtStance] = useState<string>("");
  const [cmtAuthor, setCmtAuthor] = useState("");
  const [cmtPw, setCmtPw] = useState("");
  const [cmtText, setCmtText] = useState("");
  const [cmtBusy, setCmtBusy] = useState(false);
  const [cmtErr, setCmtErr] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Author edit state inside detail modal
  const [editingBody, setEditingBody] = useState(false);
  const [editBodyText, setEditBodyText] = useState("");

  const loadPolls = async () => {
    try {
      const res = await fetch("/api/polls");
      const j = await res.json();
      if (j?.success && Array.isArray(j.polls)) {
        setPolls(j.polls);
      }
    } catch {
      // keep seeds
    }
  };

  useEffect(() => {
    void loadPolls();
    if (typeof window === "undefined") return;
    setShuffleSeed(1 + Math.floor(Math.random() * 99_999));
    try {
      setVotedMap(JSON.parse(window.localStorage.getItem("ca_poll_votes_v1") || "{}"));
      setBookmarks(JSON.parse(window.localStorage.getItem("ca_poll_bm_v1") || "{}"));
      setMyPollIds(JSON.parse(window.localStorage.getItem("ca_my_polls_v1") || "{}"));
      setMyCommentIds(JSON.parse(window.localStorage.getItem("ca_my_poll_cmts_v1") || "{}"));
      const sp = new URLSearchParams(window.location.search);
      const openFilter = sp.get("filter");
      if (openFilter && QUICK_FILTERS.some((f) => f.key === openFilter)) {
        setQuickFilter(openFilter as QuickFilterKey);
      }
      if (sp.get("create") === "1") {
        setCreateOpen(true);
      }
      const openId = sp.get("id");
      if (openId) {
        window.location.replace(`/poll/${encodeURIComponent(openId)}`);
      }
    } catch {
      // ignore
    }
  }, []);

  const activePoll = useMemo(
    () => polls.find((p) => p.id === activePollId) || null,
    [polls, activePollId]
  );

  useEffect(() => {
    if (!activePollId) return;
    let alive = true;
    setLoadingComments(true);
    setCmtStance("");
    setCmtErr("");
    setEditingBody(false);
    fetch(`/api/polls?id=${encodeURIComponent(activePollId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!alive || !j?.success) return;
        setActiveComments(j.comments || []);
        if (j.poll) {
          setPolls((prev) => prev.map((p) => (p.id === j.poll.id ? j.poll : p)));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoadingComments(false);
      });
    return () => {
      alive = false;
    };
  }, [activePollId]);

  const visiblePolls = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = polls.filter((p) => {
      if (quickFilter === "close" && !isClosePoll(p)) return false;
      if (quickFilter === "kr" && !KR_CATS.has(p.category)) return false;
      if (quickFilter === "us" && !US_CATS.has(p.category)) return false;
      if (quickFilter === "global" && !GLOBAL_CATS.has(p.category)) return false;
      if (quickFilter === "multi" && p.options.length < 3) return false;
      if (bookmarksOnly && !bookmarks[p.id]) return false;
      if (q) {
        const hay = [
          p.titleKo,
          p.titleEn,
          p.bodyKo,
          p.bodyEn,
          ...p.options.map((o) => `${o.labelKo} ${o.labelEn}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const totalVotes = (p: DecisionPoll) => p.options.reduce((s, o) => s + o.votes, 0);
    if (sortBy === "random") {
      if (shuffleSeed <= 0) {
        return [...list].sort((a, b) => totalVotes(b) - totalVotes(a));
      }
      // Keep newly user-posted polls visible at the top, and shuffle the rest freshly each visit!
      const userPolls = list
        .filter((p) => p.isUserCreated)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const restPolls = list
        .filter((p) => !p.isUserCreated)
        .sort((a, b) => seededPollScore(shuffleSeed, a.id) - seededPollScore(shuffleSeed, b.id));
      return [...userPolls, ...restPolls];
    }
    if (sortBy === "closing") {
      return [...list].sort((a, b) => a.daysLeft - b.daysLeft || totalVotes(b) - totalVotes(a));
    }
    if (sortBy === "newest") {
      return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return [...list].sort((a, b) => totalVotes(b) - totalVotes(a));
  }, [polls, quickFilter, bookmarksOnly, bookmarks, query, sortBy, shuffleSeed]);

  const handleVote = async (poll: DecisionPoll, optionId: string) => {
    if (poll.closed) return;
    if (votedMap[poll.id]) return;

    // Optimistic instant update
    const nextVoted = { ...votedMap, [poll.id]: optionId };
    setVotedMap(nextVoted);
    try {
      window.localStorage.setItem("ca_poll_votes_v1", JSON.stringify(nextVoted));
    } catch {
      // ignore
    }
    setPolls((prev) =>
      prev.map((p) =>
        p.id === poll.id
          ? {
              ...p,
              options: p.options.map((o) =>
                o.id === optionId ? { ...o, votes: o.votes + 1 } : o
              ),
            }
          : p
      )
    );

    try {
      const res = await fetch("/api/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "vote", pollId: poll.id, optionId }),
      });
      const j = await res.json();
      if (j?.success && j.poll) {
        setPolls((prev) => prev.map((p) => (p.id === j.poll.id ? j.poll : p)));
      }
    } catch {
      // keep optimistic
    }
  };

  const toggleBookmark = (pollId: string) => {
    setBookmarks((prev) => {
      const next = { ...prev, [pollId]: !prev[pollId] };
      try {
        window.localStorage.setItem("ca_poll_bm_v1", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr("");
    const opts = [cOpt0, cOpt1, cOpt2].map((s) => s.trim()).filter(Boolean);
    if (cTitle.trim().length < 4) {
      setCreateErr(isKo ? "고민 제목을 4자 이상 입력해 주세요." : "Title must be at least 4 characters.");
      return;
    }
    if (opts.length < 2) {
      setCreateErr(isKo ? "비교할 대학(선택지)을 최소 2개 입력해 주세요." : "Enter at least 2 options.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          title: cTitle.trim(),
          bodyText: cBody.trim(),
          category: cCat,
          options: opts,
          daysLeft: cDays,
          author: cAuthor.trim() || (isKo ? "익명" : "Anonymous"),
          password: cPassword.trim() || undefined,
          authorToken: getOrCreateAuthorToken(),
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.success || !j.poll) {
        setCreateErr(j?.error || (isKo ? "등록에 실패했습니다." : "Failed to post dilemma."));
        return;
      }

      setPolls((prev) => [j.poll, ...prev]);
      setMyPollIds((prev) => {
        const next = { ...prev, [j.poll.id]: true };
        try {
          window.localStorage.setItem("ca_my_polls_v1", JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setCreateOpen(false);
      setCTitle("");
      setCBody("");
      setCOpt0("");
      setCOpt1("");
      setCOpt2("");
      setCPassword("");
      setSortBy("newest");
      setQuickFilter("all");
      if (j.g2gUnlocked24h) setG2gBanner(true);
    } catch {
      setCreateErr(isKo ? "네트워크 오류가 발생했습니다." : "Network error.");
    } finally {
      setCreating(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePoll) return;
    setCmtErr("");
    if (!cmtStance) {
      setCmtErr(
        isKo
          ? "어느 쪽 편인지(또는 중립) 먼저 선택해 주세요."
          : "Pick a side (or Neutral) before commenting."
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
          pollId: activePoll.id,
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
      setActiveComments((prev) => [j.comment, ...prev]);
      setPolls((prev) =>
        prev.map((p) => (p.id === activePoll.id ? { ...p, commentCount: p.commentCount + 1 } : p))
      );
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
    if (!activePoll) return;
    let pw: string | undefined;
    if (!byToken) {
      const entered = window.prompt(isKo ? "작성 시 입력한 비밀번호를 입력하세요:" : "Enter PIN:");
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
        pollId: activePoll.id,
        commentId,
        password: pw,
        authorToken: getOrCreateAuthorToken(),
      }),
    });
    const j = await res.json();
    if (j?.success) {
      setActiveComments((prev) => prev.filter((c) => c.id !== commentId));
    } else {
      alert(j?.error || (isKo ? "삭제 권한이 없습니다." : "Not authorized."));
    }
  };

  const handlePollAuthorAction = async (action: "edit" | "close" | "delete") => {
    if (!activePoll) return;
    if (action === "delete" && !window.confirm(isKo ? "이 고민 글을 삭제할까요?" : "Delete this dilemma?")) {
      return;
    }
    const res = await fetch("/api/polls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        pollId: activePoll.id,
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
      setPolls((prev) => prev.filter((p) => p.id !== activePoll.id));
      setActivePollId(null);
      return;
    }
    if (j.poll) {
      setPolls((prev) => prev.map((p) => (p.id === j.poll.id ? j.poll : p)));
      setEditingBody(false);
    }
  };

  const handleCopyShare = async (pollId: string) => {
    const url = `${typeof window !== "undefined" ? window.location.origin : "https://www.crossadmit.com"}/poll?id=${encodeURIComponent(pollId)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(pollId);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#0D131D] text-slate-100 pb-16">
      {/* Give-to-Get 24h Celebration Toast */}
      {g2gBanner && (
        <div className="max-w-7xl mx-auto px-4 pt-4">
          <div className="rounded-2xl border-2 border-[#A3E635] bg-[#17281E] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-black text-[#A3E635]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>
                {isKo
                  ? "🎉 고민이 등록되었습니다! 감사의 의미로 30일 무료 전체 열람권(로우 DB 101,501건 + 3~6개 대학 다자 비교)이 자동 활성화되었습니다."
                  : "🎉 Dilemma posted! You've unlocked 30-day free Pro access to all 101,501+ records & 3–6 school Multi-VS!"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/raw"
                className="rounded-lg bg-[#A3E635] text-[#111111] px-3 py-1.5 text-xs font-black"
              >
                {isKo ? "전체 로우 DB 열기 →" : "Open Raw DB →"}
              </Link>
              <button
                type="button"
                onClick={() => setG2gBanner(false)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean Full-Width Polymarket Workspace */}
      <div className="max-w-7xl mx-auto px-4 pt-6 space-y-5">
        {/* Header Row: Clean Title + Search + Post CTA */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {pickLang(lang, {
                ko: "어디갈까요?",
                en: "Where Should I Go?",
                ja: "どっち行く？",
                zh: "选哪所大学？",
                es: "¿Cuál universidad elegir?",
                fr: "Quelle université choisir ?",
                de: "Welche Uni wählen?",
                pt: "Qual universidade escolher?",
                vi: "Nên chọn trường nào?",
                id: "Pilih Kampus Mana?",
                th: "เลือกเรียนที่ไหนดี?",
                hi: "कौन-सा कॉलेज चुनें?",
              })}
            </h1>
            <p className="text-sm font-medium text-slate-400">
              {pickLang(lang, {
                ko: "복수 합격 후 최종 등록을 고민 중인 학생들에게 로그인 없이 1초 만에 한 표 보내 주세요.",
                en: "Vote in 1 click (no login) on real cross-admitted students' final enrollment dilemmas.",
                ja: "複数合格して最終進学先を迷っている学生へ、ログイン不要・1クリックで投票しましょう。",
                zh: "无需登录，1秒为双录取学生的真实最终选校纠结投出一票。",
                es: "Vota en 1 clic sin registro en dilemas reales de estudiantes con múltiples admisiones.",
                fr: "Votez en 1 clic sans inscription sur de vrais dilemmes d'admission.",
                de: "Stimme mit 1 Klick ohne Login über echte Zulassungs-Dilemmata ab.",
                pt: "Vote em 1 clique sem login em dilemas reais de estudantes aprovados.",
              })}
            </p>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-60">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={pickLang(lang, {
                  ko: "대학·고민 검색...",
                  en: "Search schools...",
                  ja: "大学・悩みを検索...",
                  zh: "搜索院校或话题...",
                  es: "Buscar universidades...",
                  fr: "Chercher une université...",
                  de: "Unis durchsuchen...",
                  pt: "Buscar universidades...",
                })}
                className="w-full rounded-xl bg-[#17202E] border border-slate-700/80 focus:border-[#FDE047] pl-9 pr-3 py-2 text-xs sm:text-sm font-bold text-white placeholder:text-slate-500 outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setBookmarksOnly((v) => !v)}
              title={pickLang(lang, { ko: "저장한 고민만 보기", en: "Saved only", ja: "保存済みのみ", zh: "仅看收藏" })}
              className={`rounded-xl border p-2.5 cursor-pointer transition shrink-0 ${
                bookmarksOnly
                  ? "bg-[#FDE047] text-[#111111] border-[#FDE047]"
                  : "bg-[#17202E] text-slate-300 border-slate-700/80 hover:border-slate-500"
              }`}
            >
              <Bookmark className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="rounded-xl bg-[#FDE047] hover:bg-[#fef08a] text-[#111111] px-4 py-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer shadow-lg transition shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>
                {pickLang(lang, {
                  ko: "고민 올리기",
                  en: "Post Poll",
                  ja: "悩みを投稿",
                  zh: "发起投票",
                  es: "Publicar",
                  fr: "Créer",
                  de: "Umfrage erstellen",
                  pt: "Publicar",
                })}
              </span>
            </button>
          </div>
        </div>

        {/* Single Minimal Polymarket Filter & Sort Strip (Zero cluttered counts) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/90">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {QUICK_FILTERS.map((f) => {
              const active = quickFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setQuickFilter(f.key)}
                  className={`rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-black whitespace-nowrap cursor-pointer transition border ${
                    active
                      ? "bg-[#FDE047] text-[#111111] border-[#FDE047]"
                      : "bg-[#17202E] text-slate-300 border-slate-700/80 hover:border-slate-500 hover:text-white"
                  }`}
                >
                  {pickLang(lang, f.labels)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 bg-[#141C2B] border border-slate-800 rounded-xl p-1 shrink-0">
            {(
              [
                { k: "random" as const, icon: Shuffle, labels: { ko: "랜덤 믹스", en: "Shuffle", ja: "シャッフル", zh: "随机混排", es: "Mezclar", fr: "Aléatoire", de: "Zufall", pt: "Aleatório" } },
                { k: "trending" as const, icon: Flame, labels: { ko: "인기순", en: "Trending", ja: "人気順", zh: "热门", es: "Tendencia", fr: "Populaire", de: "Beliebt", pt: "Em alta" } },
                { k: "closing" as const, icon: Clock, labels: { ko: "마감임박", en: "Ending", ja: "締切間近", zh: "即将截止", es: "Cierra pronto", fr: "Fin proche", de: "Endet bald", pt: "Encerrando" } },
                { k: "newest" as const, icon: Sparkles, labels: { ko: "최신순", en: "New", ja: "新着", zh: "最新", es: "Nuevo", fr: "Récent", de: "Neu", pt: "Novo" } },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = sortBy === tab.k;
              return (
                <button
                  key={tab.k}
                  type="button"
                  onClick={() => {
                    if (tab.k === "random" && sortBy === "random") {
                      setShuffleSeed((s) => s + 1 + Math.floor(Math.random() * 9999));
                    } else {
                      setSortBy(tab.k);
                    }
                  }}
                  title={
                    tab.k === "random"
                      ? pickLang(lang, {
                          ko: "다시 누르면 고민 목록이 새로 섞입니다",
                          en: "Click again to re-shuffle polls",
                          ja: "もう一度クリックすると並び順をシャッフルします",
                          zh: "再次点击可重新随机排序",
                        })
                      : undefined
                  }
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-black whitespace-nowrap cursor-pointer transition ${
                    active
                      ? "bg-[#222F44] text-[#FDE047]"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{pickLang(lang, tab.labels)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Full-Width 3-Column Polymarket Card Grid */}
        <section className="space-y-5 min-w-0">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visiblePolls.map((poll) => {
              const totalVotes = poll.options.reduce((s, o) => s + o.votes, 0);
              const myChoice = votedMap[poll.id];
              const isTwoWay = poll.options.length === 2;
              const opt0 = poll.options[0];
              const opt1 = poll.options[1];
              const pct0 = totalVotes > 0 ? (opt0.votes / totalVotes) * 100 : 50;
              const gaugeColor =
                pct0 >= 55 ? "#38BDF8" : pct0 <= 25 ? "#F87171" : "#34D399";

              return (
                <article
                  key={poll.id}
                  className="rounded-2xl border border-slate-700/70 hover:border-slate-500 bg-[#17202E] p-4 sm:p-5 flex flex-col justify-between gap-4 transition shadow-lg"
                >
                  {/* Top Row: Split VS Emblem + Title + Optional Circular Gauge */}
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/poll/${poll.id}`}
                      className="flex items-start gap-3 text-left group min-w-0 flex-1"
                    >
                      {/* Split Dual-Color VS Badge */}
                      <div
                        className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center text-[11px] font-black text-white shadow-inner border border-white/15"
                        style={{
                          background: `linear-gradient(135deg, ${opt0.color} 50%, ${opt1?.color || "#B45309"} 50%)`,
                        }}
                      >
                        VS
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm sm:text-[15px] font-black text-slate-100 leading-snug group-hover:text-[#FDE047] transition line-clamp-2">
                          {isKo ? poll.titleKo : poll.titleEn}
                        </h2>
                        {poll.closed && (
                          <span className="inline-block mt-1 rounded bg-slate-700 text-slate-300 px-1.5 py-0.5 text-[10px] font-black">
                            {isKo ? "투표 마감" : "CLOSED"}
                          </span>
                        )}
                      </div>
                    </Link>

                    {isTwoWay && (
                      <CircularGauge
                        pct={pct0}
                        label={isKo ? opt0.labelKo : opt0.labelEn}
                        color={gaugeColor}
                      />
                    )}
                  </div>

                  {/* Voting Area: Either 2 Big Buttons OR 3 Inline % Rows */}
                  {isTwoWay ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      {poll.options.map((opt, idx) => {
                        const chosen = myChoice === opt.id;
                        const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 50;
                        const baseStyle =
                          idx === 0
                            ? chosen
                              ? "bg-[#2563EB] text-white border-[#60A5FA]"
                              : "bg-[#1A2F4B] hover:bg-[#23436D] text-sky-200 border-[#284A73]"
                            : chosen
                            ? "bg-[#D97706] text-white border-[#FBBF24]"
                            : "bg-[#3A2B1C] hover:bg-[#523A22] text-amber-200 border-[#5B4227]";

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={Boolean(poll.closed)}
                            onClick={() => void handleVote(poll, opt.id)}
                            className={`rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-black truncate cursor-pointer transition flex items-center justify-center gap-1.5 disabled:opacity-50 ${baseStyle}`}
                          >
                            <span className="truncate">{isKo ? opt.labelKo : opt.labelEn}</span>
                            {myChoice && (
                              <span className="text-[11px] opacity-90 tabular-nums shrink-0">
                                {pct}%
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {poll.options.slice(0, 3).map((opt) => {
                        const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                        const chosen = myChoice === opt.id;
                        return (
                          <div
                            key={opt.id}
                            className="flex items-center justify-between gap-2 text-xs sm:text-sm"
                          >
                            <span className="font-bold text-slate-200 truncate">
                              {isKo ? opt.labelKo : opt.labelEn}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-black text-white tabular-nums w-9 text-right">
                                {pct}%
                              </span>
                              <button
                                type="button"
                                disabled={Boolean(poll.closed)}
                                onClick={() => void handleVote(poll, opt.id)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-black cursor-pointer transition border ${
                                  chosen
                                    ? "bg-[#FDE047] text-[#111111] border-[#FDE047]"
                                    : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600"
                                }`}
                              >
                                {chosen ? (isKo ? "완료" : "Voted") : isKo ? "투표" : "Vote"}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Footer Meta Row */}
                  <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between text-[11px] font-bold text-slate-400">
                    <div className="flex items-center gap-3 tabular-nums">
                      <span>
                        {isKo ? `투표 ${formatVoteCount(totalVotes, true)}` : `${formatVoteCount(totalVotes, false)} votes`}
                      </span>
                      <Link
                        href={`/poll/${poll.id}`}
                        className="inline-flex items-center gap-1 hover:text-white"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{poll.commentCount}</span>
                      </Link>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{poll.closed ? (isKo ? "마감" : "Closed") : `D-${poll.daysLeft}`}</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleBookmark(poll.id)}
                      aria-label="Bookmark poll"
                      className={`p-1 rounded hover:bg-slate-800 cursor-pointer transition ${
                        bookmarks[poll.id] ? "text-[#FDE047]" : "text-slate-500 hover:text-slate-200"
                      }`}
                    >
                      <Bookmark
                        className="w-3.5 h-3.5"
                        fill={bookmarks[poll.id] ? "currentColor" : "none"}
                      />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          {/* Slim Bottom Give-to-Get Strip */}
          <div className="rounded-2xl border border-slate-800 bg-[#141C2B] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-300">
              <Sparkles className="w-4 h-4 text-[#FDE047] shrink-0" />
              <span>
                {isKo
                  ? "로그인 없이 내 합격 고민을 올리면 101,501건 합격 DB + 3~6개 대학 다자 비교가 30일간 무료로 열립니다."
                  : "Post your decision dilemma (no login) to unlock 30-day free Pro access to 101k+ raw records & multi-school VS."}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="rounded-lg bg-[#FDE047]/15 hover:bg-[#FDE047]/25 border border-[#FDE047]/40 text-[#FDE047] px-3.5 py-1.5 text-xs font-black cursor-pointer transition shrink-0"
            >
              {isKo ? "+ 10초 고민 올리기" : "+ Post in 10s"}
            </button>
          </div>
        </section>
      </div>

      {/* ── MODAL 1: POST MY DILEMMA (+ 내 고민 올리기) ── */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-slate-700 bg-[#151D2B] text-white p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="inline-flex items-center gap-1 rounded bg-[#A3E635] text-[#111111] px-2 py-0.5 text-[10px] font-black">
                  <Sparkles className="w-3 h-3" />
                  <span>{isKo ? "로그인 없음 · 올리면 30일 Pro 무료" : "NO LOGIN · UNLOCKS 30D PRO"}</span>
                </span>
                <h2 className="text-xl font-black mt-1">
                  {isKo ? "내 대학 고민 올리기" : "Post Your College Dilemma"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createErr && (
              <div className="rounded-xl bg-rose-500/20 border border-rose-500/50 px-3.5 py-2 text-xs font-bold text-rose-200">
                {createErr}
              </div>
            )}

            <form onSubmit={handleCreatePoll} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-300">
                  {isKo ? "고민 제목 *" : "Dilemma Title *"}
                </label>
                <input
                  type="text"
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                  placeholder={
                    isKo
                      ? "예: 연세대 경영 vs 고려대 경영, 통학 20분 차이 고민돼요"
                      : "e.g. UCLA vs UC Berkeley for Econ — need help deciding!"
                  }
                  className="w-full rounded-xl bg-[#0F1521] border border-slate-700 focus:border-[#FDE047] px-3.5 py-2.5 text-sm font-bold text-white outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-sky-300">
                    {isKo ? "선택지 1 *" : "Option 1 *"}
                  </label>
                  <input
                    type="text"
                    value={cOpt0}
                    onChange={(e) => setCOpt0(e.target.value)}
                    placeholder={isKo ? "예: 연세대 경영" : "e.g. Stanford"}
                    className="w-full rounded-xl bg-[#0F1521] border border-slate-700 focus:border-sky-400 px-3 py-2 text-xs font-bold text-white outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-amber-300">
                    {isKo ? "선택지 2 *" : "Option 2 *"}
                  </label>
                  <input
                    type="text"
                    value={cOpt1}
                    onChange={(e) => setCOpt1(e.target.value)}
                    placeholder={isKo ? "예: 고려대 경영" : "e.g. MIT"}
                    className="w-full rounded-xl bg-[#0F1521] border border-slate-700 focus:border-amber-400 px-3 py-2 text-xs font-bold text-white outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-emerald-300">
                    {isKo ? "선택지 3 (선택)" : "Option 3 (Opt)"}
                  </label>
                  <input
                    type="text"
                    value={cOpt2}
                    onChange={(e) => setCOpt2(e.target.value)}
                    placeholder={isKo ? "예: 성균관대 글경" : "e.g. Harvard"}
                    className="w-full rounded-xl bg-[#0F1521] border border-slate-700 focus:border-emerald-400 px-3 py-2 text-xs font-bold text-white outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-black text-slate-300">
                    {isKo ? "카테고리" : "Category"}
                  </label>
                  <select
                    value={cCat}
                    onChange={(e) => setCCat(e.target.value as Exclude<PollCategoryKey, "all">)}
                    className="w-full rounded-xl bg-[#0F1521] border border-slate-700 px-3 py-2 text-xs font-bold text-white outline-none"
                  >
                    {POLL_CATEGORIES.filter((c) => c.key !== "all").map((c) => (
                      <option key={c.key} value={c.key}>
                        {isKo ? c.labelKo : c.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black text-slate-300">
                    {isKo ? "투표 마감 (D-Day)" : "Deadline (Days)"}
                  </label>
                  <select
                    value={cDays}
                    onChange={(e) => setCDays(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#0F1521] border border-slate-700 px-3 py-2 text-xs font-bold text-white outline-none"
                  >
                    {[3, 5, 7, 14, 30].map((d) => (
                      <option key={d} value={d}>
                        D-{d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-300">
                  {isKo ? "상황 설명 (장학금 · 진로 · 통학 등 — 선택)" : "Context (Aid, Career, Location — Optional)"}
                </label>
                <textarea
                  rows={3}
                  value={cBody}
                  onChange={(e) => setCBody(e.target.value)}
                  placeholder={
                    isKo
                      ? "장학금 조건이나 진로 목표를 짧게 적어주면 훨씬 정확한 투표를 받을 수 있어요."
                      : "Share aid differences, intended major, or career goals..."
                  }
                  className="w-full rounded-xl bg-[#0F1521] border border-slate-700 focus:border-[#FDE047] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-white outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={cAuthor}
                  onChange={(e) => setCAuthor(e.target.value)}
                  placeholder={isKo ? "닉네임 (미입력 시 익명)" : "Nickname (optional)"}
                  className="rounded-xl bg-[#0F1521] border border-slate-700 px-3 py-2 text-xs font-bold text-white outline-none"
                />
                <input
                  type="password"
                  value={cPassword}
                  onChange={(e) => setCPassword(e.target.value)}
                  placeholder={isKo ? "삭제/수정 비번 (선택)" : "Manage PIN (optional)"}
                  className="rounded-xl bg-[#0F1521] border border-slate-700 px-3 py-2 text-xs font-bold text-white outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full rounded-xl bg-[#FDE047] hover:bg-[#fef08a] text-[#111111] py-3.5 text-sm font-black cursor-pointer transition disabled:opacity-60"
              >
                {creating
                  ? isKo
                    ? "등록 중..."
                    : "Posting..."
                  : isKo
                  ? "고민 올리고 30일 Pro 무료 열기 →"
                  : "Post Dilemma & Unlock 30d Pro →"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 2: POLL DETAIL & STANCE DEBATE COMMENTS ── */}
      {activePoll && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => setActivePollId(null)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl border border-slate-700 bg-[#151D2B] text-white shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-800 flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-400">
                  <span className="rounded bg-slate-800 text-[#FDE047] px-2 py-0.5 font-black">
                    {activePoll.author}
                  </span>
                  <span>· {activePoll.closed ? (isKo ? "마감됨" : "Closed") : `D-${activePoll.daysLeft}`}</span>
                  <span>
                    · {isKo ? "투표" : "Votes"}{" "}
                    {formatVoteCount(
                      activePoll.options.reduce((s, o) => s + o.votes, 0),
                      isKo
                    )}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-white leading-snug">
                  {isKo ? activePoll.titleKo : activePoll.titleEn}
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyShare(activePoll.id)}
                  className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-black text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === activePoll.id ? <Check className="w-3.5 h-3.5 text-[#A3E635]" /> : <Share2 className="w-3.5 h-3.5" />}
                  <span>{copiedId === activePoll.id ? (isKo ? "복사됨" : "Copied") : (isKo ? "공유" : "Share")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePollId(null)}
                  className="rounded-lg bg-slate-800 hover:bg-slate-700 p-1.5 text-slate-300 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 space-y-5 overflow-y-auto flex-1">
              {/* Body Text + Author Edit/Close/Delete Controls */}
              {(activePoll.bodyKo || activePoll.bodyEn || myPollIds[activePoll.id]) && (
                <div className="rounded-2xl bg-[#0F1521] border border-slate-800 p-4 space-y-3">
                  {editingBody ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={editBodyText}
                        onChange={(e) => setEditBodyText(e.target.value)}
                        className="w-full rounded-xl bg-[#17202E] border border-slate-600 p-2.5 text-xs sm:text-sm text-white outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingBody(false)}
                          className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold cursor-pointer"
                        >
                          {isKo ? "취소" : "Cancel"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handlePollAuthorAction("edit")}
                          className="rounded-lg bg-[#FDE047] text-[#111111] px-3 py-1.5 text-xs font-black cursor-pointer"
                        >
                          {isKo ? "저장" : "Save"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                      {isKo ? activePoll.bodyKo : activePoll.bodyEn}
                    </p>
                  )}

                  {activePoll.isUserCreated && myPollIds[activePoll.id] && !editingBody && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800 text-[11px] font-black">
                      <button
                        type="button"
                        onClick={() => {
                          setEditBodyText(activePoll.bodyKo || "");
                          setEditingBody(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-slate-200 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{isKo ? "본문 수정" : "Edit"}</span>
                      </button>
                      {!activePoll.closed && (
                        <button
                          type="button"
                          onClick={() => void handlePollAuthorAction("close")}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 px-2.5 py-1 text-amber-300 cursor-pointer"
                        >
                          <Lock className="w-3 h-3" />
                          <span>{isKo ? "투표 마감" : "Close Poll"}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handlePollAuthorAction("delete")}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 px-2.5 py-1 text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{isKo ? "삭제" : "Delete"}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Live Vote Bars */}
              <div className="space-y-2">
                {activePoll.options.map((opt) => {
                  const total = activePoll.options.reduce((s, o) => s + o.votes, 0);
                  const pct = total > 0 ? (opt.votes / total) * 100 : 0;
                  const chosen = votedMap[activePoll.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(activePoll.closed)}
                      onClick={() => void handleVote(activePoll, opt.id)}
                      className={`w-full relative overflow-hidden rounded-xl border px-4 py-3 text-left transition cursor-pointer ${
                        chosen
                          ? "border-[#FDE047] bg-[#1E2B40]"
                          : "border-slate-700 hover:border-slate-500 bg-[#0F1521]"
                      }`}
                    >
                      <div
                        className="absolute inset-y-0 left-0 opacity-25 transition-all"
                        style={{ width: `${pct}%`, backgroundColor: opt.color }}
                      />
                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <span className="text-sm font-black text-white">
                          {chosen ? "✓ " : ""}
                          {isKo ? opt.labelKo : opt.labelEn}
                        </span>
                        <span className="text-sm font-black text-[#FDE047] tabular-nums">
                          {pct.toFixed(1)}% ({opt.votes.toLocaleString()})
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Stance-Tagged Comment Composer (No Login, No Comment Edit — Delete Only!) */}
              <form onSubmit={handlePostComment} className="rounded-2xl bg-[#0F1521] border border-slate-800 p-4 space-y-3">
                <div className="text-xs font-black text-slate-300">
                  {isKo ? "1. 어느 쪽에 한 표인가요? (필수)" : "1. Pick your stance (required)"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activePoll.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCmtStance(opt.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-black border cursor-pointer transition ${
                        cmtStance === opt.id
                          ? "bg-[#FDE047] text-[#111111] border-[#FDE047]"
                          : "bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-500"
                      }`}
                    >
                      {isKo ? opt.labelKo : opt.labelEn}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCmtStance("neutral")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-black border cursor-pointer transition ${
                      cmtStance === "neutral"
                        ? "bg-slate-200 text-[#111111] border-slate-200"
                        : "bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-500"
                    }`}
                  >
                    {isKo ? "중립" : "Neutral"}
                  </button>
                </div>

                {cmtErr && <div className="text-xs font-bold text-rose-400">{cmtErr}</div>}

                <div className="grid grid-cols-2 gap-2">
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
                        ? "솔직한 조언을 남겨주세요 (로그인 없이 바로 작성)"
                        : "Share your honest advice (no login needed)..."
                    }
                    className="flex-1 rounded-xl bg-[#17202E] border border-slate-700 focus:border-[#FDE047] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-white outline-none"
                  />
                  <button
                    type="submit"
                    disabled={cmtBusy}
                    className="rounded-xl bg-[#FDE047] hover:bg-[#fef08a] text-[#111111] px-4 py-2.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isKo ? "등록" : "Post"}</span>
                  </button>
                </div>
              </form>

              {/* Comments List */}
              <div className="space-y-2.5">
                <div className="text-xs font-black text-slate-400">
                  {isKo ? `토론 댓글 (${activeComments.length})` : `Discussion (${activeComments.length})`}
                </div>
                {loadingComments ? (
                  <div className="text-xs text-slate-500 py-4 text-center">
                    {isKo ? "댓글 불러오는 중..." : "Loading comments..."}
                  </div>
                ) : activeComments.length === 0 ? (
                  <div className="text-xs text-slate-500 py-6 text-center rounded-xl border border-dashed border-slate-800">
                    {isKo ? "첫 번째 조언을 남겨보세요!" : "Be the first to share advice!"}
                  </div>
                ) : (
                  activeComments.map((c) => {
                    const matchedOpt = activePoll.options.find((o) => o.id === c.stanceId);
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
                        className="rounded-xl bg-[#0F1521] border border-slate-800 p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="rounded px-2 py-0.5 text-[10px] font-black text-white"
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
                              className="text-slate-500 hover:text-rose-400 p-0.5 cursor-pointer"
                              title={isKo ? "삭제" : "Delete"}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                          {!isKo && c.textEn ? c.textEn : c.text}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
