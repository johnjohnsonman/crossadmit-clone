"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  Play,
  ThumbsUp,
  MessageSquare,
  Camera,
  Database,
  X,
  FilePlus2,
  BarChart3,
  PlaySquare,
  PenSquare,
  Flame,
  Plus,
  Coffee,
  UserPlus,
  CheckCircle2,
} from "lucide-react";
import { usePageEffectiveLang } from "@/components/usePageEffectiveLang";
import { usePassEntitlement } from "@/components/usePassEntitlement";
import { PASS_STORAGE_KEY } from "@/lib/premium";
import CommunityFlairPicker, { type FlairSelection } from "@/components/CommunityFlairPicker";
import { pickText, formatUniversityName } from "@/lib/i18n";
import { pickLang } from "@/lib/siteTranslations";
import { getUi12 } from "@/lib/locales12";
import UniversityEmblem from "@/components/UniversityEmblem";
import SchoolRawDbPanel from "@/components/SchoolRawDbPanel";
import {
  BOARD_LABELS,
  ROLE_LABELS,
  type AuthorRoleKey,
  type CommunityBoardKey,
  type CommunityPost,
} from "@/lib/communityTypes";
import type {
  Lang,
  UniversityProfile,
  AdmissionRecord,
  UniversityVideo,
  UniversityPhoto,
} from "@/lib/types";
import type { ComputedComparison } from "@/lib/dataStore";
import type { ConnectMentor } from "@/lib/connectTypes";

type PublicConnectMentor = Omit<ConnectMentor, "privateContact">;

type TabKey = "free" | "db" | "media";

export interface UniversityLoungeClientProps {
  slug?: string;
  initialUniversity?: UniversityProfile | null;
  initialComparisons?: ComputedComparison[];
  initialAdmissions?: AdmissionRecord[];
  initialRawCount?: number | null;
  initialCommunityPosts?: CommunityPost[];
  initialMentors?: PublicConnectMentor[];
  initialMentorCount?: number;
  ssrLang?: Lang;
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

function UniversityLoungeDetailInner({
  slug: propSlug,
  initialUniversity = null,
  initialComparisons = [],
  initialAdmissions = [],
  initialRawCount = null,
  initialCommunityPosts = [],
  initialMentors = [],
  initialMentorCount = 0,
  ssrLang,
}: UniversityLoungeClientProps) {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = propSlug || String(params.slug || "snu");
  const lang = usePageEffectiveLang(ssrLang);
  const { refresh: refreshEntitlement } = usePassEntitlement();
  const ui = getUi12(lang);
  const isKo = lang === "ko";
  const isEnUI = lang !== "ko";

  const initialTabParam = searchParams.get("tab");
  const resolveInitialTab = (): TabKey => {
    if (initialTabParam === "db") return "db";
    if (initialTabParam === "media" || initialTabParam === "gallery" || initialTabParam === "youtube") {
      return "media";
    }
    return "free";
  };
  const [activeTab, setActiveTab] = useState<TabKey>(resolveInitialTab);
  const [tabHydrated, setTabHydrated] = useState(false);

  useEffect(() => {
    setTabHydrated(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !tabHydrated) return;
    try {
      const url = new URL(window.location.href);
      if (activeTab !== "free") url.searchParams.set("tab", activeTab);
      else url.searchParams.delete("tab");
      const nextHref = `${url.pathname}${url.search}${url.hash}`;
      const curHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextHref !== curHref) {
        window.history.replaceState(window.history.state, "", nextHref);
      }
    } catch {
      // ignore
    }
  }, [tabHydrated, activeTab]);

  const [university, setUniversity] = useState<UniversityProfile | null>(initialUniversity);
  const [comparisons, setComparisons] = useState<ComputedComparison[]>(initialComparisons);
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>(initialAdmissions);
  const [schoolRawCount, setSchoolRawCount] = useState<number | null>(initialRawCount);
  const [loading, setLoading] = useState(!initialUniversity);

  // Unified bidirectional community posts for this university (SSR-seeded, zero double-fetch on mount!)
  const ssrLocaleKey =
    ssrLang === "ko" ? "ko" : ssrLang === "ja" ? "ja" : ssrLang === "zh" ? "zh" : "en";
  const [posts, setPosts] = useState<CommunityPost[]>(initialCommunityPosts);
  const [boardFilter, setBoardFilter] = useState<string>("all");
  const [postsLoading, setPostsLoading] = useState(false);
  const schoolFeedCacheRef = useRef(
    new Map<string, { ts: number; posts: CommunityPost[] }>(
      initialUniversity
        ? [[`${initialUniversity.slug}|all|${ssrLocaleKey}`, { ts: Date.now(), posts: initialCommunityPosts }]]
        : []
    )
  );
  const ytLoadedForSlugRef = useRef<string | null>(null);

  // Zero-login anonymous composer (publishes straight to /api/community with universitySlug -> visible here AND on /lounge!)
  const [showWriteForm, setShowWriteForm] = useState(false);
  const [cBoard, setCBoard] = useState<CommunityBoardKey>("free");
  const [cRole, setCRole] = useState<AuthorRoleKey>("anon");
  const [guestNick, setGuestNick] = useState("");
  const [guestPass, setGuestPass] = useState("");
  const [newPostTitle, setNewPostTitle] = useState("");
  const [newPostContent, setNewPostContent] = useState("");
  const [cShowPoll, setCShowPoll] = useState(false);
  const [cPollOpts, setCPollOpts] = useState<string[]>(["", ""]);
  const [cShowSpec, setCShowSpec] = useState(false);
  const [cSpecSummary, setCSpecSummary] = useState("");
  const [cFlair, setCFlair] = useState<FlairSelection>({ enabled: false, label: "", verified: false });
  const [submitting, setSubmitting] = useState(false);
  const [boardNotice, setBoardNotice] = useState<string | null>(null);

  // Media state (broken-image resilient)
  const [brokenPhotoIds, setBrokenPhotoIds] = useState<Record<string, boolean>>({});
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [liveYoutube, setLiveYoutube] = useState<UniversityVideo[] | null>(null);
  const [activeVideo, setActiveVideo] = useState<UniversityVideo | null>(null);
  const [coverImgErr, setCoverImgErr] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("ca_guest_nick");
      if (saved && saved.trim()) setGuestNick(saved.trim());
    } catch {
      // ignore
    }
  }, []);

  const updateGuestNick = (val: string) => {
    setGuestNick(val);
    try {
      window.localStorage.setItem("ca_guest_nick", val);
    } catch {
      // ignore
    }
  };

  const loadSchoolCommunity = useCallback(
    async (targetSlug: string, bFilter: string, targetLang: Lang, bypassCache = false) => {
      const loc = targetLang === "ko" ? "ko" : targetLang === "ja" ? "ja" : targetLang === "zh" ? "zh" : "en";
      const cacheKey = `${targetSlug}|${bFilter}|${loc}`;
      if (!bypassCache) {
        const hit = schoolFeedCacheRef.current.get(cacheKey);
        if (hit && Date.now() - hit.ts < 60_000) {
          setPosts(hit.posts);
          setPostsLoading(false);
          return;
        }
      }
      setPostsLoading(true);
      try {
        const sp = new URLSearchParams();
        sp.set("school", targetSlug);
        sp.set("locale", loc);
        sp.set("board", bFilter);
        sp.set("limit", "40");
        const res = await fetch(`/api/community?${sp.toString()}`);
        const json = await res.json();
        if (json?.success && Array.isArray(json.posts)) {
          setPosts(json.posts);
          schoolFeedCacheRef.current.set(cacheKey, { ts: Date.now(), posts: json.posts });
        }
      } catch {
        // ignore
      } finally {
        setPostsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!initialUniversity || initialUniversity.slug !== slug) {
      setLoading(true);
      setSchoolRawCount(null);
      fetch(`/api/universities/${encodeURIComponent(slug)}`)
        .then((r) => r.json())
        .then((json) => {
          if (json.success) {
            setUniversity(json.university);
            setComparisons(json.comparisons || []);
            setAdmissions(json.admissions || []);
            if (typeof json.rawCount === "number") setSchoolRawCount(json.rawCount);
          } else {
            setUniversity(null);
          }
        })
        .finally(() => setLoading(false));
    }
    setLiveYoutube(null);
    ytLoadedForSlugRef.current = null;
  }, [slug, initialUniversity]);

  // Lazy-fetch live YouTube API ONLY when user opens the Media tab (saves ~1s on initial board load!)
  useEffect(() => {
    if (activeTab !== "media") return;
    if (ytLoadedForSlugRef.current === slug) return;
    ytLoadedForSlugRef.current = slug;
    fetch(`/api/universities/${encodeURIComponent(slug)}/youtube`)
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && Array.isArray(json.videos)) setLiveYoutube(json.videos);
      })
      .catch(() => {});
  }, [activeTab, slug]);

  useEffect(() => {
    loadSchoolCommunity(slug, boardFilter, lang);
  }, [slug, boardFilter, lang, loadSchoolCommunity]);

  const galleryPhotos: UniversityPhoto[] = (() => {
    if (!university) return [];
    const list: UniversityPhoto[] = [];
    const seen = new Set<string>();
    for (const g of university.gallery || []) {
      if (g.imageUrl && !brokenPhotoIds[g.id]) {
        if (seen.has(g.imageUrl)) continue;
        seen.add(g.imageUrl);
        list.push(g);
      }
    }
    if (university.coverPhotoUrl && !coverImgErr && !seen.has(university.coverPhotoUrl)) {
      list.unshift({
        id: `${university.slug}-cover`,
        title: isEnUI ? `${university.name.en} Campus` : `${university.name.ko} 대표 캠퍼스`,
        author: "Wikimedia Commons",
        imageUrl: university.coverPhotoUrl,
        fallbackGradient: university.coverGradient || `linear-gradient(135deg, ${university.color}, #111827)`,
        icon: "🏛️",
        likes: 48,
        createdAt: "2026-12-01",
      });
    }
    return list;
  })();

  useEffect(() => {
    if (lightboxIdx === null || galleryPhotos.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null);
      else if (e.key === "ArrowRight") setLightboxIdx((idx) => (idx === null ? null : (idx + 1) % galleryPhotos.length));
      else if (e.key === "ArrowLeft")
        setLightboxIdx((idx) => (idx === null ? null : (idx - 1 + galleryPhotos.length) % galleryPhotos.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIdx, galleryPhotos.length]);

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!university || !newPostTitle.trim() || submitting) return;
    setSubmitting(true);
    setBoardNotice(null);
    try {
      const validPollOpts = cShowPoll
        ? cPollOpts.map((label) => ({ label: label.trim() })).filter((o) => o.label.length > 0)
        : undefined;

      const res = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          board: cBoard,
          locale: isKo ? "ko" : lang === "ja" ? "ja" : lang === "zh" ? "zh" : "en",
          title: newPostTitle.trim(),
          content: newPostContent.trim() || newPostTitle.trim(),
          author: guestNick.trim() || undefined,
          authorRole: cRole,
          authorFlair: cFlair.enabled && cFlair.label ? cFlair.label : undefined,
          authorFlairVerified: cFlair.enabled && cFlair.verified ? true : undefined,
          password: guestPass.trim() || undefined,
          universitySlug: university.slug,
          specSummary: cShowSpec && cSpecSummary.trim() ? cSpecSummary.trim() : undefined,
          pollOptions: validPollOpts && validPollOpts.length >= 2 ? validPollOpts : undefined,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setBoardNotice(json.error || (isKo ? "등록에 실패했습니다." : "Failed to publish post."));
        return;
      }
      setNewPostTitle("");
      setNewPostContent("");
      setGuestPass("");
      setCSpecSummary("");
      setCPollOpts(["", ""]);
      setShowWriteForm(false);
      schoolFeedCacheRef.current.clear();
      if (json.post?.id) {
        router.push(`/lounge/${encodeURIComponent(json.post.id)}`);
      } else {
        await loadSchoolCommunity(university.slug, boardFilter, lang, true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="max-w-6xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-10 text-center text-sm font-black text-stone-600">
          {ui.lounge.loadingBoard}
        </div>
      </main>
    );
  }

  if (!university) {
    return (
      <main className="max-w-6xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-10 text-center space-y-4">
          <h1 className="text-xl font-black">{ui.lounge.notFound}</h1>
          <Link href="/lounge" className="nb-btn inline-block bg-[#FDE047] px-5 py-2.5 text-xs font-black">
            ← {isKo ? "커뮤니티로 돌아가기" : "Back to Community"}
          </Link>
        </div>
      </main>
    );
  }

  const displayName = formatUniversityName(university.name, lang, university.countryCode);
  const rawTotalCount = schoolRawCount ?? admissions.length;
  const youtubeVideos = liveYoutube && liveYoutube.length > 0 ? liveYoutube : university.youtube || [];
  const mediaTotalCount = galleryPhotos.length + youtubeVideos.length;

  const formatCompLabel = (c: ComputedComparison) => {
    const localized = pickText(c.title, lang);
    if (localized && (isKo || !/[가-힣]/.test(localized))) return localized;
    if (!isKo && c.slug1 && c.slug2) {
      const s1 = c.slug1 === university.slug ? displayName : c.short1 || c.slug1;
      const s2 = c.slug2 === university.slug ? displayName : c.short2 || c.slug2;
      return `${s1} vs ${s2}`;
    }
    return `${c.university1} vs ${c.university2}`;
  };

  const tabs: Array<{ key: TabKey; label: string; icon: typeof Database; count: number }> = [
    {
      key: "free",
      label: pickLang(lang, { ko: "익명 게시판", en: "Community Board", ja: "匿名掲示板", zh: "匿名讨论区" }),
      icon: MessageSquare,
      count: posts.length,
    },
    {
      key: "db",
      label: ui.lounge.tabDb,
      icon: Database,
      count: rawTotalCount,
    },
    ...(mediaTotalCount > 0
      ? [
          {
            key: "media" as TabKey,
            label: pickLang(lang, { ko: "캠퍼스 · 유튜브", en: "Campus & YouTube", ja: "キャンパス・動画", zh: "校园与视频" }),
            icon: Camera,
            count: mediaTotalCount,
          },
        ]
      : []),
  ];

  const boardFilterKeys: Array<CommunityBoardKey | "all" | "hot"> = [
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

  // Contextual starter question chips tailored to school type (junior college / regional / global exchange!)
  const isKrJunior =
    university.region === "KR" &&
    /전문|공전|문화대|보건대|과학대|여자대|폴리텍|예술대|동양미래|배화여|명지전문|인하공전|백석문화/.test(
      university.name.ko
    );
  const starterPrompts: Array<{ label: string; title: string; board: CommunityBoardKey }> = isKo
    ? isKrJunior
      ? [
          {
            label: "💼 취업·실습 질문",
            title: `${displayName} 실습 분위기랑 졸업 후 취업 현실 어떤가요?`,
            board: "career",
          },
          {
            label: "📚 편입·학과 분위기",
            title: `${displayName} 학점 따기랑 4년제 편입 준비 많이들 하나요?`,
            board: "life",
          },
          {
            label: "🎯 면접·입결 질문",
            title: `${displayName} 내신·면접 어느 정도면 안정권인가요?`,
            board: "specs",
          },
        ]
      : [
          {
            label: "✈️ 교환·유학 질문",
            title: `${displayName} 교환학생·국제학생 기숙사/수업 분위기 궁금해요`,
            board: "exchange",
          },
          {
            label: "🆕 무전공·신설학과",
            title: `${displayName} 신설학과/무전공 커리큘럼이랑 분위기 어떤가요?`,
            board: "specs",
          },
          {
            label: "🏫 기숙사·통학·학점",
            title: `${displayName} 1학년 기숙사·수강신청 꿀팁 있나요?`,
            board: "life",
          },
        ]
    : [
        {
          label: "✈️ Exchange / Abroad",
          title: `Thinking about ${displayName} for exchange — housing & English courses?`,
          board: "exchange",
        },
        {
          label: "🎓 Transfer / Admissions",
          title: `${displayName} transfer / admissions stats & major tips?`,
          board: "specs",
        },
        {
          label: "🏫 Campus Life",
          title: `Honest take on dorms, workload & student vibe at ${displayName}?`,
          board: "life",
        },
      ];

  return (
    <main className="max-w-7xl mx-auto px-4 py-4 sm:py-5 space-y-4">
      {/* Slim Top Utility Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Link
            href="/lounge"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 font-bold text-stone-700 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isKo ? "전체 커뮤니티" : "All Community"}</span>
          </Link>
          <Link
            href="/map"
            className="rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 font-bold text-stone-600 transition"
          >
            {ui.lounge.worldMap}
          </Link>
        </div>

        {university.website && (
          <a
            href={university.website}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 font-bold text-stone-700 transition"
          >
            <span>{ui.lounge.officialSite}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      {/* Cinematic Campus Hero + Strengths Showcase + 3 Clean Tabs */}
      <section className="nb-box bg-white overflow-hidden">
        {(() => {
          const fallbackCampus =
            university.type === "국립"
              ? "/images/campus/kr-tech-campus.jpg"
              : "/images/campus/kr-arts-college.jpg";
          const heroPhoto = coverImgErr
            ? university.region === "KR"
              ? fallbackCampus
              : undefined
            : university.coverPhotoUrl || (university.region === "KR" ? fallbackCampus : undefined);
          const transitText = isKo
            ? university.officialStats?.campusTransitKo || `${university.city}, ${university.country}`
            : university.officialStats?.campusTransitEn || `${university.city}, ${university.country}`;
          return heroPhoto ? (
            <div
              onClick={() => galleryPhotos.length > 0 && setLightboxIdx(0)}
              className="relative h-48 sm:h-64 w-full overflow-hidden border-b border-stone-200 bg-stone-900 cursor-pointer group"
              style={{ background: university.coverGradient }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={heroPhoto}
                alt={`${university.name.en} campus`}
                onError={() => {
                  if (!coverImgErr) setCoverImgErr(true);
                }}
                className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />

              {/* Top Overlay Row */}
              <div className="absolute top-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-black text-white">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-md bg-black/65 backdrop-blur-sm border border-white/15 px-2.5 py-1">
                    <MapPin className="w-3 h-3 text-[#FDE047]" />
                    <span className="truncate max-w-[230px] sm:max-w-md">{transitText}</span>
                  </span>
                  {university.type && (
                    <span className="rounded-md bg-[#FDE047] text-[#111111] px-2 py-1">
                      {university.type}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {galleryPhotos.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-black/65 backdrop-blur-sm px-2.5 py-1">
                      <Camera className="w-3 h-3 text-[#FDE047]" />
                      <span>{galleryPhotos.length}</span>
                    </span>
                  )}
                  {isKo && university.region === "KR" && (
                    <Link
                      href="/partners#university-promo"
                      onClick={(e) => e.stopPropagation()}
                      className="hidden sm:inline-flex items-center gap-1 rounded-md bg-white/90 hover:bg-[#FDE047] text-[#111111] px-2.5 py-1 transition"
                    >
                      <span>🏫 입학처 공식 홍보 등록</span>
                    </Link>
                  )}
                </div>
              </div>

              {/* Bottom Hero Title & Emblem */}
              <div className="absolute bottom-4 left-4 right-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="rounded-xl bg-white p-1 border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] shrink-0">
                    <UniversityEmblem
                      shortName={university.shortName}
                      color={university.color}
                      logoUrl={university.logoUrl}
                      countryCode={university.countryCode}
                      size="lg"
                    />
                  </div>
                  <div className="min-w-0 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
                    <h1 className="text-xl sm:text-3xl font-black tracking-tight truncate">
                      {displayName}
                    </h1>
                    <div className="text-xs sm:text-sm font-semibold text-stone-200 truncate">
                      {university.name.en} · {university.city}, {university.country}
                    </div>
                  </div>
                </div>

                {/* Quick Hero Action CTA */}
                <Link
                  href={`/crossadmit/register?left=${encodeURIComponent(university.slug)}`}
                  onClick={(e) => e.stopPropagation()}
                  className="nb-btn bg-[#A3E635] text-[#111111] px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5 self-start sm:self-end shrink-0"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>{ui.lounge.submitResult}</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-stone-200">
              <div className="flex items-center gap-3.5 min-w-0">
                <UniversityEmblem
                  shortName={university.shortName}
                  color={university.color}
                  logoUrl={university.logoUrl}
                  countryCode={university.countryCode}
                  size="lg"
                />
                <div className="min-w-0 space-y-0.5">
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#111111] truncate">
                    {displayName}
                  </h1>
                  <div className="text-xs font-medium text-stone-500 flex items-center gap-1.5 flex-wrap">
                    <span>{university.name.en}</span>
                    <span>·</span>
                    <span>
                      {university.city}, {university.country}
                    </span>
                  </div>
                </div>
              </div>
              <Link
                href={`/crossadmit/register?left=${encodeURIComponent(university.slug)}`}
                className="nb-btn bg-[#A3E635] text-[#111111] px-3.5 py-2.5 text-xs font-black inline-flex items-center gap-1.5 self-start"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>{ui.lounge.submitResult}</span>
              </Link>
            </div>
          );
        })()}

        {/* Promotional University Overview + Official KPI Strip + Key Strengths Showcase */}
        <div className="p-4 sm:p-5 space-y-4">
          {/* Promo Description & Compact Official KPI Strip */}
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs sm:text-sm font-semibold text-stone-700 leading-relaxed">
                {pickText(university.description, lang)}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex lg:flex-wrap items-stretch gap-2 shrink-0">
              <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] px-3 py-2 text-center min-w-[82px]">
                <div className="text-[10px] font-bold text-stone-500">{ui.lounge.admissionsDb}</div>
                <div className="text-base font-black tabular text-[#111111]">
                  {rawTotalCount.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-stone-200 bg-[#FFFBEB] px-3 py-2 text-center min-w-[82px]">
                <div className="text-[10px] font-bold text-stone-600">{ui.lounge.yieldRate}</div>
                <div className="text-base font-black tabular text-[#111111]">{university.yieldRate}%</div>
              </div>
              {university.officialStats?.employmentRate != null && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-center min-w-[82px]">
                  <div className="text-[10px] font-bold text-emerald-700">
                    {isKo ? "졸업생 취업률" : "Employment"}
                  </div>
                  <div className="text-base font-black tabular text-emerald-900">
                    {university.officialStats.employmentRate}%
                  </div>
                </div>
              )}
              {university.officialStats?.tuitionAnnualKrw != null && (
                <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] px-3 py-2 text-center min-w-[92px]">
                  <div className="text-[10px] font-bold text-stone-500">
                    {isKo ? "연간 등록금" : "Annual Tuition"}
                  </div>
                  <div className="text-base font-black tabular text-[#111111]">
                    {isKo
                      ? `${university.officialStats.tuitionAnnualKrw}만`
                      : `${university.officialStats.tuitionAnnualKrw}0k`}
                  </div>
                </div>
              )}
              {university.officialStats?.scholarshipPerStudentKrw != null && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2 text-center min-w-[92px]">
                  <div className="text-[10px] font-bold text-amber-800">
                    {isKo ? "1인당 장학금" : "Avg Aid/yr"}
                  </div>
                  <div className="text-base font-black tabular text-amber-950">
                    {isKo
                      ? `${university.officialStats.scholarshipPerStudentKrw}만`
                      : `${university.officialStats.scholarshipPerStudentKrw}0k`}
                  </div>
                </div>
              )}
              {university.officialStats?.dormRate != null && university.officialStats.dormRate > 0 && (
                <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] px-3 py-2 text-center min-w-[82px]">
                  <div className="text-[10px] font-bold text-stone-500">
                    {isKo ? "기숙사 수용률" : "Dorms"}
                  </div>
                  <div className="text-base font-black tabular text-[#111111]">
                    {university.officialStats.dormRate}%
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Key University Strengths Showcase Cards */}
          {university.highlights && university.highlights.length > 0 && (
            <div className="pt-3 border-t border-stone-100 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs sm:text-sm font-black text-[#111111]">
                  ✨ {isKo ? `${displayName} 핵심 강점 & 추천 포인트` : `Why Students Choose ${displayName}`}
                </h2>
                {university.officialStats?.source && (
                  <span className="text-[11px] font-semibold text-stone-400">
                    {university.officialStats.source}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {university.highlights.slice(0, 4).map((hl, idx) => (
                  <div
                    key={`uni-hl-${idx}`}
                    className="rounded-xl border border-stone-200 bg-[#FAFAF9] hover:border-[#18181B] hover:bg-white p-3 space-y-1 transition"
                  >
                    <div className="text-xs font-black text-[#111111] flex items-center gap-1.5 leading-snug">
                      <span className="text-sm shrink-0">{hl.icon}</span>
                      <span className="truncate">{isKo ? hl.labelKo : hl.labelEn}</span>
                    </div>
                    <p className="text-[11px] font-medium text-stone-600 leading-relaxed line-clamp-2">
                      {isKo ? hl.detailKo : hl.detailEn}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Clean 3-Tab Bar */}
        <div className="border-t border-stone-200 bg-[#FAFAF9] px-3 sm:px-5 flex items-center gap-1 overflow-x-auto">
          {tabs.map(({ key, label, icon: Icon, count }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`relative px-3.5 py-3 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition border-b-[3px] -mb-[1px] ${
                  active
                    ? "border-[#18181B] text-[#111111] bg-white"
                    : "border-transparent text-stone-500 hover:text-[#111111] hover:bg-stone-100/70"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-black tabular ${
                    active ? "bg-[#18181B] text-[#FDE047]" : "bg-stone-200 text-stone-700"
                  }`}
                >
                  {count.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 2: FULL-WIDTH ADMISSIONS DB & VS */}
      {activeTab === "db" && (
        <div className="space-y-5">
          {university.officialStats &&
            (university.officialStats.competitionRate != null ||
              university.officialStats.acceptanceRate != null ||
              university.officialStats.totalStudents != null) && (
              <section className="nb-box bg-white p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[11px] font-black">
                      OFFICIAL DATA
                    </span>
                    <h2 className="text-sm sm:text-base font-black text-[#111111]">
                      {isKo
                        ? `${displayName} 공식 입시 현황`
                        : `${displayName} Official Admissions Stats`}
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold text-stone-500">
                    {university.officialStats.source || (isKo ? "공식 공시" : "Official Registry")}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {university.officialStats.competitionRate != null && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                      <div className="text-[11px] font-bold text-stone-500">
                        {isKo ? "신입생 경쟁률" : "Competition Ratio"}
                      </div>
                      <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                        {university.officialStats.competitionRate}:1
                      </div>
                    </div>
                  )}
                  {university.officialStats.acceptanceRate != null && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                      <div className="text-[11px] font-bold text-stone-500">
                        {isKo ? "공식 합격률" : "Acceptance Rate"}
                      </div>
                      <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                        {university.officialStats.acceptanceRate}%
                      </div>
                    </div>
                  )}
                  {university.officialStats.officialYieldRate != null && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                      <div className="text-[11px] font-bold text-stone-500">
                        {isKo ? "공식 등록률" : "Official Yield"}
                      </div>
                      <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                        {university.officialStats.officialYieldRate}%
                      </div>
                    </div>
                  )}
                  {university.officialStats.totalStudents != null && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                      <div className="text-[11px] font-bold text-stone-500">
                        {isKo ? "전체 재학생" : "Total Enrollment"}
                      </div>
                      <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                        {university.officialStats.totalStudents.toLocaleString()}
                      </div>
                    </div>
                  )}
                  {university.officialStats.tuitionAnnualKrw != null && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                      <div className="text-[11px] font-bold text-stone-500">
                        {isKo ? "연간 평균 등록금" : "Annual Tuition"}
                      </div>
                      <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                        {isKo
                          ? `연 ${university.officialStats.tuitionAnnualKrw.toLocaleString()}만원`
                          : `${university.officialStats.tuitionAnnualKrw.toLocaleString()}0k KRW`}
                      </div>
                    </div>
                  )}
                  {university.officialStats.scholarshipPerStudentKrw != null && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                      <div className="text-[11px] font-bold text-amber-800">
                        {isKo ? "1인당 연 장학금" : "Avg Scholarship"}
                      </div>
                      <div className="text-lg font-black tabular text-amber-950 mt-0.5">
                        {isKo
                          ? `연 ${university.officialStats.scholarshipPerStudentKrw.toLocaleString()}만원`
                          : `${university.officialStats.scholarshipPerStudentKrw.toLocaleString()}0k KRW`}
                      </div>
                    </div>
                  )}
                  {university.officialStats.employmentRate != null && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                      <div className="text-[11px] font-bold text-emerald-700">
                        {isKo ? "졸업생 취업률" : "Graduate Employment"}
                      </div>
                      <div className="text-lg font-black tabular text-emerald-900 mt-0.5">
                        {university.officialStats.employmentRate}%
                      </div>
                    </div>
                  )}
                  {university.officialStats.dormRate != null && university.officialStats.dormRate > 0 && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                      <div className="text-[11px] font-bold text-stone-500">
                        {isKo ? "기숙사 수용률" : "Dormitory Capacity"}
                      </div>
                      <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                        {university.officialStats.dormRate}%
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

          <SchoolRawDbPanel
            schoolSlug={university.slug}
            schoolName={displayName}
            schoolShortName={university.shortName}
            schoolColor={university.color}
            initialRows={15}
            onCountLoaded={(cnt) => setSchoolRawCount(cnt)}
          />

          {comparisons.length > 0 && (
            <section className="nb-box bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-black flex items-center gap-2">
                  <BarChart3 className="w-4 h-4" />
                  <span>
                    {isKo
                      ? `${displayName} 주요 동시합격 VS (${comparisons.length})`
                      : `${displayName} Top Cross-Admit VS (${comparisons.length})`}
                  </span>
                </h2>
                <Link
                  href={`/raw?school=${encodeURIComponent(university.slug)}`}
                  className="text-xs font-bold text-stone-600 hover:underline"
                >
                  {isKo ? "로우 데이터에서 보기 →" : "Open in Raw DB →"}
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {comparisons.slice(0, 9).map((c) => {
                  const href =
                    c.slug1 && c.slug2
                      ? `/vs/${encodeURIComponent(c.slug1)}-vs-${encodeURIComponent(c.slug2)}`
                      : `/crossadmit/${c.id}`;
                  return (
                    <Link
                      key={c.id}
                      href={href}
                      className="rounded-xl border border-stone-200 hover:border-[#18181B] bg-[#FAFAF9] p-3.5 space-y-2 transition block"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-black">
                        <span className="truncate">{formatCompLabel(c)}</span>
                        <span className="text-[11px] font-bold text-stone-400 tabular shrink-0">
                          n={c.totalAdmitted}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full overflow-hidden flex border border-[#18181B]">
                        <div style={{ width: `${c.percentage1}%`, backgroundColor: c.color1 }} />
                        <div style={{ width: `${c.percentage2}%`, backgroundColor: c.color2 }} />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-black tabular">
                        <span>{c.percentage1.toFixed(1)}%</span>
                        <span>{c.percentage2.toFixed(1)}%</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 1 (DEFAULT) & TAB 3 (MEDIA): CLEAN 2-COLUMN LAYOUT WITH ULTRA-SLIM 2-CARD SIDEBAR */}
      {activeTab !== "db" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-3.5">
            {/* TAB 1: CLEAN ANONYMOUS BULLETIN BOARD (ZERO OLD NOTICES!) */}
            {activeTab === "free" && (
              <>
                <div className="nb-box bg-white p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {boardFilterKeys.map((key) => {
                      const active = boardFilter === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setBoardFilter(key)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold whitespace-nowrap cursor-pointer transition inline-flex items-center gap-1 ${
                            active
                              ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                              : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                          }`}
                        >
                          {key === "hot" && <Flame className="w-3 h-3 text-amber-500" />}
                          <span>{pick4(BOARD_LABELS[key], lang)}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowWriteForm((v) => !v)}
                    className="nb-btn bg-[#18181B] text-[#FDE047] px-3.5 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <PenSquare className="w-3.5 h-3.5" />
                    <span>{showWriteForm ? (isKo ? "닫기" : "Close") : isKo ? "익명 글쓰기" : "New Post"}</span>
                  </button>
                </div>

                {boardNotice && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900">
                    {boardNotice}
                  </div>
                )}

                {showWriteForm && (
                  <form onSubmit={handlePublishPost} className="nb-box bg-white p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                      <span className="font-bold text-stone-800">
                        {isKo
                          ? `${displayName} 익명 게시판 글쓰기 (통합 커뮤니티 동시 노출)`
                          : `Post to ${displayName} & Global Community (No Login)`}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={cBoard}
                        onChange={(e) => setCBoard(e.target.value as CommunityBoardKey)}
                        className="rounded-lg border border-stone-300 bg-[#FAFAF9] px-2.5 py-1.5 text-xs font-bold"
                      >
                        {(["free", "exchange", "vs", "specs", "life", "career", "parent"] as CommunityBoardKey[]).map((k) => (
                          <option key={k} value={k}>
                            {pick4(BOARD_LABELS[k], lang)}
                          </option>
                        ))}
                      </select>
                      {(["anon", "student", "admit", "applicant", "parent", "alumni"] as AuthorRoleKey[]).map(
                        (r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setCRole(r)}
                            className={`rounded-md border px-2 py-1 text-[11px] font-bold cursor-pointer ${
                              cRole === r
                                ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                                : "bg-stone-50 text-stone-600 border-stone-200"
                            }`}
                          >
                            {pick4(ROLE_LABELS[r], lang)}
                          </button>
                        )
                      )}
                    </div>

                    <CommunityFlairPicker isKo={isKo} compact onChange={setCFlair} />

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={guestNick}
                        onChange={(e) => updateGuestNick(e.target.value)}
                        maxLength={20}
                        placeholder={isKo ? "닉네임 (비우면 익명)" : "Nickname (optional)"}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium"
                      />
                      <input
                        type="password"
                        value={guestPass}
                        onChange={(e) => setGuestPass(e.target.value)}
                        maxLength={12}
                        placeholder={isKo ? "삭제 비밀번호 4자 (선택)" : "Delete PIN (optional)"}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium"
                      />
                    </div>

                    <input
                      type="text"
                      value={newPostTitle}
                      onChange={(e) => setNewPostTitle(e.target.value)}
                      maxLength={140}
                      placeholder={isKo ? "제목을 입력하세요" : "Post title"}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-bold"
                    />
                    <textarea
                      value={newPostContent}
                      onChange={(e) => setNewPostContent(e.target.value)}
                      rows={3}
                      placeholder={
                        isKo
                          ? `${displayName}에 대해 궁금한 점이나 이야기를 자유롭게 적어보세요.`
                          : `Ask about ${displayName} admissions, dorms, majors, or student life...`
                      }
                      className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium resize-y"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCShowPoll((v) => !v)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                          cShowPoll ? "bg-[#18181B] text-[#FDE047] border-[#18181B]" : "bg-stone-50 text-stone-700 border-stone-200"
                        }`}
                      >
                        {isKo ? "+ 투표 붙이기" : "+ Add Poll"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCShowSpec((v) => !v)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                          cShowSpec ? "bg-[#18181B] text-[#FDE047] border-[#18181B]" : "bg-stone-50 text-stone-700 border-stone-200"
                        }`}
                      >
                        {isKo ? "+ 스펙 한 줄" : "+ Add Stats"}
                      </button>
                    </div>

                    {cShowSpec && (
                      <input
                        type="text"
                        value={cSpecSummary}
                        onChange={(e) => setCSpecSummary(e.target.value)}
                        placeholder={isKo ? "예: 내신 1.5 / 수능 96%" : "e.g. GPA 3.9 / SAT 1530"}
                        className="w-full rounded-lg border border-stone-300 bg-[#FAFAF9] px-3 py-1.5 text-xs font-mono"
                      />
                    )}

                    {cShowPoll && (
                      <div className="rounded-lg border border-stone-200 bg-[#FAFAF9] p-3 space-y-1.5">
                        {cPollOpts.map((opt, idx) => (
                          <input
                            key={idx}
                            type="text"
                            value={opt}
                            onChange={(e) =>
                              setCPollOpts((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                            }
                            placeholder={isKo ? `투표 선택지 ${idx + 1}` : `Option ${idx + 1}`}
                            className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        ))}
                        {cPollOpts.length < 4 && (
                          <button
                            type="button"
                            onClick={() => setCPollOpts((prev) => [...prev, ""])}
                            className="text-xs font-bold text-stone-600 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{isKo ? "선택지 추가" : "Add option"}</span>
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submitting || !newPostTitle.trim()}
                        className="nb-btn bg-[#18181B] text-[#FDE047] disabled:opacity-50 px-5 py-2 text-xs font-black cursor-pointer"
                      >
                        {submitting ? (isKo ? "등록 중..." : "Posting...") : isKo ? "등록하기" : "Publish"}
                      </button>
                    </div>
                  </form>
                )}

                {/* Clean Bulletin Board Post Rows (Every post has its own SEO /lounge/[id] page!) */}
                <div className="nb-box bg-white overflow-hidden">
                  {postsLoading && posts.length === 0 ? (
                    <div className="p-8 text-center text-xs font-bold text-stone-500">
                      {isKo ? "게시글 불러오는 중..." : "Loading board..."}
                    </div>
                  ) : posts.length === 0 ? (
                    <div className="p-8 sm:p-10 text-center space-y-4">
                      <div className="space-y-1">
                        <p className="text-sm font-black text-stone-700">
                          {isKo
                            ? `${displayName}에 대해 재학생·합격생에게 익명으로 물어보세요`
                            : `Ask current students & admits about ${displayName} anonymously`}
                        </p>
                        <p className="text-xs text-stone-500">
                          {isKo
                            ? "로그인 없이 바로 질문을 남기고 재학생·선배의 답변을 받아보세요."
                            : "Ask freely with no login — students & admits can reply right away."}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {starterPrompts.map((sp) => (
                          <button
                            key={sp.label}
                            type="button"
                            onClick={() => {
                              setCBoard(sp.board);
                              setNewPostTitle(sp.title);
                              setShowWriteForm(true);
                            }}
                            className="rounded-xl border border-stone-300 bg-[#FAFAF9] hover:border-[#18181B] px-3 py-1.5 text-xs font-bold text-stone-700 cursor-pointer transition ca-chip-hover"
                          >
                            {sp.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowWriteForm(true)}
                        className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black cursor-pointer"
                      >
                        {isKo ? "첫 번째 질문·이야기 남기기" : "Start the first thread"}
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`divide-y divide-stone-100 transition-opacity duration-150 ${
                        postsLoading ? "opacity-55 pointer-events-none" : "opacity-100"
                      }`}
                    >
                      {posts.map((p) => (
                        <Link
                          key={p.id}
                          href={`/lounge/${encodeURIComponent(p.id)}`}
                          className="block px-4 py-3.5 ca-board-row group"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] mb-1">
                            <span className="rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 font-bold text-stone-600">
                              {pick4(BOARD_LABELS[p.board] || BOARD_LABELS.free, lang)}
                            </span>
                            {p.poll && (
                              <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 font-bold text-amber-800">
                                {isKo ? "투표" : "Poll"}
                              </span>
                            )}
                            {p.specSummary && (
                              <span className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 font-mono font-bold text-sky-800 max-w-[180px] truncate">
                                {p.specSummary}
                              </span>
                            )}
                          </div>
                          <div className="text-sm sm:text-[15px] font-bold text-[#111111] group-hover:underline leading-snug break-words">
                            {p.title}
                            {p.comments.length > 0 && (
                              <span className="ml-1.5 text-xs font-black text-rose-600 tabular">
                                [{p.comments.length}]
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-500 mt-1 tabular">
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
                              <span>({pick4(ROLE_LABELS[p.authorRole], lang)})</span>
                            )}
                            <span>·</span>
                            <span>{formatShortDate(p.createdAt, lang)}</span>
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
                </div>
              </>
            )}

            {/* TAB 3: CAMPUS PHOTOS & YOUTUBE (COMBINED, BROKEN-IMAGE SAFE) */}
            {activeTab === "media" && (
              <div className="space-y-4">
                {galleryPhotos.length > 0 && (
                  <section className="nb-box bg-white p-4 space-y-3">
                    <h2 className="text-sm font-black text-[#111111] flex items-center gap-1.5">
                      <Camera className="w-4 h-4" />
                      <span>{isKo ? "캠퍼스 사진" : "Campus Photos"} ({galleryPhotos.length})</span>
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {galleryPhotos.map((photo, idx) => (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => setLightboxIdx(idx)}
                          className="relative aspect-[16/10] rounded-xl overflow-hidden border border-stone-200 hover:border-[#18181B] bg-stone-900 cursor-pointer group"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photo.imageUrl}
                            alt={photo.title}
                            loading="lazy"
                            onError={() => setBrokenPhotoIds((prev) => ({ ...prev, [photo.id]: true }))}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {youtubeVideos.length > 0 && (
                  <section className="nb-box bg-white p-4 space-y-3">
                    <h2 className="text-sm font-black text-[#111111] flex items-center gap-1.5">
                      <PlaySquare className="w-4 h-4" />
                      <span>YouTube ({youtubeVideos.length})</span>
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {youtubeVideos.slice(0, 8).map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setActiveVideo(v)}
                          className="text-left rounded-xl border border-stone-200 hover:border-[#18181B] overflow-hidden bg-[#FAFAF9] cursor-pointer group transition"
                        >
                          <div className="relative aspect-video bg-stone-900 flex items-center justify-center">
                            {v.youtubeId ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={`https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`}
                                alt={v.title}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full" style={{ background: v.bg }} />
                            )}
                            <span className="absolute rounded-full bg-black/70 text-white p-2.5 group-hover:bg-[#FDE047] group-hover:text-[#111111] transition">
                              <Play className="w-4 h-4 fill-current" />
                            </span>
                          </div>
                          <div className="p-3 space-y-0.5">
                            <div className="text-xs font-bold text-[#111111] line-clamp-2 leading-snug">
                              {v.title}
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {v.channel} · {v.duration}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>

          {/* ULTRA-SLIM RIGHT SIDEBAR (ONLY 2 CLEAN CARDS) */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Card 1: Top Cross-Admit VS Matchups (100% Localized) */}
            {comparisons.length > 0 && (
              <div className="nb-box bg-white p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-[#111111]">
                    {pickLang(lang, {
                      ko: "주요 복수합격 VS",
                      en: "Top Cross-Admit VS",
                      ja: "主要W合格VS",
                      zh: "热门双录取 VS",
                    })}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("db")}
                    className="text-[11px] font-bold text-stone-500 hover:text-[#111111] underline cursor-pointer"
                  >
                    {isKo ? `전체 ${comparisons.length}개` : `All ${comparisons.length}`}
                  </button>
                </div>
                <div className="space-y-2">
                  {comparisons.slice(0, 5).map((c) => {
                    const href =
                      c.slug1 && c.slug2
                        ? `/vs/${encodeURIComponent(c.slug1)}-vs-${encodeURIComponent(c.slug2)}`
                        : `/crossadmit/${c.id}`;
                    return (
                      <Link
                        key={c.id}
                        href={href}
                        className="block rounded-lg border border-stone-200 hover:border-[#18181B] bg-[#FAFAF9] p-2.5 space-y-1.5 transition"
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold gap-1">
                          <span className="truncate text-[#111111]">{formatCompLabel(c)}</span>
                          <span className="text-stone-400 tabular shrink-0">n={c.totalAdmitted}</span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden flex bg-stone-200">
                          <div style={{ width: `${c.percentage1}%`, backgroundColor: c.color1 }} />
                          <div style={{ width: `${c.percentage2}%`, backgroundColor: c.color2 }} />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Card 2: Connecting 1:1 Department Seniors */}
            <div className="nb-box bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-black text-[#111111] inline-flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5 text-amber-600" />
                  <span>
                    {isKo
                      ? `학과 선배 커넥팅${initialMentorCount > 0 ? ` (${initialMentorCount}명)` : ""}`
                      : `1:1 Senior Connect${initialMentorCount > 0 ? ` (${initialMentorCount})` : ""}`}
                  </span>
                </h3>
                {initialMentorCount > 0 && (
                  <Link
                    href={`/connect?school=${encodeURIComponent(university.slug)}`}
                    className="text-[11px] font-bold text-stone-500 hover:text-[#111111] underline"
                  >
                    {isKo ? "전체 보기 →" : "View all →"}
                  </Link>
                )}
              </div>

              {initialMentors.length > 0 ? (
                <div className="space-y-2">
                  {initialMentors.map((m) => (
                    <Link
                      key={m.id}
                      href={`/connect/${encodeURIComponent(m.id)}`}
                      className="ca-board-row block rounded-lg border border-stone-200 hover:border-[#18181B] bg-[#FAFAF9] p-2.5 space-y-1 transition"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-black text-[#111111] truncate inline-flex items-center gap-1">
                          <span>{m.primarySchool.major || (isKo ? "재학생·졸업생" : "Student/Alumni")}</span>
                          {m.verifiedSchool && (
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                          )}
                        </span>
                        <span className="text-[10.5px] font-bold text-stone-500 shrink-0">
                          {m.nickname}
                        </span>
                      </div>
                      {(m.greeting || m.intro) && (
                        <p className="text-[11px] text-stone-600 line-clamp-1">
                          {m.greeting || m.intro}
                        </p>
                      )}
                    </Link>
                  ))}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Link
                      href={`/connect?school=${encodeURIComponent(university.slug)}`}
                      className="text-[11px] font-black text-[#111111] hover:underline"
                    >
                      {isKo ? "선배에게 1:1 질문하기 →" : "Ask a senior 1:1 →"}
                    </Link>
                    <Link
                      href={`/connect/apply?school=${encodeURIComponent(university.slug)}`}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-500 hover:text-[#111111]"
                    >
                      <UserPlus className="w-3 h-3" />
                      <span>{isKo ? "선배 등록" : "Join"}</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-stone-600 leading-relaxed">
                    {isKo
                      ? `${displayName} 재학생·졸업생이라면 30초 선배 등록하고 후배 질문에 답해 보세요 (전체 DB 30일 무료).`
                      : `Current student or alum at ${displayName}? Register in 30s to answer 1:1 questions (30-day Raw DB unlock).`}
                  </p>
                  <Link
                    href={`/connect/apply?school=${encodeURIComponent(university.slug)}`}
                    className="w-full rounded-lg border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] py-2 text-xs font-black inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{isKo ? `${displayName} 첫 선배 등록하기` : "Be First Senior Mentor"}</span>
                  </Link>
                </div>
              )}
            </div>

            {/* Card 3: Admissions DB Jump */}
            <div className="nb-box bg-[#18181B] text-white p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-black">
                <span className="text-[#FDE047] inline-flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" />
                  <span>{isKo ? "실측 합격 · 복수합격 DB" : "Verified Admissions DB"}</span>
                </span>
                <span className="tabular font-mono">{rawTotalCount.toLocaleString()}</span>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                {isKo
                  ? `${displayName} 최종 등록·동시합격·불합격 실측 스펙과 후기를 바로 확인하세요.`
                  : `Browse real admitted, waitlisted, and rejected profiles for ${displayName}.`}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("db")}
                className="w-full rounded-lg bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] py-2 text-xs font-black cursor-pointer"
              >
                {isKo ? "합격 DB · VS 전체 보기 →" : "Open Admissions & VS DB →"}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxIdx !== null && galleryPhotos[lightboxIdx] && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <div className="max-w-4xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-white">
              <span className="text-xs font-bold">
                {displayName} · {lightboxIdx + 1} / {galleryPhotos.length}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="rounded-lg bg-white/15 p-1.5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative rounded-xl overflow-hidden bg-black flex items-center justify-center max-h-[75vh]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={galleryPhotos[lightboxIdx].imageUrl}
                alt={galleryPhotos[lightboxIdx].title}
                className="max-h-[75vh] w-auto max-w-full object-contain"
              />
              {galleryPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((lightboxIdx - 1 + galleryPhotos.length) % galleryPhotos.length)
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/70 text-white p-2 cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % galleryPhotos.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/70 text-white p-2 cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Video Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="nb-box bg-white max-w-2xl w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-black">{activeVideo.title}</h3>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="rounded-lg border border-stone-200 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {activeVideo.youtubeId && (
              <div className="aspect-video w-full rounded-xl overflow-hidden bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${encodeURIComponent(activeVideo.youtubeId)}?autoplay=1`}
                  title={activeVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export default function UniversityLoungeClient(props: UniversityLoungeClientProps) {
  return (
    <Suspense
      fallback={
        <main className="max-w-6xl mx-auto px-4 py-12">
          <div className="nb-box bg-white p-10 text-center text-sm font-black text-stone-600">
            Loading...
          </div>
        </main>
      }
    >
      <UniversityLoungeDetailInner {...props} />
    </Suspense>
  );
}
