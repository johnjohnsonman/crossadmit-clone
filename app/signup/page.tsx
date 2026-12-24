"use client";

import Link from "next/link";
import { useApp } from "@/components/AppContext";
import { getUi12 } from "@/lib/locales12";

export default function SignupPage() {
  const { lang } = useApp();
  const ui = getUi12(lang);

  return (
    <main className="min-h-screen bg-[#FAFAF9] flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-md">
        <div className="nb-box bg-white p-7 sm:p-8 space-y-5">
          <h1 className="text-2xl font-black text-[#111111] text-center">
            {ui.register.signupTab}
          </h1>

          <div className="rounded-xl bg-[#FEF9C3] border border-[#18181B] px-3.5 py-2.5 text-xs font-bold text-[#111111]">
            {ui.register.noLoginNeededNote}
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-black text-stone-700 mb-1.5">
                {ui.register.emailLabel}
              </label>
              <input
                type="email"
                className="w-full px-3.5 py-2.5 border-2 border-stone-300 focus:border-[#18181B] rounded-xl text-sm font-semibold outline-none"
                placeholder="you@university.edu"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-stone-700 mb-1.5">
                {ui.register.passwordLabel}
              </label>
              <input
                type="password"
                className="w-full px-3.5 py-2.5 border-2 border-stone-300 focus:border-[#18181B] rounded-xl text-sm font-semibold outline-none"
                placeholder="••••••••"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-stone-700 mb-1.5">
                {ui.register.confirmPasswordLabel}
              </label>
              <input
                type="password"
                className="w-full px-3.5 py-2.5 border-2 border-stone-300 focus:border-[#18181B] rounded-xl text-sm font-semibold outline-none"
                placeholder="••••••••"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" />
              <span className="text-xs font-bold text-stone-600">
                {ui.register.agreeTerms}
              </span>
            </label>
            <button
              type="button"
              className="nb-btn w-full bg-[#18181B] text-[#FDE047] py-3 text-sm font-black cursor-pointer"
            >
              {ui.register.signupBtn}
            </button>
            <div className="text-center">
              <Link href="/login" className="text-xs font-black text-stone-600 hover:text-[#111111] hover:underline">
                {ui.register.alreadyAccount}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
