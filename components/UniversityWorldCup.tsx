"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toPng } from "html-to-image";
import {
  Trophy,
  Download,
  RefreshCw,
  Play,
  Square,
  Volume2,
  VolumeX,
  Sparkles,
  Share2,
  Check,
  ChevronUp,
  ChevronDown,
  Flame,
  Swords,
  Globe2,
  GraduationCap,
} from "lucide-react";
import { useApp } from "./AppContext";
import { formatUniversityName, getDefaultWorldCupScopeForLang } from "@/lib/i18n";
import UniversityEmblem from "./UniversityEmblem";
import type { WorldRegion } from "@/lib/types";
import type { AutocompleteUniversity } from "./UniversityAutocomplete";

export type WorldCupUni = AutocompleteUniversity & {
  region?: WorldRegion;
  caWinRate?: number | null;
  caTotal?: number;
  caWins?: number;
  caLosses?: number;
  preferenceScore?: number;
  usNewsGlobalRank?: number | null;
  usNewsNationalRank?: number | null;
  usNewsNationalType?: "National" | "LAC" | null;
  countryRank?: number;
  countryTotal?: number;
  coverPhotoUrl?: string;
  coverGradient?: string;
  type?: "국립" | "사립" | "해외" | "통합";
  hasMedical?: boolean;
  englishTrack?: boolean;
  gksAvailable?: boolean;
  tuitionSummary?: string;
  worldcupTags?: string[];
  officialStats?: {
    year?: number;
    competitionRate?: number;
    acceptanceRate?: number;
    officialYieldRate?: number;
    totalStudents?: number;
    source?: string;
  };
};

type ScopeOption = {
  key: string;
  kind: "global" | "country" | "region";
  code: string;
  flag: string;
  labelKo: string;
  labelEn: string;
};

type ThemeKey = "all" | "campus" | "stem" | "medical" | "business" | "value" | "elite" | "studykr";

type ThemeOption = {
  key: ThemeKey;
  icon: string;
  labelKo: string;
  labelEn: string;
  promptKo: string;
  promptEn: string;
  badgeColor: string;
  forceScope?: string;
};

const SCOPE_OPTIONS: ScopeOption[] = [
  { key: "GLOBAL", kind: "global", code: "GLOBAL", flag: "🌍", labelKo: "글로벌 올스타", labelEn: "Global All-Stars" },
  { key: "CC:KR", kind: "country", code: "KR", flag: "🇰🇷", labelKo: "한국", labelEn: "South Korea" },
  { key: "CC:US", kind: "country", code: "US", flag: "🇺🇸", labelKo: "미국", labelEn: "USA" },
  { key: "CC:JP", kind: "country", code: "JP", flag: "🇯🇵", labelKo: "일본", labelEn: "Japan" },
  { key: "CC:CN", kind: "country", code: "CN", flag: "🇨🇳", labelKo: "중국", labelEn: "China" },
  { key: "CC:GB", kind: "country", code: "GB", flag: "🇬🇧", labelKo: "영국", labelEn: "UK" },
  { key: "CC:IN", kind: "country", code: "IN", flag: "🇮🇳", labelKo: "인도", labelEn: "India" },
  { key: "CC:CA", kind: "country", code: "CA", flag: "🇨🇦", labelKo: "캐나다", labelEn: "Canada" },
  { key: "CC:AU", kind: "country", code: "AU", flag: "🇦🇺", labelKo: "호주", labelEn: "Australia" },
  { key: "CC:DE", kind: "country", code: "DE", flag: "🇩🇪", labelKo: "독일", labelEn: "Germany" },
  { key: "CC:FR", kind: "country", code: "FR", flag: "🇫🇷", labelKo: "프랑스", labelEn: "France" },
  { key: "CC:NL", kind: "country", code: "NL", flag: "🇳🇱", labelKo: "네덜란드", labelEn: "Netherlands" },
  { key: "CC:TW", kind: "country", code: "TW", flag: "🇹🇼", labelKo: "대만", labelEn: "Taiwan" },
  { key: "CC:IT", kind: "country", code: "IT", flag: "🇮🇹", labelKo: "이탈리아", labelEn: "Italy" },
  { key: "CC:ES", kind: "country", code: "ES", flag: "🇪🇸", labelKo: "스페인", labelEn: "Spain" },
  { key: "CC:BR", kind: "country", code: "BR", flag: "🇧🇷", labelKo: "브라질", labelEn: "Brazil" },
  { key: "CC:HK", kind: "country", code: "HK", flag: "🇭🇰", labelKo: "홍콩", labelEn: "Hong Kong" },
  { key: "CC:CH", kind: "country", code: "CH", flag: "🇨🇭", labelKo: "스위스", labelEn: "Switzerland" },
  { key: "REG:EU", kind: "region", code: "EU", flag: "🇪🇺", labelKo: "유럽 전체", labelEn: "All Europe" },
  { key: "REG:LATAM", kind: "region", code: "LATAM", flag: "🌎", labelKo: "중남미 전체", labelEn: "Latin America" },
  { key: "REG:ASIA", kind: "region", code: "ASIA", flag: "🌏", labelKo: "동남아·아시아", labelEn: "Asia-Pacific" },
  { key: "REG:MEA", kind: "region", code: "MEA", flag: "🌍", labelKo: "중동·아프리카", labelEn: "Middle East & Africa" },
];

const THEME_OPTIONS: ThemeOption[] = [
  {
    key: "all",
    icon: "🏆",
    labelKo: "종합 드림스쿨",
    labelEn: "All-Round Dream",
    promptKo: "둘 다 합격증을 받았다면, 최종 등록할 드림스쿨은?",
    promptEn: "If both acceptance letters hit your inbox tonight, where do you enroll?",
    badgeColor: "#FDE047",
  },
  {
    key: "campus",
    icon: "🏛️",
    labelKo: "캠퍼스 미모·낭만",
    labelEn: "Campus Beauty",
    promptKo: "4년 내내 매일 등교하고 싶은 최고의 캠퍼스 비주얼은?",
    promptEn: "Which campus would you love walking through every day for 4 years?",
    badgeColor: "#F472B6",
  },
  {
    key: "stem",
    icon: "⚡",
    labelKo: "공대·CS·AI 최강전",
    labelEn: "STEM / CS / AI",
    promptKo: "공학·AI·빅테크 커리어를 걸고 싶은 최강 이공계 대학은?",
    promptEn: "Which engineering, CS & AI powerhouse gets your vote?",
    badgeColor: "#38BDF8",
  },
  {
    key: "medical",
    icon: "🩺",
    labelKo: "의대·메디컬 명문",
    labelEn: "Medical Giants",
    promptKo: "의학·바이오·메디컬 명문 중 어디로 진학할까?",
    promptEn: "Which medical & life-sciences powerhouse wins?",
    badgeColor: "#34D399",
  },
  {
    key: "business",
    icon: "💼",
    labelKo: "경영·금융·창업",
    labelEn: "Business & IB",
    promptKo: "글로벌 금융·컨설팅·스타트업 네트워크 최강자는?",
    promptEn: "Which university dominates finance, consulting & founders?",
    badgeColor: "#FB923C",
  },
  {
    key: "value",
    icon: "💰",
    labelKo: "가성비·국립·장학",
    labelEn: "Best Value & Free",
    promptKo: "학비 부담은 줄이고 아웃풋은 극대화할 최고 가성비 명문은?",
    promptEn: "Best ROI: top prestige with affordable or tuition-free public value!",
    badgeColor: "#A3E635",
  },
  {
    key: "elite",
    icon: "🔥",
    labelKo: "초극악 입결·엘리트",
    labelEn: "Ultra-Selective",
    promptKo: "합격률 최저·경쟁률 최강! 천상계 엘리트 맞대결",
    promptEn: "Lowest acceptance rates & fiercest competition — ultimate elite duel!",
    badgeColor: "#F87171",
  },
  {
    key: "studykr",
    icon: "🇰🇷",
    labelKo: "한국 유학(Study KR)",
    labelEn: "Study in Korea",
    promptKo: "외국인 유학생 기준 영어트랙·GKS 장학 최고 한국 대학은?",
    promptEn: "Best Korean university for international students (English tracks & GKS)?",
    badgeColor: "#C084FC",
    forceScope: "CC:KR",
  },
];

const COUNTRY_FLAG_MAP: Record<string, string> = {
  KR: "🇰🇷", US: "🇺🇸", JP: "🇯🇵", CN: "🇨🇳", GB: "🇬🇧", IN: "🇮🇳", CA: "🇨🇦",
  AU: "🇦🇺", DE: "🇩🇪", FR: "🇫🇷", NL: "🇳🇱", TW: "🇹🇼", IT: "🇮🇹", ES: "🇪🇸",
  BR: "🇧🇷", HK: "🇭🇰", CH: "🇨🇭", SG: "🇸🇬", SE: "🇸🇪", MX: "🇲🇽", NZ: "🇳🇿",
  MY: "🇲🇾", ID: "🇮🇩", TR: "🇹🇷", BE: "🇧🇪", SA: "🇸🇦", AE: "🇦🇪", IL: "🇮🇱",
  AT: "🇦🇹", DK: "🇩🇰", FI: "🇫🇮", NO: "🇳🇴", IE: "🇮🇪", PL: "🇵🇱", RU: "🇷🇺",
  AR: "🇦🇷", CL: "🇨🇱", CO: "🇨🇴", TH: "🇹🇭", VN: "🇻🇳", PH: "🇵🇭", ZA: "🇿🇦",
};

function getEffectiveRate(u: WorldCupUni): number {
  if (typeof u.caWinRate === "number" && (u.caTotal || 0) > 0) return u.caWinRate;
  return u.yieldRate;
}

function estimateWinProb(a: WorldCupUni, b: WorldCupUni): number {
  const diff = (getEffectiveRate(a) - getEffectiveRate(b)) / 10;
  const prob = 1 / (1 + Math.exp(-diff));
  return Math.min(92, Math.max(8, Math.round(prob * 100)));
}

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Crisp zero-dependency Web Audio synth for pick pop & champion fanfare
function playSoundFx(kind: "pick" | "upset" | "round" | "champion", enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, dur: number, type: OscillatorType = "triangle", vol = 0.08) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(vol, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    if (kind === "pick") {
      playTone(523.25, now, 0.09, "triangle", 0.07);
      playTone(659.25, now + 0.06, 0.13, "triangle", 0.08);
    } else if (kind === "upset") {
      playTone(440, now, 0.08, "sawtooth", 0.05);
      playTone(587.33, now + 0.06, 0.09, "triangle", 0.07);
      playTone(880, now + 0.12, 0.16, "triangle", 0.08);
    } else if (kind === "round") {
      playTone(392, now, 0.1, "triangle", 0.07);
      playTone(523.25, now + 0.08, 0.1, "triangle", 0.08);
      playTone(659.25, now + 0.16, 0.2, "triangle", 0.09);
    } else if (kind === "champion") {
      playTone(523.25, now, 0.12, "triangle", 0.09);
      playTone(659.25, now + 0.1, 0.12, "triangle", 0.09);
      playTone(783.99, now + 0.2, 0.14, "triangle", 0.1);
      playTone(1046.5, now + 0.32, 0.42, "triangle", 0.11);
    }
    setTimeout(() => ctx.close().catch(() => {}), 1200);
  } catch {
    // ignore audio block
  }
}

interface MatchHistoryItem {
  roundSize: number;
  winner: WorldCupUni;
  loser: WorldCupUni;
  winProb: number;
  dataAgreed: boolean;
}

interface UniversityWorldCupProps {
  universities: WorldCupUni[];
  initialScope?: string;
  initialTheme?: string;
}

export default function UniversityWorldCup({
  universities,
  initialScope,
  initialTheme,
}: UniversityWorldCupProps) {
  const { lang, langChangeNonce } = useApp();
  const isKo = lang === "ko";

  const validInitialScope = useMemo(() => {
    if (!initialScope) return getDefaultWorldCupScopeForLang(lang);
    const upper = initialScope.toUpperCase();
    const direct = SCOPE_OPTIONS.find((s) => s.key === upper || s.code === upper);
    return direct ? direct.key : getDefaultWorldCupScopeForLang(lang);
  }, [initialScope, lang]);

  const validInitialTheme = useMemo<ThemeKey>(() => {
    if (!initialTheme) return "all";
    const lower = initialTheme.toLowerCase() as ThemeKey;
    return THEME_OPTIONS.some((t) => t.key === lower) ? lower : "all";
  }, [initialTheme]);

  const [scopeKey, setScopeKey] = useState<string>(validInitialScope);
  const [themeKey, setThemeKey] = useState<ThemeKey>(validInitialTheme);
  const [desiredSize, setDesiredSize] = useState<8 | 16 | 32>(16);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [showAllCountries, setShowAllCountries] = useState<boolean>(false);
  const [showBracketTree, setShowBracketTree] = useState<boolean>(true);

  // Tournament Tree State: rounds[0] = initial slots (len 8/16/32), rounds[1] = next round (len/2), ..., rounds[last] = [champion]
  const [rounds, setRounds] = useState<Array<Array<WorldCupUni | null>>>([]);
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [matchIdx, setMatchIdx] = useState<number>(0);
  const [history, setHistory] = useState<MatchHistoryItem[]>([]);
  const [lastAdvancedCell, setLastAdvancedCell] = useState<string | null>(null);

  // Cinematic Pick Feedback State
  const [animatingPick, setAnimatingPick] = useState<{
    side: "left" | "right";
    winner: WorldCupUni;
    loser: WorldCupUni;
    winProb: number;
    dataAgreed: boolean;
  } | null>(null);
  const [roundSplash, setRoundSplash] = useState<string | null>(null);
  const [matchKey, setMatchKey] = useState<number>(0);
  const [autoSimRunning, setAutoSimRunning] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [exportingPng, setExportingPng] = useState<boolean>(false);

  const championCardRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSimRef = useRef<boolean>(false);

  const activeScope = useMemo(
    () => SCOPE_OPTIONS.find((s) => s.key === scopeKey) || SCOPE_OPTIONS[0],
    [scopeKey]
  );
  const activeTheme = useMemo(
    () => THEME_OPTIONS.find((t) => t.key === themeKey) || THEME_OPTIONS[0],
    [themeKey]
  );

  // Filter & build candidate pool for (scopeKey, themeKey)
  const buildCandidatePool = useCallback(
    (scKey: string, thKey: ThemeKey, targetSize: number): { picked: WorldCupUni[]; totalMatching: number } => {
      const sc = SCOPE_OPTIONS.find((s) => s.key === scKey) || SCOPE_OPTIONS[0];

      // 1. Scope filter
      let scoped = universities;
      if (sc.kind === "country") {
        scoped = universities.filter((u) => u.countryCode?.toUpperCase() === sc.code);
      } else if (sc.kind === "region") {
        scoped = universities.filter((u) => u.region === (sc.code as WorldRegion));
      }

      // 2. Theme filter (with graceful fallback to scoped top schools if narrow intersection)
      let themed = scoped;
      if (thKey !== "all") {
        const strict = scoped.filter((u) => {
          if (thKey === "campus") return Boolean(u.coverPhotoUrl);
          if (thKey === "medical") return Boolean(u.hasMedical);
          if (thKey === "studykr") return u.countryCode === "KR" && (u.englishTrack || u.gksAvailable);
          return u.worldcupTags?.includes(thKey);
        });
        themed = strict.length >= 8 ? strict : [...strict, ...scoped.filter((u) => !strict.includes(u))];
      }

      // 3. Sort by quality (empirical engagement + preference + cover photo bonus for campus theme)
      const scored = [...themed].sort((a, b) => {
        if (thKey === "campus") {
          const ap = (a.coverPhotoUrl ? 1000 : 0) + (a.preferenceScore || a.yieldRate) + Math.min(40, (a.caTotal || 0) * 0.15);
          const bp = (b.coverPhotoUrl ? 1000 : 0) + (b.preferenceScore || b.yieldRate) + Math.min(40, (b.caTotal || 0) * 0.15);
          return bp - ap;
        }
        if (thKey === "elite") {
          const aAcc = a.officialStats?.acceptanceRate != null ? 100 - a.officialStats.acceptanceRate : (a.preferenceScore || a.yieldRate);
          const bAcc = b.officialStats?.acceptanceRate != null ? 100 - b.officialStats.acceptanceRate : (b.preferenceScore || b.yieldRate);
          return bAcc - aAcc;
        }
        const aScore = (a.preferenceScore || a.yieldRate) * 1.4 + Math.min(60, Math.sqrt(a.caTotal || 0) * 5);
        const bScore = (b.preferenceScore || b.yieldRate) * 1.4 + Math.min(60, Math.sqrt(b.caTotal || 0) * 5);
        return bScore - aScore;
      });

      const validSize =
        scored.length >= targetSize
          ? targetSize
          : scored.length >= 16
          ? 16
          : scored.length >= 8
          ? 8
          : 4;

      // 4. For GLOBAL scope, enforce balanced diversity (max 2 per country for 8/16, max 3 for 32!)
      // So US + KR NEVER monopolize the Global World Cup!
      let finalSelection: WorldCupUni[] = [];
      if (sc.kind === "global") {
        const maxPerCountry = validSize <= 16 ? 2 : 3;
        const countryTaken = new Map<string, number>();
        // Take from top ~120 high-quality schools with country cap
        const candidateWindow = scored.slice(0, Math.min(scored.length, 140));
        const shuffledTop = [
          ...shuffleArr(candidateWindow.slice(0, Math.min(40, candidateWindow.length))),
          ...shuffleArr(candidateWindow.slice(40)),
        ];
        for (const u of shuffledTop) {
          if (finalSelection.length >= validSize) break;
          const cc = u.countryCode || "OTHER";
          const used = countryTaken.get(cc) || 0;
          if (used >= maxPerCountry) continue;
          countryTaken.set(cc, used + 1);
          finalSelection.push(u);
        }
        // Fill if still short
        if (finalSelection.length < validSize) {
          for (const u of candidateWindow) {
            if (finalSelection.length >= validSize) break;
            if (!finalSelection.some((x) => x.slug === u.slug)) finalSelection.push(u);
          }
        }
      } else {
        // Country or Region scope: pick from top quality pool with light randomness for replayability
        const windowSize = Math.min(scored.length, Math.max(validSize, Math.round(validSize * 1.75)));
        finalSelection = shuffleArr(scored.slice(0, windowSize)).slice(0, validSize);
      }

      return {
        picked: shuffleArr(finalSelection),
        totalMatching: themed.length,
      };
    },
    [universities]
  );

  const [poolCount, setPoolCount] = useState<number>(0);

  const initTournament = useCallback(
    (scKey: string, thKey: ThemeKey, size: 8 | 16 | 32) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      autoSimRef.current = false;
      setAutoSimRunning(false);
      setAnimatingPick(null);
      setRoundSplash(null);
      setLastAdvancedCell(null);

      const { picked, totalMatching } = buildCandidatePool(scKey, thKey, size);
      setPoolCount(totalMatching);
      if (picked.length < 4) return;

      const totalRounds = Math.log2(picked.length) + 1; // e.g., 16 -> 5 arrays (16, 8, 4, 2, 1)
      const initRounds: Array<Array<WorldCupUni | null>> = [];
      initRounds.push(picked);
      let len = picked.length / 2;
      for (let r = 1; r < totalRounds; r++) {
        initRounds.push(Array(len).fill(null));
        len = Math.max(1, len / 2);
      }

      setRounds(initRounds);
      setRoundIdx(0);
      setMatchIdx(0);
      setHistory([]);
      setMatchKey((k) => k + 1);
    },
    [buildCandidatePool]
  );

  // Initialize once universities load
  useEffect(() => {
    if (universities.length > 0 && rounds.length === 0) {
      initTournament(scopeKey, themeKey, desiredSize);
    }
  }, [universities.length, rounds.length, scopeKey, themeKey, desiredSize, initTournament]);

  // Auto-sync country scope when language hydrates (?lang=ja / localStorage) OR user switches language in Navbar (unless explicit ?country= URL param)
  const lastSyncedLangRef = useRef<string>(lang);
  useEffect(() => {
    if (initialScope) return;
    if (langChangeNonce === 0 && lastSyncedLangRef.current === lang) return;
    lastSyncedLangRef.current = lang;
    const nextScope = getDefaultWorldCupScopeForLang(lang);
    setScopeKey(nextScope);
    if (universities.length > 0) {
      initTournament(nextScope, themeKey, desiredSize);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, langChangeNonce]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      autoSimRef.current = false;
    };
  }, []);

  const currentRound = rounds[roundIdx] || [];
  const currentRoundSize = currentRound.length;
  const champion = rounds.length > 0 ? rounds[rounds.length - 1]?.[0] || null : null;
  const currentLeft = !champion ? currentRound[matchIdx * 2] || null : null;
  const currentRight = !champion ? currentRound[matchIdx * 2 + 1] || null : null;

  const getRoundName = useCallback(
    (size: number) => {
      if (size === 2) return isKo ? "👑 결승전" : "👑 GRAND FINAL";
      if (size === 4) return isKo ? "🔥 4강전" : "🔥 SEMIFINALS";
      if (size === 8) return isKo ? "⚔️ 8강전" : "⚔️ QUARTERFINALS";
      return isKo ? `🎯 ${size}강` : `🎯 ROUND OF ${size}`;
    },
    [isKo]
  );

  const commitPick = useCallback(
    (side: "left" | "right", fastMode = false) => {
      if (animatingPick || champion || !currentLeft || !currentRight) return;

      const winner = side === "left" ? currentLeft : currentRight;
      const loser = side === "left" ? currentRight : currentLeft;
      const winProb = estimateWinProb(winner, loser);
      const dataAgreed = winProb >= 50;
      const isFinalMatch = currentRoundSize === 2;

      setAnimatingPick({ side, winner, loser, winProb, dataAgreed });
      playSoundFx(
        isFinalMatch ? "champion" : dataAgreed ? "pick" : "upset",
        soundOn
      );

      // Immediately reflect winner climbing into the live bracket tree!
      const nextRoundIdx = roundIdx + 1;
      const targetSlot = matchIdx;
      setRounds((prev) => {
        const clone = prev.map((row) => [...row]);
        if (clone[nextRoundIdx]) {
          clone[nextRoundIdx][targetSlot] = winner;
        }
        return clone;
      });
      setLastAdvancedCell(`${nextRoundIdx}-${targetSlot}`);

      setHistory((prev) => [
        ...prev,
        { roundSize: currentRoundSize, winner, loser, winProb, dataAgreed },
      ]);

      const delayMs = fastMode ? 240 : isFinalMatch ? 950 : 820;

      timerRef.current = setTimeout(() => {
        setAnimatingPick(null);
        const totalMatchesInRound = Math.floor(currentRoundSize / 2);

        if (isFinalMatch) {
          autoSimRef.current = false;
          setAutoSimRunning(false);
          return;
        }

        if (matchIdx + 1 >= totalMatchesInRound) {
          const nextSize = currentRoundSize / 2;
          setRoundIdx(nextRoundIdx);
          setMatchIdx(0);
          setMatchKey((k) => k + 1);
          if (!fastMode) {
            playSoundFx("round", soundOn);
            setRoundSplash(getRoundName(nextSize));
            setTimeout(() => setRoundSplash(null), 850);
          }
        } else {
          setMatchIdx(matchIdx + 1);
          setMatchKey((k) => k + 1);
        }
      }, delayMs);
    },
    [animatingPick, champion, currentLeft, currentRight, currentRoundSize, roundIdx, matchIdx, soundOn, getRoundName]
  );

  // Keyboard navigation: Left / Right arrow keys or 1 / 2
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (champion || animatingPick || autoSimRunning) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft" || e.key === "1") {
        e.preventDefault();
        commitPick("left");
      } else if (e.key === "ArrowRight" || e.key === "2") {
        e.preventDefault();
        commitPick("right");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [champion, animatingPick, autoSimRunning, commitPick]);

  // Step-by-step animated auto-simulation driven by real Cross-Admit data
  useEffect(() => {
    if (!autoSimRunning || champion || animatingPick || !currentLeft || !currentRight) return;
    const t = setTimeout(() => {
      if (!autoSimRef.current) return;
      const leftWins = getEffectiveRate(currentLeft) >= getEffectiveRate(currentRight);
      commitPick(leftWins ? "left" : "right", true);
    }, 110);
    return () => clearTimeout(t);
  }, [autoSimRunning, champion, animatingPick, currentLeft, currentRight, commitPick]);

  const toggleAutoSim = () => {
    if (autoSimRunning) {
      autoSimRef.current = false;
      setAutoSimRunning(false);
    } else {
      autoSimRef.current = true;
      setAutoSimRunning(true);
    }
  };

  // Stats derived from history
  const agreedCount = history.filter((h) => h.dataAgreed).length;
  const agreePct = history.length > 0 ? Math.round((agreedCount / history.length) * 100) : 0;
  const currentStreak = useMemo(() => {
    let s = 0;
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].dataAgreed) s++;
      else break;
    }
    return s;
  }, [history]);

  // Podium & Champion Journey
  const runnerUp = useMemo(() => {
    if (!champion || history.length === 0) return null;
    const finalMatch = history.find((h) => h.roundSize === 2);
    return finalMatch?.loser || null;
  }, [champion, history]);

  const semiFinalists = useMemo(() => {
    if (!champion) return [];
    return history.filter((h) => h.roundSize === 4).map((h) => h.loser);
  }, [champion, history]);

  const championPath = useMemo(() => {
    if (!champion) return [];
    return history.filter((h) => h.winner.slug === champion.slug);
  }, [champion, history]);

  const personalityBadge = useMemo(() => {
    if (agreePct >= 80) {
      return isKo
        ? { title: "🎯 실측 데이터 완벽 일치 전략가", sub: "실제 전 세계 동시합격자들과 취향이 소름 돋게 일치합니다!" }
        : { title: "🎯 Pure Data Strategist", sub: "Your picks closely mirror real-world dual-admit enrollment choices!" };
    }
    if (agreePct <= 45) {
      return isKo
        ? { title: "⚡ 랭킹 파괴 반전 마스터", sub: "남들 시선보다 본인만의 확고한 기준과 개성을 중시하는 타입!" }
        : { title: "⚡ Upset & Contrarian Master", sub: "You follow your own vision over mainstream rankings!" };
    }
    return isKo
      ? { title: "⚖️ 밸런스 & 실속 감각파", sub: "명성과 현실·분위기 사이에서 영리하게 균형을 잡는 스타일!" }
      : { title: "⚖️ Balanced Dream Builder", sub: "Smart balance between prestige, vibe, and real outcomes!" };
  }, [agreePct, isKo]);

  // Helper: Theme-specific stat clue pill on each contender card
  const getThemeClue = (u: WorldCupUni): string => {
    if (themeKey === "campus") {
      return `📍 ${u.city}, ${u.country}`;
    }
    if (themeKey === "medical") {
      return u.hasMedical ? (isKo ? "🩺 의과대학 보유 명문" : "🩺 Medical School") : `📍 ${u.city}`;
    }
    if (themeKey === "studykr") {
      return u.englishTrack
        ? isKo
          ? "🌐 영어트랙 · GKS 지원"
          : "🌐 English Track · GKS"
        : u.tuitionSummary || (isKo ? "🇰🇷 외국인 유학 인기교" : "🇰🇷 Study in Korea");
    }
    if (themeKey === "value") {
      if (u.type === "국립") return isKo ? "🏛️ 국립대 · 학비 가성비" : "🏛️ National / Low Tuition";
      if (["DE", "FR", "NO", "FI", "SE", "CH", "BR", "MX"].includes(u.countryCode)) {
        return isKo ? "💰 공립·저학비 명문" : "💰 Low/No-Tuition Public";
      }
      return `📍 ${u.city}, ${u.country}`;
    }
    if (themeKey === "elite") {
      if (u.officialStats?.acceptanceRate != null) {
        return isKo ? `🔥 합격률 ${u.officialStats.acceptanceRate}%` : `🔥 ${u.officialStats.acceptanceRate}% Acceptance`;
      }
      if (u.officialStats?.competitionRate != null) {
        return isKo ? `🔥 경쟁률 ${u.officialStats.competitionRate}:1` : `🔥 ${u.officialStats.competitionRate}:1 Ratio`;
      }
      return isKo ? "🔥 최상위 엘리트군" : "🔥 Top Selectivity";
    }
    if (themeKey === "stem") return isKo ? "⚡ 이공계 · CS · AI 강호" : "⚡ STEM · CS · AI";
    if (themeKey === "business") return isKo ? "💼 경영 · 금융 · 창업 강호" : "💼 Business · Finance";
    return `${COUNTRY_FLAG_MAP[u.countryCode] || "🌐"} ${u.city}, ${u.country}`;
  };

  const handleScopeSelect = (key: string) => {
    setScopeKey(key);
    // If user leaves Korea while on Study-in-KR theme, switch theme back to All-Round
    const nextTheme = themeKey === "studykr" && key !== "CC:KR" ? "all" : themeKey;
    if (nextTheme !== themeKey) setThemeKey(nextTheme);
    initTournament(key, nextTheme, desiredSize);
  };

  const handleThemeSelect = (th: ThemeOption) => {
    const nextScope = th.forceScope ? th.forceScope : scopeKey;
    setThemeKey(th.key);
    if (nextScope !== scopeKey) setScopeKey(nextScope);
    initTournament(nextScope, th.key, desiredSize);
  };

  const handleSizeSelect = (sz: 8 | 16 | 32) => {
    setDesiredSize(sz);
    initTournament(scopeKey, themeKey, sz);
  };

  const copyShareUrl = async () => {
    try {
      const url = `${window.location.origin}/tier?tab=bracket&country=${encodeURIComponent(scopeKey)}&theme=${encodeURIComponent(themeKey)}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const downloadChampionPng = async () => {
    if (!championCardRef.current || !champion) return;
    setExportingPng(true);
    try {
      const url = await toPng(championCardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#18181B",
      });
      const a = document.createElement("a");
      a.download = `crossadmit-worldcup-${scopeKey.toLowerCase()}-${themeKey}-${champion.slug}.png`;
      a.href = url;
      a.click();
    } catch (err) {
      console.error("PNG export error:", err);
    } finally {
      setExportingPng(false);
    }
  };

  const initialCount = rounds[0]?.length || 0;
  const totalMatchesOverall = Math.max(1, initialCount - 1);
  const overallProgressPct = Math.min(100, Math.round((history.length / totalMatchesOverall) * 100));

  // Visible scope buttons (compact primary row + expandable all 22 countries/regions)
  const visibleScopes = showAllCountries ? SCOPE_OPTIONS : SCOPE_OPTIONS.slice(0, 10);

  return (
    <div className="space-y-5">
      {/* ==================== 1. COUNTRY + THEME + SIZE CONTROL DECK ==================== */}
      <div className="nb-box bg-white p-4 sm:p-5 space-y-4">
        {/* Row A: Country / Region Selector */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-black text-[#111111]">
              <Globe2 className="w-4 h-4 text-blue-600" />
              <span>{isKo ? "1. 국가 · 지역 선택 (각 나라별 단독 월드컵 지원)" : "1. Choose Country or Region"}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowAllCountries((v) => !v)}
              className="text-[11px] font-black text-stone-600 hover:text-[#111111] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>
                {showAllCountries
                  ? isKo
                    ? "접기"
                    : "Show less"
                  : isKo
                  ? `+ 전체 ${SCOPE_OPTIONS.length}개 국가·권역 펼치기`
                  : `+ All ${SCOPE_OPTIONS.length} countries`}
              </span>
              {showAllCountries ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {visibleScopes.map((sc) => {
              const active = scopeKey === sc.key;
              return (
                <button
                  key={sc.key}
                  type="button"
                  onClick={() => handleScopeSelect(sc.key)}
                  className={`rounded-lg border-2 px-2.5 py-1.5 text-xs font-black cursor-pointer transition inline-flex items-center gap-1 ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B] shadow-[2px_2px_0_#A3E635]"
                      : "bg-[#FAFAF9] text-stone-700 border-stone-200 hover:border-[#18181B] hover:bg-white"
                  }`}
                >
                  <span>{sc.flag}</span>
                  <span>{isKo ? sc.labelKo : sc.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row B: Theme / Concept Selector */}
        <div className="space-y-2 pt-2 border-t border-stone-100">
          <div className="inline-flex items-center gap-1.5 text-xs font-black text-[#111111]">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>{isKo ? "2. 월드컵 테마 · 컨셉 선택" : "2. Pick Your World Cup Theme"}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {THEME_OPTIONS.map((th) => {
              const active = themeKey === th.key;
              return (
                <button
                  key={th.key}
                  type="button"
                  onClick={() => handleThemeSelect(th)}
                  className={`rounded-xl border-2 px-3 py-2 text-left transition cursor-pointer ${
                    active
                      ? "bg-[#18181B] text-white border-[#18181B] shadow-[3px_3px_0_#FDE047]"
                      : "bg-[#FAFAF9] text-[#111111] border-stone-200 hover:border-[#18181B] hover:bg-white"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-base leading-none">{th.icon}</span>
                    <span className="text-xs font-black truncate">{isKo ? th.labelKo : th.labelEn}</span>
                  </div>
                  <div
                    className={`text-[10px] font-bold mt-1 line-clamp-1 ${
                      active ? "text-stone-300" : "text-stone-500"
                    }`}
                  >
                    {isKo ? th.promptKo : th.promptEn}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row C: Round Size + Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-black text-stone-500 mr-1">
              {isKo ? "규모:" : "Size:"}
            </span>
            {([8, 16, 32] as const).map((sz) => {
              const disabled = poolCount < sz && sz > 8;
              const active = initialCount === sz || (desiredSize === sz && !disabled);
              return (
                <button
                  key={sz}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSizeSelect(sz)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-black transition ${
                    disabled
                      ? "bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed"
                      : active
                      ? "bg-[#A3E635] text-[#111111] border-[#18181B] cursor-pointer"
                      : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B] cursor-pointer"
                  }`}
                >
                  {isKo ? `${sz}강` : `Top ${sz}`}
                </button>
              );
            })}
            <span className="text-[11px] font-bold text-stone-400 ml-1">
              ({activeScope.flag} {isKo ? activeScope.labelKo : activeScope.labelEn} ·{" "}
              {isKo ? `후보 ${poolCount}개교` : `${poolCount} schools`})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              className="rounded-lg border border-stone-300 bg-white hover:border-[#18181B] px-2.5 py-1.5 text-xs font-black text-stone-700 inline-flex items-center gap-1 cursor-pointer"
              title={isKo ? "효과음 켜기/끄기" : "Toggle Sound FX"}
            >
              {soundOn ? <Volume2 className="w-3.5 h-3.5 text-emerald-600" /> : <VolumeX className="w-3.5 h-3.5 text-stone-400" />}
              <span className="hidden sm:inline">{soundOn ? "SFX ON" : "SFX OFF"}</span>
            </button>

            <button
              type="button"
              onClick={copyShareUrl}
              className="rounded-lg border border-stone-300 bg-white hover:border-[#18181B] px-2.5 py-1.5 text-xs font-black text-stone-700 inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? (isKo ? "링크 복사됨!" : "Copied!") : isKo ? "이 테마 공유" : "Share"}</span>
            </button>

            {!champion && (
              <button
                type="button"
                onClick={toggleAutoSim}
                className={`nb-btn px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${
                  autoSimRunning ? "bg-rose-500 text-white" : "bg-[#A3E635] text-[#111111]"
                }`}
              >
                {autoSimRunning ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>
                  {autoSimRunning
                    ? isKo
                      ? "시뮬레이션 중지"
                      : "Stop Auto-Sim"
                    : isKo
                    ? "데이터 자동 재생"
                    : "Auto-Sim Data"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => initTournament(scopeKey, themeKey, desiredSize)}
              className="nb-btn bg-[#FDE047] text-[#111111] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isKo ? "새 대진표" : "Reshuffle"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ==================== 2. CHAMPION PODIUM OR LIVE DUEL ARENA ==================== */}
      {champion ? (
        <div
          ref={championCardRef}
          className="nb-box bg-[#18181B] text-white overflow-hidden relative"
        >
          {/* Animated Confetti Particles */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {[8, 18, 29, 41, 53, 64, 76, 88].map((leftPct, i) => (
              <span
                key={i}
                className="wc-confetti absolute top-0 w-2.5 h-2.5 rounded-sm"
                style={{
                  left: `${leftPct}%`,
                  animationDelay: `${i * 0.22}s`,
                  backgroundColor: ["#FDE047", "#A3E635", "#38BDF8", "#F472B6"][i % 4],
                }}
              />
            ))}
          </div>

          {/* Champion Campus Photo Hero */}
          <div className="relative h-48 sm:h-56 w-full overflow-hidden">
            {champion.coverPhotoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={champion.coverPhotoUrl}
                alt={champion.name.en}
                className="w-full h-full object-cover opacity-55"
              />
            ) : (
              <div
                className="w-full h-full opacity-80"
                style={{ background: champion.coverGradient || `linear-gradient(135deg, ${champion.color}, #18181B)` }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#18181B] via-[#18181B]/45 to-transparent" />
            <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
              <span
                className="rounded-full px-3.5 py-1 text-xs font-black text-[#111111] inline-flex items-center gap-1.5 shadow"
                style={{ backgroundColor: activeTheme.badgeColor }}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>
                  {activeScope.flag} {isKo ? activeScope.labelKo : activeScope.labelEn} · {activeTheme.icon}{" "}
                  {isKo ? activeTheme.labelKo : activeTheme.labelEn} {isKo ? "최종 우승!" : "CHAMPION!"}
                </span>
              </span>
              <span className="rounded-md bg-black/70 border border-white/20 px-2.5 py-1 text-[11px] font-black text-[#FDE047]">
                crossadmit.com
              </span>
            </div>
          </div>

          <div className="px-6 pb-7 -mt-14 relative z-10 text-center space-y-5">
            <div className="flex flex-col items-center gap-3">
              <div className="p-2 rounded-2xl bg-white border-[3px] border-[#FDE047] shadow-[0_0_30px_rgba(253,224,71,0.45)]">
                <UniversityEmblem
                  shortName={champion.shortName}
                  color={champion.color}
                  logoUrl={champion.logoUrl}
                  countryCode={champion.countryCode}
                  size="xl"
                />
              </div>
              <div>
                <div className="text-xs font-black tracking-widest text-[#FDE047] uppercase">
                  👑 #1 CHAMPION
                </div>
                <h2 className="text-3xl sm:text-4xl font-black tracking-tight mt-0.5">
                  {formatUniversityName(champion.name, lang, champion.countryCode)}
                </h2>
                <p className="text-xs sm:text-sm font-bold text-stone-300 mt-1">
                  {COUNTRY_FLAG_MAP[champion.countryCode] || "🌐"} {champion.city}, {champion.country} ·{" "}
                  CrossAdmit Score {champion.caWinRate ?? champion.yieldRate}%
                </p>
              </div>
            </div>

            {/* Personality + Data Match Summary */}
            <div className="max-w-xl mx-auto rounded-2xl bg-white/10 border border-white/15 p-4 flex flex-wrap items-center justify-between gap-3 text-left">
              <div>
                <div className="text-sm font-black text-[#A3E635]">{personalityBadge.title}</div>
                <div className="text-xs font-medium text-stone-300 mt-0.5">{personalityBadge.sub}</div>
              </div>
              <div className="rounded-xl bg-[#18181B] border border-white/20 px-3.5 py-2 text-center shrink-0">
                <div className="text-[10px] font-bold text-stone-400">
                  {isKo ? "실측 데이터 일치율" : "Data Match Rate"}
                </div>
                <div className="text-xl font-black text-[#FDE047] tabular">
                  {agreePct}%{" "}
                  <span className="text-xs text-stone-400">
                    ({agreedCount}/{history.length})
                  </span>
                </div>
              </div>
            </div>

            {/* Podium: Runner-Up & Semifinalists */}
            {(runnerUp || semiFinalists.length > 0) && (
              <div className="max-w-2xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
                {runnerUp && (
                  <div className="rounded-xl bg-white/10 border border-white/15 p-3 flex items-center gap-2.5">
                    <span className="text-lg">🥈</span>
                    <UniversityEmblem
                      shortName={runnerUp.shortName}
                      color={runnerUp.color}
                      logoUrl={runnerUp.logoUrl}
                      countryCode={runnerUp.countryCode}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-black text-stone-400">{isKo ? "2위 준우승" : "2nd Place"}</div>
                      <div className="text-xs font-black truncate">
                        {formatUniversityName(runnerUp.name, lang, runnerUp.countryCode)}
                      </div>
                    </div>
                  </div>
                )}
                {semiFinalists.slice(0, 2).map((sf) => (
                  <div key={sf.slug} className="rounded-xl bg-white/5 border border-white/10 p-3 flex items-center gap-2.5">
                    <span className="text-lg">🥉</span>
                    <UniversityEmblem
                      shortName={sf.shortName}
                      color={sf.color}
                      logoUrl={sf.logoUrl}
                      countryCode={sf.countryCode}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-black text-stone-400">{isKo ? "공동 3위 (4강)" : "Semifinalist"}</div>
                      <div className="text-xs font-black truncate">
                        {formatUniversityName(sf.name, lang, sf.countryCode)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Champion Road to Title */}
            {championPath.length > 0 && (
              <div className="max-w-2xl mx-auto rounded-xl bg-black/35 border border-white/10 px-4 py-3">
                <div className="text-[10px] font-black text-stone-400 uppercase tracking-wider mb-2">
                  {isKo ? "🏆 우승 여정 (격파한 상대)" : "🏆 Road to the Title"}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {championPath.map((step, i) => (
                    <React.Fragment key={i}>
                      <span className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-stone-200 inline-flex items-center gap-1">
                        <span className="text-[#FDE047] font-black">
                          {step.roundSize === 2 ? (isKo ? "결승" : "F") : `${step.roundSize}${isKo ? "강" : ""}`}
                        </span>
                        <span className="text-stone-400">vs</span>
                        <span>{step.loser.shortName}</span>
                      </span>
                      {i < championPath.length - 1 && <span className="text-stone-500 text-xs">→</span>}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={exportingPng}
                onClick={downloadChampionPng}
                className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{exportingPng ? (isKo ? "저장 중..." : "Saving...") : isKo ? "우승 카드 PNG 저장" : "Save Champion PNG"}</span>
              </button>
              {runnerUp && (
                <Link
                  href={`/vs/${champion.slug}-vs-${runnerUp.slug}`}
                  className="nb-btn bg-[#A3E635] text-[#111111] px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5"
                >
                  <Swords className="w-4 h-4" />
                  <span>
                    {isKo
                      ? `결승전 실제 VS 비교 (${champion.shortName} vs ${runnerUp.shortName})`
                      : `Compare Finalists (${champion.shortName} vs ${runnerUp.shortName})`}
                  </span>
                </Link>
              )}
              <Link
                href={`/univ/${champion.slug}`}
                className="nb-btn bg-white text-[#111111] px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5"
              >
                <GraduationCap className="w-4 h-4" />
                <span>{isKo ? `${champion.shortName} 라운지` : `${champion.shortName} Lounge`}</span>
              </Link>
              <button
                type="button"
                onClick={() => initTournament(scopeKey, themeKey, desiredSize)}
                className="nb-btn bg-stone-800 text-white border-white/30 px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{isKo ? "다시 한 판" : "Play Again"}</span>
              </button>
            </div>
          </div>
        </div>
      ) : currentLeft && currentRight ? (
        <div className="nb-box bg-[#18181B] text-white p-4 sm:p-6 space-y-4 relative overflow-hidden">
          {/* Round Splash Transition Overlay */}
          {roundSplash && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/75 backdrop-blur-xs">
              <div className="wc-round-splash rounded-2xl bg-[#FDE047] text-[#111111] border-[3px] border-white px-8 py-4 text-2xl sm:text-3xl font-black shadow-2xl">
                {roundSplash}
              </div>
            </div>
          )}

          {/* Arena Top HUD: Round Ladder + Live Progress + Streak */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="rounded-lg px-3 py-1 text-xs font-black text-[#111111]"
                  style={{ backgroundColor: activeTheme.badgeColor }}
                >
                  {getRoundName(currentRoundSize)}
                </span>
                <span className="rounded-lg bg-white/10 border border-white/15 px-2.5 py-1 text-xs font-black tabular text-stone-200">
                  {isKo
                    ? `매치 ${matchIdx + 1} / ${Math.floor(currentRoundSize / 2)}`
                    : `Match ${matchIdx + 1} / ${Math.floor(currentRoundSize / 2)}`}
                </span>
                <span className="text-xs font-bold text-stone-300 hidden sm:inline">
                  {activeScope.flag} {isKo ? activeScope.labelKo : activeScope.labelEn} · {activeTheme.icon}{" "}
                  {isKo ? activeTheme.labelKo : activeTheme.labelEn}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {currentStreak >= 2 && (
                  <span className="rounded-full bg-orange-500/20 border border-orange-400/50 text-orange-300 px-2.5 py-0.5 text-[11px] font-black inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5" />
                    <span>{isKo ? `${currentStreak}연속 데이터 일치` : `${currentStreak} Data Streak`}</span>
                  </span>
                )}
                {history.length > 0 && (
                  <span className="rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-black text-[#A3E635] tabular">
                    {isKo ? `일치율 ${agreePct}%` : `Match ${agreePct}%`}
                  </span>
                )}
              </div>
            </div>

            {/* Stepped Tournament Progress Bar */}
            <div className="space-y-1">
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FDE047] via-[#A3E635] to-[#38BDF8] transition-all duration-500"
                  style={{ width: `${Math.max(4, overallProgressPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold text-stone-400">
                <span>{isKo ? activeTheme.promptKo : activeTheme.promptEn}</span>
                <span className="hidden sm:inline text-stone-500">
                  {isKo ? "키보드 ← / → 로 빠른 선택" : "Tip: Use ← / → keys"}
                </span>
              </div>
            </div>
          </div>

          {/* DUEL ARENA: Two Campus-Photo Contender Cards */}
          <div key={matchKey} className="grid grid-cols-1 md:grid-cols-11 gap-3.5 sm:gap-4 items-stretch relative">
            {(
              [
                { side: "left" as const, uni: currentLeft, other: currentRight },
                { side: "right" as const, uni: currentRight, other: currentLeft },
              ] as const
            ).map(({ side, uni, other }, idx) => {
              const isPickedWinner = animatingPick?.side === side;
              const isPickedLoser = Boolean(animatingPick && animatingPick.side !== side);
              const revealedPct = animatingPick
                ? isPickedWinner
                  ? animatingPick.winProb
                  : 100 - animatingPick.winProb
                : null;
              const isCampusTheme = themeKey === "campus";

              return (
                <React.Fragment key={uni.slug}>
                  <button
                    type="button"
                    disabled={Boolean(animatingPick)}
                    onClick={() => commitPick(side)}
                    className={`md:col-span-5 relative rounded-2xl border-[2.5px] overflow-hidden text-left flex flex-col justify-between transition cursor-pointer group ${
                      isPickedWinner
                        ? "wc-winner-rise border-[#A3E635] bg-[#1F2937] z-20"
                        : isPickedLoser
                        ? "wc-loser-drop border-white/10 bg-[#18181B]"
                        : `${side === "left" ? "wc-enter-left" : "wc-enter-right"} border-white/20 hover:border-[#FDE047] bg-[#222227] hover:-translate-y-1 shadow-[0_6px_0_rgba(0,0,0,0.5)]`
                    }`}
                  >
                    {/* Floating Ascension Badge on Pick */}
                    {isPickedWinner && (
                      <div className="wc-float-up pointer-events-none absolute top-3 right-3 z-30 rounded-full bg-[#A3E635] text-[#111111] border-2 border-[#18181B] px-3 py-1 text-xs font-black shadow-lg inline-flex items-center gap-1">
                        <Trophy className="w-3.5 h-3.5" />
                        <span>
                          {currentRoundSize === 2
                            ? isKo
                              ? "👑 최종 우승!"
                              : "👑 CHAMPION!"
                            : isKo
                            ? "진출! ⬆️"
                            : "ADVANCE! ⬆️"}
                        </span>
                      </div>
                    )}
                    {isPickedLoser && (
                      <div className="pointer-events-none absolute top-3 right-3 z-30 rounded-full bg-black/80 text-stone-400 border border-white/20 px-2.5 py-1 text-[11px] font-black">
                        {isKo ? "탈락" : "OUT"}
                      </div>
                    )}

                    {/* Campus Cover Photo Banner */}
                    <div
                      className={`relative w-full overflow-hidden ${
                        isCampusTheme ? "h-52 sm:h-64" : "h-36 sm:h-44"
                      }`}
                    >
                      {uni.coverPhotoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={uni.coverPhotoUrl}
                          alt={uni.name.en}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div
                          className="w-full h-full"
                          style={{
                            background:
                              uni.coverGradient ||
                              `linear-gradient(135deg, ${uni.color} 0%, #18181B 100%)`,
                          }}
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#222227] via-black/25 to-transparent" />
                      {/* Top Color Accent Strip */}
                      <div className="absolute top-0 left-0 right-0 h-1.5" style={{ backgroundColor: uni.color }} />

                      {/* Country Flag + Shortcut Pill */}
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span className="rounded-md bg-black/70 backdrop-blur-xs border border-white/20 px-2 py-0.5 text-[11px] font-black text-white">
                          {COUNTRY_FLAG_MAP[uni.countryCode] || "🌐"} {uni.countryCode}
                        </span>
                        <span className="rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-black text-stone-300 hidden sm:inline">
                          {side === "left" ? "←" : "→"}
                        </span>
                      </div>

                      {/* Emblem overlapping bottom-left of photo */}
                      <div className="absolute bottom-2.5 left-4 p-1.5 rounded-xl bg-white border-2 border-[#18181B] shadow-md">
                        <UniversityEmblem
                          shortName={uni.shortName}
                          color={uni.color}
                          logoUrl={uni.logoUrl}
                          countryCode={uni.countryCode}
                          size="md"
                        />
                      </div>
                    </div>

                    {/* Card Info Body */}
                    <div className="p-4 pt-3 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        <div className="text-lg sm:text-2xl font-black text-white leading-tight group-hover:text-[#FDE047] transition">
                          {formatUniversityName(uni.name, lang, uni.countryCode)}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-white/10 border border-white/15 px-2 py-0.5 text-[11px] font-bold text-stone-200">
                            {getThemeClue(uni)}
                          </span>
                          {uni.usNewsGlobalRank != null ? (
                            <span className="rounded-md bg-indigo-500/20 border border-indigo-400/30 px-2 py-0.5 text-[10px] font-black text-indigo-200">
                              🏅 US News #{uni.usNewsGlobalRank}
                            </span>
                          ) : uni.countryRank != null ? (
                            <span className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-bold text-stone-300">
                              🏅 {COUNTRY_FLAG_MAP[uni.countryCode] || "🌐"} #{uni.countryRank}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* Revealed Real Cross-Admit Probability Bar OR Pick CTA */}
                      {revealedPct !== null ? (
                        <div className="space-y-1 pt-1">
                          <div className="flex items-center justify-between text-xs font-black">
                            <span className={isPickedWinner ? "text-[#A3E635]" : "text-stone-400"}>
                              {isKo ? "실제 Cross-Admit 우세도" : "Real Cross-Admit Split"}
                            </span>
                            <span className="text-base tabular text-white">{revealedPct}%</span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-black/50 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${revealedPct}%`,
                                backgroundColor: isPickedWinner ? "#A3E635" : "#71717A",
                              }}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="pt-1">
                          <div
                            className="w-full rounded-xl py-2 text-center text-xs font-black text-white shadow-sm group-hover:brightness-110 transition"
                            style={{ backgroundColor: uni.color }}
                          >
                            {isKo ? "이 대학 선택하기 (Pick!) ⬆️" : "Pick This University ⬆️"}
                          </div>
                        </div>
                      )}
                    </div>
                  </button>

                  {idx === 0 && (
                    <div className="md:col-span-1 flex items-center justify-center py-1">
                      <div className="w-12 h-12 rounded-full bg-[#FDE047] text-[#111111] border-[3px] border-[#18181B] font-black flex items-center justify-center text-base shadow-[0_0_20px_rgba(253,224,71,0.4)]">
                        VS
                      </div>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Instant Post-Pick Reaction Banner */}
          <div className="min-h-[36px] flex items-center justify-center">
            {animatingPick ? (
              <div
                className={`rounded-xl px-4 py-1.5 text-xs sm:text-sm font-black inline-flex items-center gap-2 border-2 ${
                  animatingPick.dataAgreed
                    ? "bg-[#A3E635]/20 border-[#A3E635] text-[#A3E635]"
                    : "bg-[#FDE047]/20 border-[#FDE047] text-[#FDE047]"
                }`}
              >
                <span>
                  {animatingPick.dataAgreed
                    ? isKo
                      ? `✅ 실제 데이터도 ${formatUniversityName(animatingPick.winner.name, lang, animatingPick.winner.countryCode)}(${animatingPick.winProb}%) 우세! 다음 라운드 진출 ⬆️`
                      : `✅ Data agrees! ${formatUniversityName(animatingPick.winner.name, lang, animatingPick.winner.countryCode)} leads (${animatingPick.winProb}%) — Advancing ⬆️`
                    : isKo
                    ? `⚡ 대반전 UPSET! 실제 데이터(${100 - animatingPick.winProb}%)를 뒤집고 ${formatUniversityName(animatingPick.winner.name, lang, animatingPick.winner.countryCode)} 진출 ⬆️`
                    : `⚡ UPSET! ${formatUniversityName(animatingPick.winner.name, lang, animatingPick.winner.countryCode)} beats the odds (${animatingPick.winProb}%) ⬆️`}
                </span>
              </div>
            ) : (
              <span className="text-[11px] font-bold text-stone-400">
                {isKo
                  ? "👇 아래 실시간 토너먼트 대진표에서 선택한 대학이 올라가는 모습을 바로 확인하세요!"
                  : "👇 Watch your chosen universities climb the live tournament bracket below!"}
              </span>
            )}
          </div>
        </div>
      ) : null}

      {/* ==================== 3. LIVE ASCENDING TOURNAMENT BRACKET TREE ==================== */}
      {rounds.length >= 2 && (
        <div className="nb-box bg-white p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#18181B] text-[#FDE047] px-2.5 py-0.5 text-[11px] font-black">
                LIVE BRACKET TREE
              </span>
              <h3 className="text-sm sm:text-base font-black text-[#111111]">
                {isKo ? "실시간 토너먼트 진출 대진표" : "Live Ascending Bracket Tree"}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowBracketTree((v) => !v)}
              className="text-xs font-black text-stone-500 hover:text-[#111111] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{showBracketTree ? (isKo ? "대진표 접기" : "Hide Tree") : isKo ? "대진표 펼치기" : "Show Tree"}</span>
              {showBracketTree ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>

          {showBracketTree && (
            <div className="overflow-x-auto pb-2">
              <div
                className="flex items-stretch gap-3 min-w-max"
                style={{ minHeight: initialCount >= 16 ? "460px" : "260px" }}
              >
                {rounds.map((rSlots, rIdx) => {
                  const isChampCol = rIdx === rounds.length - 1;
                  const colTitle = isChampCol
                    ? isKo
                      ? "🏆 우승"
                      : "🏆 WINNER"
                    : rSlots.length === 2
                    ? isKo
                      ? "결승"
                      : "FINAL"
                    : rSlots.length === 4
                    ? isKo
                      ? "4강"
                      : "SEMI"
                    : rSlots.length === 8
                    ? isKo
                      ? "8강"
                      : "QF"
                    : `${rSlots.length}${isKo ? "강" : ""}`;

                  // Group into match pairs (except final champion slot)
                  const matchCount = isChampCol ? 1 : Math.floor(rSlots.length / 2);

                  return (
                    <div key={rIdx} className="flex flex-col w-[156px] shrink-0">
                      <div
                        className={`text-center text-[11px] font-black py-1 px-2 rounded-lg mb-2 ${
                          isChampCol
                            ? "bg-[#FDE047] text-[#111111] border border-[#18181B]"
                            : rIdx === roundIdx && !champion
                            ? "bg-[#18181B] text-[#A3E635]"
                            : "bg-stone-100 text-stone-600"
                        }`}
                      >
                        {colTitle}
                      </div>

                      <div className="flex-1 flex flex-col justify-around gap-1.5">
                        {isChampCol ? (
                          <div
                            className={`rounded-xl border-2 p-3 text-center flex flex-col items-center justify-center gap-1.5 transition ${
                              rSlots[0]
                                ? "wc-bracket-climb bg-[#18181B] text-white border-[#FDE047] shadow-[0_0_20px_rgba(253,224,71,0.35)]"
                                : "bg-stone-50 border-dashed border-stone-300 text-stone-400"
                            }`}
                          >
                            {rSlots[0] ? (
                              <>
                                <span className="text-lg leading-none">👑</span>
                                <UniversityEmblem
                                  shortName={rSlots[0].shortName}
                                  color={rSlots[0].color}
                                  logoUrl={rSlots[0].logoUrl}
                                  countryCode={rSlots[0].countryCode}
                                  size="md"
                                />
                                <div className="text-xs font-black leading-tight text-[#FDE047]">
                                  {rSlots[0].shortName}
                                </div>
                              </>
                            ) : (
                              <>
                                <Trophy className="w-5 h-5 opacity-40" />
                                <span className="text-[10px] font-bold">
                                  {isKo ? "최종 우승 대기" : "Champion"}
                                </span>
                              </>
                            )}
                          </div>
                        ) : (
                          Array.from({ length: matchCount }).map((_, mIdx) => {
                            const topUni = rSlots[mIdx * 2];
                            const botUni = rSlots[mIdx * 2 + 1];
                            const isCurrentActiveMatch = !champion && rIdx === roundIdx && mIdx === matchIdx;
                            const nextSlotWinner = rounds[rIdx + 1]?.[mIdx];

                            return (
                              <div
                                key={mIdx}
                                className={`rounded-lg border overflow-hidden transition ${
                                  isCurrentActiveMatch
                                    ? "border-2 border-[#18181B] ring-2 ring-[#FDE047] bg-[#FEFCE8] shadow-sm"
                                    : "border-stone-200 bg-stone-50"
                                }`}
                              >
                                {[topUni, botUni].map((slotUni, sIdx) => {
                                  const cellId = `${rIdx}-${mIdx * 2 + sIdx}`;
                                  const justClimbed = lastAdvancedCell === cellId;
                                  const wonThisMatch = Boolean(
                                    slotUni && nextSlotWinner && nextSlotWinner.slug === slotUni.slug
                                  );
                                  const lostThisMatch = Boolean(
                                    slotUni && nextSlotWinner && nextSlotWinner.slug !== slotUni.slug
                                  );

                                  return (
                                    <div
                                      key={sIdx}
                                      className={`px-2 py-1 flex items-center gap-1.5 text-[11px] leading-tight ${
                                        sIdx === 0 ? "border-b border-stone-200/80" : ""
                                      } ${
                                        justClimbed
                                          ? "wc-bracket-climb bg-[#A3E635] text-[#111111] font-black"
                                          : wonThisMatch
                                          ? "bg-emerald-50 text-[#111111] font-black"
                                          : lostThisMatch
                                          ? "opacity-40 line-through text-stone-500 font-semibold"
                                          : slotUni
                                          ? "text-[#111111] font-bold"
                                          : "text-stone-400 font-medium"
                                      }`}
                                    >
                                      {slotUni ? (
                                        <>
                                          <UniversityEmblem
                                            shortName={slotUni.shortName}
                                            color={slotUni.color}
                                            logoUrl={slotUni.logoUrl}
                                            countryCode={slotUni.countryCode}
                                            size="xs"
                                          />
                                          <span className="truncate flex-1">{slotUni.shortName}</span>
                                          {wonThisMatch && <span className="text-[9px] text-emerald-600 font-black">✓</span>}
                                        </>
                                      ) : (
                                        <span className="py-0.5 text-[10px]">—</span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
