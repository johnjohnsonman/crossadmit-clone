"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "ca_theme_v1";

export default function ThemeToggleButton() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const initial: "dark" | "light" = saved === "light" ? "light" : "dark";
      setTheme(initial);
      document.body.classList.toggle("ca-dark", initial === "dark");
      document.body.classList.toggle("ca-light", initial === "light");
      document.documentElement.style.colorScheme = initial;
    } catch {
      // default dark
    }
  }, []);

  const toggle = () => {
    const next: "dark" | "light" = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.body.classList.toggle("ca-dark", next === "dark");
    document.body.classList.toggle("ca-light", next === "light");
    document.documentElement.style.colorScheme = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
      title={theme === "dark" ? "라이트 모드 (Light)" : "다크 모드 (Dark)"}
      className={`ca-theme-toggle inline-flex items-center justify-center rounded-xl border w-8 h-8 sm:w-9 sm:h-9 cursor-pointer transition shrink-0 ${
        theme === "dark"
          ? "bg-[#17202E] border-slate-700 text-[#FDE047] hover:border-slate-500"
          : "bg-white border-stone-300 text-stone-800 hover:border-stone-500"
      }`}
    >
      {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}
