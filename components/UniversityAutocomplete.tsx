"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ChevronDown } from "lucide-react";
import { useApp } from "./AppContext";
import { formatUniversityName } from "@/lib/i18n";

export interface AutocompleteUniversity {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  country: string;
  countryCode: string;
  city: string;
  color: string;
  logoUrl?: string;
  yieldRate: number;
}

interface Props {
  universities: AutocompleteUniversity[];
  selectedSlug: string;
  excludeSlug?: string;
  onSelect: (uni: AutocompleteUniversity) => void;
  placeholder?: string;
  align?: "left" | "right";
}

export default function UniversityAutocomplete({
  universities,
  selectedSlug,
  excludeSlug,
  onSelect,
  placeholder,
}: Props) {
  const { lang } = useApp();
  const selected = useMemo(
    () => universities.find((u) => u.slug === selectedSlug) || null,
    [universities, selectedSlug]
  );

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (selected) {
      setQuery(formatUniversityName(selected.name, lang, selected.countryCode));
    }
  }, [selected, lang]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        if (selected) setQuery(formatUniversityName(selected.name, lang, selected.countryCode));
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [selected, lang]);

  const matches = useMemo(() => {
    const raw = query.trim().toLowerCase();
    const selectedDisplay = selected
      ? formatUniversityName(selected.name, lang, selected.countryCode).toLowerCase()
      : "";
    const isUnedited = raw === selectedDisplay;
    const list = universities.filter((u) => u.slug !== excludeSlug);
    if (!raw || isUnedited) {
      return list.slice(0, 12);
    }
    return list
      .filter(
        (u) =>
          u.name.ko.toLowerCase().includes(raw) ||
          u.name.en.toLowerCase().includes(raw) ||
          u.name.zh.toLowerCase().includes(raw) ||
          u.name.ja.toLowerCase().includes(raw) ||
          u.shortName.toLowerCase().includes(raw) ||
          u.city.toLowerCase().includes(raw) ||
          u.country.toLowerCase().includes(raw) ||
          u.slug.toLowerCase().includes(raw)
      )
      .slice(0, 12);
  }, [universities, query, selected, excludeSlug, lang]);

  const handleChoose = (u: AutocompleteUniversity) => {
    onSelect(u);
    setQuery(formatUniversityName(u.name, lang, u.countryCode));
    setOpen(false);
    setHighlightIndex(0);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 absolute left-3 text-stone-500 pointer-events-none" />
        <input
          type="text"
          value={query}
          onFocus={() => {
            setOpen(true);
            setHighlightIndex(0);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setHighlightIndex(0);
          }}
          onKeyDown={(e) => {
            if (!open) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setHighlightIndex((i) => Math.min(i + 1, matches.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHighlightIndex((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter" && matches[highlightIndex]) {
              e.preventDefault();
              handleChoose(matches[highlightIndex]);
            } else if (e.key === "Escape") {
              setOpen(false);
              if (selected) setQuery(formatUniversityName(selected.name, lang, selected.countryCode));
            }
          }}
          placeholder={placeholder || (lang === "ko" ? "대학명 입력 (자동완성)..." : "Search university...")}
          className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-white pl-9 pr-8 py-2.5 text-sm font-bold focus:outline-none focus:bg-[#FFFBEB] transition"
        />
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="absolute right-2 p-1 text-stone-600 hover:text-[#111111] cursor-pointer"
          aria-label="Toggle university list"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 nb-box bg-white max-h-64 overflow-y-auto divide-y divide-[#111111]/15">
          {matches.length === 0 ? (
            <div className="p-3 text-xs font-bold text-stone-500 text-center">
              일치하는 대학이 없습니다.
            </div>
          ) : (
            matches.map((u, idx) => (
              <button
                key={u.slug}
                type="button"
                onClick={() => handleChoose(u)}
                onMouseEnter={() => setHighlightIndex(idx)}
                className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer transition ${
                  idx === highlightIndex ? "bg-[#FDE047]" : "bg-white hover:bg-[#FFFBEB]"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {u.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={u.logoUrl}
                      alt={u.shortName}
                      className="w-6 h-6 object-contain bg-white border border-[#111111] p-0.5 shrink-0"
                    />
                  ) : (
                    <span
                      className="w-4 h-4 rounded-full border border-[#111111] shrink-0"
                      style={{ backgroundColor: u.color }}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-black truncate">
                      {formatUniversityName(u.name, lang, u.countryCode)}
                    </div>
                    <div className="text-[11px] font-semibold text-stone-500 truncate">
                      {u.countryCode === "KR" && lang === "ko" ? `${u.name.en} · ${u.city}` : `${u.city}, ${u.country}`}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-black text-stone-600 shrink-0 tabular">
                  {u.countryCode}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
