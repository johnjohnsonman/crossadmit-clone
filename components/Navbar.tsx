"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Menu,
  X,
  Map,
  Building2,
  BarChart3,
  FilePlus2,
  Database,
  ShieldCheck,
  Trophy,
  Award,
} from "lucide-react";
import { useApp } from "./AppContext";
import LiveDecisionTicker from "./LiveDecisionTicker";
import { I18N } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

export default function Navbar() {
  const pathname = usePathname();
  const { lang, setLang, verifiedUniversity, t } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    {
      href: "/",
      label: lang === "ko" ? "대학 비교 (VS)" : t.nav.home,
      icon: BarChart3,
      match: (p: string) => p === "/" || p === "/crossadmit" || p === "/en" || p.startsWith("/vs"),
    },
    {
      href: "/raw",
      label: lang === "ko" ? "로우 데이터" : "Raw Dataset",
      icon: Database,
      match: (p: string) => p.startsWith("/raw") || p.startsWith("/admissions"),
    },
    {
      href: "/rankings",
      label: lang === "ko" ? "글로벌 랭킹" : "Rankings",
      icon: Award,
      match: (p: string) => p.startsWith("/rankings"),
    },
    {
      href: "/tier",
      label: lang === "ko" ? "티어표·월드컵" : "Tiers & Bracket",
      icon: Trophy,
      match: (p: string) => p.startsWith("/tier"),
    },
    {
      href: "/map",
      label: lang === "ko" ? "대학 지도" : t.nav.map,
      icon: Map,
      match: (p: string) => p.startsWith("/map"),
    },
    {
      href: "/lounge",
      label: lang === "ko" ? "대학 라운지" : t.nav.lounge,
      icon: Building2,
      match: (p: string) =>
        p.startsWith("/lounge") ||
        p.startsWith("/univ") ||
        p.startsWith("/forum") ||
        p.startsWith("/study-in-korea"),
    },
  ];

  return (
    <div className="sticky top-0 z-50">
      {/* Top Slow Real-Data Multi-Offer Ticker */}
      <LiveDecisionTicker variant="top" compact />

      {/* Streamlined Production Header */}
      <header className="bg-white/95 backdrop-blur border-b-2 border-[#18181B]">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0 group">
            <span className="bg-[#18181B] text-[#FDE047] rounded-lg px-3 py-1.5 text-sm sm:text-base font-black tracking-tight">
              CROSSADMIT
            </span>
          </Link>

          {/* Focused 4-Item Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname || "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3.5 py-2 text-sm font-bold flex items-center gap-1.5 whitespace-nowrap transition ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] font-black"
                      : "text-stone-700 hover:bg-stone-100 hover:text-[#111111]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Primary CTA + Language Switcher + Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            {verifiedUniversity && (
              <Link
                href="/verify"
                className="hidden md:inline-flex border-2 border-[#111111] bg-[#A3E635] px-2 py-1 text-[11px] font-black items-center gap-1"
                title={`${verifiedUniversity.name} (@${verifiedUniversity.domain})`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{verifiedUniversity.shortName}</span>
              </Link>
            )}

            <Link
              href="/crossadmit/register"
              className="hidden sm:inline-flex nb-btn bg-[#A3E635] text-[#111111] px-3 py-1.5 text-xs font-black items-center gap-1 whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>{lang === "ko" ? "기록하기" : t.nav.register}</span>
            </Link>

            <div
              className="flex items-center border-2 border-[#111111] bg-white overflow-hidden"
              role="group"
              aria-label="Language switcher"
            >
              {(["ko", "en", "zh", "ja"] as Lang[]).map((code) => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-1.5 sm:px-2 py-1 text-[11px] font-black cursor-pointer transition ${
                      active
                        ? "bg-[#111111] text-[#FDE047]"
                        : "bg-white text-[#111111] hover:bg-[#FEF9C3]"
                    }`}
                    title={I18N[code].label}
                  >
                    {I18N[code].code}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="lg:hidden nb-btn bg-white p-1.5 cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown */}
        {mobileOpen && (
          <div className="lg:hidden border-t-[3px] border-[#111111] bg-[#FFFBEB] px-4 py-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.match(pathname || "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`nb-btn px-3 py-2 text-xs font-black flex items-center gap-1.5 ${
                      active ? "bg-[#111111] text-[#FDE047]" : "bg-white text-[#111111]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
            <div className="flex gap-2 pt-1">
              <Link
                href="/crossadmit/register"
                onClick={() => setMobileOpen(false)}
                className="nb-btn bg-[#A3E635] flex-1 py-2 text-xs font-black text-center"
              >
                + 내 복수합격 기록하기
              </Link>
              <Link
                href="/verify"
                onClick={() => setMobileOpen(false)}
                className="nb-btn bg-white px-3 py-2 text-xs font-black"
              >
                학교 인증
              </Link>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
