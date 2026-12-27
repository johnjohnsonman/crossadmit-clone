import fs from "fs";
import path from "path";
import zlib from "zlib";
import { getUniversitiesLite, type UniversityLite } from "../lib/dataStore";
import type {
  ConnectCareer,
  ConnectMentor,
  ConnectPurposeKey,
  ConnectQna,
  ConnectReview,
  ConnectSchoolBadge,
} from "../lib/connectTypes";
import type { WorldRegion } from "../lib/types";

const SQL_PATH = "C:/Users/p/Desktop/park/crossadmit-legacy/backups/crossadmit-20261127-b.sql.gz";
const OUT_GZ = path.join(process.cwd(), "data", "connect-mentors.json.gz");

// Strict 11/28 privacy guard: strip emails, phones, URLs, Kakao/SNS handles
const CONTACT_PATTERN =
  /(?:카카오|카톡|오픈채팅|오픈카톡|인스타|instagram|insta\b|텔레그램|telegram|라인\s*id|line\s*id|wechat|위챗|open\.kakao\.com|t\.me\/|@[a-z0-9._]{3,}|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|01[016789][-\s.]?\d{3,4}[-\s.]?\d{4})/i;

const SPAM_PATTERN =
  /(?:성매매|출장안마|비아그라|시알리스|카지노|바카라|토토|먹튀|대출문의|불법도박|viagra|casino|porn|escort)/i;

function parseSqlInserts(sql: string, tableName: string): Array<Array<string | null>> {
  const rows: Array<Array<string | null>> = [];
  const prefix = `INSERT INTO \`${tableName}\` VALUES `;
  let idx = 0;
  while ((idx = sql.indexOf(prefix, idx)) !== -1) {
    let i = idx + prefix.length;
    while (i < sql.length) {
      while (i < sql.length && (sql[i] === " " || sql[i] === "\n" || sql[i] === "\r" || sql[i] === ",")) i++;
      if (sql[i] === ";") {
        i++;
        break;
      }
      if (sql[i] !== "(") {
        i++;
        continue;
      }
      i++;
      const row: Array<string | null> = [];
      let val = "";
      let inStr = false;
      let isNullCandidate = true;
      while (i < sql.length) {
        const ch = sql[i];
        if (inStr) {
          if (ch === "\\" && i + 1 < sql.length) {
            const nx = sql[i + 1];
            if (nx === "n") val += "\n";
            else if (nx === "r") val += "\r";
            else if (nx === "t") val += "\t";
            else if (nx === "0") val += "";
            else val += nx;
            i += 2;
            continue;
          }
          if (ch === "'") {
            if (sql[i + 1] === "'") {
              val += "'";
              i += 2;
              continue;
            }
            inStr = false;
            i++;
            continue;
          }
          val += ch;
          i++;
        } else {
          if (ch === "'") {
            inStr = true;
            isNullCandidate = false;
            i++;
            continue;
          }
          if (ch === ",") {
            row.push(isNullCandidate && val === "NULL" ? null : val);
            val = "";
            isNullCandidate = true;
            i++;
            continue;
          }
          if (ch === ")") {
            row.push(isNullCandidate && val === "NULL" ? null : val);
            i++;
            break;
          }
          val += ch;
          i++;
        }
      }
      rows.push(row);
    }
    idx = i;
  }
  return rows;
}

function sanitizeSafeText(raw: string | null | undefined, maxLen = 600): string {
  const s = String(raw || "")
    .replace(/\r/g, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "")
    .replace(/(?:010|011|016|017|018|019)[-\s.]?\d{3,4}[-\s.]?\d{4}/g, "")
    .trim();
  if (!s || SPAM_PATTERN.test(s)) return "";
  // Matching 11/28 mentorHideContact rule: hide entire field if it carries SNS/Kakao contact cues
  if (CONTACT_PATTERN.test(s)) return "";
  return s.slice(0, maxLen).trim();
}

function sanitizeNickname(rawNick: string | null | undefined, partnerId: number): string {
  const s = String(rawNick || "").trim();
  if (!s || s.length < 2) return `멘토 #${partnerId}`;
  // Never leak email-like, phone-like, or contact-like handles
  if (/@|010|kakao|insta|http/i.test(s)) return `멘토 #${partnerId}`;
  return s.slice(0, 18);
}

function mapCountryToRegion(cc: string, continent: string): WorldRegion {
  const c = cc.toUpperCase();
  if (c === "KR") return "KR";
  if (c === "US") return "US";
  if (c === "GB" || c === "UK") return "UK";
  if (c === "CA") return "CA";
  if (c === "JP") return "JP";
  if (c === "CN") return "CN";
  if (c === "AU" || c === "NZ") return "AU";
  if (c === "IN") return "IN";
  if (["FR", "DE", "IT", "ES", "NL", "CH", "SE", "BE", "AT", "PL", "FI", "NO", "DK", "IE"].includes(c)) return "EU";
  if (continent === "Europe") return "EU";
  if (continent === "America") return "US";
  if (continent === "Africa") return "MEA";
  return "ASIA";
}

function normalizeSchoolKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/대학교|대학/g, "대")
    .replace(/[^a-z0-9가-힣]/g, "");
}

function main() {
  if (!fs.existsSync(SQL_PATH)) {
    throw new Error(`Legacy SQL dump not found at ${SQL_PATH}`);
  }

  console.log("[migrateLegacyConnect] Reading legacy SQL dump & current university catalog...");
  const sql = zlib.gunzipSync(fs.readFileSync(SQL_PATH)).toString("utf8");
  const currentUnis = getUniversitiesLite();

  // Build fast matcher for current 7,054 universities
  const uniByExact = new Map<string, UniversityLite>();
  const uniByNorm = new Map<string, UniversityLite>();
  for (const u of currentUnis) {
    uniByExact.set(u.name.ko.toLowerCase(), u);
    uniByExact.set(u.name.en.toLowerCase(), u);
    uniByExact.set(u.shortName.toLowerCase(), u);
    uniByExact.set(u.slug.toLowerCase(), u);
    const nk = normalizeSchoolKey(u.name.ko);
    if (nk && !uniByNorm.has(nk)) uniByNorm.set(nk, u);
    const ne = normalizeSchoolKey(u.name.en);
    if (ne && !uniByNorm.has(ne)) uniByNorm.set(ne, u);
  }

  // Known legacy name overrides -> exact slugs
  const LEGACY_OVERRIDES: Record<string, string> = {
    "연세대학교(서울캠)": "yonsei",
    "고려대학교(서울캠)": "korea",
    "경희대학교(서울캠)": "khu",
    "경희대학교(국제캠)": "khu",
    "건국대학교(서울캠)": "konkuk",
    "동국대학교(서울캠)": "dongguk",
    "한양대학교(서울캠)": "hanyang",
    "한양대학교(에리카)": "hanyang-erica",
    "포항공과대학교": "postech",
    "한국과학기술원": "kaist",
    "울산과학기술원": "unist",
    "광주과학기술원": "gist",
    "대구경북과학기술원": "dgist",
    "u of michigan-ann arbor": "umich",
    "uc berkeley": "uc-berkeley",
    "university of southern california": "usc",
    "usc": "usc",
    "ucla": "ucla",
    "nyu": "nyu",
    "upenn": "upenn",
    "mit": "mit",
    "lse": "lse",
    "ucl": "ucl",
  };

  const matchCurrentUni = (ko: string, en: string): UniversityLite | undefined => {
    const kLow = ko.trim().toLowerCase();
    const eLow = en.trim().toLowerCase();
    const ov = LEGACY_OVERRIDES[kLow] || LEGACY_OVERRIDES[eLow];
    if (ov && uniByExact.has(ov)) return uniByExact.get(ov);
    return (
      uniByExact.get(kLow) ||
      uniByExact.get(eLow) ||
      uniByNorm.get(normalizeSchoolKey(ko)) ||
      uniByNorm.get(normalizeSchoolKey(en))
    );
  };

  // Parse legacy SQL tables
  const univRows = parseSqlInserts(sql, "univ");
  const deptRows = parseSqlInserts(sql, "univ_dept");
  const userRows = parseSqlInserts(sql, "user");
  const partnerRows = parseSqlInserts(sql, "user_partner");
  const admitRows = parseSqlInserts(sql, "user_admit");
  const uploadRows = parseSqlInserts(sql, "user_admit_upload");
  const tagRows = parseSqlInserts(sql, "connect_tag");
  const pTagRows = parseSqlInserts(sql, "user_partner_tag");
  const reviewRows = parseSqlInserts(sql, "user_partner_review");
  const orderReviewRows = parseSqlInserts(sql, "connect_order_review");
  const orderRows = parseSqlInserts(sql, "connect_order");
  const qnaRows = parseSqlInserts(sql, "user_partner_qna");
  const qnaReplyRows = parseSqlInserts(sql, "user_partner_qna_reply");
  const careerRows = parseSqlInserts(sql, "user_career");

  const legacyUnivById = new Map(
    univRows.map((r) => [
      r[0]!,
      {
        country: (r[1] || "kr").toUpperCase(),
        continent: r[2] || "Asia",
        ko: (r[3] || "").trim(),
        en: (r[4] || "").trim(),
      },
    ])
  );

  const legacyDeptById = new Map(
    deptRows.map((r) => [
      r[0]!,
      {
        univId: r[1]!,
        ko: (r[2] || "").trim(),
        en: (r[3] || "").trim(),
      },
    ])
  );

  // ONLY extract nickname, is_fake, is_leave — NEVER touch email/password/kakao_uid/gift_kakao!
  const userMetaById = new Map(
    userRows.map((r) => [
      r[0]!,
      {
        nickname: (r[4] || "").trim(),
        isFake: r[11] === "1",
        isLeave: r[12] === "1",
      },
    ])
  );

  const admitMetaById = new Map(
    admitRows
      .filter((r) => r[5] === "0")
      .map((r) => [
        r[0]!,
        {
          userId: r[1]!,
          year: Number(r[2] || 0) || undefined,
          isVerify: r[4] === "1",
        },
      ])
  );

  const uploadsByUser = new Map<string, Array<Array<string | null>>>();
  for (const up of uploadRows) {
    if (up[13] === "1") continue; // is_delete
    if (!admitMetaById.has(up[2] || "")) continue;
    const uid = up[1]!;
    const arr = uploadsByUser.get(uid) || [];
    arr.push(up);
    uploadsByUser.set(uid, arr);
  }

  const tagById = new Map(
    tagRows
      .filter((r) => r[4] === "0")
      .map((r) => [
        r[0]!,
        {
          ko: (r[1] || "").trim(),
          en: (r[2] || "").trim(),
          isOther: r[5] === "1",
        },
      ])
  );

  const tagsByPartner = new Map<string, { ko: string[]; en: string[] }>();
  for (const pt of pTagRows) {
    const pid = pt[0]!;
    const tid = pt[1]!;
    const customTag = sanitizeSafeText(pt[2], 32);
    const meta = tagById.get(tid);
    const cur = tagsByPartner.get(pid) || { ko: [], en: [] };
    if (meta && !meta.isOther && meta.ko && meta.ko !== "기타") {
      if (!cur.ko.includes(meta.ko)) cur.ko.push(meta.ko);
      if (meta.en && !cur.en.includes(meta.en)) cur.en.push(meta.en);
    } else if (customTag) {
      if (!cur.ko.includes(customTag)) cur.ko.push(customTag);
      if (!cur.en.includes(customTag)) cur.en.push(customTag);
    }
    tagsByPartner.set(pid, cur);
  }

  // Reviews by partner
  const orderPartnerById = new Map(orderRows.map((r) => [r[0]!, r[2]])); // order_id -> user_partner_id (if available)
  const reviewsByPartner = new Map<string, ConnectReview[]>();
  for (const rv of reviewRows) {
    if (rv[7] === "1") continue;
    const pid = rv[2]!;
    const title = sanitizeSafeText(rv[4], 60);
    const content = sanitizeSafeText(rv[5], 300);
    if (!title && !content) continue;
    const authorMeta = userMetaById.get(rv[3] || "");
    const author =
      rv[8] === "1" || !authorMeta?.nickname || /@|010/i.test(authorMeta.nickname)
        ? "익명 후배"
        : authorMeta.nickname.slice(0, 14);
    const list = reviewsByPartner.get(pid) || [];
    list.push({
      id: `lrv-${rv[0]}`,
      author,
      title: title || "커넥팅 후기",
      content: content || title,
      createdAt: (rv[6] || "2021-06-01").slice(0, 10),
    });
    reviewsByPartner.set(pid, list);
  }
  for (const orv of orderReviewRows) {
    if (orv[6] === "1") continue;
    const pid = orderPartnerById.get(orv[1] || "");
    if (!pid) continue;
    const title = sanitizeSafeText(orv[3], 60);
    const content = sanitizeSafeText(orv[4], 300);
    if (!title && !content) continue;
    const list = reviewsByPartner.get(pid) || [];
    list.push({
      id: `lorv-${orv[0]}`,
      author: "익명 후배",
      title: title || "커넥팅 후기",
      content: content || title,
      createdAt: (orv[5] || "2021-06-01").slice(0, 10),
    });
    reviewsByPartner.set(pid, list);
  }

  // Q&As by partner
  const repliesByQna = new Map<string, string>();
  for (const rp of qnaReplyRows) {
    if (rp[5] === "1") continue;
    const txt = sanitizeSafeText(rp[3], 320);
    if (txt) repliesByQna.set(rp[1]!, txt);
  }
  const qnasByPartner = new Map<string, ConnectQna[]>();
  for (const q of qnaRows) {
    if (q[6] === "1") continue;
    const pid = q[1]!;
    const question = sanitizeSafeText(`${q[3] || ""} ${q[4] || ""}`, 320);
    if (!question) continue;
    const list = qnasByPartner.get(pid) || [];
    list.push({
      id: `lqna-${q[0]}`,
      author: "익명 수험생",
      question,
      answer: repliesByQna.get(q[0]!),
      createdAt: (q[5] || "2021-06-01").slice(0, 10),
    });
    qnasByPartner.set(pid, list);
  }

  // Careers by user_id (org + role + comment only — NO image!)
  const careersByUser = new Map<string, ConnectCareer[]>();
  for (const c of careerRows) {
    if (c[7] === "1") continue;
    const org = sanitizeSafeText(c[2], 50);
    const role = sanitizeSafeText(c[3], 50);
    const comment = sanitizeSafeText(c[6], 240);
    if (!org && !role) continue;
    const arr = careersByUser.get(c[1]!) || [];
    arr.push({ org: org || "현직자", role: role || "실무", ...(comment ? { comment } : {}) });
    careersByUser.set(c[1]!, arr);
  }

  const mentors: ConnectMentor[] = [];
  let matchedUniCount = 0;
  let totalSchoolBadges = 0;

  for (const p of partnerRows) {
    const partnerId = Number(p[0]);
    const userId = p[1]!;
    const connectStatus = p[2];
    const isDeleteFlag = p[15];

    // Match legacy public visibility: connect_status=1 and is_delete != 1 (includes 0 active + 2 open)
    if (connectStatus !== "1" || isDeleteFlag === "1") continue;

    const uMeta = userMetaById.get(userId);
    if (uMeta?.isFake || uMeta?.isLeave) continue;

    const ups = uploadsByUser.get(userId) || [];
    const badges: ConnectSchoolBadge[] = [];
    let anyVerified = false;
    const seenKey = new Set<string>();

    for (const up of ups) {
      const dept = legacyDeptById.get(up[7] || "");
      if (!dept) continue;
      const lUniv = legacyUnivById.get(dept.univId);
      if (!lUniv) continue;

      const admitMeta = admitMetaById.get(up[2] || "");
      if (admitMeta?.isVerify) anyVerified = true;

      const isGrad = up[6] === "1";
      const isReg = up[5] === "1";
      const isAcc = up[4] === "1";
      const status: ConnectSchoolBadge["status"] = isGrad
        ? "graduated"
        : isReg
        ? "enrolled"
        : isAcc
        ? "admitted"
        : "applied";

      const matched = matchCurrentUni(lUniv.ko, lUniv.en);
      totalSchoolBadges++;
      if (matched) matchedUniCount++;

      const dedupeKey = `${matched?.slug || lUniv.ko}|${dept.ko || dept.en}|${status}`;
      if (seenKey.has(dedupeKey)) continue;
      seenKey.add(dedupeKey);

      const cc = matched?.countryCode || lUniv.country || "KR";
      const region = matched?.region || mapCountryToRegion(cc, lUniv.continent);

      badges.push({
        ...(matched?.slug ? { slug: matched.slug } : {}),
        name: matched?.name || {
          ko: lUniv.ko || lUniv.en,
          en: lUniv.en || lUniv.ko,
          ja: lUniv.en || lUniv.ko,
          zh: lUniv.ko || lUniv.en,
        },
        shortName: matched?.shortName || lUniv.ko.replace(/대학교.*/, "대") || lUniv.en.slice(0, 14),
        country: matched?.country || (cc === "KR" ? "South Korea" : cc === "US" ? "United States" : cc),
        countryCode: cc,
        region,
        ...(matched?.logoUrl ? { logoUrl: matched.logoUrl } : {}),
        color: matched?.color || "#18181B",
        major: dept.ko || dept.en || "전공",
        ...(dept.en ? { majorEn: dept.en } : {}),
        status,
        ...(admitMeta?.year && admitMeta.year >= 1980 ? { year: admitMeta.year } : {}),
        ...(sanitizeSafeText(up[11], 30) ? { admissionType: sanitizeSafeText(up[11], 30) } : {}),
      });
    }

    if (badges.length === 0) continue;

    // Sort schools: graduated/enrolled first, then admitted, then applied
    const statusRank = { enrolled: 0, graduated: 1, admitted: 2, applied: 3 };
    badges.sort((a, b) => statusRank[a.status] - statusRank[b.status]);
    const primarySchool = badges[0];

    const isActiveLegacy = isDeleteFlag === "0";
    const greeting = sanitizeSafeText(p[6], 90);
    const intro = sanitizeSafeText(p[7], 700);
    const serviceTime = sanitizeSafeText(p[16], 40);
    const tagPack = tagsByPartner.get(String(partnerId)) || { ko: [], en: [] };
    const reviews = reviewsByPartner.get(String(partnerId)) || [];
    const qnas = qnasByPartner.get(String(partnerId)) || [];
    const careers = careersByUser.get(userId) || [];

    const academicStatus: ConnectMentor["academicStatus"] =
      p[8] === "2" || primarySchool.status === "graduated"
        ? "graduated"
        : p[8] === "0"
        ? "leave"
        : "student";

    // Infer purpose tags cleanly
    const purposes = new Set<ConnectPurposeKey>();
    const combinedText = `${primarySchool.major} ${primarySchool.majorEn || ""} ${intro} ${greeting} ${tagPack.ko.join(" ")}`.toLowerCase();
    if (p[11] === "1" || badges.some((b) => b.status === "enrolled" || b.status === "admitted")) {
      purposes.add("admissions");
    }
    if (
      badges.some((b) => b.countryCode !== "KR") ||
      /\bmba\b|유학|교환|해외|abroad|exchange|toefl|sat|gre|gmat/i.test(combinedText)
    ) {
      purposes.add("abroad");
    }
    if (/의예|의학|치의|치예|한의|한예|약학|약대|수의|간호|보건|pre-?med|medicine|nursing/i.test(combinedText)) {
      purposes.add("med");
    }
    if (p[12] === "1" || careers.length > 0 || /취업|진로|커리어|인턴|대학원|career|mba/i.test(combinedText)) {
      purposes.add("career");
    }
    if (purposes.size === 0) purposes.add("admissions");

    const ctime = p[14] || "2021-01-01 00:00:00";
    const regYear = Number(ctime.slice(0, 4)) || 2021;

    mentors.push({
      id: `cm-${partnerId}`,
      legacyPartnerId: partnerId,
      nickname: sanitizeNickname(uMeta?.nickname, partnerId),
      academicStatus,
      isActiveLegacy,
      tier: isActiveLegacy ? "legacy_active" : "legacy_open",
      primarySchool,
      schools: badges.slice(0, 8),
      greeting,
      intro,
      ...(serviceTime ? { serviceTime } : {}),
      tagsKo: tagPack.ko.slice(0, 8),
      tagsEn: tagPack.en.slice(0, 8),
      purposes: Array.from(purposes),
      priceKrw: Number(p[9] || 0),
      ...(Number(p[10] || 0) > 0 ? { priceCareerKrw: Number(p[10]) } : {}),
      isAdmissionMentor: p[11] === "1" || isActiveLegacy,
      isCareerMentor: p[12] === "1" || careers.length > 0,
      verifiedSchool: anyVerified,
      viewCount: Number(p[18] || 0),
      reviews,
      qnas,
      careers,
      registeredYear: regYear,
      createdAt: ctime.replace(" ", "T") + "Z",
    });
  }

  // Sort: 1) active legacy (148) FIRST, 2) remaining 210 cleanly AFTER; within each tier sort by richness
  const richnessScore = (m: ConnectMentor) =>
    (m.reviews.length * 40) +
    (m.intro.length >= 40 ? 25 : m.intro.length > 0 ? 12 : 0) +
    (m.greeting.length > 0 ? 10 : 0) +
    (m.schools.length >= 2 ? 12 : 0) +
    (m.tagsKo.length * 3) +
    (m.primarySchool.countryCode !== "KR" ? 8 : 0) +
    Math.min(20, Math.round(m.viewCount / 15));

  mentors.sort((a, b) => {
    if (a.isActiveLegacy !== b.isActiveLegacy) return a.isActiveLegacy ? -1 : 1;
    return richnessScore(b) - richnessScore(a);
  });

  // Final strict zero-PII audit before writing!
  const jsonStr = JSON.stringify({
    version: 1,
    builtAt: new Date().toISOString(),
    total: mentors.length,
    mentors,
  });

  const leakedEmails = jsonStr.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const leakedPhones = jsonStr.match(/(?:010|011|016|017|018|019)[-\s.]?\d{3,4}[-\s.]?\d{4}/g) || [];
  const leakedCloudfront = jsonStr.match(/cloudfront\.net/gi) || [];

  if (leakedEmails.length > 0 || leakedPhones.length > 0 || leakedCloudfront.length > 0) {
    throw new Error(
      `PRIVACY CHECK FAILED! emails=${leakedEmails.length}, phones=${leakedPhones.length}, cloudfront=${leakedCloudfront.length}`
    );
  }

  const gz = zlib.gzipSync(jsonStr, { level: 6 });
  fs.writeFileSync(OUT_GZ, gz);

  const activeCnt = mentors.filter((m) => m.isActiveLegacy).length;
  const openCnt = mentors.filter((m) => !m.isActiveLegacy).length;
  const intlCnt = mentors.filter((m) => m.primarySchool.countryCode !== "KR").length;
  const withLogoCnt = mentors.filter((m) => Boolean(m.primarySchool.logoUrl)).length;

  console.log("[migrateLegacyConnect] DONE & PRIVACY AUDIT PASSED (0 emails, 0 phones, 0 photos)!");
  console.log({
    totalMentors: mentors.length,
    activeFirst: activeCnt,
    openAfter: openCnt,
    international: intlCnt,
    matchedUniBadges: `${matchedUniCount}/${totalSchoolBadges}`,
    withOfficialLogo: withLogoCnt,
    rawKB: (jsonStr.length / 1024).toFixed(1),
    gzKB: (gz.length / 1024).toFixed(1),
  });
}

main();
