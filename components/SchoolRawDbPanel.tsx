"use client";

import React, { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Database,
  Search,
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FilePlus2,
  BarChart3,
  Plus,
  X,
  Sparkles,
  Shuffle,
} from "lucide-react";
import type { LiveWireRecord } from "@/app/api/livewire/route";
import UniversityEmblem from "./UniversityEmblem";
import SoftBlurPaywallCard from "./SoftBlurPaywallCard";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { FREE_UNIV_RAW_LIMIT } from "@/lib/premium";
import { formatUniversityName } from "@/lib/i18n";
import { pickLang } from "@/lib/siteTranslations";

interface CompanionSchool {
  slug: string;
  name: string;
  shortName: string;
  color: string;
  logoUrl?: string;
  count: number;
}

interface SchoolStatsPayload {
  total: number;
  enrolled: number;
  coAdmitOther: number;
  topCompanions: CompanionSchool[];
}

export default function SchoolRawDbPanel({
  schoolSlug,
  schoolName,
  schoolShortName,
  schoolColor,
  initialRows = 12,
  onCountLoaded,
}: {
  schoolSlug: string;
  schoolName: string;
  schoolShortName: string;
  schoolColor: string;
  initialRows?: number;
  onCountLoaded?: (count: number) => void;
}) {
  const { lang } = useApp();
  const { unlocked: passUnlocked } = usePassEntitlement();
  const [records, setRecords] = useState<LiveWireRecord[]>([]);
  const [totalFiltered, setTotalFiltered] = useState<number>(0);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const [stats, setStats] = useState<SchoolStatsPayload | null>(null);
  const [typeFacets, setTypeFacets] = useState<Array<{ label: string; count: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [roleFilter, setRoleFilter] = useState<"ALL" | "ENROLLED" | "CO_ADMIT">("ALL");
  const [companionSlug, setCompanionSlug] = useState<string | null>(null);
  const [yearFilter, setYearFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [specsOnly, setSpecsOnly] = useState<boolean>(false);
  const [query, setQuery] = useState<string>("");
  const [debouncedQuery, setDebouncedQuery] = useState<string>("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [shuffleSeed, setShuffleSeed] = useState<number>(
    () => Math.floor(Math.random() * 999_999) + 1
  );

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    setRoleFilter("ALL");
    setCompanionSlug(null);
    setYearFilter("ALL");
    setTypeFilter("ALL");
    setSpecsOnly(false);
    setQuery("");
    setDebouncedQuery("");
    setExpandedId(null);
    setLoading(true);
  }, [schoolSlug]);

  const buildSchoolParams = useCallback(
    (offset: number, limit: number) => {
      const p = new URLSearchParams();
      p.set("school", schoolSlug);
      p.set("sort", "random");
      p.set("seed", String(shuffleSeed));
      p.set("offset", String(offset));
      p.set("limit", String(limit));
      if (roleFilter !== "ALL") p.set("role", roleFilter);
      if (companionSlug) p.set("companion", companionSlug);
      if (yearFilter !== "ALL") p.set("year", yearFilter);
      if (typeFilter !== "ALL") p.set("type", typeFilter);
      if (specsOnly) p.set("specs", "1");
      if (debouncedQuery.trim()) p.set("q", debouncedQuery.trim());
      return p;
    },
    [schoolSlug, shuffleSeed, roleFilter, companionSlug, yearFilter, typeFilter, specsOnly, debouncedQuery]
  );

  useEffect(() => {
    const controller = new AbortController();
    const qs = buildSchoolParams(0, Math.max(initialRows, 24));
    fetch(`/api/livewire?${qs.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (controller.signal.aborted) return;
        if (json.success) {
          const list: LiveWireRecord[] = json.records || [];
          setRecords(list);
          setTotalFiltered(typeof json.totalFiltered === "number" ? json.totalFiltered : list.length);
          setHasMore(Boolean(json.hasMore));
          if (Array.isArray(json.availableYears)) setAvailableYears(json.availableYears);
          setStats(json.schoolStats || null);
          setTypeFacets(json.admissionTypeFacets || []);
          if (onCountLoaded) {
            onCountLoaded(json.schoolStats?.total ?? json.totalFiltered ?? list.length);
          }
        }
      })
      .catch((err) => {
        if (err?.name !== "AbortError") console.error("[SchoolRawDbPanel] query failed:", err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildSchoolParams, initialRows]);

  const handleLoadMore = async (step = 80) => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const qs = buildSchoolParams(records.length, step);
      const res = await fetch(`/api/livewire?${qs.toString()}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.records)) {
        setRecords((prev) => {
          const seen = new Set(prev.map((r) => r.id));
          return [...prev, ...json.records.filter((r: LiveWireRecord) => !seen.has(r.id))];
        });
        setHasMore(Boolean(json.hasMore));
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const activeCompanion = useMemo(
    () => stats?.topCompanions.find((c) => c.slug === companionSlug) || null,
    [stats, companionSlug]
  );

  const rawPageHref = companionSlug
    ? `/raw?left=${encodeURIComponent(schoolSlug)}&right=${encodeURIComponent(companionSlug)}`
    : `/raw?school=${encodeURIComponent(schoolSlug)}`;

  const registerHref = companionSlug
    ? `/crossadmit/register?left=${encodeURIComponent(schoolSlug)}&right=${encodeURIComponent(
        companionSlug
      )}`
    : `/crossadmit/register?left=${encodeURIComponent(schoolSlug)}`;

  const visibleRows = passUnlocked ? records : records.slice(0, FREE_UNIV_RAW_LIMIT);
  const isUnivPaywallGated = !passUnlocked && totalFiltered > FREE_UNIV_RAW_LIMIT;
  const remaining = Math.max(0, totalFiltered - visibleRows.length);
  const isKo = lang === "ko";
  const ui = {
    badge: pickLang(lang, {
      ko: "자동 연동 합격 DB",
      en: "LIVE ADMISSIONS DB",
      ja: "自動連動 合格DB",
      zh: "实时录取数据库",
      es: "BD DE ADMISIONES",
      fr: "BASE D'ADMISSIONS",
      de: "ZULASSUNGS-DB",
      pt: "BD DE ADMISSÕES",
      vi: "DỮ LIỆU TRÚNG TUYỂN",
    }),
    heading: pickLang(lang, {
      ko: `${schoolName} 포함 실제 합격 · 복수합격 로우 데이터`,
      en: `${schoolName} Verified Admissions & Cross-Admit Raw Data`,
      ja: `${schoolName} 実測合格・複数合格ローデータ`,
      zh: `${schoolName} 真实录取与双录取原始数据`,
      es: `Datos reales de admisión y doble admisión de ${schoolName}`,
      fr: `Données réelles d'admission pour ${schoolName}`,
      de: `Echte Zulassungs- & Cross-Admit-Daten für ${schoolName}`,
      pt: `Dados reais de admissão de ${schoolName}`,
    }),
    loadingShort: pickLang(lang, { ko: "로딩중...", en: "Loading...", ja: "読込中...", zh: "加载中...", es: "Cargando...", fr: "Chargement...", de: "Laden...", pt: "Carregando..." }),
    countUnit: pickLang(lang, { ko: "건", en: " records", ja: "件", zh: "条", es: " registros", fr: " dossiers", de: " Einträge", pt: " registros" }),
    openFull: pickLang(lang, { ko: "전용 페이지에서 쫙 보기 →", en: "Open Full Raw DB →", ja: "専用ページで全部見る →", zh: "查看完整原始库 →", es: "Ver BD completa →", fr: "Voir toute la base →", de: "Alle Daten öffnen →", pt: "Ver BD completo →" }),
    addRecord: pickLang(lang, { ko: "내 합격 기록 추가", en: "Add My Result", ja: "合格記録を追加", zh: "提交我的录取", es: "Añadir resultado", fr: "Ajouter un dossier", de: "Ergebnis melden", pt: "Enviar resultado" }),
    allInc: pickLang(lang, { ko: "전체 포함", en: "All Mentioned", ja: "すべて含む", zh: "全部包含", es: "Todos", fr: "Tous", de: "Alle", pt: "Todos" }),
    enrolledBtn: pickLang(lang, { ko: "최종 등록", en: "Enrolled", ja: "最終進学", zh: "最终入读", es: "Matriculado", fr: "Inscrit", de: "Eingeschrieben", pt: "Matriculado" }),
    coAdmitBtn: pickLang(lang, { ko: "합격 후 타교 선택", en: "Admitted, Chose Other", ja: "合格・他校進学", zh: "录取后选他校", es: "Admitido, eligió otra", fr: "Admis, autre choix", de: "Zugelassen, andere Wahl", pt: "Aprovado, escolheu outra" }),
    allYears: pickLang(lang, { ko: "전체 연도", en: "All Years", ja: "全年度", zh: "全部年份", es: "Todos los años", fr: "Toutes années", de: "Alle Jahre", pt: "Todos os anos" }),
    yearSuffix: pickLang(lang, { ko: "학년도", en: "", ja: "年度", zh: "年", es: "", fr: "", de: "", pt: "" }),
    allTypes: pickLang(lang, { ko: "전체 전형", en: "All Rounds", ja: "全入試方式", zh: "全部批次", es: "Todas rondas", fr: "Toutes voies", de: "Alle Runden", pt: "Todas modalidades" }),
    specsOnly: pickLang(lang, { ko: "스펙 포함", en: "With Specs", ja: "スコアあり", zh: "含成绩背景", es: "Con perfil", fr: "Avec scores", de: "Mit Profil", pt: "Com notas" }),
    searchPh: pickLang(lang, { ko: "학과·내신·수능·후기 검색...", en: "Search major, GPA, SAT, review...", ja: "学部・成績・レビュー検索...", zh: "搜索专业、GPA、标化、心得...", es: "Buscar carrera, GPA, reseña...", fr: "Chercher filière, GPA, avis...", de: "Fach, GPA, Bericht suchen...", pt: "Buscar curso, GPA, relato..." }),
    narrowPair: pickLang(lang, { ko: "동시합격 조합으로 좁히기:", en: "Filter by co-admitted school:", ja: "同時合格の相手校で絞る:", zh: "按同时录取院校筛选:", es: "Filtrar por escuela co-admitida:", fr: "Filtrer par école co-admise :", de: "Nach Zweitzulassung filtern:", pt: "Filtrar por outra aprovada:" }),
    statsSuffix: pickLang(lang, { ko: "통계 →", en: "Stats →", ja: "統計 →", zh: "数据 →", es: "Estadísticas →", fr: "Stats →", de: "Statistik →", pt: "Estatísticas →" }),
    loadingMsg: pickLang(lang, { ko: `${schoolName} 합격·복수합격 로우 데이터를 불러오는 중입니다...`, en: `Loading verified admissions & cross-admit records for ${schoolName}...`, ja: `${schoolName}の合格・併願データを読み込んでいます...`, zh: `正在加载 ${schoolName} 真实录取原始数据...` }),
    emptyFirst: pickLang(lang, { ko: `아직 ${schoolName}의 개별 합격 기록이 없습니다. 첫 번째 기록을 남겨보세요!`, en: `No individual admission records for ${schoolName} yet. Be the first to log yours!`, ja: `${schoolName}の個別合格記録はまだありません。最初の1件を投稿してみませんか？`, zh: `暂无 ${schoolName} 的个人录取记录，来成为第一位分享者吧！` }),
    emptyFilter: pickLang(lang, { ko: "선택한 필터 조건에 맞는 기록이 없습니다.", en: "No records match the current filters.", ja: "条件に一致する記録がありません。", zh: "没有符合筛选条件的记录。" }),
    firstCta: pickLang(lang, { ko: `${schoolName} 첫 합격 기록 남기기 →`, en: `Log first record for ${schoolName} →`, ja: `${schoolName}の最初の合格記録を投稿 →`, zh: `提交 ${schoolName} 首条录取记录 →` }),
    generalRound: pickLang(lang, { ko: "일반", en: "Regular", ja: "一般", zh: "常规", es: "Regular", fr: "Standard", de: "Regulär", pt: "Regular" }),
    offersSuffix: pickLang(lang, { ko: "관왕", en: " Offers", ja: "冠", zh: "校录取", es: " Ofertas", fr: " Offres", de: " Zusagen", pt: " Aprovações" }),
    singleOffer: pickLang(lang, { ko: "단독", en: "Single", ja: "単独", zh: "单校", es: "Única", fr: "Seule", de: "Einzel", pt: "Única" }),
    detailBtn: pickLang(lang, { ko: "상세", en: "Detail", ja: "詳細", zh: "详情", es: "Detalle", fr: "Détail", de: "Details", pt: "Detalhe" }),
    alsoAdmitted: pickLang(lang, { ko: "함께 합격", en: "Also Admitted", ja: "併願合格", zh: "同时录取", es: "También admitido", fr: "Aussi admis", de: "Auch zugelassen", pt: "Também aprovado" }),
    colYear: pickLang(lang, { ko: "연도", en: "Year", ja: "年度", zh: "年份", es: "Año", fr: "Année", de: "Jahr", pt: "Ano" }),
    colRound: pickLang(lang, { ko: "전형", en: "Round", ja: "方式", zh: "批次", es: "Ronda", fr: "Voie", de: "Runde", pt: "Tipo" }),
    colOffers: pickLang(lang, { ko: "합격수", en: "Offers", ja: "合格数", zh: "录取数", es: "Ofertas", fr: "Offres", de: "Zusagen", pt: "Ofertas" }),
    colEnrolled: pickLang(lang, { ko: "최종 선택 (대학·전공)", en: "Enrolled (School · Major)", ja: "最終進学 (大学・専攻)", zh: "最终选择 (院校·专业)", es: "Matriculado (Univ · Carrera)", fr: "Choix final (École · Filière)", de: "Gewählt (Uni · Fach)", pt: "Matriculado (Univ · Curso)" }),
    colAlso: pickLang(lang, { ko: "함께 합격한 대학", en: "Also Admitted To", ja: "同時合格校", zh: "同时录取院校", es: "También admitido en", fr: "Également admis à", de: "Auch zugelassen an", pt: "Também aprovado em" }),
    colSpecs: pickLang(lang, { ko: "스펙 (내신·수능·GPA)", en: "Profile (GPA · Scores)", ja: "スコア・成績", zh: "背景成绩 (GPA·标化)", es: "Perfil (GPA · Notas)", fr: "Profil (GPA · Scores)", de: "Profil (GPA · Tests)", pt: "Perfil (GPA · Notas)" }),
    colReview: pickLang(lang, { ko: "선택 사유 / 후기", en: "Decision Note / Review", ja: "選択理由・レビュー", zh: "选择理由 / 心得", es: "Motivo / Reseña", fr: "Raison / Avis", de: "Begründung / Bericht", pt: "Motivo / Relato" }),
    detailTitle: pickLang(lang, { ko: "개별 상세 페이지 보기", en: "View individual record detail", ja: "個別詳細ページを見る", zh: "查看个人详情页" }),
    finalChoice: pickLang(lang, { ko: "최종 선택:", en: "Enrolled:", ja: "最終進学:", zh: "最终选择:", es: "Matriculado:", fr: "Choix final :", de: "Gewählt:", pt: "Escolha final:" }),
    viewDetailFull: pickLang(lang, { ko: "합격 상세 보기", en: "View Full Record", ja: "合格詳細を見る", zh: "查看完整详情", es: "Ver detalle", fr: "Voir le dossier", de: "Details ansehen", pt: "Ver detalhes" }),
    allOffers: pickLang(lang, { ko: "전체 합격", en: "All Admits", ja: "全合格校", zh: "全部录取", es: "Todas admisiones", fr: "Toutes admissions", de: "Alle Zusagen", pt: "Todas aprovações" }),
    loadingMore: pickLang(lang, { ko: "불러오는 중...", en: "Loading...", ja: "読み込み中...", zh: "加载中..." }),
    showAllRem: (n: number) =>
      pickLang(lang, {
        ko: `남은 ${n.toLocaleString()}건 전부 펼치기`,
        en: `Load all ${n.toLocaleString()} remaining`,
        ja: `残り${n.toLocaleString()}件をすべて表示`,
        zh: `展开剩余 ${n.toLocaleString()} 条`,
      }),
    loadMoreRem: (n: number) =>
      pickLang(lang, {
        ko: `80건 더 불러오기 (남은 ${n.toLocaleString()}건)`,
        en: `Load 80 more (${n.toLocaleString()} left)`,
        ja: `さらに80件読み込む (残り${n.toLocaleString()}件)`,
        zh: `再加载 80 条 (剩余 ${n.toLocaleString()} 条)`,
      }),
    allShown: pickLang(lang, {
      ko: `${schoolName} 조건 일치 ${totalFiltered.toLocaleString()}건 모두 표시 중`,
      en: `Showing all ${totalFiltered.toLocaleString()} matching records for ${schoolName}`,
      ja: `${schoolName}の一致データ ${totalFiltered.toLocaleString()}件をすべて表示中`,
      zh: `已显示全部 ${totalFiltered.toLocaleString()} 条 ${schoolName} 匹配记录`,
    }),
    openRawPage: pickLang(lang, {
      ko: "로우 데이터 전용 페이지에서 크게 보기 →",
      en: "Explore in Full Raw DB Page →",
      ja: "ローデータ専用ページで詳しく見る →",
      zh: "在完整原始数据库页面查看 →",
    }),
    contributeCta: pickLang(lang, {
      ko: `나도 ${schoolShortName} 합격·복수합격 기록 남기기 →`,
      en: `Submit your ${schoolShortName} admission result →`,
      ja: `${schoolShortName}の合格・併願記録を投稿する →`,
      zh: `我也来分享 ${schoolShortName} 录取记录 →`,
    }),
  };

  return (
    <section id="school-raw-db" className="nb-box bg-white overflow-hidden">
      {/* Dark Header Ribbon */}
      <div className="bg-[#18181B] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-0.5 text-xs font-black">
            <Database className="w-3.5 h-3.5" />
            <span>{ui.badge}</span>
          </span>
          <h2 className="text-base sm:text-lg font-black tracking-tight">
            {ui.heading}
          </h2>
          <span className="rounded-md bg-white/10 border border-white/15 px-2.5 py-0.5 text-xs font-black tabular text-[#FDE047]">
            {loading ? ui.loadingShort : `${totalFiltered.toLocaleString()}${ui.countUnit}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={rawPageHref}
            className="rounded-lg bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] px-3 py-1.5 text-xs font-black"
          >
            {ui.openFull}
          </Link>
          <Link
            href={registerHref}
            className="rounded-lg bg-[#A3E635] hover:bg-[#bef264] text-[#111111] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>{ui.addRecord}</span>
          </Link>
        </div>
      </div>

      {/* Inline Filter Bar */}
      <div className="p-3.5 sm:p-4 bg-[#FAFAF9] border-b border-stone-200 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Enrolled vs Co-admit role pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setRoleFilter("ALL");
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                roleFilter === "ALL"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
              }`}
            >
              {ui.allInc} ({(stats?.total ?? totalFiltered).toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleFilter("ENROLLED");
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                roleFilter === "ENROLLED"
                  ? "text-white border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
              }`}
              style={roleFilter === "ENROLLED" ? { backgroundColor: schoolColor } : undefined}
            >
              ✓ {schoolShortName} {ui.enrolledBtn} ({(stats?.enrolled ?? 0).toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleFilter("CO_ADMIT");
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                roleFilter === "CO_ADMIT"
                  ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
              }`}
            >
              {ui.coAdmitBtn} ({(stats?.coAdmitOther ?? 0).toLocaleString()})
            </button>
          </div>

          {/* Year + Type + Specs + Search */}
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
              }}
              className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-bold"
            >
              <option value="ALL">{ui.allYears}</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  {y}{ui.yearSuffix}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
              }}
              className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-bold max-w-[145px]"
            >
              <option value="ALL">{ui.allTypes}</option>
              {typeFacets.map((t) => (
                <option key={t.label} value={t.label}>
                  {t.label} ({t.count})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setSpecsOnly((v) => !v);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer ${
                specsOnly
                  ? "bg-[#38BDF8] text-[#111111] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300"
              }`}
            >
              {ui.specsOnly}
            </button>

            <button
              type="button"
              onClick={() => setShuffleSeed(Math.floor(Math.random() * 999_999) + 1)}
              className="rounded-lg border border-stone-300 bg-white hover:border-[#18181B] px-2.5 py-1 text-xs font-black text-stone-700 inline-flex items-center gap-1 cursor-pointer"
              title={isKo ? "랜덤 다시 섞기" : "Shuffle"}
            >
              <Shuffle className="w-3 h-3" />
              <span>{isKo ? "섞기" : "Shuffle"}</span>
            </button>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                }}
                placeholder={ui.searchPh}
                className="rounded-lg border border-stone-300 bg-white pl-8 pr-2.5 py-1 text-xs font-bold w-48 focus:outline-none focus:border-[#18181B]"
              />
            </div>
          </div>
        </div>

        {/* Companion Co-Admitted Schools Strip */}
        {stats && stats.topCompanions.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/80 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-black text-stone-500">{ui.narrowPair}</span>
              {stats.topCompanions.map((comp) => {
                const active = companionSlug === comp.slug;
                return (
                  <button
                    key={comp.slug}
                    type="button"
                    onClick={() => {
                      setCompanionSlug(active ? null : comp.slug);
                    }}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-bold cursor-pointer transition ${
                      active
                        ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                        : "bg-white hover:bg-[#FEF9C3] border-stone-200 hover:border-[#18181B] text-stone-700"
                    }`}
                  >
                    {active ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3 text-stone-400" />}
                    {comp.logoUrl && (
                      <span className="w-3.5 h-3.5 rounded bg-white p-[1px] inline-flex items-center justify-center shrink-0">
                        <img
                          src={comp.logoUrl}
                          alt={comp.shortName}
                          loading="lazy"
                          className="w-full h-full object-contain"
                        />
                      </span>
                    )}
                    <span>{comp.name}</span>
                    <span className="opacity-70 tabular">({comp.count})</span>
                  </button>
                );
              })}
            </div>

            {activeCompanion && (
              <Link
                href={`/vs/${encodeURIComponent(schoolSlug)}-vs-${encodeURIComponent(
                  activeCompanion.slug
                )}`}
                className="inline-flex items-center gap-1 rounded-md bg-[#18181B] text-[#FDE047] px-2.5 py-1 text-[11px] font-black shrink-0"
              >
                <BarChart3 className="w-3 h-3" />
                <span>
                  {schoolShortName} vs {activeCompanion.shortName} {ui.statsSuffix}
                </span>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Table Content */}
      {loading ? (
        <div className="p-4 sm:p-6 space-y-2">
          <div className="text-center text-xs font-bold text-stone-500 pb-1">
            {ui.loadingMsg}
          </div>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-11 rounded-lg bg-stone-100 animate-pulse" />
          ))}
        </div>
      ) : totalFiltered === 0 ? (
        <div className="p-10 text-center space-y-3">
          <div className="text-sm font-black text-stone-700">
            {(stats?.total ?? 0) === 0 ? ui.emptyFirst : ui.emptyFilter}
          </div>
          <Link
            href={registerHref}
            className="nb-btn inline-flex items-center gap-1.5 bg-[#A3E635] text-[#111111] px-4 py-2 text-xs font-black"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>{ui.firstCta}</span>
          </Link>
        </div>
      ) : (
        <>
          {/* Mobile Zero-Horizontal-Scroll Card Feed (< 768px) */}
          <div className="lg:hidden divide-y divide-stone-200">
            {visibleRows.map((row) => {
              const isExpanded = expandedId === row.id;
              const specTags = [
                row.gpa ? `${isKo ? "내신/GPA" : "GPA"} ${row.gpa}` : null,
                row.testScore || null,
                row.apIb || null,
              ].filter(Boolean) as string[];
              const regDisplay = row.registeredNameLocalized
                ? formatUniversityName(row.registeredNameLocalized, lang, row.registeredRegion)
                : row.registeredUniversity;

              return (
                <article
                  key={`m-school-${row.id}`}
                  onClick={() => setExpandedId(isExpanded ? null : row.id)}
                  className={`p-3.5 space-y-2 cursor-pointer transition ${
                    isExpanded ? "bg-[#FEFCE8]" : "bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-xs font-black text-stone-800 tabular">{row.year}</span>
                      <span className="rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700">
                        {row.admissionType && row.admissionType !== "-" ? row.admissionType : ui.generalRound}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-black tabular border ${
                          row.offerCount >= 4
                            ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                            : row.offerCount === 3
                            ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                            : row.offerCount === 2
                            ? "bg-sky-50 text-sky-900 border-sky-200"
                            : "bg-stone-50 text-stone-500 border-stone-200"
                        }`}
                      >
                        {row.offerCount >= 2 ? `${row.offerCount}${ui.offersSuffix}` : ui.singleOffer}
                      </span>
                    </div>
                    <Link
                      href={row.detailHref}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-black text-[#111111] shrink-0"
                    >
                      <span>{ui.detailBtn}</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>

                  <div className="flex items-start gap-2">
                    <UniversityEmblem
                      shortName={row.registeredShort}
                      color={row.registeredColor}
                      logoUrl={row.registeredLogoUrl}
                      countryCode={row.registeredCountryCode}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[14.5px] font-black text-[#111111] flex items-center gap-1 flex-wrap break-words">
                        <span>{regDisplay}</span>
                        {row.verified && <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                      </div>
                      <div className="text-xs font-semibold text-stone-500 break-words">{row.major}</div>
                    </div>
                  </div>

                  {row.alsoAdmitted.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[11px] font-black text-stone-400">{ui.alsoAdmitted}</span>
                      {row.alsoAdmitted.map((other) => {
                        const isCurrentSchool = other.slug?.toLowerCase() === schoolSlug.toLowerCase();
                        return (
                          <span
                            key={`m-${row.id}-${other.name}`}
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold ${
                              isCurrentSchool
                                ? "bg-[#FEF08A] border-[#18181B] text-[#111111] font-black"
                                : "bg-white border-stone-200 text-stone-700"
                            }`}
                          >
                            {other.logoUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={other.logoUrl}
                                alt={other.shortName}
                                loading="lazy"
                                className="w-3.5 h-3.5 object-contain shrink-0"
                              />
                            )}
                            <span>{other.shortName}</span>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {(specTags.length > 0 || row.scholarship) && (
                    <div className="flex flex-wrap gap-1">
                      {specTags.map((sp, i) => (
                        <span
                          key={i}
                          className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[11px] font-bold text-sky-900"
                        >
                          {sp}
                        </span>
                      ))}
                      {row.scholarship && (
                        <span className="rounded bg-lime-100 border border-lime-300 px-1.5 py-0.5 text-[11px] font-bold text-lime-900">
                          {row.scholarship}
                        </span>
                      )}
                    </div>
                  )}

                  {row.review && (
                    <p className={`text-[13px] font-medium text-stone-700 leading-relaxed break-words ${isExpanded ? "" : "line-clamp-3"}`}>
                      {row.review}
                    </p>
                  )}
                </article>
              );
            })}
          </div>

          {/* Desktop Full Table (>= 1024px, 100% width, zero horizontal scroll) */}
          <div className="hidden lg:block overflow-hidden">
            <table className="w-full table-fixed text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFAF9] border-b border-stone-200 text-[11px] font-black text-stone-500">
                  <th className="py-2.5 px-2.5 w-[5%]">{ui.colYear}</th>
                  <th className="py-2.5 px-2 w-[8.5%]">{ui.colRound}</th>
                  <th className="py-2.5 px-2 w-[7%]">{ui.colOffers}</th>
                  <th className="py-2.5 px-2.5 w-[18%]">{ui.colEnrolled}</th>
                  <th className="py-2.5 px-2.5 w-[17.5%]">{ui.colAlso}</th>
                  <th className="py-2.5 px-2.5 w-[15%]">{ui.colSpecs}</th>
                  <th className="py-2.5 px-2.5 w-[24%]">{ui.colReview}</th>
                  <th className="py-2.5 px-1.5 w-[5%]" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs">
                {visibleRows.map((row) => {
                  const isExpanded = expandedId === row.id;
                  const specTags = [
                    row.gpa ? `${isKo ? "내신/GPA" : "GPA"} ${row.gpa}` : null,
                    row.testScore || null,
                    row.apIb || null,
                  ].filter(Boolean) as string[];
                  const regDisplay = row.registeredNameLocalized
                    ? formatUniversityName(row.registeredNameLocalized, lang, row.registeredRegion)
                    : row.registeredUniversity;

                  return (
                    <Fragment key={row.id}>
                      <tr
                        onClick={() => setExpandedId(isExpanded ? null : row.id)}
                        className={`cursor-pointer transition ${
                          isExpanded ? "bg-[#FEFCE8]" : "hover:bg-stone-50"
                        }`}
                      >
                        <td className="py-2.5 px-2.5 font-black tabular text-stone-800 align-top">
                          {row.year}
                        </td>
                        <td className="py-2.5 px-2 align-top">
                          <span className="inline-block rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700 break-words max-w-full">
                            {row.admissionType && row.admissionType !== "-" ? row.admissionType : ui.generalRound}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 align-top">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-black tabular border break-words ${
                              row.offerCount >= 4
                                ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                                : row.offerCount === 3
                                ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                                : row.offerCount === 2
                                ? "bg-sky-50 text-sky-900 border-sky-200"
                                : "bg-stone-50 text-stone-500 border-stone-200"
                            }`}
                          >
                            {row.offerCount >= 2 ? `${row.offerCount}${ui.offersSuffix}` : ui.singleOffer}
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 align-top">
                          <div className="flex items-start gap-2 min-w-0">
                            <UniversityEmblem
                              shortName={row.registeredShort}
                              color={row.registeredColor}
                              logoUrl={row.registeredLogoUrl}
                              countryCode={row.registeredCountryCode}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-black text-[#111111] flex items-center gap-1 flex-wrap leading-snug break-words">
                                <span className="break-words">{regDisplay}</span>
                                {row.verified && (
                                  <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                )}
                              </div>
                              <div className="text-[11px] font-semibold text-stone-500 break-words">
                                {row.major}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 align-top">
                          {row.alsoAdmitted.length > 0 ? (
                            <div className="flex flex-wrap gap-1 min-w-0">
                              {row.alsoAdmitted.map((other) => {
                                const isCurrentSchool =
                                  other.slug?.toLowerCase() === schoolSlug.toLowerCase();
                                return (
                                  <span
                                    key={`${row.id}-${other.name}`}
                                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold max-w-full break-words ${
                                      isCurrentSchool
                                        ? "bg-[#FEF08A] border-[#18181B] text-[#111111] font-black"
                                        : "bg-white border-stone-200 text-stone-700"
                                    }`}
                                  >
                                    {other.logoUrl && (
                                      <img
                                        src={other.logoUrl}
                                        alt={other.shortName}
                                        loading="lazy"
                                        className="w-3.5 h-3.5 object-contain shrink-0"
                                      />
                                    )}
                                    <span className="break-words">{other.shortName}</span>
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-[11px] text-stone-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 align-top">
                          <div className="flex flex-wrap gap-1 min-w-0">
                            {specTags.slice(0, 2).map((sp, i) => (
                              <span
                                key={i}
                                className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[11px] font-bold text-sky-900 break-words max-w-full"
                              >
                                {sp}
                              </span>
                            ))}
                            {row.scholarship && (
                              <span className="rounded bg-lime-100 border border-lime-300 px-1.5 py-0.5 text-[11px] font-bold text-lime-900 break-words max-w-full">
                                {row.scholarship}
                              </span>
                            )}
                            {specTags.length === 0 && !row.scholarship && (
                              <span className="text-[11px] text-stone-400">-</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 align-top text-stone-700 font-medium leading-relaxed">
                          <p className="line-clamp-3 [overflow-wrap:anywhere]">
                            {row.review || <span className="text-stone-400">—</span>}
                          </p>
                        </td>
                        <td className="py-2.5 px-2 align-top text-center">
                          <div className="inline-flex items-center gap-0.5">
                            <Link
                              href={row.detailHref}
                              onClick={(e) => e.stopPropagation()}
                              className="p-1 rounded hover:bg-stone-200 text-stone-500 hover:text-[#111111]"
                              title={ui.detailTitle}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-[#111111]" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
                            )}
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-[#FEFCE8]/80">
                          <td colSpan={8} className="px-4 py-3.5 border-t border-amber-200">
                            <div className="space-y-2.5 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[11px] font-black">
                                    {row.year}{ui.yearSuffix} · {row.admissionType}
                                  </span>
                                  <span className="font-black text-[#111111]">
                                    {ui.finalChoice} {regDisplay} ({row.major})
                                  </span>
                                </div>
                                <Link
                                  href={row.detailHref}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#18181B] bg-white hover:bg-[#FDE047] px-2.5 py-1 text-[11px] font-black"
                                >
                                  <span>{ui.viewDetailFull}</span>
                                  <ExternalLink className="w-3 h-3" />
                                </Link>
                              </div>

                              {row.alsoAdmitted.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-black text-stone-500">
                                    {ui.allOffers} ({row.offerCount}{ui.offersSuffix}):
                                  </span>
                                  <span className="inline-flex items-center gap-1 rounded bg-[#18181B] text-white px-2 py-0.5 text-[11px] font-black">
                                    ✓ {regDisplay}
                                  </span>
                                  {row.alsoAdmitted.map((other) => (
                                    <span
                                      key={other.name}
                                      className="inline-flex items-center gap-1 rounded bg-white border border-stone-300 px-2 py-0.5 text-[11px] font-bold text-stone-700"
                                    >
                                      {other.logoUrl && (
                                        <img
                                          src={other.logoUrl}
                                          alt={other.shortName}
                                          loading="lazy"
                                          className="w-3.5 h-3.5 object-contain"
                                        />
                                      )}
                                      <span>{other.name}</span>
                                    </span>
                                  ))}
                                </div>
                              )}

                              {row.review && (
                                <div className="rounded-lg bg-white border border-stone-200 p-3 text-xs font-medium text-stone-800 leading-relaxed whitespace-pre-line">
                                  {row.review}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Footer: Blur Paywall OR Expand All + Dedicated Page + Contribute CTA */}
          {isUnivPaywallGated ? (
            <div className="relative bg-[#FAFAF9] border-t border-stone-200">
              {records.slice(FREE_UNIV_RAW_LIMIT, FREE_UNIV_RAW_LIMIT + 3).length > 0 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none blur-[4.5px] opacity-65 divide-y divide-stone-200 bg-white px-4"
                >
                  {records.slice(FREE_UNIV_RAW_LIMIT, FREE_UNIV_RAW_LIMIT + 3).map((teaser) => (
                    <div
                      key={`u-blur-${teaser.id}`}
                      className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-bold text-stone-500">{teaser.year}</span>
                        <span className="font-black text-[#111111]">{teaser.registeredUniversity}</span>
                        <span className="text-stone-600 font-bold">{teaser.major}</span>
                      </div>
                      <span className="text-stone-500 truncate max-w-[240px]">
                        {teaser.review || "합격자 스펙 및 선택 사유 원문"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="px-4 py-5 -mt-10 relative z-10 bg-gradient-to-t from-[#FAFAF9] via-[#FAFAF9]/95 to-transparent pt-12">
                <SoftBlurPaywallCard
                  source="univ_raw"
                  lockedCount={remaining}
                  totalCount={totalFiltered}
                  contextLabel={schoolName}
                  compact
                />
              </div>
            </div>
          ) : (
            <div className="px-4 py-3 bg-[#FAFAF9] border-t border-stone-200 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {remaining > 0 ? (
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void handleLoadMore(Math.min(remaining, 80))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#18181B] bg-[#18181B] text-[#FDE047] disabled:opacity-50 px-3.5 py-1.5 text-xs font-black cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {loadingMore
                        ? ui.loadingMore
                        : remaining <= 80
                        ? ui.showAllRem(remaining)
                        : ui.loadMoreRem(remaining)}
                    </span>
                  </button>
                ) : (
                  <span className="font-bold text-stone-500">
                    {ui.allShown}
                  </span>
                )}
                <Link
                  href={rawPageHref}
                  className="rounded-lg border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] px-3 py-1.5 text-xs font-black"
                >
                  {ui.openRawPage}
                </Link>
              </div>

              <Link
                href={registerHref}
                className="inline-flex items-center gap-1 font-black text-[#111111] hover:underline"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>{ui.contributeCta}</span>
              </Link>
            </div>
          )}
        </>
      )}
    </section>
  );
}
