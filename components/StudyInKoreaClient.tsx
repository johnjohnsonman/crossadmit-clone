"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Search,
  Globe2,
  Award,
  Stethoscope,
  MapPin,
  Building2,
  ArrowRight,
  Bell,
  LayoutGrid,
  Table2,
  ExternalLink,
} from "lucide-react";
import { useApp } from "./AppContext";
import { pickText } from "@/lib/i18n";
import UniversityEmblem from "./UniversityEmblem";
import type { CoreLang, UniversityProfile } from "@/lib/types";

export interface StudyInKoreaComparison {
  pairSlug: string;
  leftSlug: string;
  rightSlug: string;
  leftName: { ko: string; en: string; zh: string; ja: string };
  rightName: { ko: string; en: string; zh: string; ja: string };
  leftShort: string;
  rightShort: string;
  leftColor: string;
  rightColor: string;
  leftPct: number;
  rightPct: number;
  totalAdmitted: number;
}

const COPY: Record<
  CoreLang,
  {
    badge: string;
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    englishOnly: string;
    gksOnly: string;
    medOnly: string;
    seoulOnly: string;
    compareHeading: string;
    calendarHeading: string;
    directoryHeading: string;
    openLounge: string;
    compareVsSnu: string;
  }
> = {
  ko: {
    badge: "STUDY IN KOREA · 2027 GLOBAL ARCHIVE",
    title: "한국 유학 대학 통합 데이터베이스 (Study in Korea)",
    subtitle:
      "국내 주요 72개 대학의 영어트랙, GKS 정부초청장학금, TOPIK 요건, 등록금 범위, 외국인 전형 공지 D-Day와 실제 동시합격 선택 통계를 한곳에서 비교하세요.",
    searchPlaceholder: "대학명(한/영/중/일) 또는 도시 검색...",
    englishOnly: "영어트랙 운영",
    gksOnly: "GKS 장학 가능",
    medOnly: "의과대학 보유",
    seoulOnly: "서울 소재",
    compareHeading: "한국 주요 대학 복수합격 비교 (Cross-Admit)",
    calendarHeading: "다가오는 외국인·GKS 입학 공지 D-Day",
    directoryHeading: "한국 주요 대학 비교 디렉토리",
    openLounge: "라운지 이동",
    compareVsSnu: "서울대와 비교",
  },
  en: {
    badge: "STUDY IN KOREA · 2027 GLOBAL ARCHIVE",
    title: "Study in Korea University Database & Cross-Admit Hub",
    subtitle:
      "Compare 72 major Korean universities by English-taught tracks, GKS scholarship availability, TOPIK requirements, tuition range, official international admission D-Day notices, and real cross-admit enrollment stats.",
    searchPlaceholder: "Search Korean university or city...",
    englishOnly: "English Track",
    gksOnly: "GKS Scholarship",
    medOnly: "Medical School",
    seoulOnly: "Seoul Campus",
    compareHeading: "Popular Korean Cross-Admit Matchups",
    calendarHeading: "Upcoming International Admission & GKS D-Day",
    directoryHeading: "Korean University Directory",
    openLounge: "Open Lounge",
    compareVsSnu: "Compare vs SNU",
  },
  zh: {
    badge: "韩国留学 · 2027 全球数据库",
    title: "韩国留学名校数据库与双录取对比中心",
    subtitle:
      "一站式对比 36 所韩国主要大学的英文授课项目、GKS 韩国政府奖学金、TOPIK 要求、学费范围、外国人招生公告 D-Day 及真实双录取选择统计。",
    searchPlaceholder: "搜索韩国大学名称或城市...",
    englishOnly: "英文授课项目",
    gksOnly: "支持 GKS 奖学金",
    medOnly: "设有医学院",
    seoulOnly: "首尔地区",
    compareHeading: "韩国热门名校双录取对比 (Cross-Admit)",
    calendarHeading: "近期外国人招生及 GKS 奖学金日程",
    directoryHeading: "韩国主要大学对比目录",
    openLounge: "进入校园社区",
    compareVsSnu: "与首尔大对比",
  },
  ja: {
    badge: "韓国留学 · 2027 グローバルDB",
    title: "韓国留学 大学データベース & 併願進学比較ハブ",
    subtitle:
      "韓国主要36大学の英語トラック、GKS政府奨学金、TOPIK要件、学費目安、外国人特別選考D-Dayお知らせ、実際の同時合格選択統計を一括比較できます。",
    searchPlaceholder: "韓国の大学名または都市を検索...",
    englishOnly: "英語トラックあり",
    gksOnly: "GKS奨学金対応",
    medOnly: "医学部あり",
    seoulOnly: "ソウル所在",
    compareHeading: "韓国主要大学の同時合格比較 (Cross-Admit)",
    calendarHeading: "直近の外国人選考・GKS奨学金 D-Day",
    directoryHeading: "韓国主要大学ディレクトリ",
    openLounge: "ラウンジへ",
    compareVsSnu: "ソウル大と比較",
  },
};

export default function StudyInKoreaClient({
  universities,
  featuredComparisons,
}: {
  universities: UniversityProfile[];
  featuredComparisons: StudyInKoreaComparison[];
}) {
  const { lang } = useApp();
  const copy = (COPY as Record<string, typeof COPY.en>)[lang] || COPY.en;

  const [search, setSearch] = useState("");
  const [englishOnly, setEnglishOnly] = useState(false);
  const [gksOnly, setGksOnly] = useState(false);
  const [medOnly, setMedOnly] = useState(false);
  const [seoulOnly, setSeoulOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  const stats = useMemo(() => {
    const englishCount = universities.filter((u) => u.studyInKorea?.englishTrack).length;
    const gksCount = universities.filter((u) => u.studyInKorea?.gksAvailable).length;
    const medCount = universities.filter((u) => u.hasMedical).length;
    return { total: universities.length, englishCount, gksCount, medCount };
  }, [universities]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return universities.filter((u) => {
      if (englishOnly && !u.studyInKorea?.englishTrack) return false;
      if (gksOnly && !u.studyInKorea?.gksAvailable) return false;
      if (medOnly && !u.hasMedical) return false;
      if (seoulOnly && !u.city.toLowerCase().includes("seoul") && !u.city.includes("서울")) {
        return false;
      }
      if (!q) return true;
      return (
        u.name.ko.toLowerCase().includes(q) ||
        u.name.en.toLowerCase().includes(q) ||
        u.name.zh.toLowerCase().includes(q) ||
        u.name.ja.toLowerCase().includes(q) ||
        u.shortName.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q)
      );
    });
  }, [universities, search, englishOnly, gksOnly, medOnly, seoulOnly]);

  const upcomingNotices = useMemo(() => {
    return universities
      .flatMap((u) =>
        u.notices.slice(0, 1).map((n) => ({
          uniSlug: u.slug,
          uniShort: u.shortName,
          uniName: u.name,
          uniColor: u.color,
          notice: n,
        }))
      )
      .slice(0, 8);
  }, [universities]);

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-8">
      {/* 1. Hero Banner */}
      <section className="nb-box bg-[#FDE047] p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="bg-[#111111] text-[#A3E635] px-2.5 py-1 text-xs font-black inline-flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>{copy.badge}</span>
          </span>
          <div className="flex items-center gap-2">
            <Link
              href="/map?filter=studyInKorea"
              className="nb-btn bg-white px-3 py-1 text-xs font-black inline-flex items-center gap-1"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>한국 대학 지도 보기</span>
            </Link>
            <Link
              href="/verify"
              className="nb-btn bg-[#A3E635] px-3 py-1 text-xs font-black"
            >
              .ac.kr 학교 인증
            </Link>
          </div>
        </div>

        <div className="space-y-2 max-w-4xl">
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight">{copy.title}</h1>
          <p className="text-xs sm:text-sm font-semibold text-stone-800 leading-relaxed">
            {copy.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="nb-box-sm bg-white p-3.5">
            <div className="text-[11px] font-black text-stone-500 uppercase">Korean Universities</div>
            <div className="text-2xl sm:text-3xl font-black tabular mt-1">{stats.total}개교</div>
          </div>
          <div className="nb-box-sm bg-white p-3.5">
            <div className="text-[11px] font-black text-stone-500 uppercase">English Track</div>
            <div className="text-2xl sm:text-3xl font-black tabular mt-1 text-blue-700">
              {stats.englishCount}개교
            </div>
          </div>
          <div className="nb-box-sm bg-white p-3.5">
            <div className="text-[11px] font-black text-stone-500 uppercase">GKS Scholarship</div>
            <div className="text-2xl sm:text-3xl font-black tabular mt-1 text-emerald-700">
              {stats.gksCount}개교
            </div>
          </div>
          <div className="nb-box-sm bg-white p-3.5">
            <div className="text-[11px] font-black text-stone-500 uppercase">Medical Schools</div>
            <div className="text-2xl sm:text-3xl font-black tabular mt-1 text-rose-700">
              {stats.medCount}개교
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Study in Korea Cross-Admit Matchups */}
      {featuredComparisons.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg sm:text-xl font-black">{copy.compareHeading}</h2>
            <Link href="/" className="text-xs font-black underline">
              전체 108개교 자유 비교 →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuredComparisons.map((c) => (
              <Link
                key={c.pairSlug}
                href={`/vs/${c.pairSlug}`}
                className="nb-box-sm bg-white p-4 space-y-3 hover:-translate-y-0.5 transition block"
              >
                <div className="flex items-center justify-between text-xs font-black">
                  <span className="truncate">{pickText(c.leftName, lang)}</span>
                  <span className="bg-[#111111] text-[#FDE047] px-1.5 py-0.5 mx-2 shrink-0">VS</span>
                  <span className="truncate text-right">{pickText(c.rightName, lang)}</span>
                </div>
                <div className="h-6 border-2 border-[#111111] flex text-xs font-black tabular overflow-hidden">
                  <div
                    className="flex items-center pl-2 text-white"
                    style={{ width: `${c.leftPct}%`, backgroundColor: c.leftColor }}
                  >
                    {c.leftPct}%
                  </div>
                  <div
                    className="flex items-center justify-end pr-2 text-white"
                    style={{ width: `${c.rightPct}%`, backgroundColor: c.rightColor }}
                  >
                    {c.rightPct}%
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] font-bold text-stone-500">
                  <span>
                    {c.totalAdmitted > 0
                      ? `표본 n=${c.totalAdmitted.toLocaleString()}`
                      : "Yield 모델 기준"}
                  </span>
                  <span className="text-[#111111] font-black inline-flex items-center gap-0.5">
                    상세 비교 <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 3. Upcoming D-Day Notice Strip */}
      <section className="nb-box bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-[2.5px] border-[#111111] pb-3">
          <h2 className="text-base sm:text-lg font-black flex items-center gap-2">
            <Bell className="w-4 h-4" />
            <span>{copy.calendarHeading}</span>
          </h2>
          <span className="text-xs font-bold text-stone-500">4개국어 자동 요약 (KR/EN/ZH/JA)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {upcomingNotices.map((item) => (
            <Link
              key={`${item.uniSlug}-${item.notice.id}`}
              href={`/univ/${item.uniSlug}`}
              className="border-2 border-[#111111] bg-[#FFFBEB] hover:bg-[#FEF9C3] p-3 space-y-2 transition block"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="px-2 py-0.5 text-[11px] font-black text-white border border-[#111111]"
                  style={{ backgroundColor: item.uniColor }}
                >
                  {item.uniShort}
                </span>
                <span className="bg-[#111111] text-[#FDE047] px-2 py-0.5 text-[11px] font-black">
                  {item.notice.dday || "상시"}
                </span>
              </div>
              <div className="text-xs font-black leading-snug line-clamp-2">
                {pickText(item.notice.title, lang)}
              </div>
              <div className="text-[11px] font-bold text-stone-500">{item.notice.date}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Filterable 36-University Directory */}
      <section className="space-y-4">
        <div className="nb-box bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base sm:text-lg font-black">
              {copy.directoryHeading} ({filtered.length}/{universities.length})
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`nb-btn px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === "grid" ? "bg-[#111111] text-[#FDE047]" : "bg-white"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>카드</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`nb-btn px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === "table" ? "bg-[#111111] text-[#FDE047]" : "bg-white"
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>비교표</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full border-2 border-[#111111] pl-9 pr-3 py-2 text-xs font-bold bg-[#FFFBEB] focus:outline-none focus:bg-[#FEF9C3]"
              />
            </div>

            <button
              type="button"
              onClick={() => setEnglishOnly((v) => !v)}
              className={`nb-btn px-3 py-2 text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                englishOnly ? "bg-[#38BDF8] text-[#111111]" : "bg-white"
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              <span>{copy.englishOnly}</span>
            </button>

            <button
              type="button"
              onClick={() => setGksOnly((v) => !v)}
              className={`nb-btn px-3 py-2 text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                gksOnly ? "bg-[#A3E635] text-[#111111]" : "bg-white"
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>{copy.gksOnly}</span>
            </button>

            <button
              type="button"
              onClick={() => setMedOnly((v) => !v)}
              className={`nb-btn px-3 py-2 text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                medOnly ? "bg-[#FDE047] text-[#111111]" : "bg-white"
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>{copy.medOnly}</span>
            </button>

            <button
              type="button"
              onClick={() => setSeoulOnly((v) => !v)}
              className={`nb-btn px-3 py-2 text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                seoulOnly ? "bg-[#111111] text-[#FDE047]" : "bg-white"
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{copy.seoulOnly}</span>
            </button>
          </div>
        </div>

        {viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((u) => (
              <div key={u.slug} className="nb-box bg-white p-4 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <UniversityEmblem
                        shortName={u.shortName}
                        color={u.color}
                        logoUrl={u.logoUrl}
                        countryCode={u.countryCode}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <h3 className="text-sm font-black truncate">{pickText(u.name, lang)}</h3>
                        <div className="text-[11px] font-bold text-stone-500">
                          {u.city} · {u.type}
                        </div>
                      </div>
                    </div>
                    <span className="bg-[#FFFBEB] border border-[#111111] px-2 py-0.5 text-[11px] font-black shrink-0">
                      Yield {u.yieldRate}%
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {u.studyInKorea?.englishTrack && (
                      <span className="bg-[#38BDF8]/30 border border-[#111111] px-2 py-0.5 text-[11px] font-black">
                        English Track
                      </span>
                    )}
                    {u.studyInKorea?.gksAvailable && (
                      <span className="bg-[#A3E635]/50 border border-[#111111] px-2 py-0.5 text-[11px] font-black">
                        GKS 장학
                      </span>
                    )}
                    {u.hasMedical && (
                      <span className="bg-[#FDE047] border border-[#111111] px-2 py-0.5 text-[11px] font-black">
                        Medical
                      </span>
                    )}
                  </div>

                  {u.studyInKorea && (
                    <div className="bg-[#FFFBEB] border-2 border-[#111111] p-2.5 text-[11px] font-semibold space-y-1">
                      <div>
                        <span className="font-black">TOPIK:</span> {u.studyInKorea.topikRequirement}
                      </div>
                      <div>
                        <span className="font-black">등록금:</span> {u.studyInKorea.tuitionSummary}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t-2 border-stone-200">
                  <Link
                    href={`/univ/${u.slug}`}
                    className="nb-btn bg-[#FDE047] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 flex-1 justify-center"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{copy.openLounge}</span>
                  </Link>
                  {u.slug !== "snu" && (
                    <Link
                      href={`/vs/snu-vs-${u.slug}`}
                      className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
                    >
                      <span>{copy.compareVsSnu}</span>
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="nb-box bg-white overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#111111] text-[#FDE047]">
                  <th className="text-left p-3 font-black">대학명</th>
                  <th className="text-left p-3 font-black">도시 / 구분</th>
                  <th className="text-left p-3 font-black">English / GKS</th>
                  <th className="text-left p-3 font-black">TOPIK 요건</th>
                  <th className="text-left p-3 font-black">참고 등록금</th>
                  <th className="text-left p-3 font-black">공지 마감</th>
                  <th className="text-right p-3 font-black">바로가기</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.slug} className="border-t-2 border-[#111111] hover:bg-[#FFFBEB]">
                    <td className="p-3 font-black">
                      <Link href={`/univ/${u.slug}`} className="hover:underline">
                        {pickText(u.name, lang)}
                      </Link>
                    </td>
                    <td className="p-3 font-semibold text-stone-600">
                      {u.city} · {u.type}
                    </td>
                    <td className="p-3 font-black">
                      {u.studyInKorea?.englishTrack ? "English ✓" : "KR"} ·{" "}
                      {u.studyInKorea?.gksAvailable ? "GKS ✓" : "-"}
                    </td>
                    <td className="p-3 font-semibold">
                      {u.studyInKorea?.topikRequirement || "입학처 기준"}
                    </td>
                    <td className="p-3 font-semibold">
                      {u.studyInKorea?.tuitionSummary || "입학처 기준"}
                    </td>
                    <td className="p-3 font-black">{u.notices[0]?.dday || "상시"}</td>
                    <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                      <Link
                        href={`/univ/${u.slug}`}
                        className="border-2 border-[#111111] bg-[#FDE047] px-2 py-1 font-black"
                      >
                        라운지
                      </Link>
                      <a
                        href={u.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="border-2 border-[#111111] bg-white px-2 py-1 font-black inline-flex items-center gap-0.5"
                      >
                        공식 <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
