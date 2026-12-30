import { NextResponse } from "next/server";
import type { PassTier } from "@/lib/premium";

export const dynamic = "force-dynamic";

const POLAR_API_BASE = process.env.POLAR_SERVER === "sandbox"
  ? "https://sandbox-api.polar.sh/v1"
  : "https://api.polar.sh/v1";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      tier?: string;
      email?: string;
      returnPath?: string;
      currency?: string;
      locale?: string;
    };

    const tier: PassTier = body.tier === "pro" ? "pro" : "season";
    const customerEmail = typeof body.email === "string" && body.email.includes("@")
      ? body.email.trim().toLowerCase()
      : undefined;
    const returnPath =
      typeof body.returnPath === "string" && body.returnPath.startsWith("/")
        ? body.returnPath
        : "/raw";

    const rawLocale = typeof body.locale === "string" ? body.locale.trim().toLowerCase() : "";
    const vercelCountry = (request.headers.get("x-vercel-ip-country") || "").toUpperCase();
    const acceptLang = (request.headers.get("accept-language") || "").toLowerCase();
    const isKorean =
      body.currency?.toLowerCase() === "krw" ||
      rawLocale === "ko" ||
      (!rawLocale && (vercelCountry === "KR" || acceptLang.startsWith("ko")));
    const checkoutCurrency = isKorean ? "krw" : "usd";
    const checkoutLocale = rawLocale || (isKorean ? "ko" : "en");

    const origin =
      process.env.NEXT_PUBLIC_SITE_URL ||
      new URL(request.url).origin ||
      "https://www.crossadmit.com";

    // 1. Direct Polar Payment Link fallback if configured without API token
    const directLink =
      tier === "pro"
        ? process.env.NEXT_PUBLIC_POLAR_PRO_URL
        : process.env.NEXT_PUBLIC_POLAR_SEASON_URL;

    const accessToken = (process.env.POLAR_ACCESS_TOKEN || "").trim();
    const productId = (
      tier === "pro"
        ? process.env.POLAR_PRO_PRODUCT_ID || process.env.POLAR_SEASON_PRODUCT_ID
        : process.env.POLAR_SEASON_PRODUCT_ID
    )?.trim();

    if (accessToken && productId) {
      const successUrl = `${origin}/premium/success?checkout_id={CHECKOUT_ID}&tier=${tier}&next=${encodeURIComponent(
        returnPath
      )}`;

      const polarRes = await fetch(`${POLAR_API_BASE}/checkouts/`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          products: [productId],
          currency: checkoutCurrency,
          locale: checkoutLocale,
          success_url: successUrl,
          ...(customerEmail ? { customer_email: customerEmail } : {}),
          metadata: {
            site: "crossadmit",
            tier,
            currency: checkoutCurrency,
            returnPath,
          },
        }),
      });

      const polarJson = (await polarRes.json().catch(() => ({}))) as {
        url?: string;
        id?: string;
        detail?: unknown;
      };

      if (polarRes.ok && polarJson.url) {
        return NextResponse.json({
          success: true,
          checkoutUrl: polarJson.url,
          checkoutId: polarJson.id,
          tier,
          provider: "polar_api",
        });
      }

      console.error("[POST /api/checkout/polar] Polar API error:", polarRes.status, polarJson);
    }

    if (directLink && directLink.startsWith("https://")) {
      const url = new URL(directLink);
      if (customerEmail) url.searchParams.set("customer_email", customerEmail);
      return NextResponse.json({
        success: true,
        checkoutUrl: url.toString(),
        tier,
        provider: "polar_link",
      });
    }

    return NextResponse.json(
      {
        success: false,
        code: "CHECKOUT_SETUP_PENDING",
        error: "Polar checkout product is being connected. Please try again shortly.",
      },
      { status: 503 }
    );
  } catch (err) {
    console.error("[POST /api/checkout/polar] Exception:", err);
    return NextResponse.json(
      { success: false, error: "Checkout initialization failed." },
      { status: 500 }
    );
  }
}
