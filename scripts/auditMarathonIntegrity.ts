import fs from "fs";
import path from "path";
import type {
  UniversityProfile,
  CrossAdmitSubmission,
  AdmissionRecord,
  CuratedMatchup,
} from "../lib/types";

function main() {
  const dataDir = path.join(process.cwd(), "data");
  const unisRaw = fs.readFileSync(path.join(dataDir, "universities.json"), "utf-8");
  const caRaw = fs.readFileSync(path.join(dataDir, "crossadmit.json"), "utf-8");
  const admRaw = fs.readFileSync(path.join(dataDir, "all-admissions.json"), "utf-8");
  const curRaw = fs.readFileSync(path.join(dataDir, "curated-matchups.json"), "utf-8");

  const unis: UniversityProfile[] = JSON.parse(unisRaw);
  const ca: CrossAdmitSubmission[] = JSON.parse(caRaw);
  const adm: AdmissionRecord[] = JSON.parse(admRaw);
  const cur: CuratedMatchup[] = JSON.parse(curRaw);

  const orbiRx = /orbi\.kr|오르비/i;
  const orbiHits =
    (orbiRx.test(unisRaw) ? 1 : 0) +
    (orbiRx.test(caRaw) ? 1 : 0) +
    (orbiRx.test(admRaw) ? 1 : 0) +
    (orbiRx.test(curRaw) ? 1 : 0);

  const slugSet = new Set<string>();
  const duplicateSlugs: string[] = [];
  let badCoords = 0;
  let photos = 0;
  let officialStats = 0;
  let usIpeds = 0;
  let localYtUnis = 0;
  let localYtVideos = 0;
  const countries = new Set<string>();
  const byRegion: Record<string, number> = {};

  for (const u of unis) {
    if (slugSet.has(u.slug)) duplicateSlugs.push(u.slug);
    slugSet.add(u.slug);
    if (!Number.isFinite(u.lat) || !Number.isFinite(u.lng) || Math.abs(u.lat) > 90 || Math.abs(u.lng) > 180) {
      badCoords++;
    }
    if (u.coverPhotoUrl) photos++;
    if (
      u.officialStats?.acceptanceRate != null ||
      u.officialStats?.competitionRate != null ||
      u.officialStats?.totalStudents != null
    ) {
      officialStats++;
    }
    if (u.region === "US" && u.officialStats?.acceptanceRate != null) usIpeds++;
    const realYt = (u.youtube || []).filter((v) => Boolean(v.youtubeId));
    if (realYt.length > 0) {
      localYtUnis++;
      localYtVideos += realYt.length;
    }
    countries.add(u.countryCode || u.country);
    byRegion[u.region] = (byRegion[u.region] || 0) + 1;
  }

  const pairCounts = new Map<string, number>();
  const caUnisRepresented = new Set<string>();
  for (const s of ca) {
    const slugs = Array.from(new Set(s.admittedSlugs || []));
    for (const sl of slugs) caUnisRepresented.add(sl);
    for (let i = 0; i < slugs.length; i++) {
      for (let j = i + 1; j < slugs.length; j++) {
        const key = [slugs[i], slugs[j]].sort().join("__");
        pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
      }
    }
  }

  const validEntitySlugs = new Set([...slugSet, "med", "dent", "pharm", "oriental", "vet"]);
  const brokenCurated = cur
    .filter((m) => !validEntitySlugs.has(m.leftSlug) || !validEntitySlugs.has(m.rightSlug))
    .map((m) => m.id);

  console.log(
    JSON.stringify(
      {
        orbiHits,
        duplicateSlugs,
        badCoords,
        brokenCurated,
        universities: unis.length,
        countries: countries.size,
        byRegion,
        campusPhotos: `${photos}/${unis.length} (${Math.round((photos / unis.length) * 1000) / 10}%)`,
        officialStats: `${officialStats}/${unis.length} (${Math.round((officialStats / unis.length) * 1000) / 10}%)`,
        usIpedsCoverage: `${usIpeds}/${byRegion.US || 0}`,
        localYoutubeUnis: `${localYtUnis}/${unis.length} (${Math.round((localYtUnis / unis.length) * 1000) / 10}%)`,
        localYoutubeVideos: localYtVideos,
        crossAdmitDecisions: ca.length,
        uniqueCrossAdmitPairs: pairCounts.size,
        uniqueUnisInCrossAdmit: caUnisRepresented.size,
        admissionsRecords: adm.length,
        curatedMatchups: cur.length,
      },
      null,
      2
    )
  );
}

main();
