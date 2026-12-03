import { NextResponse } from "next/server";

/**
 * Security hardened: previously allowed unauthenticated GET/POST filesystem writes.
 * Requires ADMIN_API_TOKEN Bearer auth; disabled by default when unset.
 */
function isAuthorized(request: Request): boolean {
  const token = process.env.ADMIN_API_TOKEN;
  if (!token || token.length < 16) return false;
  const authHeader = request.headers.get("authorization") || "";
  return authHeader === `Bearer ${token}`;
}

export async function GET() {
  return NextResponse.json(
    { success: false, error: "Method not allowed. Use scheduled CLI `npm run sync-feeds`." },
    { status: 405 }
  );
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin token required." },
      { status: 401 }
    );
  }
  return NextResponse.json({
    success: true,
    message: "Authorized. Trigger feed sync via CLI (`npm run sync-feeds`).",
  });
}
