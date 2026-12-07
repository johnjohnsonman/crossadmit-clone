"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Building2, Database, FilePlus2 } from "lucide-react";
import type { CrossAdmitSubmission } from "@/lib/types";

export default function RecordCardStudio({
  submissionId,
  isNew = false,
}: {
  submissionId?: string;
  isNew?: boolean;
}) {
  const [record, setRecord] = useState<CrossAdmitSubmission | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const url = submissionId
          ? `/api/crossadmit?submissionId=${encodeURIComponent(submissionId)}`
          : `/api/crossadmit?verified=false`;
        const res = await fetch(url);
        const json = await res.json();
        if (json.success) {
          if (json.submission) setRecord(json.submission);
          else if (Array.isArray(json.recentSubmissions) && json.recentSubmissions[0]) {
            setRecord(json.recentSubmissions[0]);
          }
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [submissionId]);

  if (loading) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-12">
        <div className="nb-box bg-white p-8 text-center text-sm font-black text-stone-500">
          입시 기록을 불러오는 중입니다...
        </div>
      </main>
    );
  }

  if (!record) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-12 space-y-4 text-center">
        <div className="nb-box bg-white p-8 space-y-3">
          <p className="text-sm font-black text-[#111111]">해당 기록을 찾을 수 없습니다.</p>
          <Link
            href="/raw?sort=latest"
            className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black inline-flex items-center gap-1.5"
          >
            <Database className="w-3.5 h-3.5" />
            <span>전체 로우 데이터 보기</span>
          </Link>
        </div>
      </main>
    );
  }

  const alsoAdmitted = record.admittedUniversities.filter(
    (u) => u !== record.registeredUniversity
  );
  const enrolledSlug = record.registeredSlug;

  return (
    <main className="max-w-2xl mx-auto px-4 py-8 space-y-5">
      {isNew && (
        <div className="rounded-xl border-2 border-[#18181B] bg-[#FEF9C3] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-black">
          <span>✓ 입시 데이터베이스에 기록이 정상 반영되었습니다.</span>
          <Link
            href={`/raw?sort=latest&submitted=${encodeURIComponent(record.id)}`}
            className="underline text-[#111111] inline-flex items-center gap-1"
          >
            <span>로우 데이터 최신순 보기</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      <article className="nb-box bg-white p-6 space-y-5">
        <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-3">
          <span className="text-xs font-black bg-[#18181B] text-[#FDE047] px-2.5 py-1 rounded">
            {record.year} ADMISSION RECORD
          </span>
          <span className="text-xs font-bold text-stone-500 tabular">
            {record.admittedUniversities.length}개교 복수합격
          </span>
        </div>

        <div className="space-y-1">
          <div className="text-[11px] font-black text-stone-500">최종 등록 대학</div>
          <h1 className="text-2xl font-black text-[#111111]">{record.registeredUniversity}</h1>
          <p className="text-sm font-bold text-stone-600">{record.registeredMajor || "전공 미지정"}</p>
        </div>

        {alsoAdmitted.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-stone-100">
            <div className="text-xs font-black text-stone-500">
              동시 합격 대학 ({alsoAdmitted.length})
            </div>
            <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
              {alsoAdmitted.map((u) => (
                <div
                  key={u}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-[#FAFAF9] text-xs font-bold"
                >
                  <span className="text-[#111111]">
                    {u}
                    {record.admittedMajors?.[u] ? ` · ${record.admittedMajors[u]}` : ""}
                  </span>
                  <span className="text-[11px] font-black text-stone-500">합격</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(record.review || record.quote) && (
          <blockquote className="border-l-2 border-stone-300 pl-3.5 text-sm text-stone-700 leading-relaxed">
            {record.review || record.quote}
          </blockquote>
        )}

        <div className="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/raw?sort=latest&submitted=${encodeURIComponent(record.id)}`}
            className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black inline-flex items-center gap-1.5"
          >
            <Database className="w-3.5 h-3.5" />
            <span>로우 데이터 최신순 보기</span>
          </Link>
          <div className="flex items-center gap-2">
            {enrolledSlug && (
              <Link
                href={`/univ/${enrolledSlug}`}
                className="nb-btn bg-white px-3.5 py-2 text-xs font-black inline-flex items-center gap-1"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>학교 라운지</span>
              </Link>
            )}
            <Link
              href="/crossadmit/register"
              className="nb-btn bg-white px-3.5 py-2 text-xs font-black inline-flex items-center gap-1"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>새 기록 추가</span>
            </Link>
          </div>
        </div>
      </article>
    </main>
  );
}
