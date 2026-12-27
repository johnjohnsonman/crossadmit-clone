"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  Database,
  FilePlus2,
  GraduationCap,
  Sparkles,
  Trash2,
  Trophy,
  X,
  Star,
  EyeOff,
} from "lucide-react";
import type { Comment } from "@/lib/types";
import { useApp } from "@/components/AppContext";
import { getUi12, fmt12, localizeAdmissionType, localizeAppliedLabel } from "@/lib/locales12";
import AdmissionComments from "@/components/admission/AdmissionComments";
import LikeButton from "@/components/admission/LikeButton";
import UniversityEmblem from "@/components/UniversityEmblem";

export interface AdmissionDetailSchool {
  nameKo: string;
  nameEn: string;
  shortName: string;
  slug?: string;
  color: string;
  logoUrl?: string;
  country?: string;
  city?: string;
  countryCode?: string;
  region?: string;
  major?: string;
  isEnrolled: boolean;
}

export interface AdmissionDetailRelated {
  id: string;
  major: string;
  year: number;
  admissionType: string;
  offers: number;
  shortName: string;
  color: string;
  logoUrl?: string;
}

export interface AdmissionDetailViewProps {
  recordId: string;
  isUserSubmitted?: boolean;
  hasPassword?: boolean;
  primaryUniSlug?: string;
  primaryUniNameKo?: string;
  primaryUniNameEn?: string;
  status: string;
  year: number;
  admissionType: string;
  major: string;
  username: string;
  likes: number;
  offerSchools: AdmissionDetailSchool[];
  waitlistedResolved: Array<{ nameKo: string; nameEn: string; slug?: string }>;
  appliedResolved?: Array<{ nameKo: string; nameEn: string; slug?: string }>;
  rejectedResolved: Array<{ nameKo: string; nameEn: string; slug?: string }>;
  formattedTestScore: string;
  gpa?: {
    unweighted?: string;
    weighted?: string;
    ap?: string[];
    dualEnrollment?: string;
  };
  scholarshipEntry?: string;
  activities: string[];
  review: string;
  comments: Comment[];
  relatedRecords: AdmissionDetailRelated[];
}

export default function AdmissionDetailView({
  recordId,
  isUserSubmitted = false,
  hasPassword = false,
  primaryUniSlug,
  primaryUniNameKo,
  primaryUniNameEn,
  status,
  year,
  admissionType,
  major,
  username,
  likes,
  offerSchools,
  waitlistedResolved,
  appliedResolved = [],
  rejectedResolved,
  formattedTestScore,
  gpa,
  scholarshipEntry,
  activities,
  review,
  comments,
  relatedRecords,
}: AdmissionDetailViewProps) {
  const router = useRouter();
  const { lang } = useApp();
  const isKo = lang === "ko";
  const ui = getUi12(lang);

  const [isOwnerBrowser, setIsOwnerBrowser] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePw, setDeletePw] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPicked, setAdminPicked] = useState(false);
  const [adminBadge, setAdminBadge] = useState("인기 추천");
  const [adminMsg, setAdminMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j?.isAdmin) {
          setIsAdmin(true);
          fetch("/api/admissions/engage")
            .then((er) => er.json())
            .then((ej) => {
              const hit = (ej?.popularPicks || []).find(
                (p: { recordId: string; badge?: string }) => p.recordId === recordId
              );
              if (hit) {
                setAdminPicked(true);
                if (hit.badge) setAdminBadge(hit.badge);
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, [recordId]);

  const handleAdminPickToggle = async () => {
    setAdminMsg(null);
    const next = !adminPicked;
    const res = await fetch("/api/admin/picks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: next ? "add" : "remove",
        recordId,
        badge: adminBadge.trim() || "인기 추천",
      }),
    });
    if (res.ok) {
      setAdminPicked(next);
      setAdminMsg(next ? "⭐ 인기 DB에 등록되었습니다!" : "인기 DB에서 해제되었습니다.");
    }
  };

  const handleAdminHide = async () => {
    const res = await fetch("/api/admin/hidden", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "hide", recordId }),
    });
    if (res.ok) {
      setAdminMsg("🙈 이 기록이 라이브 목록에서 숨김 처리되었습니다.");
    }
  };

  useEffect(() => {
    if (!isUserSubmitted || typeof window === "undefined") return;
    try {
      const mine = JSON.parse(window.localStorage.getItem("ca_my_records_v1") || "{}") as Record<
        string,
        boolean
      >;
      const suffix = recordId.replace(/^user-(?:ca|adm)-/, "");
      if (mine[recordId] || mine[`user-ca-${suffix}`] || mine[`user-adm-${suffix}`]) {
        setIsOwnerBrowser(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [isUserSubmitted, recordId]);

  const handleDeleteRecord = async () => {
    if (deleting) return;
    setDeleteErr("");
    if (!isOwnerBrowser && deletePw.trim().length < 4) {
      setDeleteErr(isKo ? "삭제 비밀번호(4자 이상)를 입력해 주세요." : "Enter your 4+ char delete password.");
      return;
    }
    setDeleting(true);
    try {
      const authorToken =
        typeof window !== "undefined" ? window.localStorage.getItem("ca_author_token_v1") || "" : "";
      const res = await fetch("/api/crossadmit", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: recordId,
          ...(deletePw.trim() ? { password: deletePw.trim() } : {}),
          ...(authorToken ? { authorToken } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDeleteErr(json.error || (isKo ? "삭제에 실패했습니다." : "Could not delete record."));
        setDeleting(false);
        return;
      }
      try {
        const mine = JSON.parse(window.localStorage.getItem("ca_my_records_v1") || "{}") as Record<
          string,
          boolean
        >;
        const suffix = recordId.replace(/^user-(?:ca|adm)-/, "");
        delete mine[recordId];
        delete mine[`user-ca-${suffix}`];
        delete mine[`user-adm-${suffix}`];
        window.localStorage.setItem("ca_my_records_v1", JSON.stringify(mine));
      } catch {
        // ignore
      }
      router.push("/raw");
      router.refresh();
    } catch {
      setDeleteErr(isKo ? "네트워크 오류가 발생했습니다." : "Network error.");
      setDeleting(false);
    }
  };

  const isRejectedStatus = status === "불합격";
  const isWaitlistStatus = status === "대기";
  const isAppliedStatus = status === "지원";
  const isPositiveStatus = !isRejectedStatus && !isWaitlistStatus && !isAppliedStatus;
  const totalOfferCount = isPositiveStatus ? offerSchools.length : 0;
  const primary = offerSchools[0];
  const coAdmittedSchools = offerSchools.filter((s) => !s.isEnrolled);

  const schoolDisplay = (s: { nameKo: string; nameEn: string; region?: string }) =>
    isKo ? (s.region === "KR" ? s.nameKo : s.nameEn || s.nameKo) : s.nameEn || s.nameKo;

  const schoolSub = (s: { nameKo: string; nameEn: string; region?: string }) => {
    if (isKo) return s.region === "KR" && s.nameEn && s.nameEn !== s.nameKo ? s.nameEn : undefined;
    return s.nameKo && s.nameKo !== s.nameEn && s.region === "KR" ? s.nameKo : undefined;
  };

  const displayAdmissionType = (raw: string) => localizeAdmissionType(raw, lang);
  const displayUsername = username === "익명" && !isKo ? ui.common.anonymous : username;

  return (
    <main className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Top Navigation & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-stone-500">
          <Link
            href="/raw"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-3 py-1.5 text-xs font-black text-[#111111]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{ui.raw.allRawBtn}</span>
          </Link>
          {primaryUniSlug && (
            <Link
              href={`/raw?left=${encodeURIComponent(primaryUniSlug)}`}
              className="hover:text-[#111111] hover:underline"
            >
              {isKo
                ? `${primaryUniNameKo || primary.nameKo} 합격 기록 모음`
                : `${primaryUniNameEn || primary.nameEn} Admissions Archive`}
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isUserSubmitted && (isOwnerBrowser || hasPassword) && (
            <button
              type="button"
              onClick={() => {
                setDeleteOpen((v) => !v);
                setDeleteErr("");
              }}
              className="rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isKo ? "기록 삭제" : "Delete"}</span>
            </button>
          )}
          <Link
            href="/crossadmit/register"
            className="nb-btn bg-[#A3E635] text-[#111111] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>{ui.raw.submitMyDecision}</span>
          </Link>
        </div>
      </div>

      {/* Admin-Only Quick Curate & Hide Floating Bar (Invisible to normal users!) */}
      {isAdmin && (
        <div className="rounded-xl border-2 border-[#18181B] bg-[#FEFCE8] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[10px] font-black">
              ADMIN
            </span>
            <input
              type="text"
              value={adminBadge}
              onChange={(e) => setAdminBadge(e.target.value.slice(0, 24))}
              placeholder="인기 배지 (예: 의대 4관왕)"
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold w-36"
            />
            <button
              type="button"
              onClick={() => void handleAdminPickToggle()}
              className={`rounded-lg border px-3 py-1 font-black inline-flex items-center gap-1 cursor-pointer ${
                adminPicked
                  ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${adminPicked ? "fill-current" : ""}`} />
              <span>{adminPicked ? "인기 DB 픽 해제" : "인기 DB로 픽"}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleAdminHide()}
              className="rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 px-3 py-1 font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>오염 DB 숨김</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            {adminMsg && <span className="font-black text-emerald-700">{adminMsg}</span>}
            <Link href="/admin" className="underline font-black text-stone-600 hover:text-[#111111]">
              어드민 열기 →
            </Link>
          </div>
        </div>
      )}

      {/* Inline Owner / Password Delete Confirmation Panel */}
      {deleteOpen && isUserSubmitted && (
        <div className="rounded-xl border-2 border-rose-500 bg-rose-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-sm font-black text-rose-900">
              {isKo ? "이 입시 기록을 영구 삭제할까요?" : "Permanently delete this record?"}
            </div>
            <p className="text-xs font-semibold text-rose-700">
              {isOwnerBrowser
                ? isKo
                  ? "작성한 브라우저로 확인되어 비밀번호 없이 바로 삭제할 수 있습니다."
                  : "Verified from your browser — click confirm to delete immediately."
                : isKo
                ? "등록 시 설정한 삭제 비밀번호(4자 이상)를 입력해 주세요."
                : "Enter the delete password you set when submitting."}
            </p>
            {deleteErr && <p className="text-xs font-black text-rose-600">{deleteErr}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isOwnerBrowser && (
              <input
                type="password"
                value={deletePw}
                onChange={(e) => setDeletePw(e.target.value)}
                placeholder={isKo ? "삭제 비밀번호" : "Delete PIN"}
                className="rounded-lg border-2 border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-[#111111] w-36 focus:outline-none focus:border-rose-600"
              />
            )}
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleDeleteRecord()}
              className="rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white px-3.5 py-1.5 text-xs font-black cursor-pointer"
            >
              {deleting ? (isKo ? "삭제 중..." : "Deleting...") : isKo ? "삭제 확인" : "Confirm Delete"}
            </button>
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              className="rounded-lg border border-stone-300 bg-white hover:bg-stone-100 p-1.5 text-stone-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* MAIN CONTENT (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. PROUD OFFER SHOWCASE & ENROLLED HERO */}
          <section className="nb-box bg-white overflow-hidden">
            {/* Dark Status Ribbon */}
            <div className="bg-[#18181B] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {isRejectedStatus ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-rose-500 text-white px-2.5 py-0.5 text-xs font-black">
                    <span>✕ {ui.common.rejected}</span>
                  </span>
                ) : isWaitlistStatus ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 text-[#111111] px-2.5 py-0.5 text-xs font-black">
                    <span>⏳ {ui.common.waitlisted}</span>
                  </span>
                ) : isAppliedStatus ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-sky-500 text-white px-2.5 py-0.5 text-xs font-black">
                    <span>📝 {localizeAppliedLabel(lang)}</span>
                  </span>
                ) : totalOfferCount >= 2 ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-0.5 text-xs font-black">
                    <Trophy className="w-3.5 h-3.5" />
                    <span>
                      {totalOfferCount}{ui.common.offers}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#A3E635] text-[#111111] px-2.5 py-0.5 text-xs font-black">
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>{ui.common.admitted}</span>
                  </span>
                )}
                <span className="rounded bg-white/15 px-2 py-0.5 text-xs font-bold tabular">
                  {fmt12(ui.raw.classOf, { year })}
                </span>
                <span className="rounded bg-white/15 px-2 py-0.5 text-xs font-bold">
                  {displayAdmissionType(admissionType)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <LikeButton admissionId={recordId} initialLikes={likes} />
              </div>
            </div>

            {/* Primary Enrolled University Hero */}
            <div className="p-6 sm:p-8 border-b border-stone-200">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                <UniversityEmblem
                  shortName={primary.shortName}
                  color={primary.color}
                  logoUrl={primary.logoUrl}
                  countryCode={primary.countryCode}
                  size="xl"
                />

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                        isRejectedStatus
                          ? "bg-rose-600 text-white"
                          : isWaitlistStatus
                          ? "bg-amber-500 text-white"
                          : isAppliedStatus
                          ? "bg-sky-600 text-white"
                          : "bg-[#18181B] text-[#FDE047]"
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {status === "등록"
                          ? ui.raw.enrolledSchool
                          : isRejectedStatus
                          ? ui.raw.rejectedSchool
                          : isWaitlistStatus
                          ? ui.raw.waitlistedSchool
                          : isAppliedStatus
                          ? isKo
                            ? "지원 대학 (합격 미확정)"
                            : `${localizeAppliedLabel(lang)} (Pending)`
                          : ui.raw.admittedSchool}
                      </span>
                    </span>
                    {scholarshipEntry && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#A3E635] border border-[#18181B] text-[#111111] px-2.5 py-0.5 text-[11px] font-black">
                        <Award className="w-3.5 h-3.5" />
                        <span>{scholarshipEntry}</span>
                      </span>
                    )}
                  </div>

                  <div>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111111]">
                      {schoolDisplay(primary)}
                    </h1>
                    {(schoolSub(primary) || (primary.city && primary.country)) && (
                      <p className="text-sm font-semibold text-stone-500 mt-0.5">
                        {schoolSub(primary)}
                        {primary.city && primary.country
                          ? `${schoolSub(primary) ? " · " : ""}${primary.city}, ${primary.country}`
                          : ""}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs sm:text-sm">
                    <span className="rounded-lg bg-stone-100 border border-stone-200 px-2.5 py-1 font-black text-[#111111]">
                      {ui.raw.majorLabel}: {major}
                    </span>
                    <span className="text-xs font-bold text-stone-400">
                      {ui.raw.authorLabel}: {displayUsername}
                    </span>
                    {primary.slug && (
                      <Link
                        href={`/univ/${encodeURIComponent(primary.slug)}`}
                        className="inline-flex items-center gap-1 text-xs font-black text-stone-600 hover:text-[#111111] hover:underline ml-auto"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>{ui.raw.loungeBtn}</span>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 2. ALL ADMITTED SCHOOLS TROPHY LOGO WALL */}
            <div className="p-4 sm:p-8 bg-[#FAFAF9] border-b border-stone-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <h2 className="text-base sm:text-lg font-black text-[#111111]">
                    {isRejectedStatus
                      ? ui.raw.rejectedSchool
                      : isWaitlistStatus
                      ? ui.raw.waitlistedSchool
                      : isAppliedStatus
                      ? isKo
                        ? "지원 대학 (결과 미확정)"
                        : `${localizeAppliedLabel(lang)} School`
                      : totalOfferCount >= 2
                      ? fmt12(ui.raw.allAdmittedTitle, { n: totalOfferCount })
                      : ui.raw.admittedSchool}
                  </h2>
                </div>
                {totalOfferCount >= 2 && (
                  <span className="text-xs font-bold text-stone-500">
                    {ui.raw.coAdmitHint}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {offerSchools.map((school) => {
                  const vsHref =
                    !school.isEnrolled && primary.slug && school.slug
                      ? `/vs/${encodeURIComponent(primary.slug)}-vs-${encodeURIComponent(school.slug)}`
                      : school.slug
                      ? `/univ/${encodeURIComponent(school.slug)}`
                      : null;

                  const cardBody = (
                    <div
                      className={`h-full rounded-2xl p-3 sm:p-4 flex flex-col items-center text-center gap-2 transition ${
                        school.isEnrolled
                          ? "bg-white border-2 border-[#18181B] shadow-[3px_3px_0px_#18181B]"
                          : "bg-white border border-stone-200 hover:border-[#18181B] hover:shadow-[2px_2px_0px_#18181B]"
                      }`}
                    >
                      <div className="w-full flex items-center justify-between">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                            school.isEnrolled
                              ? "bg-[#18181B] text-[#FDE047]"
                              : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          }`}
                        >
                          {school.isEnrolled ? `✓ ${ui.common.enrolled}` : ui.common.admitted}
                        </span>
                        {school.countryCode && (
                          <span className="text-[10px] font-mono font-bold text-stone-400">
                            {school.countryCode}
                          </span>
                        )}
                      </div>

                      <UniversityEmblem
                        shortName={school.shortName}
                        color={school.color}
                        logoUrl={school.logoUrl}
                        countryCode={school.countryCode}
                        size="lg"
                      />

                      <div className="space-y-1 min-w-0 w-full">
                        <div className="text-sm font-black text-[#111111] leading-snug line-clamp-2">
                          {schoolDisplay(school)}
                        </div>
                        {schoolSub(school) && (
                          <div className="text-[11px] font-semibold text-stone-400 truncate">
                            {schoolSub(school)}
                          </div>
                        )}
                        {school.major && (
                          <div className="pt-0.5">
                            <span
                              className={`inline-block max-w-full truncate rounded-md px-2 py-0.5 text-[11px] font-black border ${
                                school.isEnrolled
                                  ? "bg-[#FEF9C3] border-[#18181B] text-[#111111]"
                                  : "bg-sky-50 border-sky-200 text-sky-900"
                              }`}
                              title={school.major}
                            >
                              {school.major}
                            </span>
                          </div>
                        )}
                      </div>

                      {!school.isEnrolled && primary.slug && school.slug && (
                        <div className="mt-auto pt-1 text-[11px] font-black text-stone-600 group-hover:text-[#111111]">
                          {primary.shortName} vs {school.shortName} →
                        </div>
                      )}
                    </div>
                  );

                  return vsHref ? (
                    <Link key={school.slug || school.nameEn} href={vsHref} className="group block h-full">
                      {cardBody}
                    </Link>
                  ) : (
                    <div key={school.slug || school.nameEn} className="h-full">
                      {cardBody}
                    </div>
                  );
                })}
              </div>

              {(waitlistedResolved.length > 0 || appliedResolved.length > 0 || rejectedResolved.length > 0) && (
                <div className="pt-4 border-t border-stone-200 space-y-2.5">
                  {waitlistedResolved.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-black text-amber-800 mr-1">
                        ⏳ {ui.common.waitlisted} ({waitlistedResolved.length}):
                      </span>
                      {waitlistedResolved.map((w) => {
                        const label = isKo ? w.nameKo : w.nameEn || w.nameKo;
                        return w.slug ? (
                          <Link
                            key={`wl-${w.slug}-${label}`}
                            href={`/raw?school=${encodeURIComponent(w.slug)}`}
                            className="rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2.5 py-1 text-xs font-bold text-amber-900"
                          >
                            {label}
                          </Link>
                        ) : (
                          <span
                            key={`wl-${label}`}
                            className="rounded-md bg-amber-50 border border-amber-300 px-2.5 py-1 text-xs font-bold text-amber-900"
                          >
                            {label}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {appliedResolved.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-black text-sky-800 mr-1">
                        📝 {localizeAppliedLabel(lang)} ({appliedResolved.length}):
                      </span>
                      {appliedResolved.map((ap) => {
                        const label = isKo ? ap.nameKo : ap.nameEn || ap.nameKo;
                        return ap.slug ? (
                          <Link
                            key={`apl-${ap.slug}-${label}`}
                            href={`/raw?school=${encodeURIComponent(ap.slug)}`}
                            className="rounded-md bg-sky-50 hover:bg-sky-100 border border-sky-300 px-2.5 py-1 text-xs font-bold text-sky-900"
                          >
                            {label}
                          </Link>
                        ) : (
                          <span
                            key={`apl-${label}`}
                            className="rounded-md bg-sky-50 border border-sky-300 px-2.5 py-1 text-xs font-bold text-sky-900"
                          >
                            {label}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {rejectedResolved.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-black text-rose-700 mr-1">
                        ✕ {ui.common.rejected} ({rejectedResolved.length}):
                      </span>
                      {rejectedResolved.map((j) => {
                        const label = isKo ? j.nameKo : j.nameEn || j.nameKo;
                        return j.slug ? (
                          <Link
                            key={`rej-${j.slug}-${label}`}
                            href={`/raw?school=${encodeURIComponent(j.slug)}`}
                            className="rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-800"
                          >
                            {label}
                          </Link>
                        ) : (
                          <span
                            key={`rej-${label}`}
                            className="rounded-md bg-rose-50 border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-800"
                          >
                            {label}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 3. SPECS, SCORES, ACTIVITIES & REVIEW */}
            <div className="p-4 sm:p-8 space-y-5 sm:space-y-6">
              {(formattedTestScore ||
                gpa?.unweighted ||
                gpa?.weighted ||
                (gpa?.ap && gpa.ap.length > 0) ||
                gpa?.dualEnrollment ||
                scholarshipEntry) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {formattedTestScore && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 space-y-1">
                      <div className="text-[11px] font-mono font-black text-stone-500">
                        {isKo ? "TEST SCORE / 시험 성적" : "TEST SCORE"}
                      </div>
                      <div className="text-base font-black text-[#111111]">
                        {formattedTestScore}
                      </div>
                    </div>
                  )}

                  {(gpa?.unweighted || gpa?.weighted || gpa?.dualEnrollment) && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 space-y-1">
                      <div className="text-[11px] font-mono font-black text-stone-500">
                        {isKo ? "GPA / 내신" : "GPA"}
                      </div>
                      <div className="text-base font-black text-[#111111] space-y-0.5">
                        {gpa?.unweighted && <div>{gpa.unweighted}</div>}
                        {gpa?.weighted && (
                          <div className="text-xs font-bold text-stone-600">
                            Weighted: {gpa.weighted}
                          </div>
                        )}
                        {gpa?.dualEnrollment && (
                          <div className="text-xs font-bold text-stone-600">
                            Dual Enrollment: {gpa.dualEnrollment}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {gpa?.ap && gpa.ap.length > 0 && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 space-y-2">
                      <div className="text-[11px] font-mono font-black text-stone-500">
                        {isKo ? "AP / IB / 심화 과목" : "AP / IB / ADVANCED COURSEWORK"}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {gpa.ap.map((ap, i) => (
                          <span
                            key={i}
                            className="rounded-md bg-white border border-stone-200 px-2 py-0.5 text-xs font-bold text-stone-800"
                          >
                            {ap}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {scholarshipEntry && (
                    <div className="rounded-xl border border-lime-300 bg-lime-50 p-4 space-y-1">
                      <div className="text-[11px] font-mono font-black text-lime-800">
                        {isKo ? "SCHOLARSHIP / 장학 · 재정보조" : "SCHOLARSHIP & FINANCIAL AID"}
                      </div>
                      <div className="text-base font-black text-lime-950">
                        {scholarshipEntry}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activities.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-mono font-black text-stone-500">
                    {isKo
                      ? "EXTRACURRICULARS & HIGHLIGHTS / 주요 활동 · 특기"
                      : "EXTRACURRICULARS & HIGHLIGHTS"}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {activities.map((item, i) => (
                      <span
                        key={i}
                        className="rounded-lg bg-stone-100 border border-stone-200 px-3 py-1.5 text-xs sm:text-sm font-semibold text-stone-800 leading-snug"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {review && (
                <div className="space-y-2">
                  <h3 className="text-xs font-mono font-black text-stone-500">
                    {ui.raw.decisionNoteTitle}
                  </h3>
                  <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-5 text-sm sm:text-base font-medium text-stone-800 leading-relaxed whitespace-pre-line">
                    {review}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Comments */}
          <AdmissionComments admissionId={recordId} comments={comments} />
        </div>

        {/* SIDEBAR (4 cols) */}
        <aside className="lg:col-span-4 space-y-5">
          {/* 1. Direct VS Matchup Shortcuts */}
          {coAdmittedSchools.length > 0 && primary.slug && (
            <section className="nb-box bg-white overflow-hidden">
              <div className="bg-[#18181B] text-[#FDE047] px-4 py-3 flex items-center gap-2 text-xs font-black">
                <BarChart3 className="w-4 h-4" />
                <span>
                  {isKo ? "이 합격자의 동시합격 VS 통계" : "Cross-Admit VS Matchups"}
                </span>
              </div>
              <div className="divide-y divide-stone-100">
                {coAdmittedSchools
                  .filter((s) => Boolean(s.slug))
                  .map((other) => (
                    <div key={other.slug} className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <UniversityEmblem
                            shortName={primary.shortName}
                            color={primary.color}
                            logoUrl={primary.logoUrl}
                            size="sm"
                          />
                          <span className="text-[10px] font-black text-stone-400">vs</span>
                          <UniversityEmblem
                            shortName={other.shortName}
                            color={other.color}
                            logoUrl={other.logoUrl}
                            size="sm"
                          />
                          <span className="text-xs font-black text-[#111111] truncate ml-1">
                            {primary.shortName} vs {other.shortName}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/vs/${encodeURIComponent(primary.slug!)}-vs-${encodeURIComponent(
                            other.slug!
                          )}`}
                          className="flex-1 text-center rounded-lg border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] py-1.5 text-[11px] font-black text-[#111111]"
                        >
                          {isKo ? "VS 통계 보기" : "View VS Stats"}
                        </Link>
                        <Link
                          href={`/raw?left=${encodeURIComponent(
                            primary.slug!
                          )}&right=${encodeURIComponent(other.slug!)}`}
                          className="flex-1 text-center rounded-lg border border-stone-300 bg-white hover:bg-stone-100 py-1.5 text-[11px] font-bold text-stone-700"
                        >
                          {isKo ? "로우 데이터 쫙 보기" : "Full Raw Data"}
                        </Link>
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {/* 2. Same-University Real Admissions */}
          {relatedRecords.length > 0 && (
            <section className="nb-box bg-white overflow-hidden">
              <div className="px-4 py-3 bg-[#FAFAF9] border-b border-stone-200 flex items-center justify-between">
                <h2 className="text-xs font-black text-[#111111] flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" />
                  <span>{ui.raw.relatedRecordsTitle}</span>
                </h2>
                {primary.slug && (
                  <Link
                    href={`/raw?left=${encodeURIComponent(primary.slug)}`}
                    className="text-[11px] font-black text-stone-500 hover:text-[#111111]"
                  >
                    {ui.common.all} →
                  </Link>
                )}
              </div>
              <div className="divide-y divide-stone-100">
                {relatedRecords.map((item) => (
                  <Link
                    key={item.id}
                    href={`/admissions/${encodeURIComponent(item.id)}`}
                    className="flex items-start gap-2.5 p-3.5 hover:bg-stone-50 transition"
                  >
                    <UniversityEmblem
                      shortName={item.shortName}
                      color={item.color}
                      logoUrl={item.logoUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-black text-[#111111] truncate">
                          {item.major}
                        </span>
                        <span className="text-[10px] font-black tabular text-stone-500 shrink-0">
                          {item.year}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 mt-1">
                        {item.offers >= 2 && (
                          <span className="rounded bg-[#FDE047] border border-[#18181B] px-1.5 py-0.2 text-[10px] font-black text-[#111111]">
                            {item.offers}{ui.common.offers}
                          </span>
                        )}
                        <span className="rounded bg-stone-100 px-1.5 py-0.2 text-[10px] font-bold text-stone-600">
                          {displayAdmissionType(item.admissionType)}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* 3. Contribute CTA */}
          <section className="nb-box bg-[#18181B] text-white p-5 space-y-3">
            <div className="text-sm font-black text-[#FDE047]">
              {ui.register.title}
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              {ui.register.subtitle}
            </p>
            <Link
              href="/crossadmit/register"
              className="block text-center rounded-xl bg-[#A3E635] text-[#111111] py-2.5 text-xs font-black"
            >
              {ui.raw.submitMyDecision} →
            </Link>
          </section>
        </aside>
      </div>
    </main>
  );
}
