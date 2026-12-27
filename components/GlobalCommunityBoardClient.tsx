"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  PenSquare,
  Flame,
  ThumbsUp,
  MessageSquare,
  BarChart3,
  X,
  Plus,
  Building2,
  Map as MapIcon,
  ChevronRight,
} from "lucide-react";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { PASS_STORAGE_KEY } from "@/lib/premium";
import CommunityFlairPicker, { type FlairSelection } from "./CommunityFlairPicker";
import { useRouteLang } from "./usePageEffectiveLang";
import { pickLang } from "@/lib/siteTranslations";
import {
  BOARD_LABELS,
  ROLE_LABELS,
  type AuthorRoleKey,
  type CommunityBoardKey,
  type CommunityPost,
} from "@/lib/communityTypes";
import type { Lang } from "@/lib/types";

interface PickerUni {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  country: string;
  countryCode?: string;
  region: string;
  city: string;
  logoUrl?: string;
}

function pick4(obj: { ko: string; en: string; ja: string; zh: string }, lang: Lang): string {
  if (lang === "ko") return obj.ko;
  if (lang === "ja") return obj.ja;
  if (lang === "zh") return obj.zh;
  return obj.en;
}

function formatShortDate(iso: string, lang: Lang): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
    const diffMin = Math.floor((Date.now() - d.getTime()) / 60_000);
    if (diffMin >= 0 && diffMin < 60) {
      return lang === "ko" ? `${Math.max(1, diffMin)}분 전` : `${Math.max(1, diffMin)}m`;
    }
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr >= 0 && diffHr < 24) {
      return lang === "ko" ? `${diffHr}시간 전` : `${diffHr}h`;
    }
    return d.toISOString().slice(5, 10).replace("-", ".");
  } catch {
    return iso.slice(0, 10);
  }
}

function defaultFeedLocale(lang: Lang): string {
  if (lang === "ko") return "ko";
  if (lang === "ja") return "ja";
  if (lang === "zh") return "zh";
  return "en";
}

const POPULAR_SCHOOLS_BY_LOCALE: Record<string, Array<{ slug: string; ko: string; en: string; ja: string }>> = {
  ko: [
    { slug: "snu", ko: "서울대", en: "SNU", ja: "ソウル大" },
    { slug: "yonsei", ko: "연세대", en: "Yonsei", ja: "延世大" },
    { slug: "korea", ko: "고려대", en: "Korea U", ja: "高麗大" },
    { slug: "skku", ko: "성균관대", en: "SKKU", ja: "成均館大" },
    { slug: "kaist", ko: "KAIST", en: "KAIST", ja: "KAIST" },
    { slug: "hanyang", ko: "한양대", en: "Hanyang", ja: "漢陽大" },
    { slug: "cau", ko: "중앙대", en: "CAU", ja: "中央大" },
    { slug: "pnu", ko: "부산대", en: "PNU", ja: "釜山大" },
  ],
  ja: [
    { slug: "utokyo", ko: "도쿄대", en: "UTokyo", ja: "東京大学" },
    { slug: "kyoto", ko: "교토대", en: "Kyoto U", ja: "京都大学" },
    { slug: "waseda", ko: "와세다대", en: "Waseda", ja: "早稲田大学" },
    { slug: "keio", ko: "게이오대", en: "Keio", ja: "慶應義塾大学" },
    { slug: "osaka", ko: "오사카대", en: "Osaka U", ja: "大阪大学" },
    { slug: "tohoku", ko: "도호쿠대", en: "Tohoku U", ja: "東北大学" },
    { slug: "meiji", ko: "메이지대", en: "Meiji U", ja: "明治大学" },
    { slug: "doshisha", ko: "도시샤대", en: "Doshisha", ja: "同志社大学" },
  ],
  en: [
    { slug: "harvard", ko: "Harvard", en: "Harvard", ja: "Harvard" },
    { slug: "stanford", ko: "Stanford", en: "Stanford", ja: "Stanford" },
    { slug: "mit", ko: "MIT", en: "MIT", ja: "MIT" },
    { slug: "ucla", ko: "UCLA", en: "UCLA", ja: "UCLA" },
    { slug: "uc-berkeley", ko: "UC Berkeley", en: "UC Berkeley", ja: "UC Berkeley" },
    { slug: "nyu", ko: "NYU", en: "NYU", ja: "NYU" },
    { slug: "oxford", ko: "Oxford", en: "Oxford", ja: "Oxford" },
    { slug: "utoronto", ko: "U of Toronto", en: "U of Toronto", ja: "U of Toronto" },
  ],
};

export default function GlobalCommunityBoardClient({
  initialPosts,
  initialHotPosts,
  initialBoardCounts,
  initialTotal,
  initialHasMore,
}: {
  initialPosts: CommunityPost[];
  initialHotPosts: CommunityPost[];
  initialBoardCounts: Record<string, number>;
  initialTotal: number;
  initialHasMore: boolean;
}) {
  const router = useRouter();
  const { lang: appLang, langChangeNonce } = useApp();
  const { refresh: refreshEntitlement } = usePassEntitlement();
  const routeLang = useRouteLang();
  const lang: Lang = routeLang || appLang || "ko";
  const isKo = lang === "ko";

  const [feedLocale, setFeedLocale] = useState<string>(() => defaultFeedLocale(lang));
  const [board, setBoard] = useState<string>("all");
  const [sort, setSort] = useState<"recent" | "hot" | "comments">("recent");
  const [schoolFilter, setSchoolFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [debouncedQ, setDebouncedQ] = useState<string>("");

  const [posts, setPosts] = useState<CommunityPost[]>(initialPosts);
  const [hotPosts, setHotPosts] = useState<CommunityPost[]>(initialHotPosts);
  const [boardCounts, setBoardCounts] = useState<Record<string, number>>(initialBoardCounts);
  const [total, setTotal] = useState<number>(initialTotal);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [urlHydrated, setUrlHydrated] = useState<boolean>(false);

  // Instant 0ms client cache seeded with SSR initial payload (prevents double-fetch spinner flash & makes tab switching instant!)
  const feedCacheRef = useRef(
    new Map<
      string,
      {
        ts: number;
        posts: CommunityPost[];
        hotPosts: CommunityPost[];
        boardCounts: Record<string, number>;
        total: number;
        hasMore: boolean;
      }
    >([
      [
        "ko|all|recent||",
        {
          ts: Date.now(),
          posts: initialPosts,
          hotPosts: initialHotPosts,
          boardCounts: initialBoardCounts,
          total: initialTotal,
          hasMore: initialHasMore,
        },
      ],
    ])
  );
  const ssrConsumedRef = useRef(false);

  // Lazy picker list (7,054 schools) for sidebar school jump & composer school tag
  const [pickerUnis, setPickerUnis] = useState<PickerUni[]>([]);
  const [sidebarSchoolQuery, setSidebarSchoolQuery] = useState("");

  // Composer state (collapsed by default so page opens directly to clean board!)
  const [showComposer, setShowComposer] = useState(false);
  const [cBoard, setCBoard] = useState<CommunityBoardKey>("free");
  const [cRole, setCRole] = useState<AuthorRoleKey>("anon");
  const [cAuthor, setCAuthor] = useState("");
  const [cPin, setCPin] = useState("");
  const [cTitle, setCTitle] = useState("");
  const [cContent, setCContent] = useState("");
  const [cSchoolQuery, setCSchoolQuery] = useState("");
  const [cSchoolSlug, setCSchoolSlug] = useState("");
  const [cSchoolLabel, setCSchoolLabel] = useState("");
  const [cCompareSlug, setCCompareSlug] = useState("");
  const [cCompareLabel, setCCompareLabel] = useState("");
  const [cCompareQuery, setCCompareQuery] = useState("");
  const [cShowPoll, setCShowPoll] = useState(false);
  const [cPollOpts, setCPollOpts] = useState<string[]>(["", ""]);
  const [cShowSpec, setCShowSpec] = useState(false);
  const [cSpecSummary, setCSpecSummary] = useState("");
  const [cFlair, setCFlair] = useState<FlairSelection>({ enabled: false, label: "", verified: false });
  const [cSubmitting, setCSubmitting] = useState(false);
  const [cError, setCError] = useState<string | null>(null);

  // Hydrate URL query params (Browser Back + /vs -> compose prefill!)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const l = sp.get("locale");
    if (l && ["ko", "en", "ja", "zh", "all"].includes(l)) setFeedLocale(l);
    const b = sp.get("board");
    if (b) setBoard(b);
    const s = sp.get("school");
    if (s) setSchoolFilter(s);
    const q = sp.get("q");
    if (q) {
      setSearchQuery(q);
      setDebouncedQ(q);
    }
    const srt = sp.get("sort");
    if (srt === "hot" || srt === "comments" || srt === "recent") setSort(srt);

    if (sp.get("compose") === "1") {
      setShowComposer(true);
      const s1 = sp.get("school1") || sp.get("school") || "";
      const s2 = sp.get("school2") || "";
      const n1 = sp.get("name1") || "";
      const n2 = sp.get("name2") || "";
      if (s1) {
        setCSchoolSlug(s1);
        setCSchoolLabel(n1 || s1);
      }
      if (s2) {
        setCCompareSlug(s2);
        setCCompareLabel(n2 || s2);
        setCBoard("vs");
        setCShowPoll(true);
        setCPollOpts([n1 || s1, n2 || s2]);
      }
    }

    try {
      const savedNick = window.localStorage.getItem("ca_guest_nick");
      if (savedNick) setCAuthor(savedNick);
    } catch {
      // ignore
    }
    setUrlHydrated(true);
  }, []);

  useEffect(() => {
    if (langChangeNonce > 0) {
      setFeedLocale(defaultFeedLocale(lang));
    }
  }, [lang, langChangeNonce]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(searchQuery.trim()), 220);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Persist filter state in URL cleanly
  useEffect(() => {
    if (typeof window === "undefined" || !urlHydrated) return;
    try {
      const url = new URL(window.location.href);
      if (feedLocale !== defaultFeedLocale(lang)) url.searchParams.set("locale", feedLocale);
      else url.searchParams.delete("locale");
      if (board !== "all") url.searchParams.set("board", board);
      else url.searchParams.delete("board");
      if (schoolFilter) url.searchParams.set("school", schoolFilter);
      else url.searchParams.delete("school");
      if (debouncedQ) url.searchParams.set("q", debouncedQ);
      else url.searchParams.delete("q");
      if (sort !== "recent") url.searchParams.set("sort", sort);
      else url.searchParams.delete("sort");
      url.searchParams.delete("compose");
      const nextHref = `${url.pathname}${url.search}${url.hash}`;
      const curHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextHref !== curHref) {
        window.history.replaceState(window.history.state, "", nextHref);
      }
    } catch {
      // ignore
    }
  }, [urlHydrated, feedLocale, board, schoolFilter, debouncedQ, sort, lang]);

  // Load 7,054 university picker once lazily when user opens composer or searches sidebar
  useEffect(() => {
    if (pickerUnis.length > 0) return;
    if (!showComposer && !sidebarSchoolQuery.trim()) return;
    fetch("/api/universities?mode=picker")
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && Array.isArray(j.universities)) setPickerUnis(j.universities);
      })
      .catch(() => {});
  }, [showComposer, sidebarSchoolQuery, pickerUnis.length]);

  const fetchFeed = useCallback(
    async (offset: number, append: boolean, bypassCache = false) => {
      const cacheKey = `${feedLocale}|${board}|${sort}|${schoolFilter}|${debouncedQ}`;
      if (!append && offset === 0 && !bypassCache) {
        const hit = feedCacheRef.current.get(cacheKey);
        if (hit && Date.now() - hit.ts < 60_000) {
          setPosts(hit.posts);
          if (hit.hotPosts.length > 0) setHotPosts(hit.hotPosts);
          setBoardCounts(hit.boardCounts);
          setTotal(hit.total);
          setHasMore(hit.hasMore);
          setLoading(false);
          return;
        }
      }

      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const sp = new URLSearchParams();
        sp.set("locale", feedLocale);
        sp.set("board", board);
        sp.set("sort", sort);
        sp.set("offset", String(offset));
        sp.set("limit", "25");
        if (schoolFilter) sp.set("school", schoolFilter);
        if (debouncedQ) sp.set("q", debouncedQ);

        const res = await fetch(`/api/community?${sp.toString()}`);
        const json = await res.json();
        if (json?.success) {
          const nextPosts: CommunityPost[] = json.posts || [];
          setPosts((prev) => (append ? [...prev, ...nextPosts] : nextPosts));
          if (json.hotPosts) setHotPosts(json.hotPosts);
          if (json.boardCounts) setBoardCounts(json.boardCounts);
          setTotal(Number(json.total) || 0);
          setHasMore(Boolean(json.hasMore));
          if (!append && offset === 0) {
            feedCacheRef.current.set(cacheKey, {
              ts: Date.now(),
              posts: nextPosts,
              hotPosts: json.hotPosts || [],
              boardCounts: json.boardCounts || {},
              total: Number(json.total) || 0,
              hasMore: Boolean(json.hasMore),
            });
          }
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [feedLocale, board, sort, schoolFilter, debouncedQ]
  );

  useEffect(() => {
    if (!urlHydrated) return;
    // Skip redundant mount fetch when SSR already delivered the exact initial feed!
    const currentKey = `${feedLocale}|${board}|${sort}|${schoolFilter}|${debouncedQ}`;
    if (!ssrConsumedRef.current && currentKey === "ko|all|recent||") {
      ssrConsumedRef.current = true;
      return;
    }
    ssrConsumedRef.current = true;
    fetchFeed(0, false);
  }, [urlHydrated, fetchFeed, feedLocale, board, sort, schoolFilter, debouncedQ]);

  const filterPicker = (qStr: string) => {
    const q = qStr.trim().toLowerCase();
    if (q.length < 1) return [];
    return pickerUnis
      .filter(
        (u) =>
          u.name.ko.toLowerCase().includes(q) ||
          u.name.en.toLowerCase().includes(q) ||
          u.name.ja.toLowerCase().includes(q) ||
          u.shortName.toLowerCase().includes(q) ||
          u.slug.includes(q)
      )
      .slice(0, 7);
  };

  const sidebarSchoolMatches = useMemo(() => filterPicker(sidebarSchoolQuery), [sidebarSchoolQuery, pickerUnis]);
  const composerSchoolMatches = useMemo(() => filterPicker(cSchoolQuery), [cSchoolQuery, pickerUnis]);
  const composerCompareMatches = useMemo(() => filterPicker(cCompareQuery), [cCompareQuery, pickerUnis]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cTitle.trim() || cSubmitting) return;
    setCSubmitting(true);
    setCError(null);
    try {
      if (cAuthor.trim()) {
        try {
          window.localStorage.setItem("ca_guest_nick", cAuthor.trim());
        } catch {
          // ignore
        }
      }
      const validPollOpts = cShowPoll
        ? cPollOpts
            .map((label, idx) => ({
              label: label.trim(),
              slug: idx === 0 ? cSchoolSlug || undefined : idx === 1 ? cCompareSlug || undefined : undefined,
            }))
            .filter((o) => o.label.length > 0)
        : undefined;

      const res = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          board: cBoard,
          locale: feedLocale === "all" ? defaultFeedLocale(lang) : feedLocale,
          title: cTitle.trim(),
          content: cContent.trim() || cTitle.trim(),
          author: cAuthor.trim() || undefined,
          authorRole: cRole,
          authorFlair: cFlair.enabled && cFlair.label ? cFlair.label : undefined,
          authorFlairVerified: cFlair.enabled && cFlair.verified ? true : undefined,
          password: cPin.trim() || undefined,
          universitySlug: cSchoolSlug || undefined,
          compareSlug: cCompareSlug || undefined,
          specSummary: cShowSpec && cSpecSummary.trim() ? cSpecSummary.trim() : undefined,
          pollOptions: validPollOpts && validPollOpts.length >= 2 ? validPollOpts : undefined,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setCError(json.error || (isKo ? "등록에 실패했습니다." : "Failed to publish post."));
        return;
      }
      setCTitle("");
      setCContent("");
      setCPin("");
      setCSpecSummary("");
      setCPollOpts(["", ""]);
      setShowComposer(false);
      feedCacheRef.current.clear();
      try {
        const days = Number(json.g2gUnlockedDays) || 30;
        const now = Date.now();
        window.localStorage.setItem(
          PASS_STORAGE_KEY,
          JSON.stringify({
            unlocked: true,
            tier: "g2g",
            orderId: `g2g-community_post-${now.toString(36)}`,
            unlockedAt: new Date(now).toISOString(),
            expiresAt: new Date(now + days * 24 * 60 * 60 * 1000).toISOString(),
          })
        );
      } catch {
        // ignore
      }
      void refreshEntitlement();
      if (json.post?.id) {
        router.push(`/lounge/${encodeURIComponent(json.post.id)}`);
      } else {
        fetchFeed(0, false, true);
      }
    } finally {
      setCSubmitting(false);
    }
  };

  const popularSchools =
    POPULAR_SCHOOLS_BY_LOCALE[feedLocale === "all" ? defaultFeedLocale(lang) : feedLocale] ||
    POPULAR_SCHOOLS_BY_LOCALE.en;

  const boardTabs: Array<CommunityBoardKey | "all" | "hot"> = [
    "all",
    "hot",
    "exchange",
    "vs",
    "free",
    "specs",
    "life",
    "career",
    "parent",
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 py-5 sm:py-7 space-y-4">
      {/* SLIM CALM HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#111111]">
            {pickLang(lang, {
              ko: "대학 커뮤니티",
              en: "University Community",
              ja: "大学コミュニティ",
              zh: "大学匿名社区",
            })}
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 font-medium mt-0.5">
            {pickLang(lang, {
              ko: "로그인 없이 자유롭게 묻고 나누는 전 세계 7,054개 대학 익명 게시판",
              en: "Anonymous discussions, school VS polls, and campus Q&A across 7,054 universities",
              ja: "ログイン不要・世界7,054大学の匿名掲示板・併願相談コミュニティ",
              zh: "无需登录 · 覆盖全球 7,054 所高校的匿名社区与选校讨论",
            })}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/map"
            className="rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-2 text-xs font-bold text-stone-700 inline-flex items-center gap-1.5 transition"
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>{isKo ? "대학 지도" : "World Map"}</span>
          </Link>
          <button
            type="button"
            onClick={() => setShowComposer((v) => !v)}
            className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PenSquare className="w-4 h-4" />
            <span>
              {showComposer
                ? isKo
                  ? "작성 닫기"
                  : "Close"
                : isKo
                ? "익명 글쓰기"
                : "New Post"}
            </span>
          </button>
        </div>
      </div>

      {/* NATURAL ZERO-LOGIN COMPOSER (Quietly expandable) */}
      {showComposer && (
        <form onSubmit={handleCreatePost} className="nb-box bg-white p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-stone-200">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs sm:text-sm font-black text-[#111111]">
                {isKo ? "새 글 작성 (로그인 없음 · 익명)" : "Write Anonymous Post (No Login)"}
              </span>
              <span className="rounded-md bg-[#A3E635] border border-[#111111] px-2 py-0.5 text-[10px] font-black text-[#111111]">
                {isKo ? "🎁 글·질문 작성 시 전체 합격 DB 30일 무료 해제" : "🎁 Posting unlocks full 100K+ Raw DB for 30 days"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Row 1: Category + Role */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={cBoard}
              onChange={(e) => setCBoard(e.target.value as CommunityBoardKey)}
              className="rounded-lg border border-stone-300 bg-[#FAFAF9] px-3 py-1.5 text-xs font-bold"
            >
              {(["free", "exchange", "vs", "specs", "life", "career", "parent"] as CommunityBoardKey[]).map((k) => (
                <option key={k} value={k}>
                  {pick4(BOARD_LABELS[k], lang)}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-1">
              {(["anon", "student", "admit", "applicant", "parent", "alumni"] as AuthorRoleKey[]).map(
                (r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setCRole(r)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-bold cursor-pointer transition ${
                      cRole === r
                        ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                        : "bg-stone-50 text-stone-600 border-stone-200 hover:border-stone-400"
                    }`}
                  >
                    {pick4(ROLE_LABELS[r], lang)}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Optional Self-Disclosed School Flair Badge */}
          <CommunityFlairPicker isKo={isKo} onChange={setCFlair} />

          {/* Row 2: Optional School Tag + Nickname + Delete PIN */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-5 relative">
              {cSchoolSlug ? (
                <div className="flex items-center justify-between rounded-lg border border-[#18181B] bg-[#FEF9C3]/40 px-3 py-1.5 text-xs font-bold">
                  <span className="truncate">🏫 {cSchoolLabel}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCSchoolSlug("");
                      setCSchoolLabel("");
                      setCSchoolQuery("");
                    }}
                    className="text-stone-500 hover:text-stone-900 cursor-pointer ml-2"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    value={cSchoolQuery}
                    onChange={(e) => setCSchoolQuery(e.target.value)}
                    placeholder={isKo ? "관련 대학 태그 (선택 · 예: 연세대, Stanford)" : "Tag a university (optional)"}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium focus:outline-none focus:border-[#18181B]"
                  />
                  {composerSchoolMatches.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-lg border border-stone-300 bg-white shadow-lg divide-y divide-stone-100 max-h-48 overflow-y-auto">
                      {composerSchoolMatches.map((u) => (
                        <button
                          key={u.slug}
                          type="button"
                          onClick={() => {
                            const lbl = isKo ? u.name.ko : u.name.en;
                            setCSchoolSlug(u.slug);
                            setCSchoolLabel(lbl);
                            setCSchoolQuery("");
                            if (cShowPoll && !cPollOpts[0]) {
                              setCPollOpts((prev) => [lbl, ...prev.slice(1)]);
                            }
                          }}
                          className="w-full text-left px-3 py-2 text-xs hover:bg-stone-50 flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-bold text-stone-800 truncate">
                            {isKo ? u.name.ko : u.name.en}
                          </span>
                          <span className="text-[10px] text-stone-400 shrink-0 ml-2">{u.country}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <input
              type="text"
              value={cAuthor}
              onChange={(e) => setCAuthor(e.target.value)}
              maxLength={20}
              placeholder={isKo ? "닉네임 (비우면 익명)" : "Nickname (optional)"}
              className="sm:col-span-4 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium focus:outline-none focus:border-[#18181B]"
            />
            <input
              type="password"
              value={cPin}
              onChange={(e) => setCPin(e.target.value)}
              maxLength={12}
              placeholder={isKo ? "삭제 비밀번호 4자 (선택)" : "Delete PIN (optional)"}
              className="sm:col-span-3 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium focus:outline-none focus:border-[#18181B]"
            />
          </div>

          {/* Title + Body */}
          <input
            type="text"
            value={cTitle}
            onChange={(e) => setCTitle(e.target.value)}
            maxLength={140}
            placeholder={isKo ? "제목을 입력하세요" : "Post title"}
            className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-bold focus:outline-none focus:border-[#18181B]"
          />
          <textarea
            value={cContent}
            onChange={(e) => setCContent(e.target.value)}
            rows={4}
            placeholder={
              isKo
                ? "대학 고민, 캠퍼스 생활, 입결·스펙 질문 등 편하게 적어보세요."
                : "Share your question, campus story, or school decision dilemma..."
            }
            className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium focus:outline-none focus:border-[#18181B] resize-y"
          />

          {/* Quiet Optional Add-ons (Poll / Spec) */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCShowPoll((v) => !v)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                cShowPoll
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-400"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{isKo ? "+ 투표 붙이기" : "+ Add Poll"}</span>
            </button>
            <button
              type="button"
              onClick={() => setCShowSpec((v) => !v)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                cShowSpec
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-400"
              }`}
            >
              <span>{isKo ? "+ 내 스펙 한 줄" : "+ Add Stats"}</span>
            </button>
          </div>

          {cShowSpec && (
            <input
              type="text"
              value={cSpecSummary}
              onChange={(e) => setCSpecSummary(e.target.value)}
              maxLength={120}
              placeholder={
                isKo
                  ? "예: 내신 1.6 / 수능 백분위 96% / 일반고 이과"
                  : "e.g. GPA 3.92 UW / SAT 1540 / CS applicant"
              }
              className="w-full rounded-lg border border-stone-300 bg-[#FAFAF9] px-3.5 py-2 text-xs font-mono font-medium focus:outline-none focus:border-[#18181B]"
            />
          )}

          {cShowPoll && (
            <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-stone-700">
                  {isKo ? "투표 선택지 (2~4개)" : "Poll Options (2–4)"}
                </span>
                {/* Optional 2nd comparison school for real CrossAdmit DB link */}
                <div className="relative w-52">
                  {cCompareSlug ? (
                    <div className="flex items-center justify-between rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-bold">
                      <span className="truncate">vs {cCompareLabel}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setCCompareSlug("");
                          setCCompareLabel("");
                        }}
                        className="cursor-pointer ml-1 text-stone-400 hover:text-stone-800"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={cCompareQuery}
                        onChange={(e) => setCCompareQuery(e.target.value)}
                        placeholder={isKo ? "비교 대학 연결 (선택)" : "Link 2nd school (optional)"}
                        className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium"
                      />
                      {composerCompareMatches.length > 0 && (
                        <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-lg border border-stone-300 bg-white shadow-lg divide-y divide-stone-100 max-h-40 overflow-y-auto">
                          {composerCompareMatches.map((u) => (
                            <button
                              key={u.slug}
                              type="button"
                              onClick={() => {
                                const lbl = isKo ? u.name.ko : u.name.en;
                                setCCompareSlug(u.slug);
                                setCCompareLabel(lbl);
                                setCCompareQuery("");
                                setCPollOpts((prev) => [prev[0] || cSchoolLabel, lbl, ...prev.slice(2)]);
                              }}
                              className="w-full text-left px-2.5 py-1.5 text-[11px] font-bold hover:bg-stone-50 cursor-pointer"
                            >
                              {isKo ? u.name.ko : u.name.en}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                {cPollOpts.map((opt, idx) => (
                  <div key={idx} className="flex gap-1.5">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) =>
                        setCPollOpts((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                      }
                      maxLength={60}
                      placeholder={isKo ? `선택지 ${idx + 1}` : `Option ${idx + 1}`}
                      className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium"
                    />
                    {cPollOpts.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setCPollOpts((prev) => prev.filter((_, i) => i !== idx))}
                        className="px-2 text-stone-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {cPollOpts.length < 4 && (
                <button
                  type="button"
                  onClick={() => setCPollOpts((prev) => [...prev, ""])}
                  className="text-xs font-bold text-stone-600 hover:text-[#111111] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isKo ? "선택지 추가" : "Add option"}</span>
                </button>
              )}
            </div>
          )}

          {cError && <p className="text-xs font-bold text-rose-600">{cError}</p>}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={cSubmitting || !cTitle.trim()}
              className="nb-btn bg-[#18181B] text-[#FDE047] disabled:opacity-50 px-5 py-2 text-xs sm:text-sm font-black cursor-pointer"
            >
              {cSubmitting ? (isKo ? "등록 중..." : "Posting...") : isKo ? "게시글 등록" : "Publish"}
            </button>
          </div>
        </form>
      )}

      {/* MAIN 2-COLUMN LAYOUT (Clean Board List + Minimal 2-Card Sidebar) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-3">
          {/* FILTER BAR (2 Slim Rows Only) */}
          <div className="nb-box bg-white p-3.5 space-y-2.5">
            {/* Row 1: Locale Board Tabs + Search + Sort */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { k: "ko", label: "🇰🇷 한국" },
                  { k: "en", label: "🇺🇸 US / Global" },
                  { k: "ja", label: "🇯🇵 日本" },
                  { k: "all", label: isKo ? "🌍 전체" : "🌍 All" },
                ].map((loc) => (
                  <button
                    key={loc.k}
                    type="button"
                    onClick={() => {
                      setFeedLocale(loc.k);
                      setSchoolFilter("");
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer transition ${
                      feedLocale === loc.k && !schoolFilter
                        ? "bg-[#18181B] text-[#FDE047]"
                        : "bg-stone-100 text-stone-600 hover:text-[#111111]"
                    }`}
                  >
                    {loc.label}
                  </button>
                ))}
                {schoolFilter && (
                  <button
                    type="button"
                    onClick={() => setSchoolFilter("")}
                    className="rounded-lg bg-[#FEF9C3] border border-[#18181B] px-2.5 py-1.5 text-xs font-black text-[#111111] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>🏫 {schoolFilter}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-48">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isKo ? "제목·대학 검색..." : "Search posts..."}
                    className="w-full rounded-lg border border-stone-200 bg-[#FAFAF9] pl-8 pr-2.5 py-1.5 text-xs font-medium focus:outline-none focus:border-[#18181B]"
                  />
                </div>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as "recent" | "hot" | "comments")}
                  className="rounded-lg border border-stone-200 bg-[#FAFAF9] px-2.5 py-1.5 text-xs font-bold text-stone-700"
                >
                  <option value="recent">{isKo ? "최신순" : "Latest"}</option>
                  <option value="hot">{isKo ? "인기순" : "Popular"}</option>
                  <option value="comments">{isKo ? "댓글순" : "Most Discussed"}</option>
                </select>
              </div>
            </div>

            {/* Row 2: Category Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {boardTabs.map((key) => {
                const active = board === key;
                const cnt = boardCounts[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setBoard(key)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold whitespace-nowrap cursor-pointer transition inline-flex items-center gap-1 ${
                      active
                        ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                        : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                    }`}
                  >
                    {key === "hot" && <Flame className="w-3 h-3 text-amber-500" />}
                    <span>{pick4(BOARD_LABELS[key], lang)}</span>
                    {typeof cnt === "number" && cnt > 0 && (
                      <span className={`text-[10px] font-mono ${active ? "text-[#FDE047]/80" : "text-stone-400"}`}>
                        {cnt}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* BULLETIN BOARD LIST */}
          <div className="nb-box bg-white overflow-hidden">
            {loading && posts.length === 0 ? (
              <div className="p-10 text-center text-xs font-bold text-stone-500">
                {isKo ? "게시글을 불러오는 중..." : "Loading discussions..."}
              </div>
            ) : posts.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm font-bold text-stone-600">
                  {isKo ? "아직 등록된 글이 없습니다." : "No posts match this filter yet."}
                </p>
                <button
                  type="button"
                  onClick={() => setShowComposer(true)}
                  className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black cursor-pointer"
                >
                  {isKo ? "첫 번째 글 남기기" : "Start the first discussion"}
                </button>
              </div>
            ) : (
              <div
                className={`divide-y divide-stone-100 transition-opacity duration-150 ${
                  loading ? "opacity-55 pointer-events-none" : "opacity-100"
                }`}
              >
                {posts.map((p) => {
                  const uniLabel =
                    lang === "ko"
                      ? p.universityNameKo || p.universityNameEn
                      : lang === "ja"
                      ? p.universityNameJa || p.universityNameEn
                      : p.universityShort || p.universityNameEn || p.universityNameKo;

                  const totalPollVotes = p.poll
                    ? p.poll.options.reduce((s, o) => s + o.votes, 0)
                    : 0;
                  const top2 = p.poll ? p.poll.options.slice(0, 2) : [];
                  const pct0 =
                    totalPollVotes > 0 && top2[0]
                      ? Math.round((top2[0].votes / totalPollVotes) * 100)
                      : 50;

                  return (
                    <article
                      key={p.id}
                      className="px-4 py-3.5 ca-board-row"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          {/* Top Meta Line: Category + School Flair + Poll/Spec indicator */}
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 font-bold text-stone-600">
                              {pick4(BOARD_LABELS[p.board] || BOARD_LABELS.free, lang)}
                            </span>
                            {p.universitySlug && uniLabel && (
                              <Link
                                href={`/univ/${encodeURIComponent(p.universitySlug)}`}
                                className="inline-flex items-center gap-1 rounded bg-stone-50 ca-chip-hover border border-stone-200 px-1.5 py-0.5 font-bold text-stone-700"
                              >
                                {p.universityLogo && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={p.universityLogo}
                                    alt=""
                                    className="w-3.5 h-3.5 object-contain bg-white rounded-sm"
                                  />
                                )}
                                <span className="max-w-[140px] truncate">{uniLabel}</span>
                              </Link>
                            )}
                            {p.poll && (
                              <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 font-bold text-amber-800 inline-flex items-center gap-0.5">
                                <BarChart3 className="w-3 h-3" />
                                <span>{isKo ? "투표" : "Poll"}</span>
                              </span>
                            )}
                            {p.specSummary && (
                              <span className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 font-mono font-bold text-sky-800 max-w-[180px] truncate">
                                {p.specSummary}
                              </span>
                            )}
                          </div>

                          {/* Title Link */}
                          <Link
                            href={`/lounge/${encodeURIComponent(p.id)}`}
                            className="block group"
                          >
                            <h2 className="text-sm sm:text-[15px] font-bold text-[#111111] group-hover:underline leading-snug break-words">
                              {p.title}
                              {p.comments.length > 0 && (
                                <span className="ml-1.5 text-xs font-black text-rose-600 tabular">
                                  [{p.comments.length}]
                                </span>
                              )}
                            </h2>
                          </Link>

                          {/* Subtle 1-Line Poll Bar Preview if Poll Post */}
                          {p.poll && top2.length >= 2 && (
                            <Link
                              href={`/lounge/${encodeURIComponent(p.id)}`}
                              className="block max-w-md pt-0.5 space-y-1"
                            >
                              <div className="flex items-center justify-between text-[11px] font-semibold text-stone-600 gap-2">
                                <span className="truncate">
                                  {top2[0].label} <strong className="tabular">{pct0}%</strong>
                                </span>
                                <span className="truncate text-right">
                                  <strong className="tabular">{100 - pct0}%</strong> {top2[1].label}
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full overflow-hidden flex bg-stone-200">
                                <div className="bg-[#18181B]" style={{ width: `${pct0}%` }} />
                                <div className="bg-[#FDE047]" style={{ width: `${100 - pct0}%` }} />
                              </div>
                            </Link>
                          )}

                          {/* Bottom Author / Date / Stats Row */}
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-500 pt-0.5">
                            <span className="font-semibold text-stone-600">{p.author}</span>
                            {p.authorFlair && (
                              <span
                                className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-black border ${
                                  p.authorFlairVerified
                                    ? "bg-emerald-100 text-emerald-950 border-emerald-300"
                                    : "bg-amber-100 text-amber-950 border-amber-300"
                                }`}
                              >
                                <span>🎓 {p.authorFlair}</span>
                                {p.authorFlairVerified && <span>✓</span>}
                              </span>
                            )}
                            {p.authorRole !== "anon" && (
                              <span className="text-[10px] font-bold text-stone-500">
                                ({pick4(ROLE_LABELS[p.authorRole], lang)})
                              </span>
                            )}
                            <span>·</span>
                            <span className="tabular">{formatShortDate(p.createdAt, lang)}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 tabular">
                              <ThumbsUp className="w-3 h-3" />
                              {p.likes}
                            </span>
                            <span className="inline-flex items-center gap-0.5 tabular">
                              <MessageSquare className="w-3 h-3" />
                              {p.comments.length}
                            </span>
                            {totalPollVotes > 0 && (
                              <span className="tabular text-stone-400">
                                · {totalPollVotes.toLocaleString()}{isKo ? "표" : " votes"}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {hasMore && !loading && (
              <div className="p-3.5 border-t border-stone-100 bg-[#FAFAF9] text-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => fetchFeed(posts.length, true)}
                  className="rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-5 py-2 text-xs font-bold text-stone-700 cursor-pointer transition"
                >
                  {loadingMore
                    ? isKo
                      ? "불러오는 중..."
                      : "Loading..."
                    : isKo
                    ? `더 보기 (${posts.length} / ${total.toLocaleString()})`
                    : `Load More (${posts.length} / ${total.toLocaleString()})`}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* MINIMAL RIGHT SIDEBAR (ONLY 2 CLEAN CARDS) */}
        <aside className="lg:col-span-4 space-y-4">
          {/* Card 1: Hot Posts Top 5 */}
          {hotPosts.length > 0 && (
            <div className="nb-box bg-white p-4 space-y-2.5">
              <h3 className="text-xs font-black text-[#111111] flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span>{isKo ? "실시간 인기글" : "Trending Discussions"}</span>
              </h3>
              <div className="divide-y divide-stone-100">
                {hotPosts.slice(0, 5).map((hp, idx) => (
                  <Link
                    key={hp.id}
                    href={`/lounge/${encodeURIComponent(hp.id)}`}
                    className="flex items-start gap-2.5 py-2.5 group"
                  >
                    <span className="font-mono text-xs font-black text-stone-400 w-4 shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-stone-800 group-hover:underline line-clamp-2 leading-snug">
                        {hp.title}
                      </div>
                      <div className="text-[11px] text-stone-400 mt-0.5 tabular">
                        👍 {hp.likes} · 💬 {hp.comments.length}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Card 2: Jump to Any of 7,054 University Boards */}
          <div className="nb-box bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-[#111111] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                <span>{isKo ? "대학별 게시판 바로가기" : "University Boards (7,054)"}</span>
              </h3>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={sidebarSchoolQuery}
                onChange={(e) => setSidebarSchoolQuery(e.target.value)}
                placeholder={isKo ? "대학 검색 (예: 경희대, UCLA, 도쿄대)..." : "Find any university board..."}
                className="w-full rounded-lg border border-stone-200 bg-[#FAFAF9] pl-8 pr-3 py-1.5 text-xs font-medium focus:outline-none focus:border-[#18181B]"
              />
              {sidebarSchoolMatches.length > 0 && (
                <div className="mt-1.5 rounded-lg border border-stone-200 bg-white divide-y divide-stone-100 max-h-56 overflow-y-auto">
                  {sidebarSchoolMatches.map((u) => (
                    <Link
                      key={u.slug}
                      href={`/univ/${encodeURIComponent(u.slug)}`}
                      className="px-3 py-2 text-xs hover:bg-stone-50 flex items-center justify-between gap-2"
                    >
                      <span className="font-bold text-stone-800 truncate">
                        {isKo ? u.name.ko : u.name.en}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {popularSchools.map((s) => (
                <Link
                  key={s.slug}
                  href={`/univ/${encodeURIComponent(s.slug)}`}
                  className="rounded-lg border border-stone-200 bg-[#FAFAF9] hover:border-[#18181B] hover:bg-[#FEF9C3]/50 px-2.5 py-2 text-xs font-bold text-stone-800 text-center truncate transition"
                >
                  {lang === "ko" ? s.ko : lang === "ja" ? s.ja : s.en}
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
