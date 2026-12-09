import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const UNIS_PATH = path.join(DATA_DIR, "universities.json");
const CA_PATH = path.join(DATA_DIR, "crossadmit.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");

function main() {
  const unis = JSON.parse(fs.readFileSync(UNIS_PATH, "utf8")) as any[];
  const bySlug = new Map(unis.map((u) => [u.slug, u]));

  // 1. Normalize Wave 26 YouTube items to strict UniversityVideo schema (youtubeId, tag, searchQuery, bg)
  let ytFixed = 0;
  for (const u of unis) {
    if (!Array.isArray(u.youtube)) continue;
    u.youtube = u.youtube.map((v: any) => {
      if (v && typeof v.id === "string" && v.id.startsWith("yt-w26-")) {
        ytFixed++;
        const ytId = v.youtubeId || v.videoId || v.id.replace("yt-w26-", "");
        return {
          id: v.id,
          title: v.title,
          channel: v.channel || "YouTube",
          duration: v.duration || "06:15",
          views: v.views || "9.2K",
          tag: v.category === "admissions" ? "입시/합격" : "캠퍼스 투어",
          youtubeId: ytId,
          searchQuery: `${u.name?.ko || u.name?.en} 캠퍼스`,
          bg: u.color || "#1E293B",
        };
      }
      return v;
    });
  }
  fs.writeFileSync(UNIS_PATH, JSON.stringify(unis, null, 2), "utf8");

  // 2. Normalize Wave 26 CrossAdmitSubmission records to strict schema
  const caList = JSON.parse(fs.readFileSync(CA_PATH, "utf8")) as any[];
  let caFixed = 0;
  const fixedCa = caList.map((r) => {
    if (typeof r.id === "string" && r.id.startsWith("ca-w26-")) {
      caFixed++;
      const major = r.registeredMajor || r.major || "Computer Science";
      const admittedMajors: Record<string, string> = r.admittedMajors || {};
      if (Object.keys(admittedMajors).length === 0 && Array.isArray(r.admittedUniversities)) {
        for (const uName of r.admittedUniversities) {
          admittedMajors[uName] = major;
        }
      }
      const scores = r.scores || {};
      const specs: Record<string, string> = r.specs || {};
      if (scores.GPA) specs.gpa = String(scores.GPA);
      if (scores.내신) specs.gpa = String(scores.내신);
      if (scores.SAT) specs.sat = String(scores.SAT);
      if (scores.수능백분위) specs.csat = `백분위 ${scores.수능백분위}`;
      if (scores.IB) specs.note = `IB ${scores.IB}`;
      if (scores["A-Level"]) specs.note = `A-Level ${scores["A-Level"]}`;
      if (scores["JEE Adv AIR"]) specs.note = scores["JEE Adv AIR"];
      if (scores.高考位次) specs.note = scores.高考位次;
      if (scores.共通テスト) specs.note = `共通テスト ${scores.共通テスト}`;
      if (scores["Exam Percentile"]) specs.note = scores["Exam Percentile"];
      if (scores["Abitur / IB"]) specs.note = scores["Abitur / IB"];
      if (r.scholarship && r.scholarship !== "없음" && r.scholarship !== "None" && r.scholarship !== "无" && r.scholarship !== "なし") {
        specs.scholarship = String(r.scholarship);
      }

      return {
        id: r.id,
        admittedUniversities: r.admittedUniversities,
        registeredUniversity: r.registeredUniversity,
        admittedSlugs: r.admittedSlugs,
        registeredSlug: r.registeredSlug,
        admittedMajors,
        registeredMajor: major,
        quote: r.quote || r.reason || "",
        review: r.review || r.reason || "",
        specs,
        admissionType: r.admissionType || "Regular",
        verified: Boolean(r.verified),
        year: Number(r.year) || 2026,
        source: "public-archive",
        createdAt: r.createdAt,
      };
    }
    return r;
  });
  fs.writeFileSync(CA_PATH, JSON.stringify(fixedCa), "utf8");

  // 3. Normalize Wave 26 AdmissionRecord records to strict schema (with universityEn!)
  const admList = JSON.parse(fs.readFileSync(ADM_PATH, "utf8")) as any[];
  let admFixed = 0;
  const fixedAdm = admList.map((a) => {
    if (typeof a.id === "string" && (a.id.startsWith("ca-w26-") || a.id.startsWith("adm-w26-"))) {
      admFixed++;
      const uni = a.universitySlug ? bySlug.get(a.universitySlug) : undefined;
      const universityEn = a.universityEn || uni?.name?.en || a.university || "University";
      const university = uni?.name?.ko || a.university || universityEn;
      const scores = a.scores || {};
      const firstScoreKey = Object.keys(scores)[0];
      const testScores = firstScoreKey
        ? { type: firstScoreKey, score: String(scores[firstScoreKey]) }
        : undefined;
      const gpaVal = scores.GPA || scores.내신;
      const alsoAdmitted = Array.isArray(a.otherOffers)
        ? a.otherOffers
        : Array.isArray(a.alsoAdmitted)
        ? a.alsoAdmitted
        : [];

      return {
        id: a.id,
        university,
        universityEn,
        universitySlug: a.universitySlug || uni?.slug,
        major: a.major || "Computer Science",
        year: Number(a.year) || 2026,
        admissionType: a.admissionType || "Regular",
        status: "등록",
        createdAt: a.createdAt,
        source: a.verified ? "verified" : "user",
        username: `admit_${a.id.slice(-5)}`,
        alsoAdmitted,
        testScores,
        gpa: gpaVal ? { unweighted: String(gpaVal) } : undefined,
        specialSkills: a.scholarship && !["없음", "None", "无", "なし"].includes(a.scholarship) ? [String(a.scholarship)] : [],
        review: a.review || a.comment || "",
        likes: Number(a.likes) || 5,
      };
    }
    return a;
  });
  fs.writeFileSync(ADM_PATH, JSON.stringify(fixedAdm), "utf8");

  console.log(`Normalized Wave 26 schemas cleanly: yt=${ytFixed}, ca=${caFixed}, adm=${admFixed}`);
}

main();
