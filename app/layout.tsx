import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import StructuredData from "@/components/StructuredData";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import { AppProvider } from "@/components/AppContext";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.crossadmit.com"),
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: [{ url: "/favicon.ico", type: "image/x-icon" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  title: {
    default: "CrossAdmit | 전 세계 120개국 1,142개 대학 크로스어드밋 스코어 · 크로스어드밋 레이트 · 합격 DB",
    template: "%s | CrossAdmit",
  },
  description:
    "전 세계 120개국 1,142개 대학의 크로스어드밋 스코어(CrossAdmit Score)와 1:1 크로스어드밋 레이트(CrossAdmit Rate)를 확인하세요. 한국 252·일본 130·중국 118·미국 171개교 실측 랭킹, 합격 스펙 DB, 대학별 라운지를 제공합니다.",
  alternates: {
    canonical: "https://www.crossadmit.com",
    languages: {
      "ko-KR": "https://www.crossadmit.com",
      "en-US": "https://www.crossadmit.com/en",
    },
  },
  keywords: [
    "크로스어드밋",
    "크로스어드밋 스코어",
    "크로스어드밋 레이트",
    "CrossAdmit",
    "CrossAdmit Score",
    "CrossAdmit Rate",
    "revealed preference university rankings",
    "대학 선택 통계",
    "세계 대학 지도",
    "서울대 연세대 비교",
    "Harvard vs Stanford CrossAdmit Rate",
    "UCLA vs UC Berkeley",
    "Study in Korea",
    "交叉录取",
    "韓国留学",
  ],
  openGraph: {
    type: "website",
    locale: "ko_KR",
    alternateLocale: ["en_US", "zh_CN", "ja_JP"],
    url: "https://www.crossadmit.com",
    siteName: "CrossAdmit Global DB",
    title: "CrossAdmit | Global CrossAdmit Score & CrossAdmit Rate Rankings",
    description:
      "Compare real CrossAdmit Score & CrossAdmit Rate across 1,142 global universities in 120 countries — where dual-admitted students actually enroll.",
    images: [{ url: "/api/og/card", width: 1200, height: 630, alt: "CrossAdmit Global DB" }],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const websiteSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": "https://www.crossadmit.com/#website",
        name: "CrossAdmit",
        alternateName: ["CrossAdmit Global DB", "크로스어드밋"],
        url: "https://www.crossadmit.com",
        inLanguage: ["ko", "en", "zh-CN", "ja", "es", "fr", "de", "pt", "vi", "id", "th", "hi"],
        potentialAction: {
          "@type": "SearchAction",
          target: "https://www.crossadmit.com/raw?q={search_term_string}",
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        "@id": "https://www.crossadmit.com/#organization",
        name: "CrossAdmit",
        alternateName: "크로스어드밋",
        url: "https://www.crossadmit.com",
        logo: {
          "@type": "ImageObject",
          url: "https://www.crossadmit.com/icon-512x512.png",
          width: 512,
          height: 512,
        },
        sameAs: [
          "https://www.youtube.com/@crossadmit",
          "https://www.instagram.com/crossadmit",
        ],
      },
    ],
  };

  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
        <link
          rel="stylesheet"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-jp-dynamic-subset.min.css"
        />
        <StructuredData data={websiteSchema} />
      </head>
      <body className="ca-dark antialiased min-h-screen flex flex-col bg-[#0D131D] text-slate-100">
        <GoogleAnalytics />
        <AppProvider>
          <Navbar />
          <div className="flex-1 ca-content">{children}</div>
          <Footer />
        </AppProvider>
      </body>
    </html>
  );
}
