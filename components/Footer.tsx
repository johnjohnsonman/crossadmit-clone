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
              전 세계 48개국 410개 주요 대학(한국 72개교 포함)의 복수합격 선택 통계, 실측 합격 데이터셋, 세계 대학 지도 및 캠퍼스 라운지 아카이브입니다.
            </p>
            <p className="text-stone-500">
              © 2026–2027 CrossAdmit. Statistical transparency for university applicants worldwide.
            </p>
          </div>

          <div className="space-y-2">
            <div className="font-black text-[#FDE047] uppercase">Platform</div>
            <ul className="space-y-1.5 text-stone-300 font-semibold">
              <li><Link href="/" className="hover:text-[#FDE047]">대학 비교 (VS)</Link></li>
              <li><Link href="/admissions" className="hover:text-[#FDE047]">합격 데이터셋 (Raw Data)</Link></li>
              <li><Link href="/map" className="hover:text-[#FDE047]">{t.nav.map}</Link></li>
              <li><Link href="/lounge" className="hover:text-[#FDE047]">{t.nav.lounge}</Link></li>
              <li><Link href="/study-in-korea" className="hover:text-[#FDE047]">Study in Korea (72 KR Unis)</Link></li>
            </ul>
          </div>

          <div className="space-y-2">
            <div className="font-black text-[#A3E635] uppercase">Contribute</div>
            <ul className="space-y-1.5 text-stone-300 font-semibold">
              <li><Link href="/crossadmit/register" className="hover:text-[#A3E635]">{t.nav.register}</Link></li>
              <li><Link href="/verify" className="hover:text-[#A3E635]">학교 이메일(.ac.kr / .edu) 인증</Link></li>
              <li><Link href="/card" className="hover:text-[#A3E635]">{t.nav.card}</Link></li>
              <li><Link href="/univ/snu" className="hover:text-[#A3E635]">서울대학교 라운지</Link></li>
              <li><Link href="/univ/stanford" className="hover:text-[#A3E635]">Stanford Lounge</Link></li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
