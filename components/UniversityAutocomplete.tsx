"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ChevronDown, X, Loader2 } from "lucide-react";
import { useApp } from "./AppContext";
import { formatUniversityName } from "@/lib/i18n";
import { searchUniversities, type SearchableUniversity } from "@/lib/universitySearch";

export type AutocompleteUniversity = SearchableUniversity;

interface Props {
  universities: AutocompleteUniversity[];
  selectedSlug: string;
  excludeSlug?: string;
  onSelect: (uni: AutocompleteUniversity) => void;
  placeholder?: string;
  fallbackLabel?: string;
  align?: "left" | "right";
}

export default function UniversityAutocomplete({
  universities,
  selectedSlug,
  excludeSlug,
  onSelect,
  placeholder,
  fallbackLabel,
}: Props) {
  const { lang, t } = useApp();
  const selected = useMemo(
    () => universities.find((u) => u.slug === selectedSlug) || null,
    [universities, selectedSlug]
  );

  const selectedDisplay = useMemo(() => {
    if (selected) return formatUniversityName(selected.name, lang, selected.countryCode);
    if (fallbackLabel) return fallbackLabel;
    return "";
  }, [selected, fallbackLabel, lang]);

  const [query, setQuery] = useState(selectedDisplay);
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open && selectedDisplay) {
      setQuery(selectedDisplay);
    }
  }, [selectedDisplay, open]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery(selectedDisplay);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [selectedDisplay]);

  const isUnedited = useMemo(() => {
    const raw = query.trim().toLowerCase();
    return !raw || (selectedDisplay.length > 0 && raw === selectedDisplay.toLowerCase());
  }, [query, selectedDisplay]);

  const matches = useMemo(() => {
    return searchUniversities(universities, isUnedited ? "" : query, {
      excludeSlug,
      lang,
      limit: 15,
    });
  }, [universities, query, isUnedited, excludeSlug, lang]);

  const isHydratingFullList = universities.length > 0 && universities.length < 500;

  const handleChoose = (u: AutocompleteUniversity) => {
    const label = formatUniversityName(u.name, lang, u.countryCode);
    setQuery(label);
    setOpen(false);
    setHighlightIndex(0);
    inputRef.current?.blur();
    onSelect(u);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 absolute left-3 text-stone-500 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={(e) => {
            setOpen(true);
            setHighlightIndex(0);
            // Select existing name so user can type a new school immediately (e.g. "서강대") without manual backspacing
            const target = e.currentTarget;
            requestAnimationFrame(() => {
              try {
                target.select();
              } catch {
                // ignore selection errors
              }
            });
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setHighlightIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (!open) {
              if (e.key === "ArrowDown" || e.key === "Enter") {
                setOpen(true);
                setHighlightIndex(0);
              }
              return;
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setHighlightIndex((i) => Math.min(i + 1, Math.max(0, matches.length - 1)));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHighlightIndex((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter" && matches[highlightIndex]) {
              e.preventDefault();
              handleChoose(matches[highlightIndex]);
            } else if (e.key === "Escape") {
              setOpen(false);
              setQuery(selectedDisplay);
              inputRef.current?.blur();
            }
          }}
          placeholder={placeholder || t.common.searchUnivPlaceholder}
          className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-white pl-9 pr-14 py-2.5 text-sm font-bold focus:outline-none focus:bg-[#FFFBEB] transition"
        />
        <div className="absolute right-2 flex items-center gap-0.5">
          {open && query.length > 0 && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setQuery("");
                setHighlightIndex(0);
                inputRef.current?.focus();
              }}
              className="p-1 text-stone-400 hover:text-[#111111] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              if (open) {
                setOpen(false);
                setQuery(selectedDisplay);
              } else {
                setOpen(true);
                setHighlightIndex(0);
                inputRef.current?.focus();
              }
            }}
            className="p-1 text-stone-600 hover:text-[#111111] cursor-pointer"
            aria-label="Toggle university list"
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 nb-box bg-white max-h-72 overflow-y-auto divide-y divide-[#111111]/15">
          {matches.length === 0 ? (
            <div className="p-3.5 text-xs font-bold text-stone-500 text-center flex items-center justify-center gap-1.5">
              {isHydratingFullList ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500" />
                  <span>
                    {lang === "ko"
                      ? "전체 7,054개 대학 불러오는 중..."
                      : "Loading all 7,054 universities..."}
                  </span>
                </>
              ) : (
                <span>{t.common.noMatchUniv}</span>
              )}
            </div>
          ) : (
            matches.map((u, idx) => (
              <button
                key={u.slug}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleChoose(u);
                }}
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
                      {u.countryCode === "KR" && lang === "ko"
                        ? `${u.name.en} · ${u.city}`
                        : `${u.city}, ${u.country}`}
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
