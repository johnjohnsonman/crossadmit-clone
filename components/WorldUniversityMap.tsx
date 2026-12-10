"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Search,
  MapPin,
  Building2,
  Globe2,
  GraduationCap,
  X,
  PlaySquare,
  BarChart3,
  Layers,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useApp } from "./AppContext";
import UniversityEmblem from "./UniversityEmblem";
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
  type?: string;
  hasMedical: boolean;
  studyInKorea?: StudyInKoreaInfo;
  yieldRate: number;
  members: number;
  logoUrl?: string;
  coverPhotoUrl?: string;
  coverGradient: string;
  topNotice: UniversityNotice | null;
  counts?: {
    notices: number;
    news: number;
    gallery: number;
    youtube: number;
    free: number;
  };
}

type MapStyleKey = "voyager" | "satellite" | "dark";
type SortKey = "yield" | "members" | "name";

const REGION_VIEWS: Record<
  string,
  { label: string; center: [number, number]; zoom: number }
> = {
  ALL: { label: "🌍 전 세계", center: [22, 24], zoom: 1.5 },
  KR: { label: "🇰🇷 한국", center: [127.7, 36.4], zoom: 6.5 },
  US: { label: "🇺🇸 미국", center: [-96, 38.5], zoom: 3.6 },
  UK: { label: "🇬🇧 영국", center: [-1.8, 53.0], zoom: 5.4 },
  EU: { label: "🇪🇺 유럽", center: [10.0, 49.5], zoom: 4.1 },
  JP: { label: "🇯🇵 일본", center: [138.2, 36.2], zoom: 5.3 },
  CN: { label: "🇨🇳 중국", center: [113.0, 34.0], zoom: 4.2 },
  IN: { label: "🇮🇳 인도", center: [79.0, 21.5], zoom: 4.4 },
  LATAM: { label: "🌎 중남미", center: [-68.0, -10.0], zoom: 2.7 },
  ASIA: { label: "🌏 동남아·홍콩·대만", center: [110.0, 12.0], zoom: 3.7 },
  CA: { label: "🇨🇦 캐나다", center: [-96.0, 48.0], zoom: 3.4 },
  AU: { label: "🇦🇺 호주·NZ", center: [145.0, -32.0], zoom: 3.7 },
  MEA: { label: "🌍 중동·아프리카", center: [36.0, 14.0], zoom: 2.8 },
};

const CITY_HOTSPOTS: Array<{
  id: string;
  labelKo: string;
  labelEn: string;
  center: [number, number];
  zoom: number;
}> = [
  { id: "seoul", labelKo: "🇰🇷 서울 (SKY)", labelEn: "🇰🇷 Seoul", center: [126.98, 37.56], zoom: 11.2 },
  { id: "boston", labelKo: "🇺🇸 보스턴 (아이비)", labelEn: "🇺🇸 Boston", center: [-71.10, 42.36], zoom: 11.5 },
  { id: "bay", labelKo: "🇺🇸 실리콘밸리", labelEn: "🇺🇸 Bay Area", center: [-122.22, 37.65], zoom: 9.2 },
  { id: "tokyo", labelKo: "🇯🇵 도쿄", labelEn: "🇯🇵 Tokyo", center: [139.74, 35.69], zoom: 11.2 },
  { id: "london", labelKo: "🇬🇧 런던", labelEn: "🇬🇧 London", center: [-0.13, 51.51], zoom: 11.0 },
  { id: "beijing", labelKo: "🇨🇳 베이징", labelEn: "🇨🇳 Beijing", center: [116.32, 39.99], zoom: 11.2 },
];

const GLYPHS_URL = "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";

function buildBasemapStyle(styleKey: MapStyleKey): maplibregl.StyleSpecification {
  if (styleKey === "satellite") {
    return {
      version: 8,
      glyphs: GLYPHS_URL,
      sources: {
        esriSat: {
          type: "raster",
          tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          ],
          tileSize: 256,
          maxzoom: 18,
          attribution: "© Esri World Imagery",
        },
        esriLabels: {
          type: "raster",
          tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
          ],
          tileSize: 256,
          maxzoom: 18,
          attribution: "© Esri Reference",
        },
      },
      layers: [
        { id: "esri-sat", type: "raster", source: "esriSat" },
        { id: "esri-labels", type: "raster", source: "esriLabels", paint: { "raster-opacity": 0.92 } },
      ],
    };
  }

  if (styleKey === "dark") {
    return {
      version: 8,
      glyphs: GLYPHS_URL,
      sources: {
        esriDark: {
          type: "raster",
          tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
          ],
          tileSize: 256,
          maxzoom: 16,
          attribution: "© Esri Dark Gray Canvas",
        },
        esriDarkRef: {
          type: "raster",
          tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
          ],
          tileSize: 256,
          maxzoom: 16,
          attribution: "© Esri Reference",
        },
      },
      layers: [
        { id: "esri-dark-base", type: "raster", source: "esriDark" },
        { id: "esri-dark-ref", type: "raster", source: "esriDarkRef", paint: { "raster-opacity": 0.9 } },
      ],
    };
  }

  // Default: Esri World Street Map (100% free, zero API key watermark, colorful & crisp globally)
  return {
    version: 8,
    glyphs: GLYPHS_URL,
    sources: {
      esriStreet: {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 18,
        attribution: "© Esri · OpenStreetMap · GIS User Community",
      },
    },
    layers: [{ id: "esri-street-tiles", type: "raster", source: "esriStreet" }],
  };
}

function toAsciiLabel(u: MapUniversity): string {
  // OpenFreeMap Noto Sans Bold covers Latin/ASCII cleanly without missing-glyph tofu
  const raw = /^[\x20-\x7E]+$/.test(u.shortName) ? u.shortName : u.name.en || u.slug.toUpperCase();
  return raw.length > 22 ? `${raw.slice(0, 20)}…` : raw;
}

function buildGeoJson(list: MapUniversity[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: list
      .filter((u) => Number.isFinite(u.lat) && Number.isFinite(u.lng))
      .map((u) => ({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: [u.lng, u.lat],
        },
        properties: {
          slug: u.slug,
          label: toAsciiLabel(u),
          color: u.color || "#18181B",
          yieldRate: u.yieldRate,
          isTop: u.yieldRate >= 72 ? 1 : 0,
        },
      })),
  };
}

export type { MapUniversity };

export default function WorldUniversityMap({
  initialUniversities,
}: {
  initialUniversities?: MapUniversity[];
} = {}) {
  const { lang, t } = useApp();
  const isKo = lang === "ko";
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const selectedMarkerRef = useRef<maplibregl.Marker | null>(null);
  const hoverPopupRef = useRef<maplibregl.Popup | null>(null);
  const uniBySlugRef = useRef<Record<string, MapUniversity>>(
    (() => {
      const m: Record<string, MapUniversity> = {};
      if (initialUniversities) {
        for (const u of initialUniversities) m[u.slug] = u;
      }
      return m;
    })()
  );
  const filteredRef = useRef<MapUniversity[]>(initialUniversities || []);
  const langRef = useRef(lang);
  const mapStyleRef = useRef<MapStyleKey>("voyager");

  const [universities, setUniversities] = useState<MapUniversity[]>(initialUniversities || []);
  const [region, setRegion] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [onlyStudyKorea, setOnlyStudyKorea] = useState<boolean>(false);
  const [onlyGks, setOnlyGks] = useState<boolean>(false);
  const [onlyMedical, setOnlyMedical] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortKey>("yield");
  const [mapStyle, setMapStyle] = useState<MapStyleKey>("voyager");
  const [selected, setSelected] = useState<MapUniversity | null>(null);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(!(initialUniversities && initialUniversities.length > 0));
  const [listLimit, setListLimit] = useState<number>(80);

  langRef.current = lang;

  // Read optional URL params (?filter=studyInKorea or ?region=KR)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const fParam = sp.get("filter");
    const rParam = sp.get("region")?.toUpperCase();
    if (fParam === "studyInKorea") {
      setRegion("KR");
      setOnlyStudyKorea(true);
    } else if (rParam && REGION_VIEWS[rParam]) {
      setRegion(rParam);
    }
  }, []);

  useEffect(() => {
    if (initialUniversities && initialUniversities.length > 0) return;
    const load = async () => {
      try {
        const res = await fetch("/api/universities?compact=true");
        const json = await res.json();
        if (json.success && Array.isArray(json.universities)) {
          const list = json.universities as MapUniversity[];
          setUniversities(list);
          const mapBySlug: Record<string, MapUniversity> = {};
          for (const u of list) mapBySlug[u.slug] = u;
          uniBySlugRef.current = mapBySlug;
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [initialUniversities]);

  const regionCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: universities.length };
    for (const u of universities) {
      counts[u.region] = (counts[u.region] || 0) + 1;
    }
    return counts;
  }, [universities]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = universities.filter((u) => {
      if (region !== "ALL" && u.region !== region) return false;
      if (onlyStudyKorea && !u.studyInKorea?.englishTrack) return false;
      if (onlyGks && !u.studyInKorea?.gksAvailable) return false;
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

    const sorted = [...list];
    if (sortBy === "yield") {
      sorted.sort((a, b) => b.yieldRate - a.yieldRate || b.members - a.members);
    } else if (sortBy === "members") {
      sorted.sort((a, b) => b.members - a.members);
    } else {
      sorted.sort((a, b) => pickText(a.name, lang).localeCompare(pickText(b.name, lang)));
    }
    return sorted;
  }, [universities, region, search, onlyStudyKorea, onlyGks, onlyMedical, sortBy, lang]);

  filteredRef.current = filtered;

  // Reset sidebar pagination whenever filters change
  useEffect(() => {
    setListLimit(80);
  }, [region, search, onlyStudyKorea, onlyGks, onlyMedical, sortBy]);

  // Attach GeoJSON clustered source + layers to MapLibre instance
  const attachUniversityLayers = useCallback((map: maplibregl.Map, styleKey: MapStyleKey) => {
    const data = buildGeoJson(filteredRef.current);

    if (map.getSource("universities")) {
      (map.getSource("universities") as maplibregl.GeoJSONSource).setData(data);
      return;
    }

    map.addSource("universities", {
      type: "geojson",
      data,
      cluster: true,
      clusterMaxZoom: 10,
      clusterRadius: 46,
    });

    const isDarkBg = styleKey === "dark" || styleKey === "satellite";

    // 1. Cluster Bubble Circles
    map.addLayer({
      id: "clusters",
      type: "circle",
      source: "universities",
      filter: ["has", "point_count"],
      paint: {
        "circle-color": [
          "step",
          ["get", "point_count"],
          "#A3E635",
          10,
          "#FDE047",
          45,
          "#18181B",
        ],
        "circle-radius": [
          "step",
          ["get", "point_count"],
          17,
          10,
          23,
          45,
          29,
        ],
        "circle-stroke-width": 3,
        "circle-stroke-color": [
          "step",
          ["get", "point_count"],
          "#18181B",
          45,
          "#FDE047",
        ],
      },
    });

    // 2. Cluster Count Numbers
    map.addLayer({
      id: "cluster-count",
      type: "symbol",
      source: "universities",
      filter: ["has", "point_count"],
      layout: {
        "text-field": ["get", "point_count_abbreviated"],
        "text-font": ["Noto Sans Bold"],
        "text-size": ["step", ["get", "point_count"], 12, 10, 13, 45, 14],
        "text-allow-overlap": true,
      },
      paint: {
        "text-color": [
          "step",
          ["get", "point_count"],
          "#111111",
          45,
          "#FDE047",
        ],
      },
    });

    // 3. Individual Unclustered University Pins
    map.addLayer({
      id: "unclustered-point",
      type: "circle",
      source: "universities",
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-color": ["get", "color"],
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 5.5, 6, 7.5, 11, 10],
        "circle-stroke-width": 2.5,
        "circle-stroke-color": "#FFFFFF",
      },
    });

    // 4. Clean Non-Overlapping University Labels (auto collision avoidance!)
    map.addLayer({
      id: "unclustered-label",
      type: "symbol",
      source: "universities",
      filter: ["!", ["has", "point_count"]],
      minzoom: 4.5,
      layout: {
        "text-field": ["get", "label"],
        "text-font": ["Noto Sans Bold"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 4.5, 10.5, 9, 12.5],
        "text-offset": [0, 1.35],
        "text-anchor": "top",
        "text-optional": true,
      },
      paint: {
        "text-color": isDarkBg ? "#FFFFFF" : "#111111",
        "text-halo-color": isDarkBg ? "#111111" : "#FFFFFF",
        "text-halo-width": 2,
      },
    });
  }, []);

  // Initialize MapLibre GL map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialView = REGION_VIEWS.ALL;
    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: buildBasemapStyle("voyager"),
      center: initialView.center,
      zoom: initialView.zoom,
      minZoom: 1.1,
      maxZoom: 18,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    const hoverPopup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
      className: "ca-map-tooltip",
    });
    hoverPopupRef.current = hoverPopup;

    const ensureLayers = () => {
      attachUniversityLayers(map, mapStyleRef.current);
    };

    map.on("load", ensureLayers);
    map.on("style.load", ensureLayers);
    if (map.isStyleLoaded()) {
      ensureLayers();
    }

    // Click cluster -> smoothly zoom in to expand cluster
    map.on("click", "clusters", async (e) => {
      const features = map.queryRenderedFeatures(e.point, { layers: ["clusters"] });
      const feat = features[0];
      if (!feat || feat.geometry.type !== "Point") return;
      const clusterId = feat.properties?.cluster_id;
      const source = map.getSource("universities") as maplibregl.GeoJSONSource | undefined;
      if (!source || clusterId == null) return;
      try {
        const zoom = await source.getClusterExpansionZoom(clusterId);
        map.easeTo({
          center: feat.geometry.coordinates as [number, number],
          zoom: Math.min(14, (zoom || map.getZoom() + 2) + 0.6),
          duration: 650,
        });
      } catch {
        map.easeTo({
          center: feat.geometry.coordinates as [number, number],
          zoom: Math.min(14, map.getZoom() + 2.2),
          duration: 600,
        });
      }
    });

    // Click individual university point -> open rich preview card & center
    map.on("click", "unclustered-point", (e) => {
      const feat = e.features?.[0];
      const slug = feat?.properties?.slug;
      if (!slug) return;
      const uni = uniBySlugRef.current[slug];
      if (uni) {
        setSelected(uni);
        map.flyTo({
          center: [uni.lng, uni.lat],
          zoom: Math.max(map.getZoom(), 9.2),
          duration: 650,
        });
      }
    });

    // Hover feedback on clusters & university points
    map.on("mouseenter", "clusters", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "clusters", () => {
      map.getCanvas().style.cursor = "";
    });

    map.on("mouseenter", "unclustered-point", (e) => {
      map.getCanvas().style.cursor = "pointer";
      const feat = e.features?.[0];
      const slug = feat?.properties?.slug;
      if (!slug || !feat || feat.geometry.type !== "Point") return;
      const uni = uniBySlugRef.current[slug];
      if (!uni) return;
      const displayName = pickText(uni.name, langRef.current);
      hoverPopup
        .setLngLat(feat.geometry.coordinates as [number, number])
        .setHTML(
          `<div style="font-family:inherit;padding:2px 4px;line-height:1.3;">
            <div style="font-weight:900;font-size:12px;color:#111;">${displayName}</div>
            <div style="font-weight:700;font-size:11px;color:#52525B;">${uni.city}, ${uni.country} · <span style="color:#047857;">${uni.yieldRate}%</span></div>
          </div>`
        )
        .addTo(map);
    });
    map.on("mouseleave", "unclustered-point", () => {
      map.getCanvas().style.cursor = "";
      hoverPopup.remove();
    });

    mapRef.current = map;
    return () => {
      selectedMarkerRef.current?.remove();
      selectedMarkerRef.current = null;
      hoverPopup.remove();
      map.remove();
      mapRef.current = null;
    };
  }, [attachUniversityLayers]);

  // Update GeoJSON data whenever filtered list changes (instant GPU update!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const data = buildGeoJson(filtered);
    const src = map.getSource("universities") as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(data);
    } else if (map.isStyleLoaded()) {
      attachUniversityLayers(map, mapStyle);
    }
  }, [filtered, attachUniversityLayers, mapStyle]);

  // Switch basemap style cleanly while preserving layers & camera
  const handleStyleChange = (nextStyle: MapStyleKey) => {
    mapStyleRef.current = nextStyle;
    setMapStyle(nextStyle);
    const map = mapRef.current;
    if (!map) return;
    map.setStyle(buildBasemapStyle(nextStyle));
    map.once("style.load", () => {
      attachUniversityLayers(map, nextStyle);
    });
  };

  // Highlight selected university with a single crisp logo pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    selectedMarkerRef.current?.remove();
    selectedMarkerRef.current = null;

    if (!selected) return;

    const el = document.createElement("div");
    el.style.cssText = `
      display:flex;
      align-items:center;
      gap:6px;
      padding:5px 10px 5px 6px;
      background:#18181B;
      color:#FDE047;
      border:3px solid #FDE047;
      border-radius:9999px;
      box-shadow:0 6px 20px rgba(0,0,0,0.4);
      font-size:12px;
      font-weight:900;
      white-space:nowrap;
      z-index:40;
      pointer-events:none;
    `;
    const dotOrImg = selected.logoUrl
      ? `<img src="${selected.logoUrl}" alt="" style="width:22px;height:22px;border-radius:9999px;background:#fff;object-fit:contain;padding:2px;" />`
      : `<span style="width:14px;height:14px;border-radius:9999px;background:${selected.color};border:2px solid #fff;display:inline-block;"></span>`;
    el.innerHTML = `${dotOrImg}<span>${pickText(selected.name, lang)}</span>`;

    const marker = new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, -10] })
      .setLngLat([selected.lng, selected.lat])
      .addTo(map);
    selectedMarkerRef.current = marker;
  }, [selected, lang]);

  // Fly to region when URL param initialized region to KR
  useEffect(() => {
    if (region !== "ALL" && mapRef.current && REGION_VIEWS[region]) {
      const view = REGION_VIEWS[region];
      mapRef.current.flyTo({ center: view.center, zoom: view.zoom, duration: 850 });
    }
  }, [region]);

  const handleRegionJump = (key: string) => {
    setRegion(key);
    const view = REGION_VIEWS[key];
    if (view && mapRef.current) {
      mapRef.current.flyTo({ center: view.center, zoom: view.zoom, duration: 800 });
    }
  };

  const handleHotspotFly = (center: [number, number], zoom: number) => {
    if (mapRef.current) {
      mapRef.current.flyTo({ center, zoom, duration: 850 });
    }
  };

  const focusUniversity = (u: MapUniversity) => {
    setSelected(u);
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [u.lng, u.lat], zoom: 11.5, duration: 850 });
    }
  };

  const resetAllFilters = () => {
    setRegion("ALL");
    setSearch("");
    setOnlyStudyKorea(false);
    setOnlyGks(false);
    setOnlyMedical(false);
    setSelected(null);
    if (mapRef.current) {
      mapRef.current.flyTo({
        center: REGION_VIEWS.ALL.center,
        zoom: REGION_VIEWS.ALL.zoom,
        duration: 750,
      });
    }
  };

  const visibleList = filtered.slice(0, listLimit);

  return (
    <div className="max-w-7xl mx-auto px-4 py-5 space-y-4">
      {/* Top Filter & Region Jump Toolbar */}
      <div className="nb-box bg-white p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] text-[#A3E635] px-2.5 py-0.5 text-xs font-black">
              <Globe2 className="w-3.5 h-3.5" />
              <span>{t.map.kicker}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black mt-1 text-[#111111]">
              {t.map.title}{" "}
              <span className="text-stone-500 text-base sm:text-lg font-extrabold tabular">
                ({filtered.length.toLocaleString()} / {universities.length.toLocaleString()})
              </span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px] sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.map.searchPlaceholder}
                className="w-full rounded-xl border-2 border-[#18181B] bg-[#FFFBEB] pl-9 pr-8 py-2 text-xs sm:text-sm font-bold outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-[#111111] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setOnlyStudyKorea((v) => !v);
                if (!onlyStudyKorea) setRegion("KR");
              }}
              className={`rounded-xl border-2 border-[#18181B] px-3 py-2 text-xs font-black cursor-pointer transition ${
                onlyStudyKorea ? "bg-[#FDE047] text-[#111111]" : "bg-white hover:bg-stone-50"
              }`}
            >
              {t.map.studyKoreaFilter}
            </button>

            <button
              type="button"
              onClick={() => {
                setOnlyGks((v) => !v);
                if (!onlyGks) setRegion("KR");
              }}
              className={`rounded-xl border-2 border-[#18181B] px-3 py-2 text-xs font-black cursor-pointer transition ${
                onlyGks ? "bg-[#38BDF8] text-[#111111]" : "bg-white hover:bg-stone-50"
              }`}
            >
              🏆 {isKo ? "GKS 장학" : "GKS"}
            </button>

            <button
              type="button"
              onClick={() => setOnlyMedical((v) => !v)}
              className={`rounded-xl border-2 border-[#18181B] px-3 py-2 text-xs font-black cursor-pointer transition ${
                onlyMedical ? "bg-[#A3E635] text-[#111111]" : "bg-white hover:bg-stone-50"
              }`}
            >
              {t.map.medicalFilter}
            </button>
          </div>
        </div>

        {/* Region Jump Chips with Counts */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {Object.entries(REGION_VIEWS).map(([key, info]) => {
            const regionLabel = (t.regions as Record<string, string>)[key] || info.label;
            const cnt = regionCounts[key] || 0;
            const active = region === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleRegionJump(key)}
                className={`rounded-xl border-2 px-3 py-1.5 text-xs font-black cursor-pointer transition inline-flex items-center gap-1.5 ${
                  active
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-[#FAFAF9] text-[#111111] border-stone-300 hover:border-[#18181B]"
                }`}
              >
                <span>{regionLabel}</span>
                {cnt > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full tabular ${
                      active ? "bg-white/20 text-[#A3E635]" : "bg-stone-200 text-stone-600"
                    }`}
                  >
                    {cnt}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Workspace: Left Synced Logo List + Right Interactive Multi-Style Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left University List */}
        <aside className="lg:col-span-4 nb-box bg-white flex flex-col max-h-[660px]">
          <div className="px-4 py-3 border-b-2 border-[#18181B] bg-[#FEF9C3] flex items-center justify-between gap-2 text-xs font-black">
            <span>
              {filtered.length.toLocaleString()} {t.map.showingCountSuffix}
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="rounded-lg border border-[#18181B] bg-white px-2 py-1 text-[11px] font-black cursor-pointer outline-none"
              aria-label="Sort universities"
            >
              <option value="yield">{isKo ? "선호도순 (Cross-Admit)" : "Cross-Admit %"}</option>
              <option value="members">{isKo ? "인기 멤버순" : "Most Popular"}</option>
              <option value="name">{isKo ? "이름순" : "Name A–Z"}</option>
            </select>
          </div>

          <div className="overflow-y-auto divide-y divide-stone-200 flex-1">
            {loading ? (
              <div className="p-8 text-center text-sm font-bold text-stone-500">{t.map.loading}</div>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="text-sm font-bold text-stone-600">{t.common.noMatchUniv}</div>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="rounded-lg border-2 border-[#18181B] bg-[#FDE047] px-3 py-1.5 text-xs font-black cursor-pointer"
                >
                  {isKo ? "필터 초기화" : "Reset Filters"}
                </button>
              </div>
            ) : (
              <>
                {visibleList.map((u) => {
                  const active = selected?.slug === u.slug;
                  return (
                    <button
                      key={u.slug}
                      type="button"
                      onClick={() => focusUniversity(u)}
                      className={`w-full p-3.5 text-left transition cursor-pointer flex items-center justify-between gap-3 ${
                        active ? "bg-[#FEF9C3]" : "bg-white hover:bg-[#FAFAF9]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UniversityEmblem
                          shortName={u.shortName}
                          color={u.color}
                          logoUrl={u.logoUrl}
                          countryCode={u.countryCode}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-black text-[#111111] truncate">
                            {pickText(u.name, lang)}
                          </div>
                          <div className="text-[11px] font-semibold text-stone-500 mt-0.5 flex items-center gap-1">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              {u.city}, {u.country}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {u.studyInKorea?.englishTrack && (
                              <span className="text-[10px] font-black rounded bg-sky-100 text-sky-900 px-1.5 py-0.5">
                                EN Track
                              </span>
                            )}
                            {u.studyInKorea?.gksAvailable && (
                              <span className="text-[10px] font-black rounded bg-amber-100 text-amber-900 px-1.5 py-0.5">
                                GKS
                              </span>
                            )}
                            {u.hasMedical && (
                              <span className="text-[10px] font-black rounded bg-lime-200 text-lime-950 px-1.5 py-0.5">
                                MED
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-sm font-black text-[#111111] tabular">{u.yieldRate}%</div>
                        <div className="text-[10px] font-bold text-stone-500">{t.map.yieldLabel}</div>
                      </div>
                    </button>
                  );
                })}

                {filtered.length > listLimit && (
                  <div className="p-3 text-center">
                    <button
                      type="button"
                      onClick={() => setListLimit((n) => n + 100)}
                      className="w-full rounded-xl border-2 border-[#18181B] bg-[#FAFAF9] hover:bg-[#FDE047] py-2.5 text-xs font-black cursor-pointer transition"
                    >
                      {isKo
                        ? `대학 더 보기 (+${Math.min(100, filtered.length - listLimit)}개 / 남은 ${filtered.length - listLimit}개)`
                        : `Show More (+${Math.min(100, filtered.length - listLimit)})`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* Right Interactive Map + Style Switcher + City Hotspots + Rich Preview Card */}
        <section className="lg:col-span-8 nb-box bg-[#CBD5E1] relative h-[560px] lg:h-[660px] overflow-hidden">
          <div ref={mapContainerRef} className="w-full h-full" />

          {/* Top-Left Map Style Switcher & Reset World Button */}
          <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5 max-w-[calc(100%-64px)]">
            <div className="inline-flex items-center rounded-xl border-2 border-[#18181B] bg-white/95 backdrop-blur p-1 shadow-md">
              <Layers className="w-3.5 h-3.5 mx-1.5 text-stone-500 hidden sm:block" />
              {(
                [
                  { key: "voyager" as MapStyleKey, label: isKo ? "🗺️ 일반" : "🗺️ Map" },
                  { key: "satellite" as MapStyleKey, label: isKo ? "🛰️ 위성" : "🛰️ Satellite" },
                  { key: "dark" as MapStyleKey, label: isKo ? "🌙 다크" : "🌙 Dark" },
                ] as const
              ).map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => handleStyleChange(s.key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                    mapStyle === s.key
                      ? "bg-[#18181B] text-[#FDE047]"
                      : "text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={resetAllFilters}
              className="rounded-xl border-2 border-[#18181B] bg-white/95 hover:bg-[#FDE047] px-2.5 py-1.5 text-xs font-black text-[#111111] inline-flex items-center gap-1 shadow-md cursor-pointer transition"
              title="Reset world view"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isKo ? "세계 전체" : "World"}</span>
            </button>
          </div>

          {/* Quick Campus City Hotspots Bar (Bottom-Right when no card, or below top bar) */}
          <div className="hidden md:flex absolute top-14 left-3 z-10 flex-wrap gap-1.5 max-w-[calc(100%-70px)]">
            {CITY_HOTSPOTS.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => handleHotspotFly(h.center, h.zoom)}
                className="rounded-full border border-[#18181B] bg-white/90 hover:bg-[#A3E635] backdrop-blur px-2.5 py-1 text-[11px] font-black text-[#111111] shadow-sm cursor-pointer transition"
              >
                {isKo ? h.labelKo : h.labelEn}
              </button>
            ))}
          </div>

          {/* Interactive Hint Pill (when nothing selected) */}
          {!selected && (
            <div className="absolute bottom-4 left-4 z-10 rounded-xl border-2 border-[#18181B] bg-[#18181B]/90 text-white px-3.5 py-2 text-xs font-bold shadow-lg flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FDE047] shrink-0" />
              <span>
                {isKo
                  ? "숫자 버블을 클릭하면 해당 지역으로 확대되고, 대학 점을 클릭하면 캠퍼스 정보와 VS·유튜브로 바로 이동합니다."
                  : "Click any cluster bubble to zoom in, or click a university pin for details, VS stats & campus tours."}
              </span>
            </div>
          )}

          {/* Floating Selected University Rich Preview Card */}
          {selected && (
            <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-[400px] z-20 nb-box bg-white overflow-hidden shadow-2xl">
              <div
                className="h-32 relative p-3.5 flex flex-col justify-between text-white border-b-2 border-[#18181B]"
                style={{ background: selected.coverGradient }}
              >
                {selected.coverPhotoUrl && !imgFailed[selected.slug] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selected.coverPhotoUrl}
                    alt={selected.name.en}
                    onError={() => setImgFailed((prev) => ({ ...prev, [selected.slug]: true }))}
                    className="absolute inset-0 w-full h-full object-cover opacity-80"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

                <div className="relative z-10 flex items-center justify-between">
                  <span className="rounded-md bg-[#18181B] text-[#FDE047] px-2.5 py-0.5 text-[11px] font-black">
                    {selected.topNotice?.dday || "LIVE"} · {selected.country}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="rounded-lg bg-[#FDE047] text-[#111111] border-2 border-[#18181B] p-1 cursor-pointer"
                    aria-label="Close card"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="relative z-10 flex items-end gap-2.5">
                  <UniversityEmblem
                    shortName={selected.shortName}
                    color={selected.color}
                    logoUrl={selected.logoUrl}
                    countryCode={selected.countryCode}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="text-base font-black leading-tight text-white drop-shadow truncate">
                      {pickText(selected.name, lang)}
                    </div>
                    <div className="text-xs text-stone-200 font-semibold truncate">
                      {selected.city}, {selected.country}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 space-y-3">
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-[#FFFBEB] border-2 border-[#18181B] px-2.5 py-2">
                    <div className="text-[10px] font-bold text-stone-500">{t.map.yieldLabel}</div>
                    <div className="text-sm font-black tabular text-[#111111]">{selected.yieldRate}%</div>
                  </div>
                  <div className="rounded-xl bg-[#FAFAF9] border border-stone-300 px-2.5 py-2">
                    <div className="text-[10px] font-bold text-stone-500">{t.map.membersLabel}</div>
                    <div className="text-sm font-black tabular text-[#111111]">
                      {selected.members.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FAFAF9] border border-stone-300 px-2.5 py-2">
                    <div className="text-[10px] font-bold text-stone-500">
                      {isKo ? "캠퍼스 영상" : "Videos"}
                    </div>
                    <div className="text-sm font-black tabular text-rose-600">
                      {selected.counts?.youtube ?? 3}+
                    </div>
                  </div>
                </div>

                {selected.studyInKorea && (
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-black">
                    {selected.studyInKorea.englishTrack && (
                      <span className="rounded-md bg-sky-100 text-sky-900 px-2 py-0.5">
                        🇬🇧 English Track
                      </span>
                    )}
                    {selected.studyInKorea.gksAvailable && (
                      <span className="rounded-md bg-amber-100 text-amber-900 px-2 py-0.5">
                        🏆 GKS Scholarship
                      </span>
                    )}
                    {selected.studyInKorea.topikRequirement && (
                      <span className="rounded-md bg-emerald-100 text-emerald-900 px-2 py-0.5">
                        {selected.studyInKorea.topikRequirement}
                      </span>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <Link
                    href={`/univ/${selected.slug}`}
                    className="nb-btn bg-[#18181B] text-[#FDE047] py-2.5 text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{t.map.openLounge}</span>
                  </Link>
                  <Link
                    href={`/vs?u1=${encodeURIComponent(selected.slug)}`}
                    className="nb-btn bg-[#FDE047] text-[#111111] py-2.5 text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>{isKo ? "VS 동시합격 비교" : "VS Compare"}</span>
                  </Link>
                  <Link
                    href={`/youtube?uni=${encodeURIComponent(selected.slug)}`}
                    className="rounded-xl border-2 border-[#18181B] bg-white hover:bg-rose-50 py-2 text-xs font-black text-[#111111] flex items-center justify-center gap-1.5 transition"
                  >
                    <PlaySquare className="w-3.5 h-3.5 text-rose-600" />
                    <span>{isKo ? "캠퍼스 유튜브" : "YouTube"}</span>
                  </Link>
                  <Link
                    href={`/raw?school=${encodeURIComponent(selected.slug)}`}
                    className="rounded-xl border-2 border-[#18181B] bg-[#A3E635] hover:bg-[#bef264] py-2 text-xs font-black text-[#111111] flex items-center justify-center gap-1.5 transition"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>{t.nav.raw} →</span>
                  </Link>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
