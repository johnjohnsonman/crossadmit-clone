"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import type { Lang } from "@/lib/types";
import { I18N, isSupportedLang, getDefaultRegionForLang, type UIStrings } from "@/lib/i18n";

export interface VerifiedUniversitySession {
  slug: string | null;
  name: string;
  shortName: string;
  domain: string;
  token: string;
  verifiedAt: string;
}

interface AppContextValue {
  lang: Lang;
  langChangeNonce: number;
  setLang: (lang: Lang) => void;
  verifiedOnly: boolean;
  setVerifiedOnly: (v: boolean) => void;
  toggleVerifiedOnly: () => void;
  verifiedUniversity: VerifiedUniversitySession | null;
  setVerifiedUniversity: (session: VerifiedUniversitySession) => void;
  clearVerifiedUniversity: () => void;
  t: UIStrings;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  initialLang = "ko",
}: {
  children: React.ReactNode;
  initialLang?: Lang;
}) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [langChangeNonce, setLangChangeNonce] = useState<number>(0);
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);
  const [verifiedUniversity, setVerifiedUniversityState] =
    useState<VerifiedUniversitySession | null>(null);

  useEffect(() => {
    try {
      const urlLang = new URLSearchParams(window.location.search).get("lang");
      const isEnRoute =
        window.location.pathname === "/en" || window.location.pathname.startsWith("/en/");
      if (isSupportedLang(urlLang)) {
        setLangState(urlLang);
        window.localStorage.setItem("crossadmit_lang", urlLang);
        window.localStorage.setItem("crossadmit_home_region_v2", getDefaultRegionForLang(urlLang));
        document.documentElement.lang = urlLang;
      } else {
        const saved = window.localStorage.getItem("crossadmit_lang");
        if (isSupportedLang(saved)) {
          setLangState(saved);
          document.documentElement.lang = saved;
        } else if (isEnRoute) {
          setLangState("en");
          document.documentElement.lang = "en";
        } else if (typeof navigator !== "undefined") {
          const browserLangs = [
            ...(Array.isArray(navigator.languages) ? navigator.languages : []),
            navigator.language,
          ].filter(Boolean);
          let detected: Lang | null = null;
          for (const raw of browserLangs) {
            const base = String(raw).toLowerCase().split("-")[0];
            if (isSupportedLang(base)) {
              detected = base;
              break;
            }
            if (base === "ms") {
              detected = "id";
              break;
            }
          }
          const resolved: Lang = detected || "en";
          setLangState(resolved);
          document.documentElement.lang = resolved;
        }
      }
      const savedVerify = window.localStorage.getItem("crossadmit_verified_uni");
      if (savedVerify) {
        const parsed = JSON.parse(savedVerify) as VerifiedUniversitySession;
        if (parsed && parsed.domain && parsed.token) {
          setVerifiedUniversityState(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [initialLang]);

  const setLang = (next: Lang) => {
    setLangState(next);
    setLangChangeNonce((n) => n + 1);
    try {
      const nextReg = getDefaultRegionForLang(next);
      window.localStorage.setItem("crossadmit_lang", next);
      window.localStorage.setItem("crossadmit_home_region_v2", nextReg);
      document.documentElement.lang = next;
      // Keep URL query params consistent so refreshing never reverts to the previous ?lang= or ?region=
      const url = new URL(window.location.href);
      let urlChanged = false;
      if (url.searchParams.has("lang")) {
        url.searchParams.set("lang", next);
        urlChanged = true;
      }
      if (url.searchParams.has("region")) {
        url.searchParams.set("region", nextReg);
        urlChanged = true;
      }
      if (urlChanged) {
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      // ignore
    }
  };

  const setVerifiedUniversity = (session: VerifiedUniversitySession) => {
    setVerifiedUniversityState(session);
    try {
      window.localStorage.setItem("crossadmit_verified_uni", JSON.stringify(session));
    } catch {
      // ignore
    }
  };

  const clearVerifiedUniversity = () => {
    setVerifiedUniversityState(null);
    try {
      window.localStorage.removeItem("crossadmit_verified_uni");
    } catch {
      // ignore
    }
  };

  const toggleVerifiedOnly = () => setVerifiedOnly((v) => !v);

  return (
    <AppContext.Provider
      value={{
        lang,
        langChangeNonce,
        setLang,
        verifiedOnly,
        setVerifiedOnly,
        toggleVerifiedOnly,
        verifiedUniversity,
        setVerifiedUniversity,
        clearVerifiedUniversity,
        t: I18N[lang],
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    return {
      lang: "ko" as Lang,
      langChangeNonce: 0,
      setLang: () => {},
      verifiedOnly: false,
      setVerifiedOnly: () => {},
      toggleVerifiedOnly: () => {},
      verifiedUniversity: null,
      setVerifiedUniversity: () => {},
      clearVerifiedUniversity: () => {},
      t: I18N.ko,
    };
  }
  return ctx;
}
