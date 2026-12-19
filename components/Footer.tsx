"use client";

import Link from "next/link";
import { useApp } from "./AppContext";

export default function Footer() {
  const { lang, t } = useApp();

  const trendingLinks =
    lang === "zh"
      ? [
          { href: "/vs/tsinghua-vs-peking", label: "清华大学 vs 北京大学 双录取" },
          { href: "/vs/harvard-vs-stanford", label: "哈佛大学 vs 斯坦福大学" },
          { href: "/vs/utokyo-vs-kyoto", label: "东京大学 vs 京都大学" },
          { href: "/vs/snu-vs-kaist", label: "首尔大学 vs KAIST" },
        ]
      : lang === "ja"
      ? [
          { href: "/vs/utokyo-vs-kyoto", label: "東京大学 vs 京都大学 W合格" },
          { href: "/vs/waseda-vs-keio", label: "早稲田大学 vs 慶應義塾大学" },
          { href: "/vs/harvard-vs-stanford", label: "ハーバード vs スタンフォード" },
          { href: "/vs/snu-vs-kaist", label: "ソウル大学 vs KAIST" },
        ]
      : lang === "ko"
      ? [
          { href: "/vs/harvard-vs-stanford", label: "Harvard vs Stanford Cross-Admit" },
          { href: "/vs/ucla-vs-uc-berkeley", label: "UCLA vs UC Berkeley Cross-Admit" },
          { href: "/vs/yonsei-vs-korea", label: "연세대 vs 고려대 동시합격" },
          { href: "/vs/snu-vs-kaist", label: "서울대 vs KAIST 동시합격" },
        ]
      : [
          { href: "/vs/harvard-vs-stanford", label: "Harvard vs Stanford Cross-Admit" },
          { href: "/vs/ucla-vs-uc-berkeley", label: "UCLA vs UC Berkeley Cross-Admit" },
          { href: "/vs/utokyo-vs-kyoto", label: "UTokyo vs Kyoto Cross-Admit" },
          { href: "/vs/tsinghua-vs-peking", label: "Tsinghua vs Peking Cross-Admit" },
        ];

  return (
    <div className="mt-12 bg-[#0D131D]">
      <footer className="bg-[#090D14] text-slate-200 border-t border-slate-800/90">
        <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
          <div className="space-y-2.5 md:col-span-2">
            <div className="flex items-center gap-2">
              <span className="bg-[#FDE047] text-[#111111] px-2.5 py-1 text-sm font-black">
                CROSSADMIT
              </span>
              <span className="bg-[#A3E635] text-[#111111] px-2 py-0.5 font-black">
                DATASET
              </span>
            </div>
            <p className="text-stone-300 font-medium leading-relaxed max-w-md">
              {t.footer.desc}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href="https://www.youtube.com/@crossadmit"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#FF0000] hover:bg-red-600 text-white px-2.5 py-1 text-[11px] font-black transition"
              >
                <span>▶ YouTube @crossadmit</span>
              </a>
              <a
                href="https://www.instagram.com/crossadmit"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737] hover:opacity-90 text-white px-2.5 py-1 text-[11px] font-black transition"
              >
                <span>◎ Instagram @crossadmit</span>
              </a>
            </div>
            <p className="text-stone-500">
              © 2026–2027 CrossAdmit. Statistical transparency for university applicants worldwide.
            </p>
            <p className="text-[11px] text-stone-400">
              As an Amazon Associate, CrossAdmit earns from qualifying purchases.
            </p>
          </div>

          <div className="space-y-2">
            <div className="font-black text-[#FDE047] uppercase">{t.footer.platformTitle}</div>
            <ul className="space-y-1.5 text-stone-300 font-semibold">
              <li>
                <Link href="/poll" className="text-[#FDE047] font-black hover:underline">
                  {lang === "ko" ? "🔥 어디갈까요? (복수합격 실시간 투표)" : "🔥 Where Should I Go? (Live Decision Polls)"}
                </Link>
              </li>
              <li><Link href="/" className="hover:text-[#FDE047]">{t.footer.linkVs}</Link></li>
              <li><Link href="/rankings" className="hover:text-[#FDE047]">{t.footer.linkRankings}</Link></li>
              <li><Link href="/tier" className="hover:text-[#FDE047]">{lang === "ko" ? "승률(%) 구간표 · 16강 월드컵" : "Rate % Bands & World Cup"}</Link></li>
              <li><Link href="/raw" className="hover:text-[#FDE047]">{t.footer.linkRaw}</Link></li>
              <li><Link href="/map" className="hover:text-[#FDE047]">{t.nav.map}</Link></li>
              <li><Link href="/lounge" className="hover:text-[#FDE047]">{t.nav.lounge}</Link></li>
              <li><Link href="/study-in-korea" className="hover:text-[#FDE047]">Study in Korea</Link></li>
              <li>
                <Link href="/store" className="text-[#FDE047] font-black hover:underline">
                  {lang === "ko"
                    ? "🛍️ 합격자 캠퍼스 스토어 (Amazon 굿즈·기숙사)"
                    : lang === "zh"
                    ? "🛍️ 录取生校园商店 (Amazon 周边·宿舍)"
                    : lang === "ja"
                    ? "🛍️ 合格者キャンパスストア (Amazon グッズ)"
                    : "🛍️ Admit & Campus Store (Amazon Merch & Dorm)"}
                </Link>
              </li>
              <li>
                <Link href="/guides" className="text-[#A3E635] font-black hover:underline">
                  {lang === "ko"
                    ? "📚 가이드 · 유학 비용 계산기 · PDF 자료실"
                    : lang === "zh"
                    ? "📚 韩国留学攻略 · 费用计算器 · 免费PDF"
                    : lang === "ja"
                    ? "📚 韓国留学ガイド · 費用計算機 · 無料PDF"
                    : lang === "vi"
                    ? "📚 Cẩm nang Du học Hàn · Tính chi phí · PDF Miễn phí"
                    : "📚 Guides · Cost Calculator · Free PDF Library"}
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <div className="font-black text-[#A3E635] uppercase">{t.footer.trendingTitle}</div>
            <ul className="space-y-1.5 text-stone-300 font-semibold">
              {trendingLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="hover:text-[#A3E635]">{item.label}</Link>
                </li>
              ))}
              <li><Link href="/en" className="hover:text-[#A3E635]">{t.footer.linkGlobalEn}</Link></li>
              <li>
                <Link href="/premium" className="text-[#A3E635] font-black hover:underline">
                  {lang === "ko" ? "⚡ CrossAdmit 3년 패스 ($9.90 · 전체 83,577건 열람)" : "⚡ CrossAdmit 3-Year Pass ($9.90 · Full Dataset Unlock)"}
                </Link>
              </li>
              <li>
                <Link href="/partners" className="text-[#FDE047] font-black hover:underline">
                  {lang === "ko" ? "💼 광고 · 파트너 입점 문의 (PDF 단가표)" : "💼 Advertising & Partners (Media Kit PDF)"}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
