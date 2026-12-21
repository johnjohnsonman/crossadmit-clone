/**
 * Shared quality & authenticity helpers for sorting and quote selection.
 * NEVER deletes records — only prioritizes genuine human-authored essays at the top
 * and demotes old Reddit question/advice noise to the bottom.
 */

const GENUINE_ID_RX =
  /^(?:user-|legacy-|real-rdt-|bridge-(?:v2|v3|v4|v5|g20)|v2[a-z]?-|v3[a-z]?-|v4[a-z]?-|v5[a-z]?-|g20-)/i;

const QUESTION_NOISE_START_RX =
  /^(?:question\b|help\b|advice\b|chance\s*me\b|chances?\b|odds\s+of\b|should\s+i\b|would\s+you\b|could\s+i\b|can\s+i\b|is\s+it\s+worth\b|how\s+(?:to|do|hard|likely)\b|when\s+do\b|where\s+should\b|which\s+(?:one|school|college|univ)\b|anyone\s+else\b|any\s+(?:advice|tips)\b|considering\s+a\s+transfer\b|thinking\s+(?:about|of)\s+(?:transfer|apply)\b|what\s+are\s+my\s+chances\b|need\s+advice\b)/i;

const OUTCOME_SIGNAL_RX =
  /\b(?:accepted|admitted|committed|enrolled|attending|chose|chosen|decided\s+on|final\s+decision|decisions?:|results?:|rejected|waitlisted|got\s+into|heading\s+to)\b|(?:합격|등록|최종\s*선택|진학|추합|예비)/i;

export function isUserSubmissionId(id?: string): boolean {
  if (!id) return false;
  return /^(?:user-ca-|user-adm-|user-)/i.test(id);
}

export function isGenuineHumanRecord(id?: string, sourceLabel?: string): boolean {
  if (id && GENUINE_ID_RX.test(id)) return true;
  if (sourceLabel && /^r\//i.test(sourceLabel.trim())) return true;
  return false;
}

export function isQuestionNoiseReview(review?: string | null): boolean {
  if (!review) return false;
  const trimmed = review.trim();
  if (!trimmed) return false;
  if (QUESTION_NOISE_START_RX.test(trimmed)) return true;
  // Short standalone question without explicit admission outcome language
  if (trimmed.length <= 160 && trimmed.endsWith("?") && !OUTCOME_SIGNAL_RX.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Priority boost used in default LiveWire & VS sorting:
 * - Real user submissions (+25)
 * - Genuine human essays (legacy-*, real-rdt-*, real Reddit results) (+14 with review, +6 without)
 * - Question/advice noise (-25, pushed to bottom without deleting the record or URL)
 */
export function getReviewQualityBoost(
  id?: string,
  review?: string | null,
  sourceLabel?: string
): number {
  const cleanReview = (review || "").trim();
  if (isQuestionNoiseReview(cleanReview)) return -25;
  if (isUserSubmissionId(id)) return 25;
  if (isGenuineHumanRecord(id, sourceLabel)) {
    return cleanReview.length >= 18 ? 14 : 6;
  }
  return 0;
}
