"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  ExternalLink,
  FilePlus2,
  MapPin,
  CheckCircle2,
  Bell,
  Newspaper,
  BookOpen,
  Share2,
  Check,
  Database,
  Search,
  ChevronDown,
  ChevronRight,
  Award,
} from "lucide-react";
import { useApp } from "./AppContext";
import { pickText, formatUniversityName } from "@/lib/i18n";
import { trackGaEvent } from "@/lib/analytics";
import UniversityEmblem from "./UniversityEmblem";
import UniversityAutocomplete, { type AutocompleteUniversity } from "./UniversityAutocomplete";
import { VsAnimatedBar, useAnimatedPct } from "./VsAnimatedBar";
import VsReasonsSection, { type VsReasonsMeta } from "./VsReasonsSection";
import VsDebateComments from "./VsDebateComments";
import AffiliateToolkitStrip from "./AffiliateToolkitStrip";
import AmazonContextualShelf from "./AmazonContextualShelf";
import type { UniversityProfile, CrossAdmitSubmission, LocalizedText, WorldRegion } from "@/lib/types";
import type { VsReasonItem } from "@/lib/vsReasons";

interface VsApiResponse {
  success: boolean;
  pairSlug: string;
  left: UniversityProfile;
  right: UniversityProfile;
  isTrackLeft?: boolean;
  isTrackRight?: boolean;
  rawPageHref?: string;
  stats: {
    leftPct: number;
    rightPct: number;
    choseLeft: number;
    choseRight: number;
    totalAdmitted: number;
    ciMargin: string;
    dataSource: "curated" | "direct" | "none" | "estimated";
    matchedComparisonId: string | null;
  };
  subBreakdown: Array<{ label: string; leftPct: number; rightPct: number; n: number }>;
  reasonsLeft: VsReasonItem[];
  reasonsRight: VsReasonItem[];
  reasonsMeta?: VsReasonsMeta;
  pairSubmissions: Array<
    CrossAdmitSubmission & {
      detailHref?: string;
      choiceSide?: "LEFT" | "RIGHT" | "OTHER";
      registeredNameLocalized?: LocalizedText;
      registeredRegion?: WorldRegion;
      registeredLogoUrl?: string;
      admittedDetails?: Array<{
        name: LocalizedText;
        displayName: string;
        shortName: string;
        slug?: string;
        region?: WorldRegion;
        logoUrl?: string;
      }>;
    }
  >;
  totalPairSubmissionsCount?: number;
  relatedPairs: Array<{
    pairSlug: string;
    leftName: { ko: string; en: string; zh: string; ja: string };
    rightName: { ko: string; en: string; zh: string; ja: string };
    leftShort: string;
    rightShort: string;
  }>;
}

export default function VsDetailClient({
  leftSlug,
  rightSlug,
  initialData = null,
}: {
  leftSlug: string;
  rightSlug: string;
  initialData?: VsApiResponse | null;
}) {
  const router = useRouter();
  const { lang, verifiedOnly, t } = useApp();

  const [allUnis, setAllUnis] = useState<AutocompleteUniversity[]>([]);
  const [data, setData] = useState<VsApiResponse | null>(initialData);
  const [loading, setLoading] = useState<boolean>(!initialData);
  const initialUsedRef = useRef<boolean>(Boolean(initialData));
  const [imgErr, setImgErr] = useState<Record<string, boolean>>({});
  const [copiedLink, setCopiedLink] = useState(false);

  // Raw Selection Dataset Table filters (placed directly beneath VS Hero)
  const [choiceFilter, setChoiceFilter] = useState<"ALL" | "LEFT" | "RIGHT">("ALL");
  const [majorFilter, setMajorFilter] = useState<string>("ALL");
  const [yearFilter, setYearFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [specsOnly, setSpecsOnly] = useState<boolean>(false);
  const [rawQuery, setRawQuery] = useState<string>("");
  const [rawVisible, setRawVisible] = useState<number>(15);
  const [expandedRawId, setExpandedRawId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/universities?mode=picker&includeTracks=true")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setAllUnis(json.universities || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    // Skip blocking client fetch when SSR already provided exact initialData for this pair!
    if (
      initialUsedRef.current &&
      initialData &&
      !verifiedOnly &&
      initialData.pairSlug === `${leftSlug}-vs-${rightSlug}`
    ) {
      initialUsedRef.current = false;
      setData(initialData);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setChoiceFilter("ALL");
    setMajorFilter("ALL");
    setYearFilter("ALL");
    setTypeFilter("ALL");
    setSpecsOnly(false);
    setRawQuery("");
    setRawVisible(15);
    setExpandedRawId(null);
    fetch(
      `/api/vs?left=${encodeURIComponent(leftSlug)}&right=${encodeURIComponent(rightSlug)}&verified=${
        verifiedOnly ? "true" : "false"
      }`
    )
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json.success) setData(json);
        else setData(null);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [leftSlug, rightSlug, verifiedOnly, initialData]);

  const rawSubmissions = data?.pairSubmissions || [];
  const leftMeta = data?.left;
  const rightMeta = data?.right;

  const availableYears = useMemo(() => {
    const s = new Set<number>();
    for (const r of rawSubmissions) {
      if (r.year) s.add(r.year);
    }
    return Array.from(s).sort((a, b) => b - a);
  }, [rawSubmissions]);

  const availableTypes = useMemo(() => {
    const s = new Set<string>();
    for (const r of rawSubmissions) {
      if (r.admissionType && r.admissionType !== "-") s.add(r.admissionType);
    }
    return Array.from(s);
  }, [rawSubmissions]);

  const availableMajors = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of rawSubmissions) {
      const m = (r.registeredMajor || "").trim();
      if (!m || m === "-" || m === "미기재" || m === "미정") continue;
      counts.set(m, (counts.get(m) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, count]) => ({ name, count }));
  }, [rawSubmissions]);

  const choiceCounts = useMemo(() => {
    let l = 0;
    let r = 0;
    if (!leftMeta || !rightMeta) return { left: 0, right: 0 };
    for (const s of rawSubmissions) {
      if (s.choiceSide === "LEFT") l++;
      else if (s.choiceSide === "RIGHT") r++;
      else if (s.registeredSlug === leftMeta.slug || s.registeredUniversity === leftMeta.name.ko) l++;
      else if (s.registeredSlug === rightMeta.slug || s.registeredUniversity === rightMeta.name.ko) r++;
    }
    return { left: l, right: r };
  }, [rawSubmissions, leftMeta, rightMeta]);

  const filteredRawRows = useMemo(() => {
    if (!leftMeta || !rightMeta) return [];
    const q = rawQuery.trim().toLowerCase();
    return rawSubmissions.filter((s) => {
      const isLeft =
        s.choiceSide === "LEFT" ||
        (!s.choiceSide &&
          (s.registeredSlug === leftMeta.slug || s.registeredUniversity === leftMeta.name.ko));
      const isRight =
        s.choiceSide === "RIGHT" ||
        (!s.choiceSide &&
          (s.registeredSlug === rightMeta.slug || s.registeredUniversity === rightMeta.name.ko));
      if (choiceFilter === "LEFT" && !isLeft) return false;
      if (choiceFilter === "RIGHT" && !isRight) return false;
      if (majorFilter !== "ALL" && (s.registeredMajor || "").trim() !== majorFilter) return false;
      if (yearFilter !== "ALL" && String(s.year || "") !== yearFilter) return false;
      if (typeFilter !== "ALL" && (s.admissionType || "-") !== typeFilter) return false;
      if (specsOnly && !s.specs?.gpa && !s.specs?.testScore && !s.specs?.scholarship) return false;
      if (q) {
        const hay = [
          s.registeredUniversity,
          s.registeredMajor,
          s.admissionType || "",
          s.specs?.gpa || "",
          s.specs?.testScore || "",
          s.specs?.scholarship || "",
          s.review || "",
          s.quote || "",
          ...(s.admittedUniversities || []),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rawSubmissions, choiceFilter, majorFilter, yearFilter, typeFilter, specsOnly, rawQuery, leftMeta, rightMeta]);

  const navigatePair = (nextLeft: string, nextRight: string) => {
    router.push(`/vs/${encodeURIComponent(nextLeft)}-vs-${encodeURIComponent(nextRight)}`);
  };

  const handleCopyShareLink = async () => {
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "https://www.crossadmit.com";
      const pathname = typeof window !== "undefined" ? window.location.pathname : `/vs/${leftSlug}-vs-${rightSlug}`;
      const shareUrl = `${origin}${pathname}?ref=vs_share`;
      let payloadText = shareUrl;
      if (data) {
        const lName = formatUniversityName(data.left.name, lang, data.left.countryCode);
        const rName = formatUniversityName(data.right.name, lang, data.right.countryCode);
        const lPct = data.stats.leftPct.toFixed(1);
        const rPct = data.stats.rightPct.toFixed(1);
        const hasData =
          data.stats.totalAdmitted > 0 &&
          data.stats.dataSource !== "none" &&
          data.stats.dataSource !== "estimated";
        payloadText = hasData
          ? lang === "ko"
            ? `[CrossAdmit 동시합격 n=${data.stats.totalAdmitted.toLocaleString()}] ${lName} ${lPct}% vs ${rName} ${rPct}% — ${shareUrl}`
            : `[CrossAdmit n=${data.stats.totalAdmitted.toLocaleString()}] ${lName} ${lPct}% vs ${rName} ${rPct}% — ${shareUrl}`
          : lang === "ko"
            ? `[CrossAdmit 데이터 없음] ${lName} vs ${rName} — 첫 동시합격 기록 남기기: ${shareUrl}`
            : `[CrossAdmit No Data Yet] ${lName} vs ${rName} — Submit the first record: ${shareUrl}`;
      }
      await navigator.clipboard.writeText(payloadText);
      trackGaEvent("vs_share_click", {
        pair: `${leftSlug}-vs-${rightSlug}`,
        has_data: Boolean(
          data &&
            data.stats.totalAdmitted > 0 &&
            data.stats.dataSource !== "none" &&
            data.stats.dataSource !== "estimated"
        ),
      });
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const detailAnimActive = Boolean(
    data &&
      data.stats.totalAdmitted > 0 &&
      data.stats.dataSource !== "none" &&
      data.stats.dataSource !== "estimated"
  );
  const detailAnimKey = data ? `${data.pairSlug}-${data.stats.totalAdmitted}` : "none";
  const animLeftPct = useAnimatedPct(data?.stats.leftPct ?? 0, detailAnimKey, detailAnimActive);
  const animRightPct = useAnimatedPct(data?.stats.rightPct ?? 0, detailAnimKey, detailAnimActive);

  const isKo = lang === "ko";

  if (loading && !data) {
    return (
      <main className="max-w-6xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-10 text-center text-sm font-black">
          {isKo
            ? "두 대학의 비교 통계와 일반 정보를 불러오는 중입니다..."
            : "Loading head-to-head stats and university comparison..."}
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="max-w-6xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-10 text-center space-y-4">
          <h1 className="text-xl font-black">
            {isKo ? "해당 대학 조합을 찾을 수 없습니다." : "University matchup not found."}
          </h1>
          <Link href="/" className="nb-btn inline-block bg-[#FDE047] px-4 py-2 text-xs font-black">
            {isKo ? "← 메인 비교기로 돌아가기" : "← Back to Home"}
          </Link>
        </div>
      </main>
    );
  }

  const { left, right, stats, subBreakdown, reasonsLeft, reasonsRight, pairSubmissions } =
    data;
  const leftDisplay = formatUniversityName(left.name, lang, left.countryCode);
  const rightDisplay = formatUniversityName(right.name, lang, right.countryCode);
  const totalPairCount = data.totalPairSubmissionsCount ?? pairSubmissions.length;
  const hasRealData =
    stats.totalAdmitted > 0 && stats.dataSource !== "none" && stats.dataSource !== "estimated";
  const noDataLabel =
    lang === "ko" ? "데이터 없음" : lang === "zh" ? "暂无数据" : lang === "ja" ? "データなし" : "No data";
  const leftWins = hasRealData && stats.leftPct >= stats.rightPct;

  const formatOfficialRate = (u: UniversityProfile) => {
    const s = u.officialStats;
    if (s?.competitionRate != null) {
      if (isKo) {
        const fill = s.fillRate != null ? ` · 충원율 ${s.fillRate}%` : "";
        const yr = s.year ? ` (대학알리미 ${s.year})` : "";
        return `경쟁률 ${s.competitionRate}:1${fill}${yr}`;
      }
      const fill = s.fillRate != null ? ` · Fill ${s.fillRate}%` : "";
      const yr = s.year ? ` (${s.year})` : "";
      return `Competition ${s.competitionRate}:1${fill}${yr}`;
    }
    if (s?.acceptanceRate != null) {
      const yld = s.officialYieldRate != null ? ` · Yield ${s.officialYieldRate}%` : "";
      const yr = s.year ? ` (IPEDS ${s.year})` : "";
      return isKo ? `합격률 ${s.acceptanceRate}%${yld}${yr}` : `Acceptance ${s.acceptanceRate}%${yld}${yr}`;
    }
    return isKo ? "대학 입학처 공시 기준" : "Official Admissions Report";
  };

  const formatApplicantCounts = (u: UniversityProfile) => {
    const s = u.officialStats;
    if (s?.applied && s?.enrolled) {
      if (s.admitted) {
        return isKo
          ? `${s.applied.toLocaleString()}명 지원 · ${s.admitted.toLocaleString()}명 합격 · ${s.enrolled.toLocaleString()}명 등록`
          : `${s.applied.toLocaleString()} applied · ${s.admitted.toLocaleString()} admitted · ${s.enrolled.toLocaleString()} enrolled`;
      }
      return isKo
        ? `${s.applied.toLocaleString()}명 지원 · ${s.enrolled.toLocaleString()}명 입학`
        : `${s.applied.toLocaleString()} applied · ${s.enrolled.toLocaleString()} enrolled`;
    }
    return isKo ? "대학 입학처 공시 기준" : "Official Admissions Report";
  };

  const formatAdmissionMix = (u: UniversityProfile) => {
    const s = u.officialStats;
    if (s?.susiRatio != null || s?.jeongsiRatio != null) {
      const main = [
        s.susiRatio != null ? (isKo ? `수시 ${s.susiRatio}%` : `Early (Susi) ${s.susiRatio}%`) : null,
        s.jeongsiRatio != null ? (isKo ? `정시 ${s.jeongsiRatio}%` : `Regular (Jeongsi) ${s.jeongsiRatio}%`) : null,
      ]
        .filter(Boolean)
        .join(" · ");
      const subParts = isKo
        ? [
            s.hakjongRatio != null ? `학종 ${s.hakjongRatio}%` : null,
            s.gyogwaRatio != null ? `교과 ${s.gyogwaRatio}%` : null,
            s.suneungRatio != null ? `수능 ${s.suneungRatio}%` : null,
          ].filter(Boolean)
        : [];
      return subParts.length > 0 ? `${main} (${subParts.join(" · ")})` : main;
    }
    return u.region === "KR"
      ? isKo
        ? "대학 입학처 모집요강 기준"
        : "Per University Admissions Policy"
      : isKo
      ? "해외 입학사정관제 (Holistic / Early·Regular)"
      : "Holistic Review (Early / Regular)";
  };

  const formatUniType = (raw: string) => {
    if (isKo) return raw;
    if (raw === "국립") return "National / Public";
    if (raw === "사립") return "Private";
    if (raw === "해외") return "International";
    return raw;
  };

  const specRows: Array<{ label: string; leftVal: string; rightVal: string }> = [
    {
      label: isKo ? "국가 / 도시" : "Country / City",
      leftVal: `${left.city}, ${left.country}`,
      rightVal: `${right.city}, ${right.country}`,
    },
    {
      label: isKo ? "설립 구분" : "Institution Type",
      leftVal: formatUniType(left.type),
      rightVal: formatUniType(right.type),
    },
    {
      label: isKo ? "동시합격 평균 선택률 (Yield)" : "Cross-Admit Preference / Yield",
      leftVal: left.officialStats?.officialYieldRate
        ? `${left.officialStats.officialYieldRate}% (IPEDS ${left.officialStats.year})`
        : `${left.yieldRate}%`,
      rightVal: right.officialStats?.officialYieldRate
        ? `${right.officialStats.officialYieldRate}% (IPEDS ${right.officialStats.year})`
        : `${right.yieldRate}%`,
    },
    {
      label: isKo ? "공식 경쟁률 / 합격률" : "Acceptance / Competition Rate",
      leftVal: formatOfficialRate(left),
      rightVal: formatOfficialRate(right),
    },
    {
      label: isKo ? "공식 지원 · 입학(등록) 인원" : "Applicants & Enrollment",
      leftVal: formatApplicantCounts(left),
      rightVal: formatApplicantCounts(right),
    },
    ...(left.officialStats?.susiRatio != null || right.officialStats?.susiRatio != null
      ? [
          {
            label: isKo ? "수시 · 정시 / 전형별 선발 비율" : "Admissions Cycle Mix",
            leftVal: formatAdmissionMix(left),
            rightVal: formatAdmissionMix(right),
          },
        ]
      : []),
    ...(left.officialStats?.totalStudents || right.officialStats?.totalStudents
      ? [
          {
            label: isKo ? "재학생 규모 (공시)" : "Total Enrollment",
            leftVal: left.officialStats?.totalStudents
              ? isKo
                ? `${left.officialStats.totalStudents.toLocaleString()}명`
                : left.officialStats.totalStudents.toLocaleString()
              : "-",
            rightVal: right.officialStats?.totalStudents
              ? isKo
                ? `${right.officialStats.totalStudents.toLocaleString()}명`
                : right.officialStats.totalStudents.toLocaleString()
              : "-",
          },
        ]
      : []),
    {
      label: isKo ? "의과대학 (Medical)" : "Medical School",
      leftVal: left.hasMedical ? (isKo ? "보유 (Medical School)" : "Yes (Medical School)") : isKo ? "미보유" : "No",
      rightVal: right.hasMedical ? (isKo ? "보유 (Medical School)" : "Yes (Medical School)") : isKo ? "미보유" : "No",
    },
    {
      label: isKo ? "영어트랙 / Study in Korea" : "English Track / International",
      leftVal: left.studyInKorea
        ? isKo
          ? `${left.studyInKorea.englishTrack ? "영어트랙 운영" : "한국어 위주"} · ${
              left.studyInKorea.gksAvailable ? "GKS 가능" : "일반"
            }`
          : `${left.studyInKorea.englishTrack ? "English Track Available" : "Korean Track"} · ${
              left.studyInKorea.gksAvailable ? "GKS Eligible" : "Standard"
            }`
        : isKo
        ? "해외 정규 영어/현지 커리큘럼"
        : "Standard Degree Curriculum",
      rightVal: right.studyInKorea
        ? isKo
          ? `${right.studyInKorea.englishTrack ? "영어트랙 운영" : "한국어 위주"} · ${
              right.studyInKorea.gksAvailable ? "GKS 가능" : "일반"
            }`
          : `${right.studyInKorea.englishTrack ? "English Track Available" : "Korean Track"} · ${
              right.studyInKorea.gksAvailable ? "GKS Eligible" : "Standard"
            }`
        : isKo
        ? "해외 정규 영어/현지 커리큘럼"
        : "Standard Degree Curriculum",
    },
    {
      label: isKo ? "어학 요건 / 참고 등록금" : "Language Req. / Tuition",
      leftVal: left.studyInKorea
        ? `${left.studyInKorea.topikRequirement} / ${left.studyInKorea.tuitionSummary}`
        : isKo
        ? "공식 입학처 요강 기준"
        : "See Official Admissions Office",
      rightVal: right.studyInKorea
        ? `${right.studyInKorea.topikRequirement} / ${right.studyInKorea.tuitionSummary}`
        : isKo
        ? "공식 입학처 요강 기준"
        : "See Official Admissions Office",
    },
    {
      label: isKo ? "최근 공식 공지 마감" : "Latest Admissions Notice",
      leftVal: left.notices[0]?.dday || (isKo ? "상시" : "Rolling"),
      rightVal: right.notices[0]?.dday || (isKo ? "상시" : "Rolling"),
    },
    {
      label: isKo ? "라운지 커뮤니티 멤버" : "Lounge Community Members",
      leftVal: isKo ? `${left.members.toLocaleString()}명` : left.members.toLocaleString(),
      rightVal: isKo ? `${right.members.toLocaleString()}명` : right.members.toLocaleString(),
    },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-7">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t.nav.home}</span>
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="nb-btn bg-[#FDE047] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>
              {copiedLink
                ? isKo
                  ? "통계+링크 복사됨"
                  : "Stat & link copied"
                : isKo
                  ? "통계·링크 복사"
                  : "Copy stat & link"}
            </span>
          </button>
          <Link
            href={`/univ/${left.slug}`}
            className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{isKo ? `${left.shortName} 라운지` : `${left.shortName} Lounge`}</span>
          </Link>
          <Link
            href={`/univ/${right.slug}`}
            className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{isKo ? `${right.shortName} 라운지` : `${right.shortName} Lounge`}</span>
          </Link>
        </div>
      </div>

      {/* 1. Spacious, High-Contrast Logo vs Logo Hero Scoreboard */}
      <section className="nb-box bg-white p-6 sm:p-10 space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="bg-[#FDE047] border border-[#18181B] rounded-md px-2.5 py-0.5 text-xs font-black">
            HEAD-TO-HEAD COMPARISON
          </span>
          <span className="bg-stone-100 border border-stone-200 rounded-lg px-3 py-1 text-xs sm:text-sm font-bold text-stone-600 tabular">
            {!hasRealData
              ? isKo
                ? "데이터 없음 (n=0) · 첫 실측 기록 참여 가능"
                : "No data yet (n=0)"
              : isKo
              ? `실측 표본 n=${stats.totalAdmitted.toLocaleString()} · 95% CI ${stats.ciMargin}`
              : `Verified Sample n=${stats.totalAdmitted.toLocaleString()} · 95% CI ${stats.ciMargin}`}
          </span>
        </div>

        <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-center">
          {pickText(left.name, lang)} <span className="text-stone-400">vs</span>{" "}
          {pickText(right.name, lang)}
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-11 gap-6 items-center">
          {/* Left School */}
          <div className="md:col-span-5 bg-[#FAFAF9] border border-stone-200 rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
            <UniversityEmblem
              shortName={left.shortName}
              color={left.color}
              logoUrl={left.logoUrl}
              countryCode={left.countryCode}
              size="xl"
            />
            <div className="space-y-0.5">
              <div className="text-lg sm:text-xl font-black">{leftDisplay}</div>
              <div className="text-xs font-semibold text-stone-500">
                {left.city}, {left.country}
              </div>
            </div>
            <div>
              <div
                className={`${hasRealData ? "text-5xl sm:text-6xl" : "text-2xl sm:text-3xl py-2"} font-black tabular leading-none ${
                  hasRealData ? (leftWins ? "ca-vs-win-pct" : "ca-vs-lose-pct") : "text-stone-400"
                }`}
              >
                {hasRealData ? `${animLeftPct.toFixed(1)}%` : noDataLabel}
              </div>
              <div className="text-xs font-bold text-stone-500 mt-1.5">
                {hasRealData
                  ? stats.choseLeft > 0
                    ? isKo
                      ? `${stats.choseLeft}명 선택`
                      : `${stats.choseLeft} chose`
                    : isKo
                    ? "선택 비율"
                    : "Preference Share"
                  : isKo
                  ? "실측 기록 없음"
                  : "0 records"}
              </div>
            </div>
            {allUnis.length > 0 && (
              <div className="w-full pt-1 text-left">
                <UniversityAutocomplete
                  universities={allUnis}
                  selectedSlug={left.slug}
                  excludeSlug={right.slug}
                  onSelect={(u) => navigatePair(u.slug, right.slug)}
                  placeholder={isKo ? "대학 A 변경..." : "Switch University A..."}
                />
              </div>
            )}
          </div>

          {/* Center VS + Swap */}
          <div className="md:col-span-1 flex md:flex-col items-center justify-center gap-3">
            <div className="w-14 h-14 rounded-full bg-[#18181B] text-[#FDE047] flex items-center justify-center font-black text-lg shadow-md">
              VS
            </div>
            <button
              type="button"
              onClick={() => navigatePair(right.slug, left.slug)}
              className="border border-stone-300 hover:border-[#18181B] bg-white rounded-lg px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              title={isKo ? "좌우 바꾸기" : "Swap sides"}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Right School */}
          <div className="md:col-span-5 bg-[#FAFAF9] border border-stone-200 rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
            <UniversityEmblem
              shortName={right.shortName}
              color={right.color}
              logoUrl={right.logoUrl}
              countryCode={right.countryCode}
              size="xl"
            />
            <div className="space-y-0.5">
              <div className="text-lg sm:text-xl font-black">{rightDisplay}</div>
              <div className="text-xs font-semibold text-stone-500">
                {right.city}, {right.country}
              </div>
            </div>
            <div>
              <div
                className={`${hasRealData ? "text-5xl sm:text-6xl" : "text-2xl sm:text-3xl py-2"} font-black tabular leading-none ${
                  hasRealData ? (!leftWins ? "ca-vs-win-pct" : "ca-vs-lose-pct") : "text-stone-400"
                }`}
              >
                {hasRealData ? `${animRightPct.toFixed(1)}%` : noDataLabel}
              </div>
              <div className="text-xs font-bold text-stone-500 mt-1.5">
                {hasRealData
                  ? stats.choseRight > 0
                    ? isKo
                      ? `${stats.choseRight}명 선택`
                      : `${stats.choseRight} chose`
                    : isKo
                    ? "선택 비율"
                    : "Preference Share"
                  : isKo
                  ? "실측 기록 없음"
                  : "0 records"}
              </div>
            </div>
            {allUnis.length > 0 && (
              <div className="w-full pt-1 text-left">
                <UniversityAutocomplete
                  universities={allUnis}
                  selectedSlug={right.slug}
                  excludeSlug={left.slug}
                  onSelect={(u) => navigatePair(left.slug, u.slug)}
                  placeholder={isKo ? "대학 B 변경..." : "Switch University B..."}
                />
              </div>
            )}
          </div>
        </div>

        {/* Full-Width Animated Split Bar */}
        {hasRealData ? (
          <VsAnimatedBar
            leftPct={stats.leftPct}
            rightPct={stats.rightPct}
            leftColor={left.color}
            rightColor={right.color}
            leftLabel={`${leftDisplay} ${animLeftPct.toFixed(1)}%`}
            rightLabel={`${animRightPct.toFixed(1)}% ${rightDisplay}`}
            animKey={detailAnimKey}
          />
        ) : (
          <div className="h-11 rounded-xl border-2 border-[#18181B] bg-stone-100 flex text-sm font-black tabular overflow-hidden">
            <div className="w-full flex items-center justify-center text-xs sm:text-sm font-bold text-stone-500 px-3 text-center">
              {lang === "ko"
                ? "데이터 없음 · 첫 실측 기록을 남겨주세요"
                : lang === "zh"
                  ? "暂无数据 · 尚无实测同时录取记录"
                  : lang === "ja"
                    ? "データなし · まだ実測データがありません"
                    : "No data yet · Add the first record"}
            </div>
          </div>
        )}

        <div className="bg-[#18181B] text-white rounded-xl px-5 py-3.5 text-xs sm:text-sm font-semibold flex flex-wrap items-center justify-between gap-3">
          <span>
            {!hasRealData || stats.totalAdmitted < 15
              ? lang === "ko"
                ? !hasRealData
                  ? `데이터 없음 — 두 대학 모두 합격했다면 로그인 없이 10초 익명 기록으로 첫 실측 데이터를 열어주세요.`
                  : `현재 실측 표본 n=${stats.totalAdmitted.toLocaleString()}건 — 두 대학 모두 합격했다면 10초 익명 기록으로 정확도를 높여주세요.`
                : lang === "zh"
                  ? `当前实测样本 ${!hasRealData ? "暂无数据" : `n=${stats.totalAdmitted}`} — 同时录取这两所？免登录10秒匿名提交让统计更精准。`
                  : lang === "ja"
                    ? `現在の実測データ ${!hasRealData ? "データなし" : `n=${stats.totalAdmitted}件`} — 両方に合格したらログイン不要10秒で匿名記録できます。`
                    : !hasRealData
                      ? `No data yet — got into both ${leftDisplay} & ${rightDisplay}? Add your 10-second anonymous choice (no login).`
                      : `Only n=${stats.totalAdmitted.toLocaleString()} cross-admits recorded — got into both? Add your 10-second anonymous choice to sharpen this split.`
              : lang === "ko"
                ? "두 대학에 동시 합격하셨나요? 로그인 없이 10초 익명 기록으로 최종 선택을 남기면 통계가 실시간으로 정교해집니다."
                : lang === "zh"
                  ? "同时拿到两所大学的录取了吗？免登录10秒匿名记录你的最终选择，实时更新偏好统计。"
                  : lang === "ja"
                    ? "両方の大学に合格しましたか？ログイン不要10秒の匿名記録で最終進学先を共有すると統計がリアルタイム更新されます。"
                    : `Admitted to both ${leftDisplay} and ${rightDisplay}? Add your 10-second anonymous choice (no login) to update this live split.`}
          </span>
          <Link
            href={`/go?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(
              right.slug
            )}&ref=vs_cta`}
            onClick={() =>
              trackGaEvent("vs_submit_cta_click", {
                pair: `${left.slug}-vs-${right.slug}`,
                placement: "hero_cta",
              })
            }
            className="bg-[#A3E635] text-[#111111] rounded-lg px-4 py-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 shrink-0"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>
              {lang === "ko"
                ? "로그인 없이 10초 등록 →"
                : lang === "zh"
                  ? "免登录10秒提交 →"
                  : lang === "ja"
                    ? "ログイン不要10秒登録 →"
                    : "Add in 10s (no login) →"}
            </span>
          </Link>
        </div>
      </section>

      {/* 1.5 Anonymous VS Debate Comment Board (Right below % Scoreboard, above Raw Data) */}
      <VsDebateComments
        leftSlug={left.slug}
        rightSlug={right.slug}
        leftName={leftDisplay}
        rightName={rightDisplay}
        leftShort={left.shortName}
        rightShort={right.shortName}
        leftColor={left.color}
        rightColor={right.color}
        leftLogoUrl={left.logoUrl}
        rightLogoUrl={right.logoUrl}
      />

      {/* 2. RAW SELECTION DATASET TABLE */}
      <section id="raw-data" className="nb-box bg-white overflow-hidden">
        <div className="px-5 py-4 bg-[#18181B] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[#FDE047]" />
            <div>
              <h2 className="text-base sm:text-lg font-black">
                {isKo
                  ? `실제 선택 로우 데이터 자세히 보기 (${totalPairCount.toLocaleString()}건)`
                  : `Actual Cross-Admit Raw Records (${totalPairCount.toLocaleString()})`}
              </h2>
              <p className="text-xs text-stone-300 font-medium">
                {isKo
                  ? `${leftDisplay} · ${rightDisplay} 동시합격자의 연도·전형·최종선택·스펙·후기 원본 데이터 (행 클릭 시 원문 펼침)`
                  : `Verified ${leftDisplay} & ${rightDisplay} dual-admitted decisions, stats, and reviews (click any row to expand)`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={
                data.rawPageHref ||
                `/raw?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(right.slug)}`
              }
              className="bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] rounded-lg px-3.5 py-1.5 text-xs font-black"
            >
              {isKo ? "전용 페이지에서 쫙 보기 →" : "Open Full Breakdown →"}
            </Link>
            <Link
              href="/raw"
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-lg px-3 py-1.5 text-xs font-bold"
            >
              {isKo ? "전체 100,000+ 데이터" : "All 100,000+ Records"}
            </Link>
          </div>
        </div>

        {/* Inline Filters: Enrolled Choice + Year + Admission Type + Specs + Search */}
        <div className="p-4 bg-[#FAFAF9] border-b border-stone-200 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setChoiceFilter("ALL");
                  trackGaEvent("vs_raw_filter", { pair: `${left.slug}-vs-${right.slug}`, choice: "ALL" });
                  setRawVisible(15);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-black cursor-pointer transition ${
                  choiceFilter === "ALL"
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300"
                }`}
              >
                {isKo ? `전체 (${pairSubmissions.length})` : `All (${pairSubmissions.length})`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setChoiceFilter("LEFT");
                  trackGaEvent("vs_raw_filter", { pair: `${left.slug}-vs-${right.slug}`, choice: "LEFT" });
                  setRawVisible(15);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-black cursor-pointer transition ${
                  choiceFilter === "LEFT"
                    ? "text-white border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300"
                }`}
                style={choiceFilter === "LEFT" ? { backgroundColor: left.color } : undefined}
              >
                {isKo ? `${left.shortName} 선택 (${choiceCounts.left})` : `Chose ${left.shortName} (${choiceCounts.left})`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setChoiceFilter("RIGHT");
                  trackGaEvent("vs_raw_filter", { pair: `${left.slug}-vs-${right.slug}`, choice: "RIGHT" });
                  setRawVisible(15);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-black cursor-pointer transition ${
                  choiceFilter === "RIGHT"
                    ? "text-white border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300"
                }`}
                style={choiceFilter === "RIGHT" ? { backgroundColor: right.color } : undefined}
              >
                {isKo ? `${right.shortName} 선택 (${choiceCounts.right})` : `Chose ${right.shortName} (${choiceCounts.right})`}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {availableMajors.length >= 2 && (
                <select
                  value={majorFilter}
                  onChange={(e) => {
                    setMajorFilter(e.target.value);
                    setRawVisible(15);
                  }}
                  className="rounded-lg border-2 border-[#18181B] bg-[#FEFCE8] px-2.5 py-1.5 text-xs font-black text-[#111111]"
                >
                  <option value="ALL">{isKo ? "전체 전공" : "All Majors"}</option>
                  {availableMajors.map((m) => (
                    <option key={m.name} value={m.name}>
                      {m.name} ({m.count})
                    </option>
                  ))}
                </select>
              )}

              <select
                value={yearFilter}
                onChange={(e) => {
                  setYearFilter(e.target.value);
                  setRawVisible(15);
                }}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold"
              >
                <option value="ALL">{isKo ? "전체 연도" : "All Years"}</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    {isKo ? `${y}년` : y}
                  </option>
                ))}
              </select>

              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setRawVisible(15);
                }}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold"
              >
                <option value="ALL">{isKo ? "전체 전형" : "All Cycles"}</option>
                {availableTypes.map((tp) => (
                  <option key={tp} value={tp}>
                    {tp}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setSpecsOnly((v) => !v);
                  setRawVisible(15);
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-black cursor-pointer ${
                  specsOnly
                    ? "bg-[#38BDF8] text-[#111111] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300"
                }`}
              >
                {isKo ? "스펙 포함만" : "With Specs Only"}
              </button>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={rawQuery}
                  onChange={(e) => {
                    setRawQuery(e.target.value);
                    setRawVisible(15);
                  }}
                  placeholder={isKo ? "학과·내신·수능·후기 검색..." : "Search major, GPA, SAT, review..."}
                  className="rounded-lg border border-stone-300 bg-white pl-8 pr-3 py-1.5 text-xs font-bold w-48 focus:outline-none focus:border-[#18181B]"
                />
              </div>
            </div>
          </div>
        </div>

        {filteredRawRows.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <div className="text-sm font-black text-stone-700">
              {pairSubmissions.length === 0
                ? isKo
                  ? "아직 이 조합의 개별 실측 기록이 없습니다. 첫 번째 동시합격 선택을 기록해 보세요!"
                  : "No verified dual-admitted records logged for this pair yet. Be the first to submit!"
                : isKo
                ? "선택한 필터 조건에 맞는 기록이 없습니다."
                : "No records match your current filters."}
            </div>
            {pairSubmissions.length === 0 && (
              <Link
                href={`/crossadmit/register?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(
                  right.slug
                )}`}
                onClick={() =>
                  trackGaEvent("vs_submit_cta_click", {
                    pair: `${left.slug}-vs-${right.slug}`,
                    placement: "empty_raw",
                  })
                }
                className="nb-btn inline-flex items-center gap-1.5 bg-[#A3E635] px-4 py-2 text-xs font-black mt-2"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>{isKo ? "첫 기록 남기기 →" : "Submit First Record →"}</span>
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Zero-Horizontal-Scroll Raw Selection Cards (< 768px) */}
            <div className="md:hidden divide-y divide-stone-200">
              {filteredRawRows.slice(0, rawVisible).map((s) => {
                const isLeftChoice =
                  s.choiceSide === "LEFT" ||
                  (!s.choiceSide &&
                    (s.registeredSlug === left.slug || s.registeredUniversity === left.name.ko));
                const isRightChoice =
                  s.choiceSide === "RIGHT" ||
                  (!s.choiceSide &&
                    (s.registeredSlug === right.slug || s.registeredUniversity === right.name.ko));
                const choiceColor = isLeftChoice
                  ? left.color
                  : isRightChoice
                    ? right.color
                    : "#18181B";
                const matchedUniLogo = allUnis.find(
                  (u) => u.slug === s.registeredSlug || u.name.ko === s.registeredUniversity
                )?.logoUrl;
                const choiceLogo =
                  s.registeredLogoUrl ||
                  matchedUniLogo ||
                  (isLeftChoice ? left.logoUrl : isRightChoice ? right.logoUrl : undefined);
                const enrolledDisplay = s.registeredNameLocalized
                  ? formatUniversityName(s.registeredNameLocalized, lang, s.registeredRegion)
                  : s.registeredUniversity;
                const expanded = expandedRawId === s.id;
                const specParts = [
                  s.specs?.gpa || "",
                  s.specs?.testScore || "",
                  s.specs?.apIb || "",
                  s.specs?.scholarship ? `🏆 ${s.specs.scholarship}` : "",
                ].filter(Boolean);
                const findOtherMajor = (candidates: Array<string | undefined>): string | undefined => {
                  if (!s.admittedMajors || typeof s.admittedMajors !== "object") return undefined;
                  const map = new Map<string, string>();
                  for (const [k, v] of Object.entries(s.admittedMajors)) {
                    const val = (v || "").trim();
                    if (!val || /^(전공\s*미상|미정|undecided|unknown|-)$/i.test(val)) continue;
                    const lk = k.trim().toLowerCase();
                    map.set(lk, val);
                    const stripped = lk.replace(/\([^)]*캠\)$/, "").trim();
                    if (stripped && !map.has(stripped)) map.set(stripped, val);
                  }
                  for (const c of candidates) {
                    if (!c) continue;
                    const hit = map.get(c.trim().toLowerCase());
                    if (hit) return hit;
                  }
                  return undefined;
                };
                const others: Array<{ label: string; major?: string }> =
                  s.admittedDetails && s.admittedDetails.length > 0
                    ? s.admittedDetails
                        .filter((d) => d.slug !== s.registeredSlug && d.displayName !== s.registeredUniversity)
                        .map((d) => ({
                          label:
                            lang === "ko"
                              ? formatUniversityName(d.name, lang, d.region)
                              : d.shortName || formatUniversityName(d.name, lang, d.region),
                          major: findOtherMajor([
                            d.displayName,
                            d.name.ko,
                            d.name.ko?.replace(/\([^)]*캠\)$/, "").trim(),
                            d.name.en,
                            d.shortName,
                            d.slug,
                          ]),
                        }))
                    : s.admittedUniversities
                        .filter((u) => u !== s.registeredUniversity)
                        .map((u) => ({ label: u, major: findOtherMajor([u]) }));
                const reviewText = s.review || s.quote || "";

                return (
                  <article
                    key={`m-${s.id}`}
                    onClick={() => setExpandedRawId(expanded ? null : s.id)}
                    className={`p-3.5 space-y-2.5 cursor-pointer transition ${
                      expanded ? "bg-[#FFFBEB]" : "bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className="font-mono text-xs font-black text-stone-800 tabular">
                          {s.year || "—"}
                        </span>
                        <span className="bg-stone-100 border border-stone-300 rounded px-1.5 py-0.5 text-[11px] font-bold text-stone-700">
                          {s.admissionType || (isKo ? "수시/정시" : "Regular")}
                        </span>
                      </div>
                      <Link
                        href={s.detailHref || `/admissions/${encodeURIComponent(s.id)}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-black text-[#111111] shrink-0"
                      >
                        <span>{isKo ? "상세 →" : "Details →"}</span>
                      </Link>
                    </div>

                    <div className="flex items-center gap-2.5">
                      {choiceLogo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={choiceLogo}
                          alt={s.registeredUniversity}
                          className="w-8 h-8 object-contain bg-white border border-stone-300 rounded-lg p-0.5 shrink-0"
                        />
                      ) : (
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: choiceColor }}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-black leading-snug break-words text-[#111111]">
                          ✓ {enrolledDisplay}
                        </div>
                        <div className="text-xs font-bold text-stone-600 break-words">
                          {s.registeredMajor || (lang === "ko" ? "전공 미상" : "Undeclared")}
                        </div>
                      </div>
                    </div>

                    {others.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-black text-stone-400">
                          {isKo ? "동시 합격" : "Co-Admitted"}
                        </span>
                        {others.map((o, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 bg-stone-100 border border-stone-200 rounded-md px-2 py-0.5 text-[11px] font-bold text-stone-700 max-w-full"
                          >
                            <span className="truncate">{o.label}</span>
                            {o.major && (
                              <span className="text-[10.5px] font-bold text-sky-800 truncate max-w-[120px]">
                                ({o.major})
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}

                    {specParts.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {specParts.map((sp, i) => (
                          <span
                            key={i}
                            className="rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-bold text-sky-900"
                          >
                            {sp}
                          </span>
                        ))}
                      </div>
                    )}

                    {reviewText && (
                      <p
                        className={`text-[13px] font-medium text-stone-700 leading-relaxed break-words ${
                          expanded ? "" : "line-clamp-3"
                        }`}
                      >
                        “{reviewText}”
                      </p>
                    )}

                    {expanded && (
                      <div className="pt-2 border-t border-amber-200 flex justify-end">
                        <Link
                          href={s.detailHref || `/admissions/${encodeURIComponent(s.id)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="nb-btn bg-[#18181B] text-[#FDE047] px-3.5 py-1.5 text-xs font-black"
                        >
                          {isKo ? "개별 상세 페이지 보기 →" : "View Full Profile →"}
                        </Link>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Desktop Full Table View (>= 768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className="bg-stone-100 border-b-2 border-[#18181B] text-xs font-black text-stone-700 whitespace-nowrap">
                    <th className="w-8 px-2.5 py-3 text-center">#</th>
                    <th className="px-3 py-3 text-left">{isKo ? "연도" : "Year"}</th>
                    <th className="px-3 py-3 text-left">{isKo ? "전형" : "Cycle"}</th>
                    <th className="px-3 py-3 text-left">{isKo ? "최종 선택 (대학 · 전공)" : "Enrolled (School · Major)"}</th>
                    <th className="px-3 py-3 text-left">{isKo ? "함께 합격한 대학" : "Also Admitted"}</th>
                    <th className="px-3 py-3 text-left">{isKo ? "스펙 (내신 · 수능 · GPA · 장학)" : "Stats (GPA · Test · Aid)"}</th>
                    <th className="px-3 py-3 text-left">{isKo ? "선택 사유 / 후기" : "Review / Decision Note"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {filteredRawRows.slice(0, rawVisible).map((s) => {
                    const isLeftChoice =
                      s.choiceSide === "LEFT" ||
                      (!s.choiceSide &&
                        (s.registeredSlug === left.slug || s.registeredUniversity === left.name.ko));
                    const isRightChoice =
                      s.choiceSide === "RIGHT" ||
                      (!s.choiceSide &&
                        (s.registeredSlug === right.slug || s.registeredUniversity === right.name.ko));
                    const choiceColor = isLeftChoice
                      ? left.color
                      : isRightChoice
                        ? right.color
                        : "#18181B";
                    const matchedUniLogo = allUnis.find(
                      (u) => u.slug === s.registeredSlug || u.name.ko === s.registeredUniversity
                    )?.logoUrl;
                    const choiceLogo =
                      s.registeredLogoUrl ||
                      matchedUniLogo ||
                      (isLeftChoice ? left.logoUrl : isRightChoice ? right.logoUrl : undefined);
                    const enrolledDisplay = s.registeredNameLocalized
                      ? formatUniversityName(s.registeredNameLocalized, lang, s.registeredRegion)
                      : s.registeredUniversity;
                    const expanded = expandedRawId === s.id;
                    const specParts = [
                      s.specs?.gpa || "",
                      s.specs?.testScore || "",
                      s.specs?.apIb || "",
                      s.specs?.scholarship ? `🏆 ${s.specs.scholarship}` : "",
                    ].filter(Boolean);
                    const findOtherMajor = (
                      candidates: Array<string | undefined>
                    ): string | undefined => {
                      if (!s.admittedMajors || typeof s.admittedMajors !== "object") return undefined;
                      const map = new Map<string, string>();
                      for (const [k, v] of Object.entries(s.admittedMajors)) {
                        const val = (v || "").trim();
                        if (!val || /^(전공\s*미상|미정|undecided|unknown|-)$/i.test(val)) continue;
                        const lk = k.trim().toLowerCase();
                        map.set(lk, val);
                        const stripped = lk.replace(/\([^)]*캠\)$/, "").trim();
                        if (stripped && !map.has(stripped)) map.set(stripped, val);
                      }
                      for (const c of candidates) {
                        if (!c) continue;
                        const hit = map.get(c.trim().toLowerCase());
                        if (hit) return hit;
                      }
                      return undefined;
                    };
                    const others: Array<{ label: string; major?: string }> =
                      s.admittedDetails && s.admittedDetails.length > 0
                        ? s.admittedDetails
                            .filter((d) => d.slug !== s.registeredSlug && d.displayName !== s.registeredUniversity)
                            .map((d) => ({
                              label:
                                lang === "ko"
                                  ? formatUniversityName(d.name, lang, d.region)
                                  : d.shortName || formatUniversityName(d.name, lang, d.region),
                              major: findOtherMajor([
                                d.displayName,
                                d.name.ko,
                                d.name.ko?.replace(/\([^)]*캠\)$/, "").trim(),
                                d.name.en,
                                d.shortName,
                                d.slug,
                              ]),
                            }))
                        : s.admittedUniversities
                            .filter((u) => u !== s.registeredUniversity)
                            .map((u) => ({
                              label: u,
                              major: findOtherMajor([u]),
                            }));
                    const reviewText = s.review || s.quote || "";

                    return (
                      <React.Fragment key={s.id}>
                        <tr
                          onClick={() => setExpandedRawId(expanded ? null : s.id)}
                          className={`cursor-pointer transition ${
                            expanded ? "bg-[#FFFBEB]" : "hover:bg-stone-50"
                          }`}
                        >
                          <td className="px-2.5 py-3 text-center text-stone-400">
                            {expanded ? (
                              <ChevronDown className="w-4 h-4 inline text-[#111111]" />
                            ) : (
                              <ChevronRight className="w-4 h-4 inline" />
                            )}
                          </td>
                          <td className="px-3 py-3 font-mono font-bold tabular whitespace-nowrap">
                            {s.year || "—"}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <span className="bg-stone-100 border border-stone-300 rounded px-2 py-0.5 text-[11px] font-bold text-stone-700">
                              {s.admissionType || "수시/정시"}
                            </span>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              {choiceLogo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={choiceLogo}
                                  alt={s.registeredUniversity}
                                  className="w-6 h-6 object-contain bg-white ca-keep-white border border-stone-300 rounded p-0.5 shrink-0"
                                />
                              ) : (
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: choiceColor === "#18181B" ? "#94A3B8" : choiceColor }}
                                />
                              )}
                              <div>
                                <div className="font-black text-[#111111]">
                                  {enrolledDisplay}
                                </div>
                                <div className="text-[11px] font-semibold text-stone-500">
                                  {s.registeredMajor || (lang === "ko" ? "전공 미상" : "Undeclared")}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap gap-1 max-w-[260px]">
                              {others.slice(0, 3).map((o, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 bg-stone-100 border border-stone-300 rounded px-1.5 py-0.5 text-[11px] font-semibold text-stone-700 whitespace-nowrap"
                                  title={o.major ? `${o.label} · ${o.major}` : o.label}
                                >
                                  <span>{o.label}</span>
                                  {o.major && (
                                    <span className="text-[10px] font-bold text-sky-800 max-w-[96px] truncate">
                                      ({o.major})
                                    </span>
                                  )}
                                </span>
                              ))}
                              {others.length > 3 && (
                                <span className="text-[11px] font-mono text-stone-400">
                                  +{others.length - 3}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 font-mono text-xs font-semibold text-stone-800 whitespace-nowrap max-w-[230px] truncate">
                            {specParts.length > 0 ? specParts.slice(0, 2).join(" · ") : "—"}
                          </td>
                          <td className="px-3 py-3 text-xs text-stone-600 max-w-[260px] truncate">
                            {reviewText || "—"}
                          </td>
                        </tr>

                        {expanded && (
                          <tr className="bg-[#FFFBEB] border-b border-stone-300">
                            <td colSpan={7} className="p-4 sm:p-5 space-y-3">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                                <div className="bg-white border border-stone-300 rounded-xl p-3 space-y-1.5">
                                  <div className="text-[10px] font-mono font-bold text-stone-500">
                                    ADMISSION RESULT ({s.year || "—"} · {s.admissionType || (isKo ? "일반" : "Regular")})
                                  </div>
                                  <div className="font-black text-sm text-[#111111]">
                                    ✓ {isKo ? "최종 선택" : "Enrolled"}: {enrolledDisplay} ({s.registeredMajor})
                                  </div>
                                  <div className="text-stone-600 font-semibold">
                                    {isKo ? `동시 합격 (${others.length}곳)` : `Also Admitted (${others.length})`}:{" "}
                                    {others.map((o) => (o.major ? `${o.label} (${o.major})` : o.label)).join(", ")}
                                  </div>
                                </div>

                                <div className="bg-white border border-stone-300 rounded-xl p-3 space-y-1.5">
                                  <div className="text-[10px] font-mono font-bold text-stone-500">
                                    SPECS & BACKGROUND
                                  </div>
                                  <div className="font-mono font-bold text-stone-800">
                                    {specParts.length > 0 ? specParts.join(" · ") : isKo ? "스펙 미기재" : "Stats not listed"}
                                  </div>
                                  {s.specs?.extracurriculars && s.specs.extracurriculars.length > 0 && (
                                    <div className="flex flex-wrap gap-1 pt-1">
                                      {s.specs.extracurriculars.map((ec, i) => (
                                        <span
                                          key={i}
                                          className="bg-stone-100 border border-stone-200 rounded px-1.5 py-0.5 text-[11px] font-semibold inline-flex items-center gap-0.5"
                                        >
                                          <Award className="w-3 h-3 text-stone-500" />
                                          {ec}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                <div className="bg-white border border-stone-300 rounded-xl p-3 space-y-1.5">
                                  <div className="text-[10px] font-mono font-bold text-stone-500">
                                    FULL REVIEW / SELECTION REASON
                                  </div>
                                  <p className="text-xs sm:text-sm font-medium text-stone-800 leading-relaxed">
                                    {reviewText ? `“${reviewText}”` : isKo ? "등록된 후기가 없습니다." : "No written note provided."}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
                                <div className="flex gap-2">
                                  <Link
                                    href={s.detailHref || `/admissions/${encodeURIComponent(s.id)}`}
                                    className="nb-btn bg-[#18181B] text-[#FDE047] px-3 py-1.5 text-xs"
                                  >
                                    {isKo ? "개별 상세 페이지 →" : "Full Profile →"}
                                  </Link>
                                </div>
                                <span className="font-mono text-[10px] text-stone-500">
                                  ID: {s.id}
                                </span>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {rawVisible < filteredRawRows.length && (
              <div className="p-3.5 bg-[#FAFAF9] border-t border-stone-200 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setRawVisible(filteredRawRows.length)}
                  className="nb-btn bg-[#18181B] text-[#FDE047] px-5 py-2 text-xs font-black cursor-pointer"
                >
                  {isKo
                    ? `전체 ${filteredRawRows.length.toLocaleString()}건 한 번에 다 펼치기 (현재 ${Math.min(rawVisible, filteredRawRows.length)}건)`
                    : `Expand all ${filteredRawRows.length.toLocaleString()} records (showing ${Math.min(rawVisible, filteredRawRows.length)})`}
                </button>
                <Link
                  href={
                    data.rawPageHref ||
                    `/raw?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(right.slug)}`
                  }
                  className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-2 text-xs font-black"
                >
                  {isKo ? "로우 데이터 전용 페이지에서 크게 보기 →" : "Open Full Raw Dataset View →"}
                </Link>
              </div>
            )}
          </>
        )}
      </section>

      {/* 3. AUTOMATIC GENERAL INFO SIDE-BY-SIDE COMPARISON TABLE */}
      <section className="nb-box bg-white overflow-hidden">
        <div className="px-5 py-4 bg-[#111111] text-[#FDE047] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-black">
            {isKo ? "두 대학 일반 정보 한눈에 비교" : "University Facts Side-by-Side"}
          </h2>
          <span className="text-xs font-bold text-stone-300">
            {isKo
              ? "전 세계 120개국 1,142개 대학 DB 기반 자동 비교표"
              : "Auto-generated from CrossAdmit 1,142-University Global DB"}
          </span>
        </div>

        {/* Campus Photos Side-by-Side */}
        <div className="grid grid-cols-1 md:grid-cols-2 border-b-[3px] border-[#111111]">
          {[left, right].map((u, idx) => (
            <div
              key={u.slug}
              className={`p-4 flex flex-col gap-3 ${idx === 0 ? "md:border-r-[3px] border-[#111111]" : ""}`}
            >
              <div
                className="h-44 relative border-[2.5px] border-[#111111] p-3.5 flex flex-col justify-between text-white overflow-hidden"
                style={{ background: u.coverGradient }}
              >
                {u.coverPhotoUrl && !imgErr[u.slug] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={u.coverPhotoUrl}
                    alt={u.name.en}
                    onError={() => setImgErr((p) => ({ ...p, [u.slug]: true }))}
                    className="absolute inset-0 w-full h-full object-cover opacity-75"
                  />
                )}
                <div className="relative z-10 flex justify-between items-center text-xs font-black">
                  <span className="bg-[#111111] text-[#FDE047] px-2 py-0.5">{u.shortName}</span>
                  <span className="bg-white text-[#111111] border border-[#111111] px-2 py-0.5">
                    {u.country}
                  </span>
                </div>
                <div className="relative z-10 flex items-end gap-2.5 self-start max-w-full">
                  {u.logoUrl && (
                    <div className="w-14 h-14 bg-white border-2 border-[#111111] shadow-[3px_3px_0px_#111111] p-2 flex items-center justify-center shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={u.logoUrl}
                        alt={u.shortName}
                        className="max-w-full max-h-full w-auto h-auto object-contain"
                      />
                    </div>
                  )}
                  <div className="bg-[#111111]/85 px-3 py-1.5 min-w-0">
                    <div className="text-sm font-black truncate">
                      {formatUniversityName(u.name, lang, u.countryCode)}
                    </div>
                    <div className="text-[11px] text-stone-300 flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {u.city}, {u.country}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <p className="text-xs font-semibold text-stone-700 leading-relaxed">
                {pickText(u.description, lang)}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/univ/${u.slug}`}
                  className="nb-btn bg-[#FDE047] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{isKo ? `${u.shortName} 라운지 바로가기 →` : `Visit ${u.shortName} Lounge →`}</span>
                </Link>
                <a
                  href={u.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
                >
                  <span>{isKo ? "공식 사이트" : "Official Website"}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* Structured Spec Rows — Mobile Stacked Cards (< 640px) + Desktop Table (>= 640px) */}
        <div className="sm:hidden divide-y divide-stone-200">
          {specRows.map((row) => (
            <div key={`m-spec-${row.label}`} className="p-3.5 space-y-2 bg-white">
              <div className="text-xs font-black text-stone-500">{row.label}</div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg bg-[#FFFBEB] border border-stone-200 p-2.5 space-y-1">
                  <div className="text-[11px] font-black text-stone-500 truncate">{leftDisplay}</div>
                  <div className="font-bold text-[#111111] break-words leading-snug">{row.leftVal}</div>
                </div>
                <div className="rounded-lg bg-[#FAFAF9] border border-stone-200 p-2.5 space-y-1">
                  <div className="text-[11px] font-black text-stone-500 truncate">{rightDisplay}</div>
                  <div className="font-bold text-[#111111] break-words leading-snug">{row.rightVal}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-[#FAFAF9] border-b-[2.5px] border-[#111111]">
                <th className="text-left p-3.5 font-black w-1/4 border-r-2 border-[#111111]">
                  {isKo ? "비교 항목" : "Metric"}
                </th>
                <th className="text-left p-3.5 font-black w-[37.5%] border-r-2 border-[#111111]">
                  {leftDisplay}
                </th>
                <th className="text-left p-3.5 font-black w-[37.5%]">
                  {rightDisplay}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-[#111111]/15">
              {specRows.map((row) => (
                <tr key={row.label} className="hover:bg-[#FFFBEB]">
                  <td className="p-3.5 font-black text-stone-700 bg-[#FFFBEB]/70 border-r-2 border-[#111111]/20">
                    {row.label}
                  </td>
                  <td className="p-3.5 font-bold border-r-2 border-[#111111]/20">{row.leftVal}</td>
                  <td className="p-3.5 font-bold">{row.rightVal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Side-by-Side Majors Comparison */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[left, right].map((u) => (
          <div key={u.slug} className="nb-box bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black inline-flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" />
                <span>
                  {isKo
                    ? `${formatUniversityName(u.name, lang, u.countryCode)} 대표 학과 (${u.majors.length})`
                    : `${formatUniversityName(u.name, lang, u.countryCode)} Key Majors (${u.majors.length})`}
                </span>
              </h3>
              <span
                className="w-3 h-3 rounded-full border border-[#111111]"
                style={{ backgroundColor: u.color }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {u.majors.map((m) => (
                <span
                  key={m.name}
                  className="text-xs font-bold bg-[#FFFBEB] border-2 border-[#111111] px-2.5 py-1"
                >
                  {lang === "ko" ? m.name : m.nameEn}
                </span>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* 4. Sub-Breakdown & Selection Reasons */}
      {subBreakdown.length > 0 && (
        <section className="nb-box bg-white p-5 space-y-3">
          <h2 className="text-base font-black">
            {isKo ? "세부 학과 · 전형별 선택 비율" : "Breakdown by Major & Admissions Cycle"}
          </h2>
          {subBreakdown.map((sub, i) => (
            <div key={i} className="space-y-1">
              <div className="flex justify-between text-xs font-black tabular">
                <span>
                  {sub.label} <span className="text-stone-400 font-bold">(n={sub.n})</span>
                </span>
                <span>
                  {sub.leftPct}% : {sub.rightPct}%
                </span>
              </div>
              <VsAnimatedBar
                leftPct={sub.leftPct}
                rightPct={sub.rightPct}
                leftColor={left.color}
                rightColor={right.color}
                animKey={`${detailAnimKey}-sub-${i}`}
                heightClass="h-4"
                compact
              />
            </div>
          ))}
        </section>
      )}

      <VsReasonsSection
        left={left}
        right={right}
        leftDisplay={leftDisplay}
        rightDisplay={rightDisplay}
        reasonsLeft={reasonsLeft}
        reasonsRight={reasonsRight}
        reasonsMeta={data.reasonsMeta}
        verifiedOnly={verifiedOnly}
        lang={lang}
      />

      {/* 5. Side-by-Side Official Notices & News */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[left, right].map((u) => (
          <div key={u.slug} className="nb-box bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b-2 border-[#111111] pb-2">
              <h3 className="text-sm font-black inline-flex items-center gap-1.5">
                <Bell className="w-4 h-4" />
                <span>
                  {isKo
                    ? `${formatUniversityName(u.name, lang, u.countryCode)} 최근 공지 · 뉴스`
                    : `${formatUniversityName(u.name, lang, u.countryCode)} Recent Notices & News`}
                </span>
              </h3>
              <Link href={`/univ/${u.slug}`} className="text-xs font-black underline">
                {isKo ? "전체 보기 →" : "View All →"}
              </Link>
            </div>
            <div className="space-y-2.5">
              {u.notices.slice(0, 2).map((n) => (
                <div key={n.id} className="bg-[#FFFBEB] border-2 border-[#111111] p-3 space-y-1">
                  <div className="flex justify-between text-[11px] font-black">
                    <span className="bg-[#FDE047] border border-[#111111] px-1.5 tabular">
                      {n.dday} · {n.tag}
                    </span>
                    <span className="text-stone-500">{n.date}</span>
                  </div>
                  <div className="text-xs font-black leading-snug">{pickText(n.title, lang)}</div>
                </div>
              ))}
              {u.news.slice(0, 1).map((nw) => (
                <div key={nw.id} className="bg-white border-2 border-[#111111] p-3 space-y-1">
                  <div className="text-[11px] font-black text-blue-700 inline-flex items-center gap-1">
                    <Newspaper className="w-3 h-3" />
                    <span>
                      {nw.source} · {nw.date}
                    </span>
                  </div>
                  <div className="text-xs font-bold leading-snug">{pickText(nw.title, lang)}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* 6.5 Student Essential Partner Toolkit */}
      <AffiliateToolkitStrip
        context={left.region === "KR" && right.region === "KR" ? "study-in-korea" : "global"}
        sourcePath={`/vs/${left.slug}-vs-${right.slug}`}
      />

      {/* 6.6 Contextual Amazon Merch & Prime Student Shelf */}
      <AmazonContextualShelf
        mode="vs"
        sourcePath={`/vs/${left.slug}-vs-${right.slug}`}
        leftUniNameEn={left.name.en}
        rightUniNameEn={right.name.en}
        leftUniLabel={formatUniversityName(left.name, lang, left.countryCode)}
        rightUniLabel={formatUniversityName(right.name, lang, right.countryCode)}
      />
    </main>
  );
}
