"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Globe, ChevronDown, Check, Search } from "lucide-react";
import { useApp } from "./AppContext";
import { SUPPORTED_LANGUAGES, type LanguageOption } from "@/lib/i18n";

export default function LanguageDropdown() {
  const { lang, setLang, t } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const current: LanguageOption =
    SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SUPPORTED_LANGUAGES;
    return SUPPORTED_LANGUAGES.filter(
      (item) =>
        item.nativeName.toLowerCase().includes(q) ||
        item.englishName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.shortCode.toLowerCase().includes(q) ||
        item.regionGroup.toLowerCase().includes(q)
    );
  }, [query]);

  const grouped = useMemo(() => {
    const groups: Array<{ title: string; items: LanguageOption[] }> = [];
    const map = new Map<string, LanguageOption[]>();
    for (const item of filtered) {
      const arr = map.get(item.regionGroup) || [];
      arr.push(item);
      map.set(item.regionGroup, arr);
    }
    for (const [title, items] of map.entries()) {
      groups.push({ title, items });
    }
    return groups;
  }, [filtered]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t.nav.selectLanguage}
        className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-black cursor-pointer transition whitespace-nowrap ${
          open
            ? "bg-[#1E293B] text-[#FDE047] border-slate-500"
            : "bg-[#17202E] text-slate-200 border-slate-700 hover:border-slate-500"
        }`}
      >
        <Globe className="w-3.5 h-3.5 shrink-0" />
        <span className="text-sm leading-none">{current.flag}</span>
        <span className="hidden sm:inline max-w-[84px] truncate">{current.nativeName}</span>
        <span className="sm:hidden">{current.shortCode}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.nav.selectLanguage}
          className="fixed top-[58px] right-3 sm:right-4 w-64 sm:w-72 rounded-xl border-2 border-slate-600 bg-[#17202E] shadow-2xl z-[9999] overflow-hidden"
        >
          {/* Sticky Search Input — scales cleanly to 50+ languages */}
          <div className="p-2.5 bg-[#121A27] border-b border-slate-700">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.nav.searchLanguage}
                className="w-full rounded-lg border border-slate-600 focus:border-[#FDE047] bg-[#0F1521] pl-8 pr-2.5 py-1.5 text-xs font-bold text-white placeholder:text-slate-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Scrollable Language List */}
          <div className="max-h-80 overflow-y-auto py-1.5 bg-[#17202E]">
            {grouped.length === 0 ? (
              <div className="px-3 py-5 text-center text-xs font-bold text-slate-400">
                {t.nav.noLanguageFound}
              </div>
            ) : (
              grouped.map((group) => (
                <div key={group.title} className="pb-1 last:pb-0">
                  <div className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    {group.title}
                  </div>
                  {group.items.map((item) => {
                    const active = item.code === lang;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setLang(item.code);
                          setOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition ${
                          active
                            ? "bg-[#FDE047] text-[#111111] font-black"
                            : "bg-transparent text-slate-100 hover:bg-[#223047] font-bold"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="text-base leading-none shrink-0">{item.flag}</span>
                          <span className="truncate">
                            <span className={`font-black ${active ? "text-[#111111]" : "text-white"}`}>
                              {item.nativeName}
                            </span>
                            <span className={`ml-1.5 text-[11px] font-semibold ${active ? "text-[#111111]/75" : "text-slate-400"}`}>
                              {item.englishName}
                            </span>
                          </span>
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          <span className={`text-[10px] font-mono font-bold uppercase ${active ? "text-[#111111]" : "text-slate-400"}`}>
                            {item.shortCode}
                          </span>
                          {active && <Check className="w-3.5 h-3.5 text-[#111111]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>

          {/* Footer indicator */}
          <div className="px-3 py-1.5 bg-[#121A27] border-t border-slate-700 flex items-center justify-between text-[10px] font-bold text-slate-400">
            <span>{SUPPORTED_LANGUAGES.length} languages live</span>
            <span className="font-mono uppercase">{current.shortCode}</span>
          </div>
        </div>
      )}
    </div>
  );
}
