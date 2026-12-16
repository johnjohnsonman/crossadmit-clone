import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { resolveTierFromProduct } from "@/lib/premiumServer";

export const dynamic = "force-dynamic";

const ENTITLEMENT_SLUG = "__entitlement__";

function verifyStandardWebhook(
  rawBody: string,
  webhookId: string | null,
  webhookTimestamp: string | null,
  webhookSignature: string | null,
  secret: string
): boolean {
  if (!webhookId || !webhookTimestamp || !webhookSignature) return false;
  try {
    const cleanSecret = secret.startsWith("whsec_")
      ? secret.slice(6)
      : secret.startsWith("polar_whs_")
      ? secret.slice(10)
      : secret;
    // Polar / Standard Webhooks uses either raw utf8 or base64 secret depending on setup
    const signedPayload = `${webhookId}.${webhookTimestamp}.${rawBody}`;
    const candidates = [
      crypto.createHmac("sha256", Buffer.from(cleanSecret, "base64")).update(signedPayload).digest("base64"),
      crypto.createHmac("sha256", Buffer.from(secret, "utf8")).update(signedPayload).digest("base64"),
    ];
    const sigParts = webhookSignature.split(" ").map((s) => s.replace(/^v1,/, "").trim());
    return candidates.some((c) => sigParts.includes(c));
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const webhookSecret = (process.env.POLAR_WEBHOOK_SECRET || "").trim();

    if (webhookSecret) {
      const ok = verifyStandardWebhook(
        rawBody,
        request.headers.get("webhook-id"),
        request.headers.get("webhook-timestamp"),
        request.headers.get("webhook-signature"),
        webhookSecret
      );
      if (!ok) {
        return NextResponse.json({ success: false, error: "Invalid signature" }, { status: 403 });
      }
    }

    const event = JSON.parse(rawBody) as {
      type?: string;
      data?: {
        id?: string;
        status?: string;
        paid?: boolean;
        amount?: number;
        total_amount?: number;
        currency?: string;
        product_id?: string;
        checkout_id?: string;
        customer_email?: string;
        customer?: { email?: string; name?: string };
        metadata?: Record<string, string>;
      };
    };

    const eventType = event.type || "";
    const d = event.data || {};
    const isPaidEvent =
      eventType === "order.paid" ||
      (eventType === "order.created" && (d.paid === true || d.status === "paid")) ||
      (eventType === "checkout.updated" && (d.status === "succeeded" || d.status === "confirmed")) ||
      eventType === "subscription.active";

    if (!isPaidEvent) {
      return NextResponse.json({ success: true, ignored: eventType });
    }

    // Isolate CrossAdmit products from sibling apps (e.g. Mukbo) sharing the same Polar org
    const allowedProductIds = [
      (process.env.POLAR_SEASON_PRODUCT_ID || "").trim(),
      (process.env.POLAR_PRO_PRODUCT_ID || "").trim(),
    ].filter(Boolean);
    if (
      allowedProductIds.length > 0 &&
      d.product_id &&
      !allowedProductIds.includes(d.product_id)
    ) {
      return NextResponse.json({ success: true, ignored: "other_app_product" });
    }

    const email = (d.customer_email || d.customer?.email || "").trim().toLowerCase();
    const orderId = d.id || d.checkout_id || `polar-${Date.now()}`;
    const checkoutId = d.checkout_id || d.id || orderId;
    const tier =
      d.metadata?.tier === "pro" || d.metadata?.tier === "season"
        ? d.metadata.tier
        : resolveTierFromProduct(d.product_id, d.total_amount ?? d.amount ?? null);

    const nowIso = new Date().toISOString();
    const sb = getSupabaseAdmin();
    if (sb) {
      const rowId = `pass-${checkoutId}`.slice(0, 120);
      await sb.from("university_posts").upsert(
        {
          id: rowId,
          university_slug: ENTITLEMENT_SLUG,
          board: "free",
          author: email || "polar-customer",
          title: `[${tier.toUpperCase()}] ${email || orderId}`.slice(0, 180),
          content: `order=${orderId} checkout=${checkoutId} event=${eventType}`,
          tag: tier,
          likes: d.total_amount ?? d.amount ?? 0,
          created_at: nowIso,
          payload: {
            unlocked: true,
            tier,
            email,
            orderId,
            checkoutId,
            productId: d.product_id,
            amount: d.total_amount ?? d.amount ?? 0,
            currency: d.currency || "usd",
            eventType,
            unlockedAt: nowIso,
          },
        },
        { onConflict: "id" }
      );
    }

    return NextResponse.json({ success: true, recorded: true, tier, email });
  } catch (err) {
    console.error("[POST /api/webhooks/polar] Error:", err);
    return NextResponse.json({ success: false, error: "Webhook error" }, { status: 500 });
  }
}
