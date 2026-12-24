"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUp,
  Clock,
  Flame,
  HelpCircle,
  Scale,
  Search,
  ShieldCheck,
  Shuffle,
  CheckCircle2,
  XCircle,
  Crown,
} from "lucide-react";
import { useApp } from "./AppContext";
import { formatShortLabel, formatUniversityName, pickText } from "@/lib/i18n";
import { localizeMatchupTag, pickLang } from "@/lib/siteTranslations";
import { SPECIAL_TRACKS } from "@/lib/specialTracks";
import InteractiveVsHero from "./InteractiveVsHero";
import MultiSchoolVsMatrix from "./MultiSchoolVsMatrix";
import UniversityEmblem from "./UniversityEmblem";
import type { ComputedComparison } from "@/lib/dataStore";
import type { PickerUniversity, VsHubSsrSnapshot } from "@/lib/homeSnapshot";

type SortMode = "mixed" | "popular" | "latest" | "closest";

function seededVsScore(seed: number, id: string): number {
  let h = seed * 2654435761;
  for (let i = 0; i < id.length; i++) {
    h = Math.imul(h ^ id.charCodeAt(i), 1597334677);
  }
  return h >>> 0;
}

export default function VsHubClient({
  initialSnapshot,
}: {
  initialSnapshot: VsHubSsrSnapshot;
}) {
  const router = useRouter();
  const { lang, verifiedOnly, toggleVerifiedOnly, t } = useApp();
  const isKo = lang === "ko";

  const [comparisons, setComparisons] = useState<ComputedComparison[]>(
    () => initialSnapshot.comparisons
  );
  const [universities] = useState<PickerUniversity[]>(
    () => initialSnapshot.universities
  );

  // Interactive comparator external pair trigger
  const [externalPair, setExternalPair] = useState<{
    left: string;
    right: string;
    nonce: number;
  } | null>(null);
  const comparatorRef = useRef<HTMLDivElement | null>(null);

  // Mode switcher: 2-school free comparator | 3-6 school Pro Multi-VS | Blind Guess Quiz
  const [stageMode, setStageMode] = useState<"single" | "multi" | "quiz">("single");
  const quizOpen = stageMode === "quiz";
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<"LEFT" | "RIGHT" | null>(null);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizBest, setQuizBest] = useState(0);
  const [quizPlayed, setQuizPlayed] = useState(0);
  const [quizCorrect, setQuizCorrect] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setShuffleSeed(1 + Math.floor(Math.random() * 99_999));
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("mode") === "multi") setStageMode("multi");
  }, []);

  // Directory filters (default to "mixed" so popular matchups rotate freshly on every visit!)
  const [sortMode, setSortMode] = useState<SortMode>("mixed");
  const [shuffleSeed, setShuffleSeed] = useState<number>(0);
  const [category, setCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [visibleCount, setVisibleCount] = useState<number>(16);

  useEffect(() => {
    if (!verifiedOnly) {
      setComparisons(initialSnapshot.comparisons);
      return;
    }
    let active = true;
    fetch("/api/crossadmit?verified=true")
      .then((r) => r.json())
      .then((json) => {
        if (active && json.success && Array.isArray(json.comparisons)) {
          setComparisons(json.comparisons);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [verifiedOnly, initialSnapshot.comparisons]);

  const uniBySlug = useMemo(
    () => new Map(universities.map((u) => [u.slug, u])),
    [universities]
  );

  // Pool for fun Random VS & Blind Guess Quiz (only real decisive comparisons with n >= 6 and non-50/50 tie)
  const quizPool = useMemo(() => {
    return comparisons.filter(
      (c) =>
        c.slug1 &&
        c.slug2 &&
        c.totalAdmitted >= 6 &&
        c.percentage1 !== 50 &&
        (c.isCurated || (c.percentage1 > 0 && c.percentage2 > 0))
    );
  }, [comparisons]);

  const activeQuiz = quizPool.length > 0 ? quizPool[quizIdx % quizPool.length] : null;

  const handleRandomVs = () => {
    const rawPool = quizPool.length > 0 ? quizPool : comparisons.filter((c) => c.slug1 && c.slug2);
    if (rawPool.length === 0) return;
    // Prefer high-sample exciting matchups (top 50 by sample size) and avoid repeating the current externalPair
    const hotPool = [...rawPool]
      .sort((a, b) => b.totalAdmitted - a.totalAdmitted)
      .slice(0, 50)
      .filter(
        (c) =>
          !externalPair ||
          !((c.slug1 === externalPair.left && c.slug2 === externalPair.right) ||
            (c.slug1 === externalPair.right && c.slug2 === externalPair.left))
      );
    const pool = hotPool.length > 0 ? hotPool : rawPool;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!pick.slug1 || !pick.slug2) return;
    setStageMode("single");
    setExternalPair({ left: pick.slug1, right: pick.slug2, nonce: Date.now() });
    comparatorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleLoadIntoComparator = (slug1?: string, slug2?: string) => {
    if (!slug1 || !slug2) return;
    setStageMode("single");
    setExternalPair({ left: slug1, right: slug2, nonce: Date.now() });
    comparatorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleQuizGuess = (side: "LEFT" | "RIGHT") => {
    if (!activeQuiz || quizPicked) return;
    setQuizPicked(side);
    const winner = activeQuiz.percentage1 >= activeQuiz.percentage2 ? "LEFT" : "RIGHT";
    const ok = side === winner;
    setQuizPlayed((p) => p + 1);
    if (ok) {
      setQuizCorrect((c) => c + 1);
      setQuizStreak((s) => {
        const next = s + 1;
        setQuizBest((b) => Math.max(b, next));
        return next;
      });
    } else {
      setQuizStreak(0);
    }
  };

  const handleNextQuiz = () => {
    if (quizPool.length <= 1) return;
    setQuizPicked(null);
    setQuizIdx((prev) => {
      const next = Math.floor(Math.random() * quizPool.length);
      return next === prev ? (prev + 1) % quizPool.length : next;
    });
  };

  // Filtered + Sorted Matchup List
  const filteredSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = comparisons.filter((c) => {
      if (!c.isCurated && (c.percentage1 === 100 || c.percentage2 === 100)) return false;
      if (category !== "all" && c.category !== category) return false;
      if (sortMode === "closest" && c.totalAdmitted < 4) return false;
      if (!q) return true;
      const u1 = c.slug1 ? uniBySlug.get(c.slug1) : undefined;
      const u2 = c.slug2 ? uniBySlug.get(c.slug2) : undefined;
      return (
        c.university1.toLowerCase().includes(q) ||
        c.university2.toLowerCase().includes(q) ||
        c.short1.toLowerCase().includes(q) ||
        c.short2.toLowerCase().includes(q) ||
        (u1?.name.en.toLowerCase().includes(q) ?? false) ||
        (u2?.name.en.toLowerCase().includes(q) ?? false) ||
        c.title.ko.toLowerCase().includes(q) ||
        c.title.en.toLowerCase().includes(q) ||
        c.tag.toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered];
    if (sortMode === "mixed") {
      sorted.sort((a, b) => {
        if (b.totalAdmitted !== a.totalAdmitted) return b.totalAdmitted - a.totalAdmitted;
        return (b.isCurated ? 1 : 0) - (a.isCurated ? 1 : 0);
      });
      if (shuffleSeed > 0 && sorted.length > 2) {
        const hotSlice = sorted.slice(0, 40).sort((a, b) => seededVsScore(shuffleSeed, a.id) - seededVsScore(shuffleSeed, b.id));
        return [...hotSlice, ...sorted.slice(40)];
      }
      return sorted;
    } else if (sortMode === "popular") {
      sorted.sort((a, b) => {
        if (b.totalAdmitted !== a.totalAdmitted) return b.totalAdmitted - a.totalAdmitted;
        return (b.isCurated ? 1 : 0) - (a.isCurated ? 1 : 0);
      });
    } else if (sortMode === "latest") {
      sorted.sort((a, b) => {
        const yDiff = (b.latestYear || 2024) - (a.latestYear || 2024);
        if (yDiff !== 0) return yDiff;
        const dA = a.latestDate || "";
        const dB = b.latestDate || "";
        if (dB !== dA) return dB.localeCompare(dA);
        return b.totalAdmitted - a.totalAdmitted;
      });
    } else if (sortMode === "closest") {
      sorted.sort((a, b) => {
        const diffA = Math.abs(a.percentage1 - 50);
        const diffB = Math.abs(b.percentage1 - 50);
        if (diffA !== diffB) return diffA - diffB;
        return b.totalAdmitted - a.totalAdmitted;
      });
    }
    return sorted;
  }, [comparisons, category, searchQuery, sortMode, shuffleSeed, uniBySlug]);

  const visibleItems = filteredSorted.slice(0, visibleCount);
  const catKeys = ["all", "medical", "global", "koreaStudy", "rival", "contract"] as const;

  const quizU1 = activeQuiz?.slug1 ? uniBySlug.get(activeQuiz.slug1) : undefined;
  const quizU2 = activeQuiz?.slug2 ? uniBySlug.get(activeQuiz.slug2) : undefined;
  const quizWinnerSide =
    activeQuiz && activeQuiz.percentage1 >= activeQuiz.percentage2 ? "LEFT" : "RIGHT";
  const quizIsCorrect = quizPicked !== null && quizPicked === quizWinnerSide;

  return (
    <main className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-8">
      {/* 1. Clean Dedicated VS Header + Interactive Fun Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-stone-200 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-stone-500">
            <span className="bg-[#18181B] text-[#FDE047] px-2 py-0.5 rounded">VS ARENA</span>
            <span className="tabular">
              {isKo
                ? `${universities.length.toLocaleString()}개 대학 · ${initialSnapshot.totalRawCount.toLocaleString()}건 실측 기반`
                : `${universities.length.toLocaleString()} Universities · ${initialSnapshot.totalRawCount.toLocaleString()} Real Records`}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111111]">
            {pickLang(lang, {
              ko: "대학 비교 (VS)",
              en: "University Head-to-Head (VS)",
              ja: "大学直接比較 (VS)",
              zh: "高校正面对比 (VS)",
              es: "Comparación de Universidades (VS)",
              fr: "Comparateur d'Universités (VS)",
              de: "Universitäten im Vergleich (VS)",
              pt: "Comparação de Universidades (VS)",
              vi: "So sánh Đại học (VS)",
            })}
          </h1>
          <p className="text-xs sm:text-sm font-medium text-stone-500">
            {pickLang(lang, {
              ko: "두 대학 선택 → 실제 최종 등록 비율 바로 비교.",
              en: "Pick two schools → see real cross-admit splits.",
              ja: "2校を選択 → 実際のW合格進学率をすぐ比較。",
              zh: "任选两所大学 → 立即查看真实双录取选择比例。",
              es: "Elige dos universidades → mira la división real de matriculación.",
              fr: "Choisissez deux écoles → voyez le vrai taux de choix.",
              de: "Zwei Unis wählen → echte Cross-Admit-Quoten sehen.",
              pt: "Escolha duas universidades → veja a divisão real.",
            })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setStageMode(stageMode === "multi" ? "single" : "multi")}
            className={`nb-btn px-3.5 py-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${
              stageMode === "multi"
                ? "bg-[#18181B] text-[#FDE047]"
                : "bg-[#A3E635] text-[#111111] hover:bg-[#bef264]"
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>
              {stageMode === "multi"
                ? pickLang(lang, {
                    ko: "1:1 무료 비교로 돌아가기",
                    en: "Back to Free 1v1",
                    ja: "無料1対1比較へ戻る",
                    zh: "返回免费1对1对比",
                    es: "Volver a 1v1 gratis",
                    fr: "Retour 1v1 gratuit",
                    de: "Zurück zu 1v1",
                    pt: "Voltar ao 1v1 grátis",
                  })
                : pickLang(lang, {
                    ko: "3~6개 대학 동시 비교 (Pro)",
                    en: "Compare 3–6 Schools (Pro)",
                    ja: "3〜6校同時比較 (Pro)",
                    zh: "3–6校同时对比 (Pro)",
                    es: "Comparar 3–6 Unis (Pro)",
                    fr: "Comparer 3–6 Écoles (Pro)",
                    de: "3–6 Unis vergleichen (Pro)",
                    pt: "Comparar 3–6 Unis (Pro)",
                  })}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setStageMode("single");
              handleRandomVs();
            }}
            className="nb-btn bg-white hover:bg-[#FEF9C3] text-[#111111] px-3.5 py-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>
              {pickLang(lang, {
                ko: "랜덤 VS 뽑기",
                en: "Random Matchup",
                ja: "ランダムVS",
                zh: "随机对决",
                es: "VS Aleatorio",
                fr: "VS Aléatoire",
                de: "Zufalls-VS",
                pt: "VS Aleatório",
              })}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setStageMode((prev) => (prev === "quiz" ? "single" : "quiz"));
              setQuizPicked(null);
            }}
            className={`nb-btn px-3.5 py-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${
              quizOpen
                ? "bg-[#18181B] text-[#FDE047]"
                : "bg-[#FDE047] text-[#111111] hover:bg-[#FACC15]"
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>
              {quizOpen
                ? pickLang(lang, {
                    ko: "비교 모드로 돌아가기",
                    en: "Back to Comparator",
                    ja: "比較モードへ戻る",
                    zh: "返回对比模式",
                  })
                : pickLang(lang, {
                    ko: "블라인드 비율 맞추기",
                    en: "Blind Guess Quiz",
                    ja: "進学率当てクイズ",
                    zh: "盲猜胜率挑战",
                    es: "Quiz a Ciegas",
                    fr: "Quiz Aveugle",
                    de: "Blind-Quiz",
                    pt: "Quiz às Cegas",
                  })}
            </span>
          </button>
        </div>
      </div>

      {/* Special Categories Quick Bar (Law, MBA, Med/MD, Dent/DDS, Pharm, Oriental, Vet, PhD) */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white border-2 border-[#18181B] rounded-xl px-3.5 py-2.5 shadow-[3px_3px_0px_#18181B]">
        <span className="text-[11px] font-black uppercase tracking-wider text-stone-500 pr-2 mr-0.5 border-r border-stone-200">
          {pickLang(lang, {
            ko: "특별 카테고리",
            en: "Pro & Grad Tracks",
            zh: "专业学院",
            ja: "専門大学院",
            es: "Posgrado",
            pt: "Pós & Prof.",
          })}
        </span>
        {SPECIAL_TRACKS.map((tr) => (
          <Link
            key={tr.key}
            href={`/raw?track=${tr.key}&region=ALL`}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-black transition border ${tr.accentBg} ${tr.accentText} ${tr.accentBorder} hover:border-[#18181B] hover:bg-[#FEF9C3] hover:text-[#111111]`}
            title={pickLang(lang, tr.description)}
          >
            <span>{tr.icon}</span>
            <span>{pickLang(lang, tr.label)}</span>
          </Link>
        ))}
      </div>

      {/* 2. Core Stage: Either Clean Focused VS Comparator OR Interactive Blind Guess Quiz */}
      <div ref={comparatorRef} className="scroll-mt-24">
        {quizOpen && activeQuiz ? (
          <section className="nb-box bg-white overflow-hidden">
            {/* Quiz Header Bar */}
            <div className="px-5 py-3.5 bg-[#FAFAF9] border-b border-stone-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-[#111111] border-b-2 border-[#FDE047] pb-0.5">
                  {isKo ? "블라인드 비율 예측 퀴즈" : "BLIND PREFERENCE QUIZ"}
                </span>
                <span className="text-xs font-semibold text-stone-500">
                  {isKo
                    ? "동시 합격자들은 어느 대학을 더 많이 선택했을까요?"
                    : "Which university did more dual-admitted students choose?"}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs font-black tabular">
                <span className="px-2.5 py-1 rounded-md bg-stone-100 text-[#111111]">
                  {isKo ? `연속 정답 ${quizStreak}` : `Streak ${quizStreak}`}
                </span>
                {quizPlayed > 0 && (
                  <span className="text-stone-500">
                    {isKo
                      ? `정답률 ${Math.round((quizCorrect / quizPlayed) * 100)}% (최고 ${quizBest})`
                      : `${Math.round((quizCorrect / quizPlayed) * 100)}% (Best ${quizBest})`}
                  </span>
                )}
              </div>
            </div>

            {/* Quiz Arena */}
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-stone-500">
                <span className="bg-stone-100 text-stone-700 px-2.5 py-0.5 rounded-md">
                  {activeQuiz.tag}
                </span>
                <span className="tabular">
                  {isKo
                    ? `실측 동시합격 표본 n=${activeQuiz.totalAdmitted.toLocaleString()}`
                    : `Sample n=${activeQuiz.totalAdmitted.toLocaleString()}`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 relative">
                {/* LEFT OPTION */}
                <button
                  type="button"
                  disabled={quizPicked !== null}
                  onClick={() => handleQuizGuess("LEFT")}
                  className={`rounded-2xl border-2 p-6 text-left transition flex flex-col items-center text-center gap-3 cursor-pointer ${
                    quizPicked === null
                      ? "border-stone-200 hover:border-[#18181B] hover:bg-[#FAFAF9] hover:-translate-y-0.5 hover:shadow-[0_4px_0_#18181B]"
                      : quizWinnerSide === "LEFT"
                      ? "border-[#18181B] bg-[#FEF9C3]/40"
                      : "border-stone-200 bg-stone-50 opacity-80"
                  }`}
                >
                  <UniversityEmblem
                    shortName={formatShortLabel(activeQuiz.short1, lang)}
                    color={quizU1?.color || "#18181B"}
                    logoUrl={quizU1?.logoUrl}
                    size="lg"
                  />
                  <div>
                    <div className="text-lg font-black text-[#111111]">
                      {quizU1
                        ? formatUniversityName(quizU1.name, lang, quizU1.countryCode)
                        : activeQuiz.university1}
                    </div>
                    {quizU1?.city && (
                      <div className="text-xs font-medium text-stone-400 mt-0.5">
                        {quizU1.city}, {quizU1.country}
                      </div>
                    )}
                  </div>
                  {quizPicked !== null ? (
                    <div className="mt-1">
                      <div className="text-3xl font-black tabular text-[#111111]">
                        {activeQuiz.percentage1.toFixed(1)}%
                      </div>
                      <div className="text-xs font-bold text-stone-500 tabular">
                        {activeQuiz.choseUniversity1.toLocaleString()}
                        {isKo ? "명 선택" : " chose"}
                      </div>
                    </div>
                  ) : (
                    <span className="mt-2 px-4 py-1.5 rounded-lg bg-[#18181B] text-[#FDE047] text-xs font-black">
                      {isKo ? "여기를 더 많이 선택" : "Pick this school"}
                    </span>
                  )}
                </button>

                {/* RIGHT OPTION */}
                <button
                  type="button"
                  disabled={quizPicked !== null}
                  onClick={() => handleQuizGuess("RIGHT")}
                  className={`rounded-2xl border-2 p-6 text-left transition flex flex-col items-center text-center gap-3 cursor-pointer ${
                    quizPicked === null
                      ? "border-stone-200 hover:border-[#18181B] hover:bg-[#FAFAF9] hover:-translate-y-0.5 hover:shadow-[0_4px_0_#18181B]"
                      : quizWinnerSide === "RIGHT"
                      ? "border-[#18181B] bg-[#FEF9C3]/40"
                      : "border-stone-200 bg-stone-50 opacity-80"
                  }`}
                >
                  <UniversityEmblem
                    shortName={formatShortLabel(activeQuiz.short2, lang)}
                    color={quizU2?.color || "#334155"}
                    logoUrl={quizU2?.logoUrl}
                    size="lg"
                  />
                  <div>
                    <div className="text-lg font-black text-[#111111]">
                      {quizU2
                        ? formatUniversityName(quizU2.name, lang, quizU2.countryCode)
                        : activeQuiz.university2}
                    </div>
                    {quizU2?.city && (
                      <div className="text-xs font-medium text-stone-400 mt-0.5">
                        {quizU2.city}, {quizU2.country}
                      </div>
                    )}
                  </div>
                  {quizPicked !== null ? (
                    <div className="mt-1">
                      <div className="text-3xl font-black tabular text-[#111111]">
                        {activeQuiz.percentage2.toFixed(1)}%
                      </div>
                      <div className="text-xs font-bold text-stone-500 tabular">
                        {activeQuiz.choseUniversity2.toLocaleString()}
                        {isKo ? "명 선택" : " chose"}
                      </div>
                    </div>
                  ) : (
                    <span className="mt-2 px-4 py-1.5 rounded-lg bg-[#18181B] text-[#FDE047] text-xs font-black">
                      {isKo ? "여기를 더 많이 선택" : "Pick this school"}
                    </span>
                  )}
                </button>
              </div>

              {/* Result Reveal Bar */}
              {quizPicked !== null && (
                <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    {quizIsCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    )}
                    <div className="text-sm font-black text-[#111111]">
                      {quizIsCorrect
                        ? isKo
                          ? `정답입니다! 실제 비율은 ${activeQuiz.percentage1.toFixed(1)}% vs ${activeQuiz.percentage2.toFixed(1)}% 입니다.`
                          : `Spot on! Actual split: ${activeQuiz.percentage1.toFixed(1)}% vs ${activeQuiz.percentage2.toFixed(1)}%.`
                        : isKo
                        ? `아쉬워요! 실제 비율은 ${activeQuiz.percentage1.toFixed(1)}% vs ${activeQuiz.percentage2.toFixed(1)}% 입니다.`
                        : `Close! Actual split: ${activeQuiz.percentage1.toFixed(1)}% vs ${activeQuiz.percentage2.toFixed(1)}%.`}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {activeQuiz.slug1 && activeQuiz.slug2 && (
                      <Link
                        href={`/vs/${activeQuiz.slug1}-vs-${activeQuiz.slug2}`}
                        className="nb-btn bg-white px-3 py-1.5 text-xs font-black"
                      >
                        {isKo ? "실제 데이터 보기" : "View Details"}
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleNextQuiz}
                      className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{isKo ? "다음 대결" : "Next Matchup"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        ) : stageMode === "multi" ? (
          <MultiSchoolVsMatrix universities={universities} />
        ) : (
          <div className="space-y-3">
            <InteractiveVsHero universities={universities} externalPair={externalPair} />
            <div className="rounded-2xl border-2 border-[#18181B] bg-gradient-to-r from-[#18181B] via-stone-900 to-[#18181B] text-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="rounded bg-[#FDE047] text-[#111111] px-2 py-0.5 text-[10px] font-black shrink-0">
                  PRO · 3~6 VS
                </span>
                <span className="text-xs sm:text-sm font-black">
                  {isKo
                    ? "2개 비교는 무료 · 수시 6장·복수합격 3~6개 대학을 한 번에 N×N 승률 매트릭스로 비교해 보세요"
                    : "2-school VS is free · Compare 3 to 6 admitted schools at once in an N×N Cross-Admit Matrix"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setStageMode("multi")}
                className="nb-btn bg-[#A3E635] hover:bg-[#bef264] text-[#111111] px-4 py-2 text-xs font-black inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>{isKo ? "+ 3~6개 대학 비교 열기" : "+ Compare 3–6 Schools"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. Dedicated VS Matchup Explorer: Popular / Latest / Closest Filters */}
      <section className="space-y-5 pt-2">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-stone-200 pb-4">
          {/* Primary Sort Switcher: 인기 랜덤 / 인기순 / 최신순 / 박빙순 */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (sortMode === "mixed") {
                  setShuffleSeed((s) => s + 1 + Math.floor(Math.random() * 9999));
                } else {
                  setSortMode("mixed");
                }
                setVisibleCount(16);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-black inline-flex items-center gap-1.5 border-2 transition cursor-pointer ${
                sortMode === "mixed"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-200 hover:border-[#18181B]"
              }`}
              title={isKo ? "다시 누르면 인기 VS 순서가 새로 섞입니다" : "Click again to re-shuffle popular matchups"}
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>
                {pickLang(lang, {
                  ko: "인기 랜덤",
                  en: "Hot Mix",
                  ja: "人気ランダム",
                  zh: "热门随机",
                  es: "Mix Popular",
                  fr: "Mix Populaire",
                  de: "Top-Mix",
                  pt: "Mix Popular",
                })}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSortMode("popular");
                setVisibleCount(16);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-black inline-flex items-center gap-1.5 border-2 transition cursor-pointer ${
                sortMode === "popular"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-200 hover:border-[#18181B]"
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>
                {pickLang(lang, {
                  ko: "인기 VS (표본순)",
                  en: "Popular",
                  ja: "人気順",
                  zh: "热门对比",
                  es: "Populares",
                  fr: "Populaires",
                  de: "Beliebt",
                  pt: "Populares",
                })}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSortMode("latest");
                setVisibleCount(16);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-black inline-flex items-center gap-1.5 border-2 transition cursor-pointer ${
                sortMode === "latest"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-200 hover:border-[#18181B]"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {pickLang(lang, {
                  ko: "최신 VS (최근 기록)",
                  en: "Latest",
                  ja: "新着順",
                  zh: "最新记录",
                  es: "Recientes",
                  fr: "Récents",
                  de: "Neueste",
                  pt: "Recentes",
                })}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSortMode("closest");
                setVisibleCount(16);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-black inline-flex items-center gap-1.5 border-2 transition cursor-pointer ${
                sortMode === "closest"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-200 hover:border-[#18181B]"
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>
                {pickLang(lang, {
                  ko: "박빙 VS (접전순)",
                  en: "Closest Split",
                  ja: "接戦順",
                  zh: "最胶着对决",
                  es: "Más Reñidos",
                  fr: "Plus Serrés",
                  de: "Knappste",
                  pt: "Mais Acirrados",
                })}
              </span>
            </button>
          </div>

          {/* Search + Verified Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(16);
                }}
                placeholder={t.searchPlaceholder}
                className="w-full rounded-lg border-2 border-stone-300 focus:border-[#18181B] bg-white pl-8 pr-3 py-1.5 text-xs font-bold focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={toggleVerifiedOnly}
              className={`rounded-lg border-2 px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer transition ${
                verifiedOnly
                  ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-200 hover:border-[#18181B]"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{verifiedOnly ? t.home.verifiedOnlyBtn : t.home.allSamplesBtn}</span>
            </button>
          </div>
        </div>

        {/* Category Pills + Match Count */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {catKeys.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setCategory(key);
                  setVisibleCount(16);
                }}
                className={`rounded-lg border px-3 py-1 text-xs font-black cursor-pointer transition ${
                  category === key
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-white text-stone-600 border-stone-200 hover:border-[#18181B] hover:text-[#111111]"
                }`}
              >
                {t.cats[key]}
              </button>
            ))}
          </div>
          <span className="text-xs font-bold text-stone-400 tabular">
            {isKo
              ? `총 ${filteredSorted.length.toLocaleString()}개 매치업`
              : `${filteredSorted.length.toLocaleString()} matchups`}
          </span>
        </div>

        {/* Clean 2-Column VS Grid */}
        {visibleItems.length === 0 ? (
          <div className="nb-box bg-white p-10 text-center space-y-2">
            <p className="text-sm font-black text-[#111111]">
              {isKo ? "조건에 맞는 VS 대결이 없습니다." : "No matchups found for this filter."}
            </p>
            <p className="text-xs font-medium text-stone-500">
              {isKo
                ? "위 비교기에서 원하는 두 대학을 직접 선택해 즉시 통계를 확인해 보세요."
                : "Use the comparator above to compare any two universities directly."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleItems.map((c) => {
              const u1 = c.slug1 ? uniBySlug.get(c.slug1) : undefined;
              const u2 = c.slug2 ? uniBySlug.get(c.slug2) : undefined;
              const targetHref =
                c.slug1 && c.slug2 ? `/vs/${c.slug1}-vs-${c.slug2}` : `/crossadmit/${c.id}`;
              const isClose = Math.abs(c.percentage1 - 50) <= 10;
              const short1Display =
                u1 && (lang === "zh" || lang === "ja")
                  ? formatUniversityName(u1.name, lang, u1.countryCode)
                  : formatShortLabel(c.short1, lang);
              const short2Display =
                u2 && (lang === "zh" || lang === "ja")
                  ? formatUniversityName(u2.name, lang, u2.countryCode)
                  : formatShortLabel(c.short2, lang);

              return (
                <article
                  key={c.id}
                  onClick={() => router.push(targetHref)}
                  className="bg-white border-2 border-stone-200 hover:border-[#18181B] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 transition cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold bg-stone-100 text-stone-700 rounded-md px-2 py-0.5">
                          {localizeMatchupTag(c.tag, lang)}
                        </span>
                        {isClose && (
                          <span className="font-black bg-[#FEF9C3] text-[#111111] border border-[#FDE047] rounded-md px-2 py-0.5">
                            {isKo ? "박빙" : "Close"}
                          </span>
                        )}
                        {c.latestYear && c.latestYear >= 2025 && (
                          <span className="font-bold text-stone-500 tabular">
                            {c.latestYear}
                          </span>
                        )}
                      </div>
                      <span className="font-bold text-stone-500 tabular">
                        {t.home.samplePrefix} n={c.totalAdmitted.toLocaleString()}
                      </span>
                    </div>

                    <Link
                      href={targetHref}
                      prefetch={false}
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-3 group"
                    >
                      <UniversityEmblem
                        shortName={formatShortLabel(c.short1, lang)}
                        color={u1?.color || "#1D4ED8"}
                        logoUrl={u1?.logoUrl}
                        size="sm"
                      />
                      <span className="text-[11px] font-black bg-[#18181B] text-[#FDE047] rounded-full w-7 h-7 flex items-center justify-center shrink-0">
                        VS
                      </span>
                      <UniversityEmblem
                        shortName={formatShortLabel(c.short2, lang)}
                        color={u2?.color || "#0F766E"}
                        logoUrl={u2?.logoUrl}
                        size="sm"
                      />
                      <h3 className="text-sm sm:text-base font-black leading-snug ml-1 line-clamp-2 group-hover:underline text-[#111111]">
                        {u1 && u2
                          ? `${formatUniversityName(u1.name, lang, u1.countryCode)} vs ${formatUniversityName(u2.name, lang, u2.countryCode)}`
                          : pickText(c.title, lang)}
                      </h3>
                    </Link>
                  </div>

                  {/* Clean Percentage Split Bar */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-black tabular">
                      <span className="text-[#111111]">
                        {short1Display} {c.percentage1.toFixed(1)}%
                      </span>
                      <span className="text-stone-600">
                        {short2Display} {c.percentage2.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-stone-200 overflow-hidden flex">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${c.percentage1}%`,
                          backgroundColor: c.color1 || "#18181B",
                        }}
                      />
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${c.percentage2}%`,
                          backgroundColor: c.color2 || "#FDE047",
                        }}
                      />
                    </div>

                    {/* Footer actions: Compare in hero OR Open detail page */}
                    <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2 text-xs">
                      {c.slug1 && c.slug2 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleLoadIntoComparator(c.slug1, c.slug2);
                          }}
                          className="font-bold text-stone-500 hover:text-[#111111] inline-flex items-center gap-1 cursor-pointer transition px-1.5 py-1 -ml-1.5 rounded-md hover:bg-stone-100"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                          <span>{isKo ? "위에서 바로 비교" : "Compare above"}</span>
                        </button>
                      ) : (
                        <span />
                      )}
                      <Link
                        href={targetHref}
                        prefetch={false}
                        onClick={(e) => e.stopPropagation()}
                        className="font-black text-[#111111] hover:bg-[#FEF9C3] border border-transparent hover:border-[#18181B] rounded-lg px-2.5 py-1 inline-flex items-center gap-1 transition"
                      >
                        <span>{isKo ? "상세 통계" : "Full stats"}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {filteredSorted.length > visibleCount && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + 16)}
              className="nb-btn bg-white hover:bg-[#FEF9C3] px-6 py-2.5 text-xs font-black cursor-pointer"
            >
              {isKo
                ? `더 많은 VS 대결 보기 (${visibleCount} / ${filteredSorted.length})`
                : `Load more matchups (${visibleCount} / ${filteredSorted.length})`}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
