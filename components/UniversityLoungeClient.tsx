"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ExternalLink,
  MapPin,
  Play,
  ThumbsUp,
  MessageSquare,
  Bell,
  Camera,
  Database,
  Home,
  Briefcase,
  X,
  FilePlus2,
  BarChart3,
  Target,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { pickText, formatUniversityName } from "@/lib/i18n";
import UniversityEmblem from "@/components/UniversityEmblem";
import SchoolRawDbPanel from "@/components/SchoolRawDbPanel";
import type { UniversityProfile, AdmissionRecord, UniversityVideo } from "@/lib/types";
import type { ComputedComparison } from "@/lib/dataStore";

type TabKey = "free" | "db" | "notices" | "media" | "life" | "career";

export interface UniversityLoungeClientProps {
  slug?: string;
  initialUniversity?: UniversityProfile | null;
  initialComparisons?: ComputedComparison[];
  initialAdmissions?: AdmissionRecord[];
  initialRawCount?: number | null;
}

function UniversityLoungeDetailInner({
  slug: propSlug,
  initialUniversity = null,
  initialComparisons = [],
  initialAdmissions = [],
  initialRawCount = null,
}: UniversityLoungeClientProps) {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = propSlug || String(params.slug || "snu");
  const { lang, t } = useApp();

  const initialTabParam = searchParams.get("tab") as TabKey | null;
  const validTabs: TabKey[] = ["free", "db", "notices", "media", "life", "career"];
  const [activeTab, setActiveTab] = useState<TabKey>(
    initialTabParam && validTabs.includes(initialTabParam) ? initialTabParam : "free"
  );

  const [university, setUniversity] = useState<UniversityProfile | null>(initialUniversity);
  const [comparisons, setComparisons] = useState<ComputedComparison[]>(initialComparisons);
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>(initialAdmissions);
  const [schoolRawCount, setSchoolRawCount] = useState<number | null>(initialRawCount);
  const [loading, setLoading] = useState(!initialUniversity);

  // DC-style zero-login guest identity (persisted in localStorage)
  const [guestNick, setGuestNick] = useState("ㅇㅇ");
  const [guestPass, setGuestPass] = useState("");
  const [showWriteForm, setShowWriteForm] = useState(false);
  const [freeFilter, setFreeFilter] = useState<string>("ALL");
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [expandedNoticeId, setExpandedNoticeId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [boardNotice, setBoardNotice] = useState<string | null>(null);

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
        setBoardNotice(json.error || "요청 처리에 실패했습니다.");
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

  if (loading) {
    return (
      <main className="max-w-6xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-10 text-center text-sm font-black text-stone-600">
          대학 라운지를 불러오는 중입니다...
        </div>
      </main>
    );
  }

  if (!university) {
    return (
      <main className="max-w-6xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-10 text-center space-y-4">
          <h1 className="text-xl font-black">해당 대학 라운지를 찾을 수 없습니다.</h1>
          <Link href="/lounge" className="nb-btn inline-block bg-[#FDE047] px-5 py-2.5 text-xs font-black">
            ← 전체 대학 라운지
          </Link>
        </div>
      </main>
    );
  }

  const displayName = formatUniversityName(university.name, lang, university.countryCode);
  const rawTotalCount = schoolRawCount ?? admissions.length;
  const youtubeVideos = liveYoutube && liveYoutube.length > 0 ? liveYoutube : university.youtube;

  const tabs: Array<{ key: TabKey; label: string; icon: typeof Database; count: number }> = [
    {
      key: "free",
      label: "자유게시판",
      icon: MessageSquare,
      count: university.freePosts.length + university.notices.length,
    },
    { key: "db", label: "합격 DB · VS", icon: Database, count: rawTotalCount },
    {
      key: "notices",
      label: "공지 · 뉴스",
      icon: Bell,
      count: university.notices.length + university.news.length,
    },
    {
      key: "media",
      label: "캠퍼스 · 유튜브",
      icon: Camera,
      count: university.gallery.length + youtubeVideos.length,
    },
    { key: "life", label: "생활·장학 Q&A", icon: Home, count: university.lifeQA.length },
    { key: "career", label: "커리어·동문", icon: Briefcase, count: university.careerPosts.length },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 py-5 sm:py-6 space-y-5">
      {/* Compact Top Utility Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Link
            href="/lounge"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-3 py-1.5 font-black text-[#111111]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>전체 대학 라운지</span>
          </Link>
          <Link
            href="/map"
            className="rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-3 py-1.5 font-bold text-stone-700"
          >
            지도 보기
          </Link>
        </div>

        <a
          href={university.website}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-3 py-1.5 font-bold text-stone-700"
        >
          <span>공식 홈페이지</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Sleek, Clean University Header + Attached Single Tab Bar */}
      <section className="nb-box bg-white overflow-hidden">
        {/* Real Campus Photo Hero Strip (Wikimedia Commons) with Brand Color Fallback */}
        {university.coverPhotoUrl && !coverImgErr ? (
          <div className="relative h-36 sm:h-48 w-full overflow-hidden border-b-2 border-[#18181B] bg-stone-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={university.coverPhotoUrl}
              alt={`${university.name.en} campus`}
              onError={() => setCoverImgErr(true)}
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-xs font-bold text-white">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-black/60 backdrop-blur-sm border border-white/20 px-2.5 py-1">
                <MapPin className="w-3.5 h-3.5 text-[#FDE047]" />
                <span>
                  {university.city}, {university.country}
                </span>
              </span>
              <span className="hidden sm:inline-flex rounded-md bg-[#FDE047] text-[#111111] px-2 py-0.5 text-[11px] font-black">
                Cross-Admit Yield {university.yieldRate}%
              </span>
            </div>
          </div>
        ) : (
          <div className="h-2 w-full" style={{ backgroundColor: university.color }} />
        )}

        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <UniversityEmblem
              shortName={university.shortName}
              color={university.color}
              logoUrl={university.logoUrl}
              countryCode={university.countryCode}
              size="xl"
            />

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md bg-[#FDE047] border border-[#18181B] px-2 py-0.5 text-[11px] font-black text-[#111111]">
                  {university.region === "KR" ? "Study in Korea" : university.country}
                </span>
                {university.studyInKorea?.englishTrack && (
                  <span className="rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                    English Track
                  </span>
                )}
                {university.hasMedical && (
                  <span className="rounded-md bg-lime-100 border border-lime-300 px-2 py-0.5 text-[11px] font-bold text-lime-900">
                    Medical School
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111111] truncate">
                {displayName}
              </h1>

              <div className="text-xs sm:text-sm font-semibold text-stone-500 flex items-center gap-1.5 flex-wrap">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {university.name.en} · {university.city}, {university.country}
                </span>
              </div>
            </div>
          </div>

          {/* Right Compact Metrics + Primary Register CTA */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] px-3.5 py-2 text-center min-w-[92px]">
              <div className="text-[11px] font-bold text-stone-500">포함 합격 DB</div>
              <div className="text-lg font-black tabular text-[#111111]">
                {rawTotalCount.toLocaleString()}건
              </div>
            </div>
            <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] px-3.5 py-2 text-center min-w-[92px]">
              <div className="text-[11px] font-bold text-stone-500">동시합격 선택률</div>
              <div className="text-lg font-black tabular text-[#111111]">{university.yieldRate}%</div>
            </div>
            <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] px-3.5 py-2 text-center min-w-[88px]">
              <div className="text-[11px] font-bold text-stone-500">라운지 멤버</div>
              <div className="text-lg font-black tabular text-[#111111]">
                {university.members.toLocaleString()}
              </div>
            </div>
            <Link
              href={`/crossadmit/register?left=${encodeURIComponent(university.slug)}`}
              className="nb-btn bg-[#A3E635] text-[#111111] px-4 py-3 text-xs font-black inline-flex items-center gap-1.5"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>합격 기록 남기기</span>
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
                        ? `${displayName} 공식 입시 현황 (교육부 대학알리미 ${university.officialStats.year ?? 2026} 공시)`
                        : university.officialStats.acceptanceRate != null
                        ? `${displayName} Official Admissions Stats (${university.region === "US" ? "U.S. IPEDS" : "Official Disclosure"} ${university.officialStats.year ?? ""})`
                        : `${displayName} Official University Profile (${university.country} ${university.officialStats.year ?? ""})`}
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold text-stone-500">
                    출처: {university.officialStats.source || "정부·공공데이터 공식 공시"}
                  </span>
                </div>

                {university.officialStats.competitionRate != null ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                      <div className="text-[11px] font-bold text-stone-500">신입생 평균 경쟁률</div>
                      <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                        {university.officialStats.competitionRate}:1
                      </div>
                      {university.officialStats.fillRate != null && (
                        <div className="text-[11px] font-bold text-emerald-700 mt-0.5">
                          정원내 충원율 {university.officialStats.fillRate}%
                        </div>
                      )}
                    </div>

                    {university.officialStats.applied != null &&
                      university.officialStats.enrolled != null && (
                        <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                          <div className="text-[11px] font-bold text-stone-500">신입생 지원 / 입학</div>
                          <div className="text-base sm:text-lg font-black tabular text-[#111111] mt-0.5">
                            {university.officialStats.applied.toLocaleString()}명
                          </div>
                          <div className="text-[11px] font-bold text-stone-600 mt-0.5">
                            최종 입학 {university.officialStats.enrolled.toLocaleString()}명
                          </div>
                        </div>
                      )}

                    {university.officialStats.susiRatio != null &&
                      university.officialStats.jeongsiRatio != null && (
                        <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                          <div className="text-[11px] font-bold text-stone-500">수시 / 정시 비중</div>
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
                        <div className="text-[11px] font-bold text-stone-500">주요 전형별 비율</div>
                        <div className="text-xs font-black text-[#111111] mt-1 space-y-0.5 tabular">
                          {university.officialStats.hakjongRatio != null && (
                            <div>학종 {university.officialStats.hakjongRatio}%</div>
                          )}
                          {university.officialStats.gyogwaRatio != null && (
                            <div>교과 {university.officialStats.gyogwaRatio}%</div>
                          )}
                          {university.officialStats.suneungRatio != null && (
                            <div>수능 {university.officialStats.suneungRatio}%</div>
                          )}
                        </div>
                      </div>
                    )}

                    {university.officialStats.totalStudents != null && (
                      <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                        <div className="text-[11px] font-bold text-stone-500">전체 재학생 수</div>
                        <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                          {university.officialStats.totalStudents.toLocaleString()}명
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
                        <div className="text-[11px] font-bold text-stone-500">Total Enrollment (재학생)</div>
                        <div className="text-lg font-black tabular text-[#111111] mt-0.5">
                          {university.officialStats.totalStudents.toLocaleString()}
                        </div>
                      </div>
                    )}
                    {university.officialStats.acceptanceRate == null && (
                      <>
                        <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                          <div className="text-[11px] font-bold text-stone-500">Cross-Admit Yield</div>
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
                  <span>{displayName} 주요 동시합격 VS 통계 ({comparisons.length}개 조합)</span>
                </h2>
                <Link
                  href={`/raw?school=${encodeURIComponent(university.slug)}`}
                  className="text-xs font-black text-stone-600 hover:text-[#111111] hover:underline"
                >
                  전체 로우 데이터에서 비교 →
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
            {/* TAB 2: DC-Style Zero-Login 자유게시판 */}
            {activeTab === "free" && (
              <div className="space-y-4">
                {/* Top DC-Style Filter + Quick Write Toggle */}
                <div className="nb-box bg-white p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { k: "ALL", label: `전체글 (${university.notices.length + university.freePosts.length})` },
                      ...(university.notices.length > 0
                        ? [{ k: "NOTICE", label: `📢 공지 (${university.notices.length})` }]
                        : []),
                      { k: "HOT", label: "★ 개념글" },
                      { k: "일반", label: "일반" },
                      { k: "입시/합격", label: "입시/합격" },
                      { k: "생활/기숙사", label: "생활/기숙사" },
                      { k: "질문", label: "질문" },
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
                    className="nb-btn bg-[#A3E635] text-[#111111] px-3 py-1.5 text-xs font-black cursor-pointer"
                  >
                    {showWriteForm ? "글쓰기 닫기" : "✏️ 로그인 없이 글쓰기"}
                  </button>
                </div>

                {boardNotice && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900">
                    {boardNotice}
                  </div>
                )}

                {/* DC-Style Zero-Login Composer */}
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
                        user: guestNick.trim() || "ㅇㅇ",
                        password: guestPass.trim() || undefined,
                      });
                      if (ok) {
                        setNewPostTitle("");
                        setNewPostContent("");
                        setBoardNotice("글이 등록되어 Supabase DB에 저장되었습니다!");
                      }
                    }}
                    className="nb-box bg-white p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-stone-500">
                      <span>⚡ 로그인 없이 닉네임만으로 바로 작성할 수 있습니다 (디시 스타일 자유게시판)</span>
                      <span className="text-emerald-700 font-black">Supabase 실시간 저장</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-12 gap-2">
                      <select
                        value={newPostTag}
                        onChange={(e) => setNewPostTag(e.target.value)}
                        className="sm:col-span-3 rounded-lg border border-stone-300 bg-[#FAFAF9] px-2.5 py-2 text-xs font-black"
                      >
                        <option value="일반">말머리: 일반</option>
                        <option value="입시/합격">입시/합격</option>
                        <option value="생활/기숙사">생활/기숙사</option>
                        <option value="질문">질문</option>
                        <option value="수강/학점">수강/학점</option>
                        <option value="Study in KR">Study in KR</option>
                      </select>
                      <input
                        type="text"
                        value={guestNick}
                        onChange={(e) => updateGuestNick(e.target.value)}
                        placeholder="닉네임 (기본: ㅇㅇ)"
                        maxLength={20}
                        className="sm:col-span-4 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold focus:outline-none focus:border-[#18181B]"
                      />
                      <input
                        type="password"
                        value={guestPass}
                        onChange={(e) => setGuestPass(e.target.value)}
                        placeholder="비번 (선택·삭제용)"
                        maxLength={16}
                        className="col-span-2 sm:col-span-5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold focus:outline-none focus:border-[#18181B]"
                      />
                    </div>

                    <input
                      type="text"
                      value={newPostTitle}
                      onChange={(e) => setNewPostTitle(e.target.value)}
                      placeholder="제목을 입력하세요 (예: 기숙사 경쟁률 어떰?, 장학금 후기, 캠퍼스 맛집 추천...)"
                      className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-bold focus:outline-none focus:border-[#18181B]"
                    />

                    <textarea
                      value={newPostContent}
                      onChange={(e) => setNewPostContent(e.target.value)}
                      rows={3}
                      placeholder="본문 내용 (선택사항 — 제목만 짧게 써도 바로 올라갑니다)"
                      className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#18181B] resize-y"
                    />

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submitting || !newPostTitle.trim()}
                        className="nb-btn bg-[#18181B] text-[#FDE047] disabled:opacity-50 px-5 py-2 text-xs font-black cursor-pointer"
                      >
                        {submitting ? "등록 중..." : "로그인 없이 등록 →"}
                      </button>
                    </div>
                  </form>
                )}

                {/* DC-Style Compact Board List with Inline Expand + Comments + Like + Delete */}
                <div className="nb-box bg-white overflow-hidden">
                  <div className="hidden sm:grid sm:grid-cols-12 bg-[#FAFAF9] border-b border-stone-200 px-4 py-2 text-[11px] font-black text-stone-500">
                    <span className="col-span-2">말머리</span>
                    <span className="col-span-5">제목</span>
                    <span className="col-span-2">글쓴이</span>
                    <span className="col-span-2 text-center">날짜</span>
                    <span className="col-span-1 text-right">추천</span>
                  </div>

                  <div className="divide-y divide-stone-100">
                    {/* Pinned School Official Notices inside 전체글 & 공지 filter */}
                    {(freeFilter === "ALL" || freeFilter === "NOTICE") &&
                      university.notices.map((n) => {
                        const isNoticeOpen = expandedNoticeId === n.id;
                        return (
                          <article key={`notice-${n.id}`} className="bg-[#FFFDF2] transition">
                            <div
                              onClick={() => setExpandedNoticeId(isNoticeOpen ? null : n.id)}
                              className={`px-4 py-3 cursor-pointer hover:bg-[#FEF9C3]/70 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-2 items-center ${
                                isNoticeOpen ? "bg-[#FEF9C3]/60" : ""
                              }`}
                            >
                              <div className="sm:col-span-2 flex items-center gap-1 flex-wrap">
                                <span
                                  className={`rounded px-2 py-0.5 text-[11px] font-black border border-[#18181B] ${
                                    n.urgent
                                      ? "bg-[#FDE047] text-[#111111]"
                                      : "bg-[#A3E635] text-[#111111]"
                                  }`}
                                >
                                  📢 공지
                                </span>
                                {n.dday && (
                                  <span className="rounded bg-[#18181B] text-[#FDE047] px-1.5 py-0.5 text-[10px] font-black tabular">
                                    {n.dday}
                                  </span>
                                )}
                              </div>
                              <div className="sm:col-span-5 text-xs sm:text-sm font-black text-[#111111] flex items-center gap-1.5 min-w-0">
                                <span className="truncate">{pickText(n.title, lang)}</span>
                              </div>
                              <div className="sm:col-span-2 text-xs font-bold text-stone-600 truncate">
                                {n.source || university.shortName}
                              </div>
                              <div className="sm:col-span-2 sm:text-center text-[11px] font-semibold text-stone-500 tabular">
                                {n.date}
                              </div>
                              <div className="sm:col-span-1 sm:text-right text-[11px] font-black text-amber-700">
                                {n.tag || "공식"}
                              </div>
                            </div>

                            {isNoticeOpen && (
                              <div className="px-4 pb-4 pt-2 bg-[#FFFBEB] border-t border-amber-200 space-y-2.5">
                                <div className="text-xs sm:text-sm font-medium text-stone-800 whitespace-pre-line leading-relaxed">
                                  {pickText(n.summary, lang)}
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                                  <span className="font-bold text-stone-500">
                                    학교 공식 공지사항 · {n.source} ({n.date})
                                  </span>
                                  <a
                                    href={n.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#18181B] bg-white hover:bg-[#FDE047] px-3 py-1 font-black text-[#111111]"
                                  >
                                    <span>공식 원문 보기</span>
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                </div>
                              </div>
                            )}
                          </article>
                        );
                      })}

                    {freeFilter !== "NOTICE" &&
                      university.freePosts
                        .filter((post) => {
                          if (freeFilter === "ALL") return true;
                          if (freeFilter === "HOT") return post.likes >= 3;
                          return post.tag === freeFilter;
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
                                <h3 className="text-xs sm:text-sm font-black text-[#111111] truncate">
                                  {post.title}
                                </h3>
                                {(post.comments > 0 || cmtList.length > 0) && (
                                  <span className="text-[11px] font-black text-rose-600 shrink-0 tabular">
                                    [{Math.max(post.comments, cmtList.length)}]
                                  </span>
                                )}
                              </div>

                              <div className="sm:col-span-2 flex items-center gap-1 text-xs text-stone-600 font-bold truncate">
                                <span className="truncate">{post.user}</span>
                                <span className="text-[10px] text-stone-400">({post.badge})</span>
                              </div>

                              <div className="sm:col-span-2 text-[11px] font-semibold text-stone-400 sm:text-center tabular">
                                {post.createdAt}
                              </div>

                              <div className="sm:col-span-1 text-xs font-black text-stone-700 sm:text-right tabular">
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
                                    본문 없이 제목만 작성된 글입니다. 아래에 댓글을 남겨보세요!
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
                                    <span>개추 (추천) {post.likes}</span>
                                  </button>

                                  {post.hasPassword && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const pw = window.prompt("작성 시 입력한 삭제 비밀번호를 입력하세요:");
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
                                      비번 삭제
                                    </button>
                                  )}
                                </div>

                                {/* DC-Style Anonymous Comments */}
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
                                        user: guestNick.trim() || "ㅇㅇ",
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
                                      placeholder={`${guestNick.trim() || "ㅇㅇ"}(으)로 익명 댓글 바로 달기...`}
                                      className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-[#18181B]"
                                    />
                                    <button
                                      type="submit"
                                      disabled={submitting}
                                      className="nb-btn bg-[#18181B] text-[#FDE047] px-3 py-1.5 text-xs font-black cursor-pointer shrink-0"
                                    >
                                      댓글 등록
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

            {/* TAB 3: 공지 · 뉴스 */}
            {activeTab === "notices" && (
              <div className="space-y-5">
                {university.notices.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-sm font-black text-stone-500 px-1">
                      학교 공식 공지사항 ({university.notices.length})
                    </h2>
                    {university.notices.map((n) => (
                      <article key={n.id} className="nb-box bg-white p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded px-2 py-0.5 font-black tabular border border-[#18181B] ${
                                n.urgent ? "bg-[#FDE047] text-[#111111]" : "bg-[#A3E635] text-[#111111]"
                              }`}
                            >
                              {n.dday}
                            </span>
                            <span className="rounded bg-stone-100 border border-stone-200 px-2 py-0.5 font-bold text-stone-700">
                              {n.tag}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-stone-400">
                            {n.source} · {n.date}
                          </span>
                        </div>
                        <h3 className="text-base font-black text-[#111111] leading-snug">
                          {pickText(n.title, lang)}
                        </h3>
                        <div className="rounded-xl bg-[#FAFAF9] border border-stone-200 p-3.5 text-xs sm:text-sm font-medium text-stone-700 leading-relaxed whitespace-pre-line">
                          {pickText(n.summary, lang)}
                        </div>
                        <div className="flex items-center justify-between text-xs pt-0.5">
                          <span className="font-bold text-stone-400">
                            {t.flag} {t.code} 요약
                          </span>
                          <a
                            href={n.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-3 py-1 font-black text-[#111111]"
                          >
                            <span>공식 원문</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {university.news.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-sm font-black text-stone-500 px-1">
                      캠퍼스 뉴스 ({university.news.length})
                    </h2>
                    <div className="nb-box bg-white divide-y divide-stone-100 overflow-hidden">
                      {university.news.map((item) => (
                        <article
                          key={item.id}
                          className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-50/70"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 font-bold text-sky-900">
                                {item.tag}
                              </span>
                              <span className="text-[11px] font-semibold text-stone-400">
                                {item.source} · {item.date}
                              </span>
                            </div>
                            <h3 className="text-sm sm:text-base font-black text-[#111111]">
                              {pickText(item.title, lang)}
                            </h3>
                          </div>
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-[#FEF9C3] px-3 py-1.5 text-xs font-black text-[#111111]"
                          >
                            <span>기사 원문</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: 캠퍼스 사진 · 유튜브 영상 */}
            {activeTab === "media" && (
              <div className="space-y-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newPhotoTitle.trim()) return;
                    await submitBoardItem({
                      board: "gallery",
                      title: newPhotoTitle,
                      imageUrl: newPhotoUrl.trim() || undefined,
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
                    placeholder="캠퍼스 사진 제목 (예: 도서관 앞 가을 풍경)"
                    className="sm:col-span-5 rounded-lg border border-stone-300 px-3 py-2 text-xs font-semibold"
                  />
                  <input
                    type="url"
                    value={newPhotoUrl}
                    onChange={(e) => setNewPhotoUrl(e.target.value)}
                    placeholder="이미지 URL (선택사항)"
                    className="sm:col-span-5 rounded-lg border border-stone-300 px-3 py-2 text-xs font-semibold"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="sm:col-span-2 nb-btn bg-[#18181B] text-[#FDE047] py-2 text-xs font-black cursor-pointer"
                  >
                    + 사진 등록
                  </button>
                </form>

                {university.gallery.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {university.gallery.map((g) => (
                      <div key={g.id} className="nb-box bg-white overflow-hidden">
                        <div
                          className="h-48 relative p-4 flex flex-col justify-between text-white border-b border-stone-200"
                          style={{ background: g.fallbackGradient }}
                        >
                          {g.imageUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={g.imageUrl}
                              alt={g.title}
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = "none";
                              }}
                              className="absolute inset-0 w-full h-full object-cover opacity-80"
                            />
                          )}
                          <div className="relative z-10 flex justify-between items-center">
                            <span className="rounded bg-[#111111]/80 text-[#FDE047] px-2 py-0.5 text-xs font-bold">
                              {g.author}
                            </span>
                            <span className="text-2xl">{g.icon}</span>
                          </div>
                          <div className="relative z-10 rounded bg-[#111111]/80 px-2.5 py-1 inline-block self-start text-sm font-black">
                            {g.title}
                          </div>
                        </div>
                        <div className="p-3 flex items-center justify-between text-xs font-bold">
                          <span className="text-stone-400">{g.createdAt}</span>
                          <button
                            type="button"
                            onClick={() =>
                              submitBoardItem({ action: "like", board: "gallery", itemId: g.id })
                            }
                            className="rounded-md border border-stone-200 bg-stone-50 hover:bg-[#FEF9C3] px-2.5 py-1 font-black cursor-pointer tabular"
                          >
                            추천 {g.likes}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* REAL PLAYABLE YOUTUBE VIDEOS + ZERO-LOGIN SHARE */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm sm:text-base font-black text-[#111111] px-1">
                      🎬 {displayName} 캠퍼스 투어 · 합격 브이로그 유튜브 ({youtubeVideos.length})
                    </h2>
                    <a
                      href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                        `${university.name.en} campus tour student vlog`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-black text-stone-600 hover:text-[#111111] inline-flex items-center gap-1"
                    >
                      <span>YouTube에서 더 찾기</span>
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
                        user: guestNick.trim() || "ㅇㅇ",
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
                      placeholder="로그인 없이 추천 유튜브 링크 붙여넣기 (https://youtu.be/...)"
                      className="sm:col-span-6 rounded-lg border border-stone-300 px-3 py-2 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={newYoutubeTitle}
                      onChange={(e) => setNewYoutubeTitle(e.target.value)}
                      placeholder="영상 설명/제목 (선택)"
                      className="sm:col-span-4 rounded-lg border border-stone-300 px-3 py-2 text-xs font-semibold"
                    />
                    <button
                      type="submit"
                      disabled={submitting || !newYoutubeUrl.trim()}
                      className="sm:col-span-2 nb-btn bg-[#DC2626] text-white disabled:opacity-50 py-2 text-xs font-black cursor-pointer"
                    >
                      + 유튜브 공유
                    </button>
                  </form>

                  {youtubeLoading && youtubeVideos.every((v) => !v.youtubeId) ? (
                    <div className="nb-box bg-white p-8 text-center text-xs font-black text-stone-500">
                      {displayName} 실제 YouTube 캠퍼스·입시 영상을 불러오는 중입니다...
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
                    await submitBoardItem({ board: "life", title: newQuestion, tag: "생활·장학" });
                    setNewQuestion("");
                  }}
                  className="nb-box bg-white p-4 flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    value={newQuestion}
                    onChange={(e) => setNewQuestion(e.target.value)}
                    placeholder="기숙사, 비자(D-2/F-1), 장학금(GKS/FA) 관련 질문을 남겨보세요..."
                    className="flex-1 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black cursor-pointer shrink-0"
                  >
                    질문 등록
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
                        도움됨 {qa.likes}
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
                    await submitBoardItem({ board: "career", title: newCareerTitle, tag: "커리어·동문" });
                    setNewCareerTitle("");
                  }}
                  className="nb-box bg-white p-4 flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    value={newCareerTitle}
                    onChange={(e) => setNewCareerTitle(e.target.value)}
                    placeholder="인턴십, 취업, 대학원 진학, 동문 네트워킹 소식을 공유하세요..."
                    className="flex-1 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black cursor-pointer shrink-0"
                  >
                    글 올리기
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
                        추천 {c.likes}
                      </button>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Clean Right Sidebar */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Quick Spec Matcher CTA */}
            <div className="nb-box bg-[#FDE047] text-[#111111] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-black">
                <Target className="w-4 h-4" />
                <span>내 스펙 유사 합격·불합격자 매칭</span>
              </div>
              <p className="text-xs font-bold text-[#111111]/85 leading-relaxed">
                내 GPA·SAT·내신으로 {displayName}에 합격/대기/불합격한 실제 지원자 사례를 비교해 보세요.
              </p>
              <Link
                href={`/match?school=${encodeURIComponent(university.slug)}`}
                className="block w-full text-center rounded-lg bg-[#18181B] hover:bg-stone-800 text-[#FDE047] py-2 text-xs font-black"
              >
                {university.shortName} 유사 스펙 매칭 →
              </Link>
            </div>

            {/* Top VS Matchups Preview in Sidebar */}
            {comparisons.length > 0 && (
              <div className="nb-box bg-white p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-[#111111]">인기 복수합격 VS</h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("db")}
                    className="text-[11px] font-bold text-stone-500 hover:text-[#111111] underline cursor-pointer"
                  >
                    전체 {comparisons.length}개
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
                  <span>{university.shortName} 합격 · 복수합격 DB</span>
                </span>
                <span className="tabular">{rawTotalCount.toLocaleString()}건</span>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                {displayName} 최종 등록 및 동시합격 전체 로우 데이터와 스펙을 바로 확인하세요.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("db")}
                className="w-full rounded-lg bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] py-2 text-xs font-black cursor-pointer"
              >
                합격 DB · VS 탭 보기 →
              </button>
            </div>

            {university.studyInKorea && (
              <div className="nb-box bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-[#111111]">Study in Korea 핵심 정보</h3>
                  <span className="rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[11px] font-black tabular">
                    {university.studyInKorea.deadlineLabel}
                  </span>
                </div>
                <div className="rounded-xl bg-[#FAFAF9] border border-stone-200 p-3 text-xs space-y-1.5 font-medium text-stone-700">
                  <div>
                    <strong className="text-[#111111]">영어 트랙:</strong>{" "}
                    {university.studyInKorea.englishTrack ? "운영 중" : "일부 강의"}
                  </div>
                  <div>
                    <strong className="text-[#111111]">GKS 장학:</strong>{" "}
                    {university.studyInKorea.gksAvailable ? "지원 가능" : "별도 문의"}
                  </div>
                  <div>
                    <strong className="text-[#111111]">어학 요건:</strong>{" "}
                    {university.studyInKorea.topikRequirement}
                  </div>
                  <div>
                    <strong className="text-[#111111]">등록금 참고:</strong>{" "}
                    {university.studyInKorea.tuitionSummary}
                  </div>
                </div>
              </div>
            )}

            <div className="nb-box bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-black text-[#111111]">
                  주요 학과 ({university.majors.length})
                </h3>
                <span className="text-[10px] font-bold text-stone-400">클릭 시 학과별 합격 DB</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {university.majors.map((m) => {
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
                      className="inline-flex items-center gap-1.5 rounded-md text-xs font-bold bg-[#FAFAF9] hover:bg-[#FEF9C3] border border-stone-200 hover:border-[#18181B] px-2 py-1 text-stone-700 hover:text-[#111111] transition"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${trackDot}`} />
                      <span>{lang === "ko" ? m.name : m.nameEn}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="nb-box bg-white p-4 space-y-2.5">
              <h3 className="text-xs font-black text-[#111111]">다른 인기 대학 라운지</h3>
              <div className="grid grid-cols-2 gap-2 text-xs font-black">
                {[
                  { slug: "snu", label: "서울대" },
                  { slug: "yonsei", label: "연세대" },
                  { slug: "korea", label: "고려대" },
                  { slug: "skku", label: "성균관대" },
                  { slug: "kaist", label: "KAIST" },
                  { slug: "harvard", label: "Harvard" },
                ].map((s) => (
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
                  YouTube에서 해당 대학 공식 투어 및 재학생 브이로그 영상을 바로 시청할 수 있습니다.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-black cursor-pointer"
              >
                닫기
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
                <span>YouTube에서 보기</span>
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
            대학 라운지를 불러오는 중입니다...
          </div>
        </main>
      }
    >
      <UniversityLoungeDetailInner {...props} />
    </Suspense>
  );
}
