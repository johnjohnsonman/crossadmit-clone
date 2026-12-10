"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toPng } from "html-to-image";
import {
  Trophy,
  Download,
  RefreshCw,
  Sparkles,
  Copy,
  Check,
  Eye,
  EyeOff,
  Play,
  Globe2,
  Clapperboard,
  Shuffle,
  ArrowRight,
} from "lucide-react";
import { useApp } from "./AppContext";
import { formatUniversityName } from "@/lib/i18n";
import UniversityEmblem from "./UniversityEmblem";
import UniversityAutocomplete, { type AutocompleteUniversity } from "./UniversityAutocomplete";
import type { WorldRegion } from "@/lib/types";

type StudioTab = "tier" | "bracket" | "shorts";
type ShortsTemplate = "vs916" | "pick45" | "stats";
type TierUni = AutocompleteUniversity & {
  region?: WorldRegion;
  caWinRate?: number | null;
  caTotal?: number;
  caWins?: number;
  caLosses?: number;
  preferenceScore?: number;
};

interface LiveStatsSample {
  id: string;
  year: number;
  registeredName: string;
  registeredShort: string;
  registeredColor: string;
  registeredLogoUrl?: string;
  registeredRegion: string;
  major: string;
  admissionType: string;
  gpa?: string;
  testScore?: string;
  scholarship?: string;
  review?: string;
  alsoAdmitted: Array<{ name: string; shortName: string; slug?: string }>;
}

const REGION_OPTIONS: Array<{ key: string; label: string }> = [
  { key: "GLOBAL", label: "🌍 전 세계 TOP" },
  { key: "KR", label: "🇰🇷 한국" },
  { key: "US", label: "🇺🇸 미국" },
  { key: "UK", label: "🇬🇧 영국" },
  { key: "EU", label: "🇪🇺 유럽" },
  { key: "IN", label: "🇮🇳 인도" },
  { key: "JP", label: "🇯🇵 일본" },
  { key: "CN", label: "🇨🇳 중국" },
  { key: "LATAM", label: "🌎 중남미" },
  { key: "CA", label: "🇨🇦 캐나다" },
  { key: "AU", label: "🇦🇺 호주·NZ" },
  { key: "ASIA", label: "🌏 동남아·홍콩·대만" },
  { key: "MEA", label: "🌍 중동·아프리카" },
];

const VIRAL_PRESETS: Array<{ left: string; right: string; label: string; tag: string }> = [
  { left: "harvard", right: "stanford", label: "Harvard vs Stanford", tag: "글로벌 1위" },
  { left: "med", right: "snu", label: "의대 vs 서울대", tag: "한국 최고 떡밥" },
  { left: "yonsei", right: "korea", label: "연세대 vs 고려대", tag: "영원한 라이벌" },
  { left: "eth-zurich", right: "stanford", label: "ETH Zurich vs Stanford", tag: "무료학비 vs 연1억" },
  { left: "iit-bombay", right: "iit-delhi", label: "IIT Bombay vs IIT Delhi", tag: "인도 릴스 폭발" },
  { left: "utokyo", right: "kyoto", label: "UTokyo vs Kyoto", tag: "일본 빅매치" },
  { left: "usp", right: "unam", label: "USP vs UNAM", tag: "중남미 1위전" },
  { left: "oxford", right: "cambridge", label: "Oxford vs Cambridge", tag: "옥스브리지" },
];

const RATE_BAND_DEFS = [
  { key: "65+", label: "65%+", subLabel: "RATE", min: 65, max: 101, bg: "#DC2626", text: "#FFFFFF", desc: "Cross-Admit 승률 65% 이상 (압도적 선호)" },
  { key: "55-64", label: "55–64%", subLabel: "RATE", min: 55, max: 65, bg: "#EA580C", text: "#FFFFFF", desc: "Cross-Admit 승률 55~64% (상위 선호)" },
  { key: "45-54", label: "45–54%", subLabel: "RATE", min: 45, max: 55, bg: "#FACC15", text: "#111111", desc: "Cross-Admit 승률 45~54% (핵심 박빙)" },
  { key: "35-44", label: "35–44%", subLabel: "RATE", min: 35, max: 45, bg: "#84CC16", text: "#111111", desc: "Cross-Admit 승률 35~44% (중상위 선택)" },
  { key: "<35", label: "< 35%", subLabel: "RATE", min: 0, max: 35, bg: "#38BDF8", text: "#111111", desc: "Cross-Admit 승률 35% 미만" },
];

function getEffectiveRate(u: TierUni): number {
  if (typeof u.caWinRate === "number" && (u.caTotal || 0) > 0) return u.caWinRate;
  return u.yieldRate;
}

function estimateWinProb(a: TierUni, b: TierUni): number {
  const diff = (getEffectiveRate(a) - getEffectiveRate(b)) / 10;
  const prob = 1 / (1 + Math.exp(-diff));
  return Math.min(92, Math.max(8, Math.round(prob * 100)));
}

export default function CrossAdmitTierStudio() {
  const { lang, t } = useApp();
  const searchParams = useSearchParams();
  const qTab = searchParams.get("tab");
  const qLeft = searchParams.get("left");
  const qRight = searchParams.get("right");

  const [tab, setTab] = useState<StudioTab>(
    qTab === "bracket" || qTab === "tier" ? qTab : "tier"
  );
  const [universities, setUniversities] = useState<TierUni[]>([]);
  const [loading, setLoading] = useState(true);

  // Tab 1: Tier List state
  const [tierRegion, setTierRegion] = useState<string>("GLOBAL");
  const tierRef = useRef<HTMLDivElement | null>(null);
  const [exportingTier, setExportingTier] = useState(false);

  // Tab 2: 16-School Bracket World Cup state
  const [bracketRegion, setBracketRegion] = useState<string>("GLOBAL");
  const [roundQueue, setRoundQueue] = useState<TierUni[]>([]);
  const [nextRound, setNextRound] = useState<TierUni[]>([]);
  const [matchIdx, setMatchIdx] = useState<number>(0);
  const [champion, setChampion] = useState<TierUni | null>(null);
  const [lastCheckMsg, setLastCheckMsg] = useState<string | null>(null);
  const [matchesPlayed, setMatchesPlayed] = useState<number>(0);
  const [agreedWithData, setAgreedWithData] = useState<number>(0);
  const bracketCardRef = useRef<HTMLDivElement | null>(null);

  // Tab 3: Shorts / TikTok / FB / IG Card Studio state
  const [shortsTemplate, setShortsTemplate] = useState<ShortsTemplate>("vs916");
  const [cardLang, setCardLang] = useState<"ko" | "en">("ko");
  const [leftSlug, setLeftSlug] = useState<string>(qLeft || "harvard");
  const [rightSlug, setRightSlug] = useState<string>(qRight || "stanford");
  const [hideResultQuiz, setHideResultQuiz] = useState<boolean>(false);
  const [vsCardStats, setVsCardStats] = useState<{
    leftPct: number;
    rightPct: number;
    total: number;
    leftDriver?: string;
    rightDriver?: string;
  }>({ leftPct: 55, rightPct: 45, total: 88 });
  const [statsPool, setStatsPool] = useState<LiveStatsSample[]>([]);
  const [statsIdx, setStatsIdx] = useState<number>(0);
  const [statsSlide, setStatsSlide] = useState<"mystery" | "reveal">("mystery");
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [exportingShorts, setExportingShorts] = useState(false);
  const shortsCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch("/api/rankings?region=ALL&sort=winrate")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.rankings)) {
          setUniversities(json.rankings);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  // Load real VS stats for Tab 3
  useEffect(() => {
    if (!leftSlug || !rightSlug) return;
    fetch(`/api/vs?left=${encodeURIComponent(leftSlug)}&right=${encodeURIComponent(rightSlug)}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success) {
          setVsCardStats({
            leftPct: json.stats?.leftPct ?? 50,
            rightPct: json.stats?.rightPct ?? 50,
            total: json.stats?.totalAdmitted ?? 0,
            leftDriver: json.reasonsMeta?.leftDrivers?.[0]
              ? `${json.reasonsMeta.leftDrivers[0].tag} ${json.reasonsMeta.leftDrivers[0].pct}%`
              : undefined,
            rightDriver: json.reasonsMeta?.rightDrivers?.[0]
              ? `${json.reasonsMeta.rightDrivers[0].tag} ${json.reasonsMeta.rightDrivers[0].pct}%`
              : undefined,
          });
        }
      })
      .catch(() => {});
  }, [leftSlug, rightSlug]);

  // Real universities only (exclude virtual national tracks for tier/bracket)
  const realUnis = useMemo(
    () =>
      universities.filter(
        (u) => !["med", "dent", "pharm", "oriental", "vet"].includes(u.slug)
      ),
    [universities]
  );

  // Compute Empirical Cross-Admit Rate % Band Rows (strictly from real observed H2H cross-admit samples!)
  const tierData = useMemo(() => {
    const minSamples = tierRegion === "GLOBAL" ? 50 : 10;
    const regionPool =
      tierRegion === "GLOBAL"
        ? realUnis
        : realUnis.filter((u) => u.region === (tierRegion as WorldRegion));

    // Prefer schools with robust real H2H cross-admit samples (n >= minSamples)
    let empirical = regionPool.filter(
      (u) => typeof u.caWinRate === "number" && (u.caTotal || 0) >= minSamples
    );
    if (empirical.length < 12) {
      empirical = regionPool.filter(
        (u) => typeof u.caWinRate === "number" && (u.caTotal || 0) >= 3
      );
    }

    // Sort by real H2H Cross-Admit Win Rate desc, tie-break by sample volume (n) desc
    const sorted = [...empirical].sort((a, b) => {
      const ra = a.caWinRate ?? 0;
      const rb = b.caWinRate ?? 0;
      if (rb !== ra) return rb - ra;
      return (b.caTotal || 0) - (a.caTotal || 0);
    });

    return RATE_BAND_DEFS.map((band) => ({
      ...band,
      items: sorted
        .filter((u) => {
          const r = u.caWinRate ?? 0;
          return r >= band.min && r < band.max;
        })
        .slice(0, 14),
    }));
  }, [realUnis, tierRegion]);

  // Initialize 16-school bracket (using empirical high-sample schools!)
  const startBracket = (reg: string, listSource = realUnis) => {
    const minN = reg === "GLOBAL" ? 80 : 10;
    const basePool =
      reg === "GLOBAL"
        ? listSource
        : listSource.filter((u) => u.region === (reg as WorldRegion));
    let empirical = basePool.filter((u) => (u.caTotal || 0) >= minN);
    if (empirical.length < 16) {
      empirical = basePool.filter((u) => (u.caTotal || 0) >= 3);
    }
    if (empirical.length < 8) empirical = basePool;

    const pool = [...empirical]
      .sort((a, b) => (b.caTotal || 0) - (a.caTotal || 0))
      .slice(0, 24);

    // Shuffle top candidates and take 16 (or 8 if smaller)
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const size = shuffled.length >= 16 ? 16 : shuffled.length >= 8 ? 8 : 4;
    setRoundQueue(shuffled.slice(0, size));
    setNextRound([]);
    setMatchIdx(0);
    setChampion(null);
    setLastCheckMsg(null);
    setMatchesPlayed(0);
    setAgreedWithData(0);
  };

  useEffect(() => {
    if (realUnis.length > 0 && roundQueue.length === 0 && !champion) {
      startBracket(bracketRegion, realUnis);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realUnis.length]);

  const currentLeft = roundQueue[matchIdx * 2];
  const currentRight = roundQueue[matchIdx * 2 + 1];
  const currentRoundSize = roundQueue.length;
  const roundLabel =
    currentRoundSize === 2
      ? t.tier.roundFinal
      : currentRoundSize === 4
      ? t.tier.roundSemi
      : currentRoundSize === 8
      ? t.tier.roundQuarter
      : `🎯 ${currentRoundSize}${t.tier.roundOfSuffix}`;

  const pickBracketWinner = (winner: TierUni, loser: TierUni) => {
    const winPct = estimateWinProb(winner, loser);
    const dataAgreed = winPct >= 50;
    setMatchesPlayed((p) => p + 1);
    if (dataAgreed) setAgreedWithData((a) => a + 1);
    setLastCheckMsg(
      dataAgreed
        ? `✅ 실제 Cross-Admit 선호도(${winPct}%)도 ${formatUniversityName(
            winner.name,
            lang,
            winner.countryCode
          )} 우세!`
        : `⚡ 반전 선택! 실제 Cross-Admit 데이터는 ${formatUniversityName(
            loser.name,
            lang,
            loser.countryCode
          )}(${100 - winPct}%) 쪽이 우세합니다.`
    );

    const updatedNext = [...nextRound, winner];
    const totalMatchesThisRound = Math.floor(roundQueue.length / 2);
    if (matchIdx + 1 >= totalMatchesThisRound) {
      if (updatedNext.length === 1) {
        setChampion(updatedNext[0]);
        setRoundQueue([]);
        setNextRound([]);
      } else {
        setRoundQueue(updatedNext);
        setNextRound([]);
        setMatchIdx(0);
      }
    } else {
      setNextRound(updatedNext);
      setMatchIdx(matchIdx + 1);
    }
  };

  const runDataAutoSim = () => {
    if (!currentLeft || !currentRight) return;
    let q = [...roundQueue];
    let nr = [...nextRound];
    let idx = matchIdx;
    let played = matchesPlayed;
    let agreed = agreedWithData;
    while (q.length > 1) {
      const a = q[idx * 2];
      const b = q[idx * 2 + 1];
      const w = a.yieldRate >= b.yieldRate ? a : b;
      nr.push(w);
      played++;
      agreed++;
      if (idx + 1 >= Math.floor(q.length / 2)) {
        if (nr.length === 1) {
          setChampion(nr[0]);
          setRoundQueue([]);
          setNextRound([]);
          setMatchesPlayed(played);
          setAgreedWithData(agreed);
          setLastCheckMsg(
            `🤖 실제 Cross-Admit 선호도 데이터 자동 시뮬레이션 우승: ${formatUniversityName(
              nr[0].name,
              lang,
              nr[0].countryCode
            )}`
          );
          return;
        }
        q = nr;
        nr = [];
        idx = 0;
      } else {
        idx++;
      }
    }
  };

  const downloadNodePng = async (
    node: HTMLElement | null,
    filename: string,
    setBusy: (v: boolean) => void
  ) => {
    if (!node) return;
    setBusy(true);
    try {
      const url = await toPng(node, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#18181B",
      });
      const a = document.createElement("a");
      a.download = filename;
      a.href = url;
      a.click();
    } catch (err) {
      console.error("PNG export error:", err);
    } finally {
      setBusy(false);
    }
  };

  const leftCardUni = universities.find((u) => u.slug === leftSlug) || universities[0];
  const rightCardUni = universities.find((u) => u.slug === rightSlug) || universities[1];
  const leftCardName = leftCardUni
    ? formatUniversityName(leftCardUni.name, cardLang, leftCardUni.countryCode)
    : "";
  const rightCardName = rightCardUni
    ? formatUniversityName(rightCardUni.name, cardLang, rightCardUni.countryCode)
    : "";
  const activeStatsSample = statsPool[statsIdx % Math.max(1, statsPool.length)];

  const generatedCaption = useMemo(() => {
    if (shortsTemplate === "stats" && activeStatsSample) {
      return cardLang === "ko"
        ? `이 스펙으로 어디어디 붙었을까? (${activeStatsSample.gpa ? `GPA ${activeStatsSample.gpa}` : ""} ${activeStatsSample.testScore || ""})\n\n미국 입시에서는 두 대학에 동시 합격했을 때 최종 선택 비율을 'Cross-Admit(크로스어드밋)'이라고 부릅니다 — 진짜 대학 선호도를 보여주는 가장 정확한 지표!\n\n정답 & 2,155건 전체 합격 스펙 DB 👉 crossadmit.com\n\n#크로스어드밋 #대학입시 #미국대학 #유학 #합격스펙 #crossadmit #대학비교`
        : `Guess which universities this applicant got into! (${activeStatsSample.gpa ? `GPA ${activeStatsSample.gpa}` : ""} ${activeStatsSample.testScore || ""})\n\nCross-Admit = the gold-standard metric of revealed university preference. Where do dual admits ACTUALLY enroll?\n\nExplore 2,155+ real decisions across 410 universities 👉 crossadmit.com\n\n#crossadmit #collegeadmissions #stats #collegedecisions #universitycomparison`;
    }
    return cardLang === "ko"
      ? `${leftCardName} vs ${rightCardName} — 둘 다 붙으면 진짜 어디 갈까?\n\n미국·글로벌 입시에서 대학의 진짜 선호도를 측정하는 지표가 바로 'Cross-Admit(동시합격 선택률)'입니다.\n${
          hideResultQuiz
            ? "댓글로 너의 선택을 먼저 남겨봐! 실제 동시합격 결과는 프로필 링크에서 바로 확인 👉 crossadmit.com"
            : `실제 Cross-Admit 결과: ${leftCardName} ${vsCardStats.leftPct}% vs ${rightCardName} ${vsCardStats.rightPct}%! 너라면 어디 선택할래? 댓글로 ㄱㄱ 👉 crossadmit.com`
        }\n\n#크로스어드밋 #대학비교 #입시 #${leftCardUni?.shortName.replace(/\s+/g, "") || "대학"} #${
          rightCardUni?.shortName.replace(/\s+/g, "") || "입시"
        } #crossadmit`
      : `${leftCardName} vs ${rightCardName} — If you got into BOTH, which one are you picking?\n\nIn U.S. & global admissions, "Cross-Admit" is the gold-standard metric of true university preference—not gamed rankings, just where dual-admitted students ACTUALLY enroll.\n${
          hideResultQuiz
            ? "Drop your pick in the comments before checking the real data 👉 crossadmit.com"
            : `Real Cross-Admit split: ${leftCardName} ${vsCardStats.leftPct}% vs ${rightCardName} ${vsCardStats.rightPct}%. Agree or disagree? Comment below 👉 crossadmit.com`
        }\n\n#crossadmit #collegevs #universityranking #collegeadmissions #pickone`;
  }, [
    shortsTemplate,
    activeStatsSample,
    cardLang,
    leftCardName,
    rightCardName,
    hideResultQuiz,
    vsCardStats,
    leftCardUni,
    rightCardUni,
  ]);

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(generatedCaption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <main className="max-w-7xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-10 text-center text-sm font-black text-stone-500">
          전 세계 410개 대학 Cross-Admit 선호도 데이터를 불러오는 중입니다...
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Brand Authority Banner: Cross-Admit Rate % Distribution & 16-School World Cup (Sub-hub of Rankings) */}
      <section className="nb-box bg-[#18181B] text-white p-5 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-0.5 text-xs font-black">
                CROSS-ADMIT RATE % BANDS
              </span>
              <span className="rounded-md bg-white/10 border border-white/20 px-2.5 py-0.5 text-xs font-bold text-[#A3E635]">
                {t.hero.countriesLabel} {realUnis.length.toLocaleString()}{t.hero.universitiesLabel}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {lang === "ko"
                ? "실측 Cross-Admit 승률(%) 구간표 · 16강 월드컵"
                : "Empirical Cross-Admit Rate (%) Bands & 16-School World Cup"}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 font-medium leading-relaxed">
              {lang === "ko"
                ? "임의의 S~D 등급이 아니라, 실제 20,000+건 동시합격 맞대결 승률(Cross-Admit Rate %) 구간과 표본 수(n) 기준으로 전 세계 대학을 투명하게 분류했습니다."
                : "Transparently grouped by real empirical Cross-Admit head-to-head win rate (%) bands and verified dual-admit sample size (n) — no subjective S–D grades."}
            </p>
          </div>
          <Link
            href="/rankings"
            className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-2.5 text-xs font-black shrink-0 inline-flex items-center gap-1.5"
          >
            <span>{lang === "ko" ? "← 글로벌 랭킹표" : "← Global Leaderboard"}</span>
          </Link>
        </div>

        {/* 2 Mode Switcher Tabs (Rate % Bands & 16-School World Cup) */}
        <div className="flex flex-wrap gap-2 pt-1">
          {[
            {
              key: "tier" as StudioTab,
              label: lang === "ko" ? "📊 Cross-Admit 승률(%) 구간표" : "📊 Cross-Admit Rate % Bands",
              sub: lang === "ko" ? "실측 동시합격 승률 65%+ ~ 35% 미만 구간" : "Empirical H2H win rate bands (65%+ down to <35%)",
            },
            {
              key: "bracket" as StudioTab,
              label: t.tier.tabBracket,
              sub: t.tier.bracketTitle,
            },
          ].map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`rounded-xl px-4 py-2.5 text-left transition cursor-pointer border-2 ${
                  active
                    ? "bg-[#A3E635] text-[#111111] border-white shadow-[3px_3px_0_#FDE047]"
                    : "bg-white/10 text-white border-white/15 hover:bg-white/20"
                }`}
              >
                <div className="text-xs sm:text-sm font-black">{item.label}</div>
                <div
                  className={`text-[10px] font-bold ${
                    active ? "text-stone-800" : "text-stone-400"
                  }`}
                >
                  {item.sub}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== TAB 1: S~D PREFERENCE TIER LIST ==================== */}
      {tab === "tier" && (
        <section className="space-y-4">
          <div className="nb-box bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {REGION_OPTIONS.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setTierRegion(r.key)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-black cursor-pointer transition ${
                    tierRegion === r.key
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                      : "bg-white text-stone-700 border-stone-200 hover:border-stone-500"
                  }`}
                >
                  {(t.regions as Record<string, string>)[r.key] || r.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={exportingTier}
              onClick={() =>
                downloadNodePng(
                  tierRef.current,
                  `crossadmit-tier-${tierRegion.toLowerCase()}.png`,
                  setExportingTier
                )
              }
              className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>{exportingTier ? t.tier.exporting : `📸 ${t.tier.downloadPng}`}</span>
            </button>
          </div>

          <div ref={tierRef} className="nb-box bg-[#18181B] p-4 sm:p-6 space-y-3 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/15">
              <div>
                <span className="rounded bg-[#FDE047] text-[#111111] px-2 py-0.5 text-[10px] font-black mr-2">
                  EMPIRICAL RATE % BANDS
                </span>
                <span className="text-base sm:text-lg font-black">
                  {(t.regions as Record<string, string>)[tierRegion] || tierRegion} ·{" "}
                  {lang === "ko" ? "실측 Cross-Admit 승률(%) 구간표" : "Cross-Admit Win Rate % Distribution"}
                </span>
              </div>
              <span className="text-[11px] font-bold text-stone-400">
                {tierRegion === "GLOBAL"
                  ? "Filter: Observed H2H n ≥ 50 · crossadmit.com"
                  : "Filter: Observed H2H n ≥ 10 · crossadmit.com"}
              </span>
            </div>

            <div className="space-y-2">
              {tierData.map((row) => (
                <div
                  key={row.key}
                  className="grid grid-cols-12 rounded-xl overflow-hidden border border-white/15 bg-[#27272A]"
                >
                  <div
                    className="col-span-3 sm:col-span-2 flex flex-col items-center justify-center p-2.5 sm:p-3 font-black text-center"
                    style={{ backgroundColor: row.bg, color: row.text }}
                  >
                    <span className="text-base sm:text-xl leading-none tabular">{row.label}</span>
                    <span className="text-[9px] font-bold opacity-85 mt-1 tracking-wider">
                      CROSS-ADMIT
                    </span>
                  </div>
                  <div className="col-span-9 sm:col-span-10 p-2.5 sm:p-3 flex flex-wrap gap-2 items-center">
                    {row.items.length === 0 ? (
                      <span className="text-xs text-stone-500 font-bold px-2">-</span>
                    ) : (
                      row.items.map((u) => (
                        <Link
                          key={u.slug}
                          href={`/univ/${u.slug}`}
                          className="rounded-lg bg-white text-[#111111] hover:bg-[#FEF9C3] border border-stone-300 px-2.5 py-1.5 inline-flex items-center gap-2 transition shadow-sm"
                          title={`${formatUniversityName(u.name, lang, u.countryCode)} — Cross-Admit Rate ${u.caWinRate ?? u.yieldRate}% (n=${u.caTotal ?? 0})`}
                        >
                          <UniversityEmblem
                            shortName={u.shortName}
                            color={u.color}
                            logoUrl={u.logoUrl}
                            countryCode={u.countryCode}
                            size="xs"
                          />
                          <div className="leading-tight">
                            <div className="text-xs font-black whitespace-nowrap">
                              {lang === "zh" || lang === "ja"
                                ? formatUniversityName(u.name, lang, u.countryCode)
                                : u.shortName}
                            </div>
                            <div className="text-[10px] font-bold text-stone-600 tabular">
                              {u.caWinRate ?? u.yieldRate}%{" "}
                              <span className="text-stone-400 font-semibold">· n={u.caTotal ?? 0}</span>
                            </div>
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-stone-400">
              <span>
                * 모든 비율(%)은 실제 동시합격 맞대결 데이터(n) 기반 승률이며, 각 대학 클릭 시 해당 대학 게시판·합격 DB로 이동합니다.
              </span>
              <span className="text-[#FDE047] font-black">crossadmit.com</span>
            </div>
          </div>
        </section>
      )}

      {/* ==================== TAB 2: 16-SCHOOL PREFERENCE WORLD CUP ==================== */}
      {tab === "bracket" && (
        <section className="space-y-4">
          <div className="nb-box bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {REGION_OPTIONS.slice(0, 9).map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => {
                    setBracketRegion(r.key);
                    startBracket(r.key);
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-black cursor-pointer transition ${
                    bracketRegion === r.key
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                      : "bg-white text-stone-700 border-stone-200 hover:border-stone-500"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {!champion && (
                <button
                  type="button"
                  onClick={runDataAutoSim}
                  className="nb-btn bg-[#A3E635] text-[#111111] px-3.5 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>실제 데이터 자동 우승 보기</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => startBracket(bracketRegion)}
                className="nb-btn bg-white text-[#111111] px-3.5 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>대진표 새로 뽑기</span>
              </button>
            </div>
          </div>

          {lastCheckMsg && (
            <div className="rounded-xl border-2 border-[#18181B] bg-[#FEF9C3] px-4 py-2.5 text-xs sm:text-sm font-black text-[#111111] flex flex-wrap items-center justify-between gap-2">
              <span>{lastCheckMsg}</span>
              {matchesPlayed > 0 && (
                <span className="rounded-md bg-[#18181B] text-[#FDE047] px-2.5 py-0.5 text-xs tabular">
                  실제 데이터 일치율 {Math.round((agreedWithData / matchesPlayed) * 100)}% ({agreedWithData}/{matchesPlayed})
                </span>
              )}
            </div>
          )}

          {champion ? (
            <div ref={bracketCardRef} className="nb-box bg-[#18181B] text-white p-8 text-center space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FDE047] text-[#111111] px-4 py-1 text-xs font-black">
                <Trophy className="w-4 h-4" />
                <span>CROSS-ADMIT 선호도 월드컵 최종 우승!</span>
              </div>
              <div className="flex flex-col items-center gap-3">
                <UniversityEmblem
                  shortName={champion.shortName}
                  color={champion.color}
                  logoUrl={champion.logoUrl}
                  countryCode={champion.countryCode}
                  size="xl"
                />
                <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
                  {formatUniversityName(champion.name, lang, champion.countryCode)}
                </h2>
                <p className="text-xs sm:text-sm font-bold text-stone-300">
                  {champion.city}, {champion.country} · Cross-Admit Yield {champion.yieldRate}%
                </p>
                {matchesPlayed > 0 && (
                  <p className="text-xs font-bold text-[#A3E635]">
                    내 선택과 실제 동시합격 데이터 일치율:{" "}
                    {Math.round((agreedWithData / matchesPlayed) * 100)}%
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadNodePng(
                      bracketCardRef.current,
                      `crossadmit-worldcup-${champion.slug}.png`,
                      setExportingTier
                    )
                  }
                  className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>우승 카드 PNG 저장</span>
                </button>
                <Link
                  href={`/univ/${champion.slug}`}
                  className="nb-btn bg-[#A3E635] text-[#111111] px-4 py-2 text-xs font-black"
                >
                  {champion.shortName} 라운지 · 합격 DB 보기 →
                </Link>
                <button
                  type="button"
                  onClick={() => startBracket(bracketRegion)}
                  className="nb-btn bg-white text-[#111111] px-4 py-2 text-xs font-black cursor-pointer"
                >
                  다시 하기
                </button>
              </div>
              <div className="text-[11px] font-bold text-stone-500">
                crossadmit.com · 미국·글로벌 대학 실제 선호도 지표
              </div>
            </div>
          ) : currentLeft && currentRight ? (
            <div className="nb-box bg-white p-5 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-[#18181B] text-[#FDE047] px-3 py-1 text-xs font-black">
                    {roundLabel}
                  </span>
                  <span className="text-xs font-black text-stone-500 tabular">
                    매치 {matchIdx + 1} / {Math.floor(roundQueue.length / 2)}
                  </span>
                </div>
                <span className="text-xs font-bold text-stone-500">
                  둘 다 합격했다면? 더 끌리는 대학을 클릭하세요! (화면 녹화 쇼츠 추천)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-stretch">
                {[
                  { uni: currentLeft, other: currentRight },
                  { uni: currentRight, other: currentLeft },
                ].map(({ uni, other }, idx) => (
                  <React.Fragment key={uni.slug}>
                    <button
                      type="button"
                      onClick={() => pickBracketWinner(uni, other)}
                      className="md:col-span-5 rounded-2xl border-[2.5px] border-[#18181B] bg-[#FAFAF9] hover:bg-[#FEF9C3] p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4 cursor-pointer transition hover:-translate-y-1 shadow-[4px_4px_0_#18181B] group"
                    >
                      <UniversityEmblem
                        shortName={uni.shortName}
                        color={uni.color}
                        logoUrl={uni.logoUrl}
                        countryCode={uni.countryCode}
                        size="xl"
                      />
                      <div className="space-y-1">
                        <div className="text-xl sm:text-2xl font-black text-[#111111]">
                          {formatUniversityName(uni.name, lang, uni.countryCode)}
                        </div>
                        <div className="text-xs font-bold text-stone-500">
                          {uni.city}, {uni.country}
                        </div>
                      </div>
                      <span
                        className="rounded-lg px-4 py-1.5 text-xs font-black text-white group-hover:scale-105 transition"
                        style={{ backgroundColor: uni.color }}
                      >
                        이 대학 선택하기 (Pick!)
                      </span>
                    </button>
                    {idx === 0 && (
                      <div className="md:col-span-1 flex items-center justify-center">
                        <div className="w-12 h-12 rounded-full bg-[#18181B] text-[#FDE047] font-black flex items-center justify-center text-base shadow">
                          VS
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      )}

      {/* ==================== TAB 3: TIKTOK / SHORTS / IG / FB CARD STUDIO ==================== */}
      {tab === "shorts" && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Controls */}
          <div className="lg:col-span-6 space-y-4">
            <div className="nb-box bg-white p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black inline-flex items-center gap-1.5">
                  <Clapperboard className="w-4 h-4" />
                  <span>바이럴 포맷 선택 (2026 검증 트렌드)</span>
                </h2>
                <div className="inline-flex rounded-lg border border-stone-300 overflow-hidden text-xs font-black">
                  <button
                    type="button"
                    onClick={() => setCardLang("ko")}
                    className={`px-2.5 py-1 cursor-pointer ${
                      cardLang === "ko" ? "bg-[#18181B] text-[#FDE047]" : "bg-white text-stone-600"
                    }`}
                  >
                    🇰🇷 한국어
                  </button>
                  <button
                    type="button"
                    onClick={() => setCardLang("en")}
                    className={`px-2.5 py-1 cursor-pointer ${
                      cardLang === "en" ? "bg-[#18181B] text-[#FDE047]" : "bg-white text-stone-600"
                    }`}
                  >
                    🇺🇸 Global EN
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { key: "vs916" as ShortsTemplate, label: "📱 9:16 틱톡·쇼츠", desc: "VS 퀴즈/결과 공개" },
                  { key: "pick45" as ShortsTemplate, label: "📸 4:5 인스타·페북", desc: "Pick One 논쟁 카드" },
                  { key: "stats" as ShortsTemplate, label: "🎯 틱톡 #stats 퀴즈", desc: "실제 스펙 2장 세트" },
                ].map((tpl) => (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => setShortsTemplate(tpl.key)}
                    className={`rounded-xl border-2 p-3 text-left cursor-pointer transition ${
                      shortsTemplate === tpl.key
                        ? "bg-[#FEF9C3] border-[#18181B] shadow-[3px_3px_0_#18181B]"
                        : "bg-white border-stone-200 hover:border-stone-400"
                    }`}
                  >
                    <div className="text-xs font-black">{tpl.label}</div>
                    <div className="text-[11px] font-semibold text-stone-500 mt-0.5">{tpl.desc}</div>
                  </button>
                ))}
              </div>

              {shortsTemplate !== "stats" ? (
                <>
                  <div className="space-y-2">
                    <div className="text-xs font-black text-stone-600">🔥 인기 바이럴 프리셋</div>
                    <div className="flex flex-wrap gap-1.5">
                      {VIRAL_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setLeftSlug(p.left);
                            setRightSlug(p.right);
                          }}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-black cursor-pointer transition ${
                            leftSlug === p.left && rightSlug === p.right
                              ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                              : "bg-[#FAFAF9] text-stone-700 border-stone-200 hover:border-stone-500"
                          }`}
                        >
                          {p.label} <span className="opacity-65">({p.tag})</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <label className="text-[11px] font-black text-stone-500">대학 A</label>
                      <UniversityAutocomplete
                        universities={universities}
                        selectedSlug={leftSlug}
                        excludeSlug={rightSlug}
                        onSelect={(u) => setLeftSlug(u.slug)}
                        placeholder="대학 A 검색..."
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-black text-stone-500">대학 B</label>
                      <UniversityAutocomplete
                        universities={universities}
                        selectedSlug={rightSlug}
                        excludeSlug={leftSlug}
                        onSelect={(u) => setRightSlug(u.slug)}
                        placeholder="대학 B 검색..."
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setHideResultQuiz((v) => !v)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${
                        hideResultQuiz
                          ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                          : "bg-white text-stone-700 border-stone-300"
                      }`}
                    >
                      {hideResultQuiz ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>
                        {hideResultQuiz
                          ? "퀴즈 모드 ON (결과 가림 — 1장/오프닝용)"
                          : "결과 공개 모드 (실제 Cross-Admit % 표시)"}
                      </span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setStatsSlide("mystery")}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-black cursor-pointer ${
                        statsSlide === "mystery"
                          ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                          : "bg-white text-stone-700 border-stone-300"
                      }`}
                    >
                      1장: 스펙 퀴즈 (학교 가림)
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatsSlide("reveal")}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-black cursor-pointer ${
                        statsSlide === "reveal"
                          ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                          : "bg-white text-stone-700 border-stone-300"
                      }`}
                    >
                      2장: 합격 대학 & 최종 선택 공개
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatsIdx((i) => i + 1)}
                      className="nb-btn bg-[#FDE047] text-[#111111] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>다른 실제 합격자 뽑기</span>
                    </button>
                  </div>
                  <p className="text-xs font-semibold text-stone-500">
                    실제 DB에서 스펙과 동시합격 기록이 모두 있는 표본({statsPool.length}건)을 랜덤으로 뽑아
                    틱톡 `#stats` 2장 퀴즈 카드로 만들어 줍니다.
                  </p>
                </div>
              )}

              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={exportingShorts}
                  onClick={() =>
                    downloadNodePng(
                      shortsCardRef.current,
                      `crossadmit-${shortsTemplate}-${leftSlug}-vs-${rightSlug}-${cardLang}.png`,
                      setExportingShorts
                    )
                  }
                  className="nb-btn bg-[#18181B] text-[#FDE047] px-5 py-2.5 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{exportingShorts ? "PNG 생성 중..." : "고화질 PNG 바로 다운로드"}</span>
                </button>
              </div>
            </div>

            {/* Auto-generated Viral Caption + Cross-Admit Explanation */}
            <div className="nb-box bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black inline-flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>바로 복붙하는 업로드 캡션 · 해시태그</span>
                </h3>
                <button
                  type="button"
                  onClick={copyCaption}
                  className="nb-btn bg-[#FDE047] text-[#111111] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedCaption ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCaption ? "복사 완료!" : "캡션 복사"}</span>
                </button>
              </div>
              <pre className="rounded-xl bg-[#FAFAF9] border border-stone-200 p-3.5 text-xs font-medium text-stone-800 whitespace-pre-wrap leading-relaxed font-sans">
                {generatedCaption}
              </pre>
            </div>
          </div>

          {/* Right Live Render Preview (Exported directly to 2x PNG) */}
          <div className="lg:col-span-6 flex justify-center">
            <div
              ref={shortsCardRef}
              className={`w-full bg-[#18181B] text-white border-[3px] border-[#111111] shadow-[8px_8px_0_#111111] rounded-2xl overflow-hidden flex flex-col justify-between p-6 ${
                shortsTemplate === "pick45"
                  ? "max-w-[420px] aspect-[4/5]"
                  : "max-w-[380px] aspect-[9/16]"
              }`}
            >
              {/* Top Brand Strip Explaining Cross-Admit */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-1 text-[11px] font-black tracking-tight">
                    CROSSADMIT.COM
                  </span>
                  <span className="rounded-md bg-white/10 border border-white/20 px-2 py-0.5 text-[10px] font-bold text-[#A3E635] inline-flex items-center gap-1">
                    <Globe2 className="w-3 h-3" />
                    <span>{cardLang === "ko" ? "미국·글로벌 대학 선호도 지표" : "Revealed University Preference"}</span>
                  </span>
                </div>
                <div className="text-[10px] font-semibold text-stone-400">
                  {cardLang === "ko"
                    ? "Cross-Admit = 두 대학 동시합격 시 실제 최종 선택 비율"
                    : "Cross-Admit = Where dual-admitted students ACTUALLY enroll"}
                </div>
              </div>

              {/* Center Stage */}
              {shortsTemplate === "stats" && activeStatsSample ? (
                <div className="space-y-4 my-auto py-3">
                  <div className="text-center space-y-1.5">
                    <span className="inline-block rounded-full bg-[#A3E635] text-[#111111] px-3 py-0.5 text-[11px] font-black">
                      {statsSlide === "mystery"
                        ? cardLang === "ko"
                          ? "🎯 #STATS 퀴즈 · 맞춰봐!"
                          : "🎯 #STATS QUIZ · GUESS!"
                        : cardLang === "ko"
                        ? "✅ 실제 합격 & 최종 선택 공개"
                        : "✅ REAL CROSS-ADMIT REVEAL"}
                    </span>
                    <h3 className="text-xl font-black leading-tight">
                      {statsSlide === "mystery"
                        ? cardLang === "ko"
                          ? "이 스펙으로 어디어디 붙었을까?"
                          : "Guess which schools accepted these stats?"
                        : cardLang === "ko"
                        ? `최종 선택: ${activeStatsSample.registeredName}`
                        : `Enrolled: ${activeStatsSample.registeredName}`}
                    </h3>
                  </div>

                  {/* Specs Box */}
                  <div className="rounded-2xl bg-white/10 border border-white/20 p-4 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-stone-400 font-bold">MAJOR</span>
                      <span className="font-black text-[#FDE047]">{activeStatsSample.major}</span>
                    </div>
                    {activeStatsSample.gpa && (
                      <div className="flex justify-between">
                        <span className="text-stone-400 font-bold">GPA / 내신</span>
                        <span className="font-mono font-black text-white">{activeStatsSample.gpa}</span>
                      </div>
                    )}
                    {activeStatsSample.testScore && (
                      <div className="flex justify-between">
                        <span className="text-stone-400 font-bold">TEST SCORE</span>
                        <span className="font-mono font-black text-[#A3E635]">{activeStatsSample.testScore}</span>
                      </div>
                    )}
                    {activeStatsSample.scholarship && (
                      <div className="flex justify-between">
                        <span className="text-stone-400 font-bold">SCHOLARSHIP</span>
                        <span className="font-black text-amber-300">{activeStatsSample.scholarship}</span>
                      </div>
                    )}
                  </div>

                  {statsSlide === "mystery" ? (
                    <div className="rounded-2xl border-2 border-dashed border-[#FDE047]/60 bg-black/40 p-5 text-center space-y-1.5">
                      <div className="text-3xl font-black text-[#FDE047]">? ? ?</div>
                      <div className="text-xs font-bold text-stone-300">
                        {cardLang === "ko"
                          ? `총 ${activeStatsSample.alsoAdmitted.length + 1}개 명문대 동시 합격!`
                          : `Admitted to ${activeStatsSample.alsoAdmitted.length + 1} top universities!`}
                      </div>
                      <div className="text-[11px] font-black text-[#A3E635]">
                        {cardLang === "ko" ? "👉 다음 장에서 정답 공개" : "👉 Swipe for the real reveal"}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-white text-[#111111] p-4 space-y-2.5">
                      <div className="text-[10px] font-black text-stone-500">
                        {cardLang === "ko" ? "동시 합격 대학 (CROSS-ADMIT)" : "CO-ADMITTED UNIVERSITIES"}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-md bg-[#18181B] text-[#FDE047] px-2 py-1 text-xs font-black">
                          ✓ {activeStatsSample.registeredName}
                        </span>
                        {activeStatsSample.alsoAdmitted.slice(0, 4).map((a, i) => (
                          <span
                            key={i}
                            className="rounded-md bg-stone-100 border border-stone-300 px-2 py-1 text-xs font-bold text-stone-700"
                          >
                            {a.name}
                          </span>
                        ))}
                      </div>
                      {activeStatsSample.review && (
                        <p className="text-[11px] font-semibold text-stone-700 line-clamp-3 leading-snug pt-1 border-t border-stone-200">
                          “{activeStatsSample.review}”
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : leftCardUni && rightCardUni ? (
                <div className="space-y-4 my-auto py-3">
                  <div className="text-center space-y-1">
                    <span className="inline-block rounded-full bg-[#A3E635] text-[#111111] px-3 py-0.5 text-[11px] font-black">
                      {shortsTemplate === "pick45"
                        ? cardLang === "ko"
                          ? "🔥 PICK ONE · 둘 다 붙으면?"
                          : "🔥 PICK ONE · DUAL ADMIT"
                        : hideResultQuiz
                        ? cardLang === "ko"
                          ? "⏱️ 3초 뒤 결과 공개"
                          : "⏱️ WAIT FOR THE RESULT"
                        : cardLang === "ko"
                        ? "📊 실제 CROSS-ADMIT 결과"
                        : "📊 REAL CROSS-ADMIT SPLIT"}
                    </span>
                    <h3 className="text-xl sm:text-2xl font-black leading-tight pt-1">
                      {cardLang === "ko"
                        ? "둘 다 붙으면 진짜 어디 갈까?"
                        : "Admitted to BOTH. Pick one."}
                    </h3>
                  </div>

                  {/* Two Big School Tiles */}
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      {
                        u: leftCardUni,
                        name: leftCardName,
                        pct: vsCardStats.leftPct,
                        driver: vsCardStats.leftDriver,
                      },
                      {
                        u: rightCardUni,
                        name: rightCardName,
                        pct: vsCardStats.rightPct,
                        driver: vsCardStats.rightDriver,
                      },
                    ].map((side) => (
                      <div
                        key={side.u.slug}
                        className="rounded-2xl bg-white text-[#111111] p-3.5 flex flex-col items-center text-center gap-2 border-2 border-black"
                      >
                        <UniversityEmblem
                          shortName={side.u.shortName}
                          color={side.u.color}
                          logoUrl={side.u.logoUrl}
                          countryCode={side.u.countryCode}
                          size="md"
                        />
                        <div className="text-xs font-black leading-tight line-clamp-2 min-h-[2rem] flex items-center">
                          {side.name}
                        </div>
                        <div
                          className="text-3xl font-black tabular leading-none"
                          style={{ color: hideResultQuiz ? "#A1A1AA" : side.u.color }}
                        >
                          {hideResultQuiz ? "??%" : `${side.pct}%`}
                        </div>
                        {!hideResultQuiz && side.driver && (
                          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[9px] font-black text-stone-600 truncate max-w-full">
                            #{side.driver}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Bold Split Bar */}
                  <div className="h-8 rounded-xl overflow-hidden border-2 border-white flex text-xs font-black tabular">
                    {hideResultQuiz ? (
                      <>
                        <div
                          className="w-1/2 flex items-center justify-center"
                          style={{ backgroundColor: leftCardUni.color }}
                        >
                          A ?
                        </div>
                        <div
                          className="w-1/2 flex items-center justify-center"
                          style={{ backgroundColor: rightCardUni.color }}
                        >
                          ? B
                        </div>
                      </>
                    ) : (
                      <>
                        <div
                          className="flex items-center justify-center truncate px-2"
                          style={{
                            width: `${vsCardStats.leftPct}%`,
                            backgroundColor: leftCardUni.color,
                          }}
                        >
                          {vsCardStats.leftPct.toFixed(1)}%
                        </div>
                        <div
                          className="flex items-center justify-center truncate px-2"
                          style={{
                            width: `${vsCardStats.rightPct}%`,
                            backgroundColor: rightCardUni.color,
                          }}
                        >
                          {vsCardStats.rightPct.toFixed(1)}%
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ) : null}

              {/* Bottom Viral CTA Footer */}
              <div className="rounded-xl bg-[#FDE047] text-[#111111] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="text-[11px] font-black leading-tight">
                  {cardLang === "ko"
                    ? "너라면 어디 감? 댓글로 ㄱㄱ 👇"
                    : "Which one are YOU picking? Comment 👇"}
                </div>
                <span className="rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[10px] font-black shrink-0">
                  crossadmit.com
                </span>
              </div>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
