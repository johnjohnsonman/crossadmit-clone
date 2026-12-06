import fs from "fs";
import path from "path";
import type { AdmissionRecord, CrossAdmitSubmission, UniversityProfile } from "../lib/types";

const MANUAL_ALIASES: Record<string, string> = {
  "연세대학교": "yonsei",
  "연세대": "yonsei",
  "고려대학교": "korea",
  "고려대": "korea",
  "경희대학교": "khu",
  "건국대학교": "konkuk",
  "동국대학교": "dongguk",
  "명지대학교(인문캠)": "myongji",
  "명지대학교(자연캠)": "myongji",
  "상명대학교(서울캠)": "sangmyung",
  "상명대학교(천안캠)": "sangmyung",
  "경상대학교": "gnu",
  "강릉원주대학교": "gwnu",
  "국립경찰대학": "knpu",
  "군산대학교": "kunsan-u",
  "목포해양대학교": "mmu-kr",
  "u of michigan-ann arbor": "umich",
  "george washington univ.": "gwu",
  "george washington univ": "gwu",
  "carnegie mellon univ.": "cmu",
  "carnegie mellon univ": "cmu",
  "university of maryland": "umd",
  "washu in st louis": "washu",
  "unc chapel hill": "unc",
  "indiana university": "indiana",
  "u of texas at austin": "ut-austin",
  "cal poly slo": "cal-poly-slo",
  "king's college london": "kcl",
  "king’s college london": "kcl",
  "university of wisconsin": "uw-madison",
  "university of minnesota": "umn",
  "case western reserve univ": "case-western",
  "case western reserve univ.": "case-western",
  "north carolina state univ": "ncsu",
  "north carolina state univ.": "ncsu",
  "rochester inst of tech": "rit",
  "savannah college of art": "scad",
};

function main() {
  const uniPath = path.join(process.cwd(), "data", "universities.json");
  const admPath = path.join(process.cwd(), "data", "all-admissions.json");
  const caPath = path.join(process.cwd(), "data", "crossadmit.json");

  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(uniPath, "utf-8"));
  const adms: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));
  const cas: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));

  const bySlug = new Map(unis.map((u) => [u.slug.toLowerCase(), u]));
  const byName = new Map<string, UniversityProfile>();
  for (const u of unis) {
    byName.set(u.name.ko.toLowerCase(), u);
    byName.set(u.name.en.toLowerCase(), u);
    byName.set(u.shortName.toLowerCase(), u);
    const stripped = u.name.ko.replace(/\([^)]*캠\)$/, "").trim().toLowerCase();
    if (stripped && !byName.has(stripped)) byName.set(stripped, u);
  }

  const resolve = (raw?: string): UniversityProfile | undefined => {
    if (!raw) return undefined;
    const k = raw.trim().replace(/’/g, "'").toLowerCase();
    const manualSlug = MANUAL_ALIASES[k] || MANUAL_ALIASES[raw.trim().toLowerCase()];
    if (manualSlug && bySlug.has(manualSlug)) return bySlug.get(manualSlug);
    return bySlug.get(k) || byName.get(k);
  };

  let fixedAdmPrimary = 0;
  let fixedAdmArrays = 0;
  let dedupedAdmAlso = 0;

  for (const a of adms) {
    const p = resolve(a.universitySlug) || resolve(a.university) || resolve(a.universityEn);
    if (p) {
      if (a.university !== p.name.ko || a.universitySlug !== p.slug) {
        a.university = p.name.ko;
        a.universityEn = p.name.en;
        a.universitySlug = p.slug;
        fixedAdmPrimary++;
      }
    }

    const primaryKey = (p?.slug || a.university).toLowerCase();

    if (Array.isArray(a.alsoAdmitted) && a.alsoAdmitted.length > 0) {
      const seen = new Set<string>([primaryKey]);
      const next: string[] = [];
      for (const nm of a.alsoAdmitted) {
        const u = resolve(nm);
        const canonical = u ? u.name.ko : nm.trim();
        const key = (u?.slug || canonical).toLowerCase();
        if (canonical !== nm) fixedAdmArrays++;
        if (seen.has(key)) {
          dedupedAdmAlso++;
          continue;
        }
        seen.add(key);
        next.push(canonical);
      }
      a.alsoAdmitted = next.length > 0 ? next : undefined;
    }

    if (Array.isArray(a.waitlistedSchools) && a.waitlistedSchools.length > 0) {
      const seen = new Set<string>();
      const next: string[] = [];
      for (const nm of a.waitlistedSchools) {
        const u = resolve(nm);
        const canonical = u ? u.name.ko : nm.trim();
        const key = (u?.slug || canonical).toLowerCase();
        if (canonical !== nm) fixedAdmArrays++;
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(canonical);
      }
      a.waitlistedSchools = next.length > 0 ? next : undefined;
    }

    if (Array.isArray(a.rejectedSchools) && a.rejectedSchools.length > 0) {
      const seen = new Set<string>();
      const next: string[] = [];
      for (const nm of a.rejectedSchools) {
        const u = resolve(nm);
        const canonical = u ? u.name.ko : nm.trim();
        const key = (u?.slug || canonical).toLowerCase();
        if (canonical !== nm) fixedAdmArrays++;
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(canonical);
      }
      a.rejectedSchools = next.length > 0 ? next : undefined;
    }
  }

  let fixedCa = 0;
  for (const c of cas) {
    const p = resolve(c.registeredSlug) || resolve(c.registeredUniversity);
    if (p && (c.registeredUniversity !== p.name.ko || c.registeredSlug !== p.slug)) {
      c.registeredUniversity = p.name.ko;
      c.registeredSlug = p.slug;
      fixedCa++;
    }
    if (Array.isArray(c.admittedUniversities)) {
      const seen = new Set<string>();
      const nextNames: string[] = [];
      const nextSlugs: string[] = [];
      for (let i = 0; i < c.admittedUniversities.length; i++) {
        const nm = c.admittedUniversities[i];
        const u = resolve(c.admittedSlugs?.[i]) || resolve(nm);
        const canonical = u ? u.name.ko : nm.trim();
        const key = (u?.slug || canonical).toLowerCase();
        if (canonical !== nm) fixedCa++;
        if (seen.has(key)) continue;
        seen.add(key);
        nextNames.push(canonical);
        if (u?.slug) nextSlugs.push(u.slug);
      }
      c.admittedUniversities = nextNames;
      if (nextSlugs.length === nextNames.length) c.admittedSlugs = nextSlugs;
    }
  }

  fs.writeFileSync(admPath, JSON.stringify(adms, null, 2) + "\n", "utf-8");
  fs.writeFileSync(caPath, JSON.stringify(cas, null, 2) + "\n", "utf-8");

  console.log(
    JSON.stringify(
      { fixedAdmPrimary, fixedAdmArrays, dedupedAdmAlso, fixedCa, totalAdm: adms.length, totalCa: cas.length },
      null,
      2
    )
  );
}

main();
