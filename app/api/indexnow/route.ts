import { NextResponse } from "next/server";

const INDEXNOW_KEY = "crossadmit2026indexnowkey8f4a9c2e";
const HOST = "www.crossadmit.com";

/**
 * IndexNow Push Endpoint (Bing / ChatGPT Search / Yandex instant indexing)
 * POST /api/indexnow with x-admin-secret and { urls?: string[] }
 */
export async function POST(request: Request) {
  const adminKey = process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET;
  const headerKey = request.headers.get("x-admin-secret");
  if (adminKey && headerKey !== adminKey) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: { urls?: string[] } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const defaultUrls = [
    `https://${HOST}/`,
    `https://${HOST}/en`,
    `https://${HOST}/vs`,
    `https://${HOST}/raw`,
    `https://${HOST}/videos`,
    `https://${HOST}/study-in-korea`,
    `https://${HOST}/study-in-korea?lang=zh`,
    `https://${HOST}/study-in-korea?lang=ja`,
    `https://${HOST}/study-in-korea?lang=vi`,
    `https://${HOST}/llms.txt`,
    `https://${HOST}/en?region=LATAM`,
    `https://${HOST}/en?region=MEA`,
    `https://${HOST}/en?region=IN`,
    `https://${HOST}/vs/snu-vs-yonsei`,
    `https://${HOST}/vs/yonsei-vs-korea?lang=zh`,
    `https://${HOST}/vs/usp-vs-unicamp?lang=pt`,
    `https://${HOST}/vs/unam-vs-tec-monterrey?lang=es`,
    `https://${HOST}/vs/koc-vs-metu`,
    `https://${HOST}/vs/kaust-vs-kfupm`,
    `https://${HOST}/vs/iit-bombay-vs-iit-delhi`,
    `https://${HOST}/vs/nus-vs-ntu-sg`,
  ];

  const urlList = Array.isArray(body.urls) && body.urls.length > 0 ? body.urls : defaultUrls;

  try {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: HOST,
        key: INDEXNOW_KEY,
        keyLocation: `https://${HOST}/${INDEXNOW_KEY}.txt`,
        urlList,
      }),
      signal: AbortSignal.timeout(10000),
    });

    return NextResponse.json({
      success: res.ok || res.status === 202,
      status: res.status,
      submittedCount: urlList.length,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
