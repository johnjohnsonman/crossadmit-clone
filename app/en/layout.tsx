import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CrossAdmit Global | University Cross-Admit Statistics & Study in Korea",
  description:
    "Compare real cross-admit enrollment rates across 5,353 global universities, explore the World University Map, and track Study in Korea deadlines.",
};

/**
 * Root layout (app/layout.tsx) already provides the single global AppProvider.
 * Nesting a second AppProvider here previously disconnected Navbar's LanguageDropdown
 * from /en/* pages, making language switching appear broken.
 */
export default function EnglishSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
