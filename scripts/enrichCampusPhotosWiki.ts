import fs from "fs";
import path from "path";
import type { UniversityProfile } from "../lib/types";

/**
 * Enrich all global universities missing `coverPhotoUrl` using the official,
 * keyless Wikipedia REST API (https://en.wikipedia.org/api/rest_v1/page/summary/...).
 * 0% scraping, 100% documented Wikimedia REST endpoint with proper User-Agent.
 */

const WIKI_OVERRIDES: Record<string, string> = {
  "ut-austin": "University of Texas at Austin",
  "uw-madison": "University of Wisconsin–Madison",
  "ohio-state": "Ohio State University",
  "penn-state": "Pennsylvania State University",
  "william-mary": "William & Mary",
  "texas-am": "Texas A&M University",
  "umass-amherst": "University of Massachusetts Amherst",
  "cu-boulder": "University of Colorado Boulder",
  "ut-dallas": "University of Texas at Dallas",
  "lmu-munich": "Ludwig Maximilian University of Munich",
  "rwth-aachen": "RWTH Aachen University",
  "tu-berlin": "Technical University of Berlin",
  "fu-berlin": "Free University of Berlin",
  "tu-delft": "Delft University of Technology",
  "uva-nl": "University of Amsterdam",
  "ie-university": "IE University",
  "ku-leuven": "KU Leuven",
  "tu-wien": "TU Wien",
  "iit-bombay": "IIT Bombay",
  "iit-delhi": "IIT Delhi",
  "iit-madras": "IIT Madras",
  "iit-kanpur": "IIT Kanpur",
  "iit-kharagpur": "IIT Kharagpur",
  "iit-roorkee": "IIT Roorkee",
  "iit-guwahati": "IIT Guwahati",
  "iit-hyderabad": "IIT Hyderabad",
  "iit-bhu": "Indian Institute of Technology (BHU) Varanasi",
  iisc: "Indian Institute of Science",
  "bits-pilani": "BITS Pilani",
  "iiit-hyderabad": "International Institute of Information Technology, Hyderabad",
  "nit-trichy": "National Institute of Technology, Tiruchirappalli",
  "nit-surathkal": "National Institute of Technology Karnataka",
  "nit-warangal": "National Institute of Technology, Warangal",
  "iim-ahmedabad": "Indian Institute of Management Ahmedabad",
  "iim-bangalore": "Indian Institute of Management Bangalore",
  usp: "University of São Paulo",
  unicamp: "State University of Campinas",
  unam: "National Autonomous University of Mexico",
  "tec-monterrey": "Monterrey Institute of Technology and Higher Education",
  "uc-chile": "Pontifical Catholic University of Chile",
  uba: "University of Buenos Aires",
  uniandes: "University of the Andes (Colombia)",
  "nyu-abudhabi": "New York University Abu Dhabi",
  kaust: "King Abdullah University of Science and Technology",
  technion: "Technion – Israel Institute of Technology",
};

async function fetchWikiThumbnail(title: string): Promise<string | null> {
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      title.replace(/\s+/g, "_")
    )}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "CrossAdmitCampusGalleryBot/1.0 (https://www.crossadmit.com)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      thumbnail?: { source?: string; width?: number; height?: number };
      originalimage?: { source?: string; width?: number; height?: number };
    };
    const thumb = json.thumbnail?.source;
    if (!thumb) return null;
    // Skip SVG/logo/map placeholders — prefer real photos (.jpg/.jpeg/.png)
    if (/\.svg/i.test(thumb) || /logo|seal|coat_of_arms|flag/i.test(thumb)) return null;
    // Upsize Wikimedia thumb to crisp 960px width if possible
    return thumb.replace(/\/\d+px-/, "/960px-");
  } catch {
    return null;
  }
}

async function main() {
  const filePath = path.join(process.cwd(), "data", "universities.json");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  const targets = unis.filter((u) => !u.coverPhotoUrl);

  console.log(`Enriching campus photos via Wikimedia REST API for ${targets.length} universities...`);

  let enriched = 0;
  for (let i = 0; i < targets.length; i += 6) {
    const chunk = targets.slice(i, i + 6);
    await Promise.all(
      chunk.map(async (u) => {
        const title = WIKI_OVERRIDES[u.slug] || u.name.en.replace(/\s*\([^)]*\)\s*/g, "").trim();
        const photo = await fetchWikiThumbnail(title);
        if (photo) {
          u.coverPhotoUrl = photo;
          if (u.gallery && u.gallery[0] && !u.gallery[0].imageUrl) {
            u.gallery[0].imageUrl = photo;
          }
          enriched++;
        }
      })
    );
  }

  fs.writeFileSync(filePath, JSON.stringify(unis, null, 2), "utf-8");

  const withCover = unis.filter((u) => Boolean(u.coverPhotoUrl)).length;
  console.log(
    JSON.stringify(
      {
        enriched,
        totalWithCampusPhoto: `${withCover}/${unis.length}`,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[enrichCampusPhotosWiki] Fatal:", err);
  process.exit(1);
});
