"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Search,
  UserPlus,
  MessageSquare,
  CheckCircle2,
  X,
  Coffee,
  Sparkles,
  Globe,
  Star,
  Shuffle,
} from "lucide-react";
import { useApp } from "./AppContext";
import { useRouteLang } from "./usePageEffectiveLang";
import UniversityEmblem from "./UniversityEmblem";
import { pickLang } from "@/lib/siteTranslations";
import {
  PURPOSE_LABELS,
  type ConnectMentor,
  type ConnectPurposeKey,
} from "@/lib/connectTypes";
import type { Lang } from "@/lib/types";

type PublicMentor = Omit<ConnectMentor, "privateContact" | "passwordHash" | "authorTokenHash">;

function pick4(obj: { ko: string; en: string; ja: string; zh: string }, lang: Lang): string {
  if (lang === "ko") return obj.ko;
  if (lang === "ja") return obj.ja;
  if (lang === "zh") return obj.zh;
  return obj.en;
}

function formatStatusLabel(status: ConnectMentor["academicStatus"], isKo: boolean): string {
  if (status === "graduated") return isKo ? "졸업생" : "Alumni";
  if (status === "leave") return isKo ? "휴학 중" : "On Leave";
  if (status === "admit") return isKo ? "합격생" : "Admitted";
  return isKo ? "재학생" : "Current Student";
}

function formatPriceBadge(priceKrw: number, isKo: boolean): string {
  if (!priceKrw || priceKrw <= 0) return isKo ? "무료 Q&A · 협의" : "Free Q&A / Flexible";
  if (isKo) return `커피챗 참고 ${priceKrw.toLocaleString()}원`;
  const usd = Math.max(5, Math.round(priceKrw / 1350));
  return `Coffee Chat ~$${usd}`;
}

export default function ConnectHubClient({
  initialMentors,
  initialTotal,
  initialCatalogTotal,
  initialHasMore,
  initialPurposeCounts,
  initialRegionCounts,
  initialSeed = 1,
}: {
  initialMentors: PublicMentor[];
  initialTotal: number;
  initialCatalogTotal: number;
  initialHasMore: boolean;
  initialPurposeCounts: Record<string, number>;
  initialRegionCounts: Record<string, number>;
  initialSeed?: number;
}) {
  const { lang: appLang } = useApp();
  const routeLang = useRouteLang();
  const lang: Lang = routeLang || appLang || "ko";
  const isKo = lang === "ko";

  const [region, setRegion] = useState<string>("all");
  const [purpose, setPurpose] = useState<string>("all");
  const [sort, setSort] = useState<"random" | "active" | "latest">("random");
  const [seed, setSeed] = useState<number>(initialSeed);
  const [schoolFilter, setSchoolFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [debouncedQ, setDebouncedQ] = useState<string>("");
  const [urlHydrated, setUrlHydrated] = useState(false);

  const [mentors, setMentors] = useState<PublicMentor[]>(initialMentors);
  const [total, setTotal] = useState<number>(initialTotal);
  const [catalogTotal] = useState<number>(initialCatalogTotal);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [purposeCounts, setPurposeCounts] = useState<Record<string, number>>(initialPurposeCounts);
  const [regionCounts, setRegionCounts] = useState<Record<string, number>>(initialRegionCounts);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const cacheRef = useRef(
    new globalThis.Map<
      string,
      {
        ts: number;
        mentors: PublicMentor[];
        total: number;
        hasMore: boolean;
        purposeCounts: Record<string, number>;
        regionCounts: Record<string, number>;
      }
    >([
      [
        `all|all|random|${initialSeed}||`,
        {
          ts: Date.now(),
          mentors: initialMentors,
          total: initialTotal,
          hasMore: initialHasMore,
          purposeCounts: initialPurposeCounts,
          regionCounts: initialRegionCounts,
        },
      ],
    ])
  );
  const ssrConsumedRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const r = sp.get("region");
    if (r) setRegion(r);
    const p = sp.get("purpose");
    if (p) setPurpose(p);
    const st = sp.get("sort");
    if (st === "active" || st === "latest" || st === "random") setSort(st);
    const s = sp.get("school");
    if (s) setSchoolFilter(s);
    const q = sp.get("q");
    if (q) {
      setSearchQuery(q);
      setDebouncedQ(q);
    }
    setUrlHydrated(true);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(searchQuery.trim()), 200);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    if (typeof window === "undefined" || !urlHydrated) return;
    try {
      const url = new URL(window.location.href);
      if (region !== "all") url.searchParams.set("region", region);
      else url.searchParams.delete("region");
      if (purpose !== "all") url.searchParams.set("purpose", purpose);
      else url.searchParams.delete("purpose");
      if (schoolFilter) url.searchParams.set("school", schoolFilter);
      else url.searchParams.delete("school");
      if (debouncedQ) url.searchParams.set("q", debouncedQ);
      else url.searchParams.delete("q");
      const nextHref = `${url.pathname}${url.search}${url.hash}`;
      const curHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextHref !== curHref) window.history.replaceState(window.history.state, "", nextHref);
    } catch {
      // ignore
    }
  }, [urlHydrated, region, purpose, schoolFilter, debouncedQ]);

  const fetchMentors = useCallback(
    async (offset: number, append: boolean) => {
      const cacheKey = `${region}|${purpose}|${sort}|${seed}|${schoolFilter}|${debouncedQ}`;
      if (!append && offset === 0) {
        const hit = cacheRef.current.get(cacheKey);
        if (hit && Date.now() - hit.ts < 60_000) {
          setMentors(hit.mentors);
          setTotal(hit.total);
          setHasMore(hit.hasMore);
          setPurposeCounts(hit.purposeCounts);
          setRegionCounts(hit.regionCounts);
          setLoading(false);
          return;
        }
      }

      if (append) setLoadingMore(true);
      else setLoading(true);

      try {
        const sp = new URLSearchParams();
        sp.set("region", region);
        sp.set("purpose", purpose);
        sp.set("sort", sort);
        if (sort === "random") sp.set("seed", String(seed));
        sp.set("offset", String(offset));
        sp.set("limit", "24");
        if (schoolFilter) sp.set("school", schoolFilter);
        if (debouncedQ) sp.set("q", debouncedQ);

        const res = await fetch(`/api/connect?${sp.toString()}`);
        const json = await res.json();
        if (json?.success) {
          const list: PublicMentor[] = json.mentors || [];
          setMentors((prev) => (append ? [...prev, ...list] : list));
          setTotal(Number(json.total) || 0);
          setHasMore(Boolean(json.hasMore));
          if (json.purposeCounts) setPurposeCounts(json.purposeCounts);
          if (json.regionCounts) setRegionCounts(json.regionCounts);
          if (!append && offset === 0) {
            cacheRef.current.set(cacheKey, {
              ts: Date.now(),
              mentors: list,
              total: Number(json.total) || 0,
              hasMore: Boolean(json.hasMore),
              purposeCounts: json.purposeCounts || {},
              regionCounts: json.regionCounts || {},
            });
          }
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [region, purpose, sort, seed, schoolFilter, debouncedQ]
  );

  useEffect(() => {
    if (!urlHydrated) return;
    const key = `${region}|${purpose}|${sort}|${seed}|${schoolFilter}|${debouncedQ}`;
    if (!ssrConsumedRef.current && key === `all|all|random|${initialSeed}||`) {
      ssrConsumedRef.current = true;
      return;
    }
    ssrConsumedRef.current = true;
    fetchMentors(0, false);
  }, [urlHydrated, region, purpose, sort, seed, schoolFilter, debouncedQ, initialSeed, fetchMentors]);

  const purposeKeys: Array<ConnectPurposeKey | "all"> = [
    "all",
    "admissions",
    "abroad",
    "med",
    "career",
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 py-5 sm:py-7 space-y-5">
      {/* FOUNDER-MISSION HERO */}
      <section className="nb-box bg-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#FDE047] border border-[#18181B] px-2.5 py-0.5 text-[11px] font-black text-[#111111]">
              <Coffee className="w-3.5 h-3.5" />
              <span>CROSSADMIT CONNECT · {catalogTotal.toLocaleString()}</span>
            </span>
            <span className="text-[11px] font-bold text-stone-500">
              {isKo ? "얼굴 비공개 · 익명 안전 연결 · 로그인 없음" : "No Face Photos · Safe Anonymous Connect · No Login"}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-[#111111]">
            {pickLang(lang, {
              ko: "점수표 말고, 그 학과 진짜 선배에게 직접 물어보세요",
              en: "Talk to a Real Student in That Major Before You Decide",
              ja: "偏差値だけでなく、その学部の先輩に直接聞いて決めよう",
              zh: "别只看分数线，直接向该专业在读前辈请教",
            })}
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 font-medium leading-relaxed">
            {pickLang(lang, {
              ko: "인생을 결정하는 학교와 학과, 단 한 명의 재학생도 못 만나보고 고르지 마세요. 한국 대학 입시·학과 탐색부터 미국·영국 유학·MBA·교환학생까지 실제 선배에게 1:1로 질문하고 커피챗을 요청할 수 있습니다.",
              en: "Don't choose your university and major from rankings alone. Connect 1-on-1 with real students and alumni across Korea, US, UK, MBA & exchange programs.",
              ja: "韓国入試・学部選びからアメリカ・イギリス留学・MBA・交換留学まで、実際の在学生・卒業生に1対1で相談できます。",
              zh: "覆盖韩国升学选专业及美英留学、MBA与交换生，直接向真实在读生与校友发起 1对1 匿名咨询。",
            })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/connect/apply"
            className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2.5 text-xs sm:text-sm font-black inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" />
            <span>
              {isKo ? "30초 선배 멘토 등록하기" : "Become a Mentor (30s)"}
            </span>
          </Link>
          <Link
            href="/lounge"
            className="rounded-xl border border-stone-300 bg-[#FAFAF9] hover:border-[#18181B] px-3.5 py-2.5 text-xs font-bold text-stone-700 inline-flex items-center gap-1.5 transition"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{isKo ? "공개 커뮤니티" : "Public Board"}</span>
          </Link>
        </div>
      </section>

      {/* SLIM 2-ROW FILTER BAR */}
      <section className="nb-box bg-white p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { k: "all", label: isKo ? `🌍 전체 (${regionCounts.all || catalogTotal})` : `🌍 All (${regionCounts.all || catalogTotal})` },
              { k: "KR", label: isKo ? `🇰🇷 한국 (${regionCounts.KR || 0})` : `🇰🇷 Korea (${regionCounts.KR || 0})` },
              { k: "US", label: isKo ? `🇺🇸 미국·북미 (${regionCounts.US || 0})` : `🇺🇸 US/CA (${regionCounts.US || 0})` },
              { k: "EU_UK", label: isKo ? `🇬🇧 영국·유럽 (${regionCounts.EU_UK || 0})` : `🇬🇧 UK/EU (${regionCounts.EU_UK || 0})` },
              { k: "INTL", label: isKo ? `✈️ 해외 전체 (${regionCounts.INTL || 0})` : `✈️ International (${regionCounts.INTL || 0})` },
            ].map((reg) => (
              <button
                key={reg.k}
                type="button"
                onClick={() => {
                  setRegion(reg.k);
                  setSchoolFilter("");
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer transition ${
                  region === reg.k && !schoolFilter
                    ? "bg-[#18181B] text-[#FDE047]"
                    : "bg-stone-100 text-stone-600 hover:text-[#111111]"
                }`}
              >
                {reg.label}
              </button>
            ))}

            {schoolFilter && (
              <button
                type="button"
                onClick={() => setSchoolFilter("")}
                className="rounded-lg bg-[#FEF9C3] border border-[#18181B] px-2.5 py-1.5 text-xs font-black text-[#111111] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>🏫 {schoolFilter}</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isKo ? "학교·학과·키워드 검색 (예: 경영, 간호, MBA, 연세대)" : "Search school, major, MBA, CS..."
              }
              className="w-full rounded-lg border border-stone-200 bg-[#FAFAF9] pl-8 pr-3 py-1.5 text-xs font-medium focus:outline-none focus:border-[#18181B]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {purposeKeys.map((k) => {
              const active = purpose === k;
              const cnt = purposeCounts[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPurpose(k)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold whitespace-nowrap cursor-pointer transition inline-flex items-center gap-1 ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                      : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                  }`}
                >
                  <span>{pick4(PURPOSE_LABELS[k], lang)}</span>
                  {typeof cnt === "number" && cnt > 0 && (
                    <span className={`text-[10px] font-mono ${active ? "text-[#FDE047]/80" : "text-stone-400"}`}>
                      {cnt}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSort("random");
                setSeed(Math.floor(Math.random() * 999_999) + 1);
              }}
              className="rounded-lg border border-stone-300 bg-[#FAFAF9] hover:border-[#18181B] px-2.5 py-1 text-xs font-black text-[#111111] inline-flex items-center gap-1 cursor-pointer transition"
            >
              <Shuffle className="w-3 h-3" />
              <span>{isKo ? "다시 섞기" : "Shuffle"}</span>
            </button>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "random" | "active" | "latest")}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-700"
            >
              <option value="random">{isKo ? "🔀 랜덤순" : "🔀 Random"}</option>
              <option value="active">{isKo ? "후기·활동순" : "Most Active"}</option>
              <option value="latest">{isKo ? "최신 등록순" : "Newest"}</option>
            </select>
          </div>
        </div>
      </section>

      {/* MENTOR CARD GRID */}
      {loading && mentors.length === 0 ? (
        <div className="nb-box bg-white p-10 text-center text-xs font-bold text-stone-500">
          {isKo ? "선배 목록을 불러오는 중..." : "Loading mentors..."}
        </div>
      ) : mentors.length === 0 ? (
        <div className="nb-box bg-white p-10 text-center space-y-3">
          <p className="text-sm font-bold text-stone-600">
            {isKo
              ? "조건에 맞는 선배가 아직 없습니다. 검색어를 바꾸거나 직접 첫 선배가 되어보세요!"
              : "No mentors matched this filter yet."}
          </p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRegion("all");
                setPurpose("all");
                setSchoolFilter("");
                setSearchQuery("");
              }}
              className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700 cursor-pointer"
            >
              {isKo ? "필터 초기화" : "Reset Filters"}
            </button>
            <Link
              href="/connect/apply"
              className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black"
            >
              {isKo ? "이 학교 첫 선배 등록 →" : "Be the first mentor →"}
            </Link>
          </div>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 md:grid-cols-2 gap-4 transition-opacity duration-150 ${
            loading ? "opacity-55 pointer-events-none" : "opacity-100"
          }`}
        >
          {mentors.map((m, idx) => {
            const ps = m.primarySchool;
            const schoolName = isKo ? ps.name.ko : ps.name.en || ps.name.ko;
            const coAdmitted = m.schools.filter(
              (s) => s !== ps && (s.status === "admitted" || s.status === "enrolled" || s.status === "graduated")
            );
            const displayTags = isKo ? m.tagsKo : m.tagsEn.length ? m.tagsEn : m.tagsKo;

            return (
              <React.Fragment key={m.id}>
                <Link
                  href={`/connect/${encodeURIComponent(m.id)}`}
                  className="nb-box bg-white p-4 sm:p-5 flex flex-col justify-between gap-3.5 ca-board-row group"
                >
                <div className="space-y-3">
                  {/* Top Header: Official School Logo Avatar (ZERO face photos!) + Identity */}
                  <div className="flex items-start gap-3">
                    <UniversityEmblem
                      shortName={ps.shortName}
                      color={ps.color}
                      logoUrl={ps.logoUrl}
                      countryCode={ps.countryCode}
                      size="md"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm sm:text-base font-black text-[#111111] group-hover:underline truncate">
                          {schoolName}
                        </span>
                        {m.tier === "live_2026" && (
                          <span className="rounded bg-[#A3E635] border border-[#18181B] px-1.5 py-0.5 text-[10px] font-black text-[#111111]">
                            NEW 2027
                          </span>
                        )}
                        {m.verifiedSchool && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 text-[10px] font-black text-emerald-950">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            <span>{isKo ? "학교 인증" : "Verified"}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-stone-600">
                        <span className="text-[#111111] font-black">{ps.major}</span>
                        <span>·</span>
                        <span>{m.nickname}</span>
                        <span className="rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[10px] font-bold text-stone-600">
                          {formatStatusLabel(m.academicStatus, isKo)}
                        </span>
                        {ps.countryCode !== "KR" && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-sky-100 border border-sky-200 px-1.5 py-0.5 text-[10px] font-black text-sky-900">
                            <Globe className="w-2.5 h-2.5" />
                            <span>{ps.countryCode}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Co-Admitted Schools Strip */}
                  {coAdmitted.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 text-[11px]">
                      <span className="font-bold text-stone-400">
                        {isKo ? "동시합격:" : "Also admitted:"}
                      </span>
                      {coAdmitted.slice(0, 3).map((co, idx) => (
                        <span
                          key={`${m.id}-co-${idx}`}
                          className="rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 font-bold text-stone-700"
                        >
                          {isKo ? co.shortName || co.name.ko : co.shortName || co.name.en}
                        </span>
                      ))}
                      {coAdmitted.length > 3 && (
                        <span className="text-stone-400 font-bold">+{coAdmitted.length - 3}</span>
                      )}
                    </div>
                  )}

                  {/* Greeting / Intro Snippet */}
                  {(m.greeting || m.intro) && (
                    <p className="text-xs sm:text-[13px] text-stone-700 leading-relaxed line-clamp-2 break-words">
                      {m.greeting || m.intro}
                    </p>
                  )}

                  {/* Consultation Topic Chips */}
                  {displayTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {displayTags.slice(0, 4).map((tg) => (
                        <span
                          key={tg}
                          className="rounded-md bg-[#FAFAF9] border border-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-600"
                        >
                          {tg}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer Row */}
                <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-stone-500 font-bold">
                    <span>{formatPriceBadge(m.priceKrw, isKo)}</span>
                    {m.reviews.length > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-amber-700 font-black">
                        <Star className="w-3 h-3 fill-current" />
                        <span>{isKo ? `후기 ${m.reviews.length}` : `${m.reviews.length} reviews`}</span>
                      </span>
                    )}
                  </div>
                  <span className="font-black text-[#111111] group-hover:translate-x-0.5 transition inline-flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>{isKo ? "연결 요청 →" : "Connect →"}</span>
                  </span>
                </div>
                </Link>

                {idx === 5 && (
                  <div className="md:col-span-2 rounded-2xl border-2 border-[#18181B] bg-[#FEFCE8] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-[3px_3px_0_#18181B]">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#A3E635] border border-[#18181B] px-2 py-0.5 text-[10px] font-black text-[#111111]">
                          {isKo ? "로그인 없음 · 30초 등록 · 전체 DB 30일 무료" : "NO LOGIN · 30s · FREE 30-DAY FULL DB"}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-black text-[#111111]">
                        {isKo
                          ? "☕ 대학생·합격생·졸업생이라면 내 학교·학과 선배 프로필을 직접 올려보세요!"
                          : "☕ Student, admit, or alum? List your own department mentor profile in 30 seconds!"}
                      </h3>
                      <p className="text-xs text-stone-600 font-medium">
                        {isKo
                          ? "얼굴 사진·실명·연락처는 절대 공개되지 않으며, 등록 후 언제든 비밀번호로 프로필을 내릴 수 있습니다."
                          : "No face photos or public contact info ever — and you can delete your profile anytime."}
                      </p>
                    </div>
                    <Link
                      href={`/connect/apply${schoolFilter ? `?school=${encodeURIComponent(schoolFilter)}` : ""}`}
                      className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2.5 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 shrink-0"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{isKo ? "내 선배 프로필 올리기 →" : "Publish My Profile →"}</span>
                    </Link>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Load More */}
      {hasMore && !loading && (
        <div className="text-center pt-1">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => fetchMentors(mentors.length, true)}
            className="nb-btn bg-white hover:bg-[#FDE047] text-[#111111] px-6 py-2.5 text-xs sm:text-sm font-black cursor-pointer"
          >
            {loadingMore
              ? isKo
                ? "불러오는 중..."
                : "Loading..."
              : isKo
              ? `선배 더 보기 (${mentors.length} / ${total.toLocaleString()})`
              : `Load More (${mentors.length} / ${total.toLocaleString()})`}
          </button>
        </div>
      )}
    </main>
  );
}
