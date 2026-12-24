"use client";

import { useState } from "react";
import Link from "next/link";
import { useApp } from "@/components/AppContext";
import { getUi12 } from "@/lib/locales12";

export default function LoginPage() {
  const { lang } = useApp();
  const ui = getUi12(lang);
  const [isSignIn, setIsSignIn] = useState(true);

  return (
    <main className="min-h-screen bg-[#FAFAF9] flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-md space-y-4">
        <div className="nb-box bg-white p-7 sm:p-8 space-y-6">
          <div className="flex space-x-4 border-b border-stone-200">
            <button
              type="button"
              onClick={() => setIsSignIn(true)}
              className={`flex-1 py-2.5 text-center border-b-2 text-sm font-black transition-colors cursor-pointer ${
                isSignIn
                  ? "border-[#18181B] text-[#111111]"
                  : "border-transparent text-stone-400 hover:text-stone-700"
              }`}
            >
              {ui.register.loginTab}
            </button>
            <button
              type="button"
              onClick={() => setIsSignIn(false)}
              className={`flex-1 py-2.5 text-center border-b-2 text-sm font-black transition-colors cursor-pointer ${
                !isSignIn
                  ? "border-[#18181B] text-[#111111]"
                  : "border-transparent text-stone-400 hover:text-stone-700"
              }`}
            >
              {ui.register.signupTab}
            </button>
          </div>

          <div className="rounded-xl bg-[#FEF9C3] border border-[#18181B] px-3.5 py-2.5 text-xs font-bold text-[#111111]">
            {ui.register.noLoginNeededNote}
          </div>

          {isSignIn ? (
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
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" />
                  <span className="font-bold text-stone-600">{ui.register.keepSignedIn}</span>
                </label>
                <Link href="/verify" className="font-black text-stone-700 hover:underline">
                  {ui.register.forgotPassword}
                </Link>
              </div>
              <button
                type="button"
                className="nb-btn w-full bg-[#18181B] text-[#FDE047] py-3 text-sm font-black cursor-pointer"
              >
                {ui.register.loginBtn}
              </button>
              <div className="text-center text-xs font-bold text-stone-400">
                {ui.common.or}
              </div>
              <Link
                href="/verify"
                className="block w-full text-center rounded-xl border-2 border-stone-300 hover:border-[#18181B] text-stone-800 py-2.5 text-xs font-black transition"
              >
                {ui.register.verifyTitle}
              </Link>
            </div>
          ) : (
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
              <button
                type="button"
                className="nb-btn w-full bg-[#18181B] text-[#FDE047] py-3 text-sm font-black cursor-pointer"
              >
                {ui.register.signupBtn}
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
