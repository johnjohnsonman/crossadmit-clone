import { NextResponse } from "next/server";

export type HomeRegion =
  | "ALL"
  | "KR"
  | "US"
  | "UK"
  | "JP"
  | "CN"
  | "IN"
  | "LATAM"
  | "MEA"
  | "ASIA"
  | "EU";

const LATAM_COUNTRIES = new Set([
  "BR", "MX", "AR", "CL", "CO", "PE", "UY", "EC", "CR", "PA", "VE", "PY", "BO", "GT", "DO", "HN", "SV", "NI", "PR",
]);

const MEA_COUNTRIES = new Set([
  "AE", "SA", "QA", "KW", "OM", "BH", "IL", "TR", "EG", "JO", "LB", "MA", "TN", "ZA", "NG", "KE", "GH", "PK", "IQ", "IR",
]);

const ASIA_COUNTRIES = new Set([
  "SG", "HK", "TW", "MO", "MY", "TH", "VN", "ID", "PH", "BD", "LK", "KZ", "UZ", "MN", "AU", "NZ",
]);

const EU_COUNTRIES = new Set([
  "DE", "FR", "CH", "NL", "IT", "ES", "SE", "NO", "DK", "FI", "BE", "AT", "IE", "PL", "CZ", "PT", "GR", "HU", "RO", "UA",
]);

function mapCountryToRegion(cc: string): HomeRegion {
  const c = cc.toUpperCase();
  if (c === "KR") return "KR";
  if (c === "US" || c === "CA") return "US";
  if (c === "GB" || c === "UK") return "UK";
  if (c === "JP") return "JP";
  if (c === "CN") return "CN";
  if (c === "IN") return "IN";
  if (LATAM_COUNTRIES.has(c)) return "LATAM";
  if (MEA_COUNTRIES.has(c)) return "MEA";
  if (ASIA_COUNTRIES.has(c)) return "ASIA";
  if (EU_COUNTRIES.has(c)) return "EU";
  return "ALL";
}

export async function GET(request: Request) {
  const countryCode = (
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    ""
  )
    .trim()
    .toUpperCase();

  const region: HomeRegion = countryCode ? mapCountryToRegion(countryCode) : "ALL";

  return NextResponse.json(
    {
      countryCode: countryCode || null,
      region,
    },
    {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
      },
    }
  );
}
