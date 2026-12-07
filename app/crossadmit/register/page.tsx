"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, CheckCircle2, ArrowRight, ArrowLeft } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { pickText } from "@/lib/i18n";
import type { UniversityMajor, WorldRegion } from "@/lib/types";

interface RegisterUni {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  country: string;
  region: WorldRegion;
  city: string;
  color: string;
  majors: UniversityMajor[];
}

function RegisterFlowInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, verifiedUniversity, t } = useApp();

  const [universities, setUniversities] = useState<RegisterUni[]>([]);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [regionFilter, setRegionFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(["snu", "yonsei"]);
  const [selectedMajors, setSelectedMajors] = useState<Record<string, string>>({
    snu: "컴퓨터공학부",
    yonsei: "경영학과",
  });
  const [enrolledSlug, setEnrolledSlug] = useState<string>("snu");
  const [reasonTags, setReasonTags] = useState<string[]>([]);
  const [quote, setQuote] = useState<string>("");
  const [verified, setVerified] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/universities?mode=register");
        const data = await res.json();
        if (data.success && Array.isArray(data.universities)) {
          const list: RegisterUni[] = data.universities.map((u: RegisterUni) => ({
            ...u,
            majors: Array.isArray(u.majors) ? u.majors : [],
          }));
          setUniversities(list);

          const leftParam = searchParams.get("left");
          const rightParam = searchParams.get("right");
          if (leftParam && rightParam) {
            const l = list.find((u) => u.slug === leftParam);
            const r = list.find((u) => u.slug === rightParam);
            if (l && r) {
              setSelectedSlugs([l.slug, r.slug]);
              setSelectedMajors({
                [l.slug]: l.majors?.[0]?.name || "전공",
                [r.slug]: r.majors?.[0]?.name || "전공",
              });
              setEnrolledSlug(l.slug);
              setStep(2);
            }
          }
        }
      } catch (err) {
        console.error("[Register] Load error:", err);
      }
    };
    load();
  }, [searchParams]);

  const uniMap = useMemo(() => new Map(universities.map((u) => [u.slug, u])), [universities]);

  const selectedList = useMemo(
    () => selectedSlugs.map((s) => uniMap.get(s)).filter(Boolean) as RegisterUni[],
    [selectedSlugs, uniMap]
  );

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return universities.filter((u) => {
      if (regionFilter !== "ALL" && u.region !== regionFilter) return false;
      if (!q) return true;
      return (
        u.name.ko.toLowerCase().includes(q) ||
        u.name.en.toLowerCase().includes(q) ||
        u.name.zh.toLowerCase().includes(q) ||
        u.name.ja.toLowerCase().includes(q) ||
        u.shortName.toLowerCase().includes(q) ||
        u.country.toLowerCase().includes(q)
      );
    });
  }, [universities, regionFilter, search]);

  const toggleUniversity = (u: RegisterUni) => {
    setErrorMsg("");
    if (selectedSlugs.includes(u.slug)) {
      const next = selectedSlugs.filter((s) => s !== u.slug);
      setSelectedSlugs(next);
      if (enrolledSlug === u.slug) {
        setEnrolledSlug(next[0] || "");
      }
    } else {
      if (selectedSlugs.length >= 6) {
        setErrorMsg("최대 6개 대학까지 선택할 수 있습니다.");
        return;
      }
      setSelectedSlugs([...selectedSlugs, u.slug]);
      if (!selectedMajors[u.slug]) {
        setSelectedMajors((prev) => ({
          ...prev,
          [u.slug]: u.majors?.[0]?.name || "전공",
        }));
      }
      if (!enrolledSlug) setEnrolledSlug(u.slug);
    }
  };

  const applyPreset = (slugs: string[], enrolled: string, majors: Record<string, string>) => {
    setSelectedSlugs(slugs);
    setEnrolledSlug(enrolled);
    setSelectedMajors(majors);
    setErrorMsg("");
  };

  const toggleReason = (chip: string) => {
    setReasonTags((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : prev.length < 3 ? [...prev, chip] : prev
    );
  };

  const handleSubmit = async () => {
    if (selectedList.length < 2) {
      setErrorMsg("최소 2개 이상의 합격 대학을 선택해 주세요.");
      setStep(1);
      return;
    }
    const enrolledUni = uniMap.get(enrolledSlug) || selectedList[0];
    setSubmitting(true);
    setErrorMsg("");

    try {
      const admittedUniversities = selectedList.map((u) => u.name.ko);
      const admittedMajors: Record<string, string> = {};
      selectedList.forEach((u) => {
        admittedMajors[u.name.ko] = selectedMajors[u.slug] || u.majors?.[0]?.name || "전공";
      });

      const res = await fetch("/api/crossadmit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admittedUniversities,
          registeredUniversity: enrolledUni.name.ko,
          admittedSlugs: selectedList.map((u) => u.slug),
          registeredSlug: enrolledUni.slug,
          admittedMajors,
          registeredMajor: admittedMajors[enrolledUni.name.ko],
          reasonTags,
          quote: quote.trim() || `${enrolledUni.name.ko} 전공 커리큘럼과 진로 방향을 고려해 최종 등록했습니다.`,
          verified,
          year: 2027,
        }),
      });
      const json = await res.json();
      if (json.success && json.id) {
        router.push(`/card/${encodeURIComponent(json.id)}?new=1`);
      } else {
        setErrorMsg(json.error || "저장에 실패했습니다. 다시 시도해 주세요.");
      }
    } catch {
      setErrorMsg("네트워크 오류가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Header Banner */}
      <div className="nb-box bg-[#FDE047] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="bg-[#111111] text-[#A3E635] px-2 py-0.5 text-xs font-black">
            {t.contribBadge}
          </span>
          <h1 className="text-2xl font-black mt-1">복수합격 선택 기록하기</h1>
          <p className="text-xs font-bold text-[#111111]/80 mt-0.5">
            약 15초 만에 2027 입시 통계에 기여하고 깔끔한 개인 입시 기록 카드를 받으세요.
          </p>
        </div>

        <div className="flex gap-1.5">
          {([1, 2, 3] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                if (n > 1 && selectedSlugs.length < 2) {
                  setErrorMsg("최소 2개 대학을 선택해 주세요.");
                  return;
                }
                setStep(n);
              }}
              className={`nb-btn px-3 py-1.5 text-xs font-black cursor-pointer ${
                step === n ? "bg-[#111111] text-[#FDE047]" : "bg-white text-[#111111]"
              }`}
            >
              STEP {n}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-black">
        <span className="text-stone-600">빠른 예시 선택:</span>
        <button
          type="button"
          onClick={() =>
            applyPreset(["snu", "knu", "kaist"], "snu", {
              snu: "컴퓨터공학부",
              knu: "의예과",
              kaist: "전산학부",
            })
          }
          className="nb-btn bg-white px-2.5 py-1 cursor-pointer"
        >
          서울대·의예·KAIST
        </button>
        <button
          type="button"
          onClick={() =>
            applyPreset(["yonsei", "korea", "skku"], "yonsei", {
              yonsei: "경영학과",
              korea: "경영학과",
              skku: "경영학과",
            })
          }
          className="nb-btn bg-white px-2.5 py-1 cursor-pointer"
        >
          연세대·고려대·성균관대
        </button>
        <button
          type="button"
          onClick={() =>
            applyPreset(["stanford", "harvard", "mit"], "stanford", {
              stanford: "Computer Science",
              harvard: "Economics",
              mit: "EECS",
            })
          }
          className="nb-btn bg-white px-2.5 py-1 cursor-pointer"
        >
          Stanford · Harvard · MIT
        </button>
      </div>

      {errorMsg && (
        <div className="nb-box-sm bg-[#FF4D8D] text-white px-4 py-2.5 text-xs font-black">
          {errorMsg}
        </div>
      )}

      {/* STEP 1: Select 2-6 Admitted Universities & Majors */}
      {step === 1 && (
        <section className="nb-box bg-white p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black">STEP 1. 합격한 대학과 학과를 선택해 주세요 (2~6개)</h2>
              <p className="text-xs font-semibold text-stone-500">
                전 세계 120개국 {universities.length.toLocaleString() || "1,037"}개 수록 대학 중에서 검색해 담을 수 있습니다.
              </p>
            </div>
            <span className="bg-[#A3E635] border-2 border-[#111111] px-3 py-1 text-xs font-black tabular">
              선택됨 {selectedList.length} / 6
            </span>
          </div>

          {/* Selected Slots with Major Selectors */}
          <div className="bg-[#FFFBEB] border-[2.5px] border-dashed border-[#111111] p-4 space-y-2.5">
            <div className="text-xs font-black">내 합격 대학 목록 ({selectedList.length})</div>
            {selectedList.length === 0 ? (
              <p className="text-xs text-stone-500 font-semibold">아래에서 2개 이상 대학을 선택해 주세요.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {selectedList.map((u) => (
                  <div
                    key={u.slug}
                    className="bg-white border-2 border-[#111111] p-2.5 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black truncate">{pickText(u.name, lang)}</span>
                      <button
                        type="button"
                        onClick={() => toggleUniversity(u)}
                        className="bg-[#111111] text-white w-5 h-5 text-[11px] font-black cursor-pointer shrink-0"
                      >
                        ✕
                      </button>
                    </div>
                    <select
                      value={selectedMajors[u.slug] || u.majors?.[0]?.name || "자유전공"}
                      onChange={(e) =>
                        setSelectedMajors((prev) => ({ ...prev, [u.slug]: e.target.value }))
                      }
                      className="border border-[#111111] bg-[#FFFBEB] px-2 py-1 text-xs font-bold"
                    >
                      {(u.majors && u.majors.length > 0
                        ? u.majors
                        : [{ name: "자유전공", nameEn: "Undecided" }]
                      ).map((m, idx) => (
                        <option key={`${m.name}-${idx}`} value={m.name}>
                          {lang === "ko" ? m.name : m.nameEn || m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Search & Region Filter */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="대학명, 약칭, 국가 검색 (예: 서울대, Stanford, Oxford, 도쿄대)..."
                  className="w-full border-[2.5px] border-[#111111] bg-[#FFFBEB] pl-9 pr-3 py-2 text-xs font-bold"
                />
              </div>
              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                className="border-[2.5px] border-[#111111] bg-white px-3 py-2 text-xs font-black"
              >
                <option value="ALL">전 세계 ({universities.length.toLocaleString() || "1,037"})</option>
                <option value="KR">🇰🇷 한국</option>
                <option value="US">🇺🇸 미국</option>
                <option value="UK">🇬🇧 영국</option>
                <option value="EU">🇪🇺 유럽</option>
                <option value="JP">🇯🇵 일본</option>
                <option value="CN">🇨🇳 중국</option>
                <option value="IN">🇮🇳 인도</option>
                <option value="LATAM">🌎 중남미</option>
                <option value="ASIA">🌏 동남아·홍콩·대만</option>
                <option value="CA">🇨🇦 캐나다</option>
                <option value="AU">🇦🇺 호주·NZ</option>
                <option value="MEA">🌍 중동·아프리카</option>
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
              {filteredCatalog.map((u) => {
                const added = selectedSlugs.includes(u.slug);
                return (
                  <button
                    key={u.slug}
                    type="button"
                    onClick={() => toggleUniversity(u)}
                    className={`border-2 border-[#111111] p-2.5 text-left transition cursor-pointer ${
                      added ? "bg-[#FDE047] shadow-[3px_3px_0_#111]" : "bg-white hover:bg-stone-100"
                    }`}
                  >
                    <div className="flex justify-between text-[11px] font-black">
                      <span>{u.region}</span>
                      <span>{added ? "✓ 선택됨" : "+ 추가"}</span>
                    </div>
                    <div className="text-xs font-black mt-0.5 truncate">{pickText(u.name, lang)}</div>
                    <div className="text-[11px] font-semibold text-stone-500 truncate">{u.city}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (selectedList.length < 2) {
                  setErrorMsg("최소 2개 이상의 합격 대학을 선택해 주세요.");
                  return;
                }
                if (!selectedSlugs.includes(enrolledSlug)) {
                  setEnrolledSlug(selectedSlugs[0]);
                }
                setStep(2);
              }}
              className="nb-btn bg-[#111111] text-[#FDE047] px-6 py-3 text-sm font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>다음: 최종 등록 대학 선택</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: Pick Enrolled University */}
      {step === 2 && (
        <section className="nb-box bg-white p-5 space-y-5">
          <div>
            <h2 className="text-lg font-black">STEP 2. 최종 등록한 대학 1곳을 선택해 주세요</h2>
            <p className="text-xs font-semibold text-stone-600 mt-0.5">
              선택하지 않은 나머지 대학은 &apos;동시 합격(미등록)&apos;으로 차분하게 함께 통계에 반영됩니다.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {selectedList.map((u) => {
              const isPicked = u.slug === enrolledSlug;
              return (
                <button
                  key={u.slug}
                  type="button"
                  onClick={() => setEnrolledSlug(u.slug)}
                  className={`border-[3px] border-[#111111] p-4 text-left transition cursor-pointer ${
                    isPicked
                      ? "bg-[#A3E635] shadow-[5px_5px_0_#111]"
                      : "bg-stone-100 opacity-85 hover:opacity-100"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-black">
                    <span>
                      {u.shortName} · {u.country}
                    </span>
                    <span
                      className={`px-2 py-0.5 border border-[#111111] ${
                        isPicked ? "bg-[#111111] text-[#FDE047]" : "bg-white text-stone-600"
                      }`}
                    >
                      {isPicked ? t.enrolledLabel : t.admittedShort}
                    </span>
                  </div>
                  <div className="text-lg font-black mt-2">{pickText(u.name, lang)}</div>
                  <div className="text-xs font-bold text-stone-700 mt-0.5">
                    {selectedMajors[u.slug] || u.majors?.[0]?.name || "자유전공"}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="nb-btn bg-white px-4 py-2.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>대학 다시 고르기</span>
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="nb-btn bg-[#111111] text-[#FDE047] px-6 py-3 text-sm font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>다음: 선택 사유 입력</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: Optional Calm Reason & Verification */}
      {step === 3 && (
        <section className="nb-box bg-white p-5 space-y-5">
          <div>
            <h2 className="text-lg font-black">STEP 3. 후배들을 위한 간단한 선택 사유 (선택사항)</h2>
            <p className="text-xs font-semibold text-stone-600 mt-0.5">
              기록 완료 즉시 3종 스킨의 &apos;2027 입시 기록 카드&apos;가 생성됩니다.
            </p>
          </div>

          <div className="bg-[#FFFBEB] border-2 border-[#111111] p-4 flex flex-wrap justify-between gap-3">
            <div>
              <div className="text-xs font-black text-blue-700">{t.enrolledLabel}</div>
              <div className="text-lg font-black">
                {uniMap.get(enrolledSlug) ? pickText(uniMap.get(enrolledSlug)!.name, lang) : ""} (
                {selectedMajors[enrolledSlug] || ""})
              </div>
            </div>
            <div className="text-xs font-bold text-stone-600">
              {t.alsoAdmittedHeader}:{" "}
              {selectedList
                .filter((u) => u.slug !== enrolledSlug)
                .map((u) => pickText(u.name, lang))
                .join(" · ")}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-black">선택 사유 키워드 (최대 3개)</div>
            <div className="flex flex-wrap gap-2">
              {t.reasonChips.map((chip) => {
                const active = reasonTags.includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => toggleReason(chip)}
                    className={`nb-btn px-3 py-1.5 text-xs font-black cursor-pointer ${
                      active ? "bg-[#FDE047]" : "bg-white"
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-black block">간단한 선택 이유 (기록 카드 하단에 표시)</label>
            <input
              type="text"
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              placeholder="예: 전공 커리큘럼과 연구 환경, 장학 조건을 종합해 최종 등록을 결정했습니다."
              className="w-full border-[2.5px] border-[#111111] px-3.5 py-2.5 text-sm font-semibold bg-[#FFFBEB]"
            />
          </div>

          <div className="border-2 border-[#111111] bg-[#FEF9C3] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-black">
                  합격 인증 배지 (2-Tier 신뢰도 필터)
                  {verifiedUniversity && (
                    <span className="ml-2 bg-[#A3E635] border border-[#111111] px-1.5 py-0.5 text-[10px]">
                      @{verifiedUniversity.domain} 인증됨
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-stone-700">
                  {verifiedUniversity
                    ? `${verifiedUniversity.name} 공식 이메일 인증이 완료되어 인증 표본 통계에 자동 반영됩니다.`
                    : "대학 웹메일(.ac.kr / .edu) 인증 시 인증 통계(Verified Only)에 우선 반영됩니다."}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!verifiedUniversity && (
                <Link
                  href="/verify"
                  className="nb-btn bg-white px-3 py-2 text-xs font-black"
                >
                  학교 이메일 인증 →
                </Link>
              )}
              <button
                type="button"
                onClick={() => setVerified((v) => !v)}
                className={`nb-btn px-3.5 py-2 text-xs font-black cursor-pointer ${
                  verified ? "bg-[#A3E635]" : "bg-white"
                }`}
              >
                {verified ? "✓ 인증 배지 적용" : "일반 기록(미인증)"}
              </button>
            </div>
          </div>

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="nb-btn bg-white px-4 py-2.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>이전</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="nb-btn bg-[#111111] text-[#FDE047] px-6 py-3 text-sm font-black cursor-pointer"
            >
              {submitting ? "기록 저장 중..." : "기록 완료 및 입시 기록 카드 보기 →"}
            </button>
          </div>
        </section>
      )}

      <div className="text-center text-xs font-bold text-stone-500">
        이미 저장된 샘플 카드를 먼저 보시려면{" "}
        <Link href="/card" className="underline text-[#111111]">
          입시 기록 카드 스튜디오
        </Link>
        로 이동하세요.
      </div>
    </main>
  );
}

export default function CrossAdmitRegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="max-w-4xl mx-auto px-4 py-12">
          <div className="nb-box bg-white p-8 text-center text-sm font-black">로딩 중...</div>
        </main>
      }
    >
      <RegisterFlowInner />
    </Suspense>
  );
}
