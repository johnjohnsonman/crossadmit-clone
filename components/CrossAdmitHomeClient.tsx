"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Map as MapIcon,
  ArrowRight,
  Building2,
  Award,
  Trophy,
  ShieldCheck,
  Target,
  Play,
  GraduationCap,
  ShoppingBag,
  Shuffle,
} from "lucide-react";
import { useApp } from "./AppContext";
import { usePageEffectiveLang } from "./usePageEffectiveLang";
import {
  I18N,
  pickText,
  formatUniversityName,
  formatShortLabel,
  getDefaultRegionForLang,
  isSupportedLang,
} from "@/lib/i18n";
import { pickLang, REGION_LABELS, SITE_COPY, localizeMatchupTag } from "@/lib/siteTranslations";
import { SPECIAL_TRACKS } from "@/lib/specialTracks";
import InteractiveVsHero from "./InteractiveVsHero";
import { FeaturedDbShelf } from "./FeaturedDbCarousels";
import UniversityEmblem from "./UniversityEmblem";
import type { ComputedComparison } from "@/lib/dataStore";
import type { HomeFeaturedVideo, HomeSsrSnapshot, PickerUniversity } from "@/lib/homeSnapshot";
import type { Lang, WorldRegion } from "@/lib/types";
import type { LiveWireRecord } from "@/app/api/livewire/route";
import type { HomeRegion } from "@/app/api/geo/route";

const HOME_REGIONS: Array<{
  id: HomeRegion;
  flag: string;
  labelKo: string;
  labelEn: string;
}> = [
  { id: "US", flag: "🇺🇸", labelKo: "미국", labelEn: "USA" },
  { id: "JP", flag: "🇯🇵", labelKo: "일본", labelEn: "Japan" },
  { id: "KR", flag: "🇰🇷", labelKo: "한국", labelEn: "Korea" },
  { id: "CA", flag: "🇨🇦", labelKo: "캐나다", labelEn: "Canada" },
  { id: "EU", flag: "🇪🇺", labelKo: "유럽", labelEn: "Europe" },
  { id: "CN", flag: "🇨🇳", labelKo: "중국", labelEn: "China" },
  { id: "IN", flag: "🇮🇳", labelKo: "인도", labelEn: "India" },
  { id: "LATAM", flag: "🌎", labelKo: "남미", labelEn: "LatAm" },
  { id: "ASIA", flag: "🌏", labelKo: "아태", labelEn: "APAC" },
  { id: "MEA", flag: "🌍", labelKo: "중동·아프리카", labelEn: "MENA" },
  { id: "ALL", flag: "🌐", labelKo: "글로벌 전체", labelEn: "Global" },
];

const VALID_HOME_REGIONS = new Set<string>([...HOME_REGIONS.map((r) => r.id), "UK"]);
const VIRTUAL_TRACK_SLUGS = new Set([
  "med",
  "dent",
  "pharm",
  "oriental",
  "vet",
  "law",
  "mba",
  "medgrad",
  "dentgrad",
]);

function regionMatches(uniRegion: WorldRegion | undefined, selected: HomeRegion): boolean {
  if (selected === "ALL") return true;
  if (!uniRegion) return false;
  if (selected === "US") return uniRegion === "US";
  if (selected === "CA") return uniRegion === "CA";
  if (selected === "EU") return uniRegion === "EU" || uniRegion === "UK";
  if (selected === "ASIA") return uniRegion === "ASIA" || uniRegion === "AU";
  return uniRegion === selected;
}

type CompactUniversity = PickerUniversity;

export default function CrossAdmitHomeClient({
  initialSnapshot,
  ssrLang,
}: {
  initialSnapshot?: HomeSsrSnapshot;
  ssrLang?: Lang;
}) {
  const { langChangeNonce, verifiedOnly, toggleVerifiedOnly } = useApp();
  const lang = usePageEffectiveLang(ssrLang);
  const t = I18N[lang] || I18N.en;
  const [comparisons, setComparisons] = useState<ComputedComparison[]>(
    () => initialSnapshot?.comparisons || []
  );
  const [universities, setUniversities] = useState<CompactUniversity[]>(
    () => initialSnapshot?.universities || []
  );
  const [allRawRecords, setAllRawRecords] = useState<LiveWireRecord[]>(
    () => initialSnapshot?.featuredRecords || []
  );
  const [featuredVideos] = useState<HomeFeaturedVideo[]>(
    () => initialSnapshot?.featuredVideos || []
  );
  const [totalVideoCount] = useState<number>(
    () => initialSnapshot?.totalVideoCount || 4597
  );
  const [videoSchoolCount] = useState<number>(
    () => initialSnapshot?.videoSchoolCount || 762
  );
  const [totalRawCount, setTotalRawCount] = useState<number>(
    () => initialSnapshot?.totalRawCount || 22784
  );
  const [category, setCategory] = useState<string>("all");
  const [loading, setLoading] = useState<boolean>(() => !initialSnapshot);
  const [selectedRegion, setSelectedRegion] = useState<HomeRegion>(() =>
    getDefaultRegionForLang(lang)
  );
  const [autoGeoCountry, setAutoGeoCountry] = useState<string | null>(null);
  const explicitRegionLockRef = useRef<boolean>(false);
  const prevLangRef = useRef(lang);

  // Hydration-safe per-visit shuffle seed for the 6 Popular VS cards
  const [vsShuffleSeed, setVsShuffleSeed] = useState<number>(0);

  // Initialize Region on mount: explicit ?region= > ?lang= (parsed directly to avoid stale closure) > saved language/region > Geo IP
  useEffect(() => {
    if (typeof window === "undefined") return;
    setVsShuffleSeed(1 + Math.floor(Math.random() * 99_999));
    const params = new URLSearchParams(window.location.search);
    const paramReg = (params.get("region") || "").toUpperCase();
    if (VALID_HOME_REGIONS.has(paramReg)) {
      explicitRegionLockRef.current = true;
      setSelectedRegion(paramReg as HomeRegion);
      return;
    }
    const urlLang = params.get("lang");
    if (isSupportedLang(urlLang)) {
      const targetReg = getDefaultRegionForLang(urlLang);
      setSelectedRegion(targetReg);
      window.localStorage.setItem("crossadmit_home_region_v2", targetReg);
      return;
    }
    const savedLang = window.localStorage.getItem("crossadmit_lang");
    const savedReg = window.localStorage.getItem("crossadmit_home_region_v2");
    if (savedReg && VALID_HOME_REGIONS.has(savedReg)) {
      setSelectedRegion(savedReg as HomeRegion);
      return;
    }
    const effectiveLang = isSupportedLang(savedLang) ? savedLang : lang;
    const langDefault = getDefaultRegionForLang(effectiveLang);
    setSelectedRegion(langDefault);
    if (effectiveLang === "en") {
      fetch("/api/geo")
        .then((r) => r.json())
        .then((geo) => {
          const reg = geo?.region as HomeRegion | undefined;
          const cc = geo?.countryCode as string | null;
          if (cc) setAutoGeoCountry(cc);
          if (reg && VALID_HOME_REGIONS.has(reg) && reg !== "ALL" && reg !== "KR" && !explicitRegionLockRef.current) {
            setSelectedRegion(reg);
          }
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Immediately sync region whenever language hydrates (?lang=ja / localStorage) OR user switches language in Navbar!
  useEffect(() => {
    const langChanged = lang !== prevLangRef.current;
    prevLangRef.current = lang;
    const nextReg = getDefaultRegionForLang(lang);
    if (langChangeNonce > 0) {
      // Explicit Navbar switch ALWAYS overrides any previous ?region= lock
      explicitRegionLockRef.current = false;
      setSelectedRegion(nextReg);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("crossadmit_home_region_v2", nextReg);
        const url = new URL(window.location.href);
        url.searchParams.set("region", nextReg);
        window.history.replaceState({}, "", url.toString());
      }
      return;
    }
    // Hydration sync (ONLY when AppProvider actually transitions lang, e.g. "ko" -> "ja" via ?lang=ja or localStorage)
    if (langChanged && !explicitRegionLockRef.current) {
      setSelectedRegion(nextReg);
    }
  }, [lang, langChangeNonce]);

  const handleSelectRegion = (reg: HomeRegion) => {
    explicitRegionLockRef.current = true;
    setSelectedRegion(reg);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("crossadmit_home_region_v2", reg);
      const url = new URL(window.location.href);
      if (reg === "ALL") url.searchParams.delete("region");
      else url.searchParams.set("region", reg);
      window.history.replaceState({}, "", url.toString());
    }
  };

  // Lazily hydrate full 5,353 university autocomplete picker after fast lean SSR paint
  useEffect(() => {
    if (universities.length >= 400) return;
    let active = true;
    fetch("/api/universities?mode=picker&includeTracks=true")
      .then((r) => r.json())
      .then((j) => {
        if (active && j?.success && Array.isArray(j.universities) && j.universities.length > universities.length) {
          setUniversities(j.universities);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [universities.length]);

  useEffect(() => {
    if (initialSnapshot && !verifiedOnly) {
      setComparisons(initialSnapshot.comparisons);
      setLoading(false);
      return;
    }

    let active = true;
    const load = async () => {
      try {
        if (initialSnapshot && verifiedOnly) {
          const caRes = await fetch("/api/crossadmit?verified=true");
          const caJson = await caRes.json();
          if (!active) return;
          if (caJson.success) setComparisons(caJson.comparisons || []);
          return;
        }
        const [caRes, uniRes, rawRes] = await Promise.all([
          fetch(`/api/crossadmit?verified=${verifiedOnly ? "true" : "false"}`),
          fetch("/api/universities?mode=picker&includeTracks=true"),
          fetch("/api/livewire?mode=featured"),
        ]);
        const caJson = await caRes.json();
        const uniJson = await uniRes.json();
        const rawJson = await rawRes.json();
        if (!active) return;
        if (caJson.success) setComparisons(caJson.comparisons || []);
        if (uniJson.success) setUniversities(uniJson.universities || []);
        if (rawJson.success) {
          const allRecs: LiveWireRecord[] = rawJson.records || [];
          setAllRawRecords(allRecs);
          setTotalRawCount(rawJson.summary?.total || rawJson.stats?.ALL || allRecs.length || 16464);
        }
      } catch (err) {
        console.error("[Home] Load error:", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [verifiedOnly, initialSnapshot]);

  const uniBySlug = useMemo(
    () => new Map(universities.map((u) => [u.slug, u])),
    [universities]
  );

  // Scope featured records to selected Region (graceful global fallback)
  const regionRecords = useMemo(() => {
    if (selectedRegion === "ALL") return allRawRecords;
    const matched = allRawRecords.filter(
      (r) =>
        regionMatches(r.registeredRegion, selectedRegion) ||
        r.alsoAdmitted.some((a) => regionMatches(a.region, selectedRegion))
    );
    return matched.length >= 3 ? matched : allRawRecords;
  }, [allRawRecords, selectedRegion]);

  // Scope VS comparisons to selected Region (pure regional matchups when >= 4 exist, no unrelated KR clutter!)
  const regionComparisons = useMemo(() => {
    if (selectedRegion === "ALL") return comparisons;
    const inRegion: ComputedComparison[] = [];
    const rest: ComputedComparison[] = [];
    for (const c of comparisons) {
      const r1 = c.slug1 ? uniBySlug.get(c.slug1)?.region : undefined;
      const r2 = c.slug2 ? uniBySlug.get(c.slug2)?.region : undefined;
      if (regionMatches(r1, selectedRegion) || regionMatches(r2, selectedRegion)) {
        inRegion.push(c);
      } else {
        rest.push(c);
      }
    }
    if (inRegion.length >= 4) return inRegion;
    return inRegion.length >= 1 ? [...inRegion, ...rest] : comparisons;
  }, [comparisons, selectedRegion, uniBySlug]);

  const visibleComparisons = useMemo(() => {
    const filtered = regionComparisons.filter((c) => {
      if (!c.isCurated && (c.percentage1 === 100 || c.percentage2 === 100)) return false;
      if (category !== "all" && c.category !== category) return false;
      return true;
    });
    if (vsShuffleSeed <= 0 || filtered.length <= 6) {
      return filtered.slice(0, 6);
    }
    // Mix among the top 24 high-sample popular matchups so every visit surfaces fresh engaging VS cards
    const topPool = filtered.slice(0, 24);
    const score = (id: string) => {
      let h = vsShuffleSeed * 2654435761;
      for (let i = 0; i < id.length; i++) {
        h = Math.imul(h ^ id.charCodeAt(i), 1597334677);
      }
      return (h >>> 0);
    };
    return [...topPool].sort((a, b) => score(a.id) - score(b.id)).slice(0, 6);
  }, [regionComparisons, category, vsShuffleSeed]);

  // Top 6 Ranked Universities for the selected Region
  const topRankedUniversities = useMemo(() => {
    const realUnis = universities.filter((u) => !VIRTUAL_TRACK_SLUGS.has(u.slug));
    const filtered =
      selectedRegion === "ALL"
        ? realUnis
        : realUnis.filter((u) => regionMatches(u.region, selectedRegion));
    const pool = filtered.length >= 4 ? filtered : realUnis;
    return [...pool].sort((a, b) => (b.yieldRate || 0) - (a.yieldRate || 0)).slice(0, 6);
  }, [universities, selectedRegion]);

  // Top 3 YouTube Campus Videos for the selected Region
  const regionVideos = useMemo(() => {
    if (featuredVideos.length === 0) return [];
    if (selectedRegion === "ALL") return featuredVideos.slice(0, 3);
    const matched = featuredVideos.filter((v) => regionMatches(v.univRegion, selectedRegion));
    return (matched.length >= 3 ? matched : [...matched, ...featuredVideos]).slice(0, 3);
  }, [featuredVideos, selectedRegion]);

  const catKeys = ["all", "medical", "global", "koreaStudy", "rival", "contract"] as const;
  const activeRegionMeta = HOME_REGIONS.find((r) => r.id === selectedRegion) || HOME_REGIONS[0];
  const realSchoolCount = Math.max(5353, universities.length - 5);

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 py-3.5 sm:py-8 space-y-8 sm:space-y-14">
      {/* 0. CLEAN WRAPPED REGION BAR + SPECIAL PROFESSIONAL TRACKS (Zero Horizontal Scroll) */}
      <section aria-label="Region and special track selector" className="space-y-2">
        <div className="bg-white border-2 border-[#18181B] rounded-xl px-2.5 sm:px-3.5 py-2 sm:py-2.5 shadow-[3px_3px_0px_0px_#18181B] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
              <span className="hidden sm:inline text-[11px] font-black uppercase tracking-wider text-stone-500 pr-2 mr-0.5 border-r border-stone-200">
                {pickLang(lang, SITE_COPY.regionPrefix)}
              </span>
              {HOME_REGIONS.map((r) => {
                const active = selectedRegion === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleSelectRegion(r.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 sm:px-2.5 py-1 text-[11.5px] sm:text-xs font-black transition cursor-pointer border ${
                      active
                        ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                        : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-[#FEF9C3] hover:text-[#111111]"
                    }`}
                  >
                    <span>{r.flag}</span>
                    <span>{pickLang(lang, REGION_LABELS[r.id])}</span>
                  </button>
                );
              })}
            </div>
            {autoGeoCountry && (
              <span className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 text-stone-500 font-black text-[10px] shrink-0">
                <span>{activeRegionMeta.flag}</span>
                <span>GEO:{autoGeoCountry}</span>
              </span>
            )}
          </div>

          <div className="pt-1.5 sm:pt-2 border-t border-stone-200/80 flex flex-wrap items-center gap-1 sm:gap-1.5">
            <span className="hidden sm:inline text-[11px] font-black uppercase tracking-wider text-stone-500 pr-2 mr-0.5 border-r border-stone-200">
              {pickLang(lang, {
                ko: "특별 트랙",
                en: "Pro & Grad",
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
                className={`inline-flex items-center gap-1 rounded-lg px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-black transition border ${tr.accentBg} ${tr.accentText} ${tr.accentBorder} hover:border-[#18181B] hover:bg-[#FEF9C3] hover:text-[#111111]`}
                title={pickLang(lang, tr.description)}
              >
                <span>{tr.icon}</span>
                <span>{pickLang(lang, tr.shortLabel)}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 1. HERO SECTION — BIG FULL-WIDTH VS ARENA (Single Focus Above the Fold) */}
      <InteractiveVsHero
        universities={universities}
        initialComparisons={comparisons}
        compact={false}
        hideInlineRaw
        selectedRegion={selectedRegion}
      />

      {/* 1.5 HIGH-VISIBILITY MONETIZATION STRIP (3-Year Pass $9.90 + B2B Partners) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="nb-box bg-[#FFFBEB] border-2 border-[#18181B] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-black">
              <span className="rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5">
                {pickLang(lang, {
                  ko: "⚡ 3년 무제한 패스",
                  en: "⚡ 3-YEAR ALL-ACCESS PASS",
                  ja: "⚡ 3年間無制限パス",
                  zh: "⚡ 3年无限畅享通行证",
                  es: "⚡ PASE 3 AÑOS ILIMITADO",
                  fr: "⚡ PASS 3 ANS ILLIMITÉ",
                  de: "⚡ 3-JAHRES-VOLLZUGANG",
                  pt: "⚡ PASSE 3 ANOS ILIMITADO",
                  vi: "⚡ GÓI 3 NĂM KHÔNG GIỚI HẠN",
                  id: "⚡ PASS 3 TAHUN TANPA BATAS",
                  th: "⚡ แพ็ก 3 ปีไม่จำกัด",
                  hi: "⚡ 3-वर्ष ऑल-एक्सेस पास",
                })}
              </span>
              <span className="text-amber-900">
                {pickLang(lang, {
                  ko: "$9.90 (약 ₩13,900 · 기관용 $199/월)",
                  en: "$9.90 one-time (vs $199/mo Enterprise)",
                  ja: "$9.90 買い切り (法人向け $199/月)",
                  zh: "$9.90 一次性买断 (机构版 $199/月)",
                  es: "$9.90 pago único (vs $199/mes Empresas)",
                  fr: "$9.90 paiement unique (vs $199/mois Pro)",
                  de: "$9.90 einmalig (vs $199/Monat Enterprise)",
                  pt: "$9.90 pagamento único (vs $199/mês)",
                })}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-[#111111]">
              {pickLang(lang, {
                ko: "101,500+건 전체 실측 합격 DB · CSV 추출 즉시 열람",
                en: "Unlock all 101,500+ verified raw records & CSV exports",
                ja: "101,500件超の実測合格DB・CSV書き出しを今すぐ解放",
                zh: "立即解锁 101,500+ 条真实录取数据库与 CSV 导出",
                es: "Desbloquea los 101,500+ registros verificados y CSV",
                fr: "Débloquez 101,500+ dossiers vérifiés et exports CSV",
                de: "Alle 101,500+ verifizierten Daten & CSV freischalten",
                pt: "Desbloqueie 101.500+ registros verificados e CSV",
                vi: "Mở khóa 101.500+ hồ sơ trúng tuyển & xuất CSV",
                id: "Buka 101.500+ data penerimaan & ekspor CSV",
                th: "ปลดล็อกข้อมูลรับเข้ากว่า 101,500+ รายการและ CSV",
                hi: "101,500+ सत्यापित डेटा और CSV निर्यात अनलॉक करें",
              })}
            </h2>
            <p className="text-xs font-semibold text-stone-600">
              {pickLang(lang, {
                ko: "자동갱신 없는 1회 결제로 수시·정시·의치약·로스쿨·MBA·유학까지 3년 내내 무제한 이용하세요.",
                en: "One-time payment (no subscription) — 3 full years of Med, Law, MBA & global cross-admit profiles.",
                ja: "自動更新なしの1回払い。医学部・ロースクール・MBA・世界大学W合格データを3年間無制限で閲覧。",
                zh: "一次性付费（无自动续费）— 畅享3年全球本科、医学、法学院与MBA双录取完整档案。",
                es: "Pago único sin suscripción: 3 años completos de perfiles de Medicina, Derecho, MBA y grado.",
                fr: "Paiement unique sans abonnement : 3 ans d'accès complet aux profils Médecine, Droit, MBA.",
                de: "Einmalzahlung ohne Abo — 3 Jahre Zugriff auf Medizin-, Jura-, MBA- & globale Daten.",
                pt: "Pagamento único sem assinatura — 3 anos de acesso completo a perfis de Medicina, Direito e MBA.",
              })}
            </p>
          </div>
          <Link
            href="/premium"
            className="nb-btn bg-[#18181B] hover:bg-stone-800 text-[#FDE047] px-4 py-2.5 text-xs font-black whitespace-nowrap text-center shrink-0"
          >
            {pickLang(lang, {
              ko: "3년 패스 $9.90 →",
              en: "Unlock $9.90 →",
              ja: "3年パス $9.90 →",
              zh: "解锁 $9.90 →",
              es: "Desbloquear $9.90 →",
              fr: "Débloquer $9.90 →",
              de: "Freischalten $9.90 →",
              pt: "Liberar $9.90 →",
              vi: "Mở khóa $9.90 →",
              id: "Buka $9.90 →",
              th: "ปลดล็อก $9.90 →",
              hi: "अनलॉक $9.90 →",
            })}
          </Link>
        </div>

        <div className="nb-box bg-[#18181B] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-black">
              <span className="rounded bg-[#A3E635] text-[#111111] px-2 py-0.5">
                {pickLang(lang, {
                  ko: "💼 학원 · 유학원 · 파트너",
                  en: "💼 ACADEMIES · AGENCIES · BRANDS",
                  ja: "💼 予備校・留学エージェント・法人",
                  zh: "💼 留学机构 · 培训学院 · 合作伙伴",
                  es: "💼 ACADEMIAS · AGENCIAS · MARCAS",
                  fr: "💼 ÉCOLES · AGENCES · PARTENAIRES",
                  de: "💼 AKADEMIEN · AGENTUREN · PARTNER",
                  pt: "💼 ESCOLAS · AGÊNCIAS · PARCEIROS",
                })}
              </span>
              <span className="text-[#FDE047]">
                {pickLang(lang, {
                  ko: "누적 337만+ 방문 · 월 30만원~",
                  en: "3.37M+ Visitors · From $220/mo",
                  ja: "累計337万+訪問・月額$220〜",
                  zh: "累计337万+访问 · $220/月起",
                  es: "3.37M+ Visitas · Desde $220/mes",
                  fr: "3,37M+ Visites · Dès $220/mois",
                  de: "3,37 Mio.+ Besucher · Ab $220/Monat",
                  pt: "3,37M+ Visitas · A partir de $220/mês",
                })}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-white">
              {pickLang(lang, {
                ko: "입시컨설팅 · 한국 유학 파트너 독점 노출 & 단가표",
                en: "Sponsor top VS pages & Study-in-Korea student funnels",
                ja: "人気大学VSページ・韓国留学ファネルの独占スポンサー掲載",
                zh: "赞助热门高校对比页与韩国留学精准流量入口",
                es: "Patrocina páginas VS líderes y embudos de estudio",
                fr: "Sponsorisez les pages VS clés et les parcours étudiants",
                de: "Sponsern Sie Top-VS-Seiten & Studien-Funnels",
                pt: "Patrocine páginas VS líderes e funis estudantis",
              })}
            </h2>
            <p className="text-xs font-medium text-stone-300">
              {pickLang(lang, {
                ko: "특정 대학 VS·라운지 상단 고정, 성과형 CPA 상담 리드, 기관용 Enterprise($199/월) 도입 안내.",
                en: "Pin your academy, housing, or visa service right where dual-admitted students decide.",
                ja: "W合格者が最終進学先を決める瞬間に、貴校・予備校・留学サービスを最上部へ掲載できます。",
                zh: "在双录取学生做最终选校决策的页面顶部精准展示您的机构、住宿或签证服务。",
                es: "Destaca tu academia, alojamiento o servicio justo donde deciden los admitidos.",
                fr: "Affichez votre école, logement ou service là où les admis font leur choix final.",
                de: "Präsentieren Sie Ihre Akademie oder Services genau bei der finalen Studienwahl.",
                pt: "Destaque sua consultoria ou serviço exatamente onde os aprovados decidem.",
              })}
            </p>
          </div>
          <Link
            href="/partners"
            className="nb-btn bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] px-4 py-2.5 text-xs font-black whitespace-nowrap text-center shrink-0"
          >
            {pickLang(lang, {
              ko: "광고·파트너 보기 →",
              en: "Partner Plans →",
              ja: "広告・掲載案内 →",
              zh: "合作方案 →",
              es: "Planes Socios →",
              fr: "Offres Partenaires →",
              de: "Partner-Pläne →",
              pt: "Planos Parceiros →",
            })}
          </Link>
        </div>
      </section>

      {/* 2. FEATURED DB SECTION — Static 3x2 Curated Admissions Cards (Zero Horizontal Scroll) */}
      <div className="border-t border-stone-200/80 pt-10 sm:pt-12">
        <FeaturedDbShelf records={regionRecords} totalCount={totalRawCount} />
      </div>

      {/* 3. POPULAR VS MATCHUPS — Focused 6-Card Grid + "전체 보기" CTA */}
      <section className="border-t border-stone-200/80 pt-10 sm:pt-12 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-stone-500 uppercase tracking-wider">
              {t.home.vsSectionKicker}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111111]">
              {t.home.vsSectionTitle}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-stone-500">
              {activeRegionMeta.flag} {pickLang(lang, REGION_LABELS[selectedRegion])} · {pickLang(lang, SITE_COPY.home.vsSubtitle)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setVsShuffleSeed((s) => s + 1 + Math.floor(Math.random() * 9999))}
              className="rounded-lg border border-[#18181B] bg-[#FEF9C3] hover:bg-[#FDE047] text-[#111111] px-3 py-2 text-xs font-black inline-flex items-center gap-1 cursor-pointer transition"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>
                {pickLang(lang, {
                  ko: "다른 대결 섞기",
                  en: "Shuffle VS",
                  ja: "シャッフル",
                  zh: "换一批对决",
                  es: "Mezclar VS",
                  fr: "Mélanger VS",
                  de: "VS mischen",
                  pt: "Misturar VS",
                  vi: "Xáo trộn VS",
                  id: "Acak VS",
                  th: "สุ่มคู่ VS",
                  hi: "VS बदलें",
                })}
              </span>
            </button>
            <button
              type="button"
              onClick={toggleVerifiedOnly}
              className={`rounded-lg border px-3 py-2 text-xs font-black inline-flex items-center gap-1 cursor-pointer transition ${
                verifiedOnly
                  ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{verifiedOnly ? t.home.verifiedOnlyBtn : t.home.allSamplesBtn}</span>
            </button>
            <Link
              href="/vs"
              className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black inline-flex items-center gap-1.5"
            >
              <span>{pickLang(lang, SITE_COPY.home.viewAllVs)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {catKeys.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategory(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold border cursor-pointer transition ${
                category === key
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B] font-black"
                  : "bg-white text-stone-600 border-stone-200 hover:border-stone-400 hover:text-[#111111]"
              }`}
            >
              {t.cats[key]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleComparisons.map((c) => {
            const u1 = c.slug1 ? uniBySlug.get(c.slug1) : undefined;
            const u2 = c.slug2 ? uniBySlug.get(c.slug2) : undefined;
            const targetHref =
              c.slug1 && c.slug2 ? `/vs/${c.slug1}-vs-${c.slug2}` : `/crossadmit/${c.id}`;
            const short1Display =
              u1 && (lang === "zh" || lang === "ja")
                ? formatUniversityName(u1.name, lang, u1.countryCode)
                : formatShortLabel(c.short1, lang);
            const short2Display =
              u2 && (lang === "zh" || lang === "ja")
                ? formatUniversityName(u2.name, lang, u2.countryCode)
                : formatShortLabel(c.short2, lang);
            return (
              <Link
                key={c.id}
                href={targetHref}
                className="bg-white border-2 border-stone-200 hover:border-[#18181B] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 hover:shadow-[0_6px_0_#18181B] hover:-translate-y-0.5 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold bg-stone-100 text-stone-700 rounded-md px-2.5 py-0.5">
                      {localizeMatchupTag(c.tag, lang)}
                    </span>
                    <span className="font-bold text-stone-500 tabular">
                      {t.home.samplePrefix} n={c.totalAdmitted.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <UniversityEmblem
                      shortName={formatShortLabel(c.short1, lang)}
                      color={u1?.color || "#1D4ED8"}
                      logoUrl={u1?.logoUrl}
                      size="md"
                    />
                    <span className="text-xs font-black bg-[#18181B] text-[#FDE047] rounded-full w-8 h-8 flex items-center justify-center shrink-0">
                      VS
                    </span>
                    <UniversityEmblem
                      shortName={formatShortLabel(c.short2, lang)}
                      color={u2?.color || "#0F766E"}
                      logoUrl={u2?.logoUrl}
                      size="md"
                    />
                    <h3 className="text-base sm:text-lg font-black leading-snug ml-1 line-clamp-2">
                      {u1 && u2
                        ? `${formatUniversityName(u1.name, lang, u1.countryCode)} vs ${formatUniversityName(u2.name, lang, u2.countryCode)}`
                        : pickText(c.title, lang)}
                    </h3>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex justify-between text-sm font-black tabular gap-2">
                    <span
                      className="truncate"
                      style={{ color: c.percentage1 >= c.percentage2 ? u1?.color || "#111" : "#71717A" }}
                    >
                      {short1Display} {c.percentage1.toFixed(1)}%
                    </span>
                    <span
                      className="truncate text-right"
                      style={{ color: c.percentage2 > c.percentage1 ? u2?.color || "#111" : "#71717A" }}
                    >
                      {c.percentage2.toFixed(1)}% {short2Display}
                    </span>
                  </div>
                  <div className="h-3.5 rounded-full bg-stone-100 flex overflow-hidden">
                    <div style={{ width: `${c.percentage1}%`, backgroundColor: c.color1 }} />
                    <div style={{ width: `${c.percentage2}%`, backgroundColor: c.color2 }} />
                  </div>
                  <div className="flex justify-between items-center text-xs font-semibold text-stone-500 pt-1">
                    <span className="tabular">95% CI {c.ciMargin}</span>
                    <span className="text-[#111111] font-black">{t.home.detailsLink}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {visibleComparisons.length === 0 && !loading && (
          <div className="rounded-2xl border-2 border-stone-200 bg-white p-8 text-center text-sm font-bold text-stone-500">
            {t.home.noSearchResults}
          </div>
        )}
      </section>

      {/* 4. REVEALED PREFERENCE RANKINGS — Dedicated Single Section (Top 6 + "전체 보기") */}
      <section className="border-t border-stone-200/80 pt-10 sm:pt-12 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-stone-500 uppercase tracking-wider">
              CROSSADMIT SCORE INDEX · {realSchoolCount.toLocaleString()} UNIVERSITIES
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111111]">
              {activeRegionMeta.flag} {pickLang(lang, REGION_LABELS[selectedRegion])} {pickLang(lang, SITE_COPY.home.rankingsTitle)}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-stone-500">
              {pickLang(lang, SITE_COPY.home.rankingsDesc)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/tier"
              className="rounded-lg border border-stone-300 hover:border-[#18181B] bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:text-[#111111] inline-flex items-center gap-1.5 transition"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>{pickLang(lang, SITE_COPY.home.tierWorldCup)}</span>
            </Link>
            <Link
              href="/rankings"
              className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black inline-flex items-center gap-1.5"
            >
              <span>{pickLang(lang, SITE_COPY.home.viewAllRankings)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {topRankedUniversities.map((u, idx) => (
            <Link
              key={u.slug}
              href={`/univ/${u.slug}`}
              className="rounded-2xl border-2 border-stone-200 hover:border-[#18181B] hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 bg-white p-5 flex items-center gap-4 transition group"
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 tabular ${
                  idx === 0
                    ? "bg-[#FDE047] text-[#111111] border-2 border-[#18181B]"
                    : "bg-stone-100 text-stone-700 border border-stone-200"
                }`}
              >
                #{idx + 1}
              </div>
              <UniversityEmblem
                shortName={u.shortName}
                color={u.color}
                logoUrl={u.logoUrl}
                countryCode={u.countryCode}
                size="md"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-sm sm:text-base font-black text-[#111111] truncate group-hover:underline">
                  {formatUniversityName(u.name, lang, u.countryCode)}
                </div>
                <div className="text-xs font-semibold text-stone-500 truncate">
                  {u.city}, {u.country}
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="h-2 flex-1 rounded-full bg-stone-100 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(15, u.yieldRate || 50))}%`,
                        backgroundColor: u.color || "#18181B",
                      }}
                    />
                  </div>
                  <span className="text-xs font-black text-[#111111] tabular shrink-0">
                    {lang === "ko" ? "스코어 " : ""}{Math.round(u.yieldRate || 0)}%
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. HOT "어디갈까요?" DECISION POLLS SPOTLIGHT (Replaces YouTube archive — videos now live inside each /univ/[slug] lounge) */}
      <section className="border-t border-stone-200/80 pt-10 sm:pt-12 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[11px] font-black uppercase tracking-wider">
              🔥 LIVE DECISION POLLS · NO LOGIN
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111111]">
              {pickLang(lang, {
                ko: "어디갈까요? 실시간 고민 투표",
                en: "Where Should I Go? Live Polls",
                ja: "どっち行く？リアルタイム進学投票",
                zh: "选哪所？双录取实时投票",
                es: "¿Cuál elegir? Encuestas en vivo",
                fr: "Quelle université choisir ? Sondages en direct",
                de: "Wohin gehen? Live-Umfragen",
                pt: "Qual escolher? Enquetes ao vivo",
                vi: "Chọn trường nào? Bình chọn trực tiếp",
                id: "Pilih Kampus Mana? Polling Live",
                th: "เลือกที่ไหนดี? โพลสด",
                hi: "कहाँ जाएँ? लाइव कॉलेज पोल",
              })}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-stone-500">
              {pickLang(lang, {
                ko: "복수합격생들의 실제 최종 등록 고민에 로그인 없이 1초 만에 투표하고, 내 고민도 올려보세요.",
                en: "Vote in 1 click on real cross-admitted students' final enrollment dilemmas — zero login.",
                ja: "複数合格者のリアルな進学悩みにログイン不要・1クリックで投票。自分の悩みも投稿できます。",
                zh: "无需登录，1秒为双录取学生的真实选校烦恼投票，也可以发起你的选校投票。",
                es: "Vota en 1 clic sin registro en dilemas reales de estudiantes admitidos en varias universidades.",
                fr: "Votez en 1 clic sans inscription sur les vrais dilemmes d'étudiants multi-admis.",
                de: "Stimme mit 1 Klick ohne Login über echte Zulassungs-Dilemmata ab.",
                pt: "Vote em 1 clique sem login em dilemas reais de estudantes aprovados em várias universidades.",
              })}
            </p>
          </div>
          <Link
            href="/poll"
            className="nb-btn bg-[#18181B] text-[#FDE047] px-5 py-2.5 text-xs font-black inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0"
          >
            <span>
              {pickLang(lang, {
                ko: "전체 투표 & 내 고민 올리기",
                en: "Open Poll Arena",
                ja: "全投票・悩みを投稿する",
                zh: "查看全部投票 & 发起投票",
                es: "Ver encuestas y publicar",
                fr: "Voir les sondages",
                de: "Alle Umfragen öffnen",
                pt: "Abrir Enquetes",
              })}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              id: "poll-snu-med-vs-harvard",
              titleKo: "서울대 의대 vs 하버드 학부, 꿈은 의사예요",
              titleEn: "SNU Medical School vs Harvard Undergrad (Pre-Med)",
              titleJa: "ソウル大医学部 vs ハーバード学部、夢は医師です",
              titleZh: "首尔大医学院 vs 哈佛本科，梦想是当医生",
              aKo: "서울대 의대",
              aEn: "SNU Med",
              bKo: "하버드",
              bEn: "Harvard",
              pct: 68,
              votes: "6,360",
            },
            {
              id: "poll-hypsm-3way",
              titleKo: "하버드·스탠포드·MIT 3관왕, 최종 등록 어디로...?",
              titleEn: "Harvard vs Stanford vs MIT — lucky enough to get all 3",
              titleJa: "ハーバード・スタンフォード・MIT 3冠、どこへ進学？",
              titleZh: "同时拿到哈佛、斯坦福、MIT 录取，最终选哪所？",
              aKo: "스탠포드",
              aEn: "Stanford",
              bKo: "하버드",
              bEn: "Harvard",
              pct: 51,
              votes: "21,000",
            },
            {
              id: "poll-ucb-cmu-cs",
              titleKo: "UC 버클리 EECS vs CMU CS, 학비 2.8억 차이",
              titleEn: "UC Berkeley EECS vs CMU SCS — $280k tuition gap",
              titleJa: "UCバークレーEECS vs CMU CS、学費差28万ドル",
              titleZh: "UC伯克利 EECS vs CMU CS，学费相差28万美元",
              aKo: "UC 버클리",
              aEn: "UC Berkeley",
              bKo: "CMU",
              bEn: "CMU",
              pct: 64,
              votes: "13,000",
            },
          ].map((card) => (
            <Link
              key={card.id}
              href={`/poll/${card.id}`}
              className="rounded-2xl border-2 border-[#18181B] bg-[#151D2B] text-white hover:shadow-[0_6px_0_#18181B] hover:-translate-y-0.5 p-5 flex flex-col justify-between gap-4 transition group"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm sm:text-base font-black leading-snug group-hover:text-[#FDE047] transition">
                  {pickLang(lang, {
                    ko: card.titleKo,
                    en: card.titleEn,
                    ja: card.titleJa,
                    zh: card.titleZh,
                  })}
                </h3>
                <span className="rounded-lg bg-[#FDE047] text-[#111111] px-2.5 py-1 text-xs font-black tabular shrink-0">
                  {card.pct}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <span className="rounded-xl bg-[#1A2F4B] border border-[#284A73] text-sky-200 px-3 py-2 text-xs font-black text-center truncate">
                  {lang === "ko" ? card.aKo : card.aEn}
                </span>
                <span className="rounded-xl bg-[#3A2B1C] border border-[#5B4227] text-amber-200 px-3 py-2 text-xs font-black text-center truncate">
                  {lang === "ko" ? card.bKo : card.bEn}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 pt-1 border-t border-slate-800">
                <span>
                  {pickLang(lang, {
                    ko: `투표 ${card.votes}명`,
                    en: `${card.votes} votes`,
                    ja: `${card.votes}票`,
                    zh: `${card.votes} 票`,
                    es: `${card.votes} votos`,
                    fr: `${card.votes} votes`,
                    de: `${card.votes} Stimmen`,
                    pt: `${card.votes} votos`,
                  })}
                </span>
                <span className="text-[#FDE047] font-black">
                  {pickLang(lang, {
                    ko: "1초 투표 →",
                    en: "Vote →",
                    ja: "投票する →",
                    zh: "去投票 →",
                    es: "Votar →",
                    fr: "Voter →",
                    de: "Abstimmen →",
                    pt: "Votar →",
                  })}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 6. APPLICANT SPEC MATCHER — Dedicated Single Spotlight Section */}
      <section className="border-t border-stone-200/80 pt-10 sm:pt-12">
        <div className="rounded-2xl border-2 border-[#18181B] bg-[#FFFBEB] shadow-[5px_5px_0px_0px_#18181B] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 bg-[#18181B] text-[#FDE047] rounded-md px-2.5 py-1 text-[11px] font-black uppercase tracking-wider">
              <Target className="w-3.5 h-3.5" />
              <span>{pickLang(lang, SITE_COPY.home.matchBadge)}</span>
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111111]">
              {pickLang(lang, SITE_COPY.home.matchTitle)}
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-stone-600 leading-relaxed">
              {totalRawCount.toLocaleString()} · {pickLang(lang, SITE_COPY.home.matchDesc)}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <Link
              href="/match"
              className="nb-btn bg-[#18181B] text-[#FDE047] px-6 py-3 text-sm font-black inline-flex items-center justify-center gap-2"
            >
              <span>{pickLang(lang, SITE_COPY.home.openMatch)}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/crossadmit/register"
              className="nb-btn bg-[#A3E635] text-[#111111] px-6 py-2.5 text-xs font-black inline-flex items-center justify-center gap-1.5"
            >
              <span>{pickLang(lang, SITE_COPY.home.logAdmission)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 7. EXPLORE MORE TOOLS — Dedicated Clean 4-Card Directory */}
      <section className="border-t border-stone-200/80 pt-10 sm:pt-12 space-y-5">
        <div className="space-y-1">
          <span className="text-[11px] font-black text-stone-500 uppercase tracking-wider">
            {pickLang(lang, SITE_COPY.home.toolsKicker)}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111111]">
            {pickLang(lang, SITE_COPY.home.toolsTitle)}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            href="/map"
            className="rounded-2xl border-2 border-stone-200 hover:border-[#18181B] hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 bg-white p-5 flex flex-col justify-between gap-4 transition group"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-[#111111]">
                <MapIcon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-black text-[#111111] group-hover:underline">
                {t.home.cardMapTitle}
              </h3>
              <p className="text-xs font-medium text-stone-500 leading-relaxed">
                {t.home.cardMapDesc}
              </p>
            </div>
            <span className="text-xs font-black text-[#111111] inline-flex items-center gap-1">
              <span>{pickLang(lang, SITE_COPY.home.openMap)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            href="/lounge"
            className="rounded-2xl border-2 border-stone-200 hover:border-[#18181B] hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 bg-white p-5 flex flex-col justify-between gap-4 transition group"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-[#111111]">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-black text-[#111111] group-hover:underline">
                {t.home.cardLoungeTitle}
              </h3>
              <p className="text-xs font-medium text-stone-500 leading-relaxed">
                {t.home.cardLoungeDesc}
              </p>
            </div>
            <span className="text-xs font-black text-[#111111] inline-flex items-center gap-1">
              <span>{pickLang(lang, SITE_COPY.home.openLounge)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            href="/study-in-korea"
            className="rounded-2xl border-2 border-stone-200 hover:border-[#18181B] hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 bg-white p-5 flex flex-col justify-between gap-4 transition group"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#FEF9C3] border border-[#18181B]/20 flex items-center justify-center text-[#111111]">
                <GraduationCap className="w-5 h-5" />
              </div>
              <h3 className="text-base font-black text-[#111111] group-hover:underline">
                {pickLang(lang, SITE_COPY.home.sikTitle)}
              </h3>
              <p className="text-xs font-medium text-stone-500 leading-relaxed">
                {pickLang(lang, SITE_COPY.home.sikDesc)}
              </p>
            </div>
            <span className="text-xs font-black text-[#111111] inline-flex items-center gap-1">
              <span>{pickLang(lang, SITE_COPY.home.openSik)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            href="/tier"
            className="rounded-2xl border-2 border-stone-200 hover:border-[#18181B] hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 bg-white p-5 flex flex-col justify-between gap-4 transition group"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-[#111111]">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="text-base font-black text-[#111111] group-hover:underline">
                {t.home.cardTierTitle}
              </h3>
              <p className="text-xs font-medium text-stone-500 leading-relaxed">
                {t.home.cardTierDesc}
              </p>
            </div>
            <span className="text-xs font-black text-[#111111] inline-flex items-center gap-1">
              <span>{pickLang(lang, SITE_COPY.home.openTier)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>

        {/* Amazon Admit & Campus Store Highlight Strip */}
        <Link
          href="/store"
          className="rounded-2xl border-2 border-slate-700 hover:border-[#FDE047] bg-gradient-to-r from-[#17202E] via-[#1C2638] to-[#13241D] hover:shadow-[0_6px_20px_rgba(0,0,0,0.4)] hover:-translate-y-0.5 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition group"
        >
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#18181B] text-[#FDE047] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[10px] font-black tracking-wide uppercase">
                  AMAZON CAMPUS STORE
                </span>
                <span className="rounded bg-[#A3E635] text-[#111111] border border-[#18181B]/20 px-2 py-0.5 text-[10px] font-black">
                  {pickLang(lang, {
                    ko: "프라임 스튜던트 6개월 무료",
                    en: "Prime Student 6M Free",
                    ja: "Prime Student 6ヶ月無料",
                    zh: "Prime Student 免费6个月",
                    es: "Prime Student 6M Gratis",
                    fr: "Prime Student 6 Mois Offerts",
                    de: "Prime Student 6 Monate Gratis",
                    pt: "Prime Student 6M Grátis",
                  })}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-[#111111] group-hover:underline">
                {pickLang(lang, {
                  ko: "합격자 캠퍼스 스토어 — 전 세계 5,353개 대학 공식 후드티 · 기숙사 · 의대/로스쿨/유학 필수템",
                  en: "Admit & Campus Store — Official Merch for 5,353 Universities, Dorm Move-In & Exam Prep",
                  zh: "录取生校园商店 — 5,353 所大学官方卫衣 · 宿舍好物 · 留韩必备 (Amazon 8国直达)",
                  ja: "合格者キャンパスストア — 世界5,353大学の公式フーディー・寮・留学グッズ (Amazon)",
                  es: "Tienda Universitaria — Sudaderas oficiales de 5,353 universidades, residencia y preparación",
                  fr: "Boutique Campus — Merch officiel de 1 142 universités, logement et examens",
                  de: "Campus-Shop — Offizielles Merch für 1.142 Universitäten, Wohnheim & Prüfungsvorbereitung",
                  pt: "Loja Universitária — Produtos oficiais de 1.142 universidades, dormitório e estudos",
                })}
              </h3>
              <p className="text-xs font-medium text-stone-600">
                {pickLang(lang, {
                  ko: "미국·영국·일본·캐나다·유럽·싱가포르 8개국 Amazon 자동 연결 · 대학명 입력 즉시 공식 굿즈 검색",
                  en: "Auto-routed to your regional Amazon store (US · UK · JP · CA · DE · FR · ES · SG)",
                  ja: "日本・米国・英国・カナダ・欧州・シンガポール8カ国のAmazonへ自動接続",
                  zh: "自动匹配美国·英国·日本·加拿大·欧洲·新加坡8国 Amazon 官方站点",
                  es: "Conexión automática a tu Amazon regional (US · UK · JP · CA · DE · FR · ES · SG)",
                  fr: "Redirection automatique vers votre Amazon local (US · UK · JP · CA · DE · FR · ES · SG)",
                  de: "Automatisch mit Ihrem regionalen Amazon-Store verbunden (US · UK · JP · CA · DE · FR · ES · SG)",
                  pt: "Conectado automaticamente à sua loja Amazon regional (US · UK · JP · CA · DE · FR · ES · SG)",
                })}
              </p>
            </div>
          </div>
          <span className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2.5 text-xs font-black inline-flex items-center justify-center gap-1.5 shrink-0">
            <span>
              {pickLang(lang, {
                ko: "스토어 열기",
                en: "Open Store",
                ja: "ストアを見る",
                zh: "进入商店",
                es: "Abrir Tienda",
                fr: "Ouvrir la Boutique",
                de: "Shop öffnen",
                pt: "Abrir Loja",
              })}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      </section>
    </main>
  );
}
