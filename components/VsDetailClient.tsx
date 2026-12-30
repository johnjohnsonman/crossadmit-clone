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
  Loader2,
  Shuffle,
} from "lucide-react";
import { useApp } from "./AppContext";
import { usePageEffectiveLang } from "./usePageEffectiveLang";
import { pickText, formatUniversityName, I18N } from "@/lib/i18n";
import { getVsCopy, tpl } from "@/lib/vsI18n";
import { getUi12, localizeAdmissionType } from "@/lib/locales12";
import { trackGaEvent } from "@/lib/analytics";
import UniversityEmblem from "./UniversityEmblem";
import UniversityAutocomplete, { type AutocompleteUniversity } from "./UniversityAutocomplete";
import { VsAnimatedBar, useAnimatedPct } from "./VsAnimatedBar";
import VsReasonsSection, { type VsReasonsMeta } from "./VsReasonsSection";
import VsDebateComments from "./VsDebateComments";
import GiveToGetGuideModal from "./GiveToGetGuideModal";
import VsRelatedCommunityStrip from "./VsRelatedCommunityStrip";
import VsRelatedConnectStrip from "./VsRelatedConnectStrip";
import SoftBlurPaywallCard from "./SoftBlurPaywallCard";
import { usePassEntitlement } from "./usePassEntitlement";
import { FREE_VS_RAW_LIMIT } from "@/lib/premium";
import AffiliateToolkitStrip from "./AffiliateToolkitStrip";
import AmazonContextualShelf from "./AmazonContextualShelf";
import type { Lang, UniversityProfile, CrossAdmitSubmission, LocalizedText, WorldRegion } from "@/lib/types";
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
  ssrLang,
}: {
  leftSlug: string;
  rightSlug: string;
  initialData?: VsApiResponse | null;
  ssrLang?: Lang;
}) {
  const router = useRouter();
  const { verifiedOnly, t } = useApp();
  const { unlocked: passUnlocked } = usePassEntitlement();
  const lang = usePageEffectiveLang(ssrLang);

  const [allUnis, setAllUnis] = useState<AutocompleteUniversity[]>(() =>
    initialData ? [initialData.left, initialData.right] : []
  );
  const [data, setData] = useState<VsApiResponse | null>(initialData);
  const [loading, setLoading] = useState<boolean>(!initialData);
  const [imgErr, setImgErr] = useState<Record<string, boolean>>({});
  const [copiedLink, setCopiedLink] = useState(false);

  // Raw Selection Dataset Table filters (placed directly beneath VS Hero)
  const [choiceFilter, setChoiceFilter] = useState<"ALL" | "LEFT" | "RIGHT">("ALL");
  const [majorFilter, setMajorFilter] = useState<string>("ALL");
  const [yearFilter, setYearFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [specsOnly, setSpecsOnly] = useState<boolean>(false);
  const [rawShuffleSeed, setRawShuffleSeed] = useState<number>(0);

  useEffect(() => {
    setRawShuffleSeed(1 + Math.floor(Math.random() * 999_999));
  }, [leftSlug, rightSlug]);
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
    const targetPairSlug = `${leftSlug}-vs-${rightSlug}`;
    setChoiceFilter("ALL");
    setMajorFilter("ALL");
    setYearFilter("ALL");
    setTypeFilter("ALL");
    setSpecsOnly(false);
    setRawQuery("");
    setRawVisible(15);
    setExpandedRawId(null);

    const hasExactInitial =
      !verifiedOnly && initialData && initialData.pairSlug === targetPairSlug;

    if (hasExactInitial) {
      setData(initialData);
      setLoading(false);
      // If SSR sent a lean preview subset (< total), silently upgrade to full rows in background!
      const totalCnt = initialData.totalPairSubmissionsCount ?? initialData.pairSubmissions.length;
      if (initialData.pairSubmissions.length >= Math.min(totalCnt, 400)) {
        return;
      }
      let bgActive = true;
      fetch(
        `/api/vs?left=${encodeURIComponent(leftSlug)}&right=${encodeURIComponent(rightSlug)}&verified=false`
      )
        .then((r) => r.json())
        .then((json) => {
          if (bgActive && json?.success && json.pairSlug === targetPairSlug) {
            setData(json);
          }
        })
        .catch(() => {});
      return () => {
        bgActive = false;
      };
    }

    let active = true;
    setLoading(true);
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
    const matched = rawSubmissions.filter((s) => {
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
    if (rawShuffleSeed <= 0 || matched.length <= 1) return matched;
    const hashId = (id: string) => {
      let h = ((rawShuffleSeed >>> 0) ^ 2166136261) >>> 0;
      for (let i = 0; i < id.length; i++) {
        h ^= id.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      return h >>> 0;
    };
    return [...matched].sort((a, b) => hashId(a.id) - hashId(b.id));
  }, [rawSubmissions, choiceFilter, majorFilter, yearFilter, typeFilter, specsOnly, rawQuery, leftMeta, rightMeta, rawShuffleSeed]);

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
          ? tpl(vc.shareHasData, {
              n: data.stats.totalAdmitted.toLocaleString(),
              left: lName,
              lp: lPct,
              right: rName,
              rp: rPct,
              url: shareUrl,
            })
          : tpl(vc.shareNoData, {
              left: lName,
              right: rName,
              url: shareUrl,
            });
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
  const vc = getVsCopy(lang);

  const isTransitioning = loading && data?.pairSlug !== `${leftSlug}-vs-${rightSlug}`;

  if (loading && !data) {
    return (
      <main className="max-w-6xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-12 flex flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-amber-500" />
          <div className="text-sm sm:text-base font-black">{vc.loading}</div>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="max-w-6xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-10 text-center space-y-4">
          <h1 className="text-xl font-black">
            {vc.notFound}
          </h1>
          <Link href="/" className="nb-btn inline-block bg-[#FDE047] px-4 py-2 text-xs font-black">
            {vc.backHome}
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
  const noDataLabel = vc.noDataLabel;
  const leftWins = hasRealData && stats.leftPct >= stats.rightPct;

  const formatOfficialRate = (u: UniversityProfile) => {
    const s = u.officialStats;
    if (s?.competitionRate != null) {
      const fill = s.fillRate != null ? tpl(vc.fillRateSuffix, { fill: s.fillRate }) : "";
      const yr = s.year ? (isKo ? ` (대학알리미 ${s.year})` : ` (${s.year})`) : "";
      return `${tpl(vc.competitionRate, { rate: s.competitionRate })}${fill}${yr}`;
    }
    if (s?.acceptanceRate != null) {
      const yld = s.officialYieldRate != null ? tpl(vc.yieldSuffix, { yld: s.officialYieldRate }) : "";
      const yr = s.year ? ` (IPEDS ${s.year})` : "";
      return `${tpl(vc.acceptanceRate, { rate: s.acceptanceRate })}${yld}${yr}`;
    }
    return vc.officialReport;
  };

  const formatApplicantCounts = (u: UniversityProfile) => {
    const s = u.officialStats;
    if (s?.applied && s?.enrolled) {
      if (s.admitted) {
        return tpl(vc.appliedAdmittedEnrolled, {
          a: s.applied.toLocaleString(),
          ad: s.admitted.toLocaleString(),
          e: s.enrolled.toLocaleString(),
        });
      }
      return tpl(vc.appliedEnrolled, {
        a: s.applied.toLocaleString(),
        e: s.enrolled.toLocaleString(),
      });
    }
    return vc.officialReport;
  };

  const formatAdmissionMix = (u: UniversityProfile) => {
    const s = u.officialStats;
    if (s?.susiRatio != null || s?.jeongsiRatio != null) {
      const main = [
        s.susiRatio != null ? tpl(vc.earlySusi, { pct: s.susiRatio }) : null,
        s.jeongsiRatio != null ? tpl(vc.regularJeongsi, { pct: s.jeongsiRatio }) : null,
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
    return u.region === "KR" ? vc.perUniPolicy : vc.holisticReview;
  };

  const formatUniType = (raw: string) => {
    if (raw === "국립") return vc.typeNational;
    if (raw === "사립") return vc.typePrivate;
    if (raw === "해외") return vc.typeInternational;
    return raw;
  };

  const specRows: Array<{ label: string; leftVal: string; rightVal: string }> = [
    {
      label: vc.rowCountryCity,
      leftVal: `${left.city}, ${left.country}`,
      rightVal: `${right.city}, ${right.country}`,
    },
    {
      label: vc.rowInstType,
      leftVal: formatUniType(left.type),
      rightVal: formatUniType(right.type),
    },
    {
      label: vc.rowYield,
      leftVal: left.officialStats?.officialYieldRate
        ? `${left.officialStats.officialYieldRate}% (IPEDS ${left.officialStats.year})`
        : `${left.yieldRate}%`,
      rightVal: right.officialStats?.officialYieldRate
        ? `${right.officialStats.officialYieldRate}% (IPEDS ${right.officialStats.year})`
        : `${right.yieldRate}%`,
    },
    {
      label: vc.rowRate,
      leftVal: formatOfficialRate(left),
      rightVal: formatOfficialRate(right),
    },
    {
      label: vc.rowApplicants,
      leftVal: formatApplicantCounts(left),
      rightVal: formatApplicantCounts(right),
    },
    ...(left.officialStats?.tuitionAnnualKrw != null || right.officialStats?.tuitionAnnualKrw != null
      ? [
          {
            label: isKo ? "연간 평균 등록금" : "Annual Tuition (Avg)",
            leftVal: left.officialStats?.tuitionAnnualKrw
              ? isKo
                ? `연 ${left.officialStats.tuitionAnnualKrw.toLocaleString()}만원${left.type === "국립" ? " (국립)" : ""}`
                : `${left.officialStats.tuitionAnnualKrw.toLocaleString()}0k KRW/yr`
              : "-",
            rightVal: right.officialStats?.tuitionAnnualKrw
              ? isKo
                ? `연 ${right.officialStats.tuitionAnnualKrw.toLocaleString()}만원${right.type === "국립" ? " (국립)" : ""}`
                : `${right.officialStats.tuitionAnnualKrw.toLocaleString()}0k KRW/yr`
              : "-",
          },
        ]
      : []),
    ...(left.officialStats?.scholarshipPerStudentKrw != null ||
    right.officialStats?.scholarshipPerStudentKrw != null
      ? [
          {
            label: isKo ? "1인당 연 장학금 (실질부담)" : "Avg Scholarship / Student",
            leftVal: left.officialStats?.scholarshipPerStudentKrw
              ? isKo
                ? `연 ${left.officialStats.scholarshipPerStudentKrw.toLocaleString()}만원${
                    left.officialStats.tuitionAnnualKrw != null
                      ? ` (실질 약 ${Math.max(0, Math.round(left.officialStats.tuitionAnnualKrw - left.officialStats.scholarshipPerStudentKrw)).toLocaleString()}만원)`
                      : ""
                  }`
                : `${left.officialStats.scholarshipPerStudentKrw.toLocaleString()}0k KRW/yr`
              : "-",
            rightVal: right.officialStats?.scholarshipPerStudentKrw
              ? isKo
                ? `연 ${right.officialStats.scholarshipPerStudentKrw.toLocaleString()}만원${
                    right.officialStats.tuitionAnnualKrw != null
                      ? ` (실질 약 ${Math.max(0, Math.round(right.officialStats.tuitionAnnualKrw - right.officialStats.scholarshipPerStudentKrw)).toLocaleString()}만원)`
                      : ""
                  }`
                : `${right.officialStats.scholarshipPerStudentKrw.toLocaleString()}0k KRW/yr`
              : "-",
          },
        ]
      : []),
    ...(left.officialStats?.employmentRate != null || right.officialStats?.employmentRate != null
      ? [
          {
            label: isKo ? "졸업생 취업률 (공시)" : "Graduate Employment Rate",
            leftVal: left.officialStats?.employmentRate != null ? `${left.officialStats.employmentRate}%` : "-",
            rightVal: right.officialStats?.employmentRate != null ? `${right.officialStats.employmentRate}%` : "-",
          },
        ]
      : []),
    ...(left.officialStats?.dormRate != null || right.officialStats?.dormRate != null
      ? [
          {
            label: isKo ? "기숙사 수용률" : "Dormitory Capacity Rate",
            leftVal: left.officialStats?.dormRate != null ? `${left.officialStats.dormRate}%` : "-",
            rightVal: right.officialStats?.dormRate != null ? `${right.officialStats.dormRate}%` : "-",
          },
        ]
      : []),
    ...(left.officialStats?.campusTransitKo || right.officialStats?.campusTransitKo
      ? [
          {
            label: isKo ? "캠퍼스 입지 · 교통" : "Campus Transit & Location",
            leftVal: isKo
              ? left.officialStats?.campusTransitKo || `${left.city}, ${left.country}`
              : left.officialStats?.campusTransitEn || `${left.city}, ${left.country}`,
            rightVal: isKo
              ? right.officialStats?.campusTransitKo || `${right.city}, ${right.country}`
              : right.officialStats?.campusTransitEn || `${right.city}, ${right.country}`,
          },
        ]
      : []),
    ...(left.officialStats?.susiRatio != null || right.officialStats?.susiRatio != null
      ? [
          {
            label: vc.rowCycleMix,
            leftVal: formatAdmissionMix(left),
            rightVal: formatAdmissionMix(right),
          },
        ]
      : []),
    ...(left.officialStats?.totalStudents || right.officialStats?.totalStudents
      ? [
          {
            label: vc.rowTotalEnrollment,
            leftVal: left.officialStats?.totalStudents
              ? tpl(vc.peopleUnit, { n: left.officialStats.totalStudents.toLocaleString() })
              : "-",
            rightVal: right.officialStats?.totalStudents
              ? tpl(vc.peopleUnit, { n: right.officialStats.totalStudents.toLocaleString() })
              : "-",
          },
        ]
      : []),
    {
      label: vc.rowMedical,
      leftVal: left.hasMedical ? vc.medicalYes : vc.medicalNo,
      rightVal: right.hasMedical ? vc.medicalYes : vc.medicalNo,
    },
    {
      label: vc.rowEnglishTrack,
      leftVal: left.studyInKorea
        ? `${left.studyInKorea.englishTrack ? vc.englishTrackYes : vc.koreanTrack} · ${
            left.studyInKorea.gksAvailable ? vc.gksEligible : vc.standardTrack
          }`
        : vc.standardCurriculum,
      rightVal: right.studyInKorea
        ? `${right.studyInKorea.englishTrack ? vc.englishTrackYes : vc.koreanTrack} · ${
            right.studyInKorea.gksAvailable ? vc.gksEligible : vc.standardTrack
          }`
        : vc.standardCurriculum,
    },
    {
      label: vc.rowLangTuition,
      leftVal: left.studyInKorea
        ? `${left.studyInKorea.topikRequirement} / ${left.studyInKorea.tuitionSummary}`
        : vc.seeAdmissionsOffice,
      rightVal: right.studyInKorea
        ? `${right.studyInKorea.topikRequirement} / ${right.studyInKorea.tuitionSummary}`
        : vc.seeAdmissionsOffice,
    },
    {
      label: vc.rowLatestNotice,
      leftVal:
        left.notices[0]?.dday && (lang === "ko" || !/[가-힣]/.test(left.notices[0].dday))
          ? left.notices[0].dday
          : vc.rolling,
      rightVal:
        right.notices[0]?.dday && (lang === "ko" || !/[가-힣]/.test(right.notices[0].dday))
          ? right.notices[0].dday
          : vc.rolling,
    },
    {
      label: vc.rowLoungeMembers,
      leftVal: tpl(vc.peopleUnit, { n: left.members.toLocaleString() }),
      rightVal: tpl(vc.peopleUnit, { n: right.members.toLocaleString() }),
    },
  ];

  const localizeNoticeBadge = (raw: string | undefined) => {
    const s = (raw || "").trim();
    if (!s || lang === "ko" || !/[가-힣]/.test(s)) return s;
    return getUi12(lang).lounge.officialNotice;
  };

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-7">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{(I18N[lang] || I18N.en).nav.home}</span>
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="nb-btn bg-[#FDE047] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>
              {copiedLink ? vc.copiedStatLink : vc.copyStatLink}
            </span>
          </button>
          <Link
            href={`/univ/${left.slug}`}
            className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{tpl(vc.loungeSuffix, { name: left.shortName })}</span>
          </Link>
          <Link
            href={`/univ/${right.slug}`}
            className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{tpl(vc.loungeSuffix, { name: right.shortName })}</span>
          </Link>
        </div>
      </div>

      {/* 1. Spacious, High-Contrast Logo vs Logo Hero Scoreboard */}
      <section className={`nb-box bg-white p-6 sm:p-10 space-y-7 relative transition-opacity ${isTransitioning ? "opacity-60" : ""}`}>
        {isTransitioning && (
          <div className="absolute inset-0 z-20 bg-white/70 backdrop-blur-[1px] flex items-center justify-center rounded-xl">
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#18181B] bg-[#FDE047] px-4 py-2 text-xs sm:text-sm font-black text-[#111111] shadow-md">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{vc.loading}</span>
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="bg-[#FDE047] border border-[#18181B] rounded-md px-2.5 py-0.5 text-xs font-black">
            {vc.heroBadge}
          </span>
          <span className="bg-stone-100 border border-stone-200 rounded-lg px-3 py-1 text-xs sm:text-sm font-bold text-stone-600 tabular">
            {!hasRealData
              ? vc.noDataSample
              : tpl(vc.verifiedSample, { n: stats.totalAdmitted.toLocaleString(), ci: stats.ciMargin })}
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
                    ? tpl(vc.choseCount, { n: stats.choseLeft })
                    : vc.preferenceShare
                  : vc.zeroRecords}
              </div>
            </div>
            <div className="w-full pt-1 text-left">
              <UniversityAutocomplete
                universities={allUnis.length > 0 ? allUnis : [left, right]}
                selectedSlug={left.slug}
                excludeSlug={right.slug}
                fallbackLabel={leftDisplay}
                onSelect={(u) => navigatePair(u.slug, right.slug)}
                placeholder={vc.switchUniA}
              />
            </div>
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
              title={vc.swapSides}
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
                    ? tpl(vc.choseCount, { n: stats.choseRight })
                    : vc.preferenceShare
                  : vc.zeroRecords}
              </div>
            </div>
            <div className="w-full pt-1 text-left">
              <UniversityAutocomplete
                universities={allUnis.length > 0 ? allUnis : [left, right]}
                selectedSlug={right.slug}
                excludeSlug={left.slug}
                fallbackLabel={rightDisplay}
                onSelect={(u) => navigatePair(left.slug, u.slug)}
                placeholder={vc.switchUniB}
              />
            </div>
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
              {vc.noDataBar}
            </div>
          </div>
        )}

        <div className="bg-[#18181B] text-white rounded-xl px-5 py-3.5 text-xs sm:text-sm font-semibold flex flex-wrap items-center justify-between gap-3">
          <span>
            {!hasRealData
              ? tpl(vc.heroCtaEmpty, { left: leftDisplay, right: rightDisplay })
              : stats.totalAdmitted < 15
                ? tpl(vc.heroCtaSmall, { n: stats.totalAdmitted.toLocaleString() })
                : tpl(vc.heroCtaNormal, { left: leftDisplay, right: rightDisplay })}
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
            <span>{vc.addIn10s}</span>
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
                {tpl(vc.rawTitle, { n: totalPairCount.toLocaleString() })}
              </h2>
              <p className="text-xs text-stone-300 font-medium">
                {tpl(vc.rawSubtitle, { left: leftDisplay, right: rightDisplay })}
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
              {vc.openFullBreakdown}
            </Link>
            <Link
              href="/raw"
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-lg px-3 py-1.5 text-xs font-bold"
            >
              {vc.allRecordsBtn}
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
                {tpl(vc.filterAll, { n: pairSubmissions.length })}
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
                {tpl(vc.filterChose, { name: left.shortName, n: choiceCounts.left })}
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
                {tpl(vc.filterChose, { name: right.shortName, n: choiceCounts.right })}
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
                  <option value="ALL">{vc.allMajors}</option>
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
                <option value="ALL">{vc.allYears}</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    {tpl(vc.yearUnit, { y })}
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
                <option value="ALL">{vc.allCycles}</option>
                {availableTypes.map((tp) => (
                  <option key={tp} value={tp}>
                    {localizeAdmissionType(tp, lang)}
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
                {vc.withSpecsOnly}
              </button>

              <button
                type="button"
                onClick={() => setRawShuffleSeed(1 + Math.floor(Math.random() * 999_999))}
                className="rounded-lg border border-stone-300 bg-white hover:border-[#18181B] px-2.5 py-1.5 text-xs font-black text-stone-700 inline-flex items-center gap-1 cursor-pointer"
                title={isKo ? "랜덤 다시 섞기" : "Shuffle rows"}
              >
                <Shuffle className="w-3 h-3" />
                <span>{isKo ? "다시 섞기" : "Shuffle"}</span>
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
                  placeholder={vc.searchRawPlaceholder}
                  className="rounded-lg border border-stone-300 bg-white pl-8 pr-3 py-1.5 text-xs font-bold w-48 focus:outline-none focus:border-[#18181B]"
                />
              </div>
            </div>
          </div>
        </div>

        {filteredRawRows.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <div className="text-sm font-black text-stone-700">
              {pairSubmissions.length === 0 ? vc.emptyRawPair : vc.emptyRawFiltered}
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
                <span>{vc.submitFirstRecord}</span>
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Zero-Horizontal-Scroll Raw Selection Cards (< 768px) */}
            <div className="lg:hidden divide-y divide-stone-200">
              {filteredRawRows.slice(0, passUnlocked ? rawVisible : Math.min(rawVisible, FREE_VS_RAW_LIMIT)).map((s) => {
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
                          {s.admissionType ? localizeAdmissionType(s.admissionType, lang) : vc.defaultCycle}
                        </span>
                      </div>
                      <Link
                        href={s.detailHref || `/admissions/${encodeURIComponent(s.id)}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-black text-[#111111] shrink-0"
                      >
                        <span>{vc.detailsArrow}</span>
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
                          {s.registeredMajor || vc.undeclared}
                        </div>
                      </div>
                    </div>

                    {others.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-black text-stone-400">
                          {vc.coAdmitted}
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
                          {vc.viewFullProfile}
                        </Link>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Desktop Full Table View (>= 1024px, 100% width, zero horizontal scroll) */}
            <div className="hidden lg:block overflow-hidden">
              <table className="w-full table-fixed text-[13px] border-collapse">
                <thead>
                  <tr className="bg-stone-100 border-b-2 border-[#18181B] text-xs font-black text-stone-700">
                    <th className="w-[3.5%] px-2 py-3 text-center">#</th>
                    <th className="w-[6%] px-2.5 py-3 text-left">{vc.colYear}</th>
                    <th className="w-[9.5%] px-2.5 py-3 text-left">{vc.colCycle}</th>
                    <th className="w-[20%] px-2.5 py-3 text-left">{vc.colEnrolled}</th>
                    <th className="w-[19%] px-2.5 py-3 text-left">{vc.colAlsoAdmitted}</th>
                    <th className="w-[16%] px-2.5 py-3 text-left">{vc.colStats}</th>
                    <th className="w-[26%] px-2.5 py-3 text-left">{vc.colReview}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {filteredRawRows.slice(0, passUnlocked ? rawVisible : Math.min(rawVisible, FREE_VS_RAW_LIMIT)).map((s) => {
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
                          <td className="px-2.5 py-3 font-mono font-bold tabular align-top">
                            {s.year || "—"}
                          </td>
                          <td className="px-2.5 py-3 align-top">
                            <span className="inline-block bg-stone-100 border border-stone-300 rounded px-2 py-0.5 text-[11px] font-bold text-stone-700 break-words max-w-full">
                              {s.admissionType ? localizeAdmissionType(s.admissionType, lang) : vc.defaultCycle}
                            </span>
                          </td>
                          <td className="px-2.5 py-3 align-top">
                            <div className="flex items-start gap-2 min-w-0">
                              {choiceLogo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={choiceLogo}
                                  alt={s.registeredUniversity}
                                  className="w-6 h-6 object-contain bg-white ca-keep-white border border-stone-300 rounded p-0.5 shrink-0"
                                />
                              ) : (
                                <span
                                  className="w-2.5 h-2.5 mt-1 rounded-full shrink-0"
                                  style={{ backgroundColor: choiceColor === "#18181B" ? "#94A3B8" : choiceColor }}
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="font-black text-[#111111] break-words leading-snug">
                                  {enrolledDisplay}
                                </div>
                                <div className="text-[11px] font-semibold text-stone-500 break-words">
                                  {s.registeredMajor || vc.undeclared}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-2.5 py-3 align-top">
                            <div className="flex flex-wrap gap-1 min-w-0">
                              {others.slice(0, 3).map((o, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 bg-stone-100 border border-stone-300 rounded px-1.5 py-0.5 text-[11px] font-semibold text-stone-700 break-words max-w-full"
                                  title={o.major ? `${o.label} · ${o.major}` : o.label}
                                >
                                  <span className="break-words">{o.label}</span>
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
                          <td className="px-2.5 py-3 align-top font-mono text-xs font-semibold text-stone-800 break-words">
                            <div className="line-clamp-3 break-words">
                              {specParts.length > 0 ? specParts.slice(0, 2).join(" · ") : "—"}
                            </div>
                          </td>
                          <td className="px-2.5 py-3 align-top text-xs text-stone-600 leading-relaxed">
                            <p className="line-clamp-3 [overflow-wrap:anywhere]">
                              {reviewText || "—"}
                            </p>
                          </td>
                        </tr>

                        {expanded && (
                          <tr className="bg-[#FFFBEB] border-b border-stone-300">
                            <td colSpan={7} className="p-4 sm:p-5 space-y-3">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                                <div className="bg-white border border-stone-300 rounded-xl p-3 space-y-1.5">
                                  <div className="text-[10px] font-mono font-bold text-stone-500">
                                    {vc.admissionResultLabel} ({s.year || "—"} · {s.admissionType ? localizeAdmissionType(s.admissionType, lang) : vc.defaultCycle})
                                  </div>
                                  <div className="font-black text-sm text-[#111111]">
                                    ✓ {vc.enrolledLabel}: {enrolledDisplay} ({s.registeredMajor})
                                  </div>
                                  <div className="text-stone-600 font-semibold">
                                    {tpl(vc.alsoAdmittedCount, { n: others.length })}:{" "}
                                    {others.map((o) => (o.major ? `${o.label} (${o.major})` : o.label)).join(", ")}
                                  </div>
                                </div>

                                <div className="bg-white border border-stone-300 rounded-xl p-3 space-y-1.5">
                                  <div className="text-[10px] font-mono font-bold text-stone-500">
                                    {vc.specsBackgroundLabel}
                                  </div>
                                  <div className="font-mono font-bold text-stone-800">
                                    {specParts.length > 0 ? specParts.join(" · ") : vc.statsNotListed}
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
                                    {vc.fullReviewLabel}
                                  </div>
                                  <p className="text-xs sm:text-sm font-medium text-stone-800 leading-relaxed">
                                    {reviewText ? `“${reviewText}”` : vc.noWrittenNote}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
                                <div className="flex gap-2">
                                  <Link
                                    href={s.detailHref || `/admissions/${encodeURIComponent(s.id)}`}
                                    className="nb-btn bg-[#18181B] text-[#FDE047] px-3 py-1.5 text-xs"
                                  >
                                    {vc.fullProfileArrow}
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

            {!passUnlocked && filteredRawRows.length > FREE_VS_RAW_LIMIT ? (
              <div className="relative bg-[#FAFAF9] border-t border-stone-200">
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none blur-[4.5px] opacity-65 divide-y divide-stone-200 bg-white px-4"
                >
                  {filteredRawRows.slice(FREE_VS_RAW_LIMIT, FREE_VS_RAW_LIMIT + 3).map((teaser) => (
                    <div
                      key={`vs-blur-${teaser.id}`}
                      className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-bold text-stone-500">{teaser.year || 2026}</span>
                        <span className="font-black text-[#111111]">{teaser.registeredUniversity}</span>
                        <span className="text-stone-600 font-bold">{teaser.registeredMajor}</span>
                      </div>
                      <span className="text-stone-500 truncate max-w-[260px]">
                        {teaser.review || teaser.quote || "복수합격 스펙 및 최종 선택 사유 원문"}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="px-4 py-6 -mt-10 relative z-10 bg-gradient-to-t from-[#FAFAF9] via-[#FAFAF9]/95 to-transparent pt-12">
                  <SoftBlurPaywallCard
                    source="vs_raw"
                    lockedCount={Math.max(1, totalPairCount - FREE_VS_RAW_LIMIT)}
                    totalCount={totalPairCount}
                    contextLabel={`${leftDisplay} vs ${rightDisplay}`}
                    compact
                  />
                </div>
              </div>
            ) : (
              rawVisible < filteredRawRows.length && (
                <div className="p-3.5 bg-[#FAFAF9] border-t border-stone-200 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRawVisible(filteredRawRows.length)}
                    className="nb-btn bg-[#18181B] text-[#FDE047] px-5 py-2 text-xs font-black cursor-pointer"
                  >
                    {tpl(vc.expandAllBtn, {
                      total: filteredRawRows.length.toLocaleString(),
                      shown: Math.min(rawVisible, filteredRawRows.length),
                    })}
                  </button>
                  <Link
                    href={
                      data.rawPageHref ||
                      `/raw?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(right.slug)}`
                    }
                    className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-2 text-xs font-black"
                  >
                    {vc.openFullRawView}
                  </Link>
                </div>
              )
            )}
          </>
        )}
      </section>

      {/* 3. AUTOMATIC GENERAL INFO SIDE-BY-SIDE COMPARISON TABLE */}
      <section className="nb-box bg-white overflow-hidden">
        <div className="px-5 py-4 bg-[#111111] text-[#FDE047] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-black">
            {vc.factsTitle}
          </h2>
          <span className="text-xs font-bold text-stone-300">
            {vc.factsBadge}
          </span>
        </div>

        {/* Campus Photos & Key Strengths Showcase Side-by-Side */}
        <div className="grid grid-cols-1 md:grid-cols-2 border-b-[3px] border-[#111111]">
          {[left, right].map((u, idx) => {
            const fallbackCampus =
              u.type === "국립" ? "/images/campus/kr-tech-campus.jpg" : "/images/campus/kr-arts-college.jpg";
            const heroSrc = imgErr[u.slug]
              ? u.region === "KR"
                ? fallbackCampus
                : undefined
              : u.coverPhotoUrl || (u.region === "KR" ? fallbackCampus : undefined);
            const highlights = u.highlights || [];
            return (
              <div
                key={u.slug}
                className={`p-4 sm:p-5 flex flex-col justify-between gap-3.5 ${
                  idx === 0 ? "md:border-r-[3px] border-[#111111]" : ""
                }`}
              >
                <div className="space-y-3.5">
                  <div
                    className="h-52 relative rounded-xl border-[2.5px] border-[#111111] p-3.5 flex flex-col justify-between text-white overflow-hidden group shadow-[4px_4px_0px_#111111]"
                    style={{ background: u.coverGradient }}
                  >
                    {heroSrc && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={heroSrc}
                        alt={`${u.name.en} campus`}
                        onError={() => {
                          if (!imgErr[u.slug]) {
                            setImgErr((p) => ({ ...p, [u.slug]: true }));
                          }
                        }}
                        className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.03] transition duration-500"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />

                    {/* Top badges */}
                    <div className="relative z-10 flex flex-wrap justify-between items-center gap-1.5 text-[11px] font-black">
                      <span className="bg-[#111111]/90 text-[#FDE047] border border-[#FDE047]/40 rounded-md px-2.5 py-0.5">
                        {u.shortName}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {u.officialStats?.employmentRate != null && (
                          <span className="bg-emerald-500/95 text-white rounded-md px-2 py-0.5 tabular">
                            {isKo ? `취업률 ${u.officialStats.employmentRate}%` : `${u.officialStats.employmentRate}% Jobs`}
                          </span>
                        )}
                        {u.officialStats?.tuitionAnnualKrw != null && (
                          <span className="bg-white/95 text-[#111111] rounded-md px-2 py-0.5 tabular">
                            {isKo
                              ? `연 ${u.officialStats.tuitionAnnualKrw}만`
                              : `${u.officialStats.tuitionAnnualKrw}0k KRW`}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bottom emblem + title + transit */}
                    <div className="relative z-10 flex items-end gap-3 max-w-full">
                      {u.logoUrl && (
                        <div className="w-14 h-14 bg-white rounded-xl border-2 border-[#111111] shadow-[3px_3px_0px_#111111] p-1.5 flex items-center justify-center shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={u.logoUrl}
                            alt={u.shortName}
                            className="max-w-full max-h-full w-auto h-auto object-contain"
                          />
                        </div>
                      )}
                      <div className="min-w-0 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                        <div className="text-base sm:text-lg font-black truncate leading-tight">
                          {formatUniversityName(u.name, lang, u.countryCode)}
                        </div>
                        <div className="text-[11px] text-stone-200 font-semibold flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0 text-[#FDE047]" />
                          <span className="truncate">
                            {isKo
                              ? u.officialStats?.campusTransitKo || `${u.city}, ${u.country}`
                              : u.officialStats?.campusTransitEn || `${u.city}, ${u.country}`}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Promotional intro */}
                  <p className="text-xs sm:text-[13px] font-semibold text-stone-700 leading-relaxed">
                    {pickText(u.description, lang)}
                  </p>

                  {/* Key University Strengths Showcase */}
                  {highlights.length > 0 && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black text-[#111111] tracking-tight">
                          ✨ {isKo ? `${u.shortName} 핵심 강점` : `Why Students Choose ${u.shortName}`}
                        </span>
                        {u.officialStats?.dormRate != null && u.officialStats.dormRate > 0 && (
                          <span className="text-[10px] font-black text-stone-500 tabular">
                            {isKo ? `기숙사 ${u.officialStats.dormRate}%` : `Dorms ${u.officialStats.dormRate}%`}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {highlights.slice(0, 4).map((hl, hIdx) => (
                          <div
                            key={`${u.slug}-hl-${hIdx}`}
                            className="rounded-lg bg-white border border-stone-200/90 p-2.5 space-y-0.5"
                          >
                            <div className="text-xs font-black text-[#111111] flex items-center gap-1.5 leading-snug">
                              <span className="shrink-0">{hl.icon}</span>
                              <span className="truncate">{isKo ? hl.labelKo : hl.labelEn}</span>
                            </div>
                            <p className="text-[11px] font-medium text-stone-600 leading-snug line-clamp-2">
                              {isKo ? hl.detailKo : hl.detailEn}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/univ/${u.slug}`}
                      className="nb-btn bg-[#FDE047] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>{tpl(vc.visitLounge, { name: u.shortName })}</span>
                    </Link>
                    <a
                      href={u.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
                    >
                      <span>{vc.officialWebsite}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  {isKo && u.region === "KR" && (
                    <Link
                      href="/partners#university-promo"
                      className="text-[11px] font-bold text-stone-400 hover:text-[#111111] underline underline-offset-2"
                    >
                      입학처 공식 홍보 문의 →
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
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
                  {vc.colMetric}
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
                  {tpl(vc.keyMajorsTitle, {
                    name: formatUniversityName(u.name, lang, u.countryCode),
                    n: u.majors.length,
                  })}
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
            {vc.subBreakdownTitle}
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

      {/* 5. Related Anonymous Community Threads (SEO -> Community Retention Loop) */}
      <VsRelatedCommunityStrip
        leftSlug={left.slug}
        rightSlug={right.slug}
        leftDisplay={leftDisplay}
        rightDisplay={rightDisplay}
        lang={lang}
      />

      {/* 5.5 1:1 Department Seniors (CrossAdmit Connect) */}
      <VsRelatedConnectStrip
        leftSlug={left.slug}
        rightSlug={right.slug}
        leftDisplay={leftDisplay}
        rightDisplay={rightDisplay}
        lang={lang}
      />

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

      {/* 6.7 Animated 10-Second No-Login Give-to-Get Flywheel Modal */}
      <GiveToGetGuideModal
        sourcePath={`/vs/${left.slug}-vs-${right.slug}`}
        leftSlug={left.slug}
        rightSlug={right.slug}
        leftLabel={leftDisplay}
        rightLabel={rightDisplay}
      />
    </main>
  );
}
