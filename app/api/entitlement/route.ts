import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin } from "@/lib/supabase";
import { G2G_COOKIE_NAME, PASS_COOKIE_NAME, type PassEntitlement, type PassTier } from "@/lib/premium";
import { signPassToken, verifyPassToken, resolveTierFromProduct } from "@/lib/premiumServer";

export const dynamic = "force-dynamic";

const ENTITLEMENT_SLUG = "__entitlement__";
const POLAR_API_BASE = process.env.POLAR_SERVER === "sandbox"
  ? "https://sandbox-api.polar.sh/v1"
  : "https://api.polar.sh/v1";

function attachPassCookie(res: NextResponse, ent: PassEntitlement) {
  const token = signPassToken(ent);
  res.cookies.set(PASS_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365 * 3, // 3 years
  });
}

export async function GET() {
  try {
    const store = await cookies();
    const token = store.get(PASS_COOKIE_NAME)?.value;
    const verified = verifyPassToken(token);
    if (verified && verified.unlocked) {
      return NextResponse.json({
        success: true,
        ...verified,
      });
    }
    const g2gToken = store.get(G2G_COOKIE_NAME)?.value;
    const verifiedG2g = verifyPassToken(g2gToken);
    if (verifiedG2g && verifiedG2g.unlocked) {
      return NextResponse.json({
        success: true,
        ...verifiedG2g,
      });
    }
    return NextResponse.json({
      success: true,
      unlocked: false,
      tier: "free",
    });
  } catch {
    return NextResponse.json({ success: true, unlocked: false, tier: "free" });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      checkoutId?: string;
      email?: string;
    };

    const checkoutId = (body.checkoutId || "").trim();
    const email = (body.email || "").trim().toLowerCase();
    const accessToken = (process.env.POLAR_ACCESS_TOKEN || "").trim();
    const sb = getSupabaseAdmin();

    // 1. Verify freshly completed Polar checkout ID
    if (checkoutId) {
      // Check Supabase webhook record first
      if (sb) {
        const { data } = await sb
          .from("university_posts")
          .select("payload")
          .eq("id", `pass-${checkoutId}`.slice(0, 120))
          .maybeSingle();
        if (data?.payload && (data.payload as PassEntitlement).unlocked) {
          const p = data.payload as PassEntitlement;
          const ent: PassEntitlement = {
            unlocked: true,
            tier: p.tier === "pro" ? "pro" : "season",
            email: p.email,
            orderId: p.orderId || checkoutId,
            unlockedAt: p.unlockedAt || new Date().toISOString(),
          };
          const res = NextResponse.json({ success: true, ...ent });
          attachPassCookie(res, ent);
          return res;
        }
      }

      // Live check against Polar Checkouts API (instant unlock even before webhook arrives!)
      if (accessToken) {
        const polarRes = await fetch(
          `${POLAR_API_BASE}/checkouts/${encodeURIComponent(checkoutId)}`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: "application/json",
            },
          }
        );
        if (polarRes.ok) {
          const ck = (await polarRes.json()) as {
            id?: string;
            status?: string;
            customer_email?: string;
            product_id?: string;
            total_amount?: number;
            amount?: number;
            metadata?: Record<string, string>;
          };
          if (ck.status === "succeeded" || ck.status === "confirmed") {
            const tier: PassTier =
              ck.metadata?.tier === "pro" || ck.metadata?.tier === "season"
                ? ck.metadata.tier
                : resolveTierFromProduct(ck.product_id, ck.total_amount ?? ck.amount ?? null);
            const nowIso = new Date().toISOString();
            const ent: PassEntitlement = {
              unlocked: true,
              tier,
              email: (ck.customer_email || "").trim().toLowerCase() || undefined,
              orderId: ck.id || checkoutId,
              unlockedAt: nowIso,
            };

            if (sb) {
              await sb.from("university_posts").upsert(
                {
                  id: `pass-${checkoutId}`.slice(0, 120),
                  university_slug: ENTITLEMENT_SLUG,
                  board: "free",
                  author: ent.email || "polar-customer",
                  title: `[${tier.toUpperCase()}] ${ent.email || checkoutId}`.slice(0, 180),
                  content: `checkout=${checkoutId} verified=live`,
                  tag: tier,
                  likes: ck.total_amount ?? ck.amount ?? 0,
                  created_at: nowIso,
                  payload: ent,
                },
                { onConflict: "id" }
              );
            }

            const res = NextResponse.json({ success: true, ...ent });
            attachPassCookie(res, ent);
            return res;
          }
        }
      }

      return NextResponse.json(
        { success: false, unlocked: false, error: "결제가 아직 확정되지 않았습니다. 잠시 후 다시 시도해 주세요." },
        { status: 402 }
      );
    }

    // 2. Restore existing Pass by purchase email
    if (email && email.includes("@")) {
      if (sb) {
        const { data } = await sb
          .from("university_posts")
          .select("payload")
          .eq("university_slug", ENTITLEMENT_SLUG)
          .eq("author", email)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (data?.payload && (data.payload as PassEntitlement).unlocked) {
          const p = data.payload as PassEntitlement;
          const ent: PassEntitlement = {
            unlocked: true,
            tier: p.tier === "pro" ? "pro" : "season",
            email,
            orderId: p.orderId,
            unlockedAt: p.unlockedAt || new Date().toISOString(),
          };
          const res = NextResponse.json({ success: true, restored: true, ...ent });
          attachPassCookie(res, ent);
          return res;
        }
      }

      // Live Polar Orders lookup fallback by email
      if (accessToken) {
        const ordersRes = await fetch(
          `${POLAR_API_BASE}/orders/?query=${encodeURIComponent(email)}&limit=10`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: "application/json",
            },
          }
        );
        if (ordersRes.ok) {
          const oj = (await ordersRes.json()) as {
            items?: Array<{
              id?: string;
              paid?: boolean;
              status?: string;
              product_id?: string;
              total_amount?: number;
              customer?: { email?: string };
              metadata?: Record<string, string>;
            }>;
          };
          const allowedProductIds = [
            (process.env.POLAR_SEASON_PRODUCT_ID || "").trim(),
            (process.env.POLAR_PRO_PRODUCT_ID || "").trim(),
          ].filter(Boolean);
          const matched = (oj.items || []).find(
            (o) =>
              (o.customer?.email || "").toLowerCase() === email &&
              (o.paid === true || o.status === "paid") &&
              (allowedProductIds.length === 0 ||
                (o.product_id && allowedProductIds.includes(o.product_id))) &&
              (!o.metadata?.site || o.metadata.site === "crossadmit")
          );
          if (matched) {
            const tier = resolveTierFromProduct(matched.product_id, matched.total_amount ?? null);
            const ent: PassEntitlement = {
              unlocked: true,
              tier,
              email,
              orderId: matched.id,
              unlockedAt: new Date().toISOString(),
            };
            const res = NextResponse.json({ success: true, restored: true, ...ent });
            attachPassCookie(res, ent);
            return res;
          }
        }
      }

      return NextResponse.json(
        {
          success: false,
          unlocked: false,
          error: "해당 이메일로 결제된 CrossAdmit 패스를 찾지 못했습니다.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 });
  } catch (err) {
    console.error("[POST /api/entitlement] Error:", err);
    return NextResponse.json({ success: false, error: "Verification failed" }, { status: 500 });
  }
}
