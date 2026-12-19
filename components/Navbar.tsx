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
  Flame,
  ShoppingBag,
  BookOpen,
} from "lucide-react";
import { useApp } from "./AppContext";
import LanguageDropdown from "./LanguageDropdown";
import VisitorCounterPill from "./VisitorCounterPill";

export default function Navbar() {
  const pathname = usePathname();
  const { lang, verifiedUniversity, t } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Streamlined 6 core top-level navigation items (YouTube moved inside each /univ/[slug] lounge; Map/Match/Guides in Home + Footer + Mobile Drawer)
  const navItems = [
    {
      href: "/poll",
      label: lang === "ko" ? "어디갈까요?" : lang === "zh" ? "选校投票" : lang === "ja" ? "どっち行く?" : "Polls",
      compactLabel: lang === "ko" ? "어디갈까요?" : "Polls",
      icon: Flame,
      match: (p: string) => p.startsWith("/poll"),
    },
    {
      href: "/vs",
      label: t.nav.home,
      compactLabel: lang === "ko" ? "VS 비교" : lang === "zh" ? "高校对比" : lang === "ja" ? "大学比較" : "VS",
      icon: BarChart3,
      match: (p: string) => p === "/vs" || p.startsWith("/vs/") || p.startsWith("/crossadmit"),
    },
    {
      href: "/raw",
      label: lang === "ko" ? "합격 DB" : t.nav.raw,
      compactLabel: lang === "ko" ? "합격 DB" : lang === "zh" ? "原始库" : lang === "ja" ? "生データ" : "Raw DB",
      icon: Database,
      match: (p: string) => p.startsWith("/raw") || p.startsWith("/admissions"),
    },
    {
      href: "/rankings",
      label: t.nav.rankings,
      compactLabel: lang === "ko" ? "랭킹" : lang === "zh" ? "榜单" : lang === "ja" ? "順位" : "Rankings",
      icon: Award,
      match: (p: string) => p.startsWith("/rankings") || p.startsWith("/tier"),
    },
    {
      href: "/lounge",
      label: t.nav.lounge,
      compactLabel: lang === "ko" ? "라운지" : lang === "zh" ? "社区" : lang === "ja" ? "掲示板" : "Lounges",
      icon: Building2,
      match: (p: string) =>
        p.startsWith("/lounge") ||
        p.startsWith("/univ") ||
        p.startsWith("/forum") ||
        p.startsWith("/study-in-korea"),
    },
    {
      href: "/store",
      label: lang === "ko" ? "스토어" : lang === "zh" ? "商店" : lang === "ja" ? "ストア" : "Store",
      compactLabel: lang === "ko" ? "스토어" : "Store",
      icon: ShoppingBag,
      match: (p: string) => p.startsWith("/store"),
    },
  ];

  return (
    <div className="sticky top-0 z-50">
      {/* Streamlined Production Header */}
      <header className="bg-white/95 backdrop-blur border-b-2 border-[#18181B]">
        <div className="max-w-[1540px] mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
          {/* Brand Logo + Compact Live Visitor Counter */}
          <div className="flex items-center gap-2 shrink-0">
            <Link href="/" className="flex items-center gap-2 shrink-0 group">
              <span className="bg-[#18181B] text-[#FDE047] rounded-lg px-2.5 py-1.5 text-sm sm:text-base font-black tracking-tight">
                CROSSADMIT
              </span>
            </Link>
            <div className="hidden sm:block">
              <VisitorCounterPill />
            </div>
          </div>

          {/* Desktop Navigation (compact labels on xl 1280-1535px, full labels + icons on 2xl 1536px+ — NEVER overlaps Submit!) */}
          <nav className="hidden xl:flex flex-1 items-center justify-center gap-0.5 2xl:gap-1 min-w-0 overflow-hidden px-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname || "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-2 2xl:px-2.5 py-1.5 text-xs 2xl:text-[13px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] font-black"
                      : "text-stone-700 hover:bg-stone-100 hover:text-[#111111]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0 hidden 2xl:block" />
                  <span className="2xl:hidden">{item.compactLabel}</span>
                  <span className="hidden 2xl:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Primary CTA + Scalable Language Dropdown + Mobile/Tablet Menu */}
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
              href="/premium"
              className="hidden sm:inline-flex rounded-lg border-2 border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] px-2.5 py-1.5 text-xs font-black items-center gap-1 whitespace-nowrap"
              title={lang === "ko" ? "CrossAdmit 3년 무제한 패스 ($9.90)" : "CrossAdmit 3-Year Pass ($9.90)"}
            >
              <span>⚡ {lang === "ko" ? "3년 패스" : "Pass $9.90"}</span>
            </Link>

            <Link
              href="/go"
              className="inline-flex nb-btn bg-[#A3E635] hover:bg-[#bef264] text-[#111111] px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-black items-center gap-1 whitespace-nowrap shrink-0"
            >
              <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">
                {lang === "ko"
                  ? "내 결과 입력"
                  : lang === "zh"
                    ? "记录录取"
                    : lang === "ja"
                      ? "結果登録"
                      : "Add Result"}
              </span>
              <span className="hidden sm:inline">{t.nav.registerShort}</span>
            </Link>

            <LanguageDropdown />

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="xl:hidden nb-btn bg-white p-1.5 cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Always-Visible Mobile/Tablet 1-Tap Quick Nav Bar (< 1280px, Zero Horizontal Scroll) */}
        <nav
          aria-label="Mobile quick navigation"
          className="xl:hidden border-t border-stone-200 bg-[#FAFAF9] px-2 py-1.5"
        >
          <div className="grid grid-cols-5 gap-1">
            {[
              {
                href: "/poll",
                label: lang === "ko" ? "어디갈까요" : "Polls",
                icon: Flame,
                active: Boolean(pathname?.startsWith("/poll")),
              },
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
                label: lang === "ko" ? "라운지" : "Boards",
                icon: Building2,
                active: Boolean(pathname?.startsWith("/lounge") || pathname?.startsWith("/univ")),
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

        {/* Mobile/Tablet Dropdown */}
        {mobileOpen && (
          <div className="xl:hidden border-t-[3px] border-[#111111] bg-[#FFFBEB] px-4 py-3 space-y-2.5">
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
              <Link
                href="/match"
                onClick={() => setMobileOpen(false)}
                className="nb-btn bg-white text-[#111111] px-3 py-2 text-xs font-black flex items-center gap-1.5"
              >
                <Target className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{lang === "ko" ? "스펙 매칭" : "Spec Match"}</span>
              </Link>
              <Link
                href="/map"
                onClick={() => setMobileOpen(false)}
                className="nb-btn bg-white text-[#111111] px-3 py-2 text-xs font-black flex items-center gap-1.5"
              >
                <Map className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{lang === "ko" ? "대학 지도" : "World Map"}</span>
              </Link>
              <Link
                href="/guides"
                onClick={() => setMobileOpen(false)}
                className="nb-btn bg-white text-[#111111] px-3 py-2 text-xs font-black flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{lang === "ko" ? "가이드·유학" : "Guides"}</span>
              </Link>
              <Link
                href="/premium"
                onClick={() => setMobileOpen(false)}
                className={`nb-btn px-3 py-2 text-xs font-black flex items-center gap-1.5 ${
                  pathname?.startsWith("/premium")
                    ? "bg-[#111111] text-[#FDE047]"
                    : "bg-[#FDE047] text-[#111111]"
                }`}
              >
                <span className="truncate">
                  {lang === "ko" ? "⚡ 3년 패스 ($9.90)" : "⚡ 3-Year Pass ($9.90)"}
                </span>
              </Link>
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
