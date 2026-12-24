"use client";

import { ExternalLink, Sparkles } from "lucide-react";
import { useRouteLang } from "./usePageEffectiveLang";
import { pickLang } from "@/lib/siteTranslations";
import {
  getPartnersForContext,
  type AffiliateContext,
  type AffiliatePartner,
} from "@/lib/affiliates";

interface AffiliateToolkitStripProps {
  context: AffiliateContext;
  sourcePath: string;
  limit?: number;
}

function trackAffiliateClick(partnerId: string, context: AffiliateContext, sourcePath: string, lang: string) {
  try {
    const payload = JSON.stringify({ partnerId, context, sourcePath, lang });
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon("/api/affiliate/click", payload);
      return;
    }
    void fetch("/api/affiliate/click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    });
  } catch {
    // non-blocking analytics
  }
}

export default function AffiliateToolkitStrip({
  context,
  sourcePath,
  limit = 4,
}: AffiliateToolkitStripProps) {
  const lang = useRouteLang();
  const partners = getPartnersForContext(context, limit);
  if (partners.length === 0) return null;

  const heading = pickLang(lang, {
    ko: context === "study-in-korea" ? "입학 · 출국 전 유학생 필수 툴킷" : "합격 후 등록 · 유학 준비 필수 툴킷",
    en: "Essential Student Arrival & Prep Toolkit",
    zh: "录取与赴韩/海外留学必备工具",
    ja: "合格後・留学準備に必須の定番ツール",
    es: "Kit Esencial de Preparación y Llegada",
    pt: "Kit Essencial para Estudantes Aprovados",
    fr: "Kit Essentiel Préparation & Arrivée",
    de: "Wichtiges Starter-Kit für Studierende",
    vi: "Bộ Công Cụ Thiết Yếu Cho Tân Sinh Viên",
    id: "Perlengkapan Penting Mahasiswa Baru",
    th: "เครื่องมือจำเป็นสำหรับนักศึกษาใหม่",
    hi: "छात्रों के लिए आवश्यक तैयारी टूलकिट",
  });

  const disclosure = pickLang(lang, {
    ko: "파트너 제휴 링크 포함 · 이용자에게 추가 비용 없음",
    en: "Partner links · No extra cost to students",
    zh: "含合作伙伴推荐链接 · 不增加任何额外费用",
    ja: "提携パートナーリンクを含みます（追加費用なし）",
    es: "Enlaces de socios · Sin costo extra",
    pt: "Links de parceiros · Sem custo extra",
    fr: "Liens partenaires · Sans frais supplémentaires",
    de: "Partnerlinks · Keine Mehrkosten",
    vi: "Liên kết đối tác · Không mất thêm phí",
    id: "Tautan mitra · Tanpa biaya tambahan",
    th: "ลิงก์พาร์ทเนอร์ · ไม่มีค่าใช้จ่ายเพิ่ม",
    hi: "पार्टनर लिंक · छात्रों के लिए कोई अतिरिक्त शुल्क नहीं",
  });

  const pick = (p: AffiliatePartner) => {
    if (lang === "ko") {
      return { cat: p.categoryKo, headline: p.headlineKo, desc: p.descKo, cta: p.ctaKo };
    }
    if (lang === "zh") {
      return { cat: p.categoryZh, headline: p.headlineZh, desc: p.descZh, cta: p.ctaZh };
    }
    if (lang === "ja") {
      return { cat: p.categoryJa, headline: p.headlineJa, desc: p.descJa, cta: p.ctaJa };
    }
    return { cat: p.categoryEn, headline: p.headlineEn, desc: p.descEn, cta: p.ctaEn };
  };

  return (
    <section className="nb-box bg-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-[#18181B] text-[#FDE047] px-2.5 py-0.5 text-[11px] font-black">
            <Sparkles className="w-3 h-3" />
            <span>STUDENT TOOLKIT</span>
          </span>
          <h2 className="text-base sm:text-lg font-black text-[#111111]">{heading}</h2>
        </div>
        <span className="text-[11px] font-bold text-stone-400">{disclosure}</span>
      </div>

      <div className={`grid grid-cols-1 sm:grid-cols-2 ${partners.length >= 4 ? "lg:grid-cols-4" : "md:grid-cols-3"} gap-3.5`}>
        {partners.map((partner) => {
          const text = pick(partner);
          return (
            <a
              key={partner.id}
              href={partner.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() => trackAffiliateClick(partner.id, context, sourcePath, lang)}
              className="group rounded-2xl border-2 border-[#18181B] bg-[#FAFAF9] hover:bg-white p-4 flex flex-col justify-between gap-3 transition hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#18181B]"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded-md border border-[#18181B] px-2 py-0.5 text-[10px] font-black text-[#111111]"
                    style={{ backgroundColor: partner.accentBg }}
                  >
                    {partner.name} · {partner.badge}
                  </span>
                  <span className="text-[11px] font-bold text-stone-500">{text.cat}</span>
                </div>
                <h3 className="text-sm font-black text-[#111111] leading-snug group-hover:underline">
                  {text.headline}
                </h3>
                <p className="text-xs font-medium text-stone-600 leading-relaxed">{text.desc}</p>
              </div>
              <div className="pt-2 border-t border-stone-200 flex items-center justify-between text-xs font-black text-[#111111]">
                <span>{text.cta}</span>
                <ExternalLink className="w-3.5 h-3.5 text-stone-500 group-hover:text-[#111111]" />
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}
