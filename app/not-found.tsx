"use client";

import Link from "next/link";
import { useApp } from "@/components/AppContext";

export default function NotFound() {
  const { t } = useApp();
  return (
    <main className="max-w-3xl mx-auto px-4 py-16 text-center space-y-6">
      <div className="nb-box bg-white p-8 sm:p-10 space-y-5">
        <div className="inline-flex items-center gap-2 rounded-md bg-[#FDE047] border-2 border-[#111111] px-3 py-1 text-xs font-black text-[#111111]">
          CROSSADMIT GLOBAL DB · 120 COUNTRIES · 1,037 UNIVERSITIES
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-[#111111]">
          {t.common.notFoundTitle}
        </h1>
        <p className="text-sm sm:text-base text-stone-600 font-medium leading-relaxed">
          {t.common.notFoundDesc}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="nb-btn bg-[#111111] text-[#FDE047] px-5 py-2.5 text-sm font-black"
          >
            🏠 {t.nav.home}
          </Link>
          <Link
            href="/rankings"
            className="nb-btn bg-[#FDE047] text-[#111111] px-5 py-2.5 text-sm font-black"
          >
            🏆 {t.nav.rankings}
          </Link>
          <Link
            href="/raw"
            className="nb-btn bg-white text-[#111111] px-5 py-2.5 text-sm font-black"
          >
            📊 {t.nav.raw}
          </Link>
          <Link
            href="/lounge"
            className="nb-btn bg-white text-[#111111] px-5 py-2.5 text-sm font-black"
          >
            🏛️ {t.nav.lounge}
          </Link>
        </div>
      </div>
    </main>
  );
}
