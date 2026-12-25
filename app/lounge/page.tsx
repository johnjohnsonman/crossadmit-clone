"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, MapPin, Map, Building2 } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { pickText, formatUniversityName, getDefaultRegionForLang } from "@/lib/i18n";
import type { StudyInKoreaInfo, UniversityNotice, WorldRegion } from "@/lib/types";

interface LoungeSummary {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  country: string;
  countryCode?: string;
  region: WorldRegion;
  city: string;
  color: string;
  hasMedical: boolean;
  studyInKorea?: StudyInKoreaInfo;
  yieldRate: number;
  members: number;
  logoUrl?: string;
  coverPhotoUrl?: string;
  coverGradient: string;
  topNotice: UniversityNotice | null;
}

const REGION_IDS = [
  "ALL",
  "US",
  "JP",
  "KR",
  "CA",
  "EU",
  "CN",
  "IN",
  "ASIA",
  "AU",
  "LATAM",
  "MEA",
] as const;

export default function LoungeDirectoryPage() {
  const { lang, langChangeNonce, t } = useApp();
  const [universities, setUniversities] = useState<LoungeSummary[]>([]);
  const [region, setRegion] = useState<string>(() => getDefaultRegionForLang(lang));
  const [search, setSearch] = useState<string>("");
  const [studyKoreaOnly, setStudyKoreaOnly] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState<number>(60);
  const [urlHydrated, setUrlHydrated] = useState<boolean>(false);
  const [imgErr, setImgErr] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const r = sp.get("region")?.toUpperCase();
    if (r && (REGION_IDS as readonly string[]).includes(r)) setRegion(r);
    const q = sp.get("q");
    if (q) setSearch(q);
    if (sp.get("sik") === "1") setStudyKoreaOnly(true);
    setUrlHydrated(true);
  }, []);

  useEffect(() => {
    if (langChangeNonce > 0) {
      setRegion(getDefaultRegionForLang(lang));
      setVisibleCount(60);
    }
  }, [lang, langChangeNonce]);

  useEffect(() => {
    if (typeof window === "undefined" || !urlHydrated) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("region", region);
      if (search.trim()) url.searchParams.set("q", search.trim());
      else url.searchParams.delete("q");
      if (studyKoreaOnly) url.searchParams.set("sik", "1");
      else url.searchParams.delete("sik");
      const nextHref = `${url.pathname}${url.search}${url.hash}`;
      const curHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextHref !== curHref) {
        window.history.replaceState(window.history.state, "", nextHref);
      }
    } catch {
      // ignore
    }
  }, [urlHydrated, region, search, studyKoreaOnly]);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/universities?compact=true");
        const data = await res.json();
        if (data.success) setUniversities(data.universities || []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return universities.filter((u) => {
      if (region !== "ALL" && u.region !== region) return false;
      if (studyKoreaOnly && !u.studyInKorea?.englishTrack) return false;
      if (!q) return true;
      return (
        u.name.ko.toLowerCase().includes(q) ||
        u.name.en.toLowerCase().includes(q) ||
        u.name.zh.toLowerCase().includes(q) ||
        u.name.ja.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q) ||
        u.country.toLowerCase().includes(q)
      );
    });
  }, [universities, region, search, studyKoreaOnly]);

  const displayed = filtered.slice(0, visibleCount);

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      <section className="nb-box bg-[#FDE047] p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="bg-[#111111] text-[#A3E635] px-2.5 py-0.5 text-xs font-black">
            GLOBAL UNIVERSITY LOUNGES · 8 BOARDS EACH
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-1.5">
            {t.nav.lounge} ({universities.length.toLocaleString()})
          </h1>
          <p className="text-xs sm:text-sm font-bold text-[#111111]/80 mt-1">{t.loungeSubtitle}</p>
        </div>
        <Link
          href="/map"
          className="nb-btn shrink-0 bg-[#111111] text-[#FDE047] px-5 py-3 text-xs sm:text-sm font-black inline-flex items-center gap-2"
        >
          <Map className="w-4 h-4" />
          <span>{t.mapPromoCta}</span>
        </Link>
      </section>

      {/* Filters */}
      <section className="nb-box bg-white p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(60);
              }}
              placeholder={t.map.searchPlaceholder}
              className="w-full border-[2.5px] border-[#111111] bg-[#FFFBEB] pl-9 pr-3 py-2 text-xs font-bold"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setStudyKoreaOnly((v) => !v);
              setVisibleCount(60);
            }}
            className={`nb-btn px-3.5 py-2 text-xs font-black cursor-pointer ${
              studyKoreaOnly ? "bg-[#A3E635]" : "bg-white"
            }`}
          >
            {t.map.studyKoreaFilter}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {REGION_IDS.map((rid) => (
            <button
              key={rid}
              type="button"
              onClick={() => {
                setRegion(rid);
                setVisibleCount(60);
              }}
              className={`nb-btn px-2.5 py-1 text-xs font-black cursor-pointer ${
                region === rid ? "bg-[#111111] text-[#FDE047]" : "bg-[#FFFBEB]"
              }`}
            >
              {t.regions[rid]}
            </button>
          ))}
        </div>
      </section>

      {/* Grid */}
      {loading ? (
        <div className="nb-box bg-white p-10 text-center text-sm font-black">
          {t.hero.loading}
        </div>
      ) : filtered.length === 0 ? (
        <div className="nb-box bg-white p-10 text-center text-sm font-black">
          {t.common.noMatchUniv}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayed.map((u) => (
              <Link
                key={u.slug}
                href={`/univ/${u.slug}`}
                className="nb-box bg-white overflow-hidden hover:-translate-y-0.5 transition flex flex-col justify-between"
              >
                <div>
                  <div
                    className="h-32 relative p-3.5 flex flex-col justify-between text-white border-b-[3px] border-[#111111]"
                    style={{ background: u.coverGradient }}
                  >
                    {u.coverPhotoUrl && !imgErr[u.slug] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={u.coverPhotoUrl}
                        alt={u.name.en}
                        onError={() => setImgErr((p) => ({ ...p, [u.slug]: true }))}
                        className="absolute inset-0 w-full h-full object-cover opacity-70"
                      />
                    )}
                    <div className="relative z-10 flex items-center justify-between text-xs font-black">
                      <span className="bg-[#111111] text-[#FDE047] px-2 py-0.5 tabular">
                        {u.topNotice?.dday || "LIVE"}
                      </span>
                      <span className="bg-white text-[#111111] border border-[#111111] px-2 py-0.5 tabular">
                        {t.map.yieldLabel} {u.yieldRate}%
                      </span>
                    </div>
                    <div className="relative z-10 flex items-end gap-2 max-w-full">
                      {u.logoUrl && (
                        <div className="w-12 h-12 bg-white border-2 border-[#111111] shadow-[2px_2px_0px_#111111] p-2 flex items-center justify-center shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={u.logoUrl}
                            alt={u.shortName}
                            className="max-w-full max-h-full w-auto h-auto object-contain"
                            loading="lazy"
                          />
                        </div>
                      )}
                      <div className="bg-[#111111]/80 px-2.5 py-1 min-w-0">
                        <div className="text-sm font-black truncate">
                          {formatUniversityName(u.name, lang, u.countryCode || u.region)}
                        </div>
                        <div className="text-[11px] text-stone-300 font-semibold flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {u.city}, {u.country}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 space-y-2">
                    {u.topNotice && (
                      <div className="text-xs font-bold text-stone-800 line-clamp-2">
                        📢 {pickText(u.topNotice.title, lang)}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {u.studyInKorea?.englishTrack && (
                        <span className="text-[11px] font-black bg-[#38BDF8] border border-[#111111] px-1.5 py-0.5">
                          EN Track
                        </span>
                      )}
                      {u.studyInKorea?.gksAvailable && (
                        <span className="text-[11px] font-black bg-[#FEF9C3] border border-[#111111] px-1.5 py-0.5">
                          GKS
                        </span>
                      )}
                      {u.hasMedical && (
                        <span className="text-[11px] font-black bg-[#A3E635] border border-[#111111] px-1.5 py-0.5">
                          Medical
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-4 py-2.5 bg-[#FFFBEB] border-t-2 border-[#111111] flex items-center justify-between text-xs font-black">
                  <span className="text-stone-600 inline-flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{t.map.membersLabel} {u.members.toLocaleString()}</span>
                  </span>
                  <span>{t.map.openLounge}</span>
                </div>
              </Link>
            ))}
          </div>

          {filtered.length > visibleCount && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 60)}
                className="nb-btn bg-white px-6 py-2.5 text-xs font-black cursor-pointer"
              >
                {t.raw.loadMore} ({(filtered.length - visibleCount).toLocaleString()})
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
