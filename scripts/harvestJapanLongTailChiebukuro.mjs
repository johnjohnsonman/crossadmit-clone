/**
 * Harvester 3 (v2 — Full 556 0-DB JP Sweep + Precision Hardened):
 * Yahoo! Japan 知恵袋 (100% REAL Japanese Mid-Tier & Regional University Outcomes)
 *
 * Targets ALL 0-DB less-famous / regional / mid-tier Japanese universities in `data/universities.json`
 * (日東駒専 / 産近甲龍 / 地方私大 / 女子大 / 地方国公立 / 工科大 / 芸大 / 医歯薬大 등).
 *
 * Precision rules (audited against live samples):
 * - REJECTS all hypothetical/chance-me/general Q&A ("合格できるレベル", "合格した場合", "受かりますか",
 *   "可能性", "偏差値いくつ", "合格最低点", "合格発表は", "勉強法", "参考書", "親戚", "友達", "評判").
 * - Maps Japanese "補欠合格でした / 補欠合格になり" accurately to `대기` (Waitlisted), NOT `합격`!
 * - Prevents hypothetical "落ちると/落ちたら" from inverting status to `불합격`.
 * - Extracts multi-admit pairs ("AとBに合格", "両方合格", "W合格") cleanly into `alsoAdmitted`.
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";

const OUT_PATH =
  (process.argv.find((a) => a.startsWith("--out=")) || "").split("=")[1] ||
  path.resolve(process.cwd(), "data", "_staged_jp_chiebukuro.json");
const MAX_SCHOOLS = Number((process.argv.find((a) => a.startsWith("--max-schools=")) || "").split("=")[1] || 560);
const MAX_PER_SCHOOL = Number((process.argv.find((a) => a.startsWith("--per-school=")) || "").split("=")[1] || 12);
const CONCURRENCY = Number((process.argv.find((a) => a.startsWith("--concurrency=")) || "").split("=")[1] || 6);
const UNQUOTED_MODE = process.argv.includes("--unquoted");
const PREV_PATH = (process.argv.find((a) => a.startsWith("--prev=")) || "").split("=")[1] || "";

const DATA_DIR = path.resolve(process.cwd(), "data");
const unis = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "universities.json"), "utf8"));
const existingAdms = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "all-admissions.json"), "utf8"));
const existingCas = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "crossadmit.json"), "utf8"));
const prevStaged = PREV_PATH && fs.existsSync(PREV_PATH) ? JSON.parse(fs.readFileSync(PREV_PATH, "utf8")) : [];

const existingIds = new Set([...existingAdms.map((a) => a.id), ...prevStaged.map((a) => a.id)]);
const dbCount = new Map();
for (const a of [...existingAdms, ...prevStaged]) {
  if (a.universitySlug) dbCount.set(a.universitySlug, (dbCount.get(a.universitySlug) || 0) + 1);
}
for (const c of existingCas) {
  if (c.enrolledSlug) dbCount.set(c.enrolledSlug, (dbCount.get(c.enrolledSlug) || 0) + 1);
  for (const s of c.admittedSlugs || []) dbCount.set(s, (dbCount.get(s) || 0) + 1);
}

const decodeHtml = (s) =>
  String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();

// Build Japanese university name index (longest kanji name first to prevent substring overlap)
const jpUnis = unis.filter((u) => u.countryCode === "JP" && u.name?.ja && /大学/.test(u.name.ja));
const jpBySlug = new Map(jpUnis.map((u) => [u.slug, u]));
const jpNameEntries = [];
const seenJaKey = new Set();

for (const u of jpUnis) {
  const ja = String(u.name.ja || "").trim();
  if (ja.length >= 3 && !seenJaKey.has(ja)) {
    seenJaKey.add(ja);
    jpNameEntries.push({ key: ja, uni: u });
  }
  if (
    ja.endsWith("大学") &&
    ja.length >= 4 &&
    !/^(国際|日本|東京|大阪|京都|中央|明治|法政|東洋|東海|中部|九州|東北|北海道|国立|公立|私立)大学$/.test(ja)
  ) {
    const short1 = ja.slice(0, -1); // e.g. 千葉工業大, 京都女子大
    if (short1.length >= 4 && !seenJaKey.has(short1)) {
      seenJaKey.add(short1);
      jpNameEntries.push({ key: short1, uni: u });
    }
  }
}
jpNameEntries.sort((a, b) => b.key.length - a.key.length);

// Select ALL 0-DB Japanese universities with clean Japanese names ending in 大学
const jpZeroTargets = jpUnis
  .filter((u) => (dbCount.get(u.slug) || 0) === 0)
  .filter((u) => {
    const ja = String(u.name.ja || "").trim();
    if (!ja.endsWith("大学")) return false;
    if (ja.length < 4 || ja.length > 20) return false;
    if (/国連|国際連合|防衛|気象|航空保安|職業能力|放送大学|サイバー大学/.test(ja)) return false;
    return true;
  })
  .sort((a, b) => {
    const score = (u) => {
      const ja = u.name.ja || "";
      let s = 0;
      if (!/大学院大学|短期大学/.test(ja)) s += 20;
      if (/県立|市立|公立|府立|都立|教育大学|工業大学|工科大学|芸術大学|女子大学|医科大学|薬科大学|歯科大学/.test(ja)) s += 15;
      if (ja.length <= 8) s += 12;
      if (u.logoUrl && !u.logoUrl.includes("ui-avatars")) s += 5;
      return s;
    };
    return score(b) - score(a);
  })
  .slice(0, MAX_SCHOOLS);

// Strict negative filter: hypothetical, pre-exam, advice, gossip, third-party, logistics-only
const NEGATIVE_RE =
  /合格した場合|受かった場合|合格したら|受かったら|受かりますか|受かるでしょうか|受かる確率|合格できますか|合格できるでしょうか|合格できるレベル|合格できるか|合格するには|合格するため|合格したい|合格目指|可能性はありますか|可能性ありますか|狙えますか|合格最低点|合格点|合格ライン|合格発表について|合格発表は|発表日|合否発表|について質問|おすすめ|参考書|過去問|赤本|勉強法|偏差値(?:いくつ|は|って)|倍率|オープンキャンパス|学費はいくら|評判|やばい|Fラン|恥ずかしい|就職率|キャンパスライフ|バイト|サークル|親戚|友人|友達|知人|先輩|後輩|同級生|尊敬する|芸能人|有名人|ウカロ|もし.*合格|仮に.*合格|不合格だったら|受験予定です|受ける予定です|志望しています|志望してます|目指しています|目指してます|どちらを受ける|どっちを受ける|併願校として.*どう|滑り止めとして.*どう|どのくらい(?:のレベル|必要|あれば)/;

// Explicit WAITLIST (Japanese "補欠合格でした / 補欠合格になり" = waitlisted, NOT confirmed admit!)
const WAITLIST_RE =
  /補欠合格(?:でした|になり|になった|候補|待ち|の連絡は|の連絡って)|補欠(?:でした|になった|になり|候補|待ち|です。)|追加合格候補(?:になりました|でした|者になり)/;

// Explicit CONFIRMED ADMIT (past-tense outcome only; explicitly excludes "合格できる/合格する/合格したい")
const ACCEPTED_RE =
  /(?:に|へ|の|を|から)合格しました|(?:に|へ|の|を|から)合格した(?:のですが|んですが|けど|ものの|者です|ものです|ので|ため|！|。|、)|合格を(?:貰い|もらい|貰っ|もらっ|いただ|頂)|に受かりました|に受かった(?:のですが|んですが|けど|ので|！|。|、)|に受かることができ|W合格|ダブル合格|両方(?:とも)?合格|両方(?:とも)?受か|どちらも合格|併願(?:で)?合格|(?:公募|指定校|学校)推薦(?:に|で)合格(?:しました|した|を)|総合型(?:選抜)?(?:に|で)合格(?:しました|した|を)|一般(?:入試|選抜)(?:に|で)合格(?:しました|した|を)|共通テスト利用(?:に|で)合格(?:しました|した|を)|繰り上げ合格(?:しました|になり|になった|が来)|補欠から繰り上げ/;

// Explicit REJECTED (past-tense actual rejection; never triggers on hypothetical "落ちると/落ちたら")
const REJECTED_RE =
  /(?:に|へ)不合格でした|不合格になった|不合格になり|に落ちました|に落ちた(?:のですが|んですが|けど|ので|。|！)(?!ら)|全落ち|惨敗しました/;

const MULTI_ADMIT_RE =
  /W合格|ダブル合格|両方(?:とも)?合格|両方(?:とも)?受か|どちらも合格|どちらに進学|どっちに進学|どっちに行く|どちらに行く|どちらがいい|どっちがいい|どちらの大学|迷って(?:います|ます)|合格をもらい|合格を貰い|合格をいただ|合格を頂|併願合格|大学と[^。]{2,18}(?:大学|大)(?:に|から|の)合格/;

function extractMajor(text) {
  const m = text.match(
    /(法学部|経済学部|経営学部|商学部|文学部|人文学部|理工学部|工学部|情報学部|情報工学部|システム理工学部|創造工学部|建築学部|医学部|歯学部|薬学部|看護学部|保健医療学部|教育学部|国際学部|国際関係学部|外国語学部|芸術学部|美術学部|デザイン学部|農学部|獣医学部|生命科学部|理学部|社会学部|現代社会学部|心理学部|福祉学部|社会福祉学部|総合政策学部|政策学部|スポーツ科学部|体育学部|家政学部|生活科学部|栄養学部)/
  );
  return m ? m[1] : "学部一般";
}

function extractTrack(text) {
  if (/指定校推薦/.test(text)) return "指定校推薦";
  if (/公募推薦/.test(text)) return "公募推薦";
  if (/学校推薦/.test(text)) return "学校推薦型選抜";
  if (/推薦入試|推薦で/.test(text)) return "推薦入試";
  if (/総合型|AO入試|AO受験/.test(text)) return "総合型選抜(AO)";
  if (/共通テスト利用|センター利用/.test(text)) return "共通テスト利用";
  if (/大学院|修士|博士/.test(text)) return "大学院入試";
  if (/編入/.test(text)) return "編入学";
  return "一般入試";
}

function parseDateYear(dtStr) {
  const m = String(dtStr || "").match(/(20[012]\d)\/(\d{1,2})\/(\d{1,2})/);
  if (!m) return { yr: 0, iso: "" };
  const yr = Number(m[1]);
  const mo = String(m[2]).padStart(2, "0");
  const dy = String(m[3]).padStart(2, "0");
  return { yr, iso: `${yr}-${mo}-${dy}T09:00:00.000Z` };
}

function findMentionedJpUniversities(text) {
  const found = [];
  const seenSlug = new Set();
  let masked = text;
  for (const { key, uni } of jpNameEntries) {
    if (masked.includes(key)) {
      if (!seenSlug.has(uni.slug)) {
        seenSlug.add(uni.slug);
        found.push(uni);
      }
      masked = masked.split(key).join("＿".repeat(key.length));
    }
  }
  return found;
}

async function searchChiebukuro(query) {
  const url = `https://chiebukuro.yahoo.co.jp/search?p=${encodeURIComponent(query)}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          "Accept-Language": "ja,en;q=0.5",
        },
      });
      clearTimeout(timer);
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
        continue;
      }
      if (!res.ok) return [];
      const html = await res.text();
      const blocks = html.split("__listItem__").slice(1);
      const items = [];
      for (const b of blocks) {
        const t = b.match(/question_detail\/(q\d+)[^>]*>([\s\S]*?)<\/a>/);
        if (!t) continue;
        const s = b.match(/__summary__[^>]*>([\s\S]*?)<\/p>/);
        const dt = b.match(/質問日時：<\/span><span>([^<]+)</);
        items.push({
          qid: t[1],
          title: decodeHtml(t[2]),
          summary: s ? decodeHtml(s[1]) : "",
          date: dt ? dt[1].trim() : "",
        });
      }
      return items;
    } catch {
      await new Promise((r) => setTimeout(r, 900));
    }
  }
  return [];
}

function classifyItem(item, targetUni) {
  const fullText = `${item.title} ${item.summary}`.replace(/\s+/g, " ").trim();
  if (fullText.length < 18) return null;
  if (NEGATIVE_RE.test(fullText)) return null;

  const mentioned = findMentionedJpUniversities(fullText);
  if (!mentioned.some((u) => u.slug === targetUni.slug)) return null;

  const targetJa = targetUni.name.ja;
  const targetShort = targetJa.slice(0, -1);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const targetPat = `(?:${esc(targetJa)}|${esc(targetShort)})`;

  let status = null;
  if (WAITLIST_RE.test(fullText) && !/繰り上げ合格しました|繰り上げ合格が来/.test(fullText)) {
    status = "대기";
  } else if (ACCEPTED_RE.test(fullText)) {
    // Only flip to 불합격 if target specifically has past-tense actual rejection ("Xに落ちました / Xは不合格でした")
    const rejTargetRe = new RegExp(`${targetPat}(?:に|は|が|も|を).{0,10}(?:落ちました|落ちた(?:のですが|んですが|けど|ので|。)|不合格でした|不合格になっ)`);
    if (rejTargetRe.test(fullText)) status = "불합격";
    else status = "합격";
  } else if (REJECTED_RE.test(fullText)) {
    status = "불합격";
  }
  if (!status) return null;

  const { yr, iso } = parseDateYear(item.date);
  if (yr < 2012 || yr > 2026) return null;

  // Multi-admit extraction ONLY when text explicitly indicates multiple admits & target is admitted
  let alsoAdmitted = undefined;
  if (status === "합격" && MULTI_ADMIT_RE.test(fullText) && mentioned.length >= 2) {
    const others = mentioned
      .filter((u) => u.slug !== targetUni.slug)
      .filter((u) => {
        const oJa = u.name.ja;
        const oShort = oJa.slice(0, -1);
        const badO = new RegExp(`(?:${esc(oJa)}|${esc(oShort)})(?:に|は|が|も|を).{0,14}(?:落ち|不合格|志望|目指|受ける|受験予定)`);
        return !badO.test(fullText);
      })
      .slice(0, 3)
      .map((u) => u.name.ko || u.name.ja || u.name.en);
    if (others.length > 0) alsoAdmitted = others;
  }

  let review = item.title;
  if (item.summary && !item.title.includes(item.summary.slice(0, 20))) {
    review = `${item.title} ${item.summary}`;
  }
  review = review.replace(/\.{3,}$/g, "").replace(/\s+/g, " ").trim().slice(0, 280);

  return {
    status,
    year: yr,
    createdAt: iso,
    major: extractMajor(fullText),
    admissionType: extractTrack(fullText),
    review,
    alsoAdmitted,
  };
}

async function main() {
  console.log(`=== HARVESTER 3 (v2): YAHOO! JAPAN CHIEBUKURO (${jpZeroTargets.length} 0-DB Japanese universities, concurrency=${CONCURRENCY}) ===`);

  const staged = [];
  const addedBySlug = new Map();
  const seenQidSchool = new Set();
  let completed = 0;

  let idx = 0;
  async function worker() {
    while (idx < jpZeroTargets.length) {
      const u = jpZeroTargets[idx++];
      const ja = u.name.ja;

      const shortJa = ja.endsWith("大学") && ja.length >= 4 ? ja.slice(0, -1) : ja;
      const queries = UNQUOTED_MODE
        ? [`"${ja}" 合格`, `"${shortJa}" 合格しました`]
        : [
            `"${ja}" "合格しました"`,
            `"${ja}" "受かりました"`,
            `"${ja}" "合格したのですが" OR "W合格" OR "両方合格" OR "補欠合格"`,
          ];

      const seenLocalQ = new Set();
      let countForSchool = addedBySlug.get(u.slug) || 0;

      for (const q of queries) {
        if (countForSchool >= MAX_PER_SCHOOL) break;
        const items = await searchChiebukuro(q);
        for (const item of items) {
          if (countForSchool >= MAX_PER_SCHOOL) break;
          if (seenLocalQ.has(item.qid)) continue;
          seenLocalQ.add(item.qid);

          const keyQS = `${item.qid}|${u.slug}`;
          if (seenQidSchool.has(keyQS)) continue;

          const parsed = classifyItem(item, u);
          if (!parsed) continue;

          const hash = crypto.createHash("sha1").update(`yj|${item.qid}|${u.slug}`).digest("hex").slice(0, 12);
          const id = `yj-jp-${hash}`;
          if (existingIds.has(id)) continue;

          seenQidSchool.add(keyQS);
          existingIds.add(id);

          const rec = {
            id,
            university: u.name.ko || u.name.ja || u.name.en,
            universityEn: u.name.en,
            universitySlug: u.slug,
            major: parsed.major,
            year: parsed.year,
            admissionType: parsed.admissionType,
            status: parsed.status,
            createdAt: parsed.createdAt,
            source: "archive",
            username: `jp_${item.qid.slice(-6)}`,
            ...(parsed.alsoAdmitted ? { alsoAdmitted: parsed.alsoAdmitted } : {}),
            review: parsed.review,
            likes: 0,
            comments: [],
          };

          staged.push(rec);
          countForSchool++;
          addedBySlug.set(u.slug, countForSchool);
        }
        await new Promise((r) => setTimeout(r, 120));
      }

      completed++;
      if (completed % 60 === 0 || completed === jpZeroTargets.length) {
        console.log(`Progress ${completed}/${jpZeroTargets.length} | JP 0-DB schools lit up: ${addedBySlug.size} | staged records: ${staged.length}`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(staged), "utf8");

  const statusCounts = {};
  let multiAdmit = 0;
  for (const r of staged) {
    statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
    if (r.alsoAdmitted?.length) multiAdmit++;
  }
  console.log(`\nDONE! Staged ${staged.length} REAL Yahoo! Japan outcomes across ${addedBySlug.size} previously 0-DB Japanese universities -> ${OUT_PATH}`);
  console.log("Statuses:", statusCounts, "| Multi-admit (alsoAdmitted):", multiAdmit);
  console.log("Sample newly lit-up JP universities:", [...addedBySlug.entries()].slice(0, 30).map(([s, n]) => `${jpBySlug.get(s)?.name?.ja}(${s}:+${n})`).join(", "));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
