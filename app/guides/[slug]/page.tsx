import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock, FileDown, Sparkles } from "lucide-react";
import StructuredData from "@/components/StructuredData";
import SimpleConciergeForm from "@/components/SimpleConciergeForm";
import AffiliateToolkitStrip from "@/components/AffiliateToolkitStrip";
import AmazonContextualShelf from "@/components/AmazonContextualShelf";
import { GUIDE_ARTICLES, getGuideBySlug } from "@/lib/guidesData";

export const revalidate = 300;
export const dynamicParams = true;

const BASE_URL = "https://www.crossadmit.com";

export function generateStaticParams() {
  return GUIDE_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const art = getGuideBySlug(slug);
  if (!art) {
    return { title: "Guide Not Found | CrossAdmit" };
  }
  return {
    title: `${art.title.ko} | CrossAdmit`,
    description: art.summary.ko,
    alternates: { canonical: `${BASE_URL}/guides/${art.slug}` },
    openGraph: {
      title: art.title.en,
      description: art.summary.en,
      url: `${BASE_URL}/guides/${art.slug}`,
      siteName: "CrossAdmit",
      type: "article",
    },
  };
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const art = getGuideBySlug(slug);
  if (!art) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: art.title.en,
        alternativeHeadline: art.title.ko,
        description: art.summary.en,
        dateModified: art.updatedAt,
        datePublished: art.updatedAt,
        author: { "@type": "Organization", name: "CrossAdmit Research Team" },
        publisher: { "@type": "Organization", name: "CrossAdmit", url: BASE_URL },
        mainEntityOfPage: `${BASE_URL}/guides/${art.slug}`,
      },
      ...(art.faqs.length > 0
        ? [
            {
              "@type": "FAQPage",
              mainEntity: art.faqs.map((f) => ({
                "@type": "Question",
                name: f.qKo,
                acceptedAnswer: { "@type": "Answer", text: f.aKo },
              })),
            },
          ]
        : []),
    ],
  };

  const otherGuides = GUIDE_ARTICLES.filter((g) => g.slug !== art.slug).slice(0, 4);

  return (
    <main className="max-w-4xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      <StructuredData data={jsonLd} />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <Link
          href="/guides"
          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-3 py-1.5 font-black text-[#111111]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>전체 가이드 · 자료실</span>
        </Link>
        <a
          href="/resources/Study-in-Korea-2026-Starter-Kit.pdf"
          download
          className="inline-flex items-center gap-1 rounded-lg bg-[#18181B] text-[#FDE047] px-3 py-1.5 font-black"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span>2026 유학 스타터킷 PDF</span>
        </a>
      </div>

      {/* Article Header */}
      <article className="nb-box bg-white p-6 sm:p-8 space-y-6">
        <header className="space-y-3 border-b border-stone-200 pb-5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-md bg-[#FDE047] border border-[#18181B] px-2.5 py-0.5 font-black text-[#111111]">
              {art.badgeKo}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-stone-500">
              <Clock className="w-3.5 h-3.5" />
              <span>{art.readTimeMin}분 읽기 · 업데이트 {art.updatedAt}</span>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#111111] leading-tight">
            {art.title.ko}
          </h1>
          <p className="text-xs sm:text-sm font-bold text-stone-500">{art.title.en}</p>
          <p className="text-sm sm:text-base font-medium text-stone-700 leading-relaxed pt-1">
            {art.summary.ko}
          </p>
        </header>

        {/* Key Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {art.keyStats.map((st) => (
            <div key={st.labelEn} className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-3">
              <div className="text-[11px] font-bold text-stone-500">{st.labelKo}</div>
              <div className="text-sm sm:text-base font-black text-[#111111] tabular mt-0.5">
                {st.value}
              </div>
            </div>
          ))}
        </div>

        {/* Body Sections (Bilingual KO + EN Summary for Global SEO & GEO Citability!) */}
        <div className="space-y-6">
          {art.sections.map((sec) => (
            <section key={sec.headingEn} className="space-y-2.5">
              <h2 className="text-lg sm:text-xl font-black text-[#111111]">{sec.headingKo}</h2>
              {sec.bodyKo.map((p, idx) => (
                <p key={idx} className="text-sm sm:text-base text-stone-800 leading-relaxed font-medium">
                  {p}
                </p>
              ))}
              <div className="rounded-xl bg-[#FAFAF9] border border-stone-200 p-3.5 space-y-1.5 text-xs sm:text-sm text-stone-600">
                <div className="font-black text-[#111111]">🌐 English Summary — {sec.headingEn}</div>
                {sec.bodyEn.map((p, idx) => (
                  <p key={idx} className="leading-relaxed">
                    {p}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* FAQ Section */}
        {art.faqs.length > 0 && (
          <section className="space-y-3 pt-4 border-t border-stone-200">
            <h2 className="text-base sm:text-lg font-black text-[#111111]">자주 묻는 질문 (FAQ)</h2>
            {art.faqs.map((f) => (
              <div key={f.qEn} className="rounded-xl border border-stone-200 bg-[#FFFBEB] p-4 space-y-1.5">
                <h3 className="text-sm font-black text-[#111111]">Q. {f.qKo}</h3>
                <p className="text-xs sm:text-sm font-medium text-stone-700 leading-relaxed">
                  A. {f.aKo}
                </p>
                <p className="text-xs text-stone-500 pt-1">
                  <strong>EN:</strong> {f.aEn}
                </p>
              </div>
            ))}
          </section>
        )}

        {/* Partner / Interactive Tool Callout */}
        <div className="rounded-2xl border-2 border-[#18181B] bg-[#18181B] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1 text-[11px] font-black text-[#A3E635]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{art.partnerCallout?.tagKo || "CrossAdmit 무료 실전 도구"}</span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-stone-200 leading-relaxed">
              {art.partnerCallout?.textKo ||
                "유학 비용 계산기, D-Day 입국 체크리스트, 3초 스펙 매칭기로 내 유학 계획을 바로 시뮬레이션해 보세요."}
            </p>
          </div>
          <Link
            href={art.partnerCallout?.href || "/guides"}
            className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-2.5 text-xs font-black shrink-0 text-center"
          >
            바로 확인하기 →
          </Link>
        </div>

        {/* Related CrossAdmit Internal Links */}
        <div className="flex flex-wrap gap-2 pt-2">
          {art.relatedLinks.map((rl) => (
            <Link
              key={rl.href}
              href={rl.href}
              className="rounded-lg border-2 border-stone-300 hover:border-[#18181B] bg-[#FAFAF9] hover:bg-[#FEF9C3] px-3.5 py-2 text-xs font-black text-[#111111] transition"
            >
              {rl.labelKo}
            </Link>
          ))}
        </div>
      </article>

      {/* Student Essential Partner Toolkit */}
      <AffiliateToolkitStrip context="study-in-korea" sourcePath={`/guides/${art.slug}`} />

      {/* Contextual Amazon Study in Korea Prep & Travel Gear */}
      <AmazonContextualShelf mode="korea" sourcePath={`/guides/${art.slug}`} />

      {/* Big & Simple 30-Sec Concierge Form on Every Guide Article */}
      <SimpleConciergeForm
        sourcePath={`/guides/${art.slug}`}
        defaultNeed={
          art.category === "visa-settlement"
            ? "housing"
            : art.category === "cost-scholarship"
            ? "admissions"
            : "admissions"
        }
      />

      {/* More Guides */}
      <section className="space-y-3">
        <h2 className="text-sm font-black text-stone-500 px-1">다른 추천 가이드</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {otherGuides.map((g) => (
            <Link
              key={g.slug}
              href={`/guides/${g.slug}`}
              className="nb-box bg-white p-4 hover:bg-[#FFFBEB] transition flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-black text-amber-700">{g.badgeKo}</div>
                <div className="text-xs sm:text-sm font-black text-[#111111] line-clamp-2 mt-0.5">
                  {g.title.ko}
                </div>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0 text-stone-400" />
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
