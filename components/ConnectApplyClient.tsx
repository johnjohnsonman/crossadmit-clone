"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Coffee,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { PASS_STORAGE_KEY } from "@/lib/premium";
import { pickText } from "@/lib/i18n";
import type { ConnectPurposeKey } from "@/lib/connectTypes";
import type { WorldRegion } from "@/lib/types";

interface PickerUni {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  country: string;
  region: WorldRegion;
  color: string;
}

const TOPIC_CHIPS_KO = [
  "학과 분위기·커리큘럼",
  "입시·면접·지원 전략",
  "복수합격 학교 비교",
  "유학·교환학생 현실",
  "기숙사·통학·캠퍼스 생활",
  "취업·인턴·대학원 진로",
  "편입·무전공·전과",
  "화상/음성 커피챗 가능",
  "텍스트 질문 답변",
];

const TOPIC_CHIPS_EN = [
  "Major & Curriculum",
  "Admissions & Strategy",
  "Cross-Admit Comparison",
  "Study Abroad / Exchange",
  "Dorms & Campus Life",
  "Careers & Grad School",
  "Transfer / Undeclared",
  "Video / Voice Coffee Chat",
  "Text Q&A",
];

export default function ConnectApplyClient() {
  const searchParams = useSearchParams();
  const { lang, verifiedUniversity } = useApp();
  const { refresh: refreshEntitlement } = usePassEntitlement();
  const isKo = lang === "ko";

  const [unis, setUnis] = useState<PickerUni[]>([]);
  const [schoolSlug, setSchoolSlug] = useState("");
  const [schoolLabel, setSchoolLabel] = useState("");
  const [schoolSearch, setSchoolSearch] = useState("");
  const [major, setMajor] = useState("");
  const [academicStatus, setAcademicStatus] = useState<"student" | "admit" | "graduated" | "leave">("student");
  const [nickname, setNickname] = useState("");
  const [greeting, setGreeting] = useState("");
  const [intro, setIntro] = useState("");
  const [selectedTopics, setSelectedTopics] = useState<string[]>([
    isKo ? "학과 분위기·커리큘럼" : "Major & Curriculum",
    isKo ? "텍스트 질문 답변" : "Text Q&A",
  ]);
  const [selectedPurposes, setSelectedPurposes] = useState<ConnectPurposeKey[]>(["admissions"]);
  const [priceKrw, setPriceKrw] = useState<number>(0);
  const [privateContact, setPrivateContact] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  useEffect(() => {
    const qMajor = searchParams.get("major");
    if (qMajor) setMajor(qMajor);
    const qSchool = searchParams.get("school");

    fetch("/api/universities?mode=register")
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && Array.isArray(j.universities)) {
          const list: PickerUni[] = j.universities;
          setUnis(list);
          if (qSchool) {
            const hit = list.find((u) => u.slug === qSchool);
            if (hit) {
              setSchoolSlug(hit.slug);
              setSchoolLabel(pickText(hit.name, isKo ? "ko" : "en"));
              if (hit.region !== "KR") {
                setSelectedPurposes(["admissions", "abroad"]);
              }
            }
          }
        }
      })
      .catch(() => {});
  }, [searchParams, isKo]);

  const matches = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    if (!q) return [];
    return unis
      .filter(
        (u) =>
          u.name.ko.toLowerCase().includes(q) ||
          u.name.en.toLowerCase().includes(q) ||
          u.shortName.toLowerCase().includes(q) ||
          u.slug.includes(q)
      )
      .slice(0, 8);
  }, [schoolSearch, unis]);

  const toggleTopic = (t: string) => {
    setSelectedTopics((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : prev.length < 6 ? [...prev, t] : prev
    );
  };

  const togglePurpose = (p: ConnectPurposeKey) => {
    setSelectedPurposes((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((x) => x !== p) : prev) : [...prev, p]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    if (!schoolSlug && !schoolSearch.trim()) {
      setErrorMsg(isKo ? "학교를 선택해 주세요." : "Please select your university.");
      return;
    }
    if (!major.trim()) {
      setErrorMsg(isKo ? "학과/전공을 입력해 주세요." : "Please enter your major.");
      return;
    }
    if (privateContact.trim().length < 3) {
      setErrorMsg(
        isKo
          ? "연결 요청 알림을 받을 이메일 또는 오픈채팅 링크를 입력해 주세요 (비공개)."
          : "Please enter a private email so we can notify you of requests."
      );
      return;
    }

    setSubmitting(true);
    try {
      let authorToken = "";
      try {
        authorToken = window.localStorage.getItem("ca_author_token_v1") || "";
        if (!authorToken) {
          authorToken = `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
          window.localStorage.setItem("ca_author_token_v1", authorToken);
        }
      } catch {
        // ignore
      }

      const res = await fetch("/api/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolSlug: schoolSlug || undefined,
          schoolName: schoolLabel || schoolSearch.trim(),
          major: major.trim(),
          academicStatus,
          nickname: nickname.trim() || undefined,
          greeting: greeting.trim() || undefined,
          intro: intro.trim() || undefined,
          tagsKo: selectedTopics,
          purposes: selectedPurposes,
          priceKrw,
          privateContact: privateContact.trim(),
          deletePassword: deletePassword.trim() || undefined,
          authorToken: authorToken || undefined,
          verifiedSchool: Boolean(verifiedUniversity),
          year: 2027,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || (isKo ? "등록에 실패했습니다." : "Submission failed."));
        return;
      }

      try {
        if (json.mentor?.id) {
          const prevMine = JSON.parse(window.localStorage.getItem("ca_my_mentors_v1") || "{}") as Record<string, boolean>;
          prevMine[json.mentor.id] = true;
          window.localStorage.setItem("ca_my_mentors_v1", JSON.stringify(prevMine));
        }
        const days = Number(json.g2gUnlockedDays) || 30;
        const now = Date.now();
        window.localStorage.setItem(
          PASS_STORAGE_KEY,
          JSON.stringify({
            unlocked: true,
            tier: "g2g",
            orderId: `g2g-connect_apply-${now.toString(36)}`,
            unlockedAt: new Date(now).toISOString(),
            expiresAt: new Date(now + days * 24 * 60 * 60 * 1000).toISOString(),
          })
        );
      } catch {
        // ignore
      }
      void refreshEntitlement();
      setCreatedId(json.mentor?.id || "ok");
    } catch {
      setErrorMsg(isKo ? "네트워크 오류가 발생했습니다." : "Network error.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 sm:py-8 space-y-5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <Link
          href="/connect"
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 font-bold text-stone-700"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isKo ? "커넥팅 목록" : "Back to Connect"}</span>
        </Link>
        <span className="inline-flex items-center gap-1 text-stone-500 font-bold">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>{isKo ? "얼굴 사진 없음 · 연락처 완전 비공개" : "No Face Photo · Private Contact"}</span>
        </span>
      </div>

      <header className="nb-box bg-[#FDE047] p-5 sm:p-6 space-y-2">
        <span className="inline-flex items-center gap-1 rounded-md bg-[#111111] text-[#A3E635] px-2.5 py-0.5 text-[11px] font-black">
          <Coffee className="w-3.5 h-3.5" />
          <span>{isKo ? "30초 선배 멘토 등록 · 전체 DB 30일 무료 해제" : "30s Mentor Signup · Free 30-Day Full DB"}</span>
        </span>
        <h1 className="text-xl sm:text-2xl font-black text-[#111111]">
          {isKo
            ? "후배·유학생에게 내 학교와 학과를 알려주세요"
            : "Help Applicants & Exchange Students Learn About Your Major"}
        </h1>
        <p className="text-xs sm:text-sm font-bold text-[#111111]/80">
          {isKo
            ? "얼굴 사진이나 실명 없이, 학교 로고와 닉네임만으로 등록됩니다. 연결 요청이 들어오면 수락 여부를 직접 고를 수 있습니다."
            : "Zero real name or photo required — only your university crest & nickname are public."}
        </p>
      </header>

      {createdId ? (
        <section className="nb-box bg-white p-6 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
            <div className="space-y-1">
              <h2 className="text-xl font-black text-[#111111]">
                {isKo ? "선배 프로필이 바로 등록되었습니다!" : "Your Mentor Profile Is Live!"}
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-stone-600">
                {isKo
                  ? "감사합니다! 10만+ 전체 합격 DB 30일 무료 이용권도 함께 열렸습니다."
                  : "Thank you! Full 100K+ Raw Admissions DB has also been unlocked for 30 days."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/connect/${encodeURIComponent(createdId)}`}
              className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2.5 text-xs sm:text-sm font-black"
            >
              {isKo ? "내 선배 프로필 보기 →" : "View My Profile →"}
            </Link>
            <Link
              href="/raw"
              className="nb-btn bg-[#A3E635] text-[#111111] px-4 py-2.5 text-xs sm:text-sm font-black"
            >
              {isKo ? "전체 합격 DB 보러가기 →" : "Browse Raw DB →"}
            </Link>
          </div>
        </section>
      ) : (
        <form onSubmit={handleSubmit} className="nb-box bg-white p-5 sm:p-6 space-y-5">
          {errorMsg && (
            <div className="rounded-xl border-2 border-[#111111] bg-[#FF4D8D] text-white px-4 py-2.5 text-xs font-black">
              {errorMsg}
            </div>
          )}

          {/* 1. School + Major */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1 relative">
              <label className="text-xs font-black text-[#111111]">
                {isKo ? "학교 *" : "University *"}
              </label>
              {schoolSlug ? (
                <div className="flex items-center justify-between rounded-xl border-2 border-[#111111] bg-[#F7FEE7] px-3 py-2.5 text-sm font-black">
                  <span className="truncate">{schoolLabel}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSchoolSlug("");
                      setSchoolLabel("");
                      setSchoolSearch("");
                    }}
                    className="text-stone-500 hover:text-[#111111] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-[34px] pointer-events-none" />
                  <input
                    type="text"
                    value={schoolSearch}
                    onChange={(e) => setSchoolSearch(e.target.value)}
                    placeholder={isKo ? "학교 검색 (예: 연세대, 명지전문대, UCLA)" : "Search school..."}
                    className="w-full rounded-xl border-2 border-stone-300 focus:border-[#111111] pl-9 pr-3 py-2.5 text-sm font-bold focus:outline-none"
                  />
                  {matches.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-xl border-2 border-[#111111] bg-white shadow-xl divide-y divide-stone-100 max-h-52 overflow-y-auto">
                      {matches.map((u) => (
                        <button
                          key={u.slug}
                          type="button"
                          onClick={() => {
                            setSchoolSlug(u.slug);
                            setSchoolLabel(pickText(u.name, isKo ? "ko" : "en"));
                            setSchoolSearch("");
                            if (u.region !== "KR" && !selectedPurposes.includes("abroad")) {
                              setSelectedPurposes((prev) => [...prev, "abroad"]);
                            }
                          }}
                          className="w-full text-left px-3 py-2.5 text-xs font-black hover:bg-[#FEF9C3] flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="truncate">{pickText(u.name, isKo ? "ko" : "en")}</span>
                          <span className="text-[11px] font-semibold text-stone-400 shrink-0">{u.country}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-black text-[#111111]">
                {isKo ? "학과 / 전공 *" : "Major / Program *"}
              </label>
              <input
                type="text"
                value={major}
                onChange={(e) => setMajor(e.target.value.slice(0, 60))}
                placeholder={isKo ? "예: 경영학과, 컴퓨터공학, 간호학과, MBA" : "e.g. Computer Science, Econ, MBA"}
                className="w-full rounded-xl border-2 border-stone-300 focus:border-[#111111] px-3 py-2.5 text-sm font-bold focus:outline-none"
              />
            </div>
          </div>

          {/* 2. Status + Nickname */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-black text-[#111111]">
                {isKo ? "현재 신분" : "Current Status"}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { k: "student" as const, ko: "재학생", en: "Student" },
                    { k: "admit" as const, ko: "27학번 합격", en: "Admitted" },
                    { k: "graduated" as const, ko: "졸업생", en: "Alumni" },
                    { k: "leave" as const, ko: "휴학/교환", en: "Exchange" },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.k}
                    type="button"
                    onClick={() => setAcademicStatus(s.k)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                      academicStatus === s.k
                        ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                        : "bg-white text-stone-600 border-stone-300"
                    }`}
                  >
                    {isKo ? s.ko : s.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-black text-[#111111]">
                {isKo ? "표시 닉네임 (실명 X)" : "Display Nickname"}
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value.slice(0, 20))}
                placeholder={isKo ? "예: 신촌공대24, 익명선배" : "e.g. bruin_cs26"}
                className="w-full rounded-xl border-2 border-stone-300 focus:border-[#111111] px-3 py-2 text-sm font-bold focus:outline-none"
              />
            </div>
          </div>

          {/* 3. Purposes & Consultation Topics */}
          <div className="space-y-2">
            <label className="text-xs font-black text-[#111111]">
              {isKo ? "상담 가능 분야 (복수 선택)" : "Categories"}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { k: "admissions" as const, ko: "🎓 입시·학과 탐색", en: "🎓 Admissions & Major" },
                  { k: "abroad" as const, ko: "✈️ 유학·MBA·교환", en: "✈️ Study Abroad / Exchange" },
                  { k: "med" as const, ko: "🏥 의치한수·간호", en: "🏥 Med & Nursing" },
                  { k: "career" as const, ko: "💼 취업·진로", en: "💼 Careers & Grad" },
                ] as const
              ).map((p) => {
                const active = selectedPurposes.includes(p.k);
                return (
                  <button
                    key={p.k}
                    type="button"
                    onClick={() => togglePurpose(p.k)}
                    className={`rounded-lg border-2 px-3 py-1.5 text-xs font-black cursor-pointer ${
                      active
                        ? "bg-[#FDE047] text-[#111111] border-[#111111]"
                        : "bg-white text-stone-600 border-stone-300"
                    }`}
                  >
                    {isKo ? p.ko : p.en}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-black text-[#111111]">
              {isKo ? "도움 줄 수 있는 주제 (최대 6개)" : "Topics you can help with"}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(isKo ? TOPIC_CHIPS_KO : TOPIC_CHIPS_EN).map((t) => {
                const active = selectedTopics.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTopic(t)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      active
                        ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                        : "bg-[#FAFAF9] text-stone-600 border-stone-200 hover:border-stone-400"
                    }`}
                  >
                    <span>{t}</span>
                    {active && <Check className="w-3 h-3" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Free or Suggested Coffee Chat Fee */}
          <div className="space-y-2">
            <label className="text-xs font-black text-[#111111]">
              {isKo ? "희망 연결 조건 (1차는 무료 요청 후 수락 시 진행)" : "Preferred Fee"}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[
                { v: 0, ko: "무료 Q&A / 협의", en: "Free Q&A / Flexible" },
                { v: 10000, ko: "커피챗 10,000원", en: "~$10 Coffee Chat" },
                { v: 20000, ko: "커피챗 20,000원", en: "~$15 Coffee Chat" },
                { v: 30000, ko: "심층 30,000원", en: "~$25 Deep Dive" },
              ].map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setPriceKrw(opt.v)}
                  className={`rounded-lg border-2 px-3 py-1.5 text-xs font-black cursor-pointer ${
                    priceKrw === opt.v
                      ? "bg-[#A3E635] text-[#111111] border-[#111111]"
                      : "bg-white text-stone-600 border-stone-300"
                  }`}
                >
                  {isKo ? opt.ko : opt.en}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Intro */}
          <div className="space-y-2">
            <input
              type="text"
              value={greeting}
              onChange={(e) => setGreeting(e.target.value.slice(0, 90))}
              placeholder={
                isKo
                  ? "한 줄 인사 (선택 · 예: 복수전공·취업·학과 분위기 솔직하게 다 알려드려요!)"
                  : "One-line greeting (optional)"
              }
              className="w-full rounded-xl border-2 border-stone-300 focus:border-[#111111] px-3 py-2.5 text-sm font-bold focus:outline-none"
            />
            <textarea
              value={intro}
              onChange={(e) => setIntro(e.target.value.slice(0, 600))}
              rows={3}
              placeholder={
                isKo
                  ? "간단한 소개 (선택 · 예: 3학년 재학 중이고 타대랑 고민하다 왔어요. 수업 난이도, 통학, 취업 현실 편하게 물어보세요.)"
                  : "Short bio (optional — your major experience, transfer/exchange background, etc.)"
              }
              className="w-full rounded-xl border-2 border-stone-300 focus:border-[#111111] px-3 py-2.5 text-xs sm:text-sm font-medium resize-y focus:outline-none"
            />
          </div>

          {/* 6. Private Notification Contact + Optional Delete PIN */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8 space-y-1">
              <label className="text-xs font-black text-[#111111]">
                {isKo ? "연결 요청 알림받을 이메일/오픈카톡 (절대 비공개) *" : "Private Email / Contact (Never Public) *"}
              </label>
              <input
                type="text"
                value={privateContact}
                onChange={(e) => setPrivateContact(e.target.value.slice(0, 120))}
                placeholder={isKo ? "예: mentor@gmail.com 또는 오픈카톡 주소" : "e.g. your.email@gmail.com"}
                className="w-full rounded-xl border-2 border-stone-300 focus:border-[#111111] px-3 py-2.5 text-sm font-bold focus:outline-none"
              />
            </div>
            <div className="sm:col-span-4 space-y-1">
              <label className="text-xs font-black text-stone-600">
                {isKo ? "프로필 삭제 비밀번호 (선택)" : "Delete PIN (optional)"}
              </label>
              <input
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value.slice(0, 16))}
                placeholder={isKo ? "4자 이상 (나중에 내리기용)" : "4+ chars"}
                className="w-full rounded-xl border-2 border-stone-300 focus:border-[#111111] px-3 py-2.5 text-sm font-bold focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="nb-btn w-full bg-[#111111] text-[#FDE047] disabled:opacity-50 py-3.5 px-6 text-sm sm:text-base font-black inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {submitting
                ? isKo
                  ? "등록 중..."
                  : "Publishing..."
                : isKo
                ? "선배 프로필 등록 완료 →"
                : "Publish Mentor Profile →"}
            </span>
          </button>
        </form>
      )}
    </main>
  );
}
