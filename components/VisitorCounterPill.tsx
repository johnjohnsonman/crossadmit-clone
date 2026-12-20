"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useApp } from "./AppContext";
import { pickLang } from "@/lib/siteTranslations";

interface VisitorStats {
  today: number;
  total: number;
  dateKst?: string;
}

const STORAGE_KEY = "ca_visitor_stats_v2";
let cachedStats: VisitorStats | null = null;

function readStoredStats(): VisitorStats | null {
  if (cachedStats) return cachedStats;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VisitorStats;
    if (Number.isFinite(parsed.today) && Number.isFinite(parsed.total) && parsed.total > 0) {
      cachedStats = parsed;
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function saveStoredStats(next: VisitorStats) {
  cachedStats = next;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export default function VisitorCounterPill() {
  const { lang } = useApp();
  const pathname = usePathname();
  const [stats, setStats] = useState<VisitorStats | null>(() => readStoredStats());

  useEffect(() => {
    let active = true;

    const applyJson = (j: unknown) => {
      if (!active || !j || typeof j !== "object") return;
      const obj = j as { success?: boolean; today?: unknown; total?: unknown; dateKst?: unknown };
      if (!obj.success) return;
      const rawToday = Number(obj.today);
      const rawTotal = Number(obj.total);
      const dateKst = typeof obj.dateKst === "string" ? obj.dateKst : undefined;
      if (!Number.isFinite(rawToday) || !Number.isFinite(rawTotal) || rawTotal <= 0) return;

      const prev = readStoredStats();
      const sameDay = Boolean(prev && (!dateKst || !prev.dateKst || prev.dateKst === dateKst));
      // Strict client-side monotonicity: TODAY and TOTAL can NEVER jump backwards within the same KST day
      const next: VisitorStats = {
        today: sameDay && prev ? Math.max(rawToday, prev.today) : rawToday,
        total: prev ? Math.max(rawTotal, prev.total) : rawTotal,
        dateKst: dateKst || prev?.dateKst,
      };
      saveStoredStats(next);
      setStats(next);
    };

    // Single authoritative POST (no competing stale GET!) to increment & receive fresh monotonic DB counts
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 5000);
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
      .catch(() => {
        // Fallback GET only if POST failed/aborted
        if (!readStoredStats() && active) {
          fetch("/api/visitors", { method: "GET" })
            .then((r) => (r.ok ? r.json() : null))
            .then(applyJson)
            .catch(() => {});
        }
      })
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
        className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#17202E] px-2.5 py-1 text-[11px] font-bold text-slate-400 tabular shrink-0"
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
      className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border border-slate-700 bg-[#17202E] px-2.5 py-1 text-[11px] font-black text-slate-100 tabular shrink-0 select-none"
    >
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
      </span>
      <span className="inline-flex items-baseline gap-1">
        <span className="text-[10px] font-bold text-slate-400 uppercase">{todayLabel}</span>
        <span className="text-white">{stats.today.toLocaleString()}</span>
      </span>
      <span className="text-slate-600">|</span>
      <span className="inline-flex items-baseline gap-1">
        <span className="text-[10px] font-bold text-slate-400 uppercase">{totalLabel}</span>
        <span className="text-[#FDE047]">{stats.total.toLocaleString()}</span>
      </span>
    </div>
  );
}
