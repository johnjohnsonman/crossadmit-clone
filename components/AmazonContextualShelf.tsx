"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, ShoppingBag, Sparkles, ArrowRight } from "lucide-react";
import { useApp } from "./AppContext";
import {
  buildAmazonSearchUrl,
  buildPrimeStudentUrl,
  buildUniversityMerchQuery,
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
  /** For mode="vs": both English university names */
  leftUniNameEn?: string;
  rightUniNameEn?: string;
  leftUniLabel?: string;
  rightUniLabel?: string;
  /** For mode="univ" or mode="congrats": single university */
  uniNameEn?: string;
  uniLabel?: string;
  uniLabelKo?: string;
  /** For mode="track": active track key (med, law, mba, grad, etc.) */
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
  const { lang } = useApp();
  const [visitorCountry, setVisitorCountry] = useState<string>(cachedVisitorCountry || "");

  useEffect(() => {
    let active = true;
    void fetchVisitorCountryOnce().then((cc) => {
      if (active && cc) setVisitorCountry(cc);
    });
    return () => {
      active = false;
    };
  }, []);

  const amazonCountry: AmazonCountryCode = resolveAmazonCountry(lang, visitorCountry);
  const mp = getAmazonMarketplace(amazonCountry);
  const primeUrl = buildPrimeStudentUrl(amazonCountry);

  const pickItemText = (item: AmazonStudentItem) => {
    if (lang === "ko") return { title: item.titleKo, desc: item.descKo };
    if (lang === "zh") return { title: item.titleZh, desc: item.descZh };
    if (lang === "ja") return { title: item.titleJa, desc: item.descJa };
    return { title: item.titleEn, desc: item.descEn };
  };

  const getQuery = (item: AmazonStudentItem) =>
    amazonCountry === "JP" && item.searchQueryJa ? item.searchQueryJa : item.searchQuery;

  const disclosureText =
    lang === "ko"
      ? `As an Amazon Associate, CrossAdmit earns from qualifying purchases · ${mp.flag} ${mp.label}`
      : `As an Amazon Associate, CrossAdmit earns from qualifying purchases · ${mp.flag} ${mp.label}`;

  // ── MODE: CONGRATS (Post-Submission High-Dopamine Strip) ──
  if (mode === "congrats") {
    const cleanUni = uniNameEn || uniLabel || "College";
    const merchUrl = buildAmazonSearchUrl(buildUniversityMerchQuery(cleanUni, "hoodie"), amazonCountry);
    return (
      <div className="rounded-xl border-2 border-[#18181B] bg-[#FFFBEB] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[10px] font-black">
            <ShoppingBag className="w-3 h-3" />
            <span>{lang === "ko" ? "합격자 캠퍼스 스타트 팩" : "ADMITTED STUDENT PERKS"}</span>
          </span>
          <span className="text-[10px] font-bold text-stone-500">{mp.flag} {mp.label}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <a
            href={primeUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("prime_student_congrats", amazonCountry, sourcePath, lang)}
            className="rounded-xl border-2 border-[#18181B] bg-[#18181B] text-white hover:bg-stone-800 p-3 flex items-center justify-between gap-2 transition"
          >
            <div className="space-y-0.5">
              <div className="text-xs font-black text-[#FDE047]">
                {lang === "ko" ? "🎁 Amazon Prime Student 6개월 무료" : "🎁 Amazon Prime Student — 6 Months Free"}
              </div>
              <div className="text-[11px] text-stone-300 font-medium">
                {lang === "ko" ? ".edu 메일로 무료 배송·기숙사 할인" : "Free fast shipping & student perks with .edu"}
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-[#FDE047] shrink-0" />
          </a>

          <a
            href={merchUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("congrats_univ_hoodie", amazonCountry, sourcePath, lang)}
            className="rounded-xl border-2 border-[#18181B] bg-white hover:bg-[#FEF9C3] p-3 flex items-center justify-between gap-2 transition"
          >
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-black text-[#111111] truncate">
                🎓 {uniLabel || cleanUni} {lang === "ko" ? "공식 후드티 · 굿즈" : "Official Hoodie & Gear"}
              </div>
              <div className="text-[11px] text-stone-500 font-medium">
                {lang === "ko" ? "아마존 공식 라이선스 캠퍼스 의류 보기" : "Shop licensed campus hoodies on Amazon"}
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-stone-600 shrink-0" />
          </a>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-stone-500 font-semibold">
          <span>{disclosureText}</span>
          <Link href="/store" className="font-black text-[#111111] underline">
            {lang === "ko" ? "합격자 기숙사·필수템 스토어 전체 보기 →" : "Browse full Admit Store →"}
          </Link>
        </div>
      </div>
    );
  }

  // ── MODE: VS COMPARISON PAGE (Official Merch for School A & B + Prime Student) ──
  if (mode === "vs" && leftUniNameEn && rightUniNameEn) {
    const leftUrl = buildAmazonSearchUrl(buildUniversityMerchQuery(leftUniNameEn, "hoodie"), amazonCountry);
    const rightUrl = buildAmazonSearchUrl(buildUniversityMerchQuery(rightUniNameEn, "hoodie"), amazonCountry);
    return (
      <section className="nb-box bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#FDE047] border border-[#18181B] text-[#111111] px-2.5 py-0.5 text-[11px] font-black">
              <ShoppingBag className="w-3 h-3" />
              <span>CAMPUS STORE · AMAZON</span>
            </span>
            <h2 className="text-base sm:text-lg font-black text-[#111111]">
              {lang === "ko"
                ? `${leftUniLabel || leftUniNameEn} vs ${rightUniLabel || rightUniNameEn} 합격자 굿즈 & Prime 학생 혜택`
                : `${leftUniLabel || leftUniNameEn} vs ${rightUniLabel || rightUniNameEn} Official Gear & Student Perks`}
            </h2>
          </div>
          <Link
            href="/store"
            className="text-xs font-black text-[#111111] underline inline-flex items-center gap-1"
          >
            <span>{lang === "ko" ? "전체 스토어" : "Full Store"}</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <a
            href={leftUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("vs_left_merch", amazonCountry, sourcePath, lang)}
            className="rounded-xl border-2 border-[#18181B] bg-[#FAFAF9] hover:bg-[#FEF9C3] p-4 flex flex-col justify-between gap-2 transition"
          >
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase text-stone-500">OFFICIAL MERCH</span>
              <div className="text-sm font-black text-[#111111]">
                🎓 {leftUniLabel || leftUniNameEn} {lang === "ko" ? "후드티 · 굿즈" : "Hoodies & Gear"}
              </div>
              <p className="text-xs text-stone-600 font-medium">
                {lang === "ko"
                  ? "합격 축하 선물 1위 — 공식 캠퍼스 후드티·맨투맨·볼캡 보기"
                  : "Browse licensed hoodies, crewnecks & campus flags on Amazon."}
              </p>
            </div>
            <div className="text-xs font-black text-[#111111] inline-flex items-center gap-1 pt-1">
              <span>{mp.flag} {mp.label}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </div>
          </a>

          <a
            href={rightUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("vs_right_merch", amazonCountry, sourcePath, lang)}
            className="rounded-xl border-2 border-[#18181B] bg-[#FAFAF9] hover:bg-[#FEF9C3] p-4 flex flex-col justify-between gap-2 transition"
          >
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase text-stone-500">OFFICIAL MERCH</span>
              <div className="text-sm font-black text-[#111111]">
                🎓 {rightUniLabel || rightUniNameEn} {lang === "ko" ? "후드티 · 굿즈" : "Hoodies & Gear"}
              </div>
              <p className="text-xs text-stone-600 font-medium">
                {lang === "ko"
                  ? "최종 선택 대학 캠퍼스 의류 & 기숙사 입주 아이템 확인"
                  : "Explore official sweatshirts, caps & dorm spirit gear."}
              </p>
            </div>
            <div className="text-xs font-black text-[#111111] inline-flex items-center gap-1 pt-1">
              <span>{mp.flag} {mp.label}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </div>
          </a>

          <a
            href={primeUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("vs_prime_student", amazonCountry, sourcePath, lang)}
            className="rounded-xl border-2 border-[#18181B] bg-[#18181B] text-white hover:bg-stone-800 p-4 flex flex-col justify-between gap-2 transition"
          >
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 rounded bg-[#A3E635] text-[#111111] px-2 py-0.5 text-[10px] font-black">
                <Sparkles className="w-3 h-3" />
                <span>FREE 6-MONTH TRIAL</span>
              </span>
              <div className="text-sm font-black text-[#FDE047] pt-0.5">
                {lang === "ko" ? "Amazon Prime Student 6개월 무료" : "Amazon Prime for Young Adults"}
              </div>
              <p className="text-xs text-stone-300 font-medium">
                {lang === "ko"
                  ? "대학생·.edu 이메일 전용 6개월 무료 배송 + 교재·기숙사 특가"
                  : "6-month $0 trial for students — fast dorm delivery, textbooks & Prime Video."}
              </p>
            </div>
            <div className="text-xs font-black text-[#A3E635] inline-flex items-center gap-1 pt-1">
              <span>{lang === "ko" ? "6개월 무료 시작하기" : "Start 6-Month Free Trial"}</span>
              <ExternalLink className="w-3.5 h-3.5" />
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
      <section className="nb-box bg-white p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded bg-[#FDE047] border border-[#18181B] px-2 py-0.5 text-[10px] font-black text-[#111111]">
              AMAZON CAMPUS STORE
            </span>
            <h2 className="text-sm sm:text-base font-black text-[#111111]">
              {lang === "ko"
                ? `${displayUniLabel} 신입생 공식 굿즈 & 기숙사 준비물`
                : `${displayUniLabel} Official Merch & Dorm Essentials`}
            </h2>
          </div>
          <Link href="/store" className="text-xs font-black underline text-[#111111]">
            {lang === "ko" ? "스토어 전체 보기 →" : "Full Store →"}
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <a
            href={hoodieUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("univ_hoodie", amazonCountry, sourcePath, lang)}
            className="rounded-xl border-2 border-[#18181B] bg-[#FAFAF9] hover:bg-[#FEF9C3] p-3.5 flex items-center justify-between gap-2 transition"
          >
            <div className="min-w-0">
              <div className="text-xs font-black text-[#111111] truncate">
                🎓 {displayUniLabel} {lang === "ko" ? "공식 후드티" : "Official Hoodie"}
              </div>
              <div className="text-[11px] text-stone-500 font-medium">
                {mp.flag} {mp.label}
              </div>
            </div>
            <ExternalLink className="w-4 h-4 shrink-0 text-stone-600" />
          </a>

          <a
            href={dormUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("univ_dorm_kit", amazonCountry, sourcePath, lang)}
            className="rounded-xl border-2 border-[#18181B] bg-[#FAFAF9] hover:bg-[#FEF9C3] p-3.5 flex items-center justify-between gap-2 transition"
          >
            <div className="min-w-0">
              <div className="text-xs font-black text-[#111111] truncate">
                🛏️ {lang === "ko" ? "기숙사 입주 필수템 베스트" : "Dorm Move-In Essentials"}
              </div>
              <div className="text-[11px] text-stone-500 font-medium">
                {lang === "ko" ? "토퍼 · 멀티탭 · LED 스탠드" : "Topper · Power Tower · Lamp"}
              </div>
            </div>
            <ExternalLink className="w-4 h-4 shrink-0 text-stone-600" />
          </a>

          <a
            href={primeUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("univ_prime_student", amazonCountry, sourcePath, lang)}
            className="rounded-xl border-2 border-[#18181B] bg-[#18181B] text-white hover:bg-stone-800 p-3.5 flex items-center justify-between gap-2 transition"
          >
            <div className="min-w-0">
              <div className="text-xs font-black text-[#FDE047] truncate">
                🎁 {lang === "ko" ? "Prime Student 6개월 무료" : "Prime Student — 6 Mo Free"}
              </div>
              <div className="text-[11px] text-stone-300 font-medium">
                {lang === "ko" ? "신입생 무료 배송 & 할인" : "Free fast dorm shipping"}
              </div>
            </div>
            <ExternalLink className="w-4 h-4 shrink-0 text-[#FDE047]" />
          </a>
        </div>

        <p className="text-[10px] font-semibold text-stone-400">{disclosureText}</p>
      </section>
    );
  }

  // ── MODE: KOREA (/study-in-korea & /guides) OR TRACK (/raw) ──
  const items =
    mode === "korea"
      ? getAmazonItemsByCategory("korea").slice(0, 4)
      : getAmazonPicksForTrack(track, 4);

  const heading =
    mode === "korea"
      ? lang === "ko"
        ? "한국 유학 출국 전 아마존 필수 준비물"
        : lang === "zh"
        ? "赴韩留学出发前 Amazon 必备清单"
        : lang === "ja"
        ? "韓国留学 渡航前 Amazon 必須アイテム"
        : "Study in Korea Arrival Gear on Amazon"
      : lang === "ko"
      ? track === "med" || track === "dent"
        ? "의대 · 의전원 합격생 필수 장비 & MCAT 교재 (Amazon)"
        : track === "law"
        ? "로스쿨 합격생 추천 LSAT 필독서 & 학습 장비 (Amazon)"
        : track === "mba"
        ? "MBA 합격생 추천 GMAT 공식 교재 & 장비 (Amazon)"
        : "합격자 · 수험생 추천 아마존 필수 교재 & 캠퍼스 장비"
      : track === "med" || track === "dent"
      ? "Med School Admit Gear & MCAT Prep on Amazon"
      : track === "law"
      ? "Law School (JD) LSAT Prep & Study Gear on Amazon"
      : track === "mba"
      ? "MBA GMAT Focus Guides & Campus Tech on Amazon"
      : "Top Admissions Prep Books & Campus Gear on Amazon";

  return (
    <section className="nb-box bg-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-[#FDE047] border border-[#18181B] text-[#111111] px-2.5 py-0.5 text-[11px] font-black">
            <ShoppingBag className="w-3 h-3" />
            <span>AMAZON PICKS · {mp.flag} {mp.label}</span>
          </span>
          <h2 className="text-base sm:text-lg font-black text-[#111111]">{heading}</h2>
        </div>
        <Link
          href="/store"
          className="text-xs font-black text-[#111111] underline inline-flex items-center gap-1"
        >
          <span>{lang === "ko" ? "전체 캠퍼스 스토어 →" : "Full Admit Store →"}</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((item) => {
          const text = pickItemText(item);
          const href = buildAmazonSearchUrl(getQuery(item), amazonCountry);
          return (
            <a
              key={item.id}
              href={href}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() => trackAmazonClick(item.id, amazonCountry, sourcePath, lang)}
              className="group rounded-2xl border-2 border-[#18181B] bg-[#FAFAF9] hover:bg-white p-4 flex flex-col justify-between gap-3 transition hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#18181B]"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded-md border border-[#18181B] px-2 py-0.5 text-[10px] font-black text-[#111111]"
                    style={{ backgroundColor: item.accentBg }}
                  >
                    {item.emoji} {item.badge}
                  </span>
                </div>
                <h3 className="text-sm font-black text-[#111111] leading-snug group-hover:underline">
                  {text.title}
                </h3>
                <p className="text-xs font-medium text-stone-600 leading-relaxed">{text.desc}</p>
              </div>
              <div className="pt-2 border-t border-stone-200 flex items-center justify-between text-xs font-black text-[#111111]">
                <span>{lang === "ko" ? `${mp.label}에서 보기` : `Check on ${mp.label}`}</span>
                <ExternalLink className="w-3.5 h-3.5 text-stone-500 group-hover:text-[#111111]" />
              </div>
            </a>
          );
        })}
      </div>

      <p className="text-[11px] font-semibold text-stone-400">{disclosureText}</p>
    </section>
  );
}
