"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Search,
  X,
  ChevronLeft,
  ArrowUpRight,
  Database,
  Building2,
  MapPin,
  Swords,
  Globe2,
  Layers,
  List,
  Map as MapIcon,
} from "lucide-react";
import { useApp } from "./AppContext";
import { useRouteLang } from "./usePageEffectiveLang";
import { formatUniversityName } from "@/lib/i18n";
import { pickLang } from "@/lib/siteTranslations";
import { COUNTRY_LABELS_KO } from "@/lib/usNewsRankings";
import type {
  LocalizedLabel4,
  MapCityHub,
  MapSummaryBundle,
  MapUniDetail,
  MapUniSummary,
} from "@/lib/mapTypes";
import type { Lang } from "@/lib/types";

type BasemapMode = "clean" | "satellite";
type SortMode = "rank" | "db" | "rate";

function formatCountry(country: string, countryCode: string, lang: Lang): string {
  const entry = COUNTRY_LABELS_KO[(countryCode || "").toUpperCase()];
  if (entry) {
    return lang === "ko" ? entry.ko : entry.en;
  }
  return country;
}

function pick4(obj: LocalizedLabel4 | undefined, lang: Lang, fallback = ""): string {
  if (!obj) return fallback;
  if (lang === "ko") return obj.ko || obj.en || fallback;
  if (lang === "ja") return obj.ja || obj.en || fallback;
  if (lang === "zh") return obj.zh || obj.en || fallback;
  return obj.en || obj.ko || fallback;
}

function buildMapStyle(mode: BasemapMode, isLight: boolean): maplibregl.StyleSpecification {
  if (mode === "satellite") {
    return {
      version: 8,
      sources: {
        sat: {
          type: "raster",
          tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          ],
          tileSize: 256,
          maxzoom: 18,
          attribution: "© Esri",
        },
        labels: {
          type: "raster",
          tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
          ],
          tileSize: 256,
          maxzoom: 18,
          attribution: "© Esri",
        },
      },
      layers: [
        { id: "sat-layer", type: "raster", source: "sat" },
        { id: "sat-labels", type: "raster", source: "labels", paint: { "raster-opacity": 0.88 } },
      ],
    };
  }

  // Esri Canvas Dark Gray / Light Gray: ultra-minimalist, inline style (instant load, zero API key, proven in prod)
  const basePath = isLight
    ? "Canvas/World_Light_Gray_Base"
    : "Canvas/World_Dark_Gray_Base";
  const refPath = isLight
    ? "Canvas/World_Light_Gray_Reference"
    : "Canvas/World_Dark_Gray_Reference";

  return {
    version: 8,
    sources: {
      canvasBase: {
        type: "raster",
        tiles: [
          `https://server.arcgisonline.com/ArcGIS/rest/services/${basePath}/MapServer/tile/{z}/{y}/{x}`,
        ],
        tileSize: 256,
        maxzoom: 16,
        attribution: "© Esri · HERE · Garmin · OpenStreetMap",
      },
      canvasRef: {
        type: "raster",
        tiles: [
          `https://server.arcgisonline.com/ArcGIS/rest/services/${refPath}/MapServer/tile/{z}/{y}/{x}`,
        ],
        tileSize: 256,
        maxzoom: 16,
        attribution: "© Esri",
      },
    },
    layers: [
      { id: "canvas-base", type: "raster", source: "canvasBase" },
      {
        id: "canvas-ref",
        type: "raster",
        source: "canvasRef",
        paint: { "raster-opacity": isLight ? 0.85 : 0.9 },
      },
    ],
  };
}

const QUICK_CITY_SLUGS_BY_LANG: Record<string, string[]> = {
  ko: ["seoul", "tokyo", "new-york", "london-gb", "paris", "los-angeles", "cairo", "johannesburg", "sao-paulo", "new-delhi", "beijing", "sydney"],
  ja: ["tokyo", "osaka", "kyoto", "seoul", "new-york", "london-gb", "paris", "cairo", "johannesburg", "sao-paulo", "new-delhi", "sydney"],
  zh: ["beijing", "shanghai", "hong-kong", "taipei", "tokyo", "new-york", "london-gb", "seoul", "cairo", "johannesburg", "sao-paulo", "sydney"],
  hi: ["new-delhi", "hyderabad", "bengaluru", "mumbai", "new-york", "london-gb", "tokyo", "seoul", "cairo", "johannesburg", "sao-paulo", "sydney"],
  default: ["new-york", "boston", "los-angeles", "london-gb", "paris", "tokyo", "seoul", "cairo", "johannesburg", "lagos", "sao-paulo", "sydney"],
};

interface HoverCardState {
  uni: MapUniSummary;
  x: number;
  y: number;
}

let cachedMapSummary: MapSummaryBundle | null = null;
let inflightMapSummary: Promise<MapSummaryBundle | null> | null = null;

function fetchMapSummaryOnce(): Promise<MapSummaryBundle | null> {
  if (cachedMapSummary) return Promise.resolve(cachedMapSummary);
  if (!inflightMapSummary) {
    inflightMapSummary = fetch("/api/map/summary")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: MapSummaryBundle | null) => {
        if (data && Array.isArray(data.universities)) {
          cachedMapSummary = data;
          return data;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        inflightMapSummary = null;
      });
  }
  return inflightMapSummary;
}

export default function WorldUniversityMap({
  initialUniversities = [],
  initialCities = [],
  totalUniversitiesHint,
  totalDbRecords,
  initialCitySlug = null,
  initialUniSlug = null,
}: {
  initialUniversities?: MapUniSummary[];
  initialCities?: MapCityHub[];
  totalUniversitiesHint?: number;
  totalDbRecords: number;
  initialCitySlug?: string | null;
  initialUniSlug?: string | null;
}) {
  const { lang: appLang } = useApp();
  const routeLang = useRouteLang();
  const lang: Lang = routeLang || appLang || "ko";
  const isKo = lang === "ko";

  const [universities, setUniversities] = useState<MapUniSummary[]>(
    () => cachedMapSummary?.universities || initialUniversities
  );
  const [cities, setCities] = useState<MapCityHub[]>(
    () => cachedMapSummary?.cities || initialCities
  );
  const [bundleLoaded, setBundleLoaded] = useState<boolean>(() => Boolean(cachedMapSummary));

  // Hydrate full 4,500+ global university summary once per session via cached /api/map/summary
  useEffect(() => {
    if (cachedMapSummary) {
      setUniversities(cachedMapSummary.universities);
      setCities(cachedMapSummary.cities);
      setBundleLoaded(true);
      return;
    }
    let alive = true;
    fetchMapSummaryOnce().then((data) => {
      if (!alive || !data) return;
      setUniversities(data.universities);
      setCities(data.cities);
      setBundleLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Sync light/dark theme with body.ca-light
  const [isLight, setIsLight] = useState(false);
  useEffect(() => {
    const sync = () => setIsLight(document.body.classList.contains("ca-light"));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  const uniBySlug = useMemo(() => {
    const m = new Map<string, MapUniSummary>();
    for (const u of universities) m.set(u.slug, u);
    return m;
  }, [universities]);

  const cityBySlug = useMemo(() => {
    const m = new Map<string, MapCityHub>();
    for (const c of cities) m.set(c.slug, c);
    return m;
  }, [cities]);

  const [selectedCitySlug, setSelectedCitySlug] = useState<string | null>(
    initialCitySlug && cityBySlug.has(initialCitySlug) ? initialCitySlug : null
  );
  const [selectedUniSlug, setSelectedUniSlug] = useState<string | null>(
    initialUniSlug && uniBySlug.has(initialUniSlug) ? initialUniSlug : null
  );
  const [sortMode, setSortMode] = useState<SortMode>("db");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [basemap, setBasemap] = useState<BasemapMode>("clean");
  const [mobileView, setMobileView] = useState<"map" | "list">(
    initialCitySlug || initialUniSlug ? "list" : "map"
  );
  const [hoverCard, setHoverCard] = useState<HoverCardState | null>(null);
  const [hoveredListSlug, setHoveredListSlug] = useState<string | null>(null);
  const [viewportBounds, setViewportBounds] = useState<{
    west: number;
    east: number;
    south: number;
    north: number;
    zoom: number;
  } | null>(null);

  // Detail cache & active detail state (loaded instantly on university click)
  const detailCacheRef = useRef<Map<string, MapUniDetail>>(new Map());
  const [activeDetail, setActiveDetail] = useState<MapUniDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const activeMarkerRef = useRef<maplibregl.Marker | null>(null);
  const cityMarkersRef = useRef<maplibregl.Marker[]>([]);
  const uniMarkersRef = useRef<maplibregl.Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);

  const selectedCity = selectedCitySlug ? cityBySlug.get(selectedCitySlug) || null : null;
  const selectedUni = selectedUniSlug ? uniBySlug.get(selectedUniSlug) || null : null;
  const [urlHydrated, setUrlHydrated] = useState(false);

  // Restore exact ?city=, ?uni=, ?sort= from URL on mount (critical for Browser Back!)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const applyFromUrl = (shouldFly: boolean) => {
      const sp = new URLSearchParams(window.location.search);
      const uParam = sp.get("uni")?.toLowerCase().trim() || null;
      const cParam = sp.get("city")?.toLowerCase().trim() || null;
      const sParam = sp.get("sort")?.toLowerCase().trim() as SortMode | undefined;

      if (sParam === "rank" || sParam === "db" || sParam === "rate") {
        setSortMode(sParam);
      }

      if (uParam && uniBySlug.has(uParam)) {
        const u = uniBySlug.get(uParam)!;
        setSelectedUniSlug(uParam);
        if (cParam && cityBySlug.has(cParam)) setSelectedCitySlug(cParam);
        else if (cityBySlug.has(u.citySlug)) setSelectedCitySlug(u.citySlug);
        if (shouldFly && mapRef.current) {
          mapRef.current.flyTo({ center: [u.lng, u.lat], zoom: Math.max(mapRef.current.getZoom(), 11.8), duration: 500 });
        }
      } else if (cParam && cityBySlug.has(cParam)) {
        const c = cityBySlug.get(cParam)!;
        setSelectedUniSlug(null);
        setSelectedCitySlug(cParam);
        if (shouldFly && mapRef.current) {
          mapRef.current.flyTo({ center: [c.lng, c.lat], zoom: 10.8, duration: 500 });
        }
      } else if (!initialCitySlug && !initialUniSlug) {
        setSelectedUniSlug(null);
        setSelectedCitySlug(null);
      }
    };

    applyFromUrl(false);
    if (bundleLoaded || universities.length > 500) {
      setUrlHydrated(true);
    }

    const onPopState = () => applyFromUrl(true);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [uniBySlug, cityBySlug, initialCitySlug, initialUniSlug, bundleLoaded, universities.length]);

  // Persist current city / university / sort directly into URL history entry so Browser Back restores exact state!
  useEffect(() => {
    if (typeof window === "undefined" || !urlHydrated) return;
    try {
      const url = new URL(window.location.href);
      // On /map/[city], only add ?city= if user switched away from initialCitySlug
      if (selectedCitySlug && selectedCitySlug !== initialCitySlug) {
        url.searchParams.set("city", selectedCitySlug);
      } else {
        url.searchParams.delete("city");
      }
      if (selectedUniSlug) {
        url.searchParams.set("uni", selectedUniSlug);
      } else {
        url.searchParams.delete("uni");
      }
      if (sortMode !== "db") {
        url.searchParams.set("sort", sortMode);
      } else {
        url.searchParams.delete("sort");
      }
      const nextHref = `${url.pathname}${url.search}${url.hash}`;
      const curHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextHref !== curHref) {
        window.history.replaceState(window.history.state, "", nextHref);
      }
    } catch {
      // ignore history errors
    }
  }, [urlHydrated, selectedCitySlug, selectedUniSlug, sortMode, initialCitySlug]);

  // Fetch university real CrossAdmit detail when a university is selected
  useEffect(() => {
    if (!selectedUniSlug) {
      setActiveDetail(null);
      setDetailLoading(false);
      return;
    }
    const cached = detailCacheRef.current.get(selectedUniSlug);
    if (cached) {
      setActiveDetail(cached);
      setDetailLoading(false);
      return;
    }
    let alive = true;
    setDetailLoading(true);
    fetch(`/api/map/uni/${encodeURIComponent(selectedUniSlug)}`)
      .then((r) => r.json())
      .then((json) => {
        if (!alive) return;
        if (json?.success && json.detail) {
          detailCacheRef.current.set(selectedUniSlug, json.detail);
          setActiveDetail(json.detail);
        } else {
          setActiveDetail(null);
        }
      })
      .catch(() => {
        if (alive) setActiveDetail(null);
      })
      .finally(() => {
        if (alive) setDetailLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [selectedUniSlug]);

  // GeoJSON data for MapLibre native WebGL rendering (60fps, 0 DOM jank across 5,353 pins!)
  const uniGeoJson = useMemo(() => {
    return {
      type: "FeatureCollection" as const,
      features: universities.map((u) => ({
        type: "Feature" as const,
        geometry: {
          type: "Point" as const,
          coordinates: [u.lng, u.lat],
        },
        properties: {
          slug: u.slug,
          label: u.region === "KR" && lang === "ko" ? u.name.ko.replace(/\([^)]*캠\)$/, "") : u.shortName,
          globalRank: u.globalRank,
          dbCount: u.dbCount,
          crossAdmitRate: u.crossAdmitRate,
          tier: u.globalRank <= 30 || u.countryRank <= 3 ? 1 : u.dbCount >= 150 ? 2 : 3,
          citySlug: u.citySlug,
        },
      })),
    };
  }, [universities, lang]);

  const flyToLocation = useCallback((lng: number, lat: number, zoom: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({ center: [lng, lat], zoom, duration: 750, essential: true });
  }, []);

  const handleSelectCity = useCallback(
    (citySlug: string | null, shouldFly = true) => {
      setSelectedUniSlug(null);
      setSelectedCitySlug(citySlug);
      setHoverCard(null);
      if (!citySlug) {
        if (shouldFly) flyToLocation(16, 18, 1.7);
        return;
      }
      const c = cityBySlug.get(citySlug);
      if (c && shouldFly) {
        const z = c.universityCount >= 20 ? 10.7 : c.universityCount >= 6 ? 10.2 : 10.8;
        flyToLocation(c.lng, c.lat, z);
      }
    },
    [cityBySlug, flyToLocation, isKo]
  );

  const handleSelectUni = useCallback(
    (slug: string, shouldFly = true) => {
      const u = uniBySlug.get(slug);
      if (!u) return;
      setSelectedUniSlug(slug);
      if (cityBySlug.has(u.citySlug)) {
        setSelectedCitySlug(u.citySlug);
      }
      setHoverCard(null);
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        setMobileView("list");
      }
      if (shouldFly) {
        const currentZoom = mapRef.current?.getZoom() || 4;
        flyToLocation(u.lng, u.lat, Math.max(currentZoom, 11.4));
      }
    },
    [uniBySlug, cityBySlug, flyToLocation]
  );

  // Setup clean, valid WebGL background dot layer (only shown when zoomed out < 8.4; zoomed in uses crisp Logo Markers!)
  const attachMapLayers = useCallback(
    (map: maplibregl.Map, lightTheme: boolean) => {
      if (!map.getSource("universities")) {
        map.addSource("universities", { type: "geojson", data: uniGeoJson });
      }

      if (!map.getLayer("uni-dots")) {
        map.addLayer({
          id: "uni-dots",
          type: "circle",
          source: "universities",
          maxzoom: 8.5,
          paint: {
            "circle-radius": [
              "interpolate",
              ["linear"],
              ["zoom"],
              1.3, 2.8,
              4.0, 4.0,
              6.5, 4.8,
              8.4, 5.8,
            ],
            "circle-color": [
              "case",
              ["==", ["get", "tier"], 1], "#FDE047",
              lightTheme ? "#1E293B" : "#CBD5E1",
            ],
            "circle-opacity": 0.86,
            "circle-stroke-width": 1,
            "circle-stroke-color": lightTheme ? "#FFFFFF" : "#0B1120",
          },
        });
      }
    },
    [uniGeoJson]
  );

  // Initialize MapLibre once (respects URL ?uni= / ?city= immediately so Browser Back lands right on zoomed campus!)
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const sp = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const urlUniSlug = sp?.get("uni")?.toLowerCase().trim() || null;
    const urlCitySlug = sp?.get("city")?.toLowerCase().trim() || null;

    const resolvedUniSlug = (urlUniSlug && uniBySlug.has(urlUniSlug) ? urlUniSlug : null) || initialUniSlug;
    const resolvedCitySlug = (urlCitySlug && cityBySlug.has(urlCitySlug) ? urlCitySlug : null) || initialCitySlug;

    const initUni = resolvedUniSlug ? uniBySlug.get(resolvedUniSlug) : null;
    const initCity = resolvedCitySlug ? cityBySlug.get(resolvedCitySlug) : null;
    const startCenter: [number, number] = initUni
      ? [initUni.lng, initUni.lat]
      : initCity
        ? [initCity.lng, initCity.lat]
        : [18, 20];
    const startZoom = initUni ? 11.8 : initCity ? 10.8 : 1.75;

    const initialLight = document.body.classList.contains("ca-light");
    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: buildMapStyle("clean", initialLight),
      center: startCenter,
      zoom: startZoom,
      minZoom: 1.3,
      maxZoom: 17,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    mapRef.current = map;

    const updateBounds = () => {
      const b = map.getBounds();
      setViewportBounds({
        west: b.getWest(),
        east: b.getEast(),
        south: b.getSouth(),
        north: b.getNorth(),
        zoom: map.getZoom(),
      });
    };

    map.on("load", () => {
      attachMapLayers(map, initialLight);
      updateBounds();
      setMapReady(true);
    });

    map.on("movestart", () => {
      setHoverCard(null);
    });
    map.on("moveend", updateBounds);

    // Zoomed-out background dot hover & click
    map.on("mousemove", "uni-dots", (e) => {
      const feat = e.features?.[0];
      const slug = feat?.properties?.slug as string | undefined;
      if (!slug) return;
      const u = uniBySlug.get(slug);
      if (!u) return;
      map.getCanvas().style.cursor = "pointer";
      setHoverCard({ uni: u, x: e.point.x, y: e.point.y });
    });

    map.on("mouseleave", "uni-dots", () => {
      map.getCanvas().style.cursor = "";
      setHoverCard(null);
    });

    map.on("click", "uni-dots", (e) => {
      const slug = e.features?.[0]?.properties?.slug as string | undefined;
      if (slug) handleSelectUni(slug, true);
    });

    return () => {
      for (const m of cityMarkersRef.current) m.remove();
      cityMarkersRef.current = [];
      for (const m of uniMarkersRef.current) m.remove();
      uniMarkersRef.current = [];
      activeMarkerRef.current?.remove();
      activeMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep MapLibre GeoJSON source synced once full /api/map/summary finishes hydrating
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource("universities") as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(uniGeoJson);
    }
    // If user landed via Back on ?uni=... or ?city=... before bundle finished loading, fly cleanly now!
    if (bundleLoaded && typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const uParam = sp.get("uni")?.toLowerCase().trim();
      const cParam = sp.get("city")?.toLowerCase().trim();
      if (uParam && uniBySlug.has(uParam)) {
        const u = uniBySlug.get(uParam)!;
        map.jumpTo({ center: [u.lng, u.lat], zoom: 11.8 });
      } else if (cParam && cityBySlug.has(cParam)) {
        const c = cityBySlug.get(cParam)!;
        map.jumpTo({ center: [c.lng, c.lat], zoom: 10.8 });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uniGeoJson, mapReady, bundleLoaded]);

  // Render collision-free City Bubbles when zoomed out (zoom < 8.4)
  // AND crisp real University Logo Pins when zoomed in (zoom >= 8.4)!
  // IMPORTANT: NEVER mutate style.transform on the root Marker wrapper element (MapLibre uses it for positioning!).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !viewportBounds) return;

    for (const m of cityMarkersRef.current) m.remove();
    cityMarkersRef.current = [];
    for (const m of uniMarkersRef.current) m.remove();
    uniMarkersRef.current = [];

    if (viewportBounds.zoom < 8.4) {
      // Spatial collision-free global city pills:
      // Low minimum threshold + generous non-overlapping budget ensures Africa, South America,
      // Oceania, Central Asia, Middle East, and Canada ALL show rich city hubs alongside US/EU/Asia!
      const minUnis = viewportBounds.zoom < 5.0 ? 2 : 1;
      const maxPills = viewportBounds.zoom < 2.8 ? 72 : viewportBounds.zoom < 5.5 ? 58 : 44;
      const candidates = cities.filter(
        (c) =>
          (c.universityCount >= minUnis || c.totalDbCount >= 1200) &&
          c.lng >= viewportBounds.west - 1 &&
          c.lng <= viewportBounds.east + 1 &&
          c.lat >= viewportBounds.south - 1 &&
          c.lat <= viewportBounds.north + 1
      );

      const placed: Array<{ x: number; y: number }> = [];
      const visibleCities: MapCityHub[] = [];
      const minDx = viewportBounds.zoom < 2.8 ? 58 : 66;
      const minDy = viewportBounds.zoom < 2.8 ? 22 : 26;
      for (const c of candidates) {
        if (visibleCities.length >= maxPills) break;
        const pt = map.project([c.lng, c.lat]);
        const collides = placed.some(
          (p) => Math.abs(p.x - pt.x) < minDx && Math.abs(p.y - pt.y) < minDy
        );
        if (collides && c.slug !== selectedCitySlug) continue;
        placed.push({ x: pt.x, y: pt.y });
        visibleCities.push(c);
      }

      for (const c of visibleCities) {
        // Outer wrapper is owned exclusively by MapLibre (never touch wrapper.style.transform!)
        const wrapper = document.createElement("div");
        wrapper.style.cssText = "cursor:pointer;";

        const pill = document.createElement("button");
        pill.type = "button";
        const isSelected = selectedCitySlug === c.slug;
        pill.style.cssText = `display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:9999px;font-size:11px;font-weight:800;line-height:1;cursor:pointer;white-space:nowrap;backdrop-filter:blur(8px);transition:transform 0.14s ease, box-shadow 0.14s ease;box-shadow:0 4px 14px rgba(0,0,0,0.35);${
          isSelected
            ? "background:#FDE047;color:#0B111C;border:1.5px solid #0B111C;"
            : isLight
              ? "background:rgba(15,23,42,0.88);color:#F8FAFC;border:1px solid rgba(253,224,71,0.55);"
              : "background:rgba(14,21,35,0.92);color:#F1F5F9;border:1px solid rgba(253,224,71,0.45);"
        }`;
        const nameSpan = document.createElement("span");
        nameSpan.textContent = pick4(c.name, lang, c.slug);
        const cntSpan = document.createElement("span");
        cntSpan.textContent = String(c.universityCount);
        cntSpan.style.cssText = isSelected
          ? "font-family:monospace;font-size:10px;opacity:0.8;"
          : "font-family:monospace;font-size:10px;color:#FDE047;";
        pill.appendChild(nameSpan);
        pill.appendChild(cntSpan);
        pill.onmouseenter = () => {
          wrapper.style.zIndex = "25";
          pill.style.transform = "scale(1.08)";
        };
        pill.onmouseleave = () => {
          wrapper.style.zIndex = "";
          pill.style.transform = "scale(1)";
        };
        pill.onclick = (ev) => {
          ev.stopPropagation();
          handleSelectCity(c.slug, true);
        };

        wrapper.appendChild(pill);
        const marker = new maplibregl.Marker({ element: wrapper, anchor: "center" })
          .setLngLat([c.lng, c.lat])
          .addTo(map);
        cityMarkersRef.current.push(marker);
      }
      return;
    }

    // ZOOMED IN (zoom >= 8.4): Render crisp official University Logo Pins inside current viewport!
    const padLng = (viewportBounds.east - viewportBounds.west) * 0.08;
    const padLat = (viewportBounds.north - viewportBounds.south) * 0.08;
    const visibleUnis = universities
      .filter(
        (u) =>
          u.lng >= viewportBounds.west - padLng &&
          u.lng <= viewportBounds.east + padLng &&
          u.lat >= viewportBounds.south - padLat &&
          u.lat <= viewportBounds.north + padLat
      )
      .sort((a, b) => b.dbCount - a.dbCount || b.crossAdmitRate - a.crossAdmitRate)
      .slice(0, 75);

    const showShortLabel = viewportBounds.zoom >= 11.4;
    const placedLogos: Array<{ x: number; y: number }> = [];
    const minLogoGap = viewportBounds.zoom >= 12.2 ? 18 : viewportBounds.zoom >= 10.6 ? 26 : 32;

    for (const u of visibleUnis) {
      if (u.slug === selectedUniSlug) continue; // rendered by activeMarkerRef on top
      const pt = map.project([u.lng, u.lat]);
      const tooClose = placedLogos.some(
        (p) => Math.hypot(p.x - pt.x, p.y - pt.y) < minLogoGap
      );
      if (tooClose) continue;
      placedLogos.push({ x: pt.x, y: pt.y });

      const isTopTier = u.dbCount >= 1000 || u.globalRank <= 30 || u.countryRank <= 10;
      const wrapper = document.createElement("div");
      wrapper.style.cssText = "cursor:pointer;";

      const inner = document.createElement("button");
      inner.type = "button";
      inner.style.cssText = showShortLabel
        ? `display:inline-flex;align-items:center;gap:5px;padding:3px 8px 3px 3px;border-radius:9999px;cursor:pointer;transition:transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,0.42);${
            isLight
              ? `background:rgba(255,255,255,0.96);color:#0F172A;border:1.5px solid ${isTopTier ? "#CA8A04" : "rgba(15,23,42,0.22)"};`
              : `background:rgba(13,20,34,0.94);color:#F8FAFC;border:1.5px solid ${isTopTier ? "#FDE047" : "rgba(148,163,184,0.45)"};`
          }`
        : `width:32px;height:32px;border-radius:9999px;display:inline-flex;align-items:center;justify-content:center;padding:3px;cursor:pointer;transition:transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;background:#FFFFFF;box-shadow:0 4px 14px rgba(0,0,0,0.42);border:2px solid ${
            isTopTier ? "#FDE047" : isLight ? "#334155" : "#94A3B8"
          };`;

      if (showShortLabel) {
        const logoBox = document.createElement("span");
        logoBox.style.cssText =
          "width:22px;height:22px;border-radius:9999px;background:#FFFFFF;display:inline-flex;align-items:center;justify-content:center;padding:2px;flex-shrink:0;";
        if (u.logoUrl) {
          const img = document.createElement("img");
          img.src = u.logoUrl;
          img.alt = u.shortName;
          img.loading = "lazy";
          img.style.cssText = "width:100%;height:100%;object-fit:contain;pointer-events:none;";
          img.onerror = () => {
            img.remove();
            const dot = document.createElement("span");
            dot.textContent = u.shortName.slice(0, 2);
            dot.style.cssText = "font-size:9px;font-weight:900;color:#0F172A;";
            logoBox.appendChild(dot);
          };
          logoBox.appendChild(img);
        } else {
          const dot = document.createElement("span");
          dot.textContent = u.shortName.slice(0, 2);
          dot.style.cssText = "font-size:9px;font-weight:900;color:#0F172A;";
          logoBox.appendChild(dot);
        }
        const lbl = document.createElement("span");
        lbl.textContent =
          u.region === "KR" && lang === "ko"
            ? u.name.ko.replace(/\([^)]*캠\)$/, "").replace(/대학교$/, "대")
            : u.shortName;
        lbl.style.cssText = "font-size:11px;font-weight:800;line-height:1;";
        inner.appendChild(logoBox);
        inner.appendChild(lbl);
      } else if (u.logoUrl) {
        const img = document.createElement("img");
        img.src = u.logoUrl;
        img.alt = u.shortName;
        img.loading = "lazy";
        img.style.cssText = "width:100%;height:100%;object-fit:contain;border-radius:9999px;pointer-events:none;";
        img.onerror = () => {
          img.remove();
          const abbr = document.createElement("span");
          abbr.textContent = u.shortName.slice(0, 2);
          abbr.style.cssText = "font-size:10px;font-weight:900;color:#0F172A;pointer-events:none;";
          inner.appendChild(abbr);
        };
        inner.appendChild(img);
      } else {
        const abbr = document.createElement("span");
        abbr.textContent = u.shortName.slice(0, 2);
        abbr.style.cssText = "font-size:10px;font-weight:900;color:#0F172A;pointer-events:none;";
        inner.appendChild(abbr);
      }

      inner.onmouseenter = () => {
        wrapper.style.zIndex = "30";
        inner.style.transform = "scale(1.14)";
        inner.style.borderColor = "#FDE047";
        const screenPt = map.project([u.lng, u.lat]);
        setHoverCard({ uni: u, x: screenPt.x, y: screenPt.y });
      };
      inner.onmouseleave = () => {
        wrapper.style.zIndex = "";
        inner.style.transform = "scale(1)";
        inner.style.borderColor = isTopTier ? (isLight && showShortLabel ? "#CA8A04" : "#FDE047") : isLight ? "#334155" : "#94A3B8";
        setHoverCard(null);
      };
      inner.onclick = (ev) => {
        ev.stopPropagation();
        handleSelectUni(u.slug, true);
      };

      wrapper.appendChild(inner);
      const marker = new maplibregl.Marker({ element: wrapper, anchor: "center" })
        .setLngLat([u.lng, u.lat])
        .addTo(map);
      uniMarkersRef.current.push(marker);
    }
  }, [mapReady, viewportBounds, cities, universities, lang, isLight, selectedCitySlug, selectedUniSlug, handleSelectCity, handleSelectUni]);

  // Re-apply style cleanly when user switches Light/Dark theme OR Map/Satellite mode
  const prevStyleKeyRef = useRef<string>("");
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const key = `${basemap}:${isLight}`;
    if (!prevStyleKeyRef.current) {
      prevStyleKeyRef.current = key;
      return;
    }
    if (prevStyleKeyRef.current === key) return;
    prevStyleKeyRef.current = key;
    map.setStyle(buildMapStyle(basemap, isLight));
    map.once("style.load", () => {
      attachMapLayers(map, isLight);
    });
  }, [basemap, isLight, mapReady, attachMapLayers]);

  // Keep selected / list-hovered university highlighted with a crisp elevated logo marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    activeMarkerRef.current?.remove();
    activeMarkerRef.current = null;

    const targetSlug = selectedUniSlug || hoveredListSlug;
    if (!targetSlug) return;
    const u = uniBySlug.get(targetSlug);
    if (!u) return;

    const wrapper = document.createElement("div");
    wrapper.style.cssText = "z-index:40;cursor:pointer;";

    const el = document.createElement("div");
    el.className = "ca-map-active-pin";
    el.style.cssText =
      "display:inline-flex;align-items:center;gap:6px;padding:4px 10px 4px 5px;border-radius:9999px;background:#111827;color:#F8FAFC;border:2px solid #FDE047;box-shadow:0 10px 28px rgba(0,0,0,0.5);font-size:12px;font-weight:800;white-space:nowrap;transform:translateY(-6px);";

    if (u.logoUrl) {
      const imgWrap = document.createElement("span");
      imgWrap.style.cssText =
        "width:22px;height:22px;border-radius:9999px;background:#fff;display:inline-flex;align-items:center;justify-content:center;padding:2px;flex-shrink:0;";
      const img = document.createElement("img");
      img.src = u.logoUrl;
      img.alt = u.shortName;
      img.style.cssText = "width:100%;height:100%;object-fit:contain;pointer-events:none;";
      imgWrap.appendChild(img);
      el.appendChild(imgWrap);
    }
    const label = document.createElement("span");
    label.textContent = `${formatUniversityName(u.name, lang, u.region)} · ${u.crossAdmitRate}%`;
    el.appendChild(label);

    el.onmouseenter = () => {
      const screenPt = map.project([u.lng, u.lat]);
      setHoverCard({ uni: u, x: screenPt.x, y: screenPt.y });
    };
    el.onmouseleave = () => {
      setHoverCard(null);
    };

    wrapper.appendChild(el);
    activeMarkerRef.current = new maplibregl.Marker({ element: wrapper, anchor: "bottom" })
      .setLngLat([u.lng, u.lat])
      .addTo(map);
  }, [selectedUniSlug, hoveredListSlug, uniBySlug, mapReady, lang]);

  // Quick cities bar
  const quickCities = useMemo(() => {
    const list = QUICK_CITY_SLUGS_BY_LANG[lang] || QUICK_CITY_SLUGS_BY_LANG.default;
    return list
      .map((sl) => cityBySlug.get(sl))
      .filter((c): c is MapCityHub => Boolean(c));
  }, [lang, cityBySlug]);

  // Search dropdown results (cities + universities)
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { matchedCities: [] as MapCityHub[], matchedUnis: [] as MapUniSummary[] };
    const matchedCities = cities
      .filter(
        (c) =>
          c.name.ko.toLowerCase().includes(q) ||
          c.name.en.toLowerCase().includes(q) ||
          c.name.ja.toLowerCase().includes(q) ||
          c.name.zh.toLowerCase().includes(q) ||
          c.country.toLowerCase().includes(q)
      )
      .slice(0, 5);
    const matchedUnis = universities
      .filter(
        (u) =>
          u.name.ko.toLowerCase().includes(q) ||
          u.name.en.toLowerCase().includes(q) ||
          u.name.ja.toLowerCase().includes(q) ||
          u.shortName.toLowerCase().includes(q) ||
          u.city.toLowerCase().includes(q)
      )
      .sort((a, b) => a.globalRank - b.globalRank)
      .slice(0, 7);
    return { matchedCities, matchedUnis };
  }, [searchQuery, cities, universities]);

  // Left panel university list (either selected city's universities OR current viewport universities!)
  const displayedUnis = useMemo(() => {
    let base: MapUniSummary[];
    if (selectedCity) {
      base = selectedCity.universitySlugs
        .map((sl) => uniBySlug.get(sl))
        .filter((u): u is MapUniSummary => Boolean(u));
    } else if (viewportBounds) {
      base = universities.filter(
        (u) =>
          u.lng >= viewportBounds.west &&
          u.lng <= viewportBounds.east &&
          u.lat >= viewportBounds.south &&
          u.lat <= viewportBounds.north
      );
      if (base.length === 0) base = universities;
    } else {
      base = universities;
    }

    const sorted = base.slice().sort((a, b) => {
      if (sortMode === "db") return b.dbCount - a.dbCount || a.globalRank - b.globalRank;
      if (sortMode === "rate") return b.crossAdmitRate - a.crossAdmitRate || b.dbCount - a.dbCount;
      return a.globalRank - b.globalRank;
    });
    return selectedCity ? sorted : sorted.slice(0, 60);
  }, [selectedCity, uniBySlug, viewportBounds, universities, sortMode]);

  // Theme tokens for razor-sharp sleek dark & light aesthetics
  const surfaceBg = isLight ? "bg-white text-slate-900" : "bg-[#0B111C] text-slate-100";
  const panelBg = isLight ? "bg-white border-slate-200" : "bg-[#0E1523] border-slate-800/90";
  const subtleCard = isLight
    ? "bg-slate-50 border-slate-200/90"
    : "bg-[#131C2E]/90 border-slate-800/90";
  const mutedText = isLight ? "text-slate-500" : "text-slate-400";
  const rowHover = isLight ? "hover:bg-slate-50" : "hover:bg-[#162033]";
  const hairline = isLight ? "border-slate-200/80" : "border-slate-800/80";

  const labels = {
    searchPlaceholder: pickLang(lang, {
      ko: "도시 또는 대학 검색 (예: 서울, 부산, 도쿄, Boston, SNU)...",
      en: "Search city or university (e.g. Seoul, Boston, Tokyo, MIT)...",
      ja: "都市・大学を検索（例：東京、ソウル、ボストン）...",
      zh: "搜索城市或大学（如：北京、首尔、东京、纽约）...",
      fr: "Rechercher une ville ou université...",
      de: "Stadt oder Universität suchen...",
      es: "Buscar ciudad o universidad...",
      pt: "Buscar cidade ou universidade...",
    }),
    allWorld: pickLang(lang, {
      ko: "전체",
      en: "All",
      ja: "すべて",
      zh: "全部",
      fr: "Tous",
      de: "Alle",
      es: "Todos",
      pt: "Todos",
    }),
    sortRank: pickLang(lang, { ko: "크로스어드밋 스코어 순위순", en: "CrossAdmit Score Rank", ja: "スコア順位順", zh: "按 CrossAdmit 评分排名" }),
    sortDb: pickLang(lang, { ko: "DB 많은순", en: "Most DB Records", ja: "DB件数順", zh: "按记录数" }),
    sortRate: pickLang(lang, { ko: "스코어 높은순", en: "Highest Score", ja: "スコア高い順", zh: "评分从高到低" }),
    caRate: pickLang(lang, { ko: "크로스어드밋 스코어", en: "CrossAdmit Score", ja: "CrossAdmitスコア", zh: "CrossAdmit 评分" }),
    caRank: pickLang(lang, { ko: "크로스어드밋 스코어 순위", en: "CrossAdmit Score Rank", ja: "スコア順位", zh: "评分排名" }),
    caRankShort: pickLang(lang, { ko: "스코어 순위", en: "Score Rank", ja: "スコア順位", zh: "评分排名" }),
    dbCount: pickLang(lang, { ko: "누적 DB", en: "DB Records", ja: "累計DB", zh: "累计数据" }),
    topRivalsTitle: pickLang(lang, {
      ko: "가장 많이 중복 합격한 대학",
      en: "Most Frequent Cross-Admit Rivals",
      ja: "併願・W合格が多いライバル大学",
      zh: "最常见同时录取对比院校",
    }),
    majorsTitle: pickLang(lang, {
      ko: "DB 인기 전공 · 전형 분포",
      en: "Top Majors & Admission Tracks in DB",
      ja: "DB上位専攻・入試区分",
      zh: "热门专业与录取渠道分布",
    }),
    recentTitle: pickLang(lang, {
      ko: "최근 실제 합격·동시합격 DB",
      en: "Recent Admissions & Cross-Admit Records",
      ja: "最新の合格・併願データ",
      zh: "最新真实录取记录",
    }),
    openRawDb: pickLang(lang, {
      ko: "전체 DB 보기",
      en: "View Full DB",
      ja: "全DBを見る",
      zh: "查看全部数据",
    }),
    openLounge: pickLang(lang, {
      ko: "대학 라운지",
      en: "University Hub",
      ja: "大学ラウンジ",
      zh: "大学主页",
    }),
    backToCities: pickLang(lang, {
      ko: "전체 도시",
      en: "All Cities",
      ja: "全都市",
      zh: "所有城市",
    }),
    majorCities: pickLang(lang, {
      ko: "주요 대학 도시",
      en: "Major University Cities",
      ja: "主要大学都市",
      zh: "主要大学城市",
    }),
    inMapView: pickLang(lang, {
      ko: "현재 지도 영역 대학",
      en: "Universities in Map View",
      ja: "表示エリアの大学",
      zh: "当前地图区域高校",
    }),
  };

  return (
    <div className={`w-full ${surfaceBg} flex flex-col`} style={{ height: "calc(100vh - 57px)" }}>
      {/* TOP ULTRA-SLIM CONTROL BAR */}
      <div
        className={`shrink-0 border-b ${panelBg} px-3 sm:px-4 py-2 flex items-center gap-2 z-30`}
      >
        {/* Minimal Search Box */}
        <div className="relative w-56 sm:w-72 shrink-0">
          <Search
            className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`}
          />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={labels.searchPlaceholder}
            className={`w-full rounded-lg border pl-8 pr-7 py-1.5 text-xs font-medium focus:outline-none transition ${
              isLight
                ? "bg-slate-50 border-slate-200 text-slate-900 focus:border-slate-900 focus:bg-white"
                : "bg-[#131C2E] border-slate-700/80 text-slate-100 placeholder:text-slate-500 focus:border-[#FDE047]"
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className={`absolute right-2 top-1/2 -translate-y-1/2 ${mutedText} hover:text-current cursor-pointer`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Instant Search Dropdown */}
          {searchFocused &&
            searchQuery.trim().length > 0 &&
            (searchResults.matchedCities.length > 0 || searchResults.matchedUnis.length > 0) && (
              <div
                className={`absolute left-0 right-0 top-full mt-1.5 rounded-xl border shadow-2xl overflow-hidden z-50 ${
                  isLight ? "bg-white border-slate-200" : "bg-[#111928] border-slate-700"
                }`}
              >
                {searchResults.matchedCities.length > 0 && (
                  <div className={`p-1.5 border-b ${hairline}`}>
                    <div className={`px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
                      {isKo ? "도시" : "Cities"}
                    </div>
                    {searchResults.matchedCities.map((c) => (
                      <button
                        key={c.slug}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectCity(c.slug, true);
                          setSearchQuery("");
                          setMobileView("list");
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left cursor-pointer ${rowHover}`}
                      >
                        <span className="font-bold flex items-center gap-1.5">
                          <MapPin className="w-3 h-3 text-[#FDE047]" />
                          {pick4(c.name, lang, c.slug)}
                          <span className={`font-normal ${mutedText}`}>
                            {formatCountry(c.country, c.countryCode, lang)}
                          </span>
                        </span>
                        <span className={`text-[11px] font-mono ${mutedText}`}>
                          {c.universityCount}
                          {isKo ? "교" : ""}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {searchResults.matchedUnis.length > 0 && (
                  <div className="p-1.5">
                    <div className={`px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
                      {isKo ? "대학" : "Universities"}
                    </div>
                    {searchResults.matchedUnis.map((u) => (
                      <button
                        key={u.slug}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectUni(u.slug, true);
                          setSearchQuery("");
                          setMobileView("list");
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left cursor-pointer ${rowHover}`}
                      >
                        <span className="font-bold truncate">
                          {formatUniversityName(u.name, lang, u.region)}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-emerald-400 shrink-0">
                          {u.crossAdmitRate}%
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
        </div>

        {/* Sleek City Quick Chips */}
        <div className="hidden md:flex flex-1 items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
          <button
            type="button"
            onClick={() => handleSelectCity(null, true)}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition whitespace-nowrap cursor-pointer shrink-0 ${
              !selectedCitySlug && !selectedUniSlug
                ? "bg-[#FDE047] text-[#0B111C]"
                : isLight
                  ? "text-slate-600 hover:bg-slate-100"
                  : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            {labels.allWorld}
          </button>
          {quickCities.map((c) => {
            const active = selectedCitySlug === c.slug;
            return (
              <button
                key={c.slug}
                type="button"
                onClick={() => handleSelectCity(c.slug, true)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1 ${
                  active
                    ? "bg-[#FDE047] text-[#0B111C] font-bold"
                    : isLight
                      ? "text-slate-600 hover:bg-slate-100"
                      : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                <span>{pick4(c.name, lang, c.slug)}</span>
                <span className={`text-[10px] font-mono ${active ? "text-[#0B111C]/70" : mutedText}`}>
                  {c.universityCount}
                </span>
              </button>
            );
          })}
        </div>

        {/* Minimal Sort Selector */}
        <select
          aria-label="Sort universities"
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as SortMode)}
          className={`hidden sm:block rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer focus:outline-none shrink-0 ${
            isLight
              ? "bg-white border-slate-200 text-slate-700"
              : "bg-[#131C2E] border-slate-700/80 text-slate-200"
          }`}
        >
          <option value="rank">{labels.sortRank}</option>
          <option value="db">{labels.sortDb}</option>
          <option value="rate">{labels.sortRate}</option>
        </select>

        {/* Mobile Map/List Toggle */}
        <div className="flex lg:hidden items-center ml-auto rounded-lg border border-slate-700/70 overflow-hidden shrink-0">
          <button
            type="button"
            onClick={() => setMobileView("map")}
            className={`px-2.5 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer ${
              mobileView === "map" ? "bg-[#FDE047] text-[#0B111C]" : mutedText
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>{isKo ? "지도" : "Map"}</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView("list")}
            className={`px-2.5 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer ${
              mobileView === "list" ? "bg-[#FDE047] text-[#0B111C]" : mutedText
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>{isKo ? "목록" : "List"}</span>
          </button>
        </div>
      </div>

      {/* MAIN SPLIT-SCREEN REAL-ESTATE BODY */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* LEFT PANEL: REAL-ESTATE UNIVERSITY DRAWER OR CHAIRPEDIA CITY BOARD */}
        <aside
          className={`${
            mobileView === "list" ? "flex" : "hidden lg:flex"
          } w-full lg:w-[400px] xl:w-[430px] shrink-0 flex-col border-r ${panelBg} min-h-0 z-20`}
        >
          {/* STATE B: UNIVERSITY REAL-ESTATE DETAIL DRAWER */}
          {selectedUni ? (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Top Back Header */}
              <div className={`px-4 py-3 border-b ${hairline} flex items-center justify-between gap-2 shrink-0`}>
                <button
                  type="button"
                  onClick={() => setSelectedUniSlug(null)}
                  className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${mutedText} hover:text-current transition`}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>
                    {selectedCity
                      ? `${pick4(selectedCity.name, lang, selectedCity.slug)} ${isKo ? "대학 목록" : "List"}`
                      : labels.backToCities}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedUniSlug(null)}
                  aria-label="Close detail"
                  className={`p-1 rounded-lg ${rowHover} ${mutedText} cursor-pointer`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Pure CrossAdmit Data Body */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
                {/* Identity */}
                <div className="flex items-start gap-3">
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center p-1.5 shrink-0 ${
                      isLight ? "bg-white border-slate-200" : "bg-white border-slate-700"
                    }`}
                  >
                    {selectedUni.logoUrl ? (
                      <img
                        src={selectedUni.logoUrl}
                        alt={selectedUni.shortName}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Building2 className="w-5 h-5 text-slate-700" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h1 className="text-base font-black tracking-tight leading-snug">
                      {formatUniversityName(selectedUni.name, lang, selectedUni.region)}
                    </h1>
                    <div className={`text-xs mt-0.5 flex items-center gap-1.5 ${mutedText}`}>
                      <span>
                        {selectedCity ? pick4(selectedCity.name, lang, selectedUni.city) : selectedUni.city}
                      </span>
                      <span>·</span>
                      <span>{formatCountry(selectedUni.country, selectedUni.countryCode, lang)}</span>
                    </div>
                  </div>
                </div>

                {/* 3 Core CrossAdmit Metric Cards (each clickable to its full page!) */}
                <div className="grid grid-cols-3 gap-2">
                  <Link
                    href={`/vs?a=${encodeURIComponent(selectedUni.slug)}`}
                    className={`rounded-xl border p-3 transition group hover:border-[#FDE047]/70 ${subtleCard}`}
                  >
                    <div className={`text-[10px] font-semibold tracking-tight flex items-center justify-between ${mutedText}`}>
                      <span>{isKo ? "스코어" : "Score"}</span>
                      <ArrowUpRight className="w-3 h-3 opacity-60 group-hover:text-[#FDE047] group-hover:opacity-100" />
                    </div>
                    <div className="text-lg font-black font-mono mt-0.5 text-emerald-400">
                      {selectedUni.crossAdmitRate.toFixed(1)}%
                    </div>
                    <div className={`text-[10px] mt-0.5 ${mutedText}`}>
                      {isKo ? "VS 비교 보기" : "Open VS"}
                    </div>
                  </Link>
                  <Link
                    href={`/rankings?region=${encodeURIComponent(selectedUni.region)}&sort=preference`}
                    className={`rounded-xl border p-3 transition group hover:border-[#FDE047]/70 ${subtleCard}`}
                  >
                    <div className={`text-[10px] font-semibold tracking-tight flex items-center justify-between ${mutedText}`}>
                      <span>{labels.caRankShort}</span>
                      <ArrowUpRight className="w-3 h-3 opacity-60 group-hover:text-[#FDE047] group-hover:opacity-100" />
                    </div>
                    <div className="text-lg font-black font-mono mt-0.5 text-[#FDE047]">
                      #{selectedUni.countryRank}
                    </div>
                    <div className={`text-[10px] mt-0.5 font-mono ${mutedText}`}>
                      {isKo ? `글로벌 #${selectedUni.globalRank}` : `Global #${selectedUni.globalRank}`}
                    </div>
                  </Link>
                  <Link
                    href={`/raw?schools=${encodeURIComponent(selectedUni.slug)}`}
                    className={`rounded-xl border p-3 transition group hover:border-[#FDE047]/70 ${subtleCard}`}
                  >
                    <div className={`text-[10px] font-semibold uppercase tracking-wider flex items-center justify-between ${mutedText}`}>
                      <span>{labels.dbCount}</span>
                      <ArrowUpRight className="w-3 h-3 opacity-60 group-hover:text-[#FDE047] group-hover:opacity-100" />
                    </div>
                    <div className="text-lg font-black font-mono mt-0.5">
                      {selectedUni.dbCount.toLocaleString()}
                    </div>
                    <div className={`text-[10px] mt-0.5 ${mutedText}`}>
                      {isKo ? "전체 DB 열기" : "View all DB"}
                    </div>
                  </Link>
                </div>

                {/* Section 1: Most Frequent Cross-Admit Rivals */}
                <section>
                  <div className="flex items-center justify-between mb-2.5 gap-2">
                    <h2 className="text-xs font-black tracking-tight flex items-center gap-1.5">
                      <Swords className="w-3.5 h-3.5 text-[#FDE047]" />
                      <span>{labels.topRivalsTitle}</span>
                    </h2>
                    <Link
                      href={`/vs?a=${encodeURIComponent(selectedUni.slug)}`}
                      className="text-[11px] font-bold text-[#FDE047] hover:underline inline-flex items-center gap-0.5 shrink-0"
                    >
                      <span>{isKo ? "전체 VS 보기" : "All VS"}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </div>

                  {detailLoading ? (
                    <div className="space-y-2">
                      {[1, 2, 3, 4].map((n) => (
                        <div
                          key={n}
                          className={`h-11 rounded-xl animate-pulse ${
                            isLight ? "bg-slate-100" : "bg-slate-800/60"
                          }`}
                        />
                      ))}
                    </div>
                  ) : activeDetail && activeDetail.rivals.length > 0 ? (
                    <div className={`rounded-xl border divide-y ${subtleCard} ${hairline}`}>
                      {activeDetail.rivals.slice(0, 7).map((rv) => {
                        const win = rv.winRate >= 50;
                        return (
                          <div
                            key={rv.slug}
                            className={`px-3 py-2.5 flex items-center gap-2.5 transition ${rowHover}`}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectUni(rv.slug, true)}
                              title={isKo ? "지도에서 이 대학으로 이동" : "Jump on map"}
                              className="w-6 h-6 rounded-md bg-white border border-slate-200/80 flex items-center justify-center p-0.5 shrink-0 cursor-pointer hover:border-[#FDE047]"
                            >
                              {rv.logoUrl ? (
                                <img src={rv.logoUrl} alt={rv.shortName} className="w-full h-full object-contain" />
                              ) : (
                                <Building2 className="w-3.5 h-3.5 text-slate-600" />
                              )}
                            </button>
                            <Link
                              href={`/vs/${rv.pairSlug}`}
                              className="min-w-0 flex-1 group block"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold truncate group-hover:text-[#FDE047] transition">
                                  vs {formatUniversityName(rv.name, lang, uniBySlug.get(rv.slug)?.region)}
                                </span>
                                <span className={`text-[11px] font-mono shrink-0 ${mutedText}`}>
                                  {rv.total}
                                  {isKo ? "건" : ""}
                                </span>
                              </div>
                              {/* Minimal Win-Rate Bar */}
                              <div className="mt-1 flex items-center gap-2">
                                <div
                                  className={`flex-1 h-1.5 rounded-full overflow-hidden ${
                                    isLight ? "bg-slate-200" : "bg-slate-800"
                                  }`}
                                >
                                  <div
                                    className={`h-full rounded-full ${
                                      win ? "bg-emerald-400" : "bg-rose-400"
                                    }`}
                                    style={{ width: `${Math.max(4, rv.winRate)}%` }}
                                  />
                                </div>
                                <span
                                  className={`text-[11px] font-mono font-bold w-9 text-right ${
                                    win ? "text-emerald-400" : "text-rose-400"
                                  }`}
                                >
                                  {rv.winRate}%
                                </span>
                                <ArrowUpRight className={`w-3.5 h-3.5 shrink-0 ${mutedText} group-hover:text-[#FDE047]`} />
                              </div>
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className={`rounded-xl border p-3.5 text-xs ${subtleCard} ${mutedText}`}>
                      {isKo
                        ? "아직 집계된 동시합격 라이벌 페어가 적습니다."
                        : "Few cross-admit head-to-head matchups recorded yet."}
                    </div>
                  )}
                </section>

                {/* Section 2: DB Top Majors & Admission Tracks (each item clickable to filtered /raw DB!) */}
                {activeDetail &&
                  (activeDetail.topMajors.length > 0 || activeDetail.topAdmissionTypes.length > 0) && (
                    <section className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs font-black tracking-tight">{labels.majorsTitle}</h2>
                        <Link
                          href={`/raw?schools=${encodeURIComponent(selectedUni.slug)}`}
                          className="text-[11px] font-bold text-[#FDE047] hover:underline inline-flex items-center gap-0.5 shrink-0"
                        >
                          <span>{isKo ? "전체 보기" : "View all"}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      </div>
                      {activeDetail.topAdmissionTypes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {activeDetail.topAdmissionTypes.map((at) => (
                            <Link
                              key={at.label}
                              href={`/raw?schools=${encodeURIComponent(selectedUni.slug)}&q=${encodeURIComponent(at.label)}`}
                              className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition hover:border-[#FDE047]/70 ${subtleCard}`}
                            >
                              {at.label}{" "}
                              <span className="font-mono text-[#FDE047] ml-0.5">{at.pct}%</span>
                            </Link>
                          ))}
                        </div>
                      )}
                      {activeDetail.topMajors.length > 0 && (
                        <div className={`rounded-xl border p-2 space-y-1 ${subtleCard}`}>
                          {activeDetail.topMajors.slice(0, 5).map((m) => (
                            <Link
                              key={m.major}
                              href={`/raw?schools=${encodeURIComponent(selectedUni.slug)}&q=${encodeURIComponent(m.major)}`}
                              className={`block rounded-lg px-2 py-1.5 space-y-1 transition group ${rowHover}`}
                            >
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-semibold truncate pr-2 group-hover:text-[#FDE047] transition">
                                  {m.major}
                                </span>
                                <span className={`font-mono shrink-0 inline-flex items-center gap-1 ${mutedText}`}>
                                  <span>
                                    {m.count}
                                    {isKo ? "건" : ""} ({m.pct}%)
                                  </span>
                                  <ArrowUpRight className="w-3 h-3 opacity-50 group-hover:opacity-100 group-hover:text-[#FDE047]" />
                                </span>
                              </div>
                              <div
                                className={`h-1 rounded-full overflow-hidden ${
                                  isLight ? "bg-slate-200" : "bg-slate-800"
                                }`}
                              >
                                <div
                                  className="h-full rounded-full bg-[#FDE047]/80"
                                  style={{ width: `${Math.max(6, m.pct)}%` }}
                                />
                              </div>
                            </Link>
                          ))}
                        </div>
                      )}
                    </section>
                  )}

                {/* Section 3: Recent Real Admissions DB Preview */}
                {activeDetail && activeDetail.recentRecords.length > 0 && (
                  <section className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xs font-black tracking-tight flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{labels.recentTitle}</span>
                      </h2>
                      <Link
                        href={`/raw?schools=${encodeURIComponent(selectedUni.slug)}`}
                        className="text-[11px] font-bold text-[#FDE047] hover:underline inline-flex items-center gap-0.5 shrink-0"
                      >
                        <span>
                          {isKo
                            ? `전체 ${selectedUni.dbCount.toLocaleString()}건`
                            : `All ${selectedUni.dbCount.toLocaleString()}`}
                        </span>
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                    </div>
                    <div className="space-y-2">
                      {activeDetail.recentRecords.slice(0, 4).map((rec) => (
                        <Link
                          key={rec.id}
                          href={rec.dh}
                          className={`block rounded-xl border p-3 transition ${subtleCard} hover:border-[#FDE047]/60`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold truncate">
                              {rec.mj}
                            </span>
                            <span className={`font-mono shrink-0 ${mutedText}`}>
                              {rec.yr} · {rec.at}
                            </span>
                          </div>
                          {rec.aa.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {rec.aa.slice(0, 3).map((b, i) => (
                                <span
                                  key={`${rec.id}-${i}`}
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                    isLight
                                      ? "bg-slate-200/70 text-slate-700"
                                      : "bg-slate-800 text-slate-300"
                                  }`}
                                >
                                  +{b.n}
                                </span>
                              ))}
                            </div>
                          )}
                          {(rec.gp || rec.ts) && (
                            <div className={`mt-1.5 text-[11px] font-mono ${mutedText} truncate`}>
                              {[rec.gp, rec.ts].filter(Boolean).join(" · ")}
                            </div>
                          )}
                          {rec.rv && (
                            <p className={`mt-1.5 text-[11px] leading-relaxed line-clamp-2 ${mutedText}`}>
                              {rec.rv}
                            </p>
                          )}
                        </Link>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              {/* Sticky Clean Bottom CTA Footer */}
              <div className={`p-3 border-t ${hairline} grid grid-cols-2 gap-2 shrink-0`}>
                <Link
                  href={`/raw?schools=${encodeURIComponent(selectedUni.slug)}`}
                  className="rounded-xl bg-[#FDE047] hover:bg-[#FEF08A] text-[#0B111C] py-2.5 px-3 text-xs font-black text-center flex items-center justify-center gap-1 transition"
                >
                  <span>
                    {labels.openRawDb} ({selectedUni.dbCount.toLocaleString()})
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href={`/univ/${encodeURIComponent(selectedUni.slug)}`}
                  className={`rounded-xl border py-2.5 px-3 text-xs font-bold text-center flex items-center justify-center gap-1 transition ${
                    isLight
                      ? "border-slate-300 text-slate-800 hover:bg-slate-50"
                      : "border-slate-700 text-slate-200 hover:bg-slate-800"
                  }`}
                >
                  <span>{labels.openLounge}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ) : selectedCity ? (
            /* STATE A: CHAIRPEDIA-STYLE CITY BOARD (Concise City Intro + Full University List) */
            <div className="flex-1 flex flex-col min-h-0">
              <div className={`px-4 py-3.5 border-b ${hairline} space-y-2.5 shrink-0`}>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectCity(null, true)}
                    className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${mutedText} hover:text-current`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>{labels.backToCities}</span>
                  </button>
                  {selectedCity.featured && (
                    <Link
                      href={`/map/${selectedCity.slug}`}
                      className={`text-[11px] font-semibold inline-flex items-center gap-0.5 ${mutedText} hover:text-[#FDE047]`}
                    >
                      <span>{isKo ? "도시 페이지" : "City Page"}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>

                <div>
                  <div className="flex items-baseline gap-2">
                    <h1 className="text-lg font-black tracking-tight">
                      {pick4(selectedCity.name, lang, selectedCity.slug)}
                    </h1>
                    <span className={`text-xs font-medium ${mutedText}`}>
                      {formatCountry(selectedCity.country, selectedCity.countryCode, lang)}
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed mt-1 ${mutedText}`}>
                    {pick4(selectedCity.summary, lang)}
                  </p>
                </div>

                {/* City Aggregate Strip */}
                <div className="grid grid-cols-3 gap-2 pt-0.5">
                  <div className={`rounded-lg border px-2.5 py-2 ${subtleCard}`}>
                    <div className={`text-[10px] ${mutedText}`}>{isKo ? "대학" : "Schools"}</div>
                    <div className="text-sm font-black font-mono mt-0.5">
                      {selectedCity.universityCount}
                      {isKo ? "개교" : ""}
                    </div>
                  </div>
                  <div className={`rounded-lg border px-2.5 py-2 ${subtleCard}`}>
                    <div className={`text-[10px] ${mutedText}`}>{labels.dbCount}</div>
                    <div className="text-sm font-black font-mono mt-0.5 text-[#FDE047]">
                      {selectedCity.totalDbCount.toLocaleString()}
                    </div>
                  </div>
                  <div className={`rounded-lg border px-2.5 py-2 ${subtleCard}`}>
                    <div className={`text-[10px] ${mutedText}`}>{isKo ? "평균 Rate" : "Avg Rate"}</div>
                    <div className="text-sm font-black font-mono mt-0.5 text-emerald-400">
                      {selectedCity.avgCrossAdmitRate.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Clean City University List */}
              <div className={`flex-1 overflow-y-auto divide-y ${hairline}`}>
                {displayedUnis.map((u, idx) => (
                  <button
                    key={u.slug}
                    type="button"
                    onClick={() => handleSelectUni(u.slug, true)}
                    onMouseEnter={() => setHoveredListSlug(u.slug)}
                    onMouseLeave={() => setHoveredListSlug(null)}
                    className={`w-full px-4 py-3 flex items-center gap-3 text-left transition cursor-pointer ${rowHover}`}
                  >
                    <span className={`w-5 text-[11px] font-mono font-bold text-right shrink-0 ${mutedText}`}>
                      {idx + 1}
                    </span>
                    <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center p-1 shrink-0">
                      {u.logoUrl ? (
                        <img src={u.logoUrl} alt={u.shortName} loading="lazy" className="w-full h-full object-contain" />
                      ) : (
                        <Building2 className="w-4 h-4 text-slate-600" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate">
                        {formatUniversityName(u.name, lang, u.region)}
                      </div>
                      <div className={`text-[11px] mt-0.5 truncate ${mutedText}`}>
                        {u.topRival
                          ? `${isKo ? "최다 중복" : "Top VS"}: ${
                              isKo ? u.topRival.koName : u.topRival.shortName
                            } (${u.topRival.total})`
                          : `${isKo ? "글로벌" : "Global"} #${u.globalRank}`}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-black text-emerald-400">
                        {u.crossAdmitRate.toFixed(1)}%
                      </div>
                      <div className={`text-[10px] font-mono mt-0.5 ${mutedText}`}>
                        DB {u.dbCount.toLocaleString()}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* STATE 0: GLOBAL OVERVIEW — MAJOR CITIES DIRECTORY + VIEWPORT RANKED UNIVERSITIES */
            <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
              {/* Minimalist Overview Header */}
              <div className={`px-4 py-3.5 border-b ${hairline} shrink-0`}>
                <div className="flex items-center justify-between">
                  <h1 className="text-sm font-black tracking-tight flex items-center gap-1.5">
                    <Globe2 className="w-4 h-4 text-[#FDE047]" />
                    <span>
                      {pickLang(lang, {
                        ko: "세계 대학 지도",
                        en: "World University Map",
                        ja: "世界大学マップ",
                        zh: "世界大学地图",
                      })}
                    </span>
                  </h1>
                  <span className={`text-[11px] font-mono ${mutedText}`}>
                    {(totalUniversitiesHint || universities.length).toLocaleString()} · {totalDbRecords.toLocaleString()} DB
                  </span>
                </div>
                <p className={`text-[11px] mt-1 ${mutedText}`}>
                  {pickLang(lang, {
                    ko: "도시를 클릭하면 대학 목록을, 대학을 클릭하면 CrossAdmit 실데이터 상세를 바로 확인합니다.",
                    en: "Click any city for its university board, or any pin for real CrossAdmit data.",
                    ja: "都市をクリックすると大学一覧、大学をクリックするとCrossAdmit実測データが表示されます。",
                    zh: "点击城市查看高校列表，点击大学即可查看 CrossAdmit 真实录取与对比数据。",
                  })}
                </p>
              </div>

              {/* Chairpedia-style Major Cities Grid */}
              <div className={`px-4 py-3 border-b ${hairline} shrink-0`}>
                <div className={`text-[11px] font-bold mb-2 ${mutedText}`}>{labels.majorCities}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {quickCities.slice(0, 10).map((c) => (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => handleSelectCity(c.slug, true)}
                      className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer flex items-center justify-between gap-1 ${subtleCard} hover:border-[#FDE047]/70`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{pick4(c.name, lang, c.slug)}</div>
                        <div className={`text-[10px] font-mono ${mutedText}`}>
                          DB {c.totalDbCount.toLocaleString()}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-[#FDE047] shrink-0">
                        {c.universityCount}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Viewport Universities List */}
              <div className={`px-4 py-2 border-b ${hairline} flex items-center justify-between shrink-0`}>
                <span className={`text-[11px] font-bold ${mutedText}`}>{labels.inMapView}</span>
                <span className={`text-[10px] font-mono ${mutedText}`}>
                  {displayedUnis.length}
                  {isKo ? "개교" : ""}
                </span>
              </div>
              <div className={`divide-y ${hairline}`}>
                {displayedUnis.map((u) => (
                  <button
                    key={u.slug}
                    type="button"
                    onClick={() => handleSelectUni(u.slug, true)}
                    onMouseEnter={() => setHoveredListSlug(u.slug)}
                    onMouseLeave={() => setHoveredListSlug(null)}
                    className={`w-full px-4 py-2.5 flex items-center gap-3 text-left transition cursor-pointer ${rowHover}`}
                  >
                    <span className={`w-7 text-[11px] font-mono font-bold text-right shrink-0 ${mutedText}`}>
                      #{u.globalRank}
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center p-1 shrink-0">
                      {u.logoUrl ? (
                        <img src={u.logoUrl} alt={u.shortName} loading="lazy" className="w-full h-full object-contain" />
                      ) : (
                        <Building2 className="w-3.5 h-3.5 text-slate-600" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate">
                        {formatUniversityName(u.name, lang, u.region)}
                      </div>
                      <div className={`text-[10px] truncate ${mutedText}`}>
                        {cityBySlug.has(u.citySlug)
                          ? pick4(cityBySlug.get(u.citySlug)!.name, lang, u.city)
                          : u.city}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-black text-emerald-400">
                        {u.crossAdmitRate.toFixed(1)}%
                      </div>
                      <div className={`text-[10px] font-mono ${mutedText}`}>
                        DB {u.dbCount.toLocaleString()}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT FULL-BLEED MINIMALIST MAP CANVAS */}
        <div
          className={`${
            mobileView === "map" ? "flex" : "hidden lg:flex"
          } flex-1 relative min-w-0 min-h-0`}
        >
          <div ref={mapContainerRef} className="w-full h-full" />

          {/* Minimal Floating Map/Satellite Switcher (top-right, ultra-clean glass pill) */}
          <div
            className={`absolute top-3 right-3 z-10 inline-flex items-center rounded-xl border p-0.5 backdrop-blur-md shadow-lg ${
              isLight
                ? "bg-white/90 border-slate-200"
                : "bg-[#0E1523]/85 border-slate-700/80"
            }`}
          >
            <button
              type="button"
              onClick={() => setBasemap("clean")}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition flex items-center gap-1 ${
                basemap === "clean"
                  ? "bg-[#FDE047] text-[#0B111C]"
                  : mutedText
              }`}
            >
              <MapIcon className="w-3 h-3" />
              <span>{isKo ? "기본" : "Map"}</span>
            </button>
            <button
              type="button"
              onClick={() => setBasemap("satellite")}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition flex items-center gap-1 ${
                basemap === "satellite"
                  ? "bg-[#FDE047] text-[#0B111C]"
                  : mutedText
              }`}
            >
              <Layers className="w-3 h-3" />
              <span>{isKo ? "위성" : "Satellite"}</span>
            </button>
          </div>

          {/* SLEEK 3-METRIC HOVER TOOLTIP ON UNIVERSITY PIN */}
          {hoverCard && (
            <div
              className="pointer-events-none absolute z-50 w-56 rounded-xl border border-slate-700/90 bg-[#0D1422]/95 text-slate-100 shadow-2xl backdrop-blur-md px-3.5 py-3"
              style={{
                left: Math.min(
                  Math.max(12, hoverCard.x - 112),
                  Math.max(12, (mapContainerRef.current?.clientWidth || 720) - 236)
                ),
                top: hoverCard.y < 165 ? hoverCard.y + 24 : hoverCard.y - 24,
                transform: hoverCard.y < 165 ? "translateY(0)" : "translateY(-100%)",
              }}
            >
              <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
                {hoverCard.uni.logoUrl && (
                  <span className="w-6 h-6 rounded-md bg-white p-0.5 flex items-center justify-center shrink-0">
                    <img
                      src={hoverCard.uni.logoUrl}
                      alt={hoverCard.uni.shortName}
                      className="w-full h-full object-contain"
                    />
                  </span>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-black truncate">
                    {formatUniversityName(hoverCard.uni.name, lang, hoverCard.uni.region)}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {cityBySlug.has(hoverCard.uni.citySlug)
                      ? pick4(cityBySlug.get(hoverCard.uni.citySlug)!.name, lang, hoverCard.uni.city)
                      : hoverCard.uni.city}
                  </div>
                </div>
              </div>
              <div className="pt-2 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{labels.caRate}</span>
                  <span className="font-mono font-black text-emerald-400">
                    {hoverCard.uni.crossAdmitRate.toFixed(1)}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{labels.caRank}</span>
                  <span className="font-mono font-black text-[#FDE047]">
                    {isKo
                      ? `국내 #${hoverCard.uni.countryRank} · 글로벌 #${hoverCard.uni.globalRank}`
                      : `#${hoverCard.uni.globalRank} Global`}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{labels.dbCount}</span>
                  <span className="font-mono font-bold text-slate-100">
                    {hoverCard.uni.dbCount.toLocaleString()}
                    {isKo ? "건" : ""}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
