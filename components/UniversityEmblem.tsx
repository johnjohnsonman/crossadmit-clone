"use client";

import React, { useEffect, useState } from "react";

interface UniversityEmblemProps {
  shortName: string;
  color: string;
  logoUrl?: string;
  countryCode?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

/**
 * Clean, spacious official university logo badge with generous whitespace
 * so every crest/emblem stands out sharply without crowding.
 */
export default function UniversityEmblem({
  shortName,
  color,
  logoUrl,
  countryCode,
  size = "lg",
  className = "",
}: UniversityEmblemProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const dims =
    size === "xs"
      ? "w-7 h-7"
      : size === "sm"
        ? "w-11 h-11 text-xs"
        : size === "md"
          ? "w-16 h-16 text-sm"
          : size === "xl"
            ? "w-24 h-24 sm:w-28 sm:h-28 text-xl"
            : "w-20 h-20 sm:w-24 sm:h-24 text-lg";

  if (logoUrl && !imgFailed) {
    const frameClass =
      size === "xs"
        ? "ca-keep-white rounded-md border border-slate-300/80 p-1 bg-white"
        : size === "sm"
          ? "ca-keep-white rounded-xl border border-slate-300/80 p-1.5 bg-white shadow-sm"
          : size === "md"
            ? "ca-keep-white rounded-2xl border border-slate-300/80 p-2.5 bg-white shadow-sm"
            : size === "xl"
              ? "ca-keep-white rounded-2xl border-2 border-slate-200 p-3.5 bg-white shadow-md"
              : "ca-keep-white rounded-2xl border border-slate-300/80 p-3 bg-white shadow-sm";

    return (
      <div
        className={`relative inline-flex items-center justify-center shrink-0 select-none overflow-hidden ${dims} ${frameClass} ${className}`}
        aria-label={`${shortName} logo`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoUrl}
          alt={`${shortName} official logo`}
          onError={() => setImgFailed(true)}
          className="max-w-full max-h-full w-auto h-auto object-contain"
          decoding="async"
        />
      </div>
    );
  }

  const clean = shortName.replace(/[^A-Za-z0-9가-힣]/g, "");
  const initials =
    clean.length <= 4
      ? clean.toUpperCase()
      : shortName
          .split(/\s+/)
          .map((w) => w[0])
          .join("")
          .slice(0, 3)
          .toUpperCase();

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${dims} ${className}`}
      aria-label={`${shortName} emblem`}
    >
      <svg viewBox="0 0 100 108" className="w-full h-full" role="img">
        <path
          d="M10 10 H90 V54 C90 79 68 95 50 102 C32 95 10 79 10 54 Z"
          fill={color}
          stroke="#18181B"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <text
          x="50"
          y="60"
          textAnchor="middle"
          fill="#FFFFFF"
          fontWeight="900"
          fontSize={initials.length >= 4 ? "20" : initials.length === 3 ? "24" : "28"}
          fontFamily="system-ui, -apple-system, sans-serif"
          letterSpacing="-0.5"
        >
          {initials}
        </text>
        {countryCode && size !== "xs" && (
          <text
            x="50"
            y="80"
            textAnchor="middle"
            fill="rgba(255,255,255,0.85)"
            fontWeight="800"
            fontSize="11"
            fontFamily="monospace"
          >
            {countryCode}
          </text>
        )}
      </svg>
    </div>
  );
}
