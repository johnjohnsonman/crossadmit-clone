"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Building2, Filter, MapPin, Navigation, X, ArrowRight } from "lucide-react";
import type { LiveWireRecord, LiveWireSchoolFacet } from "@/app/api/livewire/route";

export const COUNTRY_VIEWS: Record<
  string,
  { label: string; flag: string; center: [number, number]; zoom: number }
> = {
  ALL: { label: "전 세계", flag: "🌍", center: [120, 32], zoom: 1.6 },
  KR: { label: "한국", flag: "🇰🇷", center: [127.6, 36.4], zoom: 6.4 },
  US: { label: "미국", flag: "🇺🇸", center: [-96, 38.5], zoom: 3.3 },
  UK: { label: "영국", flag: "🇬🇧", center: [-1.8, 53.0], zoom: 5.2 },
  CA: { label: "캐나다", flag: "🇨🇦", center: [-96.0, 48.0], zoom: 3.2 },
  JP: { label: "일본", flag: "🇯🇵", center: [138.2, 36.2], zoom: 5.1 },
  CN: { label: "중국", flag: "🇨🇳", center: [116.5, 34.5], zoom: 4.2 },
  ASIA: { label: "아시아", flag: "🇸🇬", center: [112.0, 14.0], zoom: 3.5 },
  EU: { label: "유럽", flag: "🇪🇺", center: [8.0, 47.5], zoom: 4.8 },
  AU: { label: "호주", flag: "🇦🇺", center: [144.0, -33.5], zoom: 4.2 },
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

interface MapSchoolNode {
  slug: string;
  name: string;
  shortName: string;
  color: string;
  city: string;
  country: string;
  region: string;
  lat: number;
  lng: number;
  enrolledCount: number;
  alsoCount: number;
  totalCount: number;
  coverPhotoUrl?: string;
}

export default function LiveWireChairpediaMap({
  filteredRecords,
  schoolFacets,
  serverMapCounts,
  regionFilter,
  selectedSchoolSlug,
  focusedRecord,
  onSelectSchool,
  onClearFocusedRecord,
  onSelectRegion,
}: {
  filteredRecords: LiveWireRecord[];
  schoolFacets: LiveWireSchoolFacet[];
  serverMapCounts?: Array<{ slug: string; enrolled: number; also: number }>;
  regionFilter: string;
  selectedSchoolSlug: string;
  focusedRecord: LiveWireRecord | null;
  onSelectSchool: (slug: string) => void;
  onClearFocusedRecord: () => void;
  onSelectRegion: (region: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [previewNode, setPreviewNode] = useState<MapSchoolNode | null>(null);
  const [imgErr, setImgErr] = useState<Record<string, boolean>>({});

  const facetBySlug = useMemo(
    () => new Map(schoolFacets.map((f) => [f.slug, f])),
    [schoolFacets]
  );

  // Aggregate live marker counts from serverMapCounts (full dataset) or CURRENT filtered records
  const nodes = useMemo<MapSchoolNode[]>(() => {
    const counts = new Map<string, { enrolled: number; also: number }>();

    if (serverMapCounts && serverMapCounts.length > 0) {
      for (const item of serverMapCounts) {
        counts.set(item.slug, { enrolled: item.enrolled, also: item.also });
      }
    } else {
      for (const r of filteredRecords) {
        if (r.registeredSlug && facetBySlug.has(r.registeredSlug)) {
          const c = counts.get(r.registeredSlug) || { enrolled: 0, also: 0 };
          c.enrolled++;
          counts.set(r.registeredSlug, c);
        }
        for (const a of r.alsoAdmitted) {
          if (a.slug && facetBySlug.has(a.slug)) {
            const c = counts.get(a.slug) || { enrolled: 0, also: 0 };
            c.also++;
            counts.set(a.slug, c);
          }
        }
      }
    }

    const out: MapSchoolNode[] = [];
    for (const [slug, c] of counts.entries()) {
      const f = facetBySlug.get(slug);
      if (!f || !Number.isFinite(f.lat) || !Number.isFinite(f.lng)) continue;
      const matchesReg =
        regionFilter === "ALL" ||
        (regionFilter === "EU" ? f.region === "EU" || f.region === "UK" : f.region === regionFilter);
      if (!matchesReg && !focusedRecord) continue;
      out.push({
        slug: f.slug,
        name: f.name,
        shortName: f.shortName,
        color: f.color,
        city: f.city,
        country: f.country,
        region: f.region,
        lat: f.lat,
        lng: f.lng,
        enrolledCount: c.enrolled,
        alsoCount: c.also,
        totalCount: c.enrolled + c.also,
        coverPhotoUrl: f.coverPhotoUrl,
      });
    }

    return out.sort((a, b) => b.totalCount - a.totalCount);
  }, [filteredRecords, serverMapCounts, facetBySlug, regionFilter, focusedRecord]);

  // Initialize MapLibre GL map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let fellBack = false;
    const initialView = COUNTRY_VIEWS[regionFilter] || COUNTRY_VIEWS.ALL;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: initialView.center,
      zoom: initialView.zoom,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    map.on("load", () => {
      setMapReady(true);
    });

    map.on("error", () => {
      if (!fellBack) {
        fellBack = true;
        map.setStyle(OSM_FALLBACK_STYLE);
      }
    });

    mapRef.current = map;
    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fly to region whenever regionFilter changes (unless a specific record route is focused)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || focusedRecord) return;
    const view = COUNTRY_VIEWS[regionFilter] || COUNTRY_VIEWS.ALL;
    map.flyTo({ center: view.center, zoom: view.zoom, duration: 750, essential: true });
  }, [regionFilter, focusedRecord]);

  // Fly to selected school if selectedSchoolSlug changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedSchoolSlug || selectedSchoolSlug === "ALL" || focusedRecord) return;
    const f = facetBySlug.get(selectedSchoolSlug);
    if (f) {
      map.flyTo({ center: [f.lng, f.lat], zoom: Math.max(map.getZoom(), 6.8), duration: 700 });
      const matching = nodes.find((n) => n.slug === selectedSchoolSlug);
      if (matching) setPreviewNode(matching);
    }
  }, [selectedSchoolSlug, facetBySlug, nodes, focusedRecord]);

  // Render markers + optional multi-offer route lines!
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // Update or clear GeoJSON route lines for focusedRecord
    const updateRouteLayer = () => {
      try {
        if (!map.isStyleLoaded()) return;
        const sourceId = "offer-routes";
        const layerId = "offer-routes-line";

        const features: Array<{
          type: "Feature";
          geometry: { type: "LineString"; coordinates: [[number, number], [number, number]] };
          properties: Record<string, string>;
        }> = [];

        if (
          focusedRecord &&
          Number.isFinite(focusedRecord.registeredLng) &&
          Number.isFinite(focusedRecord.registeredLat)
        ) {
          const dest: [number, number] = [
            focusedRecord.registeredLng as number,
            focusedRecord.registeredLat as number,
          ];
          for (const a of focusedRecord.alsoAdmitted) {
            if (Number.isFinite(a.lng) && Number.isFinite(a.lat)) {
              features.push({
                type: "Feature",
                geometry: {
                  type: "LineString",
                  coordinates: [[a.lng as number, a.lat as number], dest],
                },
                properties: { from: a.shortName, to: focusedRecord.registeredShort },
              });
            }
          }
        }

        const geojson = {
          type: "FeatureCollection" as const,
          features,
        };

        const existingSrc = map.getSource(sourceId) as maplibregl.GeoJSONSource | undefined;
        if (existingSrc) {
          existingSrc.setData(geojson);
        } else {
          map.addSource(sourceId, { type: "geojson", data: geojson });
          map.addLayer({
            id: layerId,
            type: "line",
            source: sourceId,
            paint: {
              "line-color": "#111111",
              "line-width": 3,
              "line-dasharray": [2, 2],
              "line-opacity": 0.85,
            },
          });
        }
      } catch {
        // style may still be switching
      }
    };

    if (mapReady) updateRouteLayer();

    // Mode A: Focused multi-offer record route markers
    if (focusedRecord) {
      const bounds = new maplibregl.LngLatBounds();
      let pointCount = 0;

      // Also admitted pins
      for (const a of focusedRecord.alsoAdmitted) {
        if (!Number.isFinite(a.lng) || !Number.isFinite(a.lat)) continue;
        const lngLat: [number, number] = [a.lng as number, a.lat as number];
        bounds.extend(lngLat);
        pointCount++;

        const el = document.createElement("button");
        el.type = "button";
        el.style.cssText = `
          background: #38BDF8;
          color: #111111;
          border: 2.5px solid #111111;
          box-shadow: 3px 3px 0px #111111;
          padding: 3px 8px;
          font-size: 11px;
          font-weight: 900;
          cursor: pointer;
          white-space: nowrap;
        `;
        el.textContent = `합격 · ${a.shortName}`;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          if (a.slug) onSelectSchool(a.slug);
        });
        const marker = new maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(map);
        markersRef.current.push(marker);
      }

      // Enrolled pin (top emphasis!)
      if (
        Number.isFinite(focusedRecord.registeredLng) &&
        Number.isFinite(focusedRecord.registeredLat)
      ) {
        const lngLat: [number, number] = [
          focusedRecord.registeredLng as number,
          focusedRecord.registeredLat as number,
        ];
        bounds.extend(lngLat);
        pointCount++;

        const el = document.createElement("button");
        el.type = "button";
        el.style.cssText = `
          background: #A3E635;
          color: #111111;
          border: 3px solid #111111;
          box-shadow: 4px 4px 0px #111111;
          padding: 5px 10px;
          font-size: 12px;
          font-weight: 900;
          cursor: pointer;
          white-space: nowrap;
          z-index: 10;
        `;
        el.textContent = `★ 최종등록 · ${focusedRecord.registeredShort}`;
        const marker = new maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(map);
        markersRef.current.push(marker);
      }

      if (pointCount >= 2) {
        map.fitBounds(bounds, { padding: 70, maxZoom: 7.2, duration: 750 });
      } else if (pointCount === 1 && focusedRecord.registeredLng && focusedRecord.registeredLat) {
        map.flyTo({
          center: [focusedRecord.registeredLng, focusedRecord.registeredLat],
          zoom: 6.5,
          duration: 700,
        });
      }
      return;
    }

    // Mode B: Chairpedia-style aggregated university count pins
    const maxPins = 90;
    for (const node of nodes.slice(0, maxPins)) {
      const isSelected = selectedSchoolSlug === node.slug || previewNode?.slug === node.slug;
      const el = document.createElement("button");
      el.type = "button";
      el.style.cssText = `
        background: ${isSelected ? "#FDE047" : node.color};
        color: ${isSelected ? "#111111" : "#FFFFFF"};
        border: 2.5px solid #111111;
        box-shadow: ${isSelected ? "4px 4px 0px #111111" : "2.5px 2.5px 0px #111111"};
        padding: ${isSelected ? "4px 9px" : "2.5px 7px"};
        font-size: ${isSelected ? "11.5px" : "10.5px"};
        font-weight: 900;
        cursor: pointer;
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        transform: ${isSelected ? "scale(1.08)" : "scale(1)"};
        z-index: ${isSelected ? "20" : "1"};
      `;
      el.innerHTML = `<span>${node.shortName}</span><span style="background:${
        isSelected ? "#111111" : "rgba(255,255,255,0.92)"
      };color:${
        isSelected ? "#FDE047" : "#111111"
      };padding:0 4px;font-size:10px;font-weight:900;">${node.totalCount}</span>`;

      el.addEventListener("click", (e) => {
        e.stopPropagation();
        setPreviewNode(node);
        map.flyTo({
          center: [node.lng, node.lat],
          zoom: Math.max(map.getZoom(), 5.8),
          duration: 600,
        });
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([node.lng, node.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [nodes, focusedRecord, selectedSchoolSlug, previewNode?.slug, mapReady, onSelectSchool]);

  const previewSample = useMemo(() => {
    if (!previewNode) return null;
    return filteredRecords.find(
      (r) =>
        r.registeredSlug === previewNode.slug ||
        r.alsoAdmitted.some((a) => a.slug === previewNode.slug)
    );
  }, [previewNode, filteredRecords]);

  return (
    <div className="nb-box bg-white overflow-hidden relative flex flex-col h-[420px] lg:h-[calc(100vh-140px)] lg:min-h-[600px]">
      {/* Top Overlay Control Strip inside Map */}
      <div className="bg-[#111111] text-white px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs z-20">
        <div className="flex items-center gap-2 font-black">
          <MapPin className="w-3.5 h-3.5 text-[#FDE047]" />
          <span>복수합격 분포 지도</span>
          <span className="bg-[#FDE047] text-[#111111] px-1.5 py-0.5 text-[10px] tabular">
            {focusedRecord ? `${focusedRecord.offerCount}개교 경로` : `${nodes.length}개교`}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {regionFilter !== "ALL" && !focusedRecord && (
            <button
              type="button"
              onClick={() => onSelectRegion("ALL")}
              className="bg-white/15 hover:bg-white/25 px-2 py-0.5 text-[10px] font-black cursor-pointer"
            >
              🌍 전 세계 보기
            </button>
          )}
          {focusedRecord && (
            <button
              type="button"
              onClick={onClearFocusedRecord}
              className="bg-[#FDE047] text-[#111111] px-2 py-0.5 text-[10px] font-black cursor-pointer inline-flex items-center gap-1"
            >
              <X className="w-3 h-3" />
              <span>경로 닫기</span>
            </button>
          )}
        </div>
      </div>

      {/* Focused Multi-Offer Route Banner */}
      {focusedRecord && (
        <div className="bg-[#A3E635] border-b-2 border-[#111111] px-3 py-2 text-xs font-black flex flex-wrap items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-1.5 min-w-0">
            <Navigation className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              ★ 최종등록: {focusedRecord.registeredUniversity} ({focusedRecord.major}) ← 동시합격:{" "}
              {focusedRecord.alsoAdmitted.map((a) => a.shortName).join(" · ")}
            </span>
          </div>
          <Link
            href={focusedRecord.detailHref}
            className="bg-[#111111] text-[#FDE047] px-2 py-0.5 text-[10px] shrink-0"
          >
            상세 기록 →
          </Link>
        </div>
      )}

      {/* Map Canvas */}
      <div className="relative flex-1 w-full">
        <div ref={containerRef} className="w-full h-full" />

        {/* Chairpedia Floating University Preview Card (Bottom Left) */}
        {previewNode && !focusedRecord && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-[340px] nb-box bg-white p-3.5 space-y-2.5 z-20">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {previewNode.coverPhotoUrl && !imgErr[previewNode.slug] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewNode.coverPhotoUrl}
                    alt={previewNode.name}
                    onError={() => setImgErr((p) => ({ ...p, [previewNode.slug]: true }))}
                    className="w-12 h-12 object-cover border-2 border-[#111111] shrink-0"
                  />
                ) : (
                  <div
                    className="w-12 h-12 border-2 border-[#111111] flex items-center justify-center text-white text-xs font-black shrink-0"
                    style={{ backgroundColor: previewNode.color }}
                  >
                    {previewNode.shortName.slice(0, 4)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-black truncate">{previewNode.name}</div>
                  <div className="text-[11px] font-bold text-stone-500">
                    {previewNode.city}, {previewNode.country}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewNode(null)}
                className="border-2 border-[#111111] bg-[#FFFBEB] p-1 cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-[#A3E635]/40 border border-[#111111] px-2.5 py-1.5">
                <div className="text-[10px] font-black text-stone-600">최종 등록</div>
                <div className="text-sm font-black tabular">{previewNode.enrolledCount}건</div>
              </div>
              <div className="bg-[#FEF9C3] border border-[#111111] px-2.5 py-1.5">
                <div className="text-[10px] font-black text-stone-600">동시 합격 언급</div>
                <div className="text-sm font-black tabular">{previewNode.alsoCount}건</div>
              </div>
            </div>

            {previewSample && (
              <div className="bg-[#FFFBEB] border border-[#111111]/30 p-2 text-[11px] font-semibold text-stone-700 line-clamp-2">
                최근 기록: <strong>{previewSample.registeredShort}</strong> ({previewSample.major})
                {previewSample.testScore ? ` · ${previewSample.testScore}` : ""}
                {previewSample.alsoAdmitted.length > 0
                  ? ` ← ${previewSample.alsoAdmitted.slice(0, 2).map((a) => a.shortName).join(", ")}`
                  : ""}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onSelectSchool(previewNode.slug)}
                className="nb-btn flex-1 bg-[#111111] text-[#FDE047] py-1.5 text-xs font-black inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Filter className="w-3.5 h-3.5" />
                <span>이 대학만 필터링</span>
              </button>
              <Link
                href={`/univ/${previewNode.slug}`}
                className="nb-btn bg-white px-2.5 py-1.5 text-xs font-black inline-flex items-center gap-1"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>라운지</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
