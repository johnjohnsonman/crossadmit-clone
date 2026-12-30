import fs from "fs";
import path from "path";
import zlib from "zlib";
import {
  getUniversities,
  getUniversitiesLite,
  buildAllComparisons,
} from "../lib/dataStore";
import { SEED_DECISION_POLLS } from "../lib/decisionPolls";
import { HUMAN_COMMUNITY_POSTS } from "../lib/communityHumanSeed";
import {
  isRoboticOrGenericHandle,
  pickRealisticHandle,
} from "../lib/realisticHandles";
import {
  type AuthorRoleKey,
  type CommunityBoardKey,
  type CommunityLocaleKey,
  type CommunityPost,
  type CommunityVsRealityCheck,
  mapLegacyTagToBoard,
} from "../lib/communityTypes";

const DATA_DIR = path.join(process.cwd(), "data");

function detectLocale(text: string, countryCode?: string): CommunityLocaleKey {
  if (/[가-힣]/.test(text)) return "ko";
  if (/[\u3040-\u30FF]/.test(text)) return "ja";
  if (/[\u4E00-\u9FFF]/.test(text) && !/[A-Za-z]{12,}/.test(text)) return "zh";
  if (countryCode === "JP" && /[\u4E00-\u9FFF]/.test(text)) return "ja";
  return "en";
}

function cleanAuthor(
  raw?: string,
  locale: CommunityLocaleKey = "ko",
  seedKey?: string,
  allowAnon = false
): string {
  const cleaned = String(raw || "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const wrongScriptForLocale =
    (locale === "en" && /[가-힣\u3040-\u30FF\u4E00-\u9FFF]/.test(cleaned)) ||
    (locale === "ja" && /[가-힣]/.test(cleaned)) ||
    (locale === "zh" && /[가-힣\u3040-\u30FF]/.test(cleaned));
  if (!cleaned || wrongScriptForLocale || isRoboticOrGenericHandle(cleaned)) {
    return pickRealisticHandle(seedKey || `${locale}:${cleaned}`, locale, { allowAnon });
  }
  return cleaned.slice(0, 24);
}

function inferRoleFromAuthor(raw?: string, board?: CommunityBoardKey): AuthorRoleKey {
  const s = String(raw || "").toLowerCase();
  if (/학부모|parent|엄마|아빠|아버지|어머니/.test(s)) return "parent";
  if (/졸업|alumni|grad|현직/.test(s)) return "alumni";
  if (/합격|admit|prefrosh|새내기|예비/.test(s)) return "admit";
  if (/재학|freshman|sophomore|junior|senior|학번|학생/.test(s)) return "student";
  if (/수험|고3|재수|반수|applicant|지원/.test(s)) return "applicant";
  if (board === "career") return "alumni";
  if (board === "life") return "student";
  return "anon";
}

function normalizeIsoDate(raw?: string): string {
  if (!raw) return "2026-11-15T12:00:00.000Z";
  if (/^\d{4}-\d{2}-\d{2}T/.test(raw)) return raw;
  const m = raw.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}T12:00:00.000Z`;
  }
  return "2026-11-15T12:00:00.000Z";
}

function writeGz(filename: string, obj: unknown) {
  const json = JSON.stringify(obj);
  const gz = zlib.gzipSync(json, { level: 6 });
  const outPath = path.join(DATA_DIR, filename);
  fs.writeFileSync(outPath, gz);
  console.log(
    `[buildFastBoardCaches] Wrote ${filename}: ${(json.length / 1024).toFixed(1)} KB raw -> ${(
      gz.length / 1024
    ).toFixed(1)} KB gz`
  );
}

function main() {
  console.log("[buildFastBoardCaches] Loading universities & comparisons...");
  const unis = getUniversities();
  const uniLite = getUniversitiesLite();
  const uniBySlug = new Map(unis.map((u) => [u.slug.toLowerCase(), u]));
  const uniLiteBySlug = new Map(uniLite.map((u) => [u.slug.toLowerCase(), u]));

  // 1. Prebuild community-seeds.json.gz (eliminates 45MB + 37MB parse on /lounge & /api/community!)
  const posts: CommunityPost[] = [];
  const nowMs = Date.now();

  for (const hp of HUMAN_COMMUNITY_POSTS) {
    const u = hp.universitySlug ? uniBySlug.get(hp.universitySlug.toLowerCase()) : undefined;
    const createdIso = new Date(nowMs - hp.hoursAgo * 3_600_000).toISOString();
    posts.push({
      id: hp.id,
      board: hp.board === "parent" ? "free" : hp.board,
      locale: hp.locale,
      title: hp.title,
      content: hp.content,
      author: hp.author,
      authorRole: "anon",
      ...(hp.authorFlair ? { authorFlair: hp.authorFlair } : {}),
      ...(hp.authorFlairVerified ? { authorFlairVerified: true } : {}),
      ...(u
        ? {
            universitySlug: u.slug,
            universityNameKo: u.name.ko,
            universityNameEn: u.name.en,
            universityNameJa: u.name.ja,
            universityShort: u.shortName,
            universityLogo: u.logoUrl,
            universityColor: u.color,
          }
        : {}),
      ...(hp.specSummary ? { specSummary: hp.specSummary } : {}),
      likes: hp.likes,
      views: hp.views,
      comments: hp.comments.map((c, idx) => ({
        id: `${hp.id}-c${idx}`,
        author: c.author,
        role: c.role,
        ...(c.schoolLabel ? { schoolLabel: c.schoolLabel } : {}),
        ...(c.authorFlair ? { authorFlair: c.authorFlair } : {}),
        ...(c.authorFlairVerified ? { authorFlairVerified: true } : {}),
        text: c.text,
        likes: c.likes,
        createdAt: new Date(nowMs - c.hoursAgo * 3_600_000).toISOString(),
      })),
      createdAt: createdIso,
      source: "univ",
    });
  }

  for (const p of SEED_DECISION_POLLS) {
    let leftSlug: string | undefined;
    let rightSlug: string | undefined;
    if (p.relatedVsSlug && p.relatedVsSlug.includes("-vs-")) {
      const parts = p.relatedVsSlug.split("-vs-");
      if (parts.length === 2) {
        if (uniBySlug.has(parts[0].toLowerCase())) leftSlug = parts[0].toLowerCase();
        if (uniBySlug.has(parts[1].toLowerCase())) rightSlug = parts[1].toLowerCase();
      }
    }
    const leftUni = leftSlug ? uniBySlug.get(leftSlug) : undefined;
    const rightUni = rightSlug ? uniBySlug.get(rightSlug) : undefined;
    const totalVotes = p.options.reduce((s, o) => s + o.votes, 0);
    const createdIso = normalizeIsoDate(p.createdAt);

    posts.push({
      id: `dp-ko-${p.id}`,
      board: "vs",
      locale: "ko",
      title: p.titleKo,
      content: p.bodyKo,
      author: cleanAuthor(p.author, "ko", `dp-ko-${p.id}`),
      authorRole: "admit",
      universitySlug: leftUni?.slug,
      universityNameKo: leftUni?.name.ko,
      universityNameEn: leftUni?.name.en,
      universityNameJa: leftUni?.name.ja,
      universityShort: leftUni?.shortName,
      universityLogo: leftUni?.logoUrl,
      universityColor: leftUni?.color,
      compareSlug: rightUni?.slug,
      compareNameKo: rightUni?.name.ko,
      compareNameEn: rightUni?.name.en,
      poll: {
        options: p.options.map((o, idx) => ({
          id: o.id,
          label: o.labelKo,
          slug: idx === 0 ? leftUni?.slug : idx === 1 ? rightUni?.slug : undefined,
          votes: o.votes,
        })),
      },
      likes: Math.max(8, Math.round(totalVotes / 18)),
      views: Math.max(120, Math.round(totalVotes * 2.4)),
      comments: (p.seedComments || []).map((c, idx) => ({
        id: `dpc-ko-${p.id}-${idx}`,
        author: cleanAuthor(c.author, "ko", `dpc-ko-${p.id}-${idx}`, true),
        role: inferRoleFromAuthor(c.author, "vs"),
        text: c.textKo,
        likes: c.likes,
        createdAt: createdIso,
      })),
      createdAt: createdIso,
      source: "poll",
    });

    const isKrOnly =
      p.category === "kr_sky" || (p.category === "med" && /의대|한의대|치대|약대/.test(p.titleKo));
    if (!isKrOnly) {
      posts.push({
        id: `dp-en-${p.id}`,
        board: "vs",
        locale: "en",
        title: p.titleEn,
        content: p.bodyEn,
        author: cleanAuthor(p.author, "en", `dp-en-${p.id}`),
        authorRole: "admit",
        universitySlug: leftUni?.slug,
        universityNameKo: leftUni?.name.ko,
        universityNameEn: leftUni?.name.en,
        universityNameJa: leftUni?.name.ja,
        universityShort: leftUni?.shortName,
        universityLogo: leftUni?.logoUrl,
        universityColor: leftUni?.color,
        compareSlug: rightUni?.slug,
        compareNameKo: rightUni?.name.ko,
        compareNameEn: rightUni?.name.en,
        poll: {
          options: p.options.map((o, idx) => ({
            id: o.id,
            label: o.labelEn,
            slug: idx === 0 ? leftUni?.slug : idx === 1 ? rightUni?.slug : undefined,
            votes: o.votes,
          })),
        },
        likes: Math.max(6, Math.round(totalVotes / 22)),
        views: Math.max(110, Math.round(totalVotes * 2.1)),
        comments: (p.seedComments || []).map((c, idx) => ({
          id: `dpc-en-${p.id}-${idx}`,
          author: cleanAuthor(c.author, "en", `dpc-en-${p.id}-${idx}`, true),
          role: inferRoleFromAuthor(c.author, "vs"),
          text: c.textEn,
          likes: c.likes,
          createdAt: createdIso,
        })),
        createdAt: createdIso,
        source: "poll",
      });
    }
  }

  const normTemplateTitle = (title: string, u: (typeof unis)[number]) =>
    String(title || "")
      .replace(u.name.ko, "{U}")
      .replace(u.name.en, "{U}")
      .replace(u.shortName, "{U}")
      .replace(/\s+/g, " ")
      .trim();

  const templateTitleFreq = new Map<string, number>();
  for (const u of unis) {
    for (const p of [...(u.freePosts || []), ...(u.careerPosts || [])]) {
      const k = normTemplateTitle(p.title, u);
      templateTitleFreq.set(k, (templateTitleFreq.get(k) || 0) + 1);
    }
  }
  const isRoboticTemplate = (title: string, u: (typeof unis)[number]) => {
    const k = normTemplateTitle(title, u);
    if ((templateTitleFreq.get(k) || 0) >= 4) return true;
    return /졸업 후 (?:국내 대기업|현지 빅테크|진로·취업|커리어 패스|취업·편입)|자교 대학원 vs 타대|재학생·졸업생 온라인 멘토링|recruiting pipeline & internship timeline|Graduate school & international mobility after|Tuition ROI & first-job outcomes/i.test(
      title
    );
  };

  for (const u of unis) {
    const hasBoardContent =
      (u.freePosts?.length || 0) > 0 ||
      (u.careerPosts?.length || 0) > 0 ||
      (u.lifeQA?.length || 0) > 0;
    if (!hasBoardContent) continue;

    for (const fp of u.freePosts || []) {
      if (isRoboticTemplate(fp.title, u)) continue;
      const locale = detectLocale(`${fp.title} ${fp.content}`, u.countryCode);
      const rawBoard = mapLegacyTagToBoard(fp.tag, "free");
      const board: CommunityBoardKey = rawBoard === "parent" ? "free" : rawBoard;
      const createdIso = normalizeIsoDate(fp.createdAt);
      posts.push({
        id: `up-${u.slug}-${fp.id}`,
        board,
        locale,
        title: fp.title,
        content: fp.content || fp.title,
        author: cleanAuthor(fp.user, locale, `up-${u.slug}-${fp.id}`),
        authorRole: "anon",
        universitySlug: u.slug,
        universityNameKo: u.name.ko,
        universityNameEn: u.name.en,
        universityNameJa: u.name.ja,
        universityShort: u.shortName,
        universityLogo: u.logoUrl,
        universityColor: u.color,
        likes: fp.likes || 0,
        views: Math.max(40, (fp.likes || 1) * 11 + (fp.comments || 0) * 19),
        comments: (fp.commentList || []).map((c, idx) => ({
          id: c.id || `upc-${u.slug}-${fp.id}-${idx}`,
          author: cleanAuthor(c.user, locale, c.id || `upc-${u.slug}-${fp.id}-${idx}`, true),
          role: inferRoleFromAuthor(c.user, board),
          text: c.text,
          likes: 0,
          createdAt: normalizeIsoDate(c.createdAt),
        })),
        createdAt: createdIso,
        source: "univ",
      });
    }

    for (const cp of u.careerPosts || []) {
      if (isRoboticTemplate(cp.title, u)) continue;
      const locale = detectLocale(`${cp.title} ${cp.content}`, u.countryCode);
      const createdIso = normalizeIsoDate(cp.createdAt);
      posts.push({
        id: `up-${u.slug}-car-${cp.id}`,
        board: "career",
        locale,
        title: cp.title,
        content: cp.content || cp.title,
        author: cleanAuthor(cp.user, locale, `up-${u.slug}-car-${cp.id}`),
        authorRole: inferRoleFromAuthor(cp.user, "career"),
        universitySlug: u.slug,
        universityNameKo: u.name.ko,
        universityNameEn: u.name.en,
        universityNameJa: u.name.ja,
        universityShort: u.shortName,
        universityLogo: u.logoUrl,
        universityColor: u.color,
        likes: cp.likes || 0,
        views: Math.max(35, (cp.likes || 1) * 10 + (cp.comments || 0) * 15),
        comments: (cp.commentList || []).map((c, idx) => ({
          id: c.id || `upcc-${u.slug}-${cp.id}-${idx}`,
          author: cleanAuthor(c.user, locale, c.id || `upcc-${u.slug}-${cp.id}-${idx}`, true),
          role: inferRoleFromAuthor(c.user, "career"),
          text: c.text,
          likes: 0,
          createdAt: normalizeIsoDate(c.createdAt),
        })),
        createdAt: createdIso,
        source: "univ",
      });
    }

    for (const qa of u.lifeQA || []) {
      const locale = detectLocale(`${qa.q} ${qa.a || ""}`, u.countryCode);
      const createdIso = normalizeIsoDate(qa.createdAt);
      posts.push({
        id: `up-${u.slug}-qa-${qa.id}`,
        board: "life",
        locale,
        title: qa.q,
        content: qa.q,
        author: cleanAuthor(qa.user, locale, `up-${u.slug}-qa-${qa.id}`),
        authorRole: "applicant",
        universitySlug: u.slug,
        universityNameKo: u.name.ko,
        universityNameEn: u.name.en,
        universityNameJa: u.name.ja,
        universityShort: u.shortName,
        universityLogo: u.logoUrl,
        universityColor: u.color,
        likes: qa.likes || 0,
        views: Math.max(30, (qa.likes || 1) * 9 + (qa.a ? 18 : 0)),
        comments: qa.a
          ? [
              {
                id: `upqa-${u.slug}-${qa.id}-0`,
                author: pickRealisticHandle(`upqa-${u.slug}-${qa.id}-0`, locale, { allowAnon: true }),
                role: "student",
                text: qa.a,
                likes: Math.max(1, Math.round((qa.likes || 2) * 0.6)),
                createdAt: createdIso,
              },
            ]
          : [],
        createdAt: createdIso,
        source: "univ",
      });
    }
  }

  // Compact O(1) VS reality-check map for all pairs with n >= 3
  const comps = buildAllComparisons(false);
  const vsRealityByPair: Record<string, CommunityVsRealityCheck> = {};
  for (const c of comps) {
    if (!c.slug1 || !c.slug2 || c.totalAdmitted < 3) continue;
    const s1 = c.slug1.toLowerCase();
    const s2 = c.slug2.toLowerCase();
    const key = s1 < s2 ? `${s1}|${s2}` : `${s2}|${s1}`;
    const u1 = uniLiteBySlug.get(s1);
    const u2 = uniLiteBySlug.get(s2);
    vsRealityByPair[key] = {
      pairSlug: `${c.slug1}-vs-${c.slug2}`,
      leftSlug: c.slug1,
      rightSlug: c.slug2,
      leftNameKo: u1?.name.ko || c.university1,
      leftNameEn: u1?.name.en || c.university1,
      rightNameKo: u2?.name.ko || c.university2,
      rightNameEn: u2?.name.en || c.university2,
      leftPct: Math.round(c.percentage1 * 10) / 10,
      rightPct: Math.round(c.percentage2 * 10) / 10,
      totalSample: c.totalAdmitted,
    };
  }

  writeGz("community-seeds.json.gz", {
    version: 1,
    builtAt: new Date().toISOString(),
    posts,
    vsRealityByPair,
  });
  console.log(
    `[buildFastBoardCaches] Community seeds: ${posts.length} posts, ${
      Object.keys(vsRealityByPair).length
    } VS pairs`
  );

  // 2. Prebuild univ-profiles-lean.json.gz (strips 36MB of notices/freePosts/careerPosts/lifeQA/news/majors)
  const leanProfiles = unis.map((u) => ({
    slug: u.slug,
    name: u.name,
    shortName: u.shortName,
    country: u.country,
    countryCode: u.countryCode,
    region: u.region,
    city: u.city,
    lat: u.lat,
    lng: u.lng,
    type: u.type,
    color: u.color,
    ...(u.logoUrl ? { logoUrl: u.logoUrl } : {}),
    ...(u.coverPhotoUrl ? { coverPhotoUrl: u.coverPhotoUrl } : {}),
    ...(u.coverGradient ? { coverGradient: u.coverGradient } : {}),
    hasMedical: Boolean(u.hasMedical),
    yieldRate: u.yieldRate,
    members: u.members,
    ...(u.website ? { website: u.website } : {}),
    ...(u.description ? { description: u.description } : {}),
    ...(u.officialStats ? { officialStats: u.officialStats } : {}),
    ...(u.highlights && u.highlights.length > 0 ? { highlights: u.highlights } : {}),
    ...(u.studyInKorea ? { studyInKorea: u.studyInKorea } : {}),
    gallery: (u.gallery || []).slice(0, 12),
    youtube: (u.youtube || []).slice(0, 10),
  }));
  writeGz("univ-profiles-lean.json.gz", leanProfiles);

  // 3. Prebuild universities-picker.json.gz (instant gzip response for ?mode=picker and ?mode=register!)
  const pickerPayload = {
    success: true,
    total: unis.length,
    universities: unis.map((u) => ({
      slug: u.slug,
      name: u.name,
      shortName: u.shortName,
      country: u.country,
      countryCode: u.countryCode,
      region: u.region,
      city: u.city,
      color: u.color,
      ...(u.hasMedical ? { hasMedical: true } : {}),
      yieldRate: u.yieldRate,
      members: u.members,
      ...(u.logoUrl ? { logoUrl: u.logoUrl } : {}),
    })),
  };
  writeGz("universities-picker.json.gz", pickerPayload);
}

main();
