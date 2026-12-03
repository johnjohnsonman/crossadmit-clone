"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toPng } from "html-to-image";
import { Download, Link2, Check, Building2, FilePlus2 } from "lucide-react";
import { useApp } from "./AppContext";
import type { CrossAdmitSubmission } from "@/lib/types";

type SkinType = "poster" | "ticket" | "dark";
type RatioType = "square" | "story";

const DEFAULT_RECORD: CrossAdmitSubmission = {
  id: "ca-2027-0001",
  admittedUniversities: ["서울대학교", "경북대학교", "영남대학교", "KAIST"],
  registeredUniversity: "서울대학교",
  admittedSlugs: ["snu", "knu", "yu", "kaist"],
  registeredSlug: "snu",
  admittedMajors: {
    서울대학교: "컴퓨터공학부",
    경북대학교: "의예과",
    영남대학교: "의예과",
    KAIST: "전산학부",
  },
  registeredMajor: "컴퓨터공학부",
  reasonTags: ["전공 적성", "연구·취업 아웃풋"],
  quote: "AI 연구 및 전공 적성을 우선해 서울대 컴퓨터공학부 최종 등록을 결정했습니다.",
  verified: true,
  year: 2027,
  createdAt: "2026-12-01T00:00:00.000Z",
};

export default function RecordCardStudio({
  submissionId,
  isNew = false,
}: {
  submissionId?: string;
  isNew?: boolean;
}) {
  const { t } = useApp();
  const cardRef = useRef<HTMLDivElement | null>(null);

  const [record, setRecord] = useState<CrossAdmitSubmission>(DEFAULT_RECORD);
  const [quote, setQuote] = useState<string>(DEFAULT_RECORD.quote || "");
  const [skin, setSkin] = useState<SkinType>("poster");
  const [ratio, setRatio] = useState<RatioType>("square");
  const [savingPng, setSavingPng] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const url = submissionId
          ? `/api/crossadmit?submissionId=${encodeURIComponent(submissionId)}`
          : `/api/crossadmit?submissionId=ca-2027-0001`;
        const res = await fetch(url);
        const json = await res.json();
        if (json.success && json.submission) {
          setRecord(json.submission);
          setQuote(json.submission.quote || "");
        }
      } catch {
        // keep default record
      }
    };
    load();
  }, [submissionId]);

  const alsoAdmitted = record.admittedUniversities.filter(
    (u) => u !== record.registeredUniversity
  );
  const isStory = ratio === "story";
  const enrolledSlug = record.registeredSlug || "snu";

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    setSavingPng(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
      });
      const link = document.createElement("a");
      link.download = `crossadmit-2027-${record.id}-${skin}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("[RecordCard] PNG export failed:", err);
    } finally {
      setSavingPng(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      const url = `${window.location.origin}/card/${encodeURIComponent(record.id)}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const ogUrl = `/api/og/card?enrolled=${encodeURIComponent(
    record.registeredUniversity
  )}&major=${encodeURIComponent(record.registeredMajor || "")}&admitted=${encodeURIComponent(
    alsoAdmitted.join(", ")
  )}`;

  return (
    <main className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {isNew && (
        <div className="nb-box bg-[#A3E635] p-4 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-black">
          <span>
            ✓ 2027 입시 데이터베이스에 기록이 반영되었습니다. 아래에서 원하는 스킨으로 입시 기록 카드를 저장하실 수 있습니다.
          </span>
          <Link href="/" className="underline">
            전체 통계 보기 →
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Rendered Card (Exportable to PNG) */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full max-w-sm" ref={cardRef}>
            {skin === "poster" && (
              <div
                className={`nb-box bg-[#FDE047] p-5 sm:p-6 ${
                  isStory ? "min-h-[540px] flex flex-col justify-between" : ""
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="bg-[#111111] text-[#FDE047] px-2.5 py-1 text-xs font-black">
                      {t.cardBannerTag}
                    </span>
                    <span className="bg-white border-2 border-[#111111] px-2.5 py-0.5 text-xs font-black tabular">
                      {record.admittedUniversities.length} ADMITS
                    </span>
                  </div>

                  <div className="bg-white border-[3px] border-[#111111] p-4 shadow-[4px_4px_0_#111]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-blue-700">{t.enrolledLabel}</span>
                      {record.verified && (
                        <span className="bg-[#A3E635] border-2 border-[#111111] px-2 py-0.5 text-[11px] font-black">
                          {t.verifiedSeal}
                        </span>
                      )}
                    </div>
                    <div className="text-2xl font-black mt-1 leading-tight">
                      {record.registeredUniversity}
                    </div>
                    {record.registeredMajor && (
                      <div className="text-base font-bold text-stone-700 mt-0.5">
                        {record.registeredMajor}
                      </div>
                    )}
                  </div>

                  <div className="bg-[#FFFBEB] border-[3px] border-[#111111] p-3.5 space-y-2">
                    <div className="text-xs font-black">
                      {t.alsoAdmittedHeader} ({alsoAdmitted.length})
                    </div>
                    {alsoAdmitted.map((uni) => (
                      <div
                        key={uni}
                        className="flex justify-between items-center text-xs bg-white border-2 border-[#111111] px-2.5 py-1.5 gap-2"
                      >
                        <span className="font-bold truncate">
                          {uni}
                          {record.admittedMajors?.[uni] ? ` · ${record.admittedMajors[uni]}` : ""}
                        </span>
                        <span className="bg-[#FEF9C3] border border-[#111111] px-1.5 py-0.5 font-black text-stone-700 shrink-0">
                          {t.admittedShort}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 mt-4">
                  {quote && (
                    <div className="bg-[#111111] text-white p-3 text-xs font-semibold leading-relaxed">
                      “{quote}”
                    </div>
                  )}
                  <div className="flex justify-between items-center text-xs font-black">
                    <span>
                      {t.flag} {t.code} ARCHIVE
                    </span>
                    <span>CROSSADMIT.COM</span>
                  </div>
                </div>
              </div>
            )}

            {skin === "ticket" && (
              <div
                className={`rounded-3xl overflow-hidden border-[3px] border-[#111111] shadow-[6px_6px_0_#111] bg-[#FAF8F4] ${
                  isStory ? "min-h-[540px] flex flex-col justify-between" : ""
                }`}
              >
                <div className="p-5 text-white bg-gradient-to-br from-[#0F172A] to-[#1D4ED8]">
                  <div className="flex justify-between text-xs font-mono opacity-80">
                    <span>CROSSADMIT PASS</span>
                    <span>CLASS OF {record.year || 2027}</span>
                  </div>
                  <div className="mt-4">
                    <div className="text-xs font-mono text-amber-300">{t.enrolledLabel}</div>
                    <div className="text-2xl font-black mt-0.5 leading-tight">
                      {record.registeredUniversity}
                    </div>
                    <div className="text-sm font-bold opacity-90">{record.registeredMajor}</div>
                  </div>
                </div>

                <div className="px-5 py-4 space-y-3 font-mono flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="text-xs text-stone-500 font-bold">
                      {t.alsoAdmittedHeader} ({alsoAdmitted.length})
                    </div>
                    {alsoAdmitted.map((uni) => (
                      <div
                        key={uni}
                        className="flex justify-between items-center text-xs border-b border-dashed border-stone-300 pb-1.5 gap-2"
                      >
                        <span className="font-sans font-bold text-stone-700 truncate">
                          {uni}
                          {record.admittedMajors?.[uni] ? ` (${record.admittedMajors[uni]})` : ""}
                        </span>
                        <span className="text-stone-500 font-bold shrink-0">{t.admittedShort}</span>
                      </div>
                    ))}
                    {quote && (
                      <div className="text-xs font-sans font-semibold bg-stone-200/70 rounded p-2.5 mt-2">
                        “{quote}”
                      </div>
                    )}
                  </div>
                  <div className="pt-2">
                    <div className="barcode-strip h-9 w-full opacity-90" />
                    <div className="text-center text-xs text-stone-500 mt-1">
                      {record.id.toUpperCase()} · CROSSADMIT.COM
                    </div>
                  </div>
                </div>
              </div>
            )}

            {skin === "dark" && (
              <div
                className={`relative rounded-3xl p-6 border-[3px] border-[#111111] shadow-[6px_6px_0_#111] text-white overflow-hidden ${
                  isStory ? "min-h-[540px] flex flex-col justify-between" : ""
                }`}
                style={{
                  background: "linear-gradient(155deg, #1E3A8A 0%, #0F172A 58%, #020617 100%)",
                }}
              >
                <div className="holo-sheen absolute inset-0 pointer-events-none" />
                <div className="relative z-10 space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="px-2.5 py-1 rounded-full text-xs font-black bg-white/15 border border-white/25">
                      {t.cardBannerTag}
                    </span>
                    {record.verified && (
                      <span className="bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full text-xs font-black">
                        {t.verifiedSeal}
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-bold text-white/70">{t.enrolledLabel}</div>
                    <div className="text-2xl sm:text-3xl font-black mt-0.5 leading-tight">
                      {record.registeredUniversity}
                    </div>
                    <div className="text-base font-bold text-amber-300 mt-0.5">
                      {record.registeredMajor}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-black/45 p-3.5 space-y-1.5 border border-white/15">
                    <div className="text-xs font-bold text-slate-300">
                      {t.alsoAdmittedHeader} ({alsoAdmitted.length})
                    </div>
                    {alsoAdmitted.map((uni) => (
                      <div key={uni} className="flex justify-between text-xs gap-2">
                        <span className="text-slate-200 truncate">
                          {uni}
                          {record.admittedMajors?.[uni] ? ` · ${record.admittedMajors[uni]}` : ""}
                        </span>
                        <span className="text-slate-400 shrink-0">{t.admittedShort}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="relative z-10 mt-4 space-y-2">
                  {quote && <div className="bg-white/10 rounded-xl p-3 text-xs">“{quote}”</div>}
                  <div className="flex justify-between text-xs text-white/60">
                    <span>CLASS OF {record.year || 2027}</span>
                    <span>crossadmit.com</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Controls + Export + OG Preview + Lounge CTA */}
        <div className="lg:col-span-7 space-y-5">
          <div className="nb-box bg-white p-5 space-y-4">
            <div>
              <span className="bg-[#111111] text-[#FDE047] px-2 py-0.5 text-xs font-black">
                ADMISSION RECORD STUDIO
              </span>
              <h1 className="text-xl sm:text-2xl font-black mt-1">2027 입시 기록 카드 스튜디오</h1>
              <p className="text-xs font-semibold text-stone-600 mt-0.5">
                차분한 아카이브 톤의 3종 스킨과 비율을 선택해 고화질 PNG 이미지로 저장하거나 링크를 공유할 수 있습니다.
              </p>
            </div>

            {/* 3 Skins */}
            <div className="space-y-2">
              <div className="text-xs font-black">카드 스킨 (3종)</div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSkin("poster")}
                  className={`nb-btn p-3 text-xs font-black cursor-pointer ${
                    skin === "poster" ? "bg-[#FDE047]" : "bg-white"
                  }`}
                >
                  아카이브 포스터
                </button>
                <button
                  type="button"
                  onClick={() => setSkin("ticket")}
                  className={`nb-btn p-3 text-xs font-black cursor-pointer ${
                    skin === "ticket" ? "bg-[#A3E635]" : "bg-white"
                  }`}
                >
                  클래식 티켓
                </button>
                <button
                  type="button"
                  onClick={() => setSkin("dark")}
                  className={`nb-btn p-3 text-xs font-black cursor-pointer ${
                    skin === "dark" ? "bg-[#111111] text-[#38BDF8]" : "bg-white"
                  }`}
                >
                  다크 메탈릭
                </button>
              </div>
            </div>

            {/* Ratio + Live Quote Editor */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="text-xs font-black">카드 비율</div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRatio("square")}
                    className={`nb-btn flex-1 py-2 text-xs font-black cursor-pointer ${
                      !isStory ? "bg-[#A3E635]" : "bg-white"
                    }`}
                  >
                    1:1 정방형
                  </button>
                  <button
                    type="button"
                    onClick={() => setRatio("story")}
                    className={`nb-btn flex-1 py-2 text-xs font-black cursor-pointer ${
                      isStory ? "bg-[#A3E635]" : "bg-white"
                    }`}
                  >
                    9:16 스토리
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-black block">선택 사유 문구 수정</label>
                <input
                  type="text"
                  value={quote}
                  onChange={(e) => setQuote(e.target.value)}
                  className="w-full border-2 border-[#111111] px-3 py-2 text-xs font-semibold bg-[#FFFBEB]"
                />
              </div>
            </div>

            {/* Export Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={savingPng}
                onClick={handleDownloadPng}
                className="nb-btn py-3 bg-[#111111] text-[#FDE047] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{savingPng ? "PNG 생성 중..." : "고화질 PNG 이미지 저장"}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="nb-btn py-3 bg-[#A3E635] text-[#111111] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                <span>{copied ? "링크가 복사되었습니다!" : "기록 카드 링크 복사"}</span>
              </button>
            </div>

            <div className="flex justify-between items-center text-xs font-bold pt-1">
              <Link href="/crossadmit/register" className="underline inline-flex items-center gap-1">
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>내 기록 새로 작성하기</span>
              </Link>
              <a
                href={ogUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-stone-600"
              >
                동적 OG 이미지 미리보기 ↗
              </a>
            </div>
          </div>

          {/* Direct Bridge to Enrolled University Lounge */}
          <div className="nb-box bg-[#A3E635] p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-black">최종 등록 대학 커뮤니티</div>
              <div className="text-base font-black mt-0.5">
                {record.registeredUniversity} 라운지에서 공지·뉴스·유튜브·자유게시판 보기
              </div>
            </div>
            <Link
              href={`/univ/${encodeURIComponent(enrolledSlug)}`}
              className="nb-btn bg-[#111111] text-[#FDE047] px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5"
            >
              <Building2 className="w-4 h-4" />
              <span>라운지 입장 →</span>
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
