import type { Metadata } from "next";
import CrossAdmitHomeClient from "@/components/CrossAdmitHomeClient";
import { buildHomeSsrSnapshot } from "@/lib/homeSnapshot";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "CrossAdmit | Global Revealed Preference University Comparison & Rankings",
  description:
    "Discover where dual-admitted students actually enroll across 806 universities in 120 countries. Compare Harvard vs Stanford, UCLA vs UC Berkeley, Oxford vs Cambridge, and explore live admissions records.",
  alternates: {
    canonical: "https://www.crossadmit.com/en",
    languages: {
      "en-US": "https://www.crossadmit.com/en",
      "ko-KR": "https://www.crossadmit.com",
    },
  },
  openGraph: {
    title: "CrossAdmit | Global Revealed Preference University Comparison",
    description:
      "Compare real Cross-Admit enrollment preference across 806 global universities in 120 countries.",
    url: "https://www.crossadmit.com/en",
    siteName: "CrossAdmit",
    locale: "en_US",
    type: "website",
  },
};

export default function EnglishHomePage() {
  const snapshot = buildHomeSsrSnapshot();
  return <CrossAdmitHomeClient initialSnapshot={snapshot} ssrLang="en" />;
}
