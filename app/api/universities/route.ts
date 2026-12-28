import fs from "fs";
import path from "path";
import zlib from "zlib";
import { NextResponse } from "next/server";
import { getUniversities, getUniversitiesLite, getTrackGroupConfigs } from "@/lib/dataStore";

let cachedPickerGz: Buffer | null = null;
let cachedPickerRaw: Buffer | null = null;
let cachedPickerTracksGz: Buffer | null = null;
let cachedPickerTracksRaw: Buffer | null = null;

function getPrebuiltPickerGz(): Buffer | null {
  if (cachedPickerGz) return cachedPickerGz;
  const p = path.join(process.cwd(), "data", "universities-picker.json.gz");
  if (!fs.existsSync(p)) return null;
  cachedPickerGz = fs.readFileSync(p);
  return cachedPickerGz;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const region = searchParams.get("region");
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const studyInKorea = searchParams.get("studyInKorea") === "true";
    const englishTrack = searchParams.get("englishTrack") === "true";
    const hasMedical = searchParams.get("hasMedical") === "true";
    const compact = searchParams.get("compact") === "true";
    const mode = searchParams.get("mode") || "";
    const includeTracks = searchParams.get("includeTracks") === "true";

    // Ultra-fast static pre-gzipped response for unfiltered picker / register requests (<5ms, zero 45MB JSON parse!)
    const isUnfilteredPicker =
      (mode === "picker" || mode === "register") &&
      (!region || region === "ALL") &&
      !q &&
      !studyInKorea &&
      !englishTrack &&
      !hasMedical &&
      !includeTracks;

    if (isUnfilteredPicker) {
      const gz = getPrebuiltPickerGz();
      if (gz) {
        const acceptEncoding = request.headers.get("accept-encoding") || "";
        if (/\bgzip\b/i.test(acceptEncoding)) {
          return new NextResponse(new Uint8Array(gz), {
            status: 200,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Content-Encoding": "gzip",
              Vary: "Accept-Encoding",
              "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
            },
          });
        }
        if (!cachedPickerRaw) cachedPickerRaw = zlib.gunzipSync(gz);
        return new NextResponse(new Uint8Array(cachedPickerRaw), {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
          },
        });
      }
    }

    // Ultra-fast cached gzipped response for unfiltered picker+tracks (used by /, /vs, /vs/[pair]!)
    const isUnfilteredPickerWithTracks =
      (mode === "picker" || mode === "register") &&
      (!region || region === "ALL") &&
      !q &&
      !studyInKorea &&
      !englishTrack &&
      !hasMedical &&
      includeTracks;

    if (isUnfilteredPickerWithTracks) {
      if (!cachedPickerTracksRaw) {
        const combined = [...getTrackGroupConfigs().map((t) => t.profile), ...getUniversitiesLite()];
        const jsonStr = JSON.stringify({
          success: true,
          total: combined.length,
          universities: combined,
        });
        cachedPickerTracksRaw = Buffer.from(jsonStr, "utf8");
        cachedPickerTracksGz = zlib.gzipSync(cachedPickerTracksRaw, { level: 6 });
      }
      const acceptEncoding = request.headers.get("accept-encoding") || "";
      if (/\bgzip\b/i.test(acceptEncoding) && cachedPickerTracksGz) {
        return new NextResponse(new Uint8Array(cachedPickerTracksGz), {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Encoding": "gzip",
            Vary: "Accept-Encoding",
            "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
          },
        });
      }
      return new NextResponse(new Uint8Array(cachedPickerTracksRaw), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
        },
      });
    }

    // Fast path for filtered picker/register using universities-lite.json (3.4MB vs 45.7MB!)
    if ((mode === "picker" || mode === "register") && !studyInKorea && !englishTrack && !hasMedical) {
      let liteList = includeTracks
        ? [...getTrackGroupConfigs().map((t) => t.profile), ...getUniversitiesLite()]
        : getUniversitiesLite();
      if (region && region !== "ALL") {
        liteList =
          region === "EU"
            ? liteList.filter((u) => u.region === "EU" || u.region === "UK")
            : liteList.filter((u) => u.region === region);
      }
      if (q) {
        liteList = liteList.filter(
          (u) =>
            u.name.ko.toLowerCase().includes(q) ||
            u.name.en.toLowerCase().includes(q) ||
            u.name.zh.toLowerCase().includes(q) ||
            u.name.ja.toLowerCase().includes(q) ||
            u.shortName.toLowerCase().includes(q) ||
            u.city.toLowerCase().includes(q) ||
            u.country.toLowerCase().includes(q)
        );
      }
      const bodyJson = JSON.stringify({
        success: true,
        total: liteList.length,
        universities: liteList,
      });
      const acceptEncoding = request.headers.get("accept-encoding") || "";
      if (bodyJson.length > 65536 && /\bgzip\b/i.test(acceptEncoding)) {
        const gz = zlib.gzipSync(bodyJson, { level: 6 });
        return new NextResponse(new Uint8Array(gz), {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Encoding": "gzip",
            Vary: "Accept-Encoding",
            "Cache-Control": "public, max-age=120, s-maxage=600, stale-while-revalidate=600",
          },
        });
      }
      return new NextResponse(bodyJson, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=120, s-maxage=600, stale-while-revalidate=600",
        },
      });
    }

    let list = includeTracks
      ? [...getTrackGroupConfigs().map((t) => t.profile), ...getUniversities()]
      : getUniversities();

    if (region && region !== "ALL") {
      if (region === "EU") {
        list = list.filter((u) => u.region === "EU" || u.region === "UK");
      } else {
        list = list.filter((u) => u.region === region);
      }
    }
    if (studyInKorea) {
      list = list.filter((u) => Boolean(u.studyInKorea));
    }
    if (englishTrack) {
      list = list.filter((u) => Boolean(u.studyInKorea?.englishTrack));
    }
    if (hasMedical) {
      list = list.filter((u) => u.hasMedical);
    }
    if (q) {
      list = list.filter(
        (u) =>
          u.name.ko.toLowerCase().includes(q) ||
          u.name.en.toLowerCase().includes(q) ||
          u.name.zh.toLowerCase().includes(q) ||
          u.name.ja.toLowerCase().includes(q) ||
          u.shortName.toLowerCase().includes(q) ||
          u.city.toLowerCase().includes(q) ||
          u.country.toLowerCase().includes(q) ||
          u.majors.some((m) => m.name.toLowerCase().includes(q) || m.nameEn.toLowerCase().includes(q))
      );
    }

    if (mode === "majors") {
      const slugsParam = (searchParams.get("slugs") || "")
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 12);
      const slugSet = new Set(slugsParam);
      const majorsBySlug: Record<string, Array<{ name: string; nameEn: string; track: string }>> = {};
      for (const u of list) {
        if (slugSet.has(u.slug.toLowerCase())) {
          majorsBySlug[u.slug] = (u.majors || []).map((m) => ({
            name: m.name,
            nameEn: m.nameEn,
            track: m.track,
          }));
        }
      }
      return NextResponse.json(
        { success: true, majorsBySlug },
        {
          headers: {
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
          },
        }
      );
    }

    const payload =
      mode === "picker"
        ? list.map((u) => ({
            slug: u.slug,
            name: u.name,
            shortName: u.shortName,
            country: u.country,
            countryCode: u.countryCode,
            region: u.region,
            city: u.city,
            color: u.color,
            hasMedical: u.hasMedical,
            yieldRate: u.yieldRate,
            members: u.members,
            logoUrl: u.logoUrl,
          }))
        : mode === "register"
        ? list.map((u) => ({
            slug: u.slug,
            name: u.name,
            shortName: u.shortName,
            country: u.country,
            region: u.region,
            city: u.city,
            color: u.color,
            logoUrl: u.logoUrl,
          }))
        : compact
        ? list.map((u) => ({
            slug: u.slug,
            name: u.name,
            shortName: u.shortName,
            country: u.country,
            countryCode: u.countryCode,
            region: u.region,
            city: u.city,
            color: u.color,
            ...(u.hasMedical ? { hasMedical: true } : {}),
            ...(u.studyInKorea
              ? {
                  studyInKorea: {
                    englishTrack: Boolean(u.studyInKorea.englishTrack),
                    gksAvailable: Boolean(u.studyInKorea.gksAvailable),
                  },
                }
              : {}),
            yieldRate: u.yieldRate,
            members: u.members,
            ...(u.logoUrl ? { logoUrl: u.logoUrl } : {}),
            ...(u.coverPhotoUrl ? { coverPhotoUrl: u.coverPhotoUrl } : {}),
            ...(u.coverGradient ? { coverGradient: u.coverGradient } : {}),
            ...(u.notices?.[0]?.title ? { topNotice: { title: u.notices[0].title } } : {}),
          }))
        : list;

    const bodyJson = JSON.stringify({
      success: true,
      total: payload.length,
      universities: payload,
    });
    const acceptEncoding = request.headers.get("accept-encoding") || "";
    if (bodyJson.length > 65536 && /\bgzip\b/i.test(acceptEncoding)) {
      const gz = zlib.gzipSync(bodyJson, { level: 6 });
      return new NextResponse(new Uint8Array(gz), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Encoding": "gzip",
          Vary: "Accept-Encoding",
          "Cache-Control": "public, max-age=120, s-maxage=600, stale-while-revalidate=600",
        },
      });
    }

    return new NextResponse(bodyJson, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=120, s-maxage=600, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    console.error("[API /universities] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to load universities" }, { status: 500 });
  }
}
