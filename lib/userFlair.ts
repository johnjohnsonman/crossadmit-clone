export const USER_FLAIR_STORAGE_KEY = "ca_user_flair_v1";

export interface StoredUserFlair {
  /** Primary enrolled or current school label (e.g. "연세대 등록", "UCLA Student") */
  primary: string;
  /** Optional secondary admitted / exchange info (e.g. "KAIST 합격", "고려대 교환 예정") */
  secondary?: string;
  /** Pre-formatted compact display badge (max 48 chars) */
  label: string;
  /** True ONLY if backed by verified .ac.kr / .edu email */
  verified?: boolean;
  updatedAt: string;
}

export function buildFlairLabel(primary: string, secondary?: string): string {
  const p = primary.trim().slice(0, 26);
  const s = (secondary || "").trim().slice(0, 24);
  if (!p && !s) return "";
  if (p && s) return `${p} · ${s}`.slice(0, 52);
  return (p || s).slice(0, 52);
}

export function loadStoredUserFlair(): StoredUserFlair | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_FLAIR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredUserFlair>;
    if (!parsed || typeof parsed.label !== "string" || !parsed.label.trim()) return null;
    return {
      primary: String(parsed.primary || parsed.label).slice(0, 26),
      secondary: parsed.secondary ? String(parsed.secondary).slice(0, 24) : undefined,
      label: parsed.label.trim().slice(0, 52),
      verified: Boolean(parsed.verified),
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveStoredUserFlair(flair: StoredUserFlair | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!flair || !flair.label.trim()) {
      window.localStorage.removeItem(USER_FLAIR_STORAGE_KEY);
    } else {
      window.localStorage.setItem(USER_FLAIR_STORAGE_KEY, JSON.stringify(flair));
    }
  } catch {
    // ignore storage errors
  }
}

export function saveFlairFromSubmission(params: {
  enrolledShort: string;
  otherAdmittedShorts: string[];
  primaryStatus: "등록" | "합격" | "대기" | "지원" | "불합격";
  isKo: boolean;
  verified?: boolean;
}): StoredUserFlair {
  const { enrolledShort, otherAdmittedShorts, primaryStatus, isKo, verified } = params;
  let primary = "";
  let secondary = "";

  if (primaryStatus === "등록" || primaryStatus === "합격") {
    primary = isKo ? `${enrolledShort} 등록` : `${enrolledShort} Enrolled`;
    if (otherAdmittedShorts.length === 1) {
      secondary = isKo
        ? `${otherAdmittedShorts[0]} 합격`
        : `${otherAdmittedShorts[0]} Admit`;
    } else if (otherAdmittedShorts.length >= 2) {
      secondary = isKo
        ? `${otherAdmittedShorts[0]} 외 ${otherAdmittedShorts.length}곳 합격`
        : `+${otherAdmittedShorts.length} Admits`;
    }
  } else {
    const statusLabel =
      primaryStatus === "대기"
        ? isKo
          ? "대기"
          : "WL"
        : primaryStatus === "불합격"
        ? isKo
          ? "지원 경험"
          : "Applied"
        : isKo
        ? "지원"
        : "Applicant";
    primary = `${enrolledShort} ${statusLabel}`;
  }

  const flair: StoredUserFlair = {
    primary,
    ...(secondary ? { secondary } : {}),
    label: buildFlairLabel(primary, secondary),
    verified: Boolean(verified),
    updatedAt: new Date().toISOString(),
  };
  saveStoredUserFlair(flair);
  return flair;
}
