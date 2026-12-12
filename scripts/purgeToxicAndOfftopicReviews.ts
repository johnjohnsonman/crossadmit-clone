import fs from "fs";
import path from "path";

/**
 * Purges ALL profane, political, toxic, hate-speech, off-topic, or misclassified scraped posts
 * from data/all-admissions.json, data/crossadmit.json, and data/universities.json.
 */

const DATA_DIR = path.join(process.cwd(), "data");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");
const CA_PATH = path.join(DATA_DIR, "crossadmit.json");
const UNIS_PATH = path.join(DATA_DIR, "universities.json");

const TOXIC_PATTERNS: RegExp[] = [
  // Korean profanity, slurs, vulgarity (careful to avoid false positives like 한남대학교, 질러보지, 자지도)
  /(시발|씨발|씨팔|시팔|ㅅㅂ|ㅆㅂ|좆|ㅈ같|병신|ㅂㅅ|개새끼|새끼야|씹새|뒈지|뒤져|지랄|꺼져|닥쳐|미친놈|미친년|창녀|걸레년|야동|음란|대가리.*깨|병신국가|이딴.*국가|지구상에서\s*사라)/i,
  // Korean political rants / culture-war bait (completely off-topic for admissions!)
  /(페미니즘|김치녀|메갈|일베|틀딱|대깨|문재인|윤석열|이재명|박근혜|노무현|이명박|전두환|한미연합|군사훈련|원전\s*폐기|탈원전|난민|최저임금.*빈부|자영업자\s*폐업|빨갱이|토착왜구|종북|친일파|출산율\s*급감)/i,
  // Self-harm / extreme toxicity
  /(자살|죽고\s*싶|살기\s*싫|kill\s*myself|suicide)/i,
  // English hard profanity / slurs
  /\b(fuck|fucking|fucked|motherfucker|shit|bullshit|bitch|asshole|cunt|retard|retarded|nigger|faggot|whore|slut|porn|dickhead)\b/i,
];

function findToxicMatch(text: string): string | null {
  if (!text) return null;
  for (const rx of TOXIC_PATTERNS) {
    const m = text.match(rx);
    if (m) return m[0];
  }
  return null;
}

// Also catch obvious DCInside direction inversions or junk non-review rants
function isJunkDcPost(text: string, username?: string): string | null {
  const hay = text || "";
  const tox = findToxicMatch(hay);
  if (tox) return `TOXIC:${tox}`;
  // Short meaningless DCInside noise or non-admission posts
  if (username && /^dc_/i.test(username)) {
    if (hay.length < 18) return "DC_TOO_SHORT";
    if (/(ㅇㅇ|ㅋㅋㅋ.*ㅋㅋㅋ.*ㅋㅋㅋ|ㅎㅇ|ㅂㅂ)/.test(hay) && !/(합격|등록|선택|수시|정시|입학|장학|전공|학과|캠퍼스|취업|교수|커리큘럼|스펙|내신|수능)/.test(hay)) {
      return "DC_OFFTOPIC";
    }
  }
  return null;
}

async function main() {
  const adm = JSON.parse(fs.readFileSync(ADM_PATH, "utf-8")) as any[];
  const ca = JSON.parse(fs.readFileSync(CA_PATH, "utf-8")) as any[];
  const unis = JSON.parse(fs.readFileSync(UNIS_PATH, "utf-8")) as any[];

  const removedAdm: Array<{ id: string; reason: string; preview: string }> = [];
  const cleanAdm = adm.filter((a) => {
    const reason = isJunkDcPost(String(a.review || ""), String(a.username || ""));
    if (reason) {
      removedAdm.push({
        id: a.id,
        reason,
        preview: String(a.review || "").replace(/\s+/g, " ").slice(0, 90),
      });
      return false;
    }
    return true;
  });

  const removedCa: Array<{ id: string; reason: string; preview: string }> = [];
  const cleanCa = ca.filter((c) => {
    const text = `${c.quote || ""} ${c.review || ""}`;
    const reason = isJunkDcPost(text, String(c.username || c.id || ""));
    if (reason) {
      removedCa.push({
        id: c.id,
        reason,
        preview: text.replace(/\s+/g, " ").slice(0, 90),
      });
      return false;
    }
    // Check direction inversion: e.g. review says "의대 갔는데 / 의대 선택" while registeredSlug is NOT medical, or vice versa
    const regSlug = String(c.registeredSlug || "");
    const regName = String(c.registeredUniversity || "");
    if (
      /의대\s*(버리고|포기하고)\s*서울대/.test(text) &&
      regSlug !== "snu" &&
      !regName.includes("서울대")
    ) {
      removedCa.push({ id: c.id, reason: "DIRECTION_INVERSION", preview: text.slice(0, 90) });
      return false;
    }
    if (
      /서울대\s*(버리고|포기하고)\s*의대/.test(text) &&
      regSlug === "snu"
    ) {
      removedCa.push({ id: c.id, reason: "DIRECTION_INVERSION", preview: text.slice(0, 90) });
      return false;
    }
    return true;
  });

  let removedUniPosts = 0;
  for (const u of unis) {
    for (const key of ["freePosts", "careerPosts"] as const) {
      if (!Array.isArray(u[key])) continue;
      const before = u[key].length;
      u[key] = u[key].filter((p: any) => !findToxicMatch(`${p.title || ""} ${p.content || ""}`));
      removedUniPosts += before - u[key].length;
    }
    if (Array.isArray(u.lifeQA)) {
      const before = u.lifeQA.length;
      u.lifeQA = u.lifeQA.filter((q: any) => !findToxicMatch(`${q.q || ""} ${q.a || ""}`));
      removedUniPosts += before - u.lifeQA.length;
    }
  }

  fs.writeFileSync(ADM_PATH, JSON.stringify(cleanAdm, null, 2), "utf-8");
  fs.writeFileSync(CA_PATH, JSON.stringify(cleanCa, null, 2), "utf-8");
  if (removedUniPosts > 0) {
    fs.writeFileSync(UNIS_PATH, JSON.stringify(unis, null, 2), "utf-8");
  }

  console.log("=== TOXIC & OFF-TOPIC CONTENT PURGE COMPLETE ===");
  console.log({
    admBefore: adm.length,
    admRemoved: removedAdm.length,
    admAfter: cleanAdm.length,
    caBefore: ca.length,
    caRemoved: removedCa.length,
    caAfter: cleanCa.length,
    removedUniPosts,
  });

  console.log("\nSample Removed Admissions (up to 20):");
  for (const r of removedAdm.slice(0, 20)) {
    console.log(`  [ADM] ${r.id} (${r.reason}): ${r.preview}`);
  }
  console.log("\nSample Removed CrossAdmits (up to 20):");
  for (const r of removedCa.slice(0, 20)) {
    console.log(`  [CA] ${r.id} (${r.reason}): ${r.preview}`);
  }
}

main().catch((err) => {
  console.error("[purgeToxicAndOfftopicReviews] Fatal:", err);
  process.exit(1);
});
