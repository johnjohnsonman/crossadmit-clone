"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pause, Play, Radio, Sparkles } from "lucide-react";
import { useApp } from "./AppContext";

export interface TickerItem {
  id: string;
  href: string;
  offerCount: number;
  registeredShort: string;
  registeredName: string;
  registeredColor: string;
  major: string;
  alsoShorts: string[];
  specBadge: string;
  scholarship?: string;
  reviewSnippet?: string;
  year: number;
}

const FALLBACK_ITEMS: TickerItem[] = [
  {
    id: "fb-1",
    href: "/vs/harvard-vs-stanford",
    offerCount: 4,
    registeredShort: "Stanford",
    registeredName: "스탠포드 대학교",
    registeredColor: "#8C1515",
    major: "Computer Science",
    alsoShorts: ["Harvard", "MIT", "Yale"],
    specBadge: "GPA 3.98 · SAT 1570",
    year: 2025,
  },
  {
    id: "fb-2",
    href: "/vs/snu-vs-yonsei",
    offerCount: 3,
    registeredShort: "SNU",
    registeredName: "서울대학교",
    registeredColor: "#0F2C67",
    major: "컴퓨터공학부",
    alsoShorts: ["Yonsei", "Korea", "KAIST"],
    specBadge: "수능 정시",
    year: 2025,
  },
  {
    id: "fb-3",
    href: "/vs/uc-berkeley-vs-ucla",
    offerCount: 4,
    registeredShort: "UCB",
    registeredName: "UC 버클리",
    registeredColor: "#003262",
    major: "MBA",
    alsoShorts: ["Duke", "NW", "UMich"],
    specBadge: "GMAT 760 · GPA 3.8",
    scholarship: "$160,000 Grant",
    year: 2024,
  },
  {
    id: "fb-4",
    href: "/vs/kaist-vs-postech",
    offerCount: 3,
    registeredShort: "KAIST",
    registeredName: "KAIST",
    registeredColor: "#004191",
    major: "전기및전자공학부",
    alsoShorts: ["POSTECH", "SNU"],
    specBadge: "과학고 조기졸업",
    year: 2025,
  },
  {
    id: "fb-5",
    href: "/vs/mit-vs-stanford",
    offerCount: 3,
    registeredShort: "MIT",
    registeredName: "MIT",
    registeredColor: "#A31F34",
    major: "EECS",
    alsoShorts: ["Stanford", "UPenn"],
    specBadge: "17 APs · $80k Aid",
    scholarship: "$80,000 Aid",
    year: 2024,
  },
  {
    id: "fb-6",
    href: "/vs/harvard-vs-princeton",
    offerCount: 4,
    registeredShort: "Princeton",
    registeredName: "프린스턴 대학교",
    registeredColor: "#E77500",
    major: "Economics",
    alsoShorts: ["Harvard", "Yale", "Oxford"],
    specBadge: "ACT 34 · 18 APs",
    year: 2024,
  },
];

// Simple in-memory client cache so Top + Bottom tickers share 1 fetch
let cachedTickerPromise: Promise<TickerItem[]> | null = null;
function fetchTickerItems(): Promise<TickerItem[]> {
  if (!cachedTickerPromise) {
    cachedTickerPromise = fetch("/api/livewire?mode=ticker")
      .then((r) => r.json())
      .then((json) => (json.success && Array.isArray(json.items) && json.items.length > 0 ? json.items : FALLBACK_ITEMS))
      .catch(() => FALLBACK_ITEMS);
  }
  return cachedTickerPromise;
}

export default function LiveDecisionTicker({
  variant = "top",
  items: externalItems,
  compact = false,
}: {
  variant?: "top" | "bottom";
  items?: TickerItem[];
  compact?: boolean;
}) {
  const { lang, t } = useApp();
  const [items, setItems] = useState<TickerItem[]>(externalItems || FALLBACK_ITEMS);
  const [paused, setPaused] = useState(false);

  const offerBadgeText = (count: number) => {
    if (lang === "ko") return `${count}개교 합격`;
    if (lang === "zh") return `${count}校录取`;
    if (lang === "ja") return `${count}校合格`;
    return `${count} Offers`;
  };

  useEffect(() => {
    if (externalItems && externalItems.length > 0) {
      setItems(externalItems);
      return;
    }
    let mounted = true;
    fetchTickerItems().then((data) => {
      if (mounted && data.length > 0) {
        setItems(variant === "bottom" ? [...data].reverse() : data);
      }
    });
    return () => {
      mounted = false;
    };
  }, [externalItems, variant]);

  const doubled = [...items, ...items];
  const isTop = variant === "top";
  // Consistent calm reading speed regardless of item count (~10s per chip, min 120s)
  const durationSec = Math.max(120, Math.round(items.length * (isTop ? 9.5 : 10.5)));

  return (
    <div
      className={`w-full overflow-hidden bg-[#111111] text-white select-none ${
        isTop ? "border-b-[3px] border-[#111111]" : "border-t-[3px] border-b-[3px] border-[#111111]"
      }`}
    >
      <div className="flex items-center">
        {/* Fixed Left LED Status Badge */}
        <Link
          href="/raw"
          className={`shrink-0 z-10 flex items-center gap-1.5 px-3 ${
            compact ? "py-1.5" : "py-2"
          } font-black text-[11px] tracking-wider border-r-2 border-white/20 ${
            isTop ? "bg-[#FDE047] text-[#111111]" : "bg-[#38BDF8] text-[#111111]"
          }`}
          title={t.common.tickerTooltip}
        >
          {isTop ? (
            <>
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span className="hidden sm:inline">{t.common.tickerLive}</span>
              <span className="sm:hidden">LIVE</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.nav.raw}</span>
              <span className="sm:hidden">DATA</span>
            </>
          )}
        </Link>

        {/* Scrolling Marquee Track */}
        <div className="flex-1 overflow-hidden relative">
          <div
            style={{ animationDuration: `${durationSec}s` }}
            className={`${
              isTop ? "animate-ticker-slow" : "animate-ticker-reverse"
            } ${paused ? "ticker-paused" : ""} items-center gap-3 ${
              compact ? "py-1.5" : "py-2"
            } px-3`}
          >
            {doubled.map((item, idx) => (
              <Link
                key={`${variant}-${item.id}-${idx}`}
                href={item.href}
                className="group inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 hover:border-[#FDE047] px-2.5 py-1 text-[11px] whitespace-nowrap transition"
              >
                {/* Multi-Offer Count Pill */}
                <span
                  className={`px-1.5 py-0.5 font-black text-[10px] ${
                    item.offerCount >= 4
                      ? "bg-[#FDE047] text-[#111111]"
                      : item.offerCount >= 3
                        ? "bg-[#A3E635] text-[#111111]"
                        : "bg-[#38BDF8] text-[#111111]"
                  }`}
                >
                  {offerBadgeText(item.offerCount)}
                </span>

                {/* Enrolled School */}
                <span className="font-black text-[#FDE047] group-hover:underline">
                  ✓ {item.registeredShort}
                </span>
                <span className="text-stone-300 font-semibold">({item.major})</span>

                {/* Also Admitted */}
                {item.alsoShorts.length > 0 && (
                  <span className="text-stone-400 font-bold">
                    ←{" "}
                    <span className="text-white/90">
                      {item.alsoShorts.join(" · ")}
                    </span>
                  </span>
                )}

                {/* Spec or Scholarship Highlight */}
                {item.scholarship ? (
                  <span className="bg-emerald-400/20 text-[#A3E635] border border-[#A3E635]/50 px-1.5 py-0.5 text-[10px] font-black">
                    🏆 {item.scholarship}
                  </span>
                ) : item.specBadge ? (
                  <span className="text-[#38BDF8] font-bold text-[10px]">
                    [{item.specBadge}]
                  </span>
                ) : null}

                {/* Bottom bar shows short review snippet if present */}
                {!isTop && item.reviewSnippet && (
                  <span className="text-stone-300 italic text-[10px] hidden md:inline">
                    “{item.reviewSnippet}…”
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>

        {/* Fixed Right Pause/Play + Feed Link */}
        <div className="shrink-0 z-10 flex items-center border-l-2 border-white/20 bg-[#111111]">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="px-2.5 py-2 text-stone-300 hover:text-[#FDE047] cursor-pointer"
            title={paused ? t.common.play : t.common.pause}
            aria-label={paused ? "Play ticker" : "Pause ticker"}
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <Link
            href="/raw"
            className="hidden md:inline-block pr-3 text-[11px] font-black text-[#A3E635] hover:underline whitespace-nowrap"
          >
            {t.nav.raw} →
          </Link>
        </div>
      </div>
    </div>
  );
}
