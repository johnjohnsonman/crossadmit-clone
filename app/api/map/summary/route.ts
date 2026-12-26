import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getMapSummaryBundle } from "@/lib/mapStore";

let cachedGzBuffer: Buffer | null = null;

function getMapSummaryGzBuffer(): Buffer | null {
  if (cachedGzBuffer) return cachedGzBuffer;
  const gzPath = path.join(process.cwd(), "data", "map-summary.json.gz");
  if (fs.existsSync(gzPath)) {
    cachedGzBuffer = fs.readFileSync(gzPath);
    return cachedGzBuffer;
  }
  return null;
}

export async function GET(request: Request) {
  const acceptEncoding = request.headers.get("accept-encoding") || "";
  const gz = getMapSummaryGzBuffer();
  if (gz && /\bgzip\b/i.test(acceptEncoding)) {
    return new NextResponse(new Uint8Array(gz), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Encoding": "gzip",
        Vary: "Accept-Encoding",
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  }

  const bundle = getMapSummaryBundle();
  return NextResponse.json(bundle, {
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
