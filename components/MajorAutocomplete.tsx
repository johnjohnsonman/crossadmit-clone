"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { useApp } from "./AppContext";
import { searchMajorsMultilingual } from "@/lib/majorCatalog";
import type { UniversityMajor } from "@/lib/types";

interface MajorAutocompleteProps {
  value: string;
  onChange: (major: string) => void;
  schoolMajors?: UniversityMajor[];
  placeholder?: string;
  compact?: boolean;
  allowCustom?: boolean;
}

/**
 * Fast, multilingual typing-search major combobox (KO / EN / JA / ZH + Korean/English abbreviations).
 * - Prioritizes this university's actual opened majors first
 * - Falls back to full 105+ multilingual catalog
 * - Always offers 1-click custom major input if user types a niche/new department name!
 */
export default function MajorAutocomplete({
  value,
  onChange,
  schoolMajors = [],
  placeholder,
  compact = false,
  allowCustom = true,
}: MajorAutocompleteProps) {
  const { lang } = useApp();
  const isKo = lang === "ko";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value || "");
  const [activeIdx, setActiveIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setQuery(value || "");
  }, [value]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        // Commit typed value if custom allowed and non-empty
        if (allowCustom && query.trim() && query.trim() !== value) {
          onChange(query.trim());
        } else {
          setQuery(value || "");
        }
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [allowCustom, onChange, query, value]);

  const results = useMemo(
    () => searchMajorsMultilingual(query, schoolMajors, lang, 36),
    [query, schoolMajors, lang]
  );

  const trimmed = query.trim();
  const hasExact = useMemo(
    () =>
      Boolean(trimmed) &&
      results.some(
        (r) =>
          r.value.toLowerCase() === trimmed.toLowerCase() ||
          r.label.toLowerCase() === trimmed.toLowerCase()
      ),
    [results, trimmed]
  );

  const showCustomOption = allowCustom && trimmed.length >= 2 && !hasExact;

  const handleSelect = (val: string) => {
    onChange(val);
    setQuery(val);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const total = results.length + (showCustomOption ? 1 : 0);
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
      setOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (total > 0) setActiveIdx((i) => (i + 1) % total);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (total > 0) setActiveIdx((i) => (i - 1 + total) % total);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIdx < results.length && results[activeIdx]) {
        handleSelect(results[activeIdx].value);
      } else if (showCustomOption) {
        handleSelect(trimmed);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery(value || "");
    }
  };

  const defaultPlaceholder =
    placeholder ||
    (isKo
      ? "학과 검색 (예: 컴공, 의예, 경영, CS, 情報, 计算机)..."
      : lang === "ja"
      ? "学科を検索 (例: 情報工学, CS, 経済, 컴공)..."
      : lang === "zh"
      ? "搜索专业 (如: 计算机, CS, 金融, 경영)..."
      : "Type major in EN/KO/JA/ZH (e.g. CS, Econ, 컴공, 医学)...");

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search className="w-3.5 h-3.5 absolute left-2.5 text-stone-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => {
            setOpen(true);
            setActiveIdx(0);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIdx(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={defaultPlaceholder}
          className={`w-full border border-[#111111] bg-[#FFFBEB] focus:bg-white focus:outline-none pl-7 pr-7 font-bold text-[#111111] placeholder:text-stone-400 ${
            compact ? "py-1 text-xs" : "py-2 text-xs sm:text-sm rounded-lg"
          }`}
        />
        {query && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => {
              setQuery("");
              onChange("");
              setOpen(true);
              inputRef.current?.focus();
            }}
            aria-label="Clear major"
            className="absolute right-2 text-stone-400 hover:text-[#111111] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 max-h-64 overflow-y-auto rounded-lg border-2 border-[#18181B] bg-white shadow-lg">
          {schoolMajors.length > 0 && !trimmed && (
            <div className="px-2.5 py-1.5 bg-[#FAFAF9] border-b border-stone-100 text-[10px] font-black text-stone-500 flex items-center justify-between">
              <span>
                {isKo
                  ? `개설 학과 ${schoolMajors.length}개 · 다국어 타이핑 검색 가능`
                  : `${schoolMajors.length} departments · Type in KO/EN/JA/ZH`}
              </span>
            </div>
          )}

          {results.map((item, idx) => {
            const isSelected = value === item.value;
            const isHighlighted = idx === activeIdx;
            return (
              <button
                key={`${item.value}-${idx}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(item.value);
                }}
                onMouseEnter={() => setActiveIdx(idx)}
                className={`w-full text-left px-2.5 py-2 flex items-center justify-between gap-2 text-xs transition cursor-pointer border-b border-stone-50 last:border-b-0 ${
                  isHighlighted ? "bg-[#FEF9C3]" : "hover:bg-stone-50"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-black text-[#111111] truncate">{item.label}</div>
                  {item.subLabel && (
                    <div className="text-[10px] font-semibold text-stone-400 truncate">
                      {item.subLabel}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      item.isSchoolMajor
                        ? "bg-stone-100 text-stone-700"
                        : "bg-stone-50 text-stone-400"
                    }`}
                  >
                    {item.isSchoolMajor
                      ? isKo
                        ? "개설"
                        : "Offered"
                      : isKo
                      ? "추천"
                      : "Catalog"}
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[#111111]" />}
                </div>
              </button>
            );
          })}

          {showCustomOption && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(trimmed);
              }}
              className={`w-full text-left px-2.5 py-2.5 flex items-center gap-1.5 text-xs font-black text-[#111111] bg-[#FAFAF9] hover:bg-[#FEF9C3] border-t border-stone-200 cursor-pointer ${
                activeIdx === results.length ? "bg-[#FEF9C3]" : ""
              }`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {isKo
                  ? `'${trimmed}' 직접 입력해서 등록`
                  : `Use custom major "${trimmed}"`}
              </span>
            </button>
          )}

          {results.length === 0 && !showCustomOption && (
            <div className="px-3 py-4 text-center text-xs font-semibold text-stone-400">
              {isKo
                ? "학과명을 2글자 이상 입력하면 바로 등록할 수 있습니다."
                : "Type 2+ characters to search or enter any major."}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
