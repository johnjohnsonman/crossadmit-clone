"use client";

import { useCallback, useEffect, useState } from "react";
import { PASS_STORAGE_KEY, type PassEntitlement, type PassTier } from "@/lib/premium";

let cachedClientEntitlement: PassEntitlement | null = null;

export function usePassEntitlement() {
  const [entitlement, setEntitlement] = useState<PassEntitlement>(() => {
    if (cachedClientEntitlement) return cachedClientEntitlement;
    return { unlocked: false, tier: "free" };
  });
  const [loading, setLoading] = useState<boolean>(!cachedClientEntitlement);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/entitlement", { cache: "no-store" });
      const json = (await res.json()) as Partial<PassEntitlement> & { success?: boolean };
      if (json.success) {
        const next: PassEntitlement = {
          unlocked: Boolean(json.unlocked),
          tier: json.unlocked
            ? json.tier === "pro"
              ? "pro"
              : json.tier === "g2g"
              ? "g2g"
              : "season"
            : "free",
          email: json.email,
          orderId: json.orderId,
          unlockedAt: json.unlockedAt,
          expiresAt: json.expiresAt,
        };
        cachedClientEntitlement = next;
        setEntitlement(next);
        try {
          if (next.unlocked) {
            window.localStorage.setItem(PASS_STORAGE_KEY, JSON.stringify(next));
          } else {
            window.localStorage.removeItem(PASS_STORAGE_KEY);
          }
        } catch {
          // ignore storage errors
        }
      }
    } catch {
      // ignore network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Always re-check server when locked or when a timed G2G pass is active
    if (cachedClientEntitlement?.unlocked && cachedClientEntitlement.tier !== "g2g") {
      setLoading(false);
      return;
    }
    try {
      const raw = window.localStorage.getItem(PASS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PassEntitlement;
        const notExpired =
          !parsed.expiresAt || new Date(parsed.expiresAt).getTime() > Date.now();
        if (parsed?.unlocked && notExpired) {
          cachedClientEntitlement = parsed;
          setEntitlement(parsed);
        }
      }
    } catch {
      // ignore
    }
    void refresh();
  }, [refresh]);

  const startCheckout = useCallback(
    async (tier: PassTier, opts?: { email?: string; returnPath?: string; lang?: string }) => {
      const locale = opts?.lang || "en";
      const currency = locale === "ko" ? "krw" : "usd";
      const res = await fetch("/api/checkout/polar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier,
          email: opts?.email,
          locale,
          currency,
          returnPath: opts?.returnPath || (typeof window !== "undefined" ? window.location.pathname : "/raw"),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        checkoutUrl?: string;
        error?: string;
      };
      if (json.success && json.checkoutUrl) {
        window.location.href = json.checkoutUrl;
        return { ok: true as const };
      }
      return { ok: false as const, error: json.error || "결제 창을 열 수 없습니다." };
    },
    []
  );

  const restoreByEmail = useCallback(async (email: string) => {
    const res = await fetch("/api/entitlement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const json = (await res.json().catch(() => ({}))) as Partial<PassEntitlement> & {
      success?: boolean;
      error?: string;
    };
    if (json.success && json.unlocked) {
      const next: PassEntitlement = {
        unlocked: true,
        tier: json.tier === "pro" ? "pro" : "season",
        email: json.email || email,
        orderId: json.orderId,
        unlockedAt: json.unlockedAt,
      };
      cachedClientEntitlement = next;
      setEntitlement(next);
      try {
        window.localStorage.setItem(PASS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return { ok: true as const, entitlement: next };
    }
    return {
      ok: false as const,
      error: json.error || "해당 이메일의 결제 내역을 찾지 못했습니다.",
    };
  }, []);

  return {
    ...entitlement,
    loading,
    refresh,
    startCheckout,
    restoreByEmail,
  };
}
