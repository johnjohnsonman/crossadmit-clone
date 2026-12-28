import fs from "fs";
import path from "path";
import {
  isRoboticOrGenericHandle,
  pickRealisticHandle,
} from "../lib/realisticHandles";
import type { CommunityLocaleKey } from "../lib/communityTypes";

function detectLocale(text: string, countryCode?: string): CommunityLocaleKey {
  if (/[가-힣]/.test(text)) return "ko";
  if (/[\u3040-\u30FF]/.test(text)) return "ja";
  if (/[\u4E00-\u9FFF]/.test(text) && !/[A-Za-z]{12,}/.test(text)) return "zh";
  if (countryCode === "JP" && /[\u4E00-\u9FFF]/.test(text)) return "ja";
  return "en";
}

// 1. Humanize ALL handles in lib/communityHumanSeed.ts (keep ~12% natural 익명/匿名/anon in comments only, replace every topic-summary handle!)
function humanizeCommunityHumanSeed() {
  const filePath = path.join(process.cwd(), "lib", "communityHumanSeed.ts");
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);

  let currentPostId = "hm-0";
  let currentLocale: CommunityLocaleKey = "ko";
  let commentIdx = 0;
  let replaced = 0;

  const out = lines.map((line) => {
    const idMatch = line.match(/id:\s*"([^"]+)"/);
    if (idMatch) {
      currentPostId = idMatch[1];
      commentIdx = 0;
    }
    const locMatch = line.match(/locale:\s*"(ko|en|ja|zh)"/);
    if (locMatch) {
      currentLocale = locMatch[1] as CommunityLocaleKey;
    }

    // Post-level author line: `    author: "...",`
    if (/^\s{4}author:\s*"[^"]+",\s*$/.test(line)) {
      const nextHandle = pickRealisticHandle(`hm-post-${currentPostId}`, currentLocale, {
        allowAnon: false,
        salt: "human-seed-post",
      });
      replaced++;
      return line.replace(/author:\s*"[^"]+"/, `author: "${nextHandle}"`);
    }

    // Comment-level author inline: `{ author: "...", role: ...`
    if (/\{\s*author:\s*"[^"]+"/.test(line)) {
      commentIdx++;
      // Keep ~10% natural anonymous comments for authentic forum feel
      const nextHandle = pickRealisticHandle(
        `hm-cmt-${currentPostId}-${commentIdx}`,
        currentLocale,
        { allowAnon: true, salt: "human-seed-cmt" }
      );
      replaced++;
      return line.replace(/author:\s*"[^"]+"/, `author: "${nextHandle}"`);
    }

    return line;
  });

  fs.writeFileSync(filePath, out.join("\n"), "utf8");
  console.log(`[humanize] lib/communityHumanSeed.ts: updated ${replaced} post/comment handles`);
}

// 2. Humanize ALL handles in lib/decisionPolls.ts
function humanizeDecisionPolls() {
  const filePath = path.join(process.cwd(), "lib", "decisionPolls.ts");
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);

  let currentPollId = "poll-0";
  let isGlobalOnly = false;
  let commentIdx = 0;
  let replaced = 0;

  const out = lines.map((line) => {
    const idMatch = line.match(/^\s{4}id:\s*"(poll-[^"]+)"/);
    if (idMatch) {
      currentPollId = idMatch[1];
      commentIdx = 0;
      isGlobalOnly = false;
    }
    if (/category:\s*"global"/.test(line)) {
      isGlobalOnly = true;
    }

    // Poll author line: `    author: "...",`
    if (/^\s{4}author:\s*"[^"]+",\s*$/.test(line)) {
      const loc: CommunityLocaleKey = isGlobalOnly ? "en" : "ko";
      const nextHandle = pickRealisticHandle(`dp-${currentPollId}`, loc, {
        allowAnon: false,
        salt: "poll-post",
      });
      replaced++;
      return line.replace(/author:\s*"[^"]+"/, `author: "${nextHandle}"`);
    }

    // Seed comment author: multiline (`        author: "...",`) OR inline (`{ author: "...", textKo:`)
    if (/^\s{8}author:\s*"[^"]+",\s*$/.test(line) || /\{\s*author:\s*"[^"]+",\s*textKo:/.test(line)) {
      commentIdx++;
      const loc: CommunityLocaleKey = isGlobalOnly && commentIdx % 2 === 0 ? "en" : "ko";
      const nextHandle = pickRealisticHandle(`dpc-${currentPollId}-${commentIdx}`, loc, {
        allowAnon: true,
        salt: "poll-cmt",
      });
      replaced++;
      return line.replace(/author:\s*"[^"]+"/, `author: "${nextHandle}"`);
    }

    return line;
  });

  fs.writeFileSync(filePath, out.join("\n"), "utf8");
  console.log(`[humanize] lib/decisionPolls.ts: updated ${replaced} poll/comment handles`);
}

// 3. Humanize robotic handles inside data/universities.json (freePosts, careerPosts, lifeQA + commentLists)
function humanizeUniversitiesJson() {
  const filePath = path.join(process.cwd(), "data", "universities.json");
  const unis = JSON.parse(fs.readFileSync(filePath, "utf8"));

  let fpFixed = 0;
  let fpCmtFixed = 0;
  let qaFixed = 0;
  let cpFixed = 0;

  for (const u of unis) {
    for (const p of u.freePosts || []) {
      const loc = detectLocale(`${p.title || ""} ${p.content || ""}`, u.countryCode);
      if (isRoboticOrGenericHandle(p.user)) {
        p.user = pickRealisticHandle(`uni-fp-${u.slug}-${p.id}`, loc, { allowAnon: false });
        fpFixed++;
      }
      for (let i = 0; i < (p.commentList || []).length; i++) {
        const c = p.commentList[i];
        if (isRoboticOrGenericHandle(c.user)) {
          c.user = pickRealisticHandle(`uni-fpc-${u.slug}-${p.id}-${i}`, loc, { allowAnon: true });
          fpCmtFixed++;
        }
      }
    }

    for (const qa of u.lifeQA || []) {
      const loc = detectLocale(`${qa.q || ""} ${qa.a || ""}`, u.countryCode);
      if (isRoboticOrGenericHandle(qa.user)) {
        qa.user = pickRealisticHandle(`uni-qa-${u.slug}-${qa.id}`, loc, { allowAnon: false });
        qaFixed++;
      }
    }

    for (const cp of u.careerPosts || []) {
      const loc = detectLocale(`${cp.title || ""} ${cp.content || ""}`, u.countryCode);
      if (isRoboticOrGenericHandle(cp.user)) {
        cp.user = pickRealisticHandle(`uni-cp-${u.slug}-${cp.id}`, loc, { allowAnon: false });
        cpFixed++;
      }
      for (let i = 0; i < (cp.commentList || []).length; i++) {
        const c = cp.commentList[i];
        if (isRoboticOrGenericHandle(c.user)) {
          c.user = pickRealisticHandle(`uni-cpc-${u.slug}-${cp.id}-${i}`, loc, { allowAnon: true });
          fpCmtFixed++;
        }
      }
    }
  }

  fs.writeFileSync(filePath, JSON.stringify(unis, null, 2), "utf8");
  console.log("[humanize] data/universities.json updated:", { fpFixed, fpCmtFixed, qaFixed, cpFixed });
}

humanizeCommunityHumanSeed();
humanizeDecisionPolls();
humanizeUniversitiesJson();
