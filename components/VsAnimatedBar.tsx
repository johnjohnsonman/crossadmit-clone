"use client";

import { useEffect, useState } from "react";

/**
 * Smoothly animates a percentage number from a midpoint (50%) or 0% to target.
 * Runs once per animKey so it feels lively on load/swap without ever getting tiring.
 */
export function useAnimatedPct(target: number, animKey: string, active: boolean, durationMs = 700): number {
  const [val, setVal] = useState<number>(target);

  useEffect(() => {
    if (!active) {
      setVal(target);
      return;
    }
    if (typeof window === "undefined") {
      setVal(target);
      return;
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setVal(target);
      return;
    }

    const startVal = 50;
    let raf = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth ease-out cubic: brisk launch, gentle settle
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(startVal + (target - startVal) * eased);
      if (t < 1) {
        raf = window.requestAnimationFrame(tick);
      } else {
        setVal(target);
      }
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [target, animKey, active, durationMs]);

  return val;
}

export function VsAnimatedBar({
  leftPct,
  rightPct,
  leftColor,
  rightColor,
  leftLabel,
  rightLabel,
  animKey,
  heightClass = "h-11",
  compact = false,
}: {
  leftPct: number;
  rightPct: number;
  leftColor: string;
  rightColor: string;
  leftLabel?: string;
  rightLabel?: string;
  animKey: string;
  heightClass?: string;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(false);
    const id = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setExpanded(true));
    });
    return () => window.cancelAnimationFrame(id);
  }, [animKey, leftPct, rightPct]);

  const dispLeft = expanded ? leftPct : 50;
  const dispRight = expanded ? rightPct : 50;
  const leftWins = leftPct >= rightPct;
  const rightWins = rightPct > leftPct;

  return (
    <div
      key={animKey}
      className={`relative ${heightClass} rounded-xl border-2 border-[#18181B] bg-stone-100 flex text-sm font-black tabular overflow-hidden`}
    >
      <div
        className={`relative flex items-center justify-start ${compact ? "pl-2 text-[11px]" : "pl-4 text-sm"} text-white truncate transition-[width] duration-[720ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          expanded && leftWins ? "vs-winner-sheen" : ""
        }`}
        style={{ width: `${dispLeft}%`, backgroundColor: leftColor }}
      >
        {leftLabel && <span className="relative z-10 truncate">{leftLabel}</span>}
      </div>

      {/* Crisp center divider line */}
      <span
        aria-hidden="true"
        className="w-[2px] shrink-0 bg-white/80 z-20"
      />

      <div
        className={`relative flex items-center justify-end ${compact ? "pr-2 text-[11px]" : "pr-4 text-sm"} text-white truncate transition-[width] duration-[720ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          expanded && rightWins ? "vs-winner-sheen" : ""
        }`}
        style={{ width: `${dispRight}%`, backgroundColor: rightColor }}
      >
        {rightLabel && <span className="relative z-10 truncate">{rightLabel}</span>}
      </div>
    </div>
  );
}
