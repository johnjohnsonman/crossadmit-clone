"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Coffee,
  ExternalLink,
  MessageSquare,
  Send,
  ShieldCheck,
  Star,
  Briefcase,
  Sparkles,
  Trash2,
  Zap,
  UserPlus,
} from "lucide-react";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { useRouteLang } from "./usePageEffectiveLang";
import UniversityEmblem from "./UniversityEmblem";
import type { ConnectMentor } from "@/lib/connectTypes";
import type { Lang } from "@/lib/types";

type PublicMentor = Omit<ConnectMentor, "privateContact" | "passwordHash" | "authorTokenHash">;

export default function ConnectProfileClient({
  mentor,
  related = [],
}: {
  mentor: PublicMentor;
  related?: PublicMentor[];
}) {
  const router = useRouter();
  const { lang: appLang } = useApp();
  const { unlocked: passUnlocked, tier: passTier } = usePassEntitlement();
  const routeLang = useRouteLang();
  const lang: Lang = routeLang || appLang || "ko";
  const isKo = lang === "ko";
  const isPaidPass = passUnlocked && (passTier === "season" || passTier === "pro");

  const ps = mentor.primarySchool;
  const primarySchoolName = isKo ? ps.name.ko : ps.name.en || ps.name.ko;
  const displayTags = isKo ? mentor.tagsKo : mentor.tagsEn.length ? mentor.tagsEn : mentor.tagsKo;

  const isLiveSelfMentor = mentor.id.startsWith("cm-live-");
  const [isOwnerBrowser, setIsOwnerBrowser] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePw, setDeletePw] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState("");

  useEffect(() => {
    if (!isLiveSelfMentor || typeof window === "undefined") return;
    try {
      const mine = JSON.parse(window.localStorage.getItem("ca_my_mentors_v1") || "{}") as Record<string, boolean>;
      if (mine[mentor.id]) setIsOwnerBrowser(true);
    } catch {
      // ignore
    }
  }, [isLiveSelfMentor, mentor.id]);

  const handleDeleteProfile = async () => {
    if (deleting) return;
    setDeleteErr("");
    setDeleting(true);
    try {
      const authorToken =
        typeof window !== "undefined" ? window.localStorage.getItem("ca_author_token_v1") || "" : "";
      const res = await fetch(`/api/connect/${encodeURIComponent(mentor.id)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: deletePw.trim() || undefined,
          authorToken: authorToken || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDeleteErr(json.error || (isKo ? "삭제에 실패했습니다." : "Failed to delete."));
        setDeleting(false);
        return;
      }
      router.push("/connect");
    } catch {
      setDeleteErr(isKo ? "네트워크 오류가 발생했습니다." : "Network error.");
      setDeleting(false);
    }
  };

  // Zero-login 1:1 connection request form state
  const [reqRole, setReqRole] = useState<"applicant" | "student" | "parent" | "exchange">("applicant");
  const [topic, setTopic] = useState(
    isKo ? "학과 분위기·커리큘럼 질문" : "Major curriculum & student life"
  );
  const [preferredFormat, setPreferredFormat] = useState<"text" | "video" | "offline">("text");
  const [requesterNick, setRequesterNick] = useState("");
  const [replyContact, setReplyContact] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    if (message.trim().length < 5) {
      setErrorMsg(isKo ? "궁금한 내용을 5자 이상 적어 주세요." : "Please write at least 5 characters.");
      return;
    }
    if (replyContact.trim().length < 3) {
      setErrorMsg(
        isKo
          ? "답변을 받으실 이메일 또는 오픈채팅 링크를 입력해 주세요."
          : "Please enter an email or contact handle so we can relay the mentor's reply."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/connect/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mentorId: mentor.id,
          requesterNick: requesterNick.trim() || undefined,
          requesterRole: reqRole,
          topic,
          preferredFormat,
          message: message.trim(),
          replyContact: replyContact.trim(),
          isPassHolder: isPaidPass,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || (isKo ? "요청 접수에 실패했습니다." : "Failed to send request."));
        return;
      }
      setRequestId(json.requestId);
    } catch {
      setErrorMsg(isKo ? "네트워크 오류가 발생했습니다." : "Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 py-5 sm:py-7 space-y-5">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Link
            href="/connect"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 font-bold text-stone-700 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isKo ? "커넥팅 목록" : "All Mentors"}</span>
          </Link>
          {ps.slug && (
            <Link
              href={`/univ/${encodeURIComponent(ps.slug)}`}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 font-bold text-stone-700 transition"
            >
              <span>{primarySchoolName}</span>
              <ExternalLink className="w-3 h-3 text-stone-400" />
            </Link>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          {isLiveSelfMentor && (isOwnerBrowser || mentor.hasPassword) && (
            <button
              type="button"
              onClick={() => setDeleteOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 px-2.5 py-1.5 text-xs font-bold text-rose-700 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isKo ? "내 프로필 삭제" : "Delete Profile"}</span>
            </button>
          )}
          <Link
            href={`/connect/apply${ps.slug ? `?school=${encodeURIComponent(ps.slug)}` : ""}`}
            className="text-xs font-bold text-stone-600 hover:text-[#111111] underline"
          >
            {isKo ? "나도 선배 멘토 등록하기 →" : "Become a Mentor →"}
          </Link>
        </div>
      </div>

      {deleteOpen && (
        <div className="nb-box bg-rose-50 border-rose-300 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs">
            <div className="font-black text-rose-900">
              {isKo ? "이 선배 프로필을 영구 삭제할까요?" : "Permanently delete this mentor profile?"}
            </div>
            <div className="text-rose-700 font-medium">
              {isOwnerBrowser
                ? isKo
                  ? "등록한 브라우저에서 확인되었습니다. 바로 삭제할 수 있습니다."
                  : "Verified from your posting browser — ready to delete."
                : isKo
                ? "등록 시 설정한 삭제 비밀번호를 입력해 주세요."
                : "Enter the delete PIN you set when publishing."}
            </div>
            {deleteErr && <p className="text-rose-700 font-black pt-1">{deleteErr}</p>}
          </div>
          <div className="flex items-center gap-2">
            {!isOwnerBrowser && (
              <input
                type="password"
                value={deletePw}
                onChange={(e) => setDeletePw(e.target.value)}
                placeholder={isKo ? "삭제 비밀번호" : "Delete PIN"}
                className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold w-36"
              />
            )}
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleDeleteProfile()}
              className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-black cursor-pointer disabled:opacity-50"
            >
              {deleting ? "..." : isKo ? "삭제 확인" : "Confirm Delete"}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT 8 COLS: MENTOR PROFILE, SCHOOLS, INTRO, REVIEWS, Q&A */}
        <div className="lg:col-span-8 space-y-4">
          <section className="nb-box bg-white p-5 sm:p-6 space-y-5">
            {/* Header */}
            <div className="flex items-start gap-4">
              <UniversityEmblem
                shortName={ps.shortName}
                color={ps.color}
                logoUrl={ps.logoUrl}
                countryCode={ps.countryCode}
                size="lg"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {mentor.tier === "live_2026" && (
                    <span className="rounded bg-[#A3E635] border border-[#18181B] px-2 py-0.5 text-[10px] font-black text-[#111111]">
                      NEW 2027
                    </span>
                  )}
                  {mentor.verifiedSchool && (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-[11px] font-black text-emerald-950">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{isKo ? "학교·학과 인증 완료" : "Verified School & Major"}</span>
                    </span>
                  )}
                  <span className="rounded bg-stone-100 border border-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-600">
                    {mentor.academicStatus === "graduated"
                      ? isKo
                        ? "졸업생"
                        : "Alumni"
                      : isKo
                      ? "재학생"
                      : "Student"}
                  </span>
                </div>

                <h1 className="text-xl sm:text-2xl font-black text-[#111111] leading-snug">
                  {primarySchoolName} · {ps.major}
                </h1>
                <p className="text-xs sm:text-sm font-bold text-stone-600">
                  {mentor.nickname}
                  {ps.year ? ` · ${ps.year}${isKo ? "학번/입학" : ""}` : ""}
                  {ps.admissionType ? ` · ${ps.admissionType}` : ""}
                </p>
              </div>
            </div>

            {/* Verified School & Co-Admit Record List */}
            <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 space-y-2.5">
              <div className="text-xs font-black text-stone-700">
                {isKo ? "🏫 등록 · 합격 학교 이력" : "🏫 Verified Schools & Admissions"}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {mentor.schools.map((s, idx) => {
                  const statusLabel =
                    s.status === "graduated"
                      ? isKo
                        ? "졸업"
                        : "Graduated"
                      : s.status === "enrolled"
                      ? isKo
                        ? "최종 등록"
                        : "Enrolled"
                      : s.status === "admitted"
                      ? isKo
                        ? "동시 합격"
                        : "Admitted"
                      : isKo
                      ? "지원"
                      : "Applied";
                  const badgeCls =
                    s.status === "enrolled" || s.status === "graduated"
                      ? "bg-[#18181B] text-[#FDE047]"
                      : "bg-emerald-100 text-emerald-950";
                  const inner = (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs hover:border-[#18181B] transition">
                      <div className="min-w-0">
                        <div className="font-black text-[#111111] truncate">
                          {isKo ? s.name.ko : s.name.en || s.name.ko}
                        </div>
                        {s.major && (
                          <div className="text-[11px] font-semibold text-stone-500 truncate">
                            {s.major}
                            {s.admissionType ? ` · ${s.admissionType}` : ""}
                          </div>
                        )}
                      </div>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-black shrink-0 ${badgeCls}`}>
                        {statusLabel}
                      </span>
                    </div>
                  );
                  return s.slug ? (
                    <Link key={`${s.slug}-${idx}`} href={`/univ/${encodeURIComponent(s.slug)}`}>
                      {inner}
                    </Link>
                  ) : (
                    <div key={`s-${idx}`}>{inner}</div>
                  );
                })}
              </div>
            </div>

            {/* Greeting & Intro */}
            {(mentor.greeting || mentor.intro) && (
              <div className="space-y-2.5">
                {mentor.greeting && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-black text-amber-950">
                    “{mentor.greeting}”
                  </div>
                )}
                {mentor.intro && (
                  <div className="text-sm leading-[1.8] text-stone-800 whitespace-pre-wrap break-words">
                    {mentor.intro}
                  </div>
                )}
              </div>
            )}

            {/* Consultation Topics / Tags */}
            {displayTags.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-black text-stone-600">
                  {isKo ? "💬 이런 이야기를 물어볼 수 있어요" : "💬 What You Can Ask"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {displayTags.map((tg) => (
                    <span
                      key={tg}
                      className="rounded-lg border border-stone-200 bg-[#FAFAF9] px-2.5 py-1 text-xs font-bold text-stone-700"
                    >
                      {tg}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Career Background (if any) */}
            {mentor.careers.length > 0 && (
              <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 space-y-2">
                <div className="text-xs font-black text-stone-700 inline-flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>{isKo ? "커리어 · 현직 경험" : "Career Background"}</span>
                </div>
                {mentor.careers.map((c, idx) => (
                  <div key={idx} className="text-xs space-y-0.5">
                    <div className="font-black text-[#111111]">
                      {c.org} · {c.role}
                    </div>
                    {c.comment && <p className="text-stone-600">{c.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* REAL PAST REVIEWS */}
          {mentor.reviews.length > 0 && (
            <section className="nb-box bg-white p-5 space-y-3">
              <h2 className="text-sm sm:text-base font-black text-[#111111] flex items-center gap-1.5">
                <Star className="w-4 h-4 text-amber-500 fill-current" />
                <span>
                  {isKo ? `실제 커넥팅 후기 (${mentor.reviews.length})` : `Verified Reviews (${mentor.reviews.length})`}
                </span>
              </h2>
              <div className="divide-y divide-stone-100">
                {mentor.reviews.map((rv) => (
                  <div key={rv.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-black text-[#111111]">{rv.title}</span>
                      <span className="text-stone-400 tabular">
                        {rv.author} · {rv.createdAt}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">{rv.content}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* PUBLIC Q&A */}
          {mentor.qnas.length > 0 && (
            <section className="nb-box bg-white p-5 space-y-3">
              <h2 className="text-sm sm:text-base font-black text-[#111111] flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4" />
                <span>{isKo ? `공개 Q&A (${mentor.qnas.length})` : `Public Q&A (${mentor.qnas.length})`}</span>
              </h2>
              <div className="space-y-3">
                {mentor.qnas.map((q) => (
                  <div key={q.id} className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3.5 space-y-2 text-xs sm:text-sm">
                    <div className="font-bold text-[#111111]">Q. {q.question}</div>
                    {q.answer && (
                      <div className="pl-3 border-l-2 border-[#18181B] text-stone-700">
                        A. {q.answer}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* RELATED MENTORS */}
          {related.length > 0 && (
            <section className="nb-box bg-white p-5 space-y-3">
              <h2 className="text-sm font-black text-[#111111]">
                {isKo ? "같은 학교 · 비슷한 분야의 다른 선배" : "More Mentors at Similar Schools"}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {related.map((rm) => (
                  <Link
                    key={rm.id}
                    href={`/connect/${encodeURIComponent(rm.id)}`}
                    className="rounded-xl border border-stone-200 hover:border-[#18181B] bg-[#FAFAF9] p-3 flex items-center gap-2.5 transition"
                  >
                    <UniversityEmblem
                      shortName={rm.primarySchool.shortName}
                      color={rm.primarySchool.color}
                      logoUrl={rm.primarySchool.logoUrl}
                      countryCode={rm.primarySchool.countryCode}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#111111] truncate">
                        {isKo ? rm.primarySchool.name.ko : rm.primarySchool.name.en}
                      </div>
                      <div className="text-[11px] font-semibold text-stone-500 truncate">
                        {rm.primarySchool.major} · {rm.nickname}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* RIGHT 4 COLS (STICKY): ZERO-LOGIN 1:1 CONNECTION REQUEST FORM */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
          <div className="nb-box bg-white p-5 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#FDE047] border border-[#18181B] px-2 py-0.5 text-[10px] font-black text-[#111111]">
                  <Coffee className="w-3 h-3" />
                  <span>{isKo ? "1:1 선배 연결 요청" : "1-on-1 Connect Request"}</span>
                </span>
                <span className="text-xs font-black text-stone-600">
                  {mentor.priceKrw > 0
                    ? isKo
                      ? `참고 ${mentor.priceKrw.toLocaleString()}원`
                      : `~$${Math.max(5, Math.round(mentor.priceKrw / 1350))}`
                    : isKo
                    ? "무료·협의"
                    : "Free / Flexible"}
                </span>
              </div>
              <h2 className="text-base font-black text-[#111111]">
                {isKo
                  ? `${mentor.nickname} 선배에게 물어보기`
                  : `Ask ${mentor.nickname} Directly`}
              </h2>
              <p className="text-xs text-stone-500 leading-relaxed">
                {isKo
                  ? "선결제 없이 먼저 요청을 보냅니다. 선배가 응답 가능 여부를 확인한 뒤 안전하게 연결해 드립니다."
                  : "No upfront payment. Send your question first — we confirm mentor availability before connecting."}
              </p>
            </div>

            {requestId ? (
              <div className="rounded-xl border-2 border-[#18181B] bg-[#A3E635] p-4 space-y-2.5 text-[#111111]">
                <div className="flex items-center gap-1.5 text-sm font-black">
                  <Sparkles className="w-4 h-4" />
                  <span>{isKo ? "연결 요청이 접수되었습니다!" : "Connection Request Sent!"}</span>
                </div>
                <p className="text-xs font-bold leading-relaxed">
                  {isKo
                    ? "선배 응답 가능 여부가 확인되면 남겨주신 연락처로 안내해 드립니다. 공개 게시판에서도 비슷한 선배들에게 바로 질문해 보세요."
                    : "We'll reach out via your contact info once the mentor confirms availability."}
                </p>
                <div className="text-[11px] font-mono opacity-80">ID: {requestId}</div>
                <div className="flex gap-2 pt-1">
                  <Link
                    href="/connect"
                    className="nb-btn bg-[#18181B] text-[#FDE047] px-3 py-1.5 text-xs font-black"
                  >
                    {isKo ? "다른 선배 둘러보기" : "Browse Mentors"}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setRequestId(null);
                      setMessage("");
                    }}
                    className="rounded-lg border border-[#18181B] bg-white px-3 py-1.5 text-xs font-black cursor-pointer"
                  >
                    {isKo ? "추가 요청" : "Send Another"}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="space-y-3">
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { k: "applicant" as const, ko: "수험생", en: "Applicant" },
                      { k: "student" as const, ko: "대학생/편입", en: "Student" },
                      { k: "exchange" as const, ko: "유학/교환", en: "Abroad" },
                      { k: "parent" as const, ko: "학부모", en: "Parent" },
                    ] as const
                  ).map((r) => (
                    <button
                      key={r.k}
                      type="button"
                      onClick={() => setReqRole(r.k)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-bold cursor-pointer ${
                        reqRole === r.k
                          ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                          : "bg-stone-50 text-stone-600 border-stone-200"
                      }`}
                    >
                      {isKo ? r.ko : r.en}
                    </button>
                  ))}
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-black text-stone-600">
                    {isKo ? "희망 연결 방식" : "Preferred Format"}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { k: "text" as const, ko: "💬 텍스트", en: "💬 Text" },
                        { k: "video" as const, ko: "☕ 화상·음성", en: "☕ Video" },
                        { k: "offline" as const, ko: "🏫 캠퍼스", en: "🏫 Campus" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.k}
                        type="button"
                        onClick={() => setPreferredFormat(f.k)}
                        className={`rounded-lg border py-1.5 text-[11px] font-bold cursor-pointer ${
                          preferredFormat === f.k
                            ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                            : "bg-white text-stone-600 border-stone-200"
                        }`}
                      >
                        {isKo ? f.ko : f.en}
                      </button>
                    ))}
                  </div>
                </div>

                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 bg-[#FAFAF9] px-3 py-2 text-xs font-bold"
                >
                  {(isKo
                    ? [
                        "학과 분위기·커리큘럼 질문",
                        "입시·면접·지원 전략 상담",
                        "유학·교환학생·어학·생활비",
                        "졸업 후 취업·대학원 진로",
                        "복수합격 학교 선택 고민",
                      ]
                    : [
                        "Major curriculum & student life",
                        "Admissions & application strategy",
                        "Study abroad / Exchange / Housing",
                        "Career placement & grad school",
                        "Cross-admit school decision",
                      ]
                  ).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>

                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={4}
                  placeholder={
                    isKo
                      ? `${ps.major}에 대해 궁금한 점, 고민 중인 학교 비교 등을 편하게 적어주세요.`
                      : `Write what you want to ask about ${ps.major} at ${primarySchoolName}...`
                  }
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium resize-y focus:outline-none focus:border-[#18181B]"
                />

                <input
                  type="text"
                  value={requesterNick}
                  onChange={(e) => setRequesterNick(e.target.value.slice(0, 24))}
                  placeholder={isKo ? "닉네임 (선택 · 비우면 익명)" : "Nickname (optional)"}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium"
                />

                <div className="space-y-1">
                  <input
                    type="text"
                    value={replyContact}
                    onChange={(e) => setReplyContact(e.target.value.slice(0, 100))}
                    placeholder={
                      isKo
                        ? "답변받을 이메일 또는 오픈카톡 (비공개 · 필수)"
                        : "Your email for reply (private · required)"
                    }
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold focus:outline-none focus:border-[#18181B]"
                  />
                  <p className="text-[10.5px] text-stone-400 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                    <span>
                      {isKo
                        ? "연락처는 공개되지 않으며 연결 안내 용도로만 사용됩니다."
                        : "Never shown publicly — used only to notify you."}
                    </span>
                  </p>
                </div>

                {isPaidPass && (
                  <div className="rounded-lg border border-[#18181B] bg-[#FEFCE8] px-3 py-1.5 text-[11px] font-black text-[#111111] flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>
                      {isKo
                        ? "⚡ CrossAdmit Pass 보유자 우선 연결 요청이 자동 적용됩니다"
                        : "⚡ CrossAdmit Pass Priority Request applied automatically"}
                    </span>
                  </div>
                )}

                {errorMsg && <p className="text-xs font-bold text-rose-600">{errorMsg}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="nb-btn w-full bg-[#18181B] text-[#FDE047] disabled:opacity-50 py-3 px-4 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {submitting
                      ? isKo
                        ? "요청 전송 중..."
                        : "Sending..."
                      : isPaidPass
                      ? isKo
                        ? "⚡ 우선 연결 요청 보내기 →"
                        : "⚡ Send Priority Request →"
                      : isKo
                      ? "무료 연결 요청 보내기 →"
                      : "Send Free Connect Request →"}
                  </span>
                </button>
              </form>
            )}

            <div className="pt-3 border-t border-stone-200 flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-stone-500">
                {isKo ? `${primarySchoolName} 재학생·졸업생이신가요?` : `Student or alum at ${primarySchoolName}?`}
              </span>
              <Link
                href={`/connect/apply${ps.slug ? `?school=${encodeURIComponent(ps.slug)}` : ""}`}
                className="font-black text-[#111111] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <UserPlus className="w-3 h-3" />
                <span>{isKo ? "30초 프로필 등록 →" : "Join in 30s →"}</span>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
