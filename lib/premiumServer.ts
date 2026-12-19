import crypto from "crypto";
import type { NextResponse } from "next/server";
import { G2G_COOKIE_NAME, type PassEntitlement, type PassTier } from "./premium";

function getSigningSecret(): string {
  return (
    process.env.PASS_SIGNING_SECRET ||
    process.env.SYNC_ADMIN_KEY ||
    process.env.ADMIN_SECRET ||
    "ca_pass_hmac_fallback_v1"
  );
}

export function signPassToken(ent: PassEntitlement): string {
  const payload = Buffer.from(JSON.stringify(ent), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyPassToken(token: string | undefined | null): PassEntitlement | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as PassEntitlement;
    if (!parsed || !parsed.unlocked) return null;
    if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function attachG2gCookie(res: NextResponse, source = "contribution"): PassEntitlement {
  const now = Date.now();
  const ent: PassEntitlement = {
    unlocked: true,
    tier: "g2g",
    orderId: `g2g-${source}-${now.toString(36)}`,
    unlockedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
  };
  const token = signPassToken(ent);
  res.cookies.set(G2G_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24, // 24 hours
  });
  return ent;
}

export function resolveTierFromProduct(productId?: string | null, amountCents?: number | null): PassTier {
  const proId = (process.env.POLAR_PRO_PRODUCT_ID || "").trim();
  if (proId && productId === proId) return "pro";
  if (typeof amountCents === "number" && amountCents >= 2000) return "pro";
  return "season";
}
