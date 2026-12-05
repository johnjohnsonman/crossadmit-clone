"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Search, MapPin, Building2, Globe2, GraduationCap, X, ExternalLink } from "lucide-react";
import { useApp } from "./AppContext";
import { pickText } from "@/lib/i18n";
import type { StudyInKoreaInfo, UniversityNotice, WorldRegion } from "@/lib/types";

interface MapUniversity {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  country: string;
  countryCode: string;
  region: WorldRegion;
  city: string;
  lat: number;
  lng: number;
  color: string;
  hasMedical: boolean;
  studyInKorea?: StudyInKoreaInfo;
  yieldRate: number;
  members: number;
  coverPhotoUrl?: string;
  coverGradient: string;
  topNotice: UniversityNotice | null;
}

const REGION_VIEWS: Record<
  string,
  { label: string; center: [number, number]; zoom: number }
> = {
  ALL: { label: "🌍 전 세계", center: [20, 22], zoom: 1.4 },
  KR: { label: "🇰🇷 한국", center: [127.6, 36.5], zoom: 6.4 },
  US: { label: "🇺🇸 미국", center: [-96, 38.5], zoom: 3.4 },
  UK: { label: "🇬🇧 영국", center: [-1.8, 53.0], zoom: 5.2 },
  EU: { label: "🇪🇺 유럽", center: [10.0, 49.5], zoom: 3.9 },
  JP: { label: "🇯🇵 일본", center: [138.2, 36.2], zoom: 5.2 },
  CN: { label: "🇨🇳 중국", center: [113.0, 34.0], zoom: 4.0 },
  IN: { label: "🇮🇳 인도", center: [79.0, 21.5], zoom: 4.3 },
  LATAM: { label: "🌎 중남미", center: [-68.0, -10.0], zoom: 2.5 },
  ASIA: { label: "🌏 동남아·홍콩·대만", center: [110.0, 12.0], zoom: 3.5 },
  CA: { label: "🇨🇦 캐나다", center: [-96.0, 48.0], zoom: 3.2 },
  AU: { label: "🇦🇺 호주·NZ", center: [145.0, -32.0], zoom: 3.5 },
  MEA: { label: "🌍 중동·아프리카", center: [36.0, 12.0], zoom: 2.6 },
};

const OSM_FALLBACK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [{ id: "osm-tiles", type: "raster", source: "osm" }],
};

export default function WorldUniversityMap() {
  const { lang, t } = useApp();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const [universities, setUniversities] = useState<MapUniversity[]>([]);
  const [region, setRegion] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [onlyStudyKorea, setOnlyStudyKorea] = useState<boolean>(false);
  const [onlyMedical, setOnlyMedical] = useState<boolean>(false);
  const [selected, setSelected] = useState<MapUniversity | null>(null);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/universities?compact=true");
        const json = await res.json();
        if (json.success && Array.isArray(json.universities)) {
          setUniversities(json.universities);
          const snu = json.universities.find((u: MapUniversity) => u.slug === "snu");
          if (snu) setSelected(snu);
        }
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
      if (onlyStudyKorea && !u.studyInKorea?.englishTrack) return false;
      if (onlyMedical && !u.hasMedical) return false;
      if (!q) return true;
      return (
        u.name.ko.toLowerCase().includes(q) ||
        u.name.en.toLowerCase().includes(q) ||
        u.name.zh.toLowerCase().includes(q) ||
        u.name.ja.toLowerCase().includes(q) ||
        u.shortName.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q) ||
        u.country.toLowerCase().includes(q)
      );
    });
  }, [universities, region, search, onlyStudyKorea, onlyMedical]);

  // Initialize MapLibre GL map (OpenFreeMap Liberty vector tiles with OSM raster fallback)
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    let fellBack = false;
    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: REGION_VIEWS.ALL.center,
      zoom: REGION_VIEWS.ALL.zoom,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    map.on("error", () => {
      if (!fellBack) {
        fellBack = true;
        try {
          map.setStyle(OSM_FALLBACK_STYLE);
        } catch {
          // ignore
        }
      }
    });

    mapRef.current = map;
    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync markers with filtered universities
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    filtered.forEach((u) => {
      const el = document.createElement("button");
      el.type = "button";
      const isSelected = selected?.slug === u.slug;
      el.className = "cursor-pointer transition-transform";
      el.style.cssText = `
        display: flex;
        align-items: center;
        gap: 4px;
        padding: ${isSelected ? "4px 8px" : "3px 6px"};
        background: ${isSelected ? "#111111" : "#FFFFFF"};
        color: ${isSelected ? "#FDE047" : "#111111"};
        border: 2px solid #111111;
        box-shadow: ${isSelected ? "3px 3px 0 #A3E635" : "2px 2px 0 #111111"};
        font-size: 11px;
        font-weight: 900;
        white-space: nowrap;
        transform: ${isSelected ? "scale(1.12)" : "scale(1)"};
        z-index: ${isSelected ? "30" : "10"};
      `;
      el.innerHTML = `<span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background:${u.color};border:1px solid #111;"></span><span>${u.shortName}</span>`;
      el.onclick = () => {
        setSelected(u);
        map.flyTo({ center: [u.lng, u.lat], zoom: Math.max(map.getZoom(), 6.5), duration: 700 });
      };

      const marker = new maplibregl.Marker({ element: el }).setLngLat([u.lng, u.lat]).addTo(map);
      markersRef.current.push(marker);
    });
  }, [filtered, selected]);

  const handleRegionJump = (key: string) => {
    setRegion(key);
    const view = REGION_VIEWS[key];
    if (view && mapRef.current) {
      mapRef.current.flyTo({ center: view.center, zoom: view.zoom, duration: 850 });
    }
  };

  const focusUniversity = (u: MapUniversity) => {
    setSelected(u);
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [u.lng, u.lat], zoom: 9.5, duration: 850 });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-5 space-y-4">
      {/* Top Filter & Region Jump Toolbar */}
      <div className="nb-box bg-white p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 bg-[#111111] text-[#A3E635] px-2.5 py-0.5 text-xs font-black">
              <Globe2 className="w-3.5 h-3.5" />
              <span>{t.map.kicker}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black mt-1">
              {t.map.title} ({filtered.length.toLocaleString()} / {universities.length.toLocaleString()})
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.map.searchPlaceholder}
                className="w-full border-[2.5px] border-[#111111] bg-[#FFFBEB] pl-9 pr-3 py-1.5 text-xs font-bold"
              />
            </div>
            <button
              type="button"
              onClick={() => setOnlyStudyKorea((v) => !v)}
              className={`nb-btn px-3 py-1.5 text-xs font-black cursor-pointer ${
                onlyStudyKorea ? "bg-[#FDE047]" : "bg-white"
              }`}
            >
              {t.map.studyKoreaFilter}
            </button>
            <button
              type="button"
              onClick={() => setOnlyMedical((v) => !v)}
              className={`nb-btn px-3 py-1.5 text-xs font-black cursor-pointer ${
                onlyMedical ? "bg-[#A3E635]" : "bg-white"
              }`}
            >
              {t.map.medicalFilter}
            </button>
          </div>
        </div>

        {/* Region Jump Chips */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {Object.entries(REGION_VIEWS).map(([key, info]) => {
            const regionLabel = (t.regions as Record<string, string>)[key] || info.label;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleRegionJump(key)}
                className={`nb-btn px-2.5 py-1 text-xs font-black cursor-pointer ${
                  region === key ? "bg-[#111111] text-[#FDE047]" : "bg-[#FFFBEB] text-[#111111]"
                }`}
              >
                {regionLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Workspace: Left Synced List + Right MapLibre Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left University List */}
        <aside className="lg:col-span-4 nb-box bg-white flex flex-col max-h-[620px]">
          <div className="px-4 py-3 border-b-[3px] border-[#111111] bg-[#FEF9C3] flex items-center justify-between text-xs font-black">
            <span>{filtered.length.toLocaleString()} {t.map.showingCountSuffix}</span>
            <span className="text-stone-600">{t.map.yieldLabel}</span>
          </div>
          <div className="overflow-y-auto divide-y-2 divide-[#111111]/15 flex-1">
            {loading ? (
              <div className="p-6 text-center text-xs font-bold">{t.map.loading}</div>
            ) : filtered.length === 0 ? (
              <div className="p-6 text-center text-xs font-bold">{t.common.noMatchUniv}</div>
            ) : (
              filtered.map((u) => {
                const active = selected?.slug === u.slug;
                return (
                  <button
                    key={u.slug}
                    type="button"
                    onClick={() => focusUniversity(u)}
                    className={`w-full p-3.5 text-left transition cursor-pointer flex items-start justify-between gap-2 ${
                      active ? "bg-[#FDE047]" : "bg-white hover:bg-[#FFFBEB]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-[#111111] shrink-0"
                          style={{ backgroundColor: u.color }}
                        />
                        <span className="text-xs font-black truncate">{pickText(u.name, lang)}</span>
                      </div>
                      <div className="text-[11px] font-bold text-stone-600 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {u.city}, {u.country}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {u.topNotice && (
                          <span className="text-[10px] font-black bg-[#111111] text-[#FDE047] px-1.5 py-0.5 tabular">
                            {u.topNotice.dday}
                          </span>
                        )}
                        {u.studyInKorea?.englishTrack && (
                          <span className="text-[10px] font-black bg-[#38BDF8] border border-[#111111] px-1.5 py-0.5">
                            EN Track
                          </span>
                        )}
                        {u.hasMedical && (
                          <span className="text-[10px] font-black bg-[#A3E635] border border-[#111111] px-1.5 py-0.5">
                            MED
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-black tabular">{u.yieldRate}%</div>
                      <div className="text-[10px] font-bold text-stone-500">{t.map.yieldLabel}</div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Interactive Map + Floating Preview Card */}
        <section className="lg:col-span-8 nb-box bg-[#E2E8F0] relative h-[520px] lg:h-[620px] overflow-hidden">
          <div ref={mapContainerRef} className="w-full h-full" />

          {/* Floating Selected University Card */}
          {selected && (
            <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-96 z-20 nb-box bg-white overflow-hidden">
              <div
                className="h-28 relative p-3 flex flex-col justify-between text-white border-b-[3px] border-[#111111]"
                style={{ background: selected.coverGradient }}
              >
                {selected.coverPhotoUrl && !imgFailed[selected.slug] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selected.coverPhotoUrl}
                    alt={selected.name.en}
                    onError={() => setImgFailed((prev) => ({ ...prev, [selected.slug]: true }))}
                    className="absolute inset-0 w-full h-full object-cover opacity-75"
                  />
                )}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="bg-[#111111] text-[#FDE047] px-2 py-0.5 text-[11px] font-black">
                    {selected.topNotice?.dday || "LIVE"} · {selected.country}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="bg-[#FDE047] text-[#111111] border-2 border-[#111111] p-0.5 cursor-pointer"
                    aria-label="Close card"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="relative z-10 bg-[#111111]/80 px-2.5 py-1 inline-block self-start">
                  <div className="text-sm font-black leading-tight">{pickText(selected.name, lang)}</div>
                  <div className="text-[11px] text-stone-300 font-semibold">
                    {selected.city}, {selected.country}
                  </div>
                </div>
              </div>

              <div className="p-3.5 space-y-2.5">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-[#FFFBEB] border-2 border-[#111111] px-2.5 py-1.5">
                    <div className="text-[10px] font-bold text-stone-500">{t.map.yieldLabel}</div>
                    <div className="text-sm font-black tabular">{selected.yieldRate}%</div>
                  </div>
                  <div className="bg-[#FFFBEB] border-2 border-[#111111] px-2.5 py-1.5">
                    <div className="text-[10px] font-bold text-stone-500">{t.map.membersLabel}</div>
                    <div className="text-sm font-black tabular">{selected.members.toLocaleString()}</div>
                  </div>
                </div>

                {selected.topNotice && (
                  <div className="bg-[#FEF9C3] border-2 border-[#111111] px-2.5 py-1.5 text-xs font-bold line-clamp-2">
                    📢 {pickText(selected.topNotice.title, lang)}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <Link
                    href={`/univ/${selected.slug}`}
                    className="nb-btn bg-[#111111] text-[#FDE047] py-2 text-xs font-black flex items-center justify-center gap-1"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{t.map.openLounge}</span>
                  </Link>
                  <Link
                    href={`/raw?school=${encodeURIComponent(selected.slug)}`}
                    className="nb-btn bg-[#A3E635] text-[#111111] py-2 text-xs font-black flex items-center justify-center gap-1"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>{t.nav.raw} →</span>
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* Legend badge */}
          <div className="hidden sm:flex absolute top-3 left-3 z-10 bg-white/95 border-2 border-[#111111] px-2.5 py-1 text-[11px] font-black items-center gap-2">
            <span>{t.map.kicker}</span>
            <Link href="/lounge" className="underline inline-flex items-center gap-0.5">
              {t.nav.lounge} <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
