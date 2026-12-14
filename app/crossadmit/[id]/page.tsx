"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ThumbsUp, CheckCircle2, Building2, FilePlus2 } from "lucide-react";
import { useApp } from "@/components/AppContext";
import VsDebateComments from "@/components/VsDebateComments";
import { pickText } from "@/lib/i18n";
import type { ComputedComparison } from "@/lib/dataStore";
import type { CrossAdmitSubmission } from "@/lib/types";

export default function CrossAdmitDetailPage() {
  const params = useParams();
  const id = String(params.id || "");
  const { lang, verifiedOnly, t } = useApp();

  const [comparison, setComparison] = useState<ComputedComparison | null>(null);
  const [submissions, setSubmissions] = useState<CrossAdmitSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentSide, setCommentSide] = useState<"left" | "right">("left");
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);

  const loadComparison = async () => {
    try {
      const res = await fetch(
        `/api/crossadmit?id=${encodeURIComponent(id)}&verified=${verifiedOnly ? "true" : "false"}`
      );
      const data = await res.json();
      if (data.success && data.comparison) {
        const comp: ComputedComparison = data.comparison;
        setComparison(comp);

        const subRes = await fetch(
          `/api/crossadmit?university1=${encodeURIComponent(comp.slug1 || comp.university1)}&university2=${encodeURIComponent(comp.slug2 || comp.university2)}&verified=${verifiedOnly ? "true" : "false"}`
        );
        const subJson = await subRes.json();
        if (subJson.success) {
          setSubmissions(subJson.submissions || []);
        }
      } else {
        setComparison(null);
      }
    } catch (err) {
      console.error("[Detail] Error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComparison();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, verifiedOnly]);

  const handleLikeReason = async (side: "left" | "right", commentId: string) => {
    if (!comparison?.isCurated) return;
    await fetch(`/api/crossadmit/${encodeURIComponent(comparison.id)}/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "like", side, commentId }),
    });
    loadComparison();
  };

  const handleSubmitReason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comparison || !commentText.trim()) return;
    setSubmittingComment(true);
    try {
      if (comparison.isCurated) {
        const res = await fetch(`/api/crossadmit/${encodeURIComponent(comparison.id)}/comment`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            side: commentSide,
            text: commentText.trim(),
            user: "class27_admit",
            verified: true,
          }),
        });
        if (res.ok) {
          setCommentText("");
          await loadComparison();
        }
      }
    } finally {
      setSubmittingComment(false);
    }
  };

  if (loading) {
    return (
      <main className="max-w-5xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-10 text-center text-sm font-black">
          선택 통계를 불러오는 중입니다...
        </div>
      </main>
    );
  }

  if (!comparison) {
    return (
      <main className="max-w-5xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-10 text-center space-y-4">
          <h1 className="text-xl font-black">해당 비교 데이터를 찾을 수 없습니다.</h1>
          <Link href="/" className="nb-btn inline-block bg-[#FDE047] px-4 py-2 text-xs font-black">
            ← {t.nav.home}
          </Link>
        </div>
      </main>
    );
  }

  const registerHref =
    comparison.slug1 && comparison.slug2
      ? `/crossadmit/register?left=${encodeURIComponent(comparison.slug1)}&right=${encodeURIComponent(comparison.slug2)}`
      : "/crossadmit/register";

  return (
    <main className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t.nav.home}</span>
        </Link>
        <div className="flex flex-wrap gap-2">
          {comparison.slug1 && (
            <Link
              href={`/univ/${comparison.slug1}`}
              className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>{comparison.short1} 라운지</span>
            </Link>
          )}
          {comparison.slug2 && (
            <Link
              href={`/univ/${comparison.slug2}`}
              className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>{comparison.short2} 라운지</span>
            </Link>
          )}
        </div>
      </div>

      {/* Main Scoreboard */}
      <section className="nb-box bg-[#FDE047] p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
          <div className="flex items-center gap-2">
            <span className="bg-[#111111] text-white px-2.5 py-1">{comparison.tag}</span>
            <span className="bg-white border-2 border-[#111111] px-2.5 py-0.5">{comparison.badge}</span>
          </div>
          <span className="bg-white border-2 border-[#111111] px-2.5 py-1 tabular">
            표본 n={comparison.totalAdmitted.toLocaleString()} · 95% CI {comparison.ciMargin}
            {verifiedOnly ? ` (${t.verifiedOn})` : ""}
          </span>
        </div>

        <div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
            {pickText(comparison.title, lang)}
          </h1>
          <p className="text-sm font-bold text-[#111111]/80 mt-1">
            {pickText(comparison.subtitle, lang)}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
          <div className="md:col-span-5 nb-box-sm bg-white p-4">
            <div className="text-xs font-black text-stone-500">{comparison.short1}</div>
            <div className="text-xl font-black mt-0.5">{comparison.university1}</div>
            <div className="text-4xl font-black mt-2 tabular">{comparison.percentage1}%</div>
            <div className="text-xs font-bold text-stone-500 mt-1 tabular">
              95% 신뢰구간 {comparison.confidenceInterval1.min}%–{comparison.confidenceInterval1.max}% · 일반 예측 {comparison.publicGuess1}%
            </div>
          </div>

          <div className="md:col-span-1 flex justify-center">
            <div className="w-12 h-12 bg-[#111111] text-[#FDE047] border-2 border-[#111111] flex items-center justify-center font-black text-base">
              VS
            </div>
          </div>

          <div className="md:col-span-5 nb-box-sm bg-white p-4 md:text-right">
            <div className="text-xs font-black text-stone-500">{comparison.short2}</div>
            <div className="text-xl font-black mt-0.5">{comparison.university2}</div>
            <div className="text-4xl font-black mt-2 tabular">{comparison.percentage2}%</div>
            <div className="text-xs font-bold text-stone-500 mt-1 tabular">
              95% 신뢰구간 {comparison.confidenceInterval2.min}%–{comparison.confidenceInterval2.max}% · 일반 예측 {100 - comparison.publicGuess1}%
            </div>
          </div>
        </div>

        <div className="h-8 border-[3px] border-[#111111] bg-white flex text-sm font-black tabular overflow-hidden">
          <div
            className="flex items-center pl-3"
            style={{
              width: `${comparison.percentage1}%`,
              backgroundColor: comparison.color1,
              color: comparison.textDark1 ? "#111111" : "#FFFFFF",
            }}
          >
            {comparison.short1} {comparison.percentage1}%
          </div>
          <div
            className="flex items-center justify-end pr-3"
            style={{
              width: `${comparison.percentage2}%`,
              backgroundColor: comparison.color2,
              color: comparison.textDark2 ? "#111111" : "#FFFFFF",
            }}
          >
            {comparison.percentage2}% {comparison.short2}
          </div>
        </div>

        <div className="bg-[#111111] text-white px-4 py-3 text-xs font-bold flex flex-wrap justify-between items-center gap-3">
          <span>{pickText(comparison.insight, lang)}</span>
          <Link
            href={registerHref}
            className="bg-[#A3E635] text-[#111111] px-3 py-1.5 border-2 border-white font-black inline-flex items-center gap-1.5"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>이 조합으로 내 선택 기록하기 →</span>
          </Link>
        </div>
      </section>

      {/* Anonymous VS Debate Comment Board (Right below % Scoreboard, above Raw Data) */}
      {comparison.slug1 && comparison.slug2 && (
        <VsDebateComments
          leftSlug={comparison.slug1}
          rightSlug={comparison.slug2}
          leftName={comparison.university1}
          rightName={comparison.university2}
          leftShort={comparison.short1 || comparison.university1}
          rightShort={comparison.short2 || comparison.university2}
          leftColor={comparison.color1 || "#1D4ED8"}
          rightColor={comparison.color2 || "#DC2626"}
        />
      )}

      {/* Sub-breakdown by Major/Track */}
      {comparison.subBreakdown && comparison.subBreakdown.length > 0 && (
        <section className="nb-box bg-white p-5 space-y-3">
          <h2 className="text-base font-black">세부 학과 · 전형별 선택 비율</h2>
          <div className="space-y-3">
            {comparison.subBreakdown.map((sub, i) => (
              <div key={i} className="space-y-1">
                <div className="flex justify-between text-xs font-black tabular">
                  <span>
                    {sub.label} <span className="text-stone-400 font-bold">(n={sub.n})</span>
                  </span>
                  <span>
                    {sub.leftPct}% : {sub.rightPct}%
                  </span>
                </div>
                <div className="h-4 border-2 border-[#111111] flex overflow-hidden">
                  <div style={{ width: `${sub.leftPct}%`, backgroundColor: comparison.color1 }} />
                  <div style={{ width: `${sub.rightPct}%`, backgroundColor: comparison.color2 }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Selection Reasons Archive (Two Columns) */}
      {(comparison.reasonsLeft || comparison.reasonsRight) && (
        <section className="space-y-4">
          <h2 className="text-lg font-black">선택 사유 아카이브</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="nb-box bg-white p-4 space-y-3">
              <div
                className="px-3 py-2 border-2 border-[#111111] font-black text-sm flex justify-between"
                style={{
                  backgroundColor: comparison.color1,
                  color: comparison.textDark1 ? "#111111" : "#FFFFFF",
                }}
              >
                <span>{comparison.university1} 선택 사유</span>
                <span>{comparison.reasonsLeft?.length || 0}건</span>
              </div>
              <div className="space-y-3">
                {(comparison.reasonsLeft || []).map((c) => (
                  <div key={c.id} className="bg-[#FFFBEB] border-2 border-[#111111] p-3 space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-black inline-flex items-center gap-1">
                        @{c.user}
                        {c.verified && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
                      </span>
                      <span className="text-stone-500 font-bold">동시합격: {c.also}</span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold leading-relaxed">{c.text}</p>
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex flex-wrap gap-1">
                        {c.tags.map((tg) => (
                          <span
                            key={tg}
                            className="text-[11px] font-black bg-white border border-[#111111] px-1.5 py-0.5"
                          >
                            {tg}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLikeReason("left", c.id)}
                        className="nb-btn bg-white px-2.5 py-0.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer tabular"
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span>{c.likes}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="nb-box bg-white p-4 space-y-3">
              <div
                className="px-3 py-2 border-2 border-[#111111] font-black text-sm flex justify-between"
                style={{
                  backgroundColor: comparison.color2,
                  color: comparison.textDark2 ? "#111111" : "#FFFFFF",
                }}
              >
                <span>{comparison.university2} 선택 사유</span>
                <span>{comparison.reasonsRight?.length || 0}건</span>
              </div>
              <div className="space-y-3">
                {(comparison.reasonsRight || []).map((c) => (
                  <div key={c.id} className="bg-[#FFFBEB] border-2 border-[#111111] p-3 space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-black inline-flex items-center gap-1">
                        @{c.user}
                        {c.verified && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
                      </span>
                      <span className="text-stone-500 font-bold">동시합격: {c.also}</span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold leading-relaxed">{c.text}</p>
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex flex-wrap gap-1">
                        {c.tags.map((tg) => (
                          <span
                            key={tg}
                            className="text-[11px] font-black bg-white border border-[#111111] px-1.5 py-0.5"
                          >
                            {tg}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLikeReason("right", c.id)}
                        className="nb-btn bg-white px-2.5 py-0.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer tabular"
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span>{c.likes}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {comparison.isCurated && (
            <form onSubmit={handleSubmitReason} className="nb-box bg-[#FEF9C3] p-4 flex flex-col sm:flex-row gap-2.5">
              <select
                value={commentSide}
                onChange={(e) => setCommentSide(e.target.value as "left" | "right")}
                className="border-2 border-[#111111] bg-white px-3 py-2 text-xs font-black"
              >
                <option value="left">{comparison.university1} 선택 사유</option>
                <option value="right">{comparison.university2} 선택 사유</option>
              </select>
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="후배들을 위해 최종 선택 이유를 차분하게 남겨주세요..."
                className="flex-1 border-2 border-[#111111] bg-white px-3 py-2 text-xs font-bold"
              />
              <button
                type="submit"
                disabled={submittingComment}
                className="nb-btn bg-[#111111] text-[#FDE047] px-4 py-2 text-xs font-black cursor-pointer"
              >
                {submittingComment ? "등록 중..." : "사유 기록하기"}
              </button>
            </form>
          )}
        </section>
      )}

      {/* Recent Individual Records for This Pair */}
      {submissions.length > 0 && (
        <section className="nb-box bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black">최근 개별 복수합격 기록 ({submissions.length}건)</h2>
            <span className="text-xs font-bold text-stone-500">클릭 시 상세 합격 기록 보기</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {submissions.slice(0, 6).map((s) => (
              <Link
                key={s.id}
                href={`/admissions/${encodeURIComponent(s.id)}`}
                className="nb-box-sm bg-[#FFFBEB] p-3.5 hover:bg-[#FEF9C3] transition space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs font-black">
                  <span className="bg-[#A3E635] border border-[#111111] px-2 py-0.5">
                    등록: {s.registeredUniversity} {s.registeredMajor ? `(${s.registeredMajor})` : ""}
                  </span>
                  {s.verified && <span className="text-emerald-700">✓ 인증</span>}
                </div>
                <div className="text-xs font-bold text-stone-600">
                  동시 합격: {s.admittedUniversities.filter((u) => u !== s.registeredUniversity).join(" · ")}
                </div>
                {s.quote && <p className="text-xs text-stone-700 line-clamp-1">“{s.quote}”</p>}
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
