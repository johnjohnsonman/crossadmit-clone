"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Sparkles, ArrowRight } from "lucide-react";
import { useRouteLang } from "./usePageEffectiveLang";
import {
  AMAZON_HERO_IMAGES,
  buildAmazonSearchUrl,
  buildPrimeStudentUrl,
  buildUniversityMerchQuery,
  getAmazonItemImage,
  getAmazonItemsByCategory,
  getAmazonMarketplace,
  getAmazonPicksForTrack,
  resolveAmazonCountry,
  trackAmazonClick,
  type AmazonCountryCode,
  type AmazonStudentItem,
} from "@/lib/amazonAffiliates";

let cachedVisitorCountry: string | null = null;
let geoPromise: Promise<string | null> | null = null;

function fetchVisitorCountryOnce(): Promise<string | null> {
  if (cachedVisitorCountry !== null) return Promise.resolve(cachedVisitorCountry);
  if (!geoPromise) {
    geoPromise = fetch("/api/geo")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        cachedVisitorCountry = typeof j?.countryCode === "string" ? j.countryCode : "";
        return cachedVisitorCountry;
      })
      .catch(() => "");
  }
  return geoPromise;
}

export interface AmazonContextualShelfProps {
  mode: "vs" | "univ" | "track" | "korea" | "congrats";
  sourcePath: string;
  leftUniNameEn?: string;
  rightUniNameEn?: string;
  leftUniLabel?: string;
  rightUniLabel?: string;
  uniNameEn?: string;
  uniLabel?: string;
  uniLabelKo?: string;
  track?: string;
}

export default function AmazonContextualShelf({
  mode,
  sourcePath,
  leftUniNameEn,
  rightUniNameEn,
  leftUniLabel,
  rightUniLabel,
  uniNameEn,
  uniLabel,
  uniLabelKo,
  track,
}: AmazonContextualShelfProps) {
  const lang = useRouteLang();
  const [visitorCountry, setVisitorCountry] = useState<string>(cachedVisitorCountry || "");

  useEffect(() => {
    let active = true;
    fetchVisitorCountryOnce().then((cc) => {
      if (active && cc) setVisitorCountry(cc);
    });
    return () => {
      active = false;
    };
  }, []);

  const amazonCountry: AmazonCountryCode = resolveAmazonCountry(lang, visitorCountry);
  const mp = getAmazonMarketplace(amazonCountry);
  const primeUrl = buildPrimeStudentUrl(amazonCountry);

  const pickTitle = (item: AmazonStudentItem) => {
    if (lang === "ko") return item.titleKo;
    if (lang === "zh") return item.titleZh;
    if (lang === "ja") return item.titleJa;
    return item.titleEn;
  };

  const getQuery = (item: AmazonStudentItem) =>
    amazonCountry === "JP" && item.searchQueryJa ? item.searchQueryJa : item.searchQuery;

  const disclosureText =
    lang === "ko"
      ? `As an Amazon Associate, CrossAdmit earns from qualifying purchases · ${mp.flag} ${mp.label}`
      : `As an Amazon Associate, CrossAdmit earns from qualifying purchases · ${mp.flag} ${mp.label}`;

  // ── MODE: POST-SUBMISSION CONGRATS (/crossadmit/register) ──
  if (mode === "congrats" && uniNameEn) {
    const merchUrl = buildAmazonSearchUrl(buildUniversityMerchQuery(uniNameEn, "hoodie"), amazonCountry);
    const displayUni = lang === "ko" ? uniLabelKo || uniLabel || uniNameEn : uniLabel || uniNameEn;
    return (
      <div className="rounded-2xl border-2 border-[#18181B] bg-white overflow-hidden space-y-0">
        <div className="p-4 flex items-center justify-between gap-2 bg-[#18181B] text-white">
          <div className="text-sm font-black">
            🎉 {lang === "ko" ? `${displayUni} 합격 축하 혜택` : `Congrats on ${displayUni}!`}
          </div>
          <Link href="/store" className="text-xs font-black text-[#FDE047] hover:underline">
            {lang === "ko" ? "스토어 →" : "Store →"}
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4">
          <a
            href={primeUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("prime_student_congrats", amazonCountry, sourcePath, lang)}
            className="group rounded-xl overflow-hidden border-2 border-[#18181B] bg-[#18181B] text-white flex flex-col"
          >
            <div className="aspect-[16/9] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={AMAZON_HERO_IMAGES.prime}
                alt="Amazon Prime Student"
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
            </div>
            <div className="p-3.5 flex items-center justify-between gap-2">
              <div className="text-sm font-black text-[#FDE047]">
                {lang === "ko" ? "Prime Student 6개월 무료" : "Prime Student — 6M Free"}
              </div>
              <ExternalLink className="w-4 h-4 shrink-0 text-[#A3E635]" />
            </div>
          </a>

          <a
            href={merchUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("congrats_univ_hoodie", amazonCountry, sourcePath, lang)}
            className="group rounded-xl overflow-hidden border-2 border-[#18181B] bg-white flex flex-col"
          >
            <div className="aspect-[16/9] overflow-hidden bg-stone-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/store/merch-ivy-hoodie.webp"
                alt={`${displayUni} Official Hoodie`}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
            </div>
            <div className="p-3.5 flex items-center justify-between gap-2">
              <div className="text-sm font-black text-[#111111] truncate">
                {displayUni} {lang === "ko" ? "공식 후드티" : "Official Hoodie"}
              </div>
              <ExternalLink className="w-4 h-4 shrink-0 text-[#111111]" />
            </div>
          </a>
        </div>

        <p className="px-4 pb-3 text-[10px] font-semibold text-stone-400">{disclosureText}</p>
      </div>
    );
  }

  // ── MODE: VS COMPARISON PAGE (/vs/[pair]) ──
  if (mode === "vs" && leftUniNameEn && rightUniNameEn) {
    const leftUrl = buildAmazonSearchUrl(buildUniversityMerchQuery(leftUniNameEn, "hoodie"), amazonCountry);
    const rightUrl = buildAmazonSearchUrl(buildUniversityMerchQuery(rightUniNameEn, "hoodie"), amazonCountry);
    return (
      <section className="nb-box bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded bg-[#18181B] text-[#FDE047] px-2.5 py-1 text-[10px] font-black tracking-wide">
              AMAZON CAMPUS STORE
            </span>
            <h2 className="text-base sm:text-lg font-black text-[#111111]">
              {lang === "ko" ? "합격 대학 공식 굿즈 & Prime Student" : "Official Merch & Prime Student"}
            </h2>
          </div>
          <Link
            href="/store"
            className="inline-flex items-center gap-1 rounded-xl border-2 border-[#18181B] bg-[#FDE047] px-3.5 py-1.5 text-xs font-black text-[#111111]"
          >
            <span>{lang === "ko" ? "스토어 전체" : "Full Store"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <a
            href={leftUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("vs_left_merch", amazonCountry, sourcePath, lang)}
            className="group rounded-2xl overflow-hidden border-2 border-[#18181B] bg-white hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 transition flex flex-col"
          >
            <div className="aspect-[16/10] overflow-hidden bg-stone-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/store/merch-ivy-hoodie.webp"
                alt={leftUniLabel || leftUniNameEn}
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-black text-[#111111] truncate">
                  {leftUniLabel || leftUniNameEn} {lang === "ko" ? "후드티" : "Hoodie"}
                </div>
                <div className="text-xs font-bold text-stone-500">
                  {mp.flag} {mp.label}
                </div>
              </div>
              <ExternalLink className="w-4 h-4 shrink-0 text-[#111111]" />
            </div>
          </a>

          <a
            href={rightUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("vs_right_merch", amazonCountry, sourcePath, lang)}
            className="group rounded-2xl overflow-hidden border-2 border-[#18181B] bg-white hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 transition flex flex-col"
          >
            <div className="aspect-[16/10] overflow-hidden bg-stone-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/store/merch-uc-gear.webp"
                alt={rightUniLabel || rightUniNameEn}
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-black text-[#111111] truncate">
                  {rightUniLabel || rightUniNameEn} {lang === "ko" ? "굿즈" : "Merch"}
                </div>
                <div className="text-xs font-bold text-stone-500">
                  {mp.flag} {mp.label}
                </div>
              </div>
              <ExternalLink className="w-4 h-4 shrink-0 text-[#111111]" />
            </div>
          </a>

          <a
            href={primeUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("vs_prime_student", amazonCountry, sourcePath, lang)}
            className="group rounded-2xl overflow-hidden border-2 border-[#18181B] bg-[#18181B] text-white hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 transition flex flex-col"
          >
            <div className="relative aspect-[16/10] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={AMAZON_HERO_IMAGES.prime}
                alt="Amazon Prime Student"
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
              <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-[#A3E635] text-[#111111] px-2 py-0.5 text-[10px] font-black">
                <Sparkles className="w-3 h-3" />
                <span>6M FREE</span>
              </span>
            </div>
            <div className="p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-black text-[#FDE047] truncate">
                  Prime Student {lang === "ko" ? "6개월 무료" : "6-Month Free"}
                </div>
                <div className="text-xs font-bold text-stone-300">
                  {mp.flag} {mp.label}
                </div>
              </div>
              <ExternalLink className="w-4 h-4 shrink-0 text-[#A3E635]" />
            </div>
          </a>
        </div>

        <p className="text-[11px] font-semibold text-stone-400">{disclosureText}</p>
      </section>
    );
  }

  // ── MODE: UNIVERSITY LOUNGE PAGE (/univ/[slug]) ──
  if (mode === "univ" && uniNameEn) {
    const displayUniLabel = lang === "ko" ? uniLabelKo || uniLabel || uniNameEn : uniLabel || uniNameEn;
    const hoodieUrl = buildAmazonSearchUrl(buildUniversityMerchQuery(uniNameEn, "hoodie"), amazonCountry);
    const dormUrl = buildAmazonSearchUrl("college dorm move in essentials Twin XL", amazonCountry);
    return (
      <section className="nb-box bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded bg-[#FDE047] border border-[#18181B] px-2.5 py-0.5 text-[10px] font-black text-[#111111]">
              AMAZON CAMPUS STORE
            </span>
            <h2 className="text-base sm:text-lg font-black text-[#111111]">
              {lang === "ko"
                ? `${displayUniLabel} 공식 굿즈 & 기숙사`
                : `${displayUniLabel} Merch & Dorm`}
            </h2>
          </div>
          <Link href="/store" className="text-xs font-black underline text-[#111111]">
            {lang === "ko" ? "스토어 전체 →" : "Full Store →"}
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <a
            href={hoodieUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("univ_hoodie", amazonCountry, sourcePath, lang)}
            className="group rounded-2xl overflow-hidden border-2 border-[#18181B] bg-white hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 transition flex flex-col"
          >
            <div className="aspect-[16/10] overflow-hidden bg-stone-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/store/merch-ivy-hoodie.webp"
                alt={`${displayUniLabel} Official Hoodie`}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-2">
              <div className="text-sm sm:text-base font-black text-[#111111] truncate">
                {displayUniLabel} {lang === "ko" ? "공식 후드티" : "Official Hoodie"}
              </div>
              <ExternalLink className="w-4 h-4 shrink-0 text-[#111111]" />
            </div>
          </a>

          <a
            href={dormUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("univ_dorm_kit", amazonCountry, sourcePath, lang)}
            className="group rounded-2xl overflow-hidden border-2 border-[#18181B] bg-white hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 transition flex flex-col"
          >
            <div className="aspect-[16/10] overflow-hidden bg-stone-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/store/dorm-mattress-topper.webp"
                alt="Dorm Move-In Essentials"
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-2">
              <div className="text-sm sm:text-base font-black text-[#111111] truncate">
                {lang === "ko" ? "기숙사 입주 필수템" : "Dorm Move-In Kit"}
              </div>
              <ExternalLink className="w-4 h-4 shrink-0 text-[#111111]" />
            </div>
          </a>

          <a
            href={primeUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("univ_prime_student", amazonCountry, sourcePath, lang)}
            className="group rounded-2xl overflow-hidden border-2 border-[#18181B] bg-[#18181B] text-white hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 transition flex flex-col"
          >
            <div className="aspect-[16/10] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={AMAZON_HERO_IMAGES.prime}
                alt="Amazon Prime Student"
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-2">
              <div className="text-sm sm:text-base font-black text-[#FDE047] truncate">
                Prime Student {lang === "ko" ? "6개월 무료" : "6M Free"}
              </div>
              <ExternalLink className="w-4 h-4 shrink-0 text-[#A3E635]" />
            </div>
          </a>
        </div>

        <p className="text-[11px] font-semibold text-stone-400">{disclosureText}</p>
      </section>
    );
  }

  // ── MODE: STUDY IN KOREA (/study-in-korea, /guides) OR TRACK (/raw) ──
  const items =
    mode === "korea" ? getAmazonItemsByCategory("korea") : getAmazonPicksForTrack(track, 4);

  const sectionHeading =
    mode === "korea"
      ? lang === "ko"
        ? "한국 유학 · 출국 필수템 (Amazon)"
        : "Study in Korea Essentials"
      : lang === "ko"
      ? "합격생 추천 수험 · 캠퍼스 필수템"
      : "Admitted Student Picks";

  return (
    <section className="nb-box bg-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded bg-[#18181B] text-[#FDE047] px-2.5 py-1 text-[10px] font-black tracking-wide">
            AMAZON STORE
          </span>
          <h2 className="text-base sm:text-lg font-black text-[#111111]">{sectionHeading}</h2>
        </div>
        <Link
          href="/store"
          className="inline-flex items-center gap-1 rounded-xl border-2 border-[#18181B] bg-[#FDE047] px-3.5 py-1.5 text-xs font-black text-[#111111]"
        >
          <span>{lang === "ko" ? "스토어 전체" : "All Gear"}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {items.map((item) => {
          const title = pickTitle(item);
          const href = buildAmazonSearchUrl(getQuery(item), amazonCountry);
          return (
            <a
              key={item.id}
              href={href}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() => trackAmazonClick(item.id, amazonCountry, sourcePath, lang)}
              className="group rounded-2xl overflow-hidden border-2 border-[#18181B] bg-white hover:shadow-[0_5px_0_#18181B] hover:-translate-y-0.5 transition flex flex-col"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getAmazonItemImage(item.id)}
                  alt={title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                />
                <span
                  className="ca-light-badge absolute top-2.5 left-2.5 rounded-md border border-[#18181B] px-2 py-0.5 text-[10px] font-black text-[#111111]"
                  style={{ backgroundColor: item.accentBg }}
                >
                  {item.badge}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <h3 className="text-sm sm:text-base font-black text-[#111111] leading-snug line-clamp-2 group-hover:underline">
                  {title}
                </h3>
                <div className="flex items-center justify-between text-xs font-black text-[#111111]">
                  <span>{mp.flag} {mp.label}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-stone-500 group-hover:text-[#111111]" />
                </div>
              </div>
            </a>
          );
        })}
      </div>

      <p className="text-[11px] font-semibold text-stone-400">{disclosureText}</p>
    </section>
  );
}
