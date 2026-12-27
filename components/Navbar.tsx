"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Menu,
  X,
  Map,
  Building2,
  MessageSquare,
  BarChart3,
  FilePlus2,
  Database,
  ShieldCheck,
  Award,
  Target,
  Flame,
  ShoppingBag,
  BookOpen,
  Coffee,
} from "lucide-react";
import { useApp } from "./AppContext";
import { useRouteLang } from "./usePageEffectiveLang";
import { I18N } from "@/lib/i18n";
import { pickLang } from "@/lib/siteTranslations";
import LanguageDropdown from "./LanguageDropdown";
import ThemeToggleButton from "./ThemeToggleButton";
import VisitorCounterPill from "./VisitorCounterPill";

export default function Navbar() {
  const pathname = usePathname();
  const { verifiedUniversity } = useApp();
  const lang = useRouteLang();
  const t = I18N[lang];
  const [mobileOpen, setMobileOpen] = useState(false);

  // Streamlined core top-level navigation items — VS #1, Community #2 (localized across all 12 languages)
  const navItems = [
    {
      href: "/vs",
      label: t.nav.home,
      compactLabel: pickLang(lang, {
        ko: "VS 비교",
        en: "VS",
        zh: "高校对比",
        ja: "大学比較",
        es: "VS",
        fr: "VS",
        de: "VS",
        pt: "VS",
        vi: "So sánh",
        id: "VS",
        th: "เทียบ VS",
        hi: "VS",
      }),
      icon: BarChart3,
      match: (p: string) => p === "/vs" || p.startsWith("/vs/") || p.startsWith("/crossadmit"),
    },
    {
      href: "/lounge",
      label: pickLang(lang, {
        ko: "커뮤니티",
        en: "Community",
        zh: "社区",
        ja: "コミュニティ",
        es: "Comunidad",
        fr: "Communauté",
        de: "Community",
        pt: "Comunidade",
        vi: "Cộng đồng",
        id: "Komunitas",
        th: "ชุมชน",
        hi: "कम्युनिटी",
      }),
      compactLabel: pickLang(lang, {
        ko: "커뮤니티",
        en: "Community",
        zh: "社区",
        ja: "掲示板",
        es: "Foro",
        fr: "Forum",
        de: "Forum",
        pt: "Fórum",
        vi: "Diễn đàn",
        id: "Forum",
        th: "บอร์ด",
        hi: "फ़ोरम",
      }),
      icon: MessageSquare,
      match: (p: string) =>
        p.startsWith("/lounge") ||
        p.startsWith("/univ") ||
        p.startsWith("/forum") ||
        p.startsWith("/study-in-korea"),
    },
    {
      href: "/connect",
      label: pickLang(lang, {
        ko: "커넥팅",
        en: "Connect",
        zh: "学长连线",
        ja: "先輩相談",
        es: "Conectar",
        fr: "Mentors",
        de: "Mentoren",
        pt: "Conectar",
        vi: "Kết nối",
        id: "Mentor",
        th: "รุ่นพี่ 1:1",
        hi: "कनेक्ट",
      }),
      compactLabel: pickLang(lang, {
        ko: "커넥팅",
        en: "Connect",
        zh: "连线",
        ja: "先輩",
        es: "Connect",
        fr: "Mentors",
        de: "Mentors",
        pt: "Connect",
        vi: "Kết nối",
        id: "Mentor",
        th: "รุ่นพี่",
        hi: "कनेक्ट",
      }),
      icon: Coffee,
      match: (p: string) => p.startsWith("/connect") || p.startsWith("/mentors"),
    },
    {
      href: "/raw",
      label: lang === "ko" ? "합격 DB" : t.nav.raw,
      compactLabel: pickLang(lang, {
        ko: "합격 DB",
        en: "Raw DB",
        zh: "原始库",
        ja: "合格DB",
        es: "Datos",
        fr: "Base",
        de: "Daten",
        pt: "Dados",
        vi: "Dữ liệu",
        id: "Data",
        th: "ฐานข้อมูล",
        hi: "डेटाबेस",
      }),
      icon: Database,
      match: (p: string) => p.startsWith("/raw") || p.startsWith("/admissions"),
    },
    {
      href: "/poll",
      label: pickLang(lang, {
        ko: "어디갈까요?",
        en: "Polls",
        zh: "选校投票",
        ja: "どっち行く?",
        es: "Encuestas",
        fr: "Sondages",
        de: "Umfragen",
        pt: "Enquetes",
        vi: "Bình chọn",
        id: "Polling",
        th: "โพลเลือกมหาลัย",
        hi: "पोल",
      }),
      compactLabel: pickLang(lang, {
        ko: "어디갈까요?",
        en: "Polls",
        zh: "投票",
        ja: "投票",
        es: "Polls",
        fr: "Votes",
        de: "Polls",
        pt: "Polls",
        vi: "Vote",
        id: "Poll",
        th: "โพล",
        hi: "पोल",
      }),
      icon: Flame,
      match: (p: string) => p.startsWith("/poll"),
    },
    {
      href: "/rankings",
      label: t.nav.rankings,
      compactLabel: pickLang(lang, {
        ko: "랭킹",
        en: "Rankings",
        zh: "榜单",
        ja: "順位",
        es: "Ranking",
        fr: "Classement",
        de: "Ranking",
        pt: "Ranking",
        vi: "Xếp hạng",
        id: "Peringkat",
        th: "อันดับ",
        hi: "रैंकिंग",
      }),
      icon: Award,
      match: (p: string) => p.startsWith("/rankings") || p.startsWith("/tier"),
    },
    {
      href: "/map",
      label: pickLang(lang, {
        ko: "대학 지도",
        en: "World Map",
        zh: "大学地图",
        ja: "大学マップ",
        es: "Mapa",
        fr: "Carte",
        de: "Karte",
        pt: "Mapa",
        vi: "Bản đồ",
        id: "Peta",
        th: "แผนที่",
        hi: "मैप",
      }),
      compactLabel: pickLang(lang, {
        ko: "지도",
        en: "Map",
        zh: "地图",
        ja: "地図",
        es: "Mapa",
        fr: "Carte",
        de: "Karte",
        pt: "Mapa",
        vi: "Bản đồ",
        id: "Peta",
        th: "แผนที่",
        hi: "मैप",
      }),
      icon: Map,
      match: (p: string) => p.startsWith("/map"),
    },
    {
      href: "/store",
      label: pickLang(lang, {
        ko: "스토어",
        en: "Store",
        zh: "商店",
        ja: "ストア",
        es: "Tienda",
        fr: "Boutique",
        de: "Shop",
        pt: "Loja",
        vi: "Cửa hàng",
        id: "Toko",
        th: "ร้านค้า",
        hi: "स्टोर",
      }),
      compactLabel: pickLang(lang, {
        ko: "스토어",
        en: "Store",
        zh: "商店",
        ja: "ストア",
        es: "Tienda",
        fr: "Shop",
        de: "Shop",
        pt: "Loja",
        vi: "Shop",
        id: "Toko",
        th: "ร้าน",
        hi: "स्टोर",
      }),
      icon: ShoppingBag,
      match: (p: string) => p.startsWith("/store"),
    },
  ];

  return (
    <div className="sticky top-0 z-50">
      {/* Polymarket Dark Slate Unified Production Header */}
      <header className="bg-[#111826]/95 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-[1540px] mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
          {/* Brand Logo + Compact Live Visitor Counter */}
          <div className="flex items-center gap-2 shrink-0">
            <Link href="/" className="flex items-center gap-2 shrink-0 group">
              <span className="bg-[#FDE047] text-[#111111] rounded-lg px-2.5 py-1.5 text-sm sm:text-base font-black tracking-tight shadow-sm">
                CROSSADMIT
              </span>
            </Link>
            <VisitorCounterPill />
          </div>

          {/* Desktop Navigation (Core Tabs — VS #1, Community #2, Connect #3) */}
          <nav className="hidden xl:flex flex-1 items-center justify-center gap-0.5 2xl:gap-1 min-w-0 overflow-hidden px-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname || "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-xl px-2 2xl:px-2.5 py-1.5 text-xs 2xl:text-[13px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition border ${
                    active
                      ? "bg-[#1E293B] text-[#FDE047] border-slate-600 font-black shadow-sm"
                      : "text-slate-300 border-transparent hover:bg-slate-800/80 hover:text-white"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="2xl:hidden">{item.compactLabel}</span>
                  <span className="hidden 2xl:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Pass CTA + Submit + Theme + Language + Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {verifiedUniversity && (
              <Link
                href="/verify"
                className="hidden 2xl:inline-flex rounded-lg border border-[#A3E635] bg-[#A3E635] text-[#111111] px-2 py-1 text-[11px] font-black items-center gap-1"
                title={`${verifiedUniversity.name} (@${verifiedUniversity.domain})`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{verifiedUniversity.shortName}</span>
              </Link>
            )}

            <Link
              href="/premium"
              className="hidden md:inline-flex rounded-xl border border-[#FDE047] bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] px-2.5 py-1.5 text-xs font-black items-center gap-1 whitespace-nowrap shadow-sm transition"
              title={pickLang(lang, {
                ko: "CrossAdmit 3년 무제한 패스 ($9.90)",
                en: "CrossAdmit 3-Year All-Access Pass ($9.90)",
                ja: "CrossAdmit 3年間パス ($9.90)",
                zh: "CrossAdmit 3年无限通行证 ($9.90)",
                es: "Pase 3 años CrossAdmit ($9.90)",
                fr: "Pass 3 ans CrossAdmit ($9.90)",
                de: "CrossAdmit 3-Jahres-Pass ($9.90)",
                pt: "Passe 3 Anos CrossAdmit ($9.90)",
              })}
            >
              <span>
                ⚡{" "}
                {pickLang(lang, {
                  ko: "3년 패스",
                  en: "Pass $9.90",
                  ja: "3年パス",
                  zh: "3年通行证",
                  es: "Pase $9.90",
                  fr: "Pass $9.90",
                  de: "Pass $9.90",
                  pt: "Passe $9.90",
                  vi: "Gói 3 năm",
                  id: "Pass $9.90",
                  th: "แพ็ก 3 ปี",
                  hi: "पास $9.90",
                })}
              </span>
            </Link>

            <Link
              href="/crossadmit/register"
              className="hidden md:inline-flex rounded-xl border border-[#A3E635] bg-[#A3E635] hover:bg-[#bef264] text-[#111111] px-2.5 py-1.5 text-xs font-black items-center gap-1 whitespace-nowrap shadow-sm transition"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>{t.nav.registerShort}</span>
            </Link>

            <ThemeToggleButton />
            <LanguageDropdown />

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="xl:hidden rounded-xl border border-slate-700 bg-[#17202E] text-slate-200 hover:border-slate-500 p-1.5 cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Always-Visible Mobile/Tablet 1-Tap Quick Nav Bar (< 1280px) */}
        <nav
          aria-label="Mobile quick navigation"
          className="xl:hidden border-t border-slate-800 bg-[#0D131D] px-2 py-1.5"
        >
          <div className="grid grid-cols-5 gap-1">
            {[
              {
                href: "/vs",
                label: navItems[0].compactLabel,
                icon: BarChart3,
                active: pathname === "/" || pathname === "/vs" || pathname?.startsWith("/vs/"),
              },
              {
                href: "/lounge",
                label: navItems[1].compactLabel,
                icon: MessageSquare,
                active: Boolean(
                  pathname?.startsWith("/lounge") ||
                    pathname?.startsWith("/univ") ||
                    pathname?.startsWith("/study-in-korea")
                ),
              },
              {
                href: "/connect",
                label: navItems[2].compactLabel,
                icon: Coffee,
                active: Boolean(pathname?.startsWith("/connect")),
              },
              {
                href: "/raw",
                label: navItems[3].compactLabel,
                icon: Database,
                active: Boolean(pathname?.startsWith("/raw") || pathname?.startsWith("/admissions")),
              },
              {
                href: "/map",
                label: navItems[6].compactLabel,
                icon: Map,
                active: Boolean(pathname?.startsWith("/map")),
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-black transition ${
                    item.active
                      ? "bg-[#1E293B] text-[#FDE047] border border-slate-600"
                      : "bg-[#151D2B] border border-slate-800 text-slate-300"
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
          <div className="xl:hidden border-t border-slate-800 bg-[#111826] px-4 py-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.match(pathname || "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`rounded-xl border px-3 py-2 text-xs font-black flex items-center gap-1.5 ${
                      active
                        ? "bg-[#1E293B] text-[#FDE047] border-slate-600"
                        : "bg-[#17202E] text-slate-200 border-slate-700"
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
                className="rounded-xl border border-slate-700 bg-[#17202E] text-slate-200 px-3 py-2 text-xs font-black flex items-center gap-1.5"
              >
                <Target className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {pickLang(lang, {
                    ko: "스펙 매칭",
                    en: "Spec Match",
                    ja: "スペック診断",
                    zh: "背景匹配",
                    es: "Simulador",
                    fr: "Simulateur",
                    de: "Profil-Match",
                    pt: "Simulador",
                    vi: "So khớp hồ sơ",
                    id: "Cek Peluang",
                    th: "เทียบโปรไฟล์",
                    hi: "प्रोफ़ाइल मैच",
                  })}
                </span>
              </Link>
              <Link
                href="/guides"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl border border-slate-700 bg-[#17202E] text-slate-200 px-3 py-2 text-xs font-black flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {pickLang(lang, {
                    ko: "가이드·유학",
                    en: "Guides",
                    ja: "留学ガイド",
                    zh: "留学指南",
                    es: "Guías",
                    fr: "Guides",
                    de: "Ratgeber",
                    pt: "Guias",
                    vi: "Cẩm nang",
                    id: "Panduan",
                    th: "คู่มือ",
                    hi: "गाइड",
                  })}
                </span>
              </Link>
              <Link
                href="/premium"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl border border-[#FDE047] bg-[#FDE047] text-[#111111] px-3 py-2 text-xs font-black flex items-center gap-1.5"
              >
                <span className="truncate">
                  {pickLang(lang, {
                    ko: "⚡ 3년 패스 ($9.90)",
                    en: "⚡ 3-Year Pass ($9.90)",
                    ja: "⚡ 3年パス ($9.90)",
                    zh: "⚡ 3年通行证 ($9.90)",
                    es: "⚡ Pase 3 años ($9.90)",
                    fr: "⚡ Pass 3 ans ($9.90)",
                    de: "⚡ 3-Jahres-Pass ($9.90)",
                    pt: "⚡ Passe 3 Anos ($9.90)",
                    vi: "⚡ Gói 3 năm ($9.90)",
                    id: "⚡ Pass 3 Tahun ($9.90)",
                    th: "⚡ แพ็ก 3 ปี ($9.90)",
                    hi: "⚡ 3-वर्ष पास ($9.90)",
                  })}
                </span>
              </Link>
            </div>
            <div className="flex gap-2 pt-1">
              <Link
                href="/crossadmit/register"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl bg-[#A3E635] text-[#111111] flex-1 py-2 text-xs font-black text-center"
              >
                {t.nav.registerMobile}
              </Link>
              <Link
                href="/verify"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl border border-slate-700 bg-[#17202E] text-slate-200 px-3 py-2 text-xs font-black"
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
