"use client";

import { useEffect, useState } from "react";
import { useApp } from "./AppContext";
import { isSupportedLang } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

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
