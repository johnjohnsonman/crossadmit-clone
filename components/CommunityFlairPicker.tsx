"use client";

import { useEffect, useState } from "react";
import { GraduationCap, Check, ShieldCheck, X } from "lucide-react";
import { useApp } from "./AppContext";
import {
  buildFlairLabel,
  loadStoredUserFlair,
  saveStoredUserFlair,
  type StoredUserFlair,
} from "@/lib/userFlair";

export interface FlairSelection {
  enabled: boolean;
  label: string;
  verified: boolean;
}

export default function CommunityFlairPicker({
  isKo,
  compact = false,
  onChange,
}: {
  isKo: boolean;
  compact?: boolean;
  onChange: (sel: FlairSelection) => void;
}) {
  const { verifiedUniversity } = useApp();
  const [saved, setSaved] = useState<StoredUserFlair | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [editing, setEditing] = useState(false);
  const [primaryInput, setPrimaryInput] = useState("");
  const [secondaryInput, setSecondaryInput] = useState("");

  useEffect(() => {
    const existing = loadStoredUserFlair();
    if (existing) {
      const isVer = Boolean(existing.verified || verifiedUniversity);
      setSaved({ ...existing, verified: isVer });
      setPrimaryInput(existing.primary);
      setSecondaryInput(existing.secondary || "");
      setEnabled(true);
      onChange({ enabled: true, label: existing.label, verified: isVer });
    } else if (verifiedUniversity) {
      const autoLabel = isKo
        ? `${verifiedUniversity.shortName || verifiedUniversity.name} 인증`
        : `${verifiedUniversity.shortName || verifiedUniversity.name} Verified`;
      const autoFlair: StoredUserFlair = {
        primary: autoLabel,
        label: autoLabel,
        verified: true,
        updatedAt: new Date().toISOString(),
      };
      setSaved(autoFlair);
      setPrimaryInput(autoLabel);
      setEnabled(true);
      onChange({ enabled: true, label: autoLabel, verified: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verifiedUniversity]);

  const toggleEnabled = () => {
    if (!saved) {
      setEditing(true);
      return;
    }
    const next = !enabled;
    setEnabled(next);
    onChange({
      enabled: next,
      label: next ? saved.label : "",
      verified: next ? Boolean(saved.verified || verifiedUniversity) : false,
    });
  };

  const handleSave = () => {
    const label = buildFlairLabel(primaryInput, secondaryInput);
    if (!label) {
      saveStoredUserFlair(null);
      setSaved(null);
      setEnabled(false);
      setEditing(false);
      onChange({ enabled: false, label: "", verified: false });
      return;
    }
    const isVer = Boolean(verifiedUniversity);
    const nextFlair: StoredUserFlair = {
      primary: primaryInput.trim().slice(0, 26),
      ...(secondaryInput.trim() ? { secondary: secondaryInput.trim().slice(0, 24) } : {}),
      label,
      verified: isVer,
      updatedAt: new Date().toISOString(),
    };
    saveStoredUserFlair(nextFlair);
    setSaved(nextFlair);
    setEnabled(true);
    setEditing(false);
    onChange({ enabled: true, label: nextFlair.label, verified: isVer });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={toggleEnabled}
          className={`rounded-lg border px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
            enabled && saved
              ? saved.verified
                ? "bg-emerald-100 text-emerald-950 border-emerald-400"
                : "bg-[#FDE047] text-[#111111] border-[#111111]"
              : "bg-stone-50 text-stone-700 border-stone-200 hover:border-[#18181B] ca-chip-hover"
          }`}
        >
          {enabled && saved?.verified ? (
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <GraduationCap className="w-3.5 h-3.5 shrink-0" />
          )}
          {saved ? (
            <>
              <span className="truncate max-w-[230px]">{saved.label}</span>
              <span className="text-[10px] font-black opacity-75">
                {enabled ? (isKo ? "공개 중" : "Shown") : isKo ? "숨김" : "Hidden"}
              </span>
            </>
          ) : (
            <span>
              {compact
                ? isKo
                  ? "+ 내 학교 배지 오픈"
                  : "+ Show School Flair"
                : isKo
                ? "+ 내 합격·등록 학교 배지 오픈 (선택)"
                : "+ Open My Admitted / Enrolled School Flair (optional)"}
            </span>
          )}
        </button>

        {saved && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-[11px] font-bold text-stone-500 hover:text-[#111111] underline cursor-pointer"
          >
            {isKo ? "배지 수정" : "Edit"}
          </button>
        )}
      </div>

      {editing && (
        <div className="rounded-xl border border-stone-300 bg-[#FAFAF9] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black text-stone-700">
              {isKo
                ? "🎓 아이디 옆에 공개할 학교 배지 설정 (언제든 ON/OFF 가능)"
                : "🎓 Set Optional School Flair Next to Your Name (Toggle Anytime)"}
            </span>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-stone-400 hover:text-stone-700 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={primaryInput}
              onChange={(e) => setPrimaryInput(e.target.value.slice(0, 26))}
              placeholder={
                isKo
                  ? "등록/재학 학교 (예: 연세대 등록, UCLA 재학)"
                  : "Enrolled / Current (e.g. UCLA Student, Yonsei)"
              }
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold"
            />
            <input
              type="text"
              value={secondaryInput}
              onChange={(e) => setSecondaryInput(e.target.value.slice(0, 24))}
              placeholder={
                isKo
                  ? "합격/교환 학교 (선택 · 예: KAIST 합격, 고려대 교환)"
                  : "Admits / Exchange (optional · e.g. KU Exchange)"
              }
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-stone-500">
              {primaryInput.trim() || secondaryInput.trim()
                ? `${isKo ? "미리보기:" : "Preview:"} 🎓 ${buildFlairLabel(primaryInput, secondaryInput)}`
                : isKo
                ? "예: 🎓 연세대 등록 · KAIST 합격"
                : "e.g. 🎓 UCLA Student · Yonsei Exchange"}
            </span>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-lg bg-[#18181B] text-[#FDE047] px-3 py-1 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3 h-3" />
              <span>{isKo ? "적용" : "Apply"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
