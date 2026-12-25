"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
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
  Home,
  Briefcase,
  X,
  FilePlus2,
  BarChart3,
  Target,
  PlaySquare,
  Globe2,
  Maximize2,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { usePageEffectiveLang } from "@/components/usePageEffectiveLang";
import { pickText, formatUniversityName } from "@/lib/i18n";
import { pickLang } from "@/lib/siteTranslations";
import { getUi12, fmt12 } from "@/lib/locales12";
import UniversityEmblem from "@/components/UniversityEmblem";
import SchoolRawDbPanel from "@/components/SchoolRawDbPanel";
import type { Lang, UniversityProfile, AdmissionRecord, UniversityVideo, UniversityPhoto } from "@/lib/types";
import type { ComputedComparison } from "@/lib/dataStore";

type TabKey = "free" | "gallery" | "db" | "youtube" | "life" | "career";

export interface UniversityLoungeClientProps {
  slug?: string;
  initialUniversity?: UniversityProfile | null;
  initialComparisons?: ComputedComparison[];
  initialAdmissions?: AdmissionRecord[];
  initialRawCount?: number | null;
  ssrLang?: Lang;
}

function UniversityLoungeDetailInner({
  slug: propSlug,
  initialUniversity = null,
  initialComparisons = [],
  initialAdmissions = [],
  initialRawCount = null,
  ssrLang,
}: UniversityLoungeClientProps) {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = propSlug || String(params.slug || "snu");
  const { t } = useApp();
  const lang = usePageEffectiveLang(ssrLang);
  const ui = getUi12(lang);

  const initialTabParam = searchParams.get("tab");
  const resolveInitialTab = (): TabKey => {
    if (initialTabParam === "media" || initialTabParam === "gallery") return "gallery";
    if (initialTabParam === "notices") return "free";
    if (
      initialTabParam === "free" ||
      initialTabParam === "db" ||
      initialTabParam === "youtube" ||
      initialTabParam === "life" ||
      initialTabParam === "career"
    ) {
      return initialTabParam;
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

  // Zero-login guest identity (persisted in localStorage)
  const isEnUI = lang !== "ko";
  const [guestNick, setGuestNick] = useState("");
  const [guestPass, setGuestPass] = useState("");
  const [showWriteForm, setShowWriteForm] = useState(false);
  const [freeFilter, setFreeFilter] = useState<string>(
    initialTabParam === "notices" ? "NOTICE" : "ALL"
  );
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [expandedNoticeId, setExpandedNoticeId] = useState<string | null>(null);
  const [showAllNotices, setShowAllNotices] = useState(false);
  const [showAllMajors, setShowAllMajors] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [boardNotice, setBoardNotice] = useState<string | null>(null);

  // Lightbox Gallery Viewer state
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  // Form states
  const [newPostTitle, setNewPostTitle] = useState("");
  const [newPostContent, setNewPostContent] = useState("");
  const [newPostTag, setNewPostTag] = useState("일반");
  const [newPhotoTitle, setNewPhotoTitle] = useState("");
  const [newPhotoUrl, setNewPhotoUrl] = useState("");
  const [newYoutubeUrl, setNewYoutubeUrl] = useState("");
  const [newYoutubeTitle, setNewYoutubeTitle] = useState("");
  const [newQuestion, setNewQuestion] = useState("");
  const [newCareerTitle, setNewCareerTitle] = useState("");
  const [liveYoutube, setLiveYoutube] = useState<UniversityVideo[] | null>(null);
  const [youtubeLoading, setYoutubeLoading] = useState(false);
  const [activeVideo, setActiveVideo] = useState<UniversityVideo | null>(null);
  const [coverImgErr, setCoverImgErr] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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

  const loadData = async () => {
    try {
      const res = await fetch(`/api/universities/${encodeURIComponent(slug)}`);
      const json = await res.json();
      if (json.success) {
        setUniversity(json.university);
        setComparisons(json.comparisons || []);
        setAdmissions(json.admissions || []);
      } else {
        setUniversity(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadYoutubeVideos = async (targetSlug: string) => {
    setYoutubeLoading(true);
    try {
      const res = await fetch(`/api/universities/${encodeURIComponent(targetSlug)}/youtube`);
      const json = await res.json();
      if (json.success && Array.isArray(json.videos)) {
        setLiveYoutube(json.videos);
      }
    } catch {
      // non-fatal
    } finally {
      setYoutubeLoading(false);
    }
  };

  useEffect(() => {
    if (!initialUniversity || initialUniversity.slug !== slug) {
      setLoading(true);
      setSchoolRawCount(null);
    }
    setLiveYoutube(null);
    setExpandedPostId(null);
    setExpandedNoticeId(null);
    setShowAllNotices(false);
    setShowAllMajors(false);
    loadData();
    loadYoutubeVideos(slug);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const submitBoardItem = async (payload: Record<string, unknown>) => {
    if (!university) return false;
    setSubmitting(true);
    setBoardNotice(null);
    try {
      const res = await fetch(`/api/universities/${encodeURIComponent(university.slug)}/posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user: guestNick.trim() || "ㅇㅇ",
          ...payload,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setBoardNotice(
          json.error ||
            pickLang(lang, {
              ko: "요청 처리에 실패했습니다.",
              en: "Failed to submit request.",
              ja: "送信に失敗しました。",
              zh: "提交失败，请重试。",
            })
        );
        return false;
      }
      // Reload fresh merged state (including Supabase live posts)
      await loadData();
      if (payload.board === "youtube") {
        await loadYoutubeVideos(university.slug);
      }
      return true;
    } finally {
      setSubmitting(false);
    }
  };

  // Build unified deduplicated real-photo gallery list (safe before conditional returns)
  const galleryPhotos: UniversityPhoto[] = (() => {
    if (!university) return [];
    const list: UniversityPhoto[] = [];
    const seen = new Set<string>();
    for (const g of university.gallery || []) {
      if (g.imageUrl) {
        if (seen.has(g.imageUrl)) continue;
        seen.add(g.imageUrl);
      }
      list.push(g);
    }
    if (university.coverPhotoUrl && !seen.has(university.coverPhotoUrl)) {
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
      else if (e.key === "ArrowRight") {
        setLightboxIdx((idx) => (idx === null ? null : (idx + 1) % galleryPhotos.length));
      } else if (e.key === "ArrowLeft") {
        setLightboxIdx((idx) =>
          idx === null ? null : (idx - 1 + galleryPhotos.length) % galleryPhotos.length
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIdx, galleryPhotos.length]);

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
          <h1 className="text-xl font-black">
            {ui.lounge.notFound}
          </h1>
          <Link href="/lounge" className="nb-btn inline-block bg-[#FDE047] px-5 py-2.5 text-xs font-black">
            ← {ui.lounge.allBoards}
          </Link>
        </div>
      </main>
    );
  }

  const displayName = formatUniversityName(university.name, lang, university.countryCode);
  const isIntlSchool = university.countryCode !== "KR";
  const defaultNick = isEnUI || isIntlSchool ? "Anon" : "ㅇㅇ";
  const effectiveNick = guestNick.trim() || defaultNick;
  const rawTotalCount = schoolRawCount ?? admissions.length;
  const youtubeVideos = liveYoutube && liveYoutube.length > 0 ? liveYoutube : university.youtube;
  const realPhotos = galleryPhotos.filter((g) => Boolean(g.imageUrl));

  const tabs: Array<{ key: TabKey; label: string; icon: typeof Database; count: number }> = [
    { key: "free", label: ui.lounge.tabBoard, icon: MessageSquare, count: university.freePosts.length + university.notices.length },
    { key: "gallery", label: ui.lounge.tabGallery, icon: Camera, count: galleryPhotos.length },
    { key: "db", label: ui.lounge.tabDb, icon: Database, count: rawTotalCount },
    { key: "youtube", label: ui.lounge.tabYoutube, icon: PlaySquare, count: youtubeVideos.length },
    { key: "life", label: ui.lounge.tabLife, icon: Home, count: university.lifeQA.length },
    { key: "career", label: ui.lounge.tabCareer, icon: Briefcase, count: university.careerPosts.length },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 py-4 sm:py-5 space-y-4">
      {/* Compact Top Utility Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Link
            href="/lounge"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-3 py-1.5 font-black text-[#111111]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{ui.lounge.allBoards}</span>
          </Link>
          <Link
            href="/map"
            className="rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-3 py-1.5 font-bold text-stone-700"
          >
            {ui.lounge.worldMap}
          </Link>
        </div>

        <a
          href={university.website}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-3 py-1.5 font-bold text-stone-700"
        >
          <span>{ui.lounge.officialSite}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Compact Board-First University Header + Attached Tab Bar */}
      <section className="nb-box bg-white overflow-hidden">
        {/* Clickable Campus Photo Hero Strip -> Opens Fullscreen Lightbox Gallery */}
        {university.coverPhotoUrl && !coverImgErr ? (
          <div
            onClick={() => setLightboxIdx(0)}
            className="relative h-28 sm:h-36 w-full overflow-hidden border-b-2 border-[#18181B] bg-stone-900 cursor-pointer group"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={university.coverPhotoUrl}
              alt={`${university.name.en} campus`}
              onError={() => setCoverImgErr(true)}
              className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <div className="absolute bottom-2.5 left-4 right-4 flex items-center justify-between gap-2 text-xs font-bold text-white">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-black/65 backdrop-blur-sm border border-white/20 px-2.5 py-1">
                <MapPin className="w-3.5 h-3.5 text-[#FDE047]" />
                <span>
                  {university.city}, {university.country}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-black/70 group-hover:bg-[#FDE047] group-hover:text-[#111111] backdrop-blur-sm border border-white/25 px-2.5 py-1 text-[11px] font-black transition">
                <Camera className="w-3.5 h-3.5" />
                <span>
                  {ui.lounge.campusGallery} ({galleryPhotos.length})
                </span>
              </span>
            </div>
          </div>
        ) : (
          <div className="h-2 w-full" style={{ backgroundColor: university.color }} />
        )}

        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <UniversityEmblem
              shortName={university.shortName}
              color={university.color}
              logoUrl={university.logoUrl}
              countryCode={university.countryCode}
              size="lg"
            />

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md bg-[#FDE047] border border-[#18181B] px-2 py-0.5 text-[11px] font-black text-[#111111]">
                  {university.region === "KR" ? "Study in Korea" : university.country}
                </span>
                {isIntlSchool && (
                  <span className="rounded-md bg-emerald-50 border border-emerald-300 px-2 py-0.5 text-[11px] font-black text-emerald-900 inline-flex items-center gap-1">
                    <Globe2 className="w-3 h-3" />
                    <span>{ui.lounge.globalBoardBadge}</span>
                  </span>
                )}
                {university.studyInKorea?.englishTrack && (
                  <span className="rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                    English Track
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#111111] truncate">
                {displayName}
              </h1>

              <div className="text-xs font-semibold text-stone-500 flex items-center gap-1.5 flex-wrap">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {university.name.en} · {university.city}, {university.country}
                </span>
              </div>
            </div>
          </div>

          {/* Right Compact Metrics + Primary Register CTA */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] px-3 py-1.5 text-center min-w-[84px]">
              <div className="text-[10px] font-bold text-stone-500">
                {ui.lounge.admissionsDb}
              </div>
              <div className="text-base font-black tabular text-[#111111]">
                {rawTotalCount.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] px-3 py-1.5 text-center min-w-[84px]">
              <div className="text-[10px] font-bold text-stone-500">
                {ui.lounge.yieldRate}
              </div>
              <div className="text-base font-black tabular text-[#111111]">{university.yieldRate}%</div>
            </div>
            <Link
              href={`/crossadmit/register?left=${encodeURIComponent(university.slug)}`}
              className="nb-btn bg-[#A3E635] text-[#111111] px-3.5 py-2.5 text-xs font-black inline-flex items-center gap-1.5"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>{ui.lounge.submitResult}</span>
            </Link>
          </div>
        </div>

        {/* ONE Clean Single-Row Tab Bar */}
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

      {/* TAB 1: 합격 DB · VS (Full-Width Clean View!) */}
      {activeTab === "db" && (
        <div className="space-y-5">
          {/* Official Government / Public Disclosure Stats Card (대학알리미 2026 / U.S. IPEDS / Global Official Registry) */}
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
                      {university.officialStats.competitionRate != null
                        ? isEnUI
                          ? `${displayName} Official Admissions Overview (MOE Korea ${university.officialStats.year ?? 2026})`
                          : `${displayName} 공식 입시 현황 (교육부 대학알리미 ${university.officialStats.year ?? 2026} 공시)`
                        : university.officialStats.acceptanceRate != null
                        ? `${displayName} Official Admissions Stats (${university.region === "US" ? "U.S. IPEDS" : "Official Disclosure"} ${university.officialStats.year ?? ""})`
                        : `${displayName} Official University Profile (${university.country} ${university.officialStats.year ?? ""})`}
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold text-stone-500">
                    {isEnUI ? "Source: " : "출처: "}
                    {university.officialStats.source ||
                      (isEnUI ? "Official Public Registry" : "정부·공공데이터 공식 공시")}
                  </span>
                </div>

                {university.officialStats.competitionRate != null ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                      <div className="text-[11px] font-bold text-stone-500">
                        {isEnUI ? "Freshman Competition Ratio" : "신입생 평균 경쟁률"}
                      </div>
                      <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                        {university.officialStats.competitionRate}:1
                      </div>
                      {university.officialStats.fillRate != null && (
                        <div className="text-[11px] font-bold text-emerald-700 mt-0.5">
                          {isEnUI
                            ? `Fill Rate ${university.officialStats.fillRate}%`
                            : `정원내 충원율 ${university.officialStats.fillRate}%`}
                        </div>
                      )}
                    </div>

                    {university.officialStats.applied != null &&
                      university.officialStats.enrolled != null && (
                        <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                          <div className="text-[11px] font-bold text-stone-500">
                            {isEnUI ? "Applicants / Enrolled" : "신입생 지원 / 입학"}
                          </div>
                          <div className="text-base sm:text-lg font-black tabular text-[#111111] mt-0.5">
                            {university.officialStats.applied.toLocaleString()}
                            {isEnUI ? "" : "명"}
                          </div>
                          <div className="text-[11px] font-bold text-stone-600 mt-0.5">
                            {isEnUI
                              ? `Enrolled ${university.officialStats.enrolled.toLocaleString()}`
                              : `최종 입학 ${university.officialStats.enrolled.toLocaleString()}명`}
                          </div>
                        </div>
                      )}

                    {university.officialStats.susiRatio != null &&
                      university.officialStats.jeongsiRatio != null && (
                        <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                          <div className="text-[11px] font-bold text-stone-500">
                            {isEnUI ? "Early (Susi) / Regular (CSAT)" : "수시 / 정시 비중"}
                          </div>
                          <div className="text-base sm:text-lg font-black tabular text-[#111111] mt-0.5">
                            {university.officialStats.susiRatio}% / {university.officialStats.jeongsiRatio}%
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden flex mt-1.5">
                            <div
                              style={{ width: `${university.officialStats.susiRatio}%` }}
                              className="bg-[#18181B]"
                            />
                            <div
                              style={{ width: `${university.officialStats.jeongsiRatio}%` }}
                              className="bg-amber-400"
                            />
                          </div>
                        </div>
                      )}

                    {(university.officialStats.hakjongRatio != null ||
                      university.officialStats.gyogwaRatio != null ||
                      university.officialStats.suneungRatio != null) && (
                      <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                        <div className="text-[11px] font-bold text-stone-500">
                          {isEnUI ? "Admissions Track Split" : "주요 전형별 비율"}
                        </div>
                        <div className="text-xs font-black text-[#111111] mt-1 space-y-0.5 tabular">
                          {university.officialStats.hakjongRatio != null && (
                            <div>{isEnUI ? `Holistic ${university.officialStats.hakjongRatio}%` : `학종 ${university.officialStats.hakjongRatio}%`}</div>
                          )}
                          {university.officialStats.gyogwaRatio != null && (
                            <div>{isEnUI ? `GPA ${university.officialStats.gyogwaRatio}%` : `교과 ${university.officialStats.gyogwaRatio}%`}</div>
                          )}
                          {university.officialStats.suneungRatio != null && (
                            <div>{isEnUI ? `CSAT ${university.officialStats.suneungRatio}%` : `수능 ${university.officialStats.suneungRatio}%`}</div>
                          )}
                        </div>
                      </div>
                    )}

                    {university.officialStats.totalStudents != null && (
                      <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                        <div className="text-[11px] font-bold text-stone-500">
                          {isEnUI ? "Total Enrollment" : "전체 재학생 수"}
                        </div>
                        <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                          {university.officialStats.totalStudents.toLocaleString()}
                          {isEnUI ? "" : "명"}
                        </div>
                        <div className="text-[11px] font-semibold text-stone-500 mt-0.5">
                          {university.type} · {university.city}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {university.officialStats.acceptanceRate != null && (
                      <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                        <div className="text-[11px] font-bold text-stone-500">Official Acceptance Rate</div>
                        <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                          {university.officialStats.acceptanceRate}%
                        </div>
                      </div>
                    )}
                    {university.officialStats.officialYieldRate != null && (
                      <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                        <div className="text-[11px] font-bold text-stone-500">Official Yield Rate</div>
                        <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                          {university.officialStats.officialYieldRate}%
                        </div>
                      </div>
                    )}
                    {university.officialStats.applied != null && (
                      <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                        <div className="text-[11px] font-bold text-stone-500">Total Applicants</div>
                        <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                          {university.officialStats.applied.toLocaleString()}
                        </div>
                      </div>
                    )}
                    {university.officialStats.admitted != null &&
                      university.officialStats.enrolled != null && (
                        <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                          <div className="text-[11px] font-bold text-stone-500">Admitted / Enrolled</div>
                          <div className="text-base sm:text-lg font-black tabular text-[#111111] mt-0.5">
                            {university.officialStats.admitted.toLocaleString()} /{" "}
                            {university.officialStats.enrolled.toLocaleString()}
                          </div>
                        </div>
                      )}
                    {university.officialStats.totalStudents != null && (
                      <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                        <div className="text-[11px] font-bold text-stone-500">
                          {isEnUI ? "Total Enrollment" : "전체 재학생 수"}
                        </div>
                        <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                          {university.officialStats.totalStudents.toLocaleString()}
                        </div>
                      </div>
                    )}
                    {university.officialStats.acceptanceRate == null && (
                      <>
                        <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                          <div className="text-[11px] font-bold text-stone-500">
                            {isEnUI ? "CrossAdmit Score" : "크로스어드밋 스코어"}
                          </div>
                          <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                            {university.yieldRate}%
                          </div>
                        </div>
                        <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                          <div className="text-[11px] font-bold text-stone-500">Institution Type</div>
                          <div className="text-sm sm:text-base font-black text-[#111111] mt-0.5">
                            {university.type}
                          </div>
                        </div>
                        <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                          <div className="text-[11px] font-bold text-stone-500">Location</div>
                          <div className="text-sm sm:text-base font-black text-[#111111] mt-0.5 truncate">
                            {university.city}, {university.country}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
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
            <section className="nb-box bg-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-black flex items-center gap-2">
                  <BarChart3 className="w-4 h-4" />
                  <span>
                    {pickLang(lang, {
                      ko: `${displayName} 주요 동시합격 VS 통계 (${comparisons.length}개 조합)`,
                      en: `${displayName} Top Cross-Admit VS Matchups (${comparisons.length})`,
                      ja: `${displayName} 主要同時合格VS統計 (${comparisons.length}件)`,
                      zh: `${displayName} 热门双录取对比 (${comparisons.length} 组)`,
                    })}
                  </span>
                </h2>
                <Link
                  href={`/raw?school=${encodeURIComponent(university.slug)}`}
                  className="text-xs font-black text-stone-600 hover:text-[#111111] hover:underline"
                >
                  {pickLang(lang, {
                    ko: "전체 로우 데이터에서 비교 →",
                    en: "Compare in Full Raw DB →",
                    ja: "全ローデータで比較 →",
                    zh: "在完整原始库中对比 →",
                  })}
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
                      className="rounded-xl border border-stone-200 hover:border-[#18181B] bg-[#FAFAF9] hover:bg-white p-3.5 space-y-2 transition block"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-black">
                        <span className="truncate">
                          {c.university1} vs {c.university2}
                        </span>
                        <span className="text-[11px] font-bold text-stone-400 tabular shrink-0">
                          n={c.totalAdmitted}
                        </span>
                      </div>
                      <div className="h-3 rounded-full overflow-hidden flex border border-[#18181B]">
                        <div style={{ width: `${c.percentage1}%`, backgroundColor: c.color1 }} />
                        <div style={{ width: `${c.percentage2}%`, backgroundColor: c.color2 }} />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-black tabular">
                        <span style={{ color: c.color1 }}>{c.percentage1.toFixed(1)}%</span>
                        <span style={{ color: c.color2 }}>{c.percentage2.toFixed(1)}%</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* COMMUNITY TABS (2-Column: Board + Clean Sidebar) */}
      {activeTab !== "db" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-4">
            {/* TAB 1: 공지 · 자유게시판 (Bulletin Board First + Free International Posting!) */}
            {activeTab === "free" && (
              <div className="space-y-3.5">
                {/* Top Board Filter Bar + Prominent Zero-Login Write Button */}
                <div className="nb-box bg-white p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      {
                        k: "ALL",
                        label: `${ui.lounge.filterAllPosts} (${university.notices.length + university.freePosts.length})`,
                      },
                      ...(university.notices.length > 0
                        ? [
                            {
                              k: "NOTICE",
                              label: `${ui.lounge.filterNotice} (${university.notices.length})`,
                            },
                          ]
                        : []),
                      { k: "HOT", label: ui.lounge.filterHot },
                      { k: "일반", label: ui.lounge.filterGeneral },
                      { k: "입시/합격", label: ui.lounge.filterAdmissions },
                      { k: "생활/기숙사", label: ui.lounge.filterDorm },
                      { k: "질문", label: ui.lounge.filterQa },
                    ].map((f) => (
                      <button
                        key={f.k}
                        type="button"
                        onClick={() => setFreeFilter(f.k)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                          freeFilter === f.k
                            ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                            : "bg-white text-stone-700 border-stone-200 hover:border-stone-500"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowWriteForm((v) => !v)}
                    className="nb-btn bg-[#A3E635] text-[#111111] px-3.5 py-1.5 text-xs font-black cursor-pointer"
                  >
                    {showWriteForm ? ui.lounge.closeComposer : ui.lounge.writeNoLogin}
                  </button>
                </div>

                {/* Open Quick-Write Trigger Strip (Especially Welcoming on International Boards!) */}
                {!showWriteForm && (
                  <button
                    type="button"
                    onClick={() => setShowWriteForm(true)}
                    className="w-full text-left rounded-xl border-2 border-dashed border-stone-300 hover:border-[#18181B] bg-white hover:bg-[#FFFBEB] px-4 py-2.5 flex items-center justify-between gap-2 transition cursor-pointer"
                  >
                    <span className="text-xs font-bold text-stone-500 truncate">
                      {ui.lounge.quickWritePh}
                    </span>
                    <span className="rounded-md bg-[#18181B] text-[#FDE047] px-2.5 py-1 text-[11px] font-black shrink-0">
                      {ui.lounge.writeBtn}
                    </span>
                  </button>
                )}

                {boardNotice && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900">
                    {boardNotice}
                  </div>
                )}

                {/* Zero-Login Multilingual Composer */}
                {showWriteForm && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newPostTitle.trim()) return;
                      const ok = await submitBoardItem({
                        board: "free",
                        title: newPostTitle,
                        content: newPostContent,
                        tag: newPostTag,
                        user: effectiveNick,
                        password: guestPass.trim() || undefined,
                      });
                      if (ok) {
                        setNewPostTitle("");
                        setNewPostContent("");
                        setShowWriteForm(false);
                        setBoardNotice(
                          isEnUI
                            ? "Post published live to the board!"
                            : "글이 실시간 게시판에 등록되었습니다!"
                        );
                      }
                    }}
                    className="nb-box bg-white p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-stone-500">
                      <span>{ui.lounge.quickWritePh}</span>
                      <span className="text-emerald-700 font-black">
                        {ui.lounge.liveSaved}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-12 gap-2">
                      <select
                        value={newPostTag}
                        onChange={(e) => setNewPostTag(e.target.value)}
                        className="sm:col-span-3 rounded-lg border border-stone-300 bg-[#FAFAF9] px-2.5 py-2 text-xs font-black"
                      >
                        <option value="일반">{ui.lounge.filterGeneral}</option>
                        <option value="입시/합격">{ui.lounge.filterAdmissions}</option>
                        <option value="생활/기숙사">{ui.lounge.filterDorm}</option>
                        <option value="질문">{ui.lounge.filterQa}</option>
                      </select>
                      <input
                        type="text"
                        value={guestNick}
                        onChange={(e) => updateGuestNick(e.target.value)}
                        placeholder={ui.polls.nickPh}
                        maxLength={20}
                        className="sm:col-span-4 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold focus:outline-none focus:border-[#18181B]"
                      />
                      <input
                        type="password"
                        value={guestPass}
                        onChange={(e) => setGuestPass(e.target.value)}
                        placeholder={ui.polls.pinPh}
                        maxLength={16}
                        className="col-span-2 sm:col-span-5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold focus:outline-none focus:border-[#18181B]"
                      />
                    </div>

                    <input
                      type="text"
                      value={newPostTitle}
                      onChange={(e) => setNewPostTitle(e.target.value)}
                      placeholder={ui.lounge.titlePh}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-bold focus:outline-none focus:border-[#18181B]"
                    />

                    <textarea
                      value={newPostContent}
                      onChange={(e) => setNewPostContent(e.target.value)}
                      rows={3}
                      placeholder={ui.lounge.bodyPh}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#18181B] resize-y"
                    />

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submitting || !newPostTitle.trim()}
                        className="nb-btn bg-[#18181B] text-[#FDE047] disabled:opacity-50 px-5 py-2 text-xs font-black cursor-pointer"
                      >
                        {submitting ? ui.lounge.publishing : ui.lounge.publishPost}
                      </button>
                    </div>
                  </form>
                )}

                {/* Classic Bulletin Board Table: Pinned Notices First -> Community Posts Immediately Below */}
                <div className="nb-box bg-white overflow-hidden">
                  <div className="hidden sm:grid sm:grid-cols-12 bg-[#FAFAF9] border-b border-stone-200 px-4 py-2 text-[11px] font-black text-stone-500">
                    <span className="col-span-2">{ui.lounge.colTag}</span>
                    <span className="col-span-5">{ui.lounge.colTitle}</span>
                    <span className="col-span-2">{ui.lounge.colAuthor}</span>
                    <span className="col-span-2 text-center">{ui.lounge.colDate}</span>
                    <span className="col-span-1 text-right">{ui.lounge.colLikes}</span>
                  </div>

                  <div className="divide-y divide-stone-100">
                    {/* Pinned School Official Notices at Top of Board (default top 4 on ALL tab so community posts are visible immediately!) */}
                    {(() => {
                      if (freeFilter !== "ALL" && freeFilter !== "NOTICE") return null;
                      const DEFAULT_VISIBLE_NOTICES = 4;
                      const isNoticeTab = freeFilter === "NOTICE";
                      const visibleNotices =
                        isNoticeTab || showAllNotices
                          ? university.notices
                          : university.notices.slice(0, DEFAULT_VISIBLE_NOTICES);
                      const hiddenCount = university.notices.length - visibleNotices.length;

                      return (
                        <>
                          {visibleNotices.map((n) => {
                            const isNoticeOpen = expandedNoticeId === n.id;
                            return (
                              <article key={`notice-${n.id}`} className="bg-[#FFFDF2] transition">
                                <div
                                  onClick={() => setExpandedNoticeId(isNoticeOpen ? null : n.id)}
                                  className={`px-4 py-3.5 cursor-pointer hover:bg-[#FEF9C3]/70 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-2 items-center ${
                                    isNoticeOpen ? "bg-[#FEF9C3]/60" : ""
                                  }`}
                                >
                                  <div className="sm:col-span-2 flex items-center gap-1 flex-wrap">
                                    <span
                                      className={`rounded px-2 py-0.5 text-[11px] font-bold border border-[#18181B] ${
                                        n.urgent
                                          ? "bg-[#FDE047] text-[#111111]"
                                          : "bg-[#A3E635] text-[#111111]"
                                      }`}
                                    >
                                      {isEnUI ? "📢 Notice" : "📢 공지"}
                                    </span>
                                    {n.dday && (
                                      <span className="rounded bg-[#18181B] text-[#FDE047] px-1.5 py-0.5 text-[10px] font-bold tabular">
                                        {n.dday}
                                      </span>
                                    )}
                                  </div>
                                  <div className="sm:col-span-5 text-[14px] sm:text-[15px] font-semibold text-[#111111] leading-snug flex items-center gap-1.5 min-w-0">
                                    <span className="truncate">{pickText(n.title, lang)}</span>
                                  </div>
                                  <div className="sm:col-span-2 text-xs font-medium text-stone-600 truncate">
                                    {n.source || university.shortName}
                                  </div>
                                  <div className="sm:col-span-2 sm:text-center text-xs font-normal text-stone-500 tabular">
                                    {n.date}
                                  </div>
                                  <div className="sm:col-span-1 sm:text-right text-xs font-semibold text-amber-700">
                                    {n.tag || (isEnUI ? "Official" : "공식")}
                                  </div>
                                </div>

                                {isNoticeOpen && (
                                  <div className="px-4 pb-4 pt-2.5 bg-[#FFFBEB] border-t border-amber-200 space-y-2.5">
                                    <div className="text-[14px] font-normal text-stone-800 whitespace-pre-line leading-relaxed">
                                      {pickText(n.summary, lang)}
                                    </div>
                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                                      <span className="font-medium text-stone-500">
                                        {isEnUI ? "Official Notice" : "학교 공식 공지사항"} · {n.source} ({n.date})
                                      </span>
                                      <a
                                        href={n.sourceUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 rounded-lg border border-[#18181B] bg-white hover:bg-[#FDE047] px-3 py-1.5 font-bold text-[#111111]"
                                      >
                                        <span>{isEnUI ? "Official Link" : "공식 원문 보기"}</span>
                                        <ExternalLink className="w-3.5 h-3.5" />
                                      </a>
                                    </div>
                                  </div>
                                )}
                              </article>
                            );
                          })}

                          {!isNoticeTab && university.notices.length > DEFAULT_VISIBLE_NOTICES && (
                            <div className="px-4 py-2.5 bg-[#FAFAF9] flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setShowAllNotices((v) => !v)}
                                className="w-full py-1.5 rounded-lg border border-stone-300 hover:border-[#FDE047] bg-white hover:bg-[#FEF9C3]/40 text-xs font-semibold text-stone-700 transition cursor-pointer flex items-center justify-center gap-1.5"
                              >
                                {showAllNotices ? (
                                  <span>
                                    {pickLang(lang, {
                                      ko: `공지 접기 (상위 ${DEFAULT_VISIBLE_NOTICES}건만 보기) ▴`,
                                      en: `Collapse notices (show top ${DEFAULT_VISIBLE_NOTICES}) ▴`,
                                      ja: `お知らせを折りたたむ（上位${DEFAULT_VISIBLE_NOTICES}件のみ表示） ▴`,
                                      zh: `收起公告（仅显示前 ${DEFAULT_VISIBLE_NOTICES} 条） ▴`,
                                    })}
                                  </span>
                                ) : (
                                  <span>
                                    {pickLang(lang, {
                                      ko: `📢 공지 ${hiddenCount}건 더보기 (전체 ${university.notices.length}건) ▾`,
                                      en: `📢 Show ${hiddenCount} more official notices (${university.notices.length} total) ▾`,
                                      ja: `📢 公式お知らせをさらに${hiddenCount}件見る（全${university.notices.length}件） ▾`,
                                      zh: `📢 查看其余 ${hiddenCount} 条官方公告（共 ${university.notices.length} 条） ▾`,
                                    })}
                                  </span>
                                )}
                              </button>
                            </div>
                          )}
                        </>
                      );
                    })()}

                    {freeFilter !== "NOTICE" &&
                      university.freePosts
                        .filter((post) => {
                          if (freeFilter === "ALL") return true;
                          if (freeFilter === "HOT") return post.likes >= 3;
                          const tagAliases: Record<string, string[]> = {
                            일반: ["일반", "General"],
                            "입시/합격": ["입시/합격", "Admissions", "유학/장학", "Study in KR"],
                            "생활/기숙사": ["생활/기숙사", "Campus & Dorm", "수강/학점"],
                            질문: ["질문", "Q&A"],
                          };
                          return (tagAliases[freeFilter] || [freeFilter]).includes(post.tag);
                        })
                        .map((post) => {
                        const isOpen = expandedPostId === post.id;
                        const cmtList = post.commentList || [];
                        return (
                          <article key={post.id} className="transition">
                            <div
                              onClick={() => setExpandedPostId(isOpen ? null : post.id)}
                              className={`px-4 py-3 cursor-pointer hover:bg-[#FFFBEB] grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-2 items-center ${
                                isOpen ? "bg-[#FFFDF5]" : ""
                              }`}
                            >
                              <div className="sm:col-span-2 flex items-center gap-1.5">
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-black border ${
                                    post.likes >= 3
                                      ? "bg-[#FDE047] border-[#18181B] text-[#111111]"
                                      : "bg-stone-100 border-stone-200 text-stone-600"
                                  }`}
                                >
                                  {post.likes >= 3 ? `★ ${post.tag}` : post.tag}
                                </span>
                              </div>

                              <div className="sm:col-span-5 flex items-center gap-1.5 min-w-0">
                                <h3 className="text-[14px] sm:text-[15px] font-semibold text-[#111111] leading-snug truncate">
                                  {post.title}
                                </h3>
                                {(post.comments > 0 || cmtList.length > 0) && (
                                  <span className="text-xs font-bold text-rose-500 shrink-0 tabular">
                                    [{Math.max(post.comments, cmtList.length)}]
                                  </span>
                                )}
                              </div>

                              <div className="sm:col-span-2 flex items-center gap-1 text-xs text-stone-600 font-medium truncate">
                                <span className="truncate">{post.user}</span>
                                <span className="text-[11px] text-stone-400">({post.badge})</span>
                              </div>

                              <div className="sm:col-span-2 text-xs font-normal text-stone-400 sm:text-center tabular">
                                {post.createdAt}
                              </div>

                              <div className="sm:col-span-1 text-xs font-semibold text-stone-700 sm:text-right tabular">
                                👍 {post.likes}
                              </div>
                            </div>

                            {isOpen && (
                              <div className="px-4 pb-4 pt-2 bg-[#FAFAF9] border-t border-stone-200 space-y-3">
                                {post.content ? (
                                  <p className="text-xs sm:text-sm font-medium text-stone-800 leading-relaxed whitespace-pre-line bg-white border border-stone-200 rounded-xl p-3.5">
                                    {post.content}
                                  </p>
                                ) : (
                                  <p className="text-xs text-stone-500 italic">
                                    {pickLang(lang, {
                                      ko: "본문 없이 제목만 작성된 글입니다. 아래에 댓글을 남겨보세요!",
                                      en: "Title-only post. Drop a reply below!",
                                      ja: "タイトルのみの投稿です。下にコメントを残してみましょう！",
                                      zh: "该帖子仅含标题，欢迎在下方留言讨论！",
                                    })}
                                  </p>
                                )}

                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      submitBoardItem({ action: "like", board: "free", itemId: post.id })
                                    }
                                    className="nb-btn bg-[#FDE047] text-[#111111] px-3.5 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer tabular"
                                  >
                                    <ThumbsUp className="w-3.5 h-3.5" />
                                    <span>{isEnUI ? `Upvote ${post.likes}` : `추천 ${post.likes}`}</span>
                                  </button>

                                  {post.hasPassword && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const pw = window.prompt(
                                          isEnUI
                                            ? "Enter the delete PIN you set when posting:"
                                            : "작성 시 입력한 삭제 비밀번호를 입력하세요:"
                                        );
                                        if (!pw) return;
                                        await submitBoardItem({
                                          action: "delete",
                                          board: "free",
                                          itemId: post.id,
                                          password: pw,
                                        });
                                      }}
                                      className="text-[11px] font-bold text-stone-500 hover:text-rose-600 underline cursor-pointer"
                                    >
                                      {isEnUI ? "Delete with PIN" : "비번 삭제"}
                                    </button>
                                  )}
                                </div>

                                {/* Anonymous Comments */}
                                <div className="space-y-2 pt-1">
                                  {cmtList.length > 0 && (
                                    <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
                                      {cmtList.map((cm) => (
                                        <div key={cm.id} className="px-3 py-2 text-xs flex items-start justify-between gap-2">
                                          <div className="space-y-0.5">
                                            <span className="font-black text-[#111111] mr-2">
                                              {cm.user}
                                            </span>
                                            <span className="font-medium text-stone-800">{cm.text}</span>
                                          </div>
                                          <span className="text-[10px] text-stone-400 shrink-0 tabular">
                                            {cm.createdAt}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  <form
                                    onSubmit={async (e) => {
                                      e.preventDefault();
                                      const draft = (commentDrafts[post.id] || "").trim();
                                      if (!draft) return;
                                      const ok = await submitBoardItem({
                                        action: "comment",
                                        board: "free",
                                        itemId: post.id,
                                        user: effectiveNick,
                                        commentText: draft,
                                      });
                                      if (ok) {
                                        setCommentDrafts((prev) => ({ ...prev, [post.id]: "" }));
                                      }
                                    }}
                                    className="flex gap-2"
                                  >
                                    <input
                                      type="text"
                                      value={commentDrafts[post.id] || ""}
                                      onChange={(e) =>
                                        setCommentDrafts((prev) => ({
                                          ...prev,
                                          [post.id]: e.target.value,
                                        }))
                                      }
                                      placeholder={
                                        isEnUI
                                          ? `Comment anonymously as ${effectiveNick}...`
                                          : `${effectiveNick}(으)로 익명 댓글 바로 달기...`
                                      }
                                      className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-[#18181B]"
                                    />
                                    <button
                                      type="submit"
                                      disabled={submitting}
                                      className="nb-btn bg-[#18181B] text-[#FDE047] px-3 py-1.5 text-xs font-black cursor-pointer shrink-0"
                                    >
                                      {isEnUI ? "Reply" : "댓글 등록"}
                                    </button>
                                  </form>
                                </div>
                              </div>
                            )}
                          </article>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: 전용 캠퍼스 이미지 갤러리 (Dedicated High-Res Photo Gallery + Lightbox!) */}
            {activeTab === "gallery" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div>
                    <h2 className="text-base sm:text-lg font-black text-[#111111] flex items-center gap-2">
                      <Camera className="w-4 h-4" />
                      <span>
                        {isEnUI
                          ? `${displayName} Campus Photo Gallery (${galleryPhotos.length})`
                          : `${displayName} 캠퍼스 포토 갤러리 (${galleryPhotos.length}장)`}
                      </span>
                    </h2>
                    <p className="text-xs font-medium text-stone-500 mt-0.5">
                      {isEnUI
                        ? "Click any campus photo to open the full-screen gallery viewer, or submit your own campus photo below."
                        : "마음에 드는 캠퍼스 사진을 클릭하면 풀스크린으로 크게 감상할 수 있습니다."}
                    </p>
                  </div>
                </div>

                {/* High-Res Photo Gallery Grid */}
                {galleryPhotos.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {galleryPhotos.map((g, idx) => (
                      <article
                        key={g.id}
                        className="nb-box bg-white overflow-hidden group hover:-translate-y-0.5 transition"
                      >
                        <div
                          onClick={() => setLightboxIdx(idx)}
                          className="aspect-[16/10] relative overflow-hidden bg-stone-900 border-b border-stone-200 cursor-pointer flex flex-col justify-between p-3.5 text-white"
                          style={{ background: g.fallbackGradient }}
                        >
                          {g.imageUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={g.imageUrl}
                              alt={g.title}
                              loading="lazy"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = "none";
                              }}
                              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-500"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30" />
                          <div className="relative z-10 flex justify-between items-center">
                            <span className="rounded bg-black/65 backdrop-blur-sm text-[#FDE047] px-2 py-0.5 text-[11px] font-bold truncate max-w-[72%]">
                              {g.author}
                            </span>
                            <span className="rounded-md bg-black/65 group-hover:bg-[#FDE047] group-hover:text-[#111111] p-1.5 transition">
                              <Maximize2 className="w-3.5 h-3.5" />
                            </span>
                          </div>
                          <div className="relative z-10 text-xs sm:text-sm font-black text-white drop-shadow line-clamp-2">
                            {g.title}
                          </div>
                        </div>
                        <div className="p-3 flex items-center justify-between text-xs font-bold">
                          <span className="text-stone-400 tabular">{g.createdAt}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setLightboxIdx(idx)}
                              className="rounded-md border border-stone-200 bg-white hover:bg-stone-100 px-2.5 py-1 font-black text-stone-700 cursor-pointer"
                            >
                              {isEnUI ? "View Full" : "크게 보기"}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                submitBoardItem({ action: "like", board: "gallery", itemId: g.id })
                              }
                              className="rounded-md border border-stone-200 bg-stone-50 hover:bg-[#FEF9C3] px-2.5 py-1 font-black cursor-pointer tabular"
                            >
                              ♥ {g.likes}
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="nb-box bg-white p-8 text-center text-xs font-bold text-stone-500">
                    {isEnUI
                      ? "No campus photos yet. Be the first to add a campus photo below!"
                      : "아직 등록된 캠퍼스 사진이 없습니다. 아래에서 첫 캠퍼스 사진을 등록해 보세요!"}
                  </div>
                )}

                {/* Zero-Login Photo Submission Form */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newPhotoTitle.trim()) return;
                    await submitBoardItem({
                      board: "gallery",
                      title: newPhotoTitle,
                      imageUrl: newPhotoUrl.trim() || undefined,
                      user: effectiveNick,
                    });
                    setNewPhotoTitle("");
                    setNewPhotoUrl("");
                  }}
                  className="nb-box bg-white p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5"
                >
                  <input
                    type="text"
                    value={newPhotoTitle}
                    onChange={(e) => setNewPhotoTitle(e.target.value)}
                    placeholder={
                      isEnUI
                        ? "Campus photo caption (e.g., Main Library in Autumn)"
                        : "캠퍼스 사진 제목 (예: 중앙도서관 앞 가을 풍경)"
                    }
                    className="sm:col-span-5 rounded-lg border border-stone-300 px-3 py-2 text-xs font-semibold"
                  />
                  <input
                    type="url"
                    value={newPhotoUrl}
                    onChange={(e) => setNewPhotoUrl(e.target.value)}
                    placeholder={isEnUI ? "Image URL (https://...)" : "이미지 URL (https://...)"}
                    className="sm:col-span-5 rounded-lg border border-stone-300 px-3 py-2 text-xs font-semibold"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="sm:col-span-2 nb-btn bg-[#18181B] text-[#FDE047] py-2 text-xs font-black cursor-pointer"
                  >
                    {isEnUI ? "+ Add Photo" : "+ 사진 등록"}
                  </button>
                </form>
              </div>
            )}

            {/* TAB 4: 캠퍼스 유튜브 영상 */}
            {activeTab === "youtube" && (
              <div className="space-y-4">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm sm:text-base font-black text-[#111111] px-1">
                      🎬 {displayName}{" "}
                      {isEnUI
                        ? `Campus Tours & Student Vlogs (${youtubeVideos.length})`
                        : `캠퍼스 투어 · 합격 브이로그 유튜브 (${youtubeVideos.length})`}
                    </h2>
                    <a
                      href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                        `${university.name.en} campus tour student vlog`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-black text-stone-600 hover:text-[#111111] inline-flex items-center gap-1"
                    >
                      <span>{pickLang(lang, { ko: "YouTube에서 더 찾기", en: "More on YouTube", ja: "YouTubeでさらに探す", zh: "在 YouTube 查看更多" })}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  {/* Guest Zero-Login YouTube Share Bar */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newYoutubeUrl.trim()) return;
                      const ok = await submitBoardItem({
                        board: "youtube",
                        youtubeUrl: newYoutubeUrl.trim(),
                        title: newYoutubeTitle.trim() || undefined,
                        user: guestNick.trim() || defaultNick,
                      });
                      if (ok) {
                        setNewYoutubeUrl("");
                        setNewYoutubeTitle("");
                      }
                    }}
                    className="nb-box bg-white p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2"
                  >
                    <input
                      type="text"
                      value={newYoutubeUrl}
                      onChange={(e) => setNewYoutubeUrl(e.target.value)}
                      placeholder={pickLang(lang, {
                        ko: "로그인 없이 추천 유튜브 링크 붙여넣기 (https://youtu.be/...)",
                        en: "Paste a YouTube campus tour or vlog URL (https://youtu.be/...)",
                        ja: "YouTubeキャンパス動画のURLを貼り付け (https://youtu.be/...)",
                        zh: "粘贴推荐的校园 YouTube 视频链接 (https://youtu.be/...)",
                      })}
                      className="sm:col-span-6 rounded-lg border border-stone-300 px-3 py-2 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={newYoutubeTitle}
                      onChange={(e) => setNewYoutubeTitle(e.target.value)}
                      placeholder={pickLang(lang, {
                        ko: "영상 설명/제목 (선택)",
                        en: "Video title or note (optional)",
                        ja: "動画のタイトル・説明 (任意)",
                        zh: "视频标题或说明 (选填)",
                      })}
                      className="sm:col-span-4 rounded-lg border border-stone-300 px-3 py-2 text-xs font-semibold"
                    />
                    <button
                      type="submit"
                      disabled={submitting || !newYoutubeUrl.trim()}
                      className="sm:col-span-2 nb-btn bg-[#DC2626] text-white disabled:opacity-50 py-2 text-xs font-black cursor-pointer"
                    >
                      {pickLang(lang, { ko: "+ 유튜브 공유", en: "+ Share Video", ja: "+ 動画を共有", zh: "+ 分享视频" })}
                    </button>
                  </form>

                  {youtubeLoading && youtubeVideos.every((v) => !v.youtubeId) ? (
                    <div className="nb-box bg-white p-8 text-center text-xs font-black text-stone-500">
                      {pickLang(lang, {
                        ko: `${displayName} 실제 YouTube 캠퍼스·입시 영상을 불러오는 중입니다...`,
                        en: `Loading YouTube campus tours & student vlogs for ${displayName}...`,
                        ja: `${displayName}のYouTubeキャンパス動画を読み込み中...`,
                        zh: `正在加载 ${displayName} 校园 YouTube 视频...`,
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {youtubeVideos.map((v) => (
                        <article
                          key={v.id}
                          onClick={() => setActiveVideo(v)}
                          className="nb-box bg-white overflow-hidden cursor-pointer hover:-translate-y-0.5 transition group"
                        >
                          <div
                            className="h-44 relative p-3.5 flex flex-col justify-between text-white border-b border-stone-200 overflow-hidden"
                            style={{ background: v.bg }}
                          >
                            {v.youtubeId && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={`https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`}
                                alt={v.title}
                                loading="lazy"
                                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-300"
                              />
                            )}
                            {v.youtubeId && (
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/35" />
                            )}
                            <div className="relative z-10 flex justify-between items-center text-xs">
                              <span className="rounded bg-[#FDE047] text-[#111111] px-2 py-0.5 font-black">
                                {v.tag}
                              </span>
                              <span className="rounded bg-[#111111]/85 px-2 py-0.5 font-mono font-bold">
                                {v.duration}
                              </span>
                            </div>
                            <div className="relative z-10 self-center w-12 h-12 rounded-full bg-[#DC2626] group-hover:scale-110 transition border-2 border-white flex items-center justify-center shadow-lg">
                              <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                            </div>
                            <div className="relative z-10 text-xs font-bold text-white/95 truncate">
                              {v.channel} · {v.views}
                            </div>
                          </div>
                          <div className="p-3.5">
                            <h3 className="text-sm font-black leading-snug line-clamp-2 text-[#111111]">
                              {v.title}
                            </h3>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: 생활·장학 Q&A */}
            {activeTab === "life" && (
              <div className="space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newQuestion.trim()) return;
                    await submitBoardItem({ board: "life", title: newQuestion, tag: isEnUI ? "Campus Q&A" : "생활·장학" });
                    setNewQuestion("");
                  }}
                  className="nb-box bg-white p-4 flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    value={newQuestion}
                    onChange={(e) => setNewQuestion(e.target.value)}
                    placeholder={pickLang(lang, {
                      ko: "기숙사, 비자(D-2/F-1), 장학금(GKS/FA) 관련 질문을 남겨보세요...",
                      en: "Ask about dorms, student visas (F-1/D-2), scholarships, or campus life...",
                      ja: "寮・ビザ・奨学金・キャンパス生活について質問してみましょう...",
                      zh: "欢迎提问关于宿舍、签证、奖学金或校园生活的问题...",
                    })}
                    className="flex-1 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black cursor-pointer shrink-0"
                  >
                    {pickLang(lang, { ko: "질문 등록", en: "Post Question", ja: "質問する", zh: "提交问题" })}
                  </button>
                </form>

                {university.lifeQA.map((qa) => (
                  <article key={qa.id} className="nb-box bg-white p-5 space-y-3">
                    <div className="flex justify-between items-center text-xs">
                      <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 font-black text-sky-900">
                        {qa.tag}
                      </span>
                      <button
                        type="button"
                        onClick={() => submitBoardItem({ action: "like", board: "life", itemId: qa.id })}
                        className="rounded-md border border-stone-200 bg-stone-50 hover:bg-[#FEF9C3] px-2.5 py-1 font-black cursor-pointer tabular"
                      >
                        {pickLang(lang, { ko: "도움됨", en: "Helpful", ja: "参考になった", zh: "有用" })} {qa.likes}
                      </button>
                    </div>
                    <h3 className="text-sm sm:text-base font-black text-[#111111]">Q. {qa.q}</h3>
                    <div className="rounded-xl bg-[#FAFAF9] border border-stone-200 p-3.5 text-xs sm:text-sm font-medium text-stone-700 leading-relaxed">
                      A. {qa.a}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* TAB 6: 커리어·동문 */}
            {activeTab === "career" && (
              <div className="space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newCareerTitle.trim()) return;
                    await submitBoardItem({ board: "career", title: newCareerTitle, tag: isEnUI ? "Careers" : "커리어·동문" });
                    setNewCareerTitle("");
                  }}
                  className="nb-box bg-white p-4 flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    value={newCareerTitle}
                    onChange={(e) => setNewCareerTitle(e.target.value)}
                    placeholder={pickLang(lang, {
                      ko: "인턴십, 취업, 대학원 진학, 동문 네트워킹 소식을 공유하세요...",
                      en: "Share internships, recruiting, grad school placements, or alumni tips...",
                      ja: "インターン・就職・大学院進学・卒業生ネットワーク情報を共有...",
                      zh: "分享实习、就业、申研或校友内推信息...",
                    })}
                    className="flex-1 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black cursor-pointer shrink-0"
                  >
                    {pickLang(lang, { ko: "글 올리기", en: "Post", ja: "投稿する", zh: "发布" })}
                  </button>
                </form>

                <div className="nb-box bg-white divide-y divide-stone-100 overflow-hidden">
                  {university.careerPosts.map((c) => (
                    <article key={c.id} className="p-4 sm:p-5 space-y-2 hover:bg-stone-50/70">
                      <div className="flex justify-between items-center text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-black">@{c.user}</span>
                          <span className="rounded bg-[#FEF9C3] border border-amber-300 px-1.5 py-0.5 text-[10px] font-black">
                            {c.badge}
                          </span>
                        </div>
                        <span className="rounded bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600">
                          {c.tag}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-black text-[#111111]">{c.title}</h3>
                      <button
                        type="button"
                        onClick={() => submitBoardItem({ action: "like", board: "career", itemId: c.id })}
                        className="rounded-md border border-stone-200 bg-white hover:bg-[#FEF9C3] px-2.5 py-1 text-xs font-black cursor-pointer tabular"
                      >
                        {pickLang(lang, { ko: "추천", en: "Upvote", ja: "いいね", zh: "点赞" })} {c.likes}
                      </button>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Clean Right Sidebar: Campus Photo Gallery Preview First! */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Campus Photo Gallery Preview Widget */}
            {realPhotos.length > 0 && activeTab !== "gallery" && (
              <div className="nb-box bg-white p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-[#111111] inline-flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5" />
                    <span>{pickLang(lang, { ko: "캠퍼스 포토 갤러리", en: "Campus Gallery", ja: "キャンパス写真", zh: "校园相册" })}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("gallery")}
                    className="text-[11px] font-black text-stone-600 hover:text-[#111111] underline cursor-pointer"
                  >
                    {isEnUI ? `All ${galleryPhotos.length} →` : `전체 ${galleryPhotos.length}장 →`}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {realPhotos.slice(0, 4).map((photo, idx) => {
                    const globalIdx = galleryPhotos.findIndex((g) => g.id === photo.id);
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => setLightboxIdx(globalIdx >= 0 ? globalIdx : idx)}
                        className="relative aspect-[16/10] rounded-lg overflow-hidden border border-stone-200 hover:border-[#18181B] bg-stone-900 group cursor-pointer"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.imageUrl}
                          alt={photo.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Spec Matcher CTA */}
            <div className="nb-box bg-[#FDE047] text-[#111111] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-black">
                <Target className="w-4 h-4" />
                <span>
                  {pickLang(lang, {
                    ko: "내 스펙 유사 합격·불합격자 매칭",
                    en: "Match Similar Applicant Profiles",
                    ja: "近いスコアの合格・不合格事例を比較",
                    zh: "匹配相似背景录取与拒信档案",
                  })}
                </span>
              </div>
              <p className="text-xs font-bold text-[#111111]/85 leading-relaxed">
                {pickLang(lang, {
                  ko: `내 GPA·SAT·내신으로 ${displayName}에 합격/대기/불합격한 실제 지원자 사례를 비교해 보세요.`,
                  en: `Compare real admitted, waitlisted, and rejected applicants to ${displayName} with similar GPA & test scores.`,
                  ja: `あなたのGPA・テストスコアに近い${displayName}の合格・不合格データと比較しましょう。`,
                  zh: `对比与你 GPA、标化成绩相近的 ${displayName} 真实录取、候补及拒信案例。`,
                })}
              </p>
              <Link
                href={`/match?school=${encodeURIComponent(university.slug)}`}
                className="block w-full text-center rounded-lg bg-[#18181B] hover:bg-stone-800 text-[#FDE047] py-2 text-xs font-black"
              >
                {pickLang(lang, {
                  ko: `${university.shortName} 유사 스펙 매칭 →`,
                  en: `Match ${university.shortName} Profiles →`,
                  ja: `${university.shortName} スコア診断 →`,
                  zh: `${university.shortName} 背景匹配 →`,
                })}
              </Link>
            </div>

            {/* Top VS Matchups Preview in Sidebar */}
            {comparisons.length > 0 && (
              <div className="nb-box bg-white p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-[#111111]">
                    {pickLang(lang, { ko: "인기 복수합격 VS", en: "Top Cross-Admit VS", ja: "人気W合格VS", zh: "热门双录取 VS" })}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("db")}
                    className="text-[11px] font-bold text-stone-500 hover:text-[#111111] underline cursor-pointer"
                  >
                    {pickLang(lang, { ko: `전체 ${comparisons.length}개`, en: `All ${comparisons.length}`, ja: `全${comparisons.length}件`, zh: `全部 ${comparisons.length}` })}
                  </button>
                </div>
                <div className="space-y-2">
                  {comparisons.slice(0, 3).map((c) => {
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
                        <div className="flex items-center justify-between text-[11px] font-black gap-1">
                          <span className="truncate">
                            {c.university1} vs {c.university2}
                          </span>
                          <span className="text-stone-400 tabular shrink-0">n={c.totalAdmitted}</span>
                        </div>
                        <div className="h-2 rounded-full overflow-hidden flex border border-[#18181B]">
                          <div style={{ width: `${c.percentage1}%`, backgroundColor: c.color1 }} />
                          <div style={{ width: `${c.percentage2}%`, backgroundColor: c.color2 }} />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick jump back to DB tab */}
            <div className="nb-box bg-[#18181B] text-white p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-black">
                <span className="text-[#FDE047] inline-flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" />
                  <span>
                    {pickLang(lang, {
                      ko: `${university.shortName} 합격 · 복수합격 DB`,
                      en: `${university.shortName} Admissions & Cross-Admit DB`,
                      ja: `${university.shortName} 合格・W合格DB`,
                      zh: `${university.shortName} 录取与双录取数据库`,
                    })}
                  </span>
                </span>
                <span className="tabular">{rawTotalCount.toLocaleString()}{isEnUI ? "" : "건"}</span>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                {pickLang(lang, {
                  ko: `${displayName} 최종 등록 및 동시합격 전체 로우 데이터와 스펙을 바로 확인하세요.`,
                  en: `Browse all verified enrollment records, cross-admit splits, and applicant stats for ${displayName}.`,
                  ja: `${displayName}の最終進学・同時合格ローデータとスコア一覧をすぐ確認できます。`,
                  zh: `立即查看 ${displayName} 全部真实入读与双录取原始数据及背景成绩。`,
                })}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("db")}
                className="w-full rounded-lg bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] py-2 text-xs font-black cursor-pointer"
              >
                {pickLang(lang, { ko: "합격 DB · VS 탭 보기 →", en: "Open Admissions & VS Tab →", ja: "合格DB・VSタブを見る →", zh: "查看录取库 · VS →" })}
              </button>
            </div>

            {university.studyInKorea && (
              <div className="nb-box bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-[#111111]">
                    {pickLang(lang, { ko: "Study in Korea 핵심 정보", en: "Study in Korea Key Info", ja: "韓国留学・基本情報", zh: "韩国留学核心信息" })}
                  </h3>
                  <span className="rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[11px] font-black tabular">
                    {university.studyInKorea.deadlineLabel}
                  </span>
                </div>
                <div className="rounded-xl bg-[#FAFAF9] border border-stone-200 p-3 text-xs space-y-1.5 font-medium text-stone-700">
                  <div>
                    <strong className="text-[#111111]">{pickLang(lang, { ko: "영어 트랙:", en: "English Track:", ja: "英語トラック:", zh: "英文授课:" })}</strong>{" "}
                    {university.studyInKorea.englishTrack
                      ? pickLang(lang, { ko: "운영 중", en: "Available", ja: "開講中", zh: "有开设" })
                      : pickLang(lang, { ko: "일부 강의", en: "Selected Courses", ja: "一部科目", zh: "部分课程" })}
                  </div>
                  <div>
                    <strong className="text-[#111111]">{pickLang(lang, { ko: "GKS 장학:", en: "GKS Scholarship:", ja: "GKS奨学金:", zh: "GKS奖学金:" })}</strong>{" "}
                    {university.studyInKorea.gksAvailable
                      ? pickLang(lang, { ko: "지원 가능", en: "Eligible", ja: "応募可能", zh: "可申请" })
                      : pickLang(lang, { ko: "별도 문의", en: "Check University", ja: "要確認", zh: "需咨询学校" })}
                  </div>
                  <div>
                    <strong className="text-[#111111]">{pickLang(lang, { ko: "어학 요건:", en: "Language Req:", ja: "語学要件:", zh: "语言要求:" })}</strong>{" "}
                    {university.studyInKorea.topikRequirement}
                  </div>
                  <div>
                    <strong className="text-[#111111]">{pickLang(lang, { ko: "등록금 참고:", en: "Est. Tuition:", ja: "学費目安:", zh: "学费参考:" })}</strong>{" "}
                    {university.studyInKorea.tuitionSummary}
                  </div>
                </div>
              </div>
            )}

            <div className="nb-box bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-black text-[#111111]">
                  {pickLang(lang, { ko: "주요 학과", en: "Key Majors", ja: "主な学部・専攻", zh: "主要专业" })} ({university.majors.length})
                </h3>
                <span className="text-[10px] font-bold text-stone-400">
                  {pickLang(lang, { ko: "클릭 시 학과별 합격 DB", en: "Click for major DB", ja: "クリックで専攻別DB", zh: "点击查看专业录取库" })}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(showAllMajors ? university.majors : university.majors.slice(0, 18)).map((m) => {
                  const trackDot =
                    m.track === "medical"
                      ? "bg-emerald-500"
                      : m.track === "stem"
                      ? "bg-sky-500"
                      : m.track === "business"
                      ? "bg-amber-500"
                      : "bg-violet-500";
                  const searchTerm = lang === "ko" ? m.name.replace(/\(.*\)/g, "").trim() : m.nameEn;
                  return (
                    <Link
                      key={m.name}
                      href={`/raw?school=${encodeURIComponent(university.slug)}&q=${encodeURIComponent(searchTerm)}`}
                      className="inline-flex items-center gap-1.5 rounded-md text-xs font-medium bg-[#FAFAF9] hover:bg-[#FEF9C3] border border-stone-200 hover:border-[#18181B] px-2.5 py-1 text-stone-700 hover:text-[#111111] transition"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${trackDot}`} />
                      <span>{lang === "ko" ? m.name : m.nameEn}</span>
                    </Link>
                  );
                })}
              </div>
              {university.majors.length > 18 && (
                <button
                  type="button"
                  onClick={() => setShowAllMajors((v) => !v)}
                  className="w-full py-1.5 rounded-lg border border-stone-200 hover:border-[#FDE047] bg-[#FAFAF9] text-xs font-semibold text-stone-600 transition cursor-pointer"
                >
                  {showAllMajors
                    ? pickLang(lang, {
                        ko: "학과 접기 ▴",
                        en: "Show fewer majors ▴",
                        ja: "専攻を折りたたむ ▴",
                        zh: "收起专业列表 ▴",
                      })
                    : pickLang(lang, {
                        ko: `전체 ${university.majors.length}개 학과 보기 (+${university.majors.length - 18}) ▾`,
                        en: `Show all ${university.majors.length} majors (+${university.majors.length - 18}) ▾`,
                        ja: `全${university.majors.length}専攻を見る (+${university.majors.length - 18}) ▾`,
                        zh: `查看全部 ${university.majors.length} 个专业 (+${university.majors.length - 18}) ▾`,
                      })}
                </button>
              )}
            </div>

            <div className="nb-box bg-white p-4 space-y-2.5">
              <h3 className="text-xs font-black text-[#111111]">
                {pickLang(lang, { ko: "다른 인기 대학 라운지", en: "Popular University Boards", ja: "他の人気大学掲示板", zh: "其他热门高校讨论区" })}
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs font-black">
                {(isEnUI
                  ? [
                      { slug: "harvard", label: "Harvard" },
                      { slug: "stanford", label: "Stanford" },
                      { slug: "mit", label: "MIT" },
                      { slug: "ucla", label: "UCLA" },
                      { slug: "utokyo", label: "UTokyo" },
                      { slug: "snu", label: "SNU" },
                    ]
                  : [
                      { slug: "snu", label: "서울대" },
                      { slug: "yonsei", label: "연세대" },
                      { slug: "korea", label: "고려대" },
                      { slug: "skku", label: "성균관대" },
                      { slug: "kaist", label: "KAIST" },
                      { slug: "harvard", label: "Harvard" },
                    ]
                ).map((s) => (
                  <Link
                    key={s.slug}
                    href={`/univ/${s.slug}`}
                    className={`rounded-lg border px-3 py-2 text-center transition ${
                      s.slug === university.slug
                        ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                        : "bg-[#FAFAF9] hover:bg-[#FEF9C3] border-stone-200 text-stone-800"
                    }`}
                  >
                    {s.label}
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Full-Screen Campus Photo Lightbox Viewer */}
      {lightboxIdx !== null && galleryPhotos[lightboxIdx] && (
        <div
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex flex-col items-center justify-center p-3 sm:p-6"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="max-w-5xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-white gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#FDE047]">
                  {displayName} · {lightboxIdx + 1} / {galleryPhotos.length}
                </div>
                <h3 className="text-sm sm:text-base font-black truncate">
                  {galleryPhotos[lightboxIdx].title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="rounded-lg bg-white/15 hover:bg-white/25 text-white p-2 cursor-pointer shrink-0"
                aria-label="Close gallery"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative rounded-2xl overflow-hidden bg-stone-950 border border-white/15 flex items-center justify-center max-h-[72vh]">
              {galleryPhotos[lightboxIdx].imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={galleryPhotos[lightboxIdx].imageUrl}
                  alt={galleryPhotos[lightboxIdx].title}
                  className="max-h-[72vh] w-auto max-w-full object-contain"
                />
              ) : (
                <div
                  className="w-full h-80 flex items-center justify-center text-white font-black text-xl"
                  style={{ background: galleryPhotos[lightboxIdx].fallbackGradient }}
                >
                  {galleryPhotos[lightboxIdx].icon} {galleryPhotos[lightboxIdx].title}
                </div>
              )}

              {galleryPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((lightboxIdx - 1 + galleryPhotos.length) % galleryPhotos.length)
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/70 hover:bg-[#FDE047] hover:text-[#111111] text-white p-2.5 cursor-pointer transition"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % galleryPhotos.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/70 hover:bg-[#FDE047] hover:text-[#111111] text-white p-2.5 cursor-pointer transition"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-300">
              <span>
                {galleryPhotos[lightboxIdx].author} · {galleryPhotos[lightboxIdx].createdAt}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    submitBoardItem({
                      action: "like",
                      board: "gallery",
                      itemId: galleryPhotos[lightboxIdx].id,
                    })
                  }
                  className="rounded-lg bg-white/15 hover:bg-[#FDE047] hover:text-[#111111] text-white px-3 py-1.5 font-black cursor-pointer transition"
                >
                  ♥ {galleryPhotos[lightboxIdx].likes}
                </button>
                {galleryPhotos[lightboxIdx].imageUrl && (
                  <a
                    href={galleryPhotos[lightboxIdx].imageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-white/15 hover:bg-white/25 text-white px-3 py-1.5 font-bold inline-flex items-center gap-1"
                  >
                    <span>{isEnUI ? "Original" : "원본 보기"}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            {galleryPhotos.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {galleryPhotos.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className={`w-16 h-11 rounded-lg overflow-hidden shrink-0 border-2 cursor-pointer transition ${
                      idx === lightboxIdx
                        ? "border-[#FDE047] opacity-100"
                        : "border-white/20 opacity-60 hover:opacity-100"
                    }`}
                  >
                    {p.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.imageUrl} alt={p.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full" style={{ background: p.fallbackGradient }} />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Video Modal (Real Embedded YouTube Player!) */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="nb-box bg-white max-w-2xl w-full p-4 sm:p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="rounded bg-[#FDE047] border border-[#18181B] px-2 py-0.5 text-xs font-black">
                  {activeVideo.tag}
                </span>
                <h3 className="text-base sm:text-lg font-black mt-1.5 leading-snug">
                  {activeVideo.title}
                </h3>
                <p className="text-xs font-bold text-stone-500">
                  {activeVideo.channel} · {activeVideo.duration} · {activeVideo.views}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="rounded-lg border border-stone-300 bg-white hover:bg-stone-100 p-1.5 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeVideo.youtubeId ? (
              <div className="aspect-video w-full rounded-xl overflow-hidden border-2 border-[#18181B] bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${encodeURIComponent(activeVideo.youtubeId)}?autoplay=1`}
                  title={activeVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full"
                />
              </div>
            ) : (
              <div
                className="h-44 rounded-xl border border-stone-200 flex flex-col items-center justify-center text-white gap-3 p-5 text-center"
                style={{ background: activeVideo.bg }}
              >
                <Play className="w-9 h-9 fill-white" />
                <p className="text-xs font-bold max-w-sm">
                  {pickLang(lang, {
                    ko: "YouTube에서 해당 대학 공식 투어 및 재학생 브이로그 영상을 바로 시청할 수 있습니다.",
                    en: "Watch official campus tours and student vlogs directly on YouTube.",
                    ja: "YouTubeで公式キャンパスツアーや在学生Vlogを視聴できます。",
                    zh: "可在 YouTube 直接观看该校官方校园导览与在读生 Vlog。",
                  })}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-black cursor-pointer"
              >
                {pickLang(lang, { ko: "닫기", en: "Close", ja: "閉じる", zh: "关闭" })}
              </button>
              <a
                href={
                  activeVideo.youtubeId
                    ? `https://www.youtube.com/watch?v=${encodeURIComponent(activeVideo.youtubeId)}`
                    : `https://www.youtube.com/results?search_query=${encodeURIComponent(
                        activeVideo.searchQuery
                      )}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-[#DC2626] text-white px-4 py-2 text-xs font-black inline-flex items-center gap-1.5"
              >
                <span>{pickLang(lang, { ko: "YouTube에서 보기", en: "Watch on YouTube", ja: "YouTubeで見る", zh: "在 YouTube 观看" })}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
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
            Loading university lounge...
          </div>
        </main>
      }
    >
      <UniversityLoungeDetailInner {...props} />
    </Suspense>
  );
}
