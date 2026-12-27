import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const ALLOWED_TARGETS = new Set(["ko", "en", "ja", "zh-CN", "zh", "es", "fr", "de", "pt", "vi", "id", "th", "hi"]);
const TRANSLATE_CACHE = new Map<string, { ts: number; text: string; detectedLang?: string }>();
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { text?: string; target?: string };
    const rawText = String(body.text || "").trim().slice(0, 2400);
    if (!rawText) {
      return NextResponse.json({ success: false, error: "Empty text" }, { status: 400 });
    }

    let target = String(body.target || "ko").trim();
    if (target === "zh") target = "zh-CN";
    if (!ALLOWED_TARGETS.has(target)) target = "en";

    const cacheKey = `${target}|${rawText}`;
    const hit = TRANSLATE_CACHE.get(cacheKey);
    if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
      return NextResponse.json({
        success: true,
        translatedText: hit.text,
        detectedLang: hit.detectedLang,
        cached: true,
      });
    }

    const url =
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(target)}&dt=t&q=` +
      encodeURIComponent(rawText);

    const r = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; CrossAdmitTranslator/1.0)",
      },
      signal: AbortSignal.timeout(3500),
    });

    if (!r.ok) {
      return NextResponse.json({ success: false, error: "Translation unavailable" }, { status: 502 });
    }

    const json = (await r.json()) as unknown[];
    const segments = Array.isArray(json?.[0]) ? (json[0] as Array<[string, ...unknown[]]>) : [];
    const translatedText = segments
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : ""))
      .join("")
      .trim();
    const detectedLang = typeof json?.[2] === "string" ? json[2] : undefined;

    if (!translatedText) {
      return NextResponse.json({ success: false, error: "Empty translation" }, { status: 502 });
    }

    if (TRANSLATE_CACHE.size > 1200) {
      const firstKey = TRANSLATE_CACHE.keys().next().value;
      if (firstKey) TRANSLATE_CACHE.delete(firstKey);
    }
    TRANSLATE_CACHE.set(cacheKey, { ts: Date.now(), text: translatedText, detectedLang });

    return NextResponse.json({
      success: true,
      translatedText,
      detectedLang,
    });
  } catch (err) {
    console.error("[POST /api/community/translate]", err);
    return NextResponse.json({ success: false, error: "Translation failed" }, { status: 500 });
  }
}
