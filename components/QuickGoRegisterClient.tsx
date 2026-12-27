"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  Share2,
  Sparkles,
  ArrowRight,
  Database,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { usePassEntitlement } from "@/components/usePassEntitlement";
import { PASS_STORAGE_KEY } from "@/lib/premium";
import { trackGaEvent } from "@/lib/analytics";
import AmazonContextualShelf from "@/components/AmazonContextualShelf";
import { pickText } from "@/lib/i18n";
import { getUi12 } from "@/lib/locales12";
import { POPULAR_DECISION_REASON_TAGS, pickReasonTagLabel } from "@/lib/reasonTags";
import { saveFlairFromSubmission, type StoredUserFlair } from "@/lib/userFlair";
import type { WorldRegion } from "@/lib/types";

interface QuickUni {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  country: string;
  region: WorldRegion;
  color: string;
}

type EntryOutcome = "admitted" | "waitlisted" | "applied" | "rejected";

interface AdmitEntry {
  id: string;
  slug: string;
  major: string;
  outcome: EntryOutcome;
}

interface LiveSplitPreview {
  pairSlug: string;
  leftName: string;
  rightName: string;
  leftPct: number;
  rightPct: number;
  totalAdmitted: number;
  leftColor: string;
  rightColor: string;
}

let entrySeq = 1;
const makeEntry = (slug = "", major = "", outcome: EntryOutcome = "admitted"): AdmitEntry => ({
  id: `e-${entrySeq++}-${Date.now().toString(36)}`,
  slug,
  major,
  outcome,
});

const ADMISSION_YEARS = Array.from({ length: 2028 - 1950 + 1 }, (_, i) => 2028 - i);

function YearWheelPicker({
  value,
  onChange,
  isKo,
}: {
  value: number | null;
  onChange: (year: number) => void;
  isKo: boolean;
}) {
  const listRef = React.useRef<HTMLDivElement | null>(null);
  const ITEM_H = 52;
  const scrollTimerRef = React.useRef<number | null>(null);
  const mountedRef = React.useRef(false);

  // Start wheel visually near 2027 on mount without locking choice until picked
  useEffect(() => {
    const el = listRef.current;
    if (!el || mountedRef.current) return;
    mountedRef.current = true;
    const targetYr = value ?? 2027;
    const idx = ADMISSION_YEARS.indexOf(targetYr);
    if (idx >= 0) el.scrollTop = idx * ITEM_H;
  }, [value]);

  const scrollToYear = (yr: number) => {
    const el = listRef.current;
    const idx = ADMISSION_YEARS.indexOf(yr);
    if (el && idx >= 0) {
      el.scrollTo({ top: idx * ITEM_H, behavior: "smooth" });
    }
    onChange(yr);
  };

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      const idx = Math.round(el.scrollTop / ITEM_H);
      const clamped = Math.max(0, Math.min(ADMISSION_YEARS.length - 1, idx));
      const yr = ADMISSION_YEARS[clamped];
      if (yr) onChange(yr);
    }, 90);
  };

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-xl border-2 border-[#111111] bg-white shadow-[3px_3px_0px_#111111]">
        {/* Center selection highlight band */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 top-1/2 -translate-y-1/2 h-[52px] rounded-lg border-2 border-[#111111] bg-[#FDE047]"
        />
        {/* Soft top/bottom fade masks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-14 z-10 bg-gradient-to-b from-white via-white/80 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 z-10 bg-gradient-to-t from-white via-white/80 to-transparent"
        />

        <div
          ref={listRef}
          onScroll={handleScroll}
          className="relative z-0 h-[156px] overflow-y-auto snap-y snap-mandatory py-[52px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {ADMISSION_YEARS.map((yr) => {
            const active = value === yr;
            return (
              <button
                key={yr}
                type="button"
                onClick={() => scrollToYear(yr)}
                className={`relative z-20 flex h-[52px] w-full snap-center items-center justify-center tabular cursor-pointer transition-all ${
                  active
                    ? "text-3xl font-black text-[#111111]"
                    : "text-xl font-bold text-stone-400 hover:text-stone-700"
                }`}
              >
                {yr}
              </button>
            );
          })}
        </div>
      </div>

      {/* Subtle quick hint + direct decade jumps */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[2027, 2020, 2010, 2000, 1990, 1970, 1950].map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => scrollToYear(yr)}
              className={`px-2.5 py-1 text-xs font-black tabular border border-stone-300 hover:border-[#111111] cursor-pointer transition ${
                value === yr
                  ? "bg-[#111111] text-[#FDE047] border-[#111111]"
                  : "bg-stone-50 text-stone-600 hover:bg-[#FFFBEB]"
              }`}
            >
              {yr}
            </button>
          ))}
        </div>
        <span className="text-xs font-bold text-stone-400">
          {isKo ? "위아래로 스크롤 (1950~2028)" : "Scroll 1950–2028"}
        </span>
      </div>
    </div>
  );
}

export default function QuickGoRegisterClient() {
  const searchParams = useSearchParams();
  const { lang, verifiedUniversity } = useApp();
  const { refresh: refreshEntitlement } = usePassEntitlement();
  const [uiLang, setUiLang] = useState<"ko" | "en">(lang === "ko" ? "ko" : "en");

  const rawReturnTo = searchParams.get("returnTo") || "";
  const safeReturnTo =
    rawReturnTo.startsWith("/") && !rawReturnTo.startsWith("//") ? rawReturnTo : "";
  const isUnlockIntent = searchParams.get("unlock") === "1" || Boolean(safeReturnTo);

  useEffect(() => {
    const qLang = searchParams.get("lang");
    if (qLang === "en" || qLang === "ko") {
      setUiLang(qLang);
    } else if (lang === "ko") {
      setUiLang("ko");
    }
  }, [lang, searchParams]);

  const isKo = uiLang === "ko";

  const [universities, setUniversities] = useState<QuickUni[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  // Repeatable admitted school + major rows (clean 10-second default!)
  const [entries, setEntries] = useState<AdmitEntry[]>([makeEntry(), makeEntry()]);
  const [activeSearchRowId, setActiveSearchRowId] = useState<string | null>(null);
  const [rowSearchText, setRowSearchText] = useState<Record<string, string>>({});
  const [enrolledEntryId, setEnrolledEntryId] = useState<string>("");

  // Optional collapsible Rejected / Waitlisted / Applied drawer (zero clutter unless expanded!)
  const [showOtherOutcomes, setShowOtherOutcomes] = useState(false);
  const [otherEntries, setOtherEntries] = useState<AdmitEntry[]>([]);
  const [otherPickOutcome, setOtherPickOutcome] = useState<"rejected" | "waitlisted" | "applied">("rejected");
  const [otherSearch, setOtherSearch] = useState("");
  const [otherMajorDraft, setOtherMajorDraft] = useState("");
  const [savedFlair, setSavedFlair] = useState<StoredUserFlair | null>(null);

  // Required year + simple optional reason (10 clickable popular tags + optional direct text)
  const [admissionYear, setAdmissionYear] = useState<number | null>(null);
  const [selectedReasonKeys, setSelectedReasonKeys] = useState<string[]>([]);
  const [reasonText, setReasonText] = useState("");

  // Optional collapsible detailed specs (multi-select rounds + custom input!)
  const [showSpecs, setShowSpecs] = useState(false);
  const [specTrack, setSpecTrack] = useState<"US" | "KR">("KR");
  const [selectedRounds, setSelectedRounds] = useState<string[]>([]);
  const [customRound, setCustomRound] = useState("");
  const [gpaText, setGpaText] = useState("");
  const [testScoreText, setTestScoreText] = useState("");
  const [apIbText, setApIbText] = useState("");
  const [scholarshipText, setScholarshipText] = useState("");
  const [ecText, setEcText] = useState("");

  // Optional anonymous nickname/ID + delete password (blank = still deletable from this browser via authorToken!)
  const [nicknameText, setNicknameText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Post-submit state
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [submittedSummary, setSubmittedSummary] = useState<{
    enrolledSlug: string;
    enrolledName: string;
    enrolledNameEn: string;
    enrolledMajor: string;
    admittedLabels: string[];
    pairSlug: string | null;
  } | null>(null);
  const [liveSplit, setLiveSplit] = useState<LiveSplitPreview | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/universities?mode=register")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data.success && Array.isArray(data.universities)) {
          const list: QuickUni[] = data.universities;
          setUniversities(list);

          const left = searchParams.get("left");
          const right = searchParams.get("right");
          if (left && right) {
            const l = list.find((u) => u.slug === left);
            const r = list.find((u) => u.slug === right);
            if (l && r) {
              const e1 = makeEntry(l.slug, "");
              const e2 = makeEntry(r.slug, "");
              setEntries([e1, e2]);
              setEnrolledEntryId(e1.id);
              setSpecTrack(l.region === "KR" ? "KR" : "US");
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, [searchParams]);

  const uniMap = useMemo(() => new Map(universities.map((u) => [u.slug, u])), [universities]);

  const validAdmittedEntries = useMemo(
    () => entries.filter((e) => e.slug && uniMap.has(e.slug)),
    [entries, uniMap]
  );

  const validOtherEntries = useMemo(
    () => otherEntries.filter((e) => e.slug && uniMap.has(e.slug)),
    [otherEntries, uniMap]
  );

  const validEntries = useMemo(
    () => [...validAdmittedEntries, ...validOtherEntries],
    [validAdmittedEntries, validOtherEntries]
  );

  const enrolledEntry = useMemo(
    () =>
      validAdmittedEntries.find((e) => e.id === enrolledEntryId) ||
      validAdmittedEntries[0] ||
      validOtherEntries[0] ||
      null,
    [validAdmittedEntries, validOtherEntries, enrolledEntryId]
  );

  useEffect(() => {
    if (!enrolledEntry) return;
    const u = uniMap.get(enrolledEntry.slug);
    if (u) setSpecTrack(u.region === "KR" ? "KR" : "US");
  }, [enrolledEntry?.slug, uniMap]);

  const getMatchesForQuery = (query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return universities
      .filter(
        (u) =>
          u.name.ko.toLowerCase().includes(q) ||
          u.name.en.toLowerCase().includes(q) ||
          u.shortName.toLowerCase().includes(q) ||
          u.slug.toLowerCase().includes(q) ||
          u.country.toLowerCase().includes(q)
      )
      .slice(0, 10);
  };

  const selectUniForRow = (rowId: string, u: QuickUni) => {
    setEntries((prev) => prev.map((e) => (e.id === rowId ? { ...e, slug: u.slug } : e)));
    setRowSearchText((prev) => ({ ...prev, [rowId]: "" }));
    setActiveSearchRowId(null);
    setErrorMsg("");
    if (!enrolledEntryId || !validEntries.some((e) => e.id === enrolledEntryId)) {
      setEnrolledEntryId(rowId);
    }
  };

  const addEntryRow = () => {
    if (entries.length >= 10) return;
    setEntries((prev) => [...prev, makeEntry()]);
  };

  const removeEntryRow = (rowId: string) => {
    setEntries((prev) => {
      if (prev.length <= 1) return [makeEntry()];
      const next = prev.filter((e) => e.id !== rowId);
      if (enrolledEntryId === rowId) {
        const nextValid = next.find((e) => e.slug);
        setEnrolledEntryId(nextValid?.id || "");
      }
      return next;
    });
  };

  const addOtherOutcomeSchool = (u: QuickUni) => {
    if (otherEntries.length >= 8) return;
    setOtherEntries((prev) => [
      ...prev,
      makeEntry(u.slug, otherMajorDraft.trim(), otherPickOutcome),
    ]);
    setOtherSearch("");
    setOtherMajorDraft("");
    setErrorMsg("");
  };

  const removeOtherOutcomeRow = (rowId: string) => {
    setOtherEntries((prev) => prev.filter((e) => e.id !== rowId));
  };

  const toggleRound = (round: string) => {
    setSelectedRounds((prev) =>
      prev.includes(round) ? prev.filter((r) => r !== round) : [...prev, round]
    );
  };

  const toggleReasonTag = (key: string) => {
    setSelectedReasonKeys((prev) =>
      prev.includes(key)
        ? prev.filter((k) => k !== key)
        : prev.length < 5
        ? [...prev, key]
        : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (validEntries.length < 1) {
      setErrorMsg(
        isKo ? "지원·합격한 대학을 1개 이상 선택해 주세요." : "Please select at least 1 university."
      );
      return;
    }

    if (!admissionYear) {
      setErrorMsg(
        isKo ? "입학 연도를 선택해 주세요 (필수)." : "Please select your admission year (required)."
      );
      return;
    }

    const admittedEntries = validEntries.filter((ev) => ev.outcome === "admitted");
    const waitlistedEntries = validEntries.filter((ev) => ev.outcome === "waitlisted");
    const appliedEntries = validEntries.filter((ev) => ev.outcome === "applied");
    const rejectedEntries = validEntries.filter((ev) => ev.outcome === "rejected");

    const primaryEntry =
      (enrolledEntry && enrolledEntry.outcome === "admitted" ? enrolledEntry : null) ||
      admittedEntries[0] ||
      validEntries[0];
    const enrolledUni = uniMap.get(primaryEntry.slug)!;
    const primaryStatus: "등록" | "합격" | "대기" | "지원" | "불합격" =
      admittedEntries.length > 0
        ? "등록"
        : primaryEntry.outcome === "waitlisted"
        ? "대기"
        : primaryEntry.outcome === "rejected"
        ? "불합격"
        : "지원";

    setSubmitting(true);

    try {
      const admittedUniversities = admittedEntries.map((ev) => uniMap.get(ev.slug)!.name.ko);
      const admittedSlugs = admittedEntries.map((ev) => ev.slug);
      const waitlistedUniversities = waitlistedEntries.map((ev) => uniMap.get(ev.slug)!.name.ko);
      const waitlistedSlugs = waitlistedEntries.map((ev) => ev.slug);
      const appliedUniversities = appliedEntries.map((ev) => uniMap.get(ev.slug)!.name.ko);
      const appliedSlugs = appliedEntries.map((ev) => ev.slug);
      const rejectedUniversities = rejectedEntries.map((ev) => uniMap.get(ev.slug)!.name.ko);
      const rejectedSlugs = rejectedEntries.map((ev) => ev.slug);

      // Join multiple majors cleanly if the user applied to/got into the same school twice
      const majorsBySchool = new Map<string, string[]>();
      for (const ev of validEntries) {
        const m = ev.major.trim();
        if (!m) continue;
        const koName = uniMap.get(ev.slug)!.name.ko;
        const arr = majorsBySchool.get(koName) || [];
        if (!arr.includes(m)) arr.push(m);
        majorsBySchool.set(koName, arr);
      }
      const admittedMajors: Record<string, string> = {};
      for (const [k, list] of majorsBySchool.entries()) {
        admittedMajors[k] = list.join(" / ");
      }

      const cleanRegMajor =
        primaryEntry.major.trim() || admittedMajors[enrolledUni.name.ko] || "";
      const cleanGpa = gpaText.trim();
      const cleanTest = testScoreText.trim();
      const cleanApIb = apIbText.trim();
      const cleanScholarship = scholarshipText.trim();
      const cleanEc = ecText.trim();
      const specsPayload =
        cleanGpa || cleanTest || cleanApIb || cleanScholarship || cleanEc
          ? {
              ...(cleanGpa ? { gpa: cleanGpa } : {}),
              ...(cleanTest ? { testScore: cleanTest } : {}),
              ...(cleanApIb ? { apIb: cleanApIb } : {}),
              ...(cleanScholarship && cleanScholarship !== "없음" && cleanScholarship !== "None"
                ? { scholarship: cleanScholarship }
                : {}),
              ...(cleanEc
                ? {
                    extracurriculars: cleanEc
                      .split(",")
                      .map((x) => x.trim())
                      .filter(Boolean)
                      .slice(0, 5),
                  }
                : {}),
            }
          : undefined;

      const joinedRounds = [...selectedRounds, customRound.trim()].filter(Boolean).join(" / ");
      const selectedTagLabels = POPULAR_DECISION_REASON_TAGS.filter((t) =>
        selectedReasonKeys.includes(t.key)
      ).map((t) => pickReasonTagLabel(t, uiLang));
      const finalQuote = reasonText.trim() || selectedTagLabels.join(" · ");

      const isEmailVerified = Boolean(
        verifiedUniversity &&
          (verifiedUniversity.name === enrolledUni.name.ko ||
            verifiedUniversity.name === enrolledUni.name.en ||
            verifiedUniversity.shortName === enrolledUni.shortName)
      );

      const res = await fetch("/api/crossadmit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admittedUniversities,
          registeredUniversity: enrolledUni.name.ko,
          admittedSlugs,
          registeredSlug: enrolledUni.slug,
          waitlistedUniversities,
          waitlistedSlugs,
          appliedUniversities,
          appliedSlugs,
          rejectedUniversities,
          rejectedSlugs,
          primaryStatus,
          admittedMajors,
          registeredMajor: cleanRegMajor,
          reasonTags: selectedTagLabels,
          quote: finalQuote,
          verified: isEmailVerified,
          year: admissionYear,
          ...(nicknameText.trim() ? { username: nicknameText.trim() } : {}),
          ...(deletePassword.trim().length >= 4 ? { deletePassword: deletePassword.trim() } : {}),
          authorToken: (() => {
            try {
              let tok = window.localStorage.getItem("ca_author_token_v1") || "";
              if (!tok) {
                tok = `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
                window.localStorage.setItem("ca_author_token_v1", tok);
              }
              return tok;
            } catch {
              return "";
            }
          })(),
          ...(joinedRounds ? { admissionType: joinedRounds } : {}),
          ...(specsPayload ? { specs: specsPayload } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.id) {
        setErrorMsg(
          json.error ||
            (isKo ? "저장에 실패했습니다. 다시 시도해 주세요." : "Could not save. Please try again.")
        );
        return;
      }

      // Save ownership in this browser so the user can 1-click delete their own record anytime
      try {
        const prevMine = JSON.parse(window.localStorage.getItem("ca_my_records_v1") || "{}");
        prevMine[json.id] = true;
        if (json.admissionId) prevMine[json.admissionId] = true;
        window.localStorage.setItem("ca_my_records_v1", JSON.stringify(prevMine));
      } catch {
        // ignore storage errors
      }

      const otherEntry = validEntries.find((ev) => ev.slug !== enrolledUni.slug) || null;
      const otherUni = otherEntry ? uniMap.get(otherEntry.slug) || null : null;
      const pairSlug = otherUni ? `${enrolledUni.slug}-vs-${otherUni.slug}` : null;

      trackGaEvent("admission_submit_complete", {
        pair: pairSlug || enrolledUni.slug,
        admitted_count: validEntries.length,
        enrolled_slug: enrolledUni.slug,
      });

      // Immediately unlock 30-day Give-to-Get access in client state & refresh server cookie state
      try {
        const days = Number(json.g2gUnlockedDays) || 30;
        const now = Date.now();
        window.localStorage.setItem(
          PASS_STORAGE_KEY,
          JSON.stringify({
            unlocked: true,
            tier: "g2g",
            orderId: `g2g-admission_submit-${now.toString(36)}`,
            unlockedAt: new Date(now).toISOString(),
            expiresAt: new Date(now + days * 24 * 60 * 60 * 1000).toISOString(),
          })
        );
      } catch {
        // ignore storage errors
      }
      void refreshEntitlement();

      // Auto-create optional community school Flair badge in this browser!
      const otherAdmittedShorts = admittedEntries
        .filter((ev) => ev.slug !== enrolledUni.slug)
        .map((ev) => {
          const u = uniMap.get(ev.slug);
          return u ? (isKo ? u.shortName || u.name.ko : u.shortName || u.name.en) : "";
        })
        .filter(Boolean);
      const createdFlair = saveFlairFromSubmission({
        enrolledShort: isKo
          ? enrolledUni.shortName || enrolledUni.name.ko
          : enrolledUni.shortName || enrolledUni.name.en,
        otherAdmittedShorts,
        primaryStatus,
        isKo,
        verified: isEmailVerified,
      });
      setSavedFlair(createdFlair);

      setSubmittedId(json.id);
      setSubmittedSummary({
        enrolledSlug: enrolledUni.slug,
        enrolledName: pickText(enrolledUni.name, uiLang),
        enrolledNameEn: enrolledUni.name.en,
        enrolledMajor: cleanRegMajor,
        admittedLabels: validEntries.map((ev) => {
          const u = uniMap.get(ev.slug)!;
          return ev.major.trim()
            ? `${pickText(u.name, uiLang)} (${ev.major.trim()})`
            : pickText(u.name, uiLang);
        }),
        pairSlug,
      });

      if (otherUni) {
        fetch(
          `/api/vs?left=${encodeURIComponent(enrolledUni.slug)}&right=${encodeURIComponent(otherUni.slug)}`
        )
          .then((r) => r.json())
          .then((vs) => {
            if (vs?.success && vs?.stats) {
              setLiveSplit({
                pairSlug: vs.pairSlug || pairSlug || `${enrolledUni.slug}-vs-${otherUni.slug}`,
                leftName: pickText(vs.left.name, uiLang),
                rightName: pickText(vs.right.name, uiLang),
                leftPct: vs.stats.leftPct,
                rightPct: vs.stats.rightPct,
                totalAdmitted: vs.stats.totalAdmitted,
                leftColor: vs.left.color || "#18181B",
                rightColor: vs.right.color || "#52525B",
              });
            }
          })
          .catch(() => {});
      }
    } catch {
      setErrorMsg(
        isKo ? "네트워크 오류가 발생했습니다. 다시 시도해 주세요." : "Network error. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${typeof window !== "undefined" ? window.location.origin : "https://www.crossadmit.com"}/go`;
    const msg = liveSplit
      ? isKo
        ? `[2027 입시 실시간 선택률] ${liveSplit.leftName} ${liveSplit.leftPct.toFixed(1)}% vs ${liveSplit.rightName} ${liveSplit.rightPct.toFixed(1)}% — 등록하기: ${shareUrl}`
        : `[CrossAdmit Live Split] ${liveSplit.leftName} ${liveSplit.leftPct.toFixed(1)}% vs ${liveSplit.rightName} ${liveSplit.rightPct.toFixed(1)}% — Add yours: ${shareUrl}`
      : isKo
        ? `합격·최종 등록 대학 10초 익명 기록하기 → ${shareUrl}`
        : `Add your admitted & enrolled school in 10s → ${shareUrl}`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const resetForm = () => {
    setSubmittedId(null);
    setSubmittedSummary(null);
    setLiveSplit(null);
    setEntries([makeEntry(), makeEntry()]);
    setEnrolledEntryId("");
    setOtherEntries([]);
    setShowOtherOutcomes(false);
    setOtherSearch("");
    setOtherMajorDraft("");
    setSavedFlair(null);
    setRowSearchText({});
    setAdmissionYear(null);
    setSelectedReasonKeys([]);
    setReasonText("");
    setSelectedRounds([]);
    setCustomRound("");
    setGpaText("");
    setTestScoreText("");
    setApIbText("");
    setScholarshipText("");
    setEcText("");
    setShowSpecs(false);
    setErrorMsg("");
  };

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 sm:py-10 space-y-6">
      {/* Minimal Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 bg-[#111111] text-[#A3E635] px-3 py-1.5 text-xs font-black tracking-wide">
          <Sparkles className="w-3.5 h-3.5" />
          {isKo ? "로그인 없음 · 100% 익명" : "NO LOGIN · ANONYMOUS"}
        </span>
        <button
          type="button"
          onClick={() => setUiLang(isKo ? "en" : "ko")}
          className="border-2 border-[#111111] bg-white px-3 py-1.5 text-xs font-black cursor-pointer hover:bg-[#FDE047]"
        >
          {isKo ? "EN" : "한국어"}
        </button>
      </div>

      {/* Big Simple Hero Header */}
      <header className="nb-box bg-[#FDE047] p-6 sm:p-7 space-y-2.5">
        <div className="inline-flex items-center gap-1.5 rounded-md bg-[#111111] text-[#A3E635] px-2.5 py-1 text-[11px] font-black">
          <span>{getUi12(lang).register.unlockBanner}</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight text-[#111111]">
          {getUi12(lang).register.title}
        </h1>
        <p className="text-sm sm:text-base font-bold text-[#111111]/80">
          {getUi12(lang).register.subtitle}
        </p>
      </header>

      {submittedId && submittedSummary ? (
        /* ── SUCCESS & LIVE SPLIT ── */
        <section className="nb-box bg-white p-6 sm:p-8 space-y-6">
          <div className="rounded-xl border-2 border-[#111111] bg-[#A3E635] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm sm:text-base font-black text-[#111111]">
                {getUi12(lang).register.successTitle}
              </div>
              <p className="text-xs font-bold text-[#111111]/80">
                {getUi12(lang).premium.successSub}
              </p>
            </div>
            <Link
              href={safeReturnTo || "/raw"}
              className="nb-btn bg-[#111111] text-[#FDE047] px-4 py-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 shrink-0"
            >
              <span>{getUi12(lang).premium.openRawBtn}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-2xl font-black text-[#111111]">
                {isKo ? "등록 완료!" : "Recorded!"}
              </h2>
              <p className="text-sm sm:text-base font-bold text-stone-700 mt-1">
                {isKo ? "최종 등록:" : "Enrolled:"} {submittedSummary.enrolledName}
                {submittedSummary.enrolledMajor ? ` (${submittedSummary.enrolledMajor})` : ""}
              </p>
              <p className="text-xs sm:text-sm font-semibold text-stone-500 mt-1">
                {isKo ? "합격:" : "Admitted:"} {submittedSummary.admittedLabels.join(" · ")}
              </p>
            </div>
          </div>

          {liveSplit && (
            <div className="bg-[#FAFAF9] border-2 border-[#111111] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-sm font-black">
                <span>{isKo ? "실시간 선택률" : "Live Split"}</span>
                <span className="text-stone-500 tabular">n={liveSplit.totalAdmitted.toLocaleString()}</span>
              </div>
              <div className="h-12 rounded-lg border-2 border-[#111111] bg-stone-100 flex text-sm font-black overflow-hidden">
                <div
                  className="flex items-center pl-3 text-white truncate"
                  style={{ width: `${liveSplit.leftPct}%`, backgroundColor: liveSplit.leftColor }}
                >
                  {liveSplit.leftName} {liveSplit.leftPct.toFixed(1)}%
                </div>
                <div
                  className="flex items-center justify-end pr-3 text-white truncate"
                  style={{ width: `${liveSplit.rightPct}%`, backgroundColor: liveSplit.rightColor }}
                >
                  {liveSplit.rightPct.toFixed(1)}% {liveSplit.rightName}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            {submittedSummary.pairSlug && (
              <Link
                href={`/vs/${submittedSummary.pairSlug}`}
                className="nb-btn flex-1 bg-[#111111] text-[#FDE047] py-3.5 px-4 text-sm font-black flex items-center justify-center gap-1.5"
              >
                <span>{isKo ? "VS 결과 보기" : "View VS page"}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
            <Link
              href={`/admissions/${encodeURIComponent(submittedId)}`}
              className="nb-btn flex-1 bg-[#FEF9C3] text-[#111111] py-3.5 px-4 text-sm font-black flex items-center justify-center gap-1.5 hover:bg-[#FDE047]"
            >
              <span>{isKo ? "내 기록 보기 / 삭제 관리" : "View / Manage Record"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/raw"
              className="nb-btn flex-1 bg-white text-[#111111] py-3.5 px-4 text-sm font-black flex items-center justify-center gap-1.5 hover:bg-stone-50"
            >
              <Database className="w-4 h-4" />
              <span>{isKo ? "로우데이터 보기" : "Browse Raw Data"}</span>
            </Link>
            <button
              type="button"
              onClick={handleShare}
              className="nb-btn bg-[#A3E635] text-[#111111] py-3.5 px-4 text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              <span>{copied ? (isKo ? "복사됨!" : "Copied!") : isKo ? "공유" : "Share"}</span>
            </button>
          </div>

          {savedFlair && (
            <div className="rounded-xl border-2 border-[#111111] bg-[#FEFCE8] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-black text-stone-700">
                  {isKo
                    ? "🎓 커뮤니티 학교 배지가 자동 생성되었습니다 (글·댓글 작성 시 ON/OFF 가능)"
                    : "🎓 Community School Flair Ready (toggle ON/OFF anytime when posting)"}
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#FDE047] border border-[#111111] px-2.5 py-1 text-xs font-black text-[#111111]">
                  <span>🎓</span>
                  <span>{savedFlair.label}</span>
                  {savedFlair.verified && <span className="text-emerald-700">✓</span>}
                </span>
              </div>
              <Link
                href="/lounge?compose=1"
                className="nb-btn bg-[#111111] text-[#FDE047] px-3.5 py-2 text-xs font-black inline-flex items-center gap-1 shrink-0"
              >
                <span>{isKo ? "배지 달고 커뮤니티 글쓰기 →" : "Post in Community →"}</span>
              </Link>
            </div>
          )}

          {/* CrossAdmit Connect 1-click Mentor Signup CTA (auto-prefilled with school & major!) */}
          <div className="rounded-xl border-2 border-[#111111] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs sm:text-sm font-black text-[#111111]">
                {isKo
                  ? `☕ 후배에게 ${submittedSummary.enrolledName}${submittedSummary.enrolledMajor ? ` ${submittedSummary.enrolledMajor}` : ""} 알려주기`
                  : `☕ Share real insights on ${submittedSummary.enrolledName} with future applicants`}
              </div>
              <p className="text-xs text-stone-600">
                {isKo
                  ? "학교·학과는 자동 채워집니다. 얼굴 사진·실명 비공개 · 1:1 질문 요청 시에만 답변 (30초 완료)"
                  : "School & major are prefilled. No face photos or real name required — takes 30 seconds."}
              </p>
            </div>
            <Link
              href={`/connect/apply?school=${encodeURIComponent(submittedSummary.enrolledSlug)}&major=${encodeURIComponent(submittedSummary.enrolledMajor || "")}`}
              className="nb-btn bg-[#FDE047] text-[#111111] px-3.5 py-2 text-xs font-black inline-flex items-center gap-1 shrink-0"
            >
              <span>{isKo ? "30초 선배 등록하기 →" : "Register as Mentor →"}</span>
            </Link>
          </div>

          <AmazonContextualShelf
            mode="congrats"
            sourcePath="/crossadmit/register"
            uniNameEn={submittedSummary.enrolledNameEn}
            uniLabel={submittedSummary.enrolledName}
          />

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={resetForm}
              className="text-sm font-bold text-stone-500 underline underline-offset-4 hover:text-[#111111] cursor-pointer"
            >
              {isKo ? "하나 더 등록하기" : "Submit another"}
            </button>
          </div>
        </section>
      ) : (
        /* ── ULTRA-SIMPLE, BIG, REPEATABLE SCHOOL + MAJOR FORM ── */
        <form onSubmit={handleSubmit} className="nb-box bg-white p-5 sm:p-8 space-y-8">
          {errorMsg && (
            <div className="bg-[#FF4D8D] text-white px-4 py-3 text-sm font-black border-2 border-[#111111]">
              {errorMsg}
            </div>
          )}

          {/* 1. Clean Admitted & Enrolled Rows (10-second core path!) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-black text-[#111111]">
                {isKo ? "1. 합격 · 최종 등록한 학교" : "1. Admitted & enrolled schools"}
              </h2>
              <span className="bg-[#A3E635] border-2 border-[#111111] px-2.5 py-0.5 text-xs font-black tabular shrink-0">
                {validEntries.length} / 10
              </span>
            </div>

            {loadingList ? (
              <p className="text-sm font-bold text-stone-400">
                {isKo ? "대학 목록 불러오는 중..." : "Loading..."}
              </p>
            ) : (
              <div className="space-y-3">
                {entries.map((entry, idx) => {
                  const selectedUni = entry.slug ? uniMap.get(entry.slug) : null;
                  const isEnrolled =
                    validAdmittedEntries.length > 0 &&
                    enrolledEntry?.id === entry.id &&
                    Boolean(selectedUni);
                  const query = rowSearchText[entry.id] || "";
                  const matches = activeSearchRowId === entry.id ? getMatchesForQuery(query) : [];

                  return (
                    <div
                      key={entry.id}
                      className={`rounded-xl border-2 p-3.5 sm:p-4 space-y-3 transition-colors ${
                        isEnrolled
                          ? "border-[#111111] bg-[#F7FEE7] shadow-[3px_3px_0px_#111111]"
                          : "border-stone-300 bg-[#FAFAF9]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-black text-stone-500">
                          {isKo ? `합격 학교 ${idx + 1}` : `Admitted School ${idx + 1}`}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {selectedUni && (
                            <button
                              type="button"
                              onClick={() => setEnrolledEntryId(entry.id)}
                              className={`px-3 py-1 text-xs font-black border border-[#111111] rounded-md cursor-pointer transition ${
                                isEnrolled
                                  ? "bg-[#111111] text-[#A3E635]"
                                  : "bg-white text-[#111111] hover:bg-[#FDE047]"
                              }`}
                            >
                              {isEnrolled
                                ? isKo
                                  ? "✓ 최종 등록"
                                  : "✓ Enrolled"
                                : isKo
                                ? "최종 등록으로 선택"
                                : "Set as Enrolled"}
                            </button>
                          )}
                          {entries.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeEntryRow(entry.id)}
                              aria-label={isKo ? "삭제" : "Remove"}
                              className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {/* University Search / Selected Display */}
                        <div className="relative">
                          {selectedUni ? (
                            <div className="flex items-center justify-between gap-2 bg-white border-2 border-[#111111] px-3.5 py-3">
                              <span className="text-base font-black text-[#111111] truncate">
                                {pickText(selectedUni.name, uiLang)}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEntries((prev) =>
                                    prev.map((e) => (e.id === entry.id ? { ...e, slug: "" } : e))
                                  );
                                  setActiveSearchRowId(entry.id);
                                }}
                                aria-label="Change school"
                                className="text-stone-400 hover:text-[#111111] cursor-pointer shrink-0"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={query}
                                onFocus={() => setActiveSearchRowId(entry.id)}
                                onChange={(e) => {
                                  setRowSearchText((prev) => ({
                                    ...prev,
                                    [entry.id]: e.target.value,
                                  }));
                                  setActiveSearchRowId(entry.id);
                                }}
                                placeholder={
                                  isKo ? "학교 이름 검색..." : "Search school..."
                                }
                                className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] pl-10 pr-3 py-3 text-base font-bold placeholder:text-stone-400 focus:outline-none"
                              />
                              {activeSearchRowId === entry.id && query.trim().length > 0 && (
                                <div className="absolute left-0 right-0 top-full mt-1 z-30 border-2 border-[#111111] bg-white shadow-xl max-h-60 overflow-y-auto divide-y divide-stone-100">
                                  {matches.length === 0 ? (
                                    <div className="px-3.5 py-3 text-sm font-semibold text-stone-500">
                                      {isKo ? "검색 결과 없음" : "No matches"}
                                    </div>
                                  ) : (
                                    matches.map((u) => (
                                      <button
                                        key={u.slug}
                                        type="button"
                                        onClick={() => selectUniForRow(entry.id, u)}
                                        className="w-full text-left px-3.5 py-3 text-sm font-black hover:bg-[#FEF9C3] flex items-center justify-between gap-2 cursor-pointer"
                                      >
                                        <span className="truncate">
                                          {pickText(u.name, uiLang)}
                                        </span>
                                        <span className="text-xs font-semibold text-stone-400 shrink-0">
                                          {u.country}
                                        </span>
                                      </button>
                                    ))
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </div>

                        {/* Major Input */}
                        <input
                          type="text"
                          value={entry.major}
                          onChange={(e) => {
                            const val = e.target.value.slice(0, 60);
                            setEntries((prev) =>
                              prev.map((ev) => (ev.id === entry.id ? { ...ev, major: val } : ev))
                            );
                          }}
                          placeholder={
                            isKo ? "학과/전공 (선택)" : "Major (optional)"
                          }
                          className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3.5 py-3 text-base font-bold placeholder:text-stone-400 focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}

                {entries.length < 10 && (
                  <button
                    type="button"
                    onClick={addEntryRow}
                    className="w-full border-2 border-dashed border-stone-400 hover:border-[#111111] bg-white hover:bg-[#FEFCE8] py-3 px-4 text-sm font-black text-[#111111] inline-flex items-center justify-center gap-2 cursor-pointer transition rounded-xl"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isKo ? "합격 학교 추가하기" : "Add another admitted school"}</span>
                  </button>
                )}

                {/* Collapsible Rejected / Waitlisted / Applied Drawer (keeps core 10-second flow ultra-clean!) */}
                <div className="pt-1 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setShowOtherOutcomes((v) => !v)}
                    className="w-full flex items-center justify-between gap-2 rounded-xl border-2 border-stone-300 hover:border-[#111111] bg-[#FAFAF9] hover:bg-[#FEFCE8] px-4 py-3 text-left cursor-pointer transition"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black text-[#111111]">
                        {isKo
                          ? "+ 불합격 · 대기(예비) · 지원한 학교도 추가하기 (선택)"
                          : "+ Add rejected / waitlisted / applied schools (optional)"}
                      </span>
                      {validOtherEntries.length > 0 && (
                        <span className="rounded-md bg-[#FDE047] border border-[#111111] px-2 py-0.5 text-[11px] font-black text-[#111111] tabular">
                          {validOtherEntries.length}
                        </span>
                      )}
                    </div>
                    {showOtherOutcomes ? (
                      <ChevronUp className="w-4 h-4 text-[#111111] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#111111] shrink-0" />
                    )}
                  </button>

                  {!showOtherOutcomes && (
                    <p className="text-[11px] font-semibold text-stone-500 px-1">
                      {isKo
                        ? "💡 합격 발표 전(지원) · 대기 · 불합격 기록만 남겨도 전체 DB가 바로 무료 해제됩니다."
                        : "💡 Even applied / waitlisted / rejected-only records unlock the full DB for free."}
                    </p>
                  )}

                  {showOtherOutcomes && (
                    <div className="rounded-xl border-2 border-[#111111] bg-[#FAFAF9] p-4 space-y-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { k: "rejected" as const, ko: "❌ 불합격", en: "❌ Rejected", activeCls: "bg-rose-600 text-white border-rose-700" },
                            { k: "waitlisted" as const, ko: "⏳ 대기(예비)", en: "⏳ Waitlisted", activeCls: "bg-amber-500 text-white border-amber-600" },
                            { k: "applied" as const, ko: "📝 지원 중", en: "📝 Applied", activeCls: "bg-sky-600 text-white border-sky-700" },
                          ] as const
                        ).map((st) => (
                          <button
                            key={st.k}
                            type="button"
                            onClick={() => setOtherPickOutcome(st.k)}
                            className={`rounded-lg border-2 px-3 py-1.5 text-xs font-black cursor-pointer transition ${
                              otherPickOutcome === st.k
                                ? st.activeCls
                                : "bg-white text-stone-600 border-stone-300 hover:border-[#111111]"
                            }`}
                          >
                            {isKo ? st.ko : st.en}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="relative">
                          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={otherSearch}
                            onChange={(e) => setOtherSearch(e.target.value)}
                            placeholder={
                              isKo ? "학교 검색 후 클릭해 추가..." : "Search school to add..."
                            }
                            className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] pl-9 pr-3 py-2.5 text-sm font-bold rounded-lg focus:outline-none"
                          />
                          {otherSearch.trim().length > 0 && (
                            <div className="absolute left-0 right-0 top-full mt-1 z-30 border-2 border-[#111111] bg-white shadow-xl max-h-52 overflow-y-auto divide-y divide-stone-100 rounded-lg">
                              {getMatchesForQuery(otherSearch).length === 0 ? (
                                <div className="px-3 py-2.5 text-xs font-semibold text-stone-500">
                                  {isKo ? "검색 결과 없음" : "No matches"}
                                </div>
                              ) : (
                                getMatchesForQuery(otherSearch).map((u) => (
                                  <button
                                    key={u.slug}
                                    type="button"
                                    onClick={() => addOtherOutcomeSchool(u)}
                                    className="w-full text-left px-3 py-2.5 text-xs font-black hover:bg-[#FEF9C3] flex items-center justify-between gap-2 cursor-pointer"
                                  >
                                    <span className="truncate">{pickText(u.name, uiLang)}</span>
                                    <span className="text-[11px] font-semibold text-stone-400 shrink-0">
                                      + {otherPickOutcome === "rejected" ? (isKo ? "불합격" : "Rej") : otherPickOutcome === "waitlisted" ? (isKo ? "대기" : "WL") : isKo ? "지원" : "App"}
                                    </span>
                                  </button>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                        <input
                          type="text"
                          value={otherMajorDraft}
                          onChange={(e) => setOtherMajorDraft(e.target.value.slice(0, 50))}
                          placeholder={isKo ? "학과/전공 먼저 입력 (선택)" : "Major (optional)"}
                          className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3 py-2.5 text-sm font-bold rounded-lg focus:outline-none"
                        />
                      </div>

                      {validOtherEntries.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {validOtherEntries.map((ev) => {
                            const u = uniMap.get(ev.slug)!;
                            const badgeCls =
                              ev.outcome === "rejected"
                                ? "bg-rose-100 text-rose-900 border-rose-300"
                                : ev.outcome === "waitlisted"
                                ? "bg-amber-100 text-amber-900 border-amber-300"
                                : "bg-sky-100 text-sky-900 border-sky-300";
                            const icon =
                              ev.outcome === "rejected" ? "❌" : ev.outcome === "waitlisted" ? "⏳" : "📝";
                            return (
                              <span
                                key={ev.id}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-black ${badgeCls}`}
                              >
                                <span>{icon}</span>
                                <span>
                                  {pickText(u.name, uiLang)}
                                  {ev.major ? ` (${ev.major})` : ""}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => removeOtherOutcomeRow(ev.id)}
                                  className="hover:opacity-70 cursor-pointer"
                                  aria-label="Remove"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 2. REQUIRED Admission Year (Sleek Scroll Wheel 1950–2028) */}
          <div className="space-y-3 border-t-2 border-stone-200 pt-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-black text-[#111111]">
                {isKo ? "2. 입학 연도" : "2. Admission year"}
                {admissionYear && (
                  <span className="ml-2 inline-block rounded bg-[#FDE047] border border-[#111111] px-2 py-0.5 text-sm font-black tabular">
                    {admissionYear}
                  </span>
                )}
              </h2>
              <span className="bg-[#111111] text-[#FDE047] px-2.5 py-0.5 text-xs font-black shrink-0">
                {isKo ? "필수" : "REQUIRED"}
              </span>
            </div>
            <YearWheelPicker
              value={admissionYear}
              isKo={isKo}
              onChange={(yr) => {
                setAdmissionYear(yr);
                setErrorMsg("");
              }}
            />
          </div>

          {/* 3. Simple Decision Reason (10 Popular Clickable Tags + Optional Direct Input) */}
          <div className="space-y-3 border-t-2 border-stone-200 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-black text-[#111111]">
                {isKo ? "3. 최종 선택 이유" : "3. Why you chose it"}{" "}
                <span className="text-sm font-bold text-stone-400">
                  {isKo ? "(선택 · 클릭만 해도 OK)" : "(optional · tap tags or type)"}
                </span>
              </h2>
              {selectedReasonKeys.length > 0 && (
                <span className="rounded-md bg-[#FDE047] border border-[#111111] px-2 py-0.5 text-xs font-black tabular text-[#111111]">
                  {selectedReasonKeys.length} / 5
                </span>
              )}
            </div>

            {/* 10 Popular Clickable Tags */}
            <div className="flex flex-wrap gap-2">
              {POPULAR_DECISION_REASON_TAGS.map((tag) => {
                const active = selectedReasonKeys.includes(tag.key);
                const label = pickReasonTagLabel(tag, uiLang);
                return (
                  <button
                    key={tag.key}
                    type="button"
                    onClick={() => toggleReasonTag(tag.key)}
                    className={`rounded-xl border-2 px-3 py-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer transition ${
                      active
                        ? "bg-[#FDE047] text-[#111111] border-[#111111] shadow-[2px_2px_0px_#111111]"
                        : "bg-white text-stone-700 border-stone-300 hover:border-[#111111] ca-chip-hover"
                    }`}
                  >
                    <span>{tag.emoji}</span>
                    <span>{label}</span>
                    {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value.slice(0, 140))}
              placeholder={
                isKo
                  ? "직접 입력도 가능 (선택 · 비워둬도 바로 등록됩니다)"
                  : "Or write your own one-liner (optional — leave blank to submit right away)"
              }
              className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-4 py-3 text-sm sm:text-base font-bold placeholder:text-stone-400 focus:outline-none rounded-xl"
            />
          </div>

          {/* 4. Optional Collapsible Specs (Multi-Select Rounds!) */}
          <div className="border-t-2 border-stone-200 pt-5 space-y-3">
            <button
              type="button"
              onClick={() => setShowSpecs((v) => !v)}
              className="w-full flex items-center justify-between gap-2 rounded-xl border-2 border-stone-300 hover:border-[#111111] bg-[#FAFAF9] hover:bg-[#FEFCE8] px-4 py-4 text-left cursor-pointer transition"
            >
              <span className="text-base font-black text-[#111111]">
                {isKo ? "+ 상세 스펙 입력 (선택)" : "+ Add specs (optional)"}
              </span>
              {showSpecs ? (
                <ChevronUp className="w-5 h-5 text-[#111111] shrink-0" />
              ) : (
                <ChevronDown className="w-5 h-5 text-[#111111] shrink-0" />
              )}
            </button>

            {showSpecs && (
              <div className="rounded-xl border-2 border-[#111111] bg-[#FAFAF9] p-5 space-y-5">
                {/* US vs KR track toggle */}
                <div className="flex flex-wrap gap-2">
                  {(["KR", "US"] as const).map((trk) => (
                    <button
                      key={trk}
                      type="button"
                      onClick={() => {
                        setSpecTrack(trk);
                        setSelectedRounds([]);
                        setCustomRound("");
                      }}
                      className={`px-4 py-2 text-sm font-black border-2 border-[#111111] cursor-pointer transition ${
                        specTrack === trk
                          ? "bg-[#111111] text-[#FDE047]"
                          : "bg-white text-stone-700 hover:bg-stone-100"
                      }`}
                    >
                      {trk === "KR"
                        ? isKo
                          ? "🇰🇷 한국 입시"
                          : "🇰🇷 Korea"
                        : isKo
                          ? "🇺🇸 미국 · 해외"
                          : "🇺🇸 US / Global"}
                    </button>
                  ))}
                </div>

                {/* Multi-select Simplified Admission Rounds + Custom Input */}
                <div className="space-y-2.5">
                  <div className="text-sm font-black text-stone-700">
                    {isKo ? "전형 (여러 개 선택 가능)" : "Admission rounds (multi-select)"}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(specTrack === "US"
                      ? ["ED", "EA", "RD", "Transfer", "International"]
                      : isKo
                        ? ["수시", "정시", "유학생(외국인)", "재외국민/특례", "편입"]
                        : ["Early (Susi)", "Regular (Jeongsi)", "International", "Overseas Korean", "Transfer"]
                    ).map((round) => {
                      const active = selectedRounds.includes(round);
                      return (
                        <button
                          key={round}
                          type="button"
                          onClick={() => toggleRound(round)}
                          className={`px-3.5 py-2 text-sm font-black border-2 border-[#111111] cursor-pointer transition ${
                            active
                              ? "bg-[#A3E635] text-[#111111]"
                              : "bg-white text-stone-700 hover:bg-[#FFFBEB]"
                          }`}
                        >
                          {active ? "✓ " : ""}
                          {round}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={customRound}
                    onChange={(e) => setCustomRound(e.target.value.slice(0, 40))}
                    placeholder={
                      specTrack === "US"
                        ? isKo
                          ? "직접 입력 (예: REA, GKS, QuestBridge)"
                          : "Other / custom (e.g. REA, QuestBridge)"
                        : isKo
                          ? "직접 입력 (예: 학종, 논술, GKS 장학생, 농어촌)"
                          : "Other / custom (e.g. GKS, Language Program)"
                    }
                    className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3.5 py-2.5 text-sm font-bold placeholder:text-stone-400 focus:outline-none"
                  />
                </div>

                {/* Quantified Spec Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-sm font-black text-stone-700">
                      {specTrack === "US"
                        ? "GPA (4.0)"
                        : isKo
                          ? "내신 등급"
                          : "GPA (1.0–9.0)"}
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={gpaText}
                      onChange={(e) => setGpaText(e.target.value.slice(0, 20))}
                      placeholder={specTrack === "US" ? "3.95" : "1.25"}
                      className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3.5 py-3 text-base font-bold tabular focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-black text-stone-700">
                      {specTrack === "US"
                        ? "SAT / ACT"
                        : isKo
                          ? "수능 등급"
                          : "CSAT / Test"}
                    </label>
                    <input
                      type="text"
                      value={testScoreText}
                      onChange={(e) => setTestScoreText(e.target.value.slice(0, 40))}
                      placeholder={specTrack === "US" ? "SAT 1550" : "국1 수1 영1 과1"}
                      className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3.5 py-3 text-base font-bold tabular focus:outline-none"
                    />
                  </div>
                  {specTrack === "US" && (
                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-sm font-black text-stone-700">AP / IB</label>
                      <input
                        type="text"
                        value={apIbText}
                        onChange={(e) => setApIbText(e.target.value.slice(0, 40))}
                        placeholder="AP 10 / IB 42"
                        className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3.5 py-3 text-base font-bold focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {/* Scholarship Chips */}
                <div className="space-y-2">
                  <div className="text-sm font-black text-stone-700">
                    {isKo ? "장학금" : "Scholarship"}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(isKo
                      ? ["없음", "전액", "반액", "일부"]
                      : ["None", "Full", "Half", "Partial"]
                    ).map((sc) => {
                      const active = scholarshipText === sc;
                      return (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => setScholarshipText(active ? "" : sc)}
                          className={`px-3.5 py-2 text-sm font-black border-2 border-[#111111] cursor-pointer ${
                            active
                              ? "bg-[#FDE047] text-[#111111]"
                              : "bg-white text-stone-700 hover:bg-stone-100"
                          }`}
                        >
                          {sc}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* EC */}
                <div className="space-y-1">
                  <label className="text-sm font-black text-stone-700">
                    {isKo ? "비교과 / 수상 (쉼표 구분)" : "ECs / Awards"}
                  </label>
                  <input
                    type="text"
                    value={ecText}
                    onChange={(e) => setEcText(e.target.value.slice(0, 120))}
                    placeholder={isKo ? "올림피아드 은상, 동아리장" : "USAMO, Lab intern"}
                    className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3.5 py-3 text-base font-bold focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 5. Optional Anonymous ID & Delete Password (Zero Friction!) */}
          <div className="border-t-2 border-stone-200 pt-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-sm font-black text-[#111111]">
                {isKo ? "익명 닉네임 · 삭제 비밀번호 (선택)" : "Anonymous ID & Delete PIN (optional)"}
              </span>
              <span className="text-[11px] font-semibold text-stone-500">
                {isKo
                  ? "비워둬도 현재 브라우저에서 바로 삭제 가능 · 비번 설정 시 타 기기에서도 삭제 가능"
                  : "Leave blank to delete from this browser anytime; set a 4+ char PIN to delete from any device"}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={nicknameText}
                onChange={(e) => setNicknameText(e.target.value.slice(0, 24))}
                placeholder={isKo ? "익명 닉네임 (예: 27학번, 비우면 익명)" : "Anonymous handle (optional)"}
                className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3.5 py-2.5 text-sm font-bold placeholder:text-stone-400 focus:outline-none"
              />
              <input
                type="password"
                autoComplete="new-password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value.slice(0, 32))}
                placeholder={isKo ? "삭제 비밀번호 4자+ (선택)" : "Delete password 4+ chars (optional)"}
                className="w-full bg-white border-2 border-stone-300 focus:border-[#111111] px-3.5 py-2.5 text-sm font-bold placeholder:text-stone-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Big Primary Submit */}
          <button
            type="submit"
            disabled={submitting || validEntries.length === 0 || !admissionYear}
            className="nb-btn bg-[#111111] text-[#FDE047] hover:bg-[#27272A] disabled:opacity-40 w-full py-4 sm:py-5 px-6 text-lg font-black flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>
              {submitting
                ? isKo
                  ? "저장 중..."
                  : "Saving..."
                : isKo
                  ? "등록 완료 →"
                  : "Submit →"}
            </span>
          </button>
        </form>
      )}
    </main>
  );
}
