import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import StructuredData from "@/components/StructuredData";
import { AppProvider } from "@/components/AppContext";

export const metadata: Metadata = {
  metadataBase: new URL("https://crossadmit.com"),
  title: {
    default: "CrossAdmit Global DB | 대학 선택 통계 · 세계 대학 지도 · 캠퍼스 라운지",
    template: "%s | CrossAdmit",
  },
  description:
    "두 대학에 동시 합격했을 때 실제 최종 등록 통계를 확인하세요. 전 세계 108개 명문대 세계 지도, 해외대 커뮤니티 라운지, 한국 유학(Study in Korea) 공지·장학금 정보를 제공합니다.",
  keywords: [
    "크로스어드밋",
    "대학 선택 통계",
    "세계 대학 지도",
    "서울대 연세대 비교",
    "메디컬 vs 서울대",
    "CrossAdmit",
    "Study in Korea",
    "GKS Scholarship",
    "Harvard vs Stanford",
    "交叉录取",
    "留学韩国",
    "韓国留学",
  ],
  openGraph: {
    type: "website",
    locale: "ko_KR",
    alternateLocale: ["en_US", "zh_CN", "ja_JP"],
    url: "https://crossadmit.com",
    siteName: "CrossAdmit Global DB",
    title: "CrossAdmit Global DB | 대학 선택 통계 및 글로벌 캠퍼스 라운지",
    description:
      "전 세계 108개 대학의 복수합격 선택 통계, 인터랙티브 세계 대학 지도, 대학별 8개 게시판 라운지를 확인하세요.",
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
    "@type": "WebSite",
    name: "CrossAdmit Global DB",
    url: "https://crossadmit.com",
    inLanguage: ["ko", "en", "zh-CN", "ja"],
  };

  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          as="style"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"
        />
        <StructuredData data={websiteSchema} />
      </head>
      <body className="antialiased min-h-screen flex flex-col">
        <AppProvider>
          <Navbar />
          <div className="flex-1">{children}</div>
          <Footer />
        </AppProvider>
      </body>
    </html>
  );
}
