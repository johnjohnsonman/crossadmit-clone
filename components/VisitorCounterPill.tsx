"use client";

import { useEffect, useState } from "react";
import { useApp } from "./AppContext";
import { pickLang } from "@/lib/siteTranslations";

interface VisitorStats {
  today: number;
  total: number;
}

const STORAGE_FLAG = "crossadmit_visit_counted_kst_v2";
const MIN_DWELL_MS = 1500;

function getKstDateKey(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function isLikelyAutomatedBrowser(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return true;
  if (navigator.webdriver) return true;
  const ua = navigator.userAgent || "";
  if (
    /headless|phantom|selenium|puppeteer|playwright|bot|crawler|spider|lighthouse|pagespeed/i.test(
      ua
    )
  ) {
    return true;
  }
  if (!navigator.languages || navigator.languages.length === 0) return true;
  if (window.outerWidth === 0 && window.outerHeight === 0) return true;
  return false;
}

export default function VisitorCounterPill() {
  const { lang } = useApp();
  const [stats, setStats] = useState<VisitorStats | null>(null);

  useEffect(() => {
    let active = true;
    const todayKey = getKstDateKey();

    // 1. Always paint live counter quickly via read-only GET
    fetch("/api/visitors", { method: "GET" })
      .then((r) => r.json())
      .then((j) => {
        if (!active || !j?.success) return;
        setStats({
          today: Number(j.today || 0),
          total: Number(j.total || 0),
        });
      })
      .catch(() => {});

    // 2. Only count once per KST day AND only after verified human interaction + 1.5s dwell
    let alreadyCounted = false;
    try {
      alreadyCounted =
        window.localStorage.getItem(STORAGE_FLAG) === todayKey ||
        window.sessionStorage.getItem(STORAGE_FLAG) === todayKey;
    } catch {
      // ignore storage restrictions
    }

    if (alreadyCounted || isLikelyAutomatedBrowser()) {
      return () => {
        active = false;
      };
    }

    const mountTs = Date.now();
    let interacted = false;
    let dwellReached = false;
    let submitted = false;

    const trySubmitHumanVisit = () => {
      if (!active || submitted || !interacted || !dwellReached) return;
      if (document.visibilityState !== "visible") return;
      submitted = true;
      cleanupListeners();

      fetch("/api/visitors", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-ca-human": "1",
        },
        body: JSON.stringify({
          dwellMs: Date.now() - mountTs,
          interacted: true,
        }),
      })
        .then((r) => r.json())
        .then((j) => {
          if (!active || !j?.success) return;
          try {
            window.localStorage.setItem(STORAGE_FLAG, todayKey);
            window.sessionStorage.setItem(STORAGE_FLAG, todayKey);
          } catch {
            // ignore
          }
          if (typeof j.today === "number" && typeof j.total === "number") {
            setStats({
              today: Number(j.today),
              total: Number(j.total),
            });
          }
        })
        .catch(() => {});
    };

    const onHumanEvent = () => {
      interacted = true;
      trySubmitHumanVisit();
    };

    const events: Array<keyof WindowEventMap> = [
      "pointermove",
      "pointerdown",
      "scroll",
      "keydown",
      "touchstart",
    ];
    for (const ev of events) {
      window.addEventListener(ev, onHumanEvent, { passive: true, once: true });
    }
    const onVisChange = () => trySubmitHumanVisit();
    document.addEventListener("visibilitychange", onVisChange);

    const dwellTimer = window.setTimeout(() => {
      dwellReached = true;
      trySubmitHumanVisit();
    }, MIN_DWELL_MS);

    const cleanupListeners = () => {
      for (const ev of events) {
        window.removeEventListener(ev, onHumanEvent);
      }
      document.removeEventListener("visibilitychange", onVisChange);
    };

    return () => {
      active = false;
      window.clearTimeout(dwellTimer);
      cleanupListeners();
    };
  }, []);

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
