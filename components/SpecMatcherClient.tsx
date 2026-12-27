"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Target,
  Search,
  Sparkles,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Share2,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { usePassEntitlement } from "@/components/usePassEntitlement";
import SoftBlurPaywallCard from "@/components/SoftBlurPaywallCard";
import { FREE_MATCH_LIMIT } from "@/lib/premium";
import { getUi12 } from "@/lib/locales12";
import MajorAutocomplete from "@/components/MajorAutocomplete";
import { formatUniversityName } from "@/lib/i18n";

interface CompactUni {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  country: string;
  countryCode?: string;
  region: string;
  color: string;
  logoUrl?: string;
}

interface SchoolAgg {
  key: string;
  name: string;
  shortName: string;
  slug?: string;
  color: string;
  logoUrl?: string;
  country?: string;
  count: number;
}

interface MatchItem {
  id: string;
  detailHref: string;
  similarity: number;
  reasons: string[];
  status: "등록" | "합격" | "대기" | "불합격";
  targetOutcome: "등록" | "합격" | "대기" | "불합격" | null;
  university: string;
  universitySlug?: string;
  universityColor: string;
  universityLogoUrl?: string;
  major: string;
  year: number;
  admissionType: string;
  gpa?: string;
  testDisplay?: string;
  scholarship?: string;
  alsoAdmitted: string[];
  waitlistedSchools: string[];
  rejectedSchools: string[];
  review?: string;
  source?: string;
}

interface MatchResponse {
  success: boolean;
  totalScanned: number;
  matchedPoolSize: number;
  targetSchoolSummary: {
    school: {
      slug: string;
      name: string;
      nameKo: string;
      nameEn: string;
      shortName: string;
      color: string;
      logoUrl?: string;
      country?: string;
    };
    similar: {
      total: number;
      enrolled: number;
      admitted: number;
      waitlisted: number;
      rejected: number;
      admitRate: number;
    };
    allApplicants: {
      total: number;
      enrolled: number;
      admitted: number;
      waitlisted: number;
      rejected: number;
    };
  } | null;
  topAdmittedSchools: SchoolAgg[];
  topRejectedSchools: SchoolAgg[];
  topWaitlistedSchools: SchoolAgg[];
  matches: MatchItem[];
}

const PRESETS = [
  {
    labelKo: "🇺🇸 미국 CS 최상위 (GPA 3.95 · SAT 1550)",
    labelEn: "🇺🇸 US Top CS (GPA 3.95 · SAT 1550)",
    gpaScale: "4.0" as const,
    gpa: "3.95",
    testType: "SAT",
    testScore: "1550",
    major: "Computer Science",
    school: "stanford",
    region: "ALL",
  },
  {
    labelKo: "🏛️ 아이비리그 인문/경제 (GPA 3.92 · ACT 35)",
    labelEn: "🏛️ Ivy League Econ (GPA 3.92 · ACT 35)",
    gpaScale: "4.0" as const,
    gpa: "3.92",
    testType: "ACT",
    testScore: "35",
    major: "Economics",
    school: "harvard",
    region: "ALL",
  },
  {
    labelKo: "🎓 UC/미국 공대 (GPA 3.85 · SAT 1480)",
    labelEn: "🎓 UC / US Engineering (GPA 3.85 · SAT 1480)",
    gpaScale: "4.0" as const,
    gpa: "3.85",
    testType: "SAT",
    testScore: "1480",
    major: "Engineering",
    school: "ucla",
    region: "ALL",
  },
  {
    labelKo: "🇰🇷 한국 SKY·의대 (내신 1.3 · 수능 1.2)",
    labelEn: "🇰🇷 Korea SKY / Med (KR GPA 1.3 · CSAT 1.2)",
    gpaScale: "kr9" as const,
    gpa: "1.3",
    testType: "수능",
    testScore: "1.2",
    major: "의예",
    school: "snu",
    region: "KR",
  },
  {
    labelKo: "⚖️ 미국 로스쿨 T14 (GPA 3.85 · LSAT 172)",
    labelEn: "⚖️ US T14 Law (GPA 3.85 · LSAT 172)",
    gpaScale: "4.0" as const,
    gpa: "3.85",
    testType: "LSAT",
    testScore: "172",
    major: "Law",
    school: "",
    region: "ALL",
  },
];

export default function SpecMatcherClient() {
  const { lang } = useApp();
  const { unlocked: passUnlocked } = usePassEntitlement();
  const searchParams = useSearchParams();
  const isKo = lang === "ko";
  const ui = getUi12(lang);

  const [unis, setUnis] = useState<CompactUni[]>([]);
  const [schoolSlug, setSchoolSlug] = useState<string>(searchParams.get("school") || "");
  const [schoolQuery, setSchoolQuery] = useState<string>("");
  const [schoolDropdownOpen, setSchoolDropdownOpen] = useState(false);
  const schoolDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!schoolDropdownOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        schoolDropdownRef.current &&
        !schoolDropdownRef.current.contains(e.target as Node)
      ) {
        setSchoolDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSchoolDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [schoolDropdownOpen]);

  const [gpaScale, setGpaScale] = useState<"4.0" | "kr9">("4.0");
  const [gpa, setGpa] = useState<string>("3.92");
  const [testType, setTestType] = useState<string>("SAT");
  const [testScore, setTestScore] = useState<string>("1540");
  const [major, setMajor] = useState<string>("Computer Science");
  const [region, setRegion] = useState<string>("ALL");
  const [outcomeFilter, setOutcomeFilter] = useState<string>("ALL");

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<MatchResponse | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/universities?mode=picker")
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.universities)) {
          setUnis(d.universities);
        }
      })
      .catch(() => {});
  }, []);

  const selectedUni = useMemo(
    () => unis.find((u) => u.slug.toLowerCase() === schoolSlug.toLowerCase()),
    [unis, schoolSlug]
  );

  const filteredUnis = useMemo(() => {
    const q = schoolQuery.trim().toLowerCase();
    if (!q) return unis.slice(0, 12);
    return unis
      .filter(
        (u) =>
          u.name.ko.toLowerCase().includes(q) ||
          u.name.en.toLowerCase().includes(q) ||
          u.name.zh.toLowerCase().includes(q) ||
          u.name.ja.toLowerCase().includes(q) ||
          u.shortName.toLowerCase().includes(q) ||
          u.slug.toLowerCase().includes(q)
      )
      .slice(0, 14);
  }, [unis, schoolQuery]);

  const runMatch = async (overrides?: {
    school?: string;
    gpaScale?: "4.0" | "kr9";
    gpa?: string;
    testType?: string;
    testScore?: string;
    major?: string;
    region?: string;
    outcome?: string;
  }) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      const s = overrides?.school !== undefined ? overrides.school : schoolSlug;
      const gs = overrides?.gpaScale ?? gpaScale;
      const g = overrides?.gpa !== undefined ? overrides.gpa : gpa;
      const tt = overrides?.testType ?? testType;
      const ts = overrides?.testScore !== undefined ? overrides.testScore : testScore;
      const mj = overrides?.major !== undefined ? overrides.major : major;
      const rg = overrides?.region ?? region;
      const oc = overrides?.outcome ?? outcomeFilter;

      if (s) params.set("school", s);
      params.set("gpaScale", gs);
      if (g) params.set("gpa", g);
      if (tt) params.set("testType", tt);
      if (ts) params.set("testScore", ts);
      if (mj) params.set("major", mj);
      if (rg && rg !== "ALL") params.set("region", rg);
      if (oc && oc !== "ALL") params.set("outcome", oc);

      const res = await fetch(`/api/match?${params.toString()}`);
      const data: MatchResponse = await res.json();
      if (data.success) {
        setResult(data);
        setExpandedId(data.matches[0]?.id || null);
      }
    } finally {
      setLoading(false);
    }
  };

  // Run initial match automatically on mount
  useEffect(() => {
    const initialSchool = searchParams.get("school") || "";
    if (initialSchool) {
      setSchoolSlug(initialSchool);
      runMatch({ school: initialSchool });
    } else {
      runMatch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setGpaScale(p.gpaScale);
    setGpa(p.gpa);
    setTestType(p.testType);
    setTestScore(p.testScore);
    setMajor(p.major);
    setSchoolSlug(p.school);
    setRegion(p.region);
    setOutcomeFilter("ALL");
    runMatch({
      school: p.school,
      gpaScale: p.gpaScale,
      gpa: p.gpa,
      testType: p.testType,
      testScore: p.testScore,
      major: p.major,
      region: p.region,
      outcome: "ALL",
    });
  };

  const downloadShareCard = () => {
    if (!result) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Neo-brutalist background
    ctx.fillStyle = "#FAFAF9";
    ctx.fillRect(0, 0, 1080, 1350);

    // Top dark header
    ctx.fillStyle = "#18181B";
    ctx.fillRect(0, 0, 1080, 220);

    // Brand pill
    ctx.fillStyle = "#FDE047";
    ctx.fillRect(64, 52, 260, 52);
    ctx.fillStyle = "#111111";
    ctx.font = "900 28px sans-serif";
    ctx.fillText("CROSSADMIT", 96, 88);

    ctx.fillStyle = "#A3E635";
    ctx.font = "700 24px sans-serif";
    ctx.fillText("REAL ADMISSIONS & REJECTION SPEC MATCH", 348, 88);

    // Title
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 44px sans-serif";
    const headline = result.targetSchoolSummary
      ? `${result.targetSchoolSummary.school.name} 유사 스펙 리포트`
      : "내 스펙 유사 지원자 합격·불합격 리포트";
    ctx.fillText(headline.slice(0, 32), 64, 174);

    // User Spec Box
    ctx.fillStyle = "#FDE047";
    ctx.fillRect(64, 260, 952, 136);
    ctx.strokeStyle = "#18181B";
    ctx.lineWidth = 6;
    ctx.strokeRect(64, 260, 952, 136);

    ctx.fillStyle = "#111111";
    ctx.font = "800 24px sans-serif";
    ctx.fillText("INPUT SPEC", 96, 304);
    ctx.font = "900 36px sans-serif";
    const specLine = [
      gpa ? (gpaScale === "kr9" ? `내신 ${gpa}` : `GPA ${gpa}`) : null,
      testScore ? `${testType} ${testScore}` : null,
      major || null,
    ]
      .filter(Boolean)
      .join("  ·  ");
    ctx.fillText(specLine || "전체 지원자 탐색", 96, 362);

    let cursorY = 440;

    // Target school bar if present
    if (result.targetSchoolSummary) {
      const sim = result.targetSchoolSummary.similar;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(64, cursorY, 952, 190);
      ctx.strokeRect(64, cursorY, 952, 190);

      ctx.fillStyle = "#18181B";
      ctx.font = "900 28px sans-serif";
      ctx.fillText(
        `${result.targetSchoolSummary.school.shortName} 유사 스펙 ${sim.total}명 결과`,
        96,
        cursorY + 52
      );
      ctx.fillStyle = "#15803D";
      ctx.font = "900 32px sans-serif";
      ctx.fillText(
        `합격·등록 ${sim.enrolled + sim.admitted}명 (${sim.admitRate}%)`,
        96,
        cursorY + 106
      );
      ctx.fillStyle = "#B45309";
      ctx.fillText(`대기 ${sim.waitlisted}명`, 520, cursorY + 106);
      ctx.fillStyle = "#BE123C";
      ctx.fillText(`불합격 ${sim.rejected}명`, 740, cursorY + 106);

      // Bar
      const total = Math.max(1, sim.total);
      const barW = 888;
      const wAdm = ((sim.enrolled + sim.admitted) / total) * barW;
      const wWl = (sim.waitlisted / total) * barW;
      const wRej = Math.max(0, barW - wAdm - wWl);
      ctx.fillStyle = "#22C55E";
      ctx.fillRect(96, cursorY + 132, wAdm, 30);
      ctx.fillStyle = "#F59E0B";
      ctx.fillRect(96 + wAdm, cursorY + 132, wWl, 30);
      ctx.fillStyle = "#F43F5E";
      ctx.fillRect(96 + wAdm + wWl, cursorY + 132, wRej, 30);
      ctx.strokeStyle = "#18181B";
      ctx.lineWidth = 3;
      ctx.strokeRect(96, cursorY + 132, barW, 30);

      cursorY += 224;
    }

    // Two columns: Top Admitted vs Top Rejected
    const colW = 456;
    const boxH = 1210 - cursorY;

    // Left: Admitted
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(64, cursorY, colW, boxH);
    ctx.strokeStyle = "#18181B";
    ctx.lineWidth = 5;
    ctx.strokeRect(64, cursorY, colW, boxH);
    ctx.fillStyle = "#DCFCE7";
    ctx.fillRect(64, cursorY, colW, 66);
    ctx.fillStyle = "#14532D";
    ctx.font = "900 26px sans-serif";
    ctx.fillText("✓ 유사 스펙 최다 합격", 90, cursorY + 44);

    result.topAdmittedSchools.slice(0, 6).forEach((s, idx) => {
      const y = cursorY + 114 + idx * 62;
      if (y > cursorY + boxH - 20) return;
      ctx.fillStyle = "#18181B";
      ctx.font = "800 24px sans-serif";
      ctx.fillText(`${idx + 1}. ${s.name.slice(0, 18)}`, 90, y);
      ctx.fillStyle = "#15803D";
      ctx.font = "900 24px sans-serif";
      ctx.fillText(`${s.count}건`, 430, y);
    });

    // Right: Rejected
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(560, cursorY, colW, boxH);
    ctx.strokeStyle = "#18181B";
    ctx.lineWidth = 5;
    ctx.strokeRect(560, cursorY, colW, boxH);
    ctx.fillStyle = "#FFE4E6";
    ctx.fillRect(560, cursorY, colW, 66);
    ctx.fillStyle = "#881337";
    ctx.font = "900 26px sans-serif";
    ctx.fillText("✕ 유사 스펙 최다 불합격", 586, cursorY + 44);

    result.topRejectedSchools.slice(0, 6).forEach((s, idx) => {
      const y = cursorY + 114 + idx * 62;
      if (y > cursorY + boxH - 20) return;
      ctx.fillStyle = "#18181B";
      ctx.font = "800 24px sans-serif";
      ctx.fillText(`${idx + 1}. ${s.name.slice(0, 18)}`, 586, y);
      ctx.fillStyle = "#BE123C";
      ctx.font = "900 24px sans-serif";
      ctx.fillText(`${s.count}건`, 926, y);
    });

    // Footer watermark
    ctx.fillStyle = "#18181B";
    ctx.fillRect(0, 1246, 1080, 104);
    ctx.fillStyle = "#FDE047";
    ctx.font = "900 30px sans-serif";
    ctx.fillText("crossadmit.com/match", 64, 1308);
    ctx.fillStyle = "#D6D3D1";
    ctx.font = "700 22px sans-serif";
    ctx.fillText(`실제 ${result.totalScanned.toLocaleString()}건 합격·대기·불합격 DB 기반`, 520, 1306);

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `crossadmit-spec-match-${schoolSlug || "global"}.png`;
    a.click();
  };

  const copyShareLink = async () => {
    try {
      const params = new URLSearchParams();
      if (schoolSlug) params.set("school", schoolSlug);
      const url = `${window.location.origin}/match${params.toString() ? `?${params.toString()}` : ""}`;
      await navigator.clipboard.writeText(url);
      setCopiedMsg(ui.common.copied);
      setTimeout(() => setCopiedMsg(null), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Hero Banner */}
      <section className="nb-box bg-[#18181B] text-white p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-0.5 text-xs font-black">
            <Target className="w-3.5 h-3.5" />
            <span>REAL SPEC SIMILARITY ENGINE · 8,205 VERIFIED CASES</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {ui.tools.matchTitle}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-stone-300 max-w-2xl">
            {ui.tools.matchSub}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={downloadShareCard}
            disabled={!result}
            className="nb-btn bg-[#A3E635] text-[#111111] px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{ui.tools.saveCard}</span>
          </button>
          <button
            type="button"
            onClick={copyShareLink}
            className="nb-btn bg-white text-[#111111] px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>{copiedMsg || ui.tools.copyLink}</span>
          </button>
        </div>
      </section>

      {/* Instant Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-black text-stone-500 inline-flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          {ui.tools.quickPresets}
        </span>
        {PRESETS.map((p) => (
          <button
            key={p.labelEn}
            type="button"
            onClick={() => applyPreset(p)}
            className="rounded-full border border-stone-300 bg-white hover:border-[#18181B] hover:bg-[#FEF9C3] px-3 py-1 text-xs font-bold text-[#111111] cursor-pointer transition"
          >
            {isKo ? p.labelKo : p.labelEn}
          </button>
        ))}
      </div>

      {/* Spec Input Form */}
      <section className="nb-box bg-white p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3">
          {/* Target School Searchable Dropdown */}
          <div ref={schoolDropdownRef} className="lg:col-span-4 relative">
            <label className="block text-[11px] font-black text-stone-500 mb-1">
              {ui.tools.targetSchool}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={
                  schoolDropdownOpen
                    ? schoolQuery
                    : selectedUni
                    ? formatUniversityName(selectedUni.name, lang, selectedUni.countryCode)
                    : schoolSlug || schoolQuery
                }
                onFocus={() => {
                  setSchoolDropdownOpen(true);
                  setSchoolQuery("");
                }}
                onChange={(e) => {
                  setSchoolQuery(e.target.value);
                  setSchoolDropdownOpen(true);
                }}
                placeholder={isKo ? "예: Stanford, 서울대, UCLA, 도쿄대..." : "e.g. Stanford, MIT, UCLA..."}
                className="w-full rounded-lg border-2 border-stone-300 focus:border-[#18181B] pl-9 pr-8 py-2 text-xs sm:text-sm font-bold focus:outline-none"
              />
              {schoolSlug && (
                <button
                  type="button"
                  onClick={() => {
                    setSchoolSlug("");
                    setSchoolQuery("");
                    setSchoolDropdownOpen(false);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#111111] cursor-pointer"
                  title="Clear target school"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {schoolDropdownOpen && (
              <div className="absolute z-30 mt-1 w-full rounded-xl border-2 border-[#18181B] bg-white shadow-lg max-h-64 overflow-y-auto divide-y divide-stone-100">
                <button
                  type="button"
                  onClick={() => {
                    setSchoolSlug("");
                    setSchoolQuery("");
                    setSchoolDropdownOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-black text-stone-600 hover:bg-[#FEF9C3] cursor-pointer"
                >
                  {ui.tools.allUnisOption}
                </button>
                {filteredUnis.map((u) => (
                  <button
                    key={u.slug}
                    type="button"
                    onClick={() => {
                      setSchoolSlug(u.slug);
                      setSchoolQuery("");
                      setSchoolDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-bold hover:bg-[#FEF9C3] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate font-black text-[#111111]">
                      {formatUniversityName(u.name, lang, u.countryCode)}
                    </span>
                    <span className="text-[10px] font-bold text-stone-400 shrink-0">{u.country}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* GPA Scale + Value */}
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-black text-stone-500 mb-1">
              {isKo ? "학점 / 내신" : "GPA"}
            </label>
            <div className="flex gap-1.5">
              <select
                value={gpaScale}
                onChange={(e) => setGpaScale(e.target.value as "4.0" | "kr9")}
                className="rounded-lg border-2 border-stone-300 bg-[#FAFAF9] px-2 py-2 text-xs font-black"
              >
                <option value="4.0">GPA 4.0</option>
                <option value="kr9">{isKo ? "한국 내신" : "KR 1–9 Scale"}</option>
              </select>
              <input
                type="number"
                step="0.01"
                value={gpa}
                onChange={(e) => setGpa(e.target.value)}
                placeholder={gpaScale === "4.0" ? "3.92" : "1.4"}
                className="flex-1 min-w-0 rounded-lg border-2 border-stone-300 focus:border-[#18181B] px-3 py-2 text-xs sm:text-sm font-black tabular focus:outline-none"
              />
            </div>
          </div>

          {/* Standardized Test */}
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-black text-stone-500 mb-1">
              {isKo ? "표준화 시험 점수" : "Standardized Test"}
            </label>
            <div className="flex gap-1.5">
              <select
                value={testType}
                onChange={(e) => setTestType(e.target.value)}
                className="rounded-lg border-2 border-stone-300 bg-[#FAFAF9] px-2 py-2 text-xs font-black"
              >
                <option value="SAT">SAT</option>
                <option value="ACT">ACT</option>
                <option value="IB">IB</option>
                <option value="수능">{isKo ? "수능 등급" : "KR CSAT"}</option>
                <option value="LSAT">LSAT</option>
                <option value="GMAT">GMAT</option>
                <option value="GRE">GRE</option>
                <option value="ANY">{isKo ? "자동" : "Auto"}</option>
              </select>
              <input
                type="number"
                step="0.1"
                value={testScore}
                onChange={(e) => setTestScore(e.target.value)}
                placeholder="1540"
                className="flex-1 min-w-0 rounded-lg border-2 border-stone-300 focus:border-[#18181B] px-3 py-2 text-xs sm:text-sm font-black tabular focus:outline-none"
              />
            </div>
          </div>

          {/* Major (Multilingual Searchable Autocomplete) */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-black text-stone-500 mb-1">
              {isKo ? "희망 전공 (다국어 검색)" : "Intended Major"}
            </label>
            <MajorAutocomplete
              value={major}
              onChange={(val) => setMajor(val)}
              placeholder={isKo ? "컴공, 의예, CS, 情報..." : "CS, Econ, 컴공, 医学..."}
              allowCustom
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-black text-stone-500 mr-1">{isKo ? "결과 필터:" : "Filter:"}</span>
            {[
              { k: "ALL", label: isKo ? "전체" : "All" },
              { k: "ADMITTED", label: isKo ? "✓ 합격·등록" : "✓ Admitted" },
              { k: "WAITLISTED", label: isKo ? "⏳ 대기(WL)" : "⏳ Waitlisted" },
              { k: "REJECTED", label: isKo ? "✕ 불합격" : "✕ Rejected" },
            ].map((f) => (
              <button
                key={f.k}
                type="button"
                onClick={() => {
                  setOutcomeFilter(f.k);
                  runMatch({ outcome: f.k });
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                  outcomeFilter === f.k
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
            onClick={() => runMatch()}
            disabled={loading}
            className="nb-btn bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] px-6 py-2.5 text-xs sm:text-sm font-black cursor-pointer disabled:opacity-60"
          >
            {loading
              ? isKo
                ? "13,100+건 매칭 중..."
                : "Matching..."
              : isKo
              ? "🎯 유사 스펙 합격·불합격자 찾기"
              : "🎯 Find Similar Peers"}
          </button>
        </div>
      </section>

      {/* Target School Reality Bar */}
      {result?.targetSchoolSummary && (
        <section className="nb-box bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <span className="text-[11px] font-black text-stone-500">
                TARGET SCHOOL REALITY CHECK
              </span>
              <h2 className="text-lg sm:text-xl font-black text-[#111111] flex items-center gap-2 flex-wrap">
                <span>
                  {isKo
                    ? result.targetSchoolSummary.school.nameKo || result.targetSchoolSummary.school.name
                    : result.targetSchoolSummary.school.nameEn || result.targetSchoolSummary.school.name}
                </span>
                <span className="rounded-md bg-[#FDE047] border border-[#18181B] px-2 py-0.5 text-xs font-black tabular">
                  {isKo
                    ? `유사 스펙 ${result.targetSchoolSummary.similar.total}명 (전체 지원 DB ${result.targetSchoolSummary.allApplicants.total}건)`
                    : `${result.targetSchoolSummary.similar.total} similar peers (${result.targetSchoolSummary.allApplicants.total} total records)`}
                </span>
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/univ/${encodeURIComponent(result.targetSchoolSummary.school.slug)}`}
                className="rounded-lg border border-stone-300 bg-[#FAFAF9] hover:bg-[#FEF9C3] px-3 py-1.5 text-xs font-black"
              >
                {isKo ? "학교 라운지 →" : "University Board →"}
              </Link>
              <Link
                href={`/raw?school=${encodeURIComponent(result.targetSchoolSummary.school.slug)}`}
                className="rounded-lg border border-stone-300 bg-[#FAFAF9] hover:bg-[#FEF9C3] px-3 py-1.5 text-xs font-black"
              >
                {isKo ? "전체 지원자 DB →" : "All Applicants DB →"}
              </Link>
            </div>
          </div>

          {result.targetSchoolSummary.similar.total > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <div className="text-[11px] font-black text-emerald-800">
                    {isKo ? "유사 스펙 합격·등록률" : "Similar-Peer Admit Rate"}
                  </div>
                  <div className="text-2xl font-black tabular text-emerald-900 mt-0.5">
                    {result.targetSchoolSummary.similar.admitRate}%
                  </div>
                </div>
                <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
                  <div className="text-[11px] font-bold text-stone-500">
                    {isKo ? "✓ 합격 · 최종 등록" : "✓ Admitted / Enrolled"}
                  </div>
                  <div className="text-2xl font-black tabular text-emerald-700 mt-0.5">
                    {result.targetSchoolSummary.similar.enrolled +
                      result.targetSchoolSummary.similar.admitted}
                    {isKo ? "명" : ""}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="text-[11px] font-bold text-amber-800">
                    {isKo ? "⏳ 대기 (Waitlisted)" : "⏳ Waitlisted"}
                  </div>
                  <div className="text-2xl font-black tabular text-amber-700 mt-0.5">
                    {result.targetSchoolSummary.similar.waitlisted}
                    {isKo ? "명" : ""}
                  </div>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                  <div className="text-[11px] font-bold text-rose-800">
                    {isKo ? "✕ 불합격 (Rejected)" : "✕ Rejected"}
                  </div>
                  <div className="text-2xl font-black tabular text-rose-700 mt-0.5">
                    {result.targetSchoolSummary.similar.rejected}
                    {isKo ? "명" : ""}
                  </div>
                </div>
              </div>

              {/* Outcome Distribution Bar */}
              <div className="space-y-1">
                <div className="h-4 w-full rounded-full overflow-hidden flex border-2 border-[#18181B]">
                  {(() => {
                    const sim = result.targetSchoolSummary.similar;
                    const tot = Math.max(1, sim.total);
                    const pAdm = ((sim.enrolled + sim.admitted) / tot) * 100;
                    const pWl = (sim.waitlisted / tot) * 100;
                    const pRej = (sim.rejected / tot) * 100;
                    return (
                      <>
                        <div style={{ width: `${pAdm}%` }} className="bg-emerald-500" />
                        <div style={{ width: `${pWl}%` }} className="bg-amber-400" />
                        <div style={{ width: `${pRej}%` }} className="bg-rose-500" />
                      </>
                    );
                  })()}
                </div>
                <div className="flex justify-between text-[11px] font-bold text-stone-500">
                  <span>{isKo ? "초록: 합격·등록" : "Green: Admitted"}</span>
                  <span>{isKo ? "노랑: 대기(WL)" : "Yellow: Waitlisted"}</span>
                  <span>{isKo ? "빨강: 불합격" : "Red: Rejected"}</span>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 text-xs font-bold text-stone-600">
              {isKo
                ? `이 조건과 정확히 겹치는 ${result.targetSchoolSummary.school.name} 지원 사례가 적습니다. 목표 대학을 비우거나 스펙 조건을 조금 넓혀 보세요.`
                : `Few records match this exact profile for ${result.targetSchoolSummary.school.nameEn || result.targetSchoolSummary.school.name}. Clear the target university or broaden your stats.`}
            </div>
          )}
        </section>
      )}

      {/* Two-Column Reality Summary: Where Similar Peers Got Admitted vs Rejected */}
      {result && (result.topAdmittedSchools.length > 0 || result.topRejectedSchools.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Admitted Top 8 */}
          <section className="nb-box bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-black text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{isKo ? "유사 스펙 최다 합격 대학 TOP 8" : "Most Admitted Schools for Similar Peers"}</span>
              </h2>
              <span className="text-[11px] font-bold text-stone-400">
                {isKo ? `표본 ${result.matchedPoolSize}명` : `n=${result.matchedPoolSize}`}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {result.topAdmittedSchools.map((s, idx) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => {
                    if (!s.slug) return;
                    setSchoolSlug(s.slug);
                    runMatch({ school: s.slug });
                  }}
                  className="rounded-xl border border-emerald-200 hover:border-[#18181B] bg-emerald-50/50 hover:bg-[#FEF9C3] px-3 py-2.5 text-left flex items-center justify-between gap-2 cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#111111] truncate">
                      {idx + 1}. {s.name}
                    </div>
                    <div className="text-[10px] font-bold text-stone-500">{s.country || "Global"}</div>
                  </div>
                  <span className="rounded-md bg-emerald-600 text-white px-2 py-0.5 text-[11px] font-black tabular shrink-0">
                    {s.count}{isKo ? "건" : ""}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Rejected Top 8 */}
          <section className="nb-box bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-black text-rose-900 flex items-center gap-1.5">
                <XCircle className="w-4 h-4 text-rose-600" />
                <span>{isKo ? "유사 스펙 최다 불합격(벽) 대학 TOP 8" : "Most Rejected (Reach) Schools for Similar Peers"}</span>
              </h2>
              <span className="text-[11px] font-bold text-stone-400">
                {isKo ? "현실 리얼리티 체크" : "Reality Check"}
              </span>
            </div>
            {result.topRejectedSchools.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {result.topRejectedSchools.map((s, idx) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => {
                      if (!s.slug) return;
                      setSchoolSlug(s.slug);
                      runMatch({ school: s.slug });
                    }}
                    className="rounded-xl border border-rose-200 hover:border-[#18181B] bg-rose-50/50 hover:bg-[#FEF9C3] px-3 py-2.5 text-left flex items-center justify-between gap-2 cursor-pointer transition"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#111111] truncate">
                        {idx + 1}. {s.name}
                      </div>
                      <div className="text-[10px] font-bold text-stone-500">{s.country || "Global"}</div>
                    </div>
                    <span className="rounded-md bg-rose-600 text-white px-2 py-0.5 text-[11px] font-black tabular shrink-0">
                      {s.count}{isKo ? "건" : ""}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 text-xs font-bold text-stone-500">
                {isKo
                  ? "현재 조건에서 불합격 학교가 함께 기록된 유사 지원자가 없습니다."
                  : "No rejected-school data logged for similar peers under these filters."}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Matching Real Applicant Profiles List */}
      <section className="nb-box bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 bg-[#FAFAF9] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-black text-[#111111]">
              {isKo
                ? `유사 스펙 실제 지원자 상세 사례 (${result?.matches.length || 0}건 표시)`
                : `Matching Real Applicant Profiles (${result?.matches.length || 0})`}
            </h2>
            <p className="text-[11px] font-semibold text-stone-500">
              {isKo
                ? "행 클릭 시 지원 후기와 합격·대기·불합격 학교 목록을 모두 볼 수 있습니다."
                : "Click any row to read the full decision note and admitted/waitlisted/rejected list."}
            </p>
          </div>
          <Link
            href="/raw"
            className="text-xs font-black text-stone-600 hover:text-[#111111] underline"
          >
            {isKo ? "전체 로우 데이터 탐색기(/raw) →" : "Explore Full Raw DB (/raw) →"}
          </Link>
        </div>

        <div className="divide-y divide-stone-100">
          {!result || result.matches.length === 0 ? (
            <div className="p-8 text-center text-xs sm:text-sm font-bold text-stone-500">
              {loading
                ? isKo
                  ? "유사 스펙 지원자를 검색 중입니다..."
                  : "Searching for similar applicant profiles..."
                : isKo
                ? "조건에 맞는 지원자가 없습니다. 위 원클릭 예시를 눌러보거나 조건을 완화해 보세요."
                : "No matching applicants found. Try a quick preset above or broaden your profile filters."}
            </div>
          ) : (
            <>
              {(passUnlocked ? result.matches : result.matches.slice(0, FREE_MATCH_LIMIT)).map((m) => {
              const isOpen = expandedId === m.id;
              const badgeStatus = m.targetOutcome || m.status;
              const formatStatus = (st: string) => {
                if (isKo) return st;
                if (st === "등록") return "Enrolled";
                if (st === "합격") return "Admitted";
                if (st === "대기") return "Waitlisted";
                if (st === "불합격") return "Rejected";
                return st;
              };
              const badgeCls =
                badgeStatus === "불합격"
                  ? "bg-rose-100 text-rose-800 border-rose-300"
                  : badgeStatus === "대기"
                  ? "bg-amber-100 text-amber-800 border-amber-300"
                  : badgeStatus === "등록"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-emerald-100 text-emerald-800 border-emerald-300";

              return (
                <article key={m.id} className="transition">
                  <div
                    onClick={() => setExpandedId(isOpen ? null : m.id)}
                    className={`px-4 sm:px-5 py-3.5 cursor-pointer hover:bg-[#FFFBEB] flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                      isOpen ? "bg-[#FFFDF5]" : ""
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      {/* Similarity Badge */}
                      <div className="shrink-0 rounded-xl border-2 border-[#18181B] bg-[#FDE047] px-2.5 py-1.5 text-center min-w-[60px]">
                        <div className="text-[9px] font-black text-stone-700 leading-none">
                          {isKo ? "유사도" : "MATCH"}
                        </div>
                        <div className="text-sm font-black tabular text-[#111111] mt-0.5">
                          {m.similarity}%
                        </div>
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`rounded border px-2 py-0.5 text-[11px] font-black ${badgeCls}`}>
                            {m.targetOutcome
                              ? isKo
                                ? `목표대학 ${m.targetOutcome}`
                                : `Target: ${formatStatus(m.targetOutcome)}`
                              : formatStatus(m.status)}
                          </span>
                          <span className="text-sm font-black text-[#111111]">{m.university}</span>
                          <span className="text-xs font-bold text-stone-500">
                            · {m.major} ({m.year})
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                          {m.gpa && (
                            <span className="rounded bg-stone-100 border border-stone-200 px-2 py-0.5 text-stone-800">
                              GPA {m.gpa}
                            </span>
                          )}
                          {m.testDisplay && (
                            <span className="rounded bg-stone-100 border border-stone-200 px-2 py-0.5 text-stone-800">
                              {m.testDisplay}
                            </span>
                          )}
                          {m.reasons.map((rs, i) => (
                            <span
                              key={i}
                              className="rounded bg-lime-100 border border-lime-300 px-2 py-0.5 text-lime-900"
                            >
                              {rs}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:justify-end gap-2 shrink-0 text-[11px] font-black">
                      <div className="flex items-center gap-1.5">
                        {m.alsoAdmitted.length > 0 && (
                          <span className="rounded bg-emerald-50 border border-emerald-200 text-emerald-800 px-2 py-0.5">
                            +{m.alsoAdmitted.length} {isKo ? "합격" : "Adm"}
                          </span>
                        )}
                        {m.waitlistedSchools.length > 0 && (
                          <span className="rounded bg-amber-50 border border-amber-200 text-amber-800 px-2 py-0.5 inline-flex items-center gap-0.5">
                            <Clock className="w-3 h-3" />
                            {m.waitlistedSchools.length} {isKo ? "대기" : "WL"}
                          </span>
                        )}
                        {m.rejectedSchools.length > 0 && (
                          <span className="rounded bg-rose-50 border border-rose-200 text-rose-800 px-2 py-0.5">
                            ✕ {m.rejectedSchools.length} {isKo ? "불합격" : "Rej"}
                          </span>
                        )}
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-stone-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-stone-500" />
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="px-4 sm:px-5 pb-4 pt-2 bg-[#FAFAF9] border-t border-stone-200 space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                        <div className="rounded-xl border border-emerald-200 bg-white p-3 space-y-1.5">
                          <div className="font-black text-emerald-800">
                            {isKo ? "✓ 합격 · 등록 대학" : "✓ Admitted / Enrolled"}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {(m.status === "등록" || m.status === "합격") && (
                              <span className="rounded bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900">
                                {m.university} ({formatStatus(m.status)})
                              </span>
                            )}
                            {m.alsoAdmitted.map((s) => (
                              <span
                                key={s}
                                className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-bold text-emerald-800"
                              >
                                {s}
                              </span>
                            ))}
                            {m.status !== "등록" &&
                              m.status !== "합격" &&
                              m.alsoAdmitted.length === 0 && (
                                <span className="text-stone-400 font-semibold">
                                  {isKo ? "기록 없음" : "None logged"}
                                </span>
                              )}
                          </div>
                        </div>

                        <div className="rounded-xl border border-amber-200 bg-white p-3 space-y-1.5">
                          <div className="font-black text-amber-800">
                            {isKo ? "⏳ 대기 (Waitlisted)" : "⏳ Waitlisted"}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {m.status === "대기" && (
                              <span className="rounded bg-amber-100 px-2 py-0.5 font-bold text-amber-900">
                                {m.university}
                              </span>
                            )}
                            {m.waitlistedSchools.map((s) => (
                              <span
                                key={s}
                                className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 font-bold text-amber-800"
                              >
                                {s}
                              </span>
                            ))}
                            {m.status !== "대기" && m.waitlistedSchools.length === 0 && (
                              <span className="text-stone-400 font-semibold">
                                {isKo ? "기록 없음" : "None logged"}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="rounded-xl border border-rose-200 bg-white p-3 space-y-1.5">
                          <div className="font-black text-rose-800">
                            {isKo ? "✕ 불합격 (Rejected)" : "✕ Rejected"}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {m.status === "불합격" && (
                              <span className="rounded bg-rose-100 px-2 py-0.5 font-bold text-rose-900">
                                {m.university}
                              </span>
                            )}
                            {m.rejectedSchools.map((s) => (
                              <span
                                key={s}
                                className="rounded bg-rose-50 border border-rose-200 px-2 py-0.5 font-bold text-rose-800"
                              >
                                {s}
                              </span>
                            ))}
                            {m.status !== "불합격" && m.rejectedSchools.length === 0 && (
                              <span className="text-stone-400 font-semibold">
                                {isKo ? "기록 없음" : "None logged"}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {m.review && (
                        <div className="rounded-xl border border-stone-200 bg-white p-3.5 text-xs sm:text-sm font-medium text-stone-800 whitespace-pre-line leading-relaxed">
                          {m.review}
                        </div>
                      )}

                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-stone-400">
                          {m.admissionType} {m.scholarship ? `· 🎓 ${m.scholarship}` : ""}
                        </span>
                        <Link
                          href={m.detailHref}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] px-3 py-1 font-black text-[#111111]"
                        >
                          <span>상세 프로필 전체 보기</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}

              {!passUnlocked && result.matches.length > FREE_MATCH_LIMIT && (
                <div className="relative bg-[#FAFAF9]">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none blur-[4.5px] opacity-65 divide-y divide-stone-200 bg-white"
                  >
                    {result.matches.slice(FREE_MATCH_LIMIT, FREE_MATCH_LIMIT + 3).map((teaser) => (
                      <div
                        key={`m-blur-${teaser.id}`}
                        className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="rounded bg-[#FDE047] px-2 py-0.5 font-black text-[#111111]">
                            {teaser.similarity}%
                          </span>
                          <span className="font-black text-[#111111]">{teaser.university}</span>
                          <span className="text-stone-600 font-bold">{teaser.major}</span>
                        </div>
                        <span className="text-stone-500 font-bold">
                          {teaser.gpa ? `GPA ${teaser.gpa}` : ""} {teaser.testDisplay || ""}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="px-4 py-6 -mt-10 relative z-10 bg-gradient-to-t from-[#FAFAF9] via-[#FAFAF9]/95 to-transparent pt-12">
                    <SoftBlurPaywallCard
                      source="match"
                      lockedCount={Math.max(1, (result.matchedPoolSize || result.matches.length) - FREE_MATCH_LIMIT)}
                      totalCount={Math.max(result.matches.length, result.matchedPoolSize || 0)}
                      contextLabel={isKo ? "내 스펙 유사 지원자" : "similar-spec applicant"}
                      compact
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
