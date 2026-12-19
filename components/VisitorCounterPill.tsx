"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useApp } from "./AppContext";
import { pickLang } from "@/lib/siteTranslations";

interface VisitorStats {
  today: number;
  total: number;
}

let cachedStats: VisitorStats | null = null;

export default function VisitorCounterPill() {
  const { lang } = useApp();
  const pathname = usePathname();
  const [stats, setStats] = useState<VisitorStats | null>(() => cachedStats);

  useEffect(() => {
    let active = true;

    const applyJson = (j: unknown) => {
      if (!active || !j || typeof j !== "object") return;
      const obj = j as { success?: boolean; today?: unknown; total?: unknown };
      if (!obj.success) return;
      const today = Number(obj.today);
      const total = Number(obj.total);
      if (Number.isFinite(today) && Number.isFinite(total) && total > 0) {
        const next = { today, total };
        cachedStats = next;
        setStats(next);
      }
    };

    // 1. Instant Edge-cached GET so numbers appear immediately (<150ms)
    if (!cachedStats) {
      fetch("/api/visitors", { method: "GET" })
        .then((r) => (r.ok ? r.json() : null))
        .then(applyJson)
        .catch(() => {});
    }

    // 2. Non-blocking POST to increment & refresh with 4s safety timeout
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 4000);
    fetch("/api/visitors", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-ca-human": "1",
      },
      body: JSON.stringify({
        path: pathname || "/",
        interacted: true,
        dwellMs: 1500,
      }),
      signal: ac.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(applyJson)
      .catch(() => {})
      .finally(() => clearTimeout(timer));

    return () => {
      active = false;
      clearTimeout(timer);
      ac.abort();
    };
  }, [pathname]);

  if (!stats) {
    return (
      <div
        aria-hidden="true"
        className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-bold text-stone-400 tabular shrink-0"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        <span>TODAY · TOTAL</span>
      </div>
    );
  }

  const todayLabel = pickLang(lang, {
    ko: "오늘",
    en: "TODAY",
    zh: "今日",
    ja: "本日",
    es: "HOY",
    pt: "HOJE",
  });
  const totalLabel = pickLang(lang, {
    ko: "누적",
    en: "TOTAL",
    zh: "累计",
    ja: "累計",
    es: "TOTAL",
    pt: "TOTAL",
  });

  return (
    <div
      title={`${todayLabel} ${stats.today.toLocaleString()} / ${totalLabel} ${stats.total.toLocaleString()}`}
      className="inline-flex items-center gap-1.5 sm:gap-2 rounded-lg border border-stone-300 bg-[#FAFAF9] px-2 sm:px-2.5 py-1 text-[11px] font-black text-[#18181B] tabular shrink-0 select-none"
    >
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
      </span>
      <span className="inline-flex items-baseline gap-1">
        <span className="text-[10px] font-bold text-stone-500 uppercase">{todayLabel}</span>
        <span className="text-[#111111]">{stats.today.toLocaleString()}</span>
      </span>
      <span className="text-stone-300">|</span>
      <span className="inline-flex items-baseline gap-1">
        <span className="text-[10px] font-bold text-stone-500 uppercase">{totalLabel}</span>
        <span className="text-[#111111]">{stats.total.toLocaleString()}</span>
      </span>
    </div>
  );
}
