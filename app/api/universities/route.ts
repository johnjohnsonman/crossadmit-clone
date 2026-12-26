import zlib from "zlib";
import { NextResponse } from "next/server";
import { getUniversities, getTrackGroupConfigs } from "@/lib/dataStore";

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
