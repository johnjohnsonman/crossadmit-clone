import fs from "fs";
import path from "path";
import zlib from "zlib";
import type { MapCityHub, MapSummaryBundle, MapUniDetail, MapUniSummary } from "./mapTypes";

const DATA_DIR = path.join(process.cwd(), "data");

let cachedSummary: MapSummaryBundle | null = null;
let cachedDetails: Record<string, MapUniDetail> | null = null;

export function getMapSummaryBundle(): MapSummaryBundle {
  if (cachedSummary) return cachedSummary;
  const gzPath = path.join(DATA_DIR, "map-summary.json.gz");
  if (fs.existsSync(gzPath)) {
    cachedSummary = JSON.parse(
      zlib.gunzipSync(fs.readFileSync(gzPath)).toString("utf8")
    ) as MapSummaryBundle;
    return cachedSummary;
  }
  const jsonPath = path.join(DATA_DIR, "map-summary.json");
  cachedSummary = JSON.parse(fs.readFileSync(jsonPath, "utf8")) as MapSummaryBundle;
  return cachedSummary;
}

export function getMapFeaturedCities(): MapCityHub[] {
  return getMapSummaryBundle().cities.filter((c) => c.featured);
}

export function getMapCityBySlug(citySlug: string): MapCityHub | null {
  const target = citySlug.toLowerCase().trim();
  return getMapSummaryBundle().cities.find((c) => c.slug === target) || null;
}

export function getMapUniSummary(slug: string): MapUniSummary | null {
  const target = slug.toLowerCase().trim();
  return getMapSummaryBundle().universities.find((u) => u.slug.toLowerCase() === target) || null;
}

export function getMapUniDetail(slug: string): MapUniDetail | null {
  if (!cachedDetails) {
    const p = path.join(DATA_DIR, "map-details.json.gz");
    cachedDetails = JSON.parse(zlib.gunzipSync(fs.readFileSync(p)).toString("utf8")) as Record<
      string,
      MapUniDetail
    >;
  }
  const target = slug.toLowerCase().trim();
  return cachedDetails[target] || cachedDetails[slug] || null;
}
