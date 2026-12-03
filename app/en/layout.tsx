import type { Metadata } from "next";
import { AppProvider } from "@/components/AppContext";

export const metadata: Metadata = {
  title: "CrossAdmit Global | University Cross-Admit Statistics & Study in Korea",
  description:
    "Compare real cross-admit enrollment rates across 108+ global and Korean universities, explore the World University Map, and track Study in Korea deadlines.",
};

export default function EnglishSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppProvider initialLang="en">{children}</AppProvider>;
}
