"use client";

import Link from "next/link";
import { useRouteLang } from "./usePageEffectiveLang";
import { I18N } from "@/lib/i18n";
import { pickLang } from "@/lib/siteTranslations";

export default function Footer() {
  const lang = useRouteLang();
  const t = I18N[lang];

  const trendingLinks =
    lang === "zh"
      ? [
          { href: "/vs/tsinghua-vs-peking", label: "清华大学 vs 北京大学 双录取" },
          { href: "/vs/harvard-vs-stanford", label: "哈佛大学 vs 斯坦福大学" },
          { href: "/vs/utokyo-vs-kyoto", label: "东京大学 vs 京都大学" },
          { href: "/vs/snu-vs-kaist", label: "首尔大学 vs KAIST" },
        ]
      : lang === "ja"
      ? [
          { href: "/vs/utokyo-vs-kyoto", label: "東京大学 vs 京都大学 W合格" },
          { href: "/vs/waseda-vs-keio", label: "早稲田大学 vs 慶應義塾大学" },
          { href: "/vs/harvard-vs-stanford", label: "ハーバード vs スタンフォード" },
          { href: "/vs/snu-vs-kaist", label: "ソウル大学 vs KAIST" },
        ]
      : lang === "ko"
      ? [
          { href: "/vs/harvard-vs-stanford", label: "Harvard vs Stanford Cross-Admit" },
          { href: "/vs/ucla-vs-uc-berkeley", label: "UCLA vs UC Berkeley Cross-Admit" },
          { href: "/vs/yonsei-vs-korea", label: "연세대 vs 고려대 동시합격" },
          { href: "/vs/snu-vs-kaist", label: "서울대 vs KAIST 동시합격" },
        ]
      : [
          { href: "/vs/harvard-vs-stanford", label: "Harvard vs Stanford Cross-Admit" },
          { href: "/vs/ucla-vs-uc-berkeley", label: "UCLA vs UC Berkeley Cross-Admit" },
          { href: "/vs/utokyo-vs-kyoto", label: "UTokyo vs Kyoto Cross-Admit" },
          { href: "/vs/tsinghua-vs-peking", label: "Tsinghua vs Peking Cross-Admit" },
        ];

  return (
    <div className="mt-12 bg-[#0D131D]">
      <footer className="bg-[#090D14] text-slate-200 border-t border-slate-800/90">
        <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
          <div className="space-y-2.5 md:col-span-2">
            <div className="flex items-center gap-2">
              <span className="bg-[#FDE047] text-[#111111] px-2.5 py-1 text-sm font-black">
                CROSSADMIT
              </span>
              <span className="bg-[#A3E635] text-[#111111] px-2 py-0.5 font-black">
                DATASET
              </span>
            </div>
            <p className="text-stone-300 font-medium leading-relaxed max-w-md">
              {t.footer.desc}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href="https://www.youtube.com/@crossadmit"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#FF0000] hover:bg-red-600 text-white px-2.5 py-1 text-[11px] font-black transition"
              >
                <span>▶ YouTube @crossadmit</span>
              </a>
              <a
                href="https://www.instagram.com/crossadmit"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737] hover:opacity-90 text-white px-2.5 py-1 text-[11px] font-black transition"
              >
                <span>◎ Instagram @crossadmit</span>
              </a>
            </div>
            <p className="text-stone-500">
              © 2026–2027 CrossAdmit. Statistical transparency for university applicants worldwide.
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-stone-400">
              <a href="mailto:hello@crossadmit.com" className="hover:text-[#FDE047] transition">
                hello@crossadmit.com
              </a>
              <span className="text-stone-700">·</span>
              <a href="mailto:support@crossadmit.com" className="hover:text-[#FDE047] transition">
                support@crossadmit.com
              </a>
              <span className="text-stone-700">·</span>
              <a href="mailto:sales@crossadmit.com" className="hover:text-[#A3E635] transition">
                sales@crossadmit.com
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-stone-400">
              <Link href="/terms" className="hover:text-[#FDE047] underline underline-offset-2">
                {lang === "ko" ? "이용약관 · 7일 환불정책" : "Terms & Refunds"}
              </Link>
              <Link href="/privacy" className="hover:text-[#FDE047] underline underline-offset-2">
                {lang === "ko" ? "개인정보처리방침" : "Privacy Policy"}
              </Link>
            </div>
            <p className="text-[11px] text-stone-500">
              As an Amazon Associate, CrossAdmit earns from qualifying purchases.
            </p>
          </div>

          <div className="space-y-2">
            <div className="font-black text-[#FDE047] uppercase">{t.footer.platformTitle}</div>
            <ul className="space-y-1.5 text-stone-300 font-semibold">
              <li>
                <Link href="/poll" className="text-[#FDE047] font-black hover:underline">
                  {pickLang(lang, {
                    ko: "🔥 어디갈까요? (복수합격 실시간 투표)",
                    en: "🔥 Where Should I Go? (Live Decision Polls)",
                    ja: "🔥 どっち行く？ (W合格リアルタイム投票)",
                    zh: "🔥 选哪所？(双录取实时投票)",
                    es: "🔥 ¿Cuál elegir? (Encuestas en vivo)",
                    fr: "🔥 Quelle université choisir ? (Sondages)",
                    de: "🔥 Wohin gehen? (Live-Umfragen)",
                    pt: "🔥 Qual escolher? (Enquetes ao vivo)",
                    vi: "🔥 Chọn trường nào? (Bình chọn trực tiếp)",
                    id: "🔥 Pilih Kampus Mana? (Polling Live)",
                    th: "🔥 เลือกที่ไหนดี? (โพลสด)",
                    hi: "🔥 कौन-सा कॉलेज चुनें? (लाइव पोल)",
                  })}
                </Link>
              </li>
              <li><Link href="/" className="hover:text-[#FDE047]">{t.footer.linkVs}</Link></li>
              <li><Link href="/rankings" className="hover:text-[#FDE047]">{t.footer.linkRankings}</Link></li>
              <li>
                <Link href="/tier" className="hover:text-[#FDE047]">
                  {pickLang(lang, {
                    ko: "승률(%) 구간표 · 16강 월드컵",
                    en: "Win-Rate Tiers & 16-School World Cup",
                    ja: "勝率ティア表・16校ワールドカップ",
                    zh: "胜率梯队榜 · 16强世界杯",
                    es: "Tiers de Victoria y Mundial 16",
                    fr: "Paliers de Victoire & Coupe du Monde",
                    de: "Gewinnraten-Tiers & Weltcup",
                    pt: "Tiers de Vitória e Copa 16",
                    vi: "Bảng xếp hạng Tỉ lệ & World Cup",
                    id: "Tier Kemenangan & World Cup",
                    th: "ตารางเทียร์ & เวิลด์คัพ 16 ทีม",
                    hi: "विन-रेट टियर और वर्ल्ड कप",
                  })}
                </Link>
              </li>
              <li><Link href="/raw" className="hover:text-[#FDE047]">{t.footer.linkRaw}</Link></li>
              <li><Link href="/map" className="hover:text-[#FDE047]">{t.nav.map}</Link></li>
              <li><Link href="/lounge" className="hover:text-[#FDE047]">{t.nav.lounge}</Link></li>
              <li>
                <Link href="/connect" className="hover:text-[#FDE047]">
                  {pickLang(lang, {
                    ko: "☕ 커넥팅 (학과 선배 1:1 질문)",
                    en: "☕ Connect (1:1 Student & Alumni Q&A)",
                    ja: "☕ 先輩相談 (1:1 学科メンター)",
                    zh: "☕ 学长连线 (1:1 专业咨询)",
                    es: "☕ Conectar (Mentores 1:1)",
                    fr: "☕ Mentors 1:1 (Étudiants & Alumni)",
                    de: "☕ Mentoren 1:1 (Studierende & Alumni)",
                    pt: "☕ Conectar (Mentores 1:1)",
                    vi: "☕ Kết nối tiền bối 1:1",
                    id: "☕ Mentor Mahasiswa 1:1",
                    th: "☕ คุยกับรุ่นพี่ 1:1",
                    hi: "☕ सीनियर कनेक्ट 1:1",
                  })}
                </Link>
              </li>
              <li><Link href="/study-in-korea" className="hover:text-[#FDE047]">Study in Korea</Link></li>
              <li>
                <Link href="/store" className="text-[#FDE047] font-black hover:underline">
                  {pickLang(lang, {
                    ko: "🛍️ 합격자 캠퍼스 스토어 (Amazon 굿즈·기숙사)",
                    en: "🛍️ Admit & Campus Store (Amazon Merch & Dorm)",
                    zh: "🛍️ 录取生校园商店 (Amazon 周边·宿舍)",
                    ja: "🛍️ 合格者キャンパスストア (Amazon グッズ)",
                    es: "🛍️ Tienda Universitaria (Amazon Merch y Dorm)",
                    fr: "🛍️ Boutique Campus (Amazon & Équipement)",
                    de: "🛍️ Campus-Shop (Amazon Merch & Wohnheim)",
                    pt: "🛍️ Loja Universitária (Amazon Merch)",
                    vi: "🛍️ Cửa hàng Sinh viên (Amazon)",
                    id: "🛍️ Toko Kampus (Amazon)",
                    th: "🛍️ ร้านค้านักศึกษา (Amazon)",
                    hi: "🛍️ कैंपस स्टोर (Amazon)",
                  })}
                </Link>
              </li>
              <li>
                <Link href="/guides" className="text-[#A3E635] font-black hover:underline">
                  {pickLang(lang, {
                    ko: "📚 가이드 · 유학 비용 계산기 · PDF 자료실",
                    en: "📚 Guides · Cost Calculator · Free PDF Library",
                    zh: "📚 韩国留学攻略 · 费用计算器 · 免费PDF",
                    ja: "📚 韓国留学ガイド · 費用計算機 · 無料PDF",
                    vi: "📚 Cẩm nang Du học Hàn · Tính chi phí · PDF Miễn phí",
                    es: "📚 Guías · Calculadora de Costos · PDFs Gratis",
                    fr: "📚 Guides · Calculateur de Coût · PDFs Gratuits",
                    de: "📚 Ratgeber · Kostenrechner · Gratis-PDFs",
                    pt: "📚 Guias · Calculadora de Custos · PDFs Grátis",
                    id: "📚 Panduan · Kalkulator Biaya · PDF Gratis",
                    th: "📚 คู่มือ · คำนวณค่าเรียน · PDF ฟรี",
                    hi: "📚 गाइड · लागत कैलकुलेटर · मुफ़्त PDF",
                  })}
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <div className="font-black text-[#A3E635] uppercase">{t.footer.trendingTitle}</div>
            <ul className="space-y-1.5 text-stone-300 font-semibold">
              {trendingLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="hover:text-[#A3E635]">{item.label}</Link>
                </li>
              ))}
              <li><Link href="/en" className="hover:text-[#A3E635]">{t.footer.linkGlobalEn}</Link></li>
              <li>
                <Link href="/premium" className="text-[#A3E635] font-black hover:underline">
                  {pickLang(lang, {
                    ko: "⚡ CrossAdmit 3년 패스 ($4.50 · 전체 DB 열람)",
                    en: "⚡ CrossAdmit 3-Year Pass ($4.50 · Full Dataset Unlock)",
                    ja: "⚡ CrossAdmit 3年パス ($4.50 · 全データ解放)",
                    zh: "⚡ CrossAdmit 3年通行证 ($4.50 · 解锁全部数据)",
                    es: "⚡ Pase 3 años ($4.50 · Acceso completo a la BD)",
                    fr: "⚡ Pass 3 ans ($4.50 · Accès complet à la base)",
                    de: "⚡ 3-Jahres-Pass ($4.50 · Voller Datenbank-Zugriff)",
                    pt: "⚡ Passe 3 Anos ($4.50 · Acesso total ao banco)",
                    vi: "⚡ Gói 3 năm ($4.50 · Mở khóa toàn bộ DB)",
                    id: "⚡ Pass 3 Tahun ($4.50 · Buka Semua Data)",
                    th: "⚡ แพ็ก 3 ปี ($4.50 · ปลดล็อกข้อมูลทั้งหมด)",
                    hi: "⚡ 3-वर्ष पास ($4.50 · पूरा डेटाबेस अनलॉक)",
                  })}
                </Link>
              </li>
              <li>
                <Link href="/partners" className="text-[#FDE047] font-black hover:underline">
                  {pickLang(lang, {
                    ko: "💼 광고 · 파트너 입점 문의 (단가표)",
                    en: "💼 Advertising & Partners (Media Kit)",
                    ja: "💼 広告・パートナー掲載のご案内",
                    zh: "💼 广告与合作伙伴入驻 (报价表)",
                    es: "💼 Publicidad y Socios (Media Kit)",
                    fr: "💼 Publicité & Partenaires (Media Kit)",
                    de: "💼 Werbung & Partner (Mediadaten)",
                    pt: "💼 Publicidade e Parceiros (Mídia Kit)",
                    vi: "💼 Quảng cáo & Đối tác",
                    id: "💼 Iklan & Mitra",
                    th: "💼 โฆษณาและพันธมิตร",
                    hi: "💼 विज्ञापन और पार्टनर",
                  })}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
