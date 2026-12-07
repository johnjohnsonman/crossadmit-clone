/**
 * Security & Input Sanitization Utilities
 * Protects UGC endpoints against stored XSS, control-character injection, and payload flooding.
 */

export function sanitizeUserText(input: unknown, maxLen = 500): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/\u0000/g, "")
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/on\w+\s*=/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function sanitizeStringArray(input: unknown, maxItems = 12, maxItemLen = 80): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const item of input) {
    const clean = sanitizeUserText(item, maxItemLen);
    if (clean) out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function sanitizeRecordMap(
  input: unknown,
  maxKeys = 12,
  maxValLen = 80
): Record<string, string> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const out: Record<string, string> = {};
  let count = 0;
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (count >= maxKeys) break;
    const ck = sanitizeUserText(k, 100);
    const cv = sanitizeUserText(v, maxValLen);
    if (ck && cv) {
      out[ck] = cv;
      count++;
    }
  }
  return out;
}
