"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "./AppContext";
import LiveDecisionTicker from "./LiveDecisionTicker";

export default function Footer() {
  const { t } = useApp();
  const pathname = usePathname();
  const showBottomTicker = pathname !== "/admissions";

  return (
    <div className="mt-16">
      {/* Global Bottom Reverse-Direction Ticker */}
      {showBottomTicker && <LiveDecisionTicker variant="bottom" />}

      <footer className="bg-[#111111] text-white border-t-[3px] border-[#111111]">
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
              전 세계 120개국 806개 주요 대학(한국 81개교 포함)의 복수합격 선택 통계, 실측 합격 데이터셋, 세계 대학 지도 및 캠퍼스 라운지 아카이브입니다.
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
          </div>

          <div className="space-y-2">
            <div className="font-black text-[#FDE047] uppercase">Platform</div>
            <ul className="space-y-1.5 text-stone-300 font-semibold">
              <li><Link href="/" className="hover:text-[#FDE047]">대학 비교 (VS)</Link></li>
              <li><Link href="/rankings" className="hover:text-[#FDE047]">글로벌 Cross-Admit 랭킹</Link></li>
              <li><Link href="/raw" className="hover:text-[#FDE047]">실제 합격 데이터셋 (Raw DB)</Link></li>
              <li><Link href="/tier" className="hover:text-[#FDE047]">티어표 · 16강 월드컵 · 숏폼 카드</Link></li>
              <li><Link href="/map" className="hover:text-[#FDE047]">{t.nav.map}</Link></li>
              <li><Link href="/lounge" className="hover:text-[#FDE047]">{t.nav.lounge}</Link></li>
            </ul>
          </div>

          <div className="space-y-2">
            <div className="font-black text-[#A3E635] uppercase">Trending & Global</div>
            <ul className="space-y-1.5 text-stone-300 font-semibold">
              <li><Link href="/vs/harvard-vs-stanford" className="hover:text-[#A3E635]">Harvard vs Stanford Cross-Admit</Link></li>
              <li><Link href="/vs/ucla-vs-uc-berkeley" className="hover:text-[#A3E635]">UCLA vs UC Berkeley Cross-Admit</Link></li>
              <li><Link href="/vs/yonsei-vs-korea" className="hover:text-[#A3E635]">연세대 vs 고려대 동시합격</Link></li>
              <li><Link href="/vs/snu-vs-kaist" className="hover:text-[#A3E635]">서울대 vs KAIST 동시합격</Link></li>
              <li><Link href="/en" className="hover:text-[#A3E635]">English Global Home (/en)</Link></li>
              <li><Link href="/crossadmit/register" className="hover:text-[#A3E635]">{t.nav.register}</Link></li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
