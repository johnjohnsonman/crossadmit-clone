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
  Award,
  Target,
  PlaySquare,
  BookOpen,
} from "lucide-react";
import { useApp } from "./AppContext";
import LanguageDropdown from "./LanguageDropdown";
import VisitorCounterPill from "./VisitorCounterPill";
import { pickLang, SITE_COPY } from "@/lib/siteTranslations";

export default function Navbar() {
  const pathname = usePathname();
  const { lang, verifiedUniversity, t } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    {
      href: "/vs",
      label: t.nav.home,
      icon: BarChart3,
      match: (p: string) => p === "/vs" || p.startsWith("/vs/") || p.startsWith("/crossadmit"),
    },
    {
      href: "/raw",
      label: t.nav.raw,
      icon: Database,
      match: (p: string) => p.startsWith("/raw") || p.startsWith("/admissions"),
    },
    {
      href: "/match",
      label: t.nav.match || "스펙 매칭",
      icon: Target,
      match: (p: string) => p.startsWith("/match"),
    },
    {
      href: "/rankings",
      label: t.nav.rankings,
      icon: Award,
      match: (p: string) => p.startsWith("/rankings") || p.startsWith("/tier"),
    },
    {
      href: "/map",
      label: t.nav.map,
      icon: Map,
      match: (p: string) => p.startsWith("/map"),
    },
    {
      href: "/youtube",
      label: pickLang(lang, SITE_COPY.navYoutube),
      icon: PlaySquare,
      match: (p: string) => p.startsWith("/videos") || p.startsWith("/youtube"),
    },
    {
      href: "/lounge",
      label: t.nav.lounge,
      icon: Building2,
      match: (p: string) =>
        p.startsWith("/lounge") ||
        p.startsWith("/univ") ||
        p.startsWith("/forum") ||
        p.startsWith("/study-in-korea"),
    },
    {
      href: "/guides",
      label:
        lang === "ko"
          ? "가이드·자료실"
          : lang === "zh"
          ? "指南·资料"
          : lang === "ja"
          ? "ガイド·資料"
          : lang === "vi"
          ? "Cẩm nang"
          : "Guides",
      icon: BookOpen,
      match: (p: string) => p.startsWith("/guides"),
    },
  ];

  return (
    <div className="sticky top-0 z-50">
      {/* Streamlined Production Header */}
      <header className="bg-white/95 backdrop-blur border-b-2 border-[#18181B]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
          {/* Brand Logo + Compact Live Visitor Counter */}
          <div className="flex items-center gap-2 shrink-0">
            <Link href="/" className="flex items-center gap-2 shrink-0 group">
              <span className="bg-[#18181B] text-[#FDE047] rounded-lg px-2.5 py-1.5 text-sm sm:text-base font-black tracking-tight">
                CROSSADMIT
              </span>
            </Link>
            <VisitorCounterPill />
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 min-w-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname || "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-2 py-1.5 text-xs xl:text-[13px] font-bold flex items-center gap-1 whitespace-nowrap transition ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] font-black"
                      : "text-stone-700 hover:bg-stone-100 hover:text-[#111111]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Primary CTA + Scalable Language Dropdown + Mobile Menu */}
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
              <span>{t.nav.registerShort}</span>
            </Link>

            <LanguageDropdown />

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

        {/* Always-Visible Mobile 1-Tap Quick Nav Bar (< 1024px, Zero Horizontal Scroll) */}
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden border-t border-stone-200 bg-[#FAFAF9] px-2 py-1.5"
        >
          <div className="grid grid-cols-5 gap-1">
            {[
              {
                href: "/vs",
                label: lang === "ko" ? "VS 비교" : "VS",
                icon: BarChart3,
                active: pathname === "/" || pathname === "/vs" || pathname?.startsWith("/vs/"),
              },
              {
                href: "/raw",
                label: lang === "ko" ? "합격 DB" : "Raw DB",
                icon: Database,
                active: Boolean(pathname?.startsWith("/raw") || pathname?.startsWith("/admissions")),
              },
              {
                href: "/rankings",
                label: lang === "ko" ? "랭킹" : "Ranks",
                icon: Award,
                active: Boolean(pathname?.startsWith("/rankings") || pathname?.startsWith("/tier")),
              },
              {
                href: "/lounge",
                label: lang === "ko" ? "게시판" : "Boards",
                icon: Building2,
                active: Boolean(pathname?.startsWith("/lounge") || pathname?.startsWith("/univ")),
              },
              {
                href: "/match",
                label: lang === "ko" ? "매칭" : "Match",
                icon: Target,
                active: Boolean(pathname?.startsWith("/match")),
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-black transition ${
                    item.active
                      ? "bg-[#18181B] text-[#FDE047]"
                      : "bg-white border border-stone-200 text-stone-700"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-full leading-tight">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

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
                {t.nav.registerMobile}
              </Link>
              <Link
                href="/verify"
                onClick={() => setMobileOpen(false)}
                className="nb-btn bg-white px-3 py-2 text-xs font-black"
              >
                {t.nav.verify}
              </Link>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
