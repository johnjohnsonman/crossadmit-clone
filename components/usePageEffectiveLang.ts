"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useApp } from "./AppContext";
import { isSupportedLang } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

const JP_SLUGS = new Set([
  "utokyo", "kyoto", "waseda", "keio", "osaka", "tohoku", "nagoya", "kyushu",
  "hokkaido", "hitotsubashi", "science-tokyo", "titech", "meiji", "aoyama",
  "rikkyo", "chuo", "hosei", "doshisha", "ritsumeikan", "kwansei", "kansai",
  "sophia", "tsukuba", "kobe", "ynu", "chiba", "hiroshima", "okayama", "icu",
]);

const ZH_SLUGS = new Set([
  "tsinghua", "peking", "fudan", "sjtu", "zju", "ustc", "nju", "ruc", "whu",
  "sysu", "hit", "xjtu", "bnu", "nankai", "tongji", "beihang", "scu", "hust",
]);

const KR_SLUGS = new Set([
  "snu", "yonsei", "korea", "kaist", "postech", "skku", "hanyang", "sogang",
  "cau", "khu", "hufs", "uos", "ewha", "konkuk", "dongguk", "hongik", "sookmyung",
  "kookmin", "ssu", "sejong", "dankook", "ajou", "inha", "gist", "dgist", "unist",
  "pnu", "knu", "jnu", "cnu-daejeon", "jbnu", "cbnu", "gnu", "kangwon", "jejunu",
  "med", "dent", "pharm", "oriental", "vet", "karts", "seoularts", "dima",
  "ulsan-med", "catholic-med", "hallym", "sch", "inje", "handong", "koreatech",
]);

/**
 * Pure pathname-based SSR language inference so shared shell components
 * (Navbar, Footer, VsDebateComments, Affiliate/Amazon shelves) render 100%
 * native English/Japanese/Chinese during SSR on non-Korean routes.
 */
export function inferRouteSsrLang(pathname: string | null | undefined): Lang | undefined {
  if (!pathname) return undefined;
  const p = pathname.toLowerCase();
  if (p === "/en" || p.startsWith("/en/")) return "en";
  if (p.startsWith("/vs/") || p.startsWith("/univ/") || p.startsWith("/rankings/")) {
    const rest = p.replace(/^\/(vs|univ|rankings)\//, "").split("/")[0] || "";
    const parts = rest.includes("-vs-") ? rest.split("-vs-") : [rest];
    if (rest.startsWith("korea-") || rest.startsWith("kr-") || parts.some((s) => KR_SLUGS.has(s))) {
      return "ko";
    }
    if (rest.startsWith("japan-") || parts.some((s) => JP_SLUGS.has(s))) {
      return "ja";
    }
    if (rest.startsWith("china-") || parts.some((s) => ZH_SLUGS.has(s))) {
      return "zh";
    }
    return "en";
  }
  return undefined;
}

/**
 * Returns `ssrLang` during SSR and initial bot hydration so Googlebot US/JP/KR
 * receives 100% native-language HTML with zero Korean UI leakage.
 * On human browsers, if the visitor explicitly chose a language in localStorage
 * or toggles the language dropdown, switches seamlessly to their chosen language.
 */
export function usePageEffectiveLang(ssrLang?: Lang): Lang {
  const { lang, langChangeNonce } = useApp();
  const [preferAppLang, setPreferAppLang] = useState(false);

  useEffect(() => {
    if (!ssrLang) {
      setPreferAppLang(true);
      return;
    }
    try {
      const urlLang = new URLSearchParams(window.location.search).get("lang");
      const saved = window.localStorage.getItem("crossadmit_lang");
      if (isSupportedLang(urlLang) || isSupportedLang(saved) || langChangeNonce > 0) {
        setPreferAppLang(true);
      } else {
        document.documentElement.lang = ssrLang;
      }
    } catch {
      // ignore storage errors
    }
  }, [ssrLang, langChangeNonce]);

  if (!ssrLang) return lang;
  if (langChangeNonce > 0 || preferAppLang) return lang;
  return ssrLang;
}

export function useRouteLang(): Lang {
  const pathname = usePathname();
  return usePageEffectiveLang(inferRouteSsrLang(pathname));
}
