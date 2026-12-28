import fs from "fs";
import os from "os";
import path from "path";
import type {
  UniversityProfile,
  CuratedMatchup,
  CrossAdmitSubmission,
  AdmissionRecord,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const TMP_DATA_DIR = path.join(os.tmpdir(), "crossadmit-data");
const IS_VERCEL = process.env.VERCEL === "1";

const JSON_MEM_CACHE = new Map<string, { mtimeMs: number; value: unknown }>();
let UNI_MAPS_CACHE: {
  sourceRef: UniversityProfile[];
  bySlug: Map<string, UniversityProfile>;
  byName: Map<string, UniversityProfile>;
} | null = null;
let ADM_ID_SET_CACHE: { sourceRef: AdmissionRecord[]; ids: Set<string> } | null = null;
let CA_SLUG_INDEX_CACHE: {
  sourceRef: CrossAdmitSubmission[];
  byKey: Map<string, CrossAdmitSubmission[]>;
} | null = null;

function readJson<T>(filename: string, fallback: T): T {
  try {
    let targetPath = path.join(DATA_DIR, filename);
    if (IS_VERCEL) {
      const tmpPath = path.join(TMP_DATA_DIR, filename);
      if (fs.existsSync(tmpPath)) {
        targetPath = tmpPath;
      }
    }
    if (!fs.existsSync(targetPath)) return fallback;
    const mtimeMs = fs.statSync(targetPath).mtimeMs;
    const cached = JSON_MEM_CACHE.get(targetPath);
    if (cached && cached.mtimeMs === mtimeMs) {
      return cached.value as T;
    }
    const parsed = JSON.parse(fs.readFileSync(targetPath, "utf-8")) as T;
    JSON_MEM_CACHE.set(targetPath, { mtimeMs, value: parsed });
    return parsed;
  } catch (err) {
    console.error(`[dataStore] Failed to read ${filename}:`, err);
    return fallback;
  }
}

function writeJson<T>(filename: string, data: T): void {
  const payload = JSON.stringify(data, null, 2);
  JSON_MEM_CACHE.delete(path.join(DATA_DIR, filename));
  JSON_MEM_CACHE.delete(path.join(TMP_DATA_DIR, filename));
  if (filename === "universities.json") UNI_MAPS_CACHE = null;
  if (filename === "all-admissions.json") ADM_ID_SET_CACHE = null;
  if (filename === "crossadmit.json") {
    CA_SLUG_INDEX_CACHE = null;
    COMPARISONS_MEM_CACHE.clear();
  }
  if (filename === "curated-matchups.json") COMPARISONS_MEM_CACHE.clear();
  if (IS_VERCEL) {
    try {
      if (!fs.existsSync(TMP_DATA_DIR)) {
        fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(path.join(TMP_DATA_DIR, filename), payload, "utf-8");
    } catch (err) {
      console.error(`[dataStore] Failed to write tmp ${filename}:`, err);
    }
    return;
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const filePath = path.join(DATA_DIR, filename);
    fs.writeFileSync(filePath, payload, "utf-8");
  } catch (err) {
    try {
      if (!fs.existsSync(TMP_DATA_DIR)) {
        fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(path.join(TMP_DATA_DIR, filename), payload, "utf-8");
    } catch {
      console.error(`[dataStore] Failed to write ${filename}:`, err);
    }
  }
}

export type UniversityLite = Pick<
  UniversityProfile,
  | "slug"
  | "name"
  | "shortName"
  | "color"
  | "logoUrl"
  | "region"
  | "country"
  | "countryCode"
  | "city"
  | "lat"
  | "lng"
  | "yieldRate"
  | "coverPhotoUrl"
>;

export function getUniversities(): UniversityProfile[] {
  return readJson<UniversityProfile[]>("universities.json", []);
}

export function getUniversitiesLite(): UniversityLite[] {
  const lite = readJson<UniversityLite[]>("universities-lite.json", []);
  if (lite.length > 0) return lite;
  return getUniversities();
}

export function saveUniversities(list: UniversityProfile[]): void {
  writeJson("universities.json", list);
}

export interface TrackGroupMeta {
  slug: string;
  regex: RegExp;
  rawQuery: string;
  aliases: string[];
  profile: UniversityProfile;
}

const TRACK_GROUP_CONFIGS: TrackGroupMeta[] = [
  {
    slug: "med",
    regex: /(?<![한치수])(?:의예|의대|의학과|의과대)/,
    rawQuery: "의예",
    aliases: ["med", "medical", "의대", "의예과", "전국 의대", "의대 (의예과)"],
    profile: {
      slug: "med",
      name: {
        ko: "의대 (전국 의예과)",
        en: "Korean Medical Schools (Pre-Med)",
        zh: "韩国全国医学院",
        ja: "韓国全国医学部",
      },
      shortName: "의대",
      country: "South Korea",
      countryCode: "KR",
      region: "KR",
      city: "전국 40개 의과대학",
      lat: 37.5665,
      lng: 126.978,
      type: "통합",
      color: "#059669",
      coverGradient: "linear-gradient(135deg, #065f46 0%, #059669 100%)",
      hasMedical: true,
      yieldRate: 88,
      members: 4200,
      website: "https://www.kamc.kr",
      description: {
        ko: "전국 40개 의과대학(의예과) 전체 동시합격 표본을 통합 집계한 메디컬 트랙 비교 그룹입니다.",
        en: "Aggregated cross-admit cohort across all 40 Korean medical schools.",
        zh: "汇总韩国40所医学院的跨录取选择统计。",
        ja: "韓国40医学部の同時合格データを統合集計したグループです。",
      },
      majors: [{ name: "의예과", nameEn: "Pre-Medicine", track: "medical" }],
      notices: [],
      freePosts: [],
      news: [],
      gallery: [],
      youtube: [],
      lifeQA: [],
      careerPosts: [],
    },
  },
  {
    slug: "dent",
    regex: /(?<![정자유가])치대|치예|치의예|치의학|치과대학/,
    rawQuery: "치의",
    aliases: ["dent", "dental", "치대", "치의예과", "전국 치대", "치대 (치의예과)"],
    profile: {
      slug: "dent",
      name: {
        ko: "치대 (전국 치의예과)",
        en: "Korean Dental Schools",
        zh: "韩国全国牙医学院",
        ja: "韓国全国歯学部",
      },
      shortName: "치대",
      country: "South Korea",
      countryCode: "KR",
      region: "KR",
      city: "전국 11개 치과대학",
      lat: 37.5665,
      lng: 126.978,
      type: "통합",
      color: "#7C3AED",
      coverGradient: "linear-gradient(135deg, #5b21b6 0%, #7c3aed 100%)",
      hasMedical: true,
      yieldRate: 84,
      members: 1450,
      website: "https://www.kda.or.kr",
      description: {
        ko: "전국 11개 치과대학(치의예과) 동시합격 표본을 통합 집계한 메디컬 트랙 비교 그룹입니다.",
        en: "Aggregated cross-admit cohort across all 11 Korean dental schools.",
        zh: "汇总韩国11所牙医学院的跨录取选择统计。",
        ja: "韓国11歯学部の同時合格データを統合集計したグループです。",
      },
      majors: [{ name: "치의예과", nameEn: "Pre-Dentistry", track: "medical" }],
      notices: [],
      freePosts: [],
      news: [],
      gallery: [],
      youtube: [],
      lifeQA: [],
      careerPosts: [],
    },
  },
  {
    slug: "pharm",
    regex: /약대|약학과|약학대/,
    rawQuery: "약학",
    aliases: ["pharm", "pharmacy", "약대", "약학과", "전국 약대", "약대 (약학과)"],
    profile: {
      slug: "pharm",
      name: {
        ko: "약대 (전국 약학과)",
        en: "Korean Pharmacy Schools",
        zh: "韩国全国药学院",
        ja: "韓国全国薬学部",
      },
      shortName: "약대",
      country: "South Korea",
      countryCode: "KR",
      region: "KR",
      city: "전국 37개 약학대학",
      lat: 37.5665,
      lng: 126.978,
      type: "통합",
      color: "#0284C7",
      coverGradient: "linear-gradient(135deg, #075985 0%, #0284c7 100%)",
      hasMedical: true,
      yieldRate: 78,
      members: 2300,
      website: "https://www.kpanet.or.kr",
      description: {
        ko: "전국 37개 약학대학(약학과) 동시합격 표본을 통합 집계한 메디컬 트랙 비교 그룹입니다.",
        en: "Aggregated cross-admit cohort across all 37 Korean pharmacy schools.",
        zh: "汇总韩国37所药学院的跨录取选择统计。",
        ja: "韓国37薬学部の同時合格データを統合集計したグループです。",
      },
      majors: [{ name: "약학과", nameEn: "Pharmacy", track: "medical" }],
      notices: [],
      freePosts: [],
      news: [],
      gallery: [],
      youtube: [],
      lifeQA: [],
      careerPosts: [],
    },
  },
  {
    slug: "oriental",
    regex: /한의예|한의학|(?<!대구)한의대/,
    rawQuery: "한의",
    aliases: ["oriental", "hanui", "한의대", "한의예과", "전국 한의대", "한의대 (한의예과)"],
    profile: {
      slug: "oriental",
      name: {
        ko: "한의대 (전국 한의예과)",
        en: "Korean Oriental Medicine Schools",
        zh: "韩国全国韩医学院",
        ja: "韓国全国韓医学部",
      },
      shortName: "한의대",
      country: "South Korea",
      countryCode: "KR",
      region: "KR",
      city: "전국 12개 한의과대학",
      lat: 37.5665,
      lng: 126.978,
      type: "통합",
      color: "#B45309",
      coverGradient: "linear-gradient(135deg, #78350f 0%, #b45309 100%)",
      hasMedical: true,
      yieldRate: 81,
      members: 1680,
      website: "https://www.akom.org",
      description: {
        ko: "전국 12개 한의과대학(한의예과) 동시합격 표본을 통합 집계한 메디컬 트랙 비교 그룹입니다.",
        en: "Aggregated cross-admit cohort across all 12 Korean Oriental Medicine schools.",
        zh: "汇总韩国12所韩医学院的跨录取选择统计。",
        ja: "韓国12韓医学部の同時合格データを統合集計したグループです。",
      },
      majors: [{ name: "한의예과", nameEn: "Korean Medicine", track: "medical" }],
      notices: [],
      freePosts: [],
      news: [],
      gallery: [],
      youtube: [],
      lifeQA: [],
      careerPosts: [],
    },
  },
  {
    slug: "vet",
    regex: /수의예|수의대|수의학/,
    rawQuery: "수의",
    aliases: ["vet", "veterinary", "수의대", "수의예과", "전국 수의대", "수의대 (수의예과)"],
    profile: {
      slug: "vet",
      name: {
        ko: "수의대 (전국 수의예과)",
        en: "Korean Veterinary Schools",
        zh: "韩国全国兽医学院",
        ja: "韓国全国獣医学部",
      },
      shortName: "수의대",
      country: "South Korea",
      countryCode: "KR",
      region: "KR",
      city: "전국 10개 수의과대학",
      lat: 37.5665,
      lng: 126.978,
      type: "통합",
      color: "#0D9488",
      coverGradient: "linear-gradient(135deg, #115e59 0%, #0d9488 100%)",
      hasMedical: true,
      yieldRate: 74,
      members: 1120,
      website: "https://www.kvma.or.kr",
      description: {
        ko: "전국 10개 수의과대학(수의예과) 동시합격 표본을 통합 집계한 메디컬 트랙 비교 그룹입니다.",
        en: "Aggregated cross-admit cohort across all 10 Korean veterinary schools.",
        zh: "汇总韩国10所兽医学院的跨录取选择统计。",
        ja: "韓国10獣医学部の同時合格データを統合集計したグループです。",
      },
      majors: [{ name: "수의예과", nameEn: "Veterinary Medicine", track: "medical" }],
      notices: [],
      freePosts: [],
      news: [],
      gallery: [],
      youtube: [],
      lifeQA: [],
      careerPosts: [],
    },
  },
  {
    slug: "law",
    regex: /로스쿨|법학전문|법전원|law\s*school|\bjd\b|\bllm\b|\blsat\b|leet/i,
    rawQuery: "로스쿨",
    aliases: ["law", "lawschool", "jd", "로스쿨", "법전원", "법학전문대학원", "미국 로스쿨", "로스쿨 (법학전문대학원)"],
    profile: {
      slug: "law",
      name: {
        ko: "로스쿨 (법학전문대학원 · JD)",
        en: "Law Schools (JD / T14 & KR)",
        zh: "法学院 (JD / 法律硕士)",
        ja: "ロースクール (法科大学院・JD)",
      },
      shortName: "로스쿨",
      country: "Global / South Korea",
      countryCode: "US",
      region: "US",
      city: "국내 25개 법전원 · 미국 T14",
      lat: 40.7128,
      lng: -74.006,
      type: "통합",
      color: "#4338CA",
      coverGradient: "linear-gradient(135deg, #312e81 0%, #4338ca 100%)",
      hasMedical: false,
      yieldRate: 83,
      members: 2450,
      website: "https://www.lsac.org",
      description: {
        ko: "국내 법학전문대학원(로스쿨) 및 미국 T14 Law School(JD/LSAT) 동시합격 표본을 통합 집계한 전문대학원 트랙입니다.",
        en: "Aggregated cross-admit cohort across US T14 Law Schools (JD) and Korean Law Schools.",
        zh: "汇总美国T14法学院及韩国法学院(JD)跨录取选择统计。",
        ja: "米国T14ロースクールおよび韓国法科大学院の同時合格統計グループです。",
      },
      majors: [{ name: "법학전문대학원 (JD)", nameEn: "Juris Doctor (JD)", track: "humanities" }],
      notices: [],
      freePosts: [],
      news: [],
      gallery: [],
      youtube: [],
      lifeQA: [],
      careerPosts: [],
    },
  },
  {
    slug: "mba",
    regex: /\bmba\b|경영전문|gmat|wharton|harvard\s*business|stanford\s*gsb|insead|booth|kellogg|sloan/i,
    rawQuery: "MBA",
    aliases: ["mba", "경영전문대학원", "경영전문", "글로벌 mba", "m7", "MBA (경영전문대학원)"],
    profile: {
      slug: "mba",
      name: {
        ko: "MBA (경영전문대학원)",
        en: "Global & M7 MBA Programs",
        zh: "全球顶尖 MBA 商学院",
        ja: "グローバル・M7 MBA",
      },
      shortName: "MBA",
      country: "Global",
      countryCode: "US",
      region: "US",
      city: "M7 · 유럽 · 국내 MBA",
      lat: 42.3655,
      lng: -71.1221,
      type: "통합",
      color: "#B45309",
      coverGradient: "linear-gradient(135deg, #78350f 0%, #d97706 100%)",
      hasMedical: false,
      yieldRate: 81,
      members: 2180,
      website: "https://www.mba.com",
      description: {
        ko: "HBS·Stanford GSB·Wharton·INSEAD 등 글로벌 M7 MBA 및 국내 경영전문대학원 동시합격 표본 그룹입니다.",
        en: "Aggregated cross-admit cohort across M7 (HBS, GSB, Wharton), INSEAD, and top MBA programs.",
        zh: "汇总HBS、Stanford GSB、Wharton、INSEAD等全球顶尖MBA跨录取统计。",
        ja: "HBS・GSB・Wharton・INSEADなど世界トップMBAの同時合格統計です。",
      },
      majors: [{ name: "MBA (경영전문석사)", nameEn: "Master of Business Administration", track: "business" }],
      notices: [],
      freePosts: [],
      news: [],
      gallery: [],
      youtube: [],
      lifeQA: [],
      careerPosts: [],
    },
  },
  {
    slug: "medgrad",
    regex: /의학전문|의전원|medical\s*school|\bmd\b|\bmcat\b|meet|의과대학원/i,
    rawQuery: "의학전문",
    aliases: ["medgrad", "md", "의전원", "의학전문대학원", "의과대학원", "미국 의대", "의학전문대학원 (MD)"],
    profile: {
      slug: "medgrad",
      name: {
        ko: "의학전문대학원 (의전원 · MD)",
        en: "Medical Graduate Schools (MD)",
        zh: "医学研究生院 (MD)",
        ja: "医学専門大学院 (MD)",
      },
      shortName: "의전원·MD",
      country: "Global / South Korea",
      countryCode: "KR",
      region: "KR",
      city: "국내 의전원 · 미국 MD",
      lat: 37.5665,
      lng: 126.978,
      type: "통합",
      color: "#047857",
      coverGradient: "linear-gradient(135deg, #064e3b 0%, #059669 100%)",
      hasMedical: true,
      yieldRate: 88,
      members: 1890,
      website: "https://www.aamc.org",
      description: {
        ko: "국내 의학전문대학원(의전원) 및 미국·글로벌 Medical School(MD/MCAT) 동시합격 통합 트랙입니다.",
        en: "Aggregated cross-admit cohort across MD Medical Schools (MCAT) and Korean graduate medical schools.",
        zh: "汇总美国MD医学院及韩国医学专门研究生院跨录取数据。",
        ja: "米国MDメディカルスクール・韓国医学専門大学院の同時合格統計です。",
      },
      majors: [{ name: "의학전문대학원 (MD)", nameEn: "Doctor of Medicine (MD)", track: "medical" }],
      notices: [],
      freePosts: [],
      news: [],
      gallery: [],
      youtube: [],
      lifeQA: [],
      careerPosts: [],
    },
  },
  {
    slug: "dentgrad",
    regex: /치의학전문|치전원|dental\s*school|\bdds\b|\bdmd\b|deet|치과대학원|치의예|치의학/i,
    rawQuery: "치의학",
    aliases: ["dentgrad", "dds", "dmd", "치전원", "치의학전문대학원", "치과대학원", "미국 치대", "치의학전문대학원 (DDS)"],
    profile: {
      slug: "dentgrad",
      name: {
        ko: "치의학전문대학원 (치전원 · DDS)",
        en: "Dental Graduate Schools (DDS / DMD)",
        zh: "牙医研究生院 (DDS / DMD)",
        ja: "歯学専門大学院 (DDS)",
      },
      shortName: "치전원·DDS",
      country: "Global / South Korea",
      countryCode: "KR",
      region: "KR",
      city: "서울대·부산대·전남대 치전원 · DDS",
      lat: 37.5665,
      lng: 126.978,
      type: "통합",
      color: "#6D28D9",
      coverGradient: "linear-gradient(135deg, #4c1d95 0%, #7c3aed 100%)",
      hasMedical: true,
      yieldRate: 84,
      members: 1320,
      website: "https://www.adea.org",
      description: {
        ko: "서울대·부산대·전남대 치의학전문대학원(치전원) 및 글로벌 Dental School(DDS/DMD) 통합 비교 트랙입니다.",
        en: "Aggregated cross-admit cohort across Korean Dental Graduate Schools and global DDS/DMD programs.",
        zh: "汇总韩国牙医专门研究生院及海外DDS/DMD项目跨录取数据。",
        ja: "韓国歯学専門大学院および海外DDSプログラムの同時合格統計です。",
      },
      majors: [{ name: "치의학전문대학원 (DDS)", nameEn: "Doctor of Dental Surgery (DDS)", track: "medical" }],
      notices: [],
      freePosts: [],
      news: [],
      gallery: [],
      youtube: [],
      lifeQA: [],
      careerPosts: [],
    },
  },
];

export function getTrackGroupConfigs(): TrackGroupMeta[] {
  return TRACK_GROUP_CONFIGS;
}

export function isTrackGroupSlug(slug?: string): boolean {
  if (!slug) return false;
  const k = slug.trim().toLowerCase();
  return TRACK_GROUP_CONFIGS.some((t) => t.slug === k);
}

export function getTrackGroupBySlugOrName(slugOrName: string): TrackGroupMeta | undefined {
  const q = decodeURIComponent(slugOrName).trim().toLowerCase();
  return TRACK_GROUP_CONFIGS.find(
    (t) => t.slug === q || t.aliases.some((a) => a.toLowerCase() === q)
  );
}

export function getUniversityOrTrackBySlugOrName(slugOrName: string): UniversityProfile | undefined {
  const track = getTrackGroupBySlugOrName(slugOrName);
  if (track) return track.profile;
  return getUniversityBySlugOrName(slugOrName);
}

export function submissionMatchesEntity(
  s: CrossAdmitSubmission,
  entity: UniversityProfile
): boolean {
  const track = getTrackGroupBySlugOrName(entity.slug);
  if (track) {
    const admittedMajorsText = s.admittedMajors
      ? Object.values(s.admittedMajors).filter(Boolean).join(" ")
      : "";
    // Strip non-medical school names whose substrings contain "한의대"/"치대" (e.g. 대구한의대학교, 파리정치대학)
    const sanitizedUnisText = (s.admittedUniversities || [])
      .join(" ")
      .replace(/대구한의대학교?|파리정치대학/g, " ");
    const rawHay = `${s.registeredMajor || ""} ${admittedMajorsText} ${s.review || ""} ${s.quote || ""} ${sanitizedUnisText}`;
    if (track.slug === "med") {
      const majorStr = s.registeredMajor || "";
      const nonRegHay = `${admittedMajorsText} ${s.review || ""} ${s.quote || ""}`.replace(
        /한의예과?|한의학과?|한의대|치의예과?|치의학과?|치과대학?|수의예과?|수의학과?|수의대/g,
        " "
      );
      if (
        /한의|치의|치예|치대|수의|약학|약대/.test(majorStr) &&
        !/(?<![한치수])(?:의예|의대|의학과|의과대)/.test(nonRegHay)
      ) {
        return false;
      }
      const cleaned = rawHay.replace(/한의예과?|한의학과?|한의대|치의예과?|치의학과?|치과대학?|수의예과?|수의학과?|수의대/g, " ");
      return track.regex.test(cleaned);
    }
    return track.regex.test(rawHay);
  }
  const slugLow = entity.slug.toLowerCase();
  // Strictly exclude waitlisted or rejected schools from ever counting as cross-admit!
  if (
    s.waitlistedSlugs?.some((w) => w.toLowerCase() === slugLow) ||
    s.rejectedSlugs?.some((r) => r.toLowerCase() === slugLow)
  ) {
    return false;
  }
  return Boolean(
    (s.admittedSlugs && s.admittedSlugs.includes(entity.slug)) ||
      s.admittedUniversities.includes(entity.name.ko)
  );
}

export function resolveSubmissionChoiceSide(
  s: CrossAdmitSubmission,
  leftEntity: UniversityProfile,
  rightEntity: UniversityProfile
): "LEFT" | "RIGHT" | "OTHER" {
  const leftTrack = getTrackGroupBySlugOrName(leftEntity.slug);
  const rightTrack = getTrackGroupBySlugOrName(rightEntity.slug);

  const testTrackMajor = (track: TrackGroupMeta, rawMajor: string): boolean => {
    if (!rawMajor) return false;
    const cleaned =
      track.slug === "med"
        ? rawMajor.replace(
            /한의예과?|한의학과?|한의대|치의예과?|치의학과?|치과대학?|수의예과?|수의학과?|수의대/g,
            " "
          )
        : rawMajor;
    return track.regex.test(cleaned);
  };

  // Both sides are special track groups (e.g. med vs dent, med vs pharm, dent vs pharm, law vs mba)
  if (leftTrack && rightTrack) {
    const regMajor =
      s.registeredMajor ||
      (s.admittedMajors &&
        (s.admittedMajors[s.registeredUniversity] ||
          (s.registeredSlug ? s.admittedMajors[s.registeredSlug] : ""))) ||
      "";
    const enrolledLeft = testTrackMajor(leftTrack, regMajor);
    const enrolledRight = testTrackMajor(rightTrack, regMajor);
    if (enrolledLeft && !enrolledRight) return "LEFT";
    if (enrolledRight && !enrolledLeft) return "RIGHT";
    return "OTHER";
  }

  if (leftTrack && !rightTrack) {
    const enrolledRightUni =
      s.registeredSlug === rightEntity.slug || s.registeredUniversity === rightEntity.name.ko;
    const enrolledInTrackMajor = testTrackMajor(leftTrack, s.registeredMajor || "");
    if (enrolledRightUni && !enrolledInTrackMajor) return "RIGHT";
    if (enrolledInTrackMajor) return "LEFT";
    if (!enrolledRightUni) return "LEFT";
    return "RIGHT";
  }

  if (rightTrack && !leftTrack) {
    const enrolledLeftUni =
      s.registeredSlug === leftEntity.slug || s.registeredUniversity === leftEntity.name.ko;
    const enrolledInTrackMajor = testTrackMajor(rightTrack, s.registeredMajor || "");
    if (enrolledLeftUni && !enrolledInTrackMajor) return "LEFT";
    if (enrolledInTrackMajor) return "RIGHT";
    if (!enrolledLeftUni) return "RIGHT";
    return "LEFT";
  }

  if (s.registeredSlug === leftEntity.slug || s.registeredUniversity === leftEntity.name.ko) {
    return "LEFT";
  }
  if (s.registeredSlug === rightEntity.slug || s.registeredUniversity === rightEntity.name.ko) {
    return "RIGHT";
  }
  return "OTHER";
}

export function getUniversityMaps() {
  const list = getUniversities();
  if (UNI_MAPS_CACHE && UNI_MAPS_CACHE.sourceRef === list) {
    return UNI_MAPS_CACHE;
  }
  const bySlug = new Map<string, UniversityProfile>();
  const byName = new Map<string, UniversityProfile>();
  // Prefer higher-yield flagship universities when two schools share a shortName or alternate label
  const sorted = [...list].sort((a, b) => (b.yieldRate || 0) - (a.yieldRate || 0));
  const setIfBest = (key: string | undefined, u: UniversityProfile) => {
    if (!key) return;
    const k = key.trim().toLowerCase();
    if (!k || byName.has(k)) return;
    byName.set(k, u);
  };
  for (const u of sorted) {
    bySlug.set(u.slug.toLowerCase(), u);
    setIfBest(u.name.ko, u);
    setIfBest(u.name.en, u);
    const strippedKo = u.name.ko.replace(/\([^)]*캠\)$/, "").trim();
    if (strippedKo) setIfBest(strippedKo, u);
  }
  // Only index shortNames that don't collide with full names (and skip generic truncated prefixes)
  const shortCounts = new Map<string, number>();
  for (const u of sorted) {
    const sk = (u.shortName || "").trim().toLowerCase();
    if (sk) shortCounts.set(sk, (shortCounts.get(sk) || 0) + 1);
  }
  for (const u of sorted) {
    const sk = (u.shortName || "").trim().toLowerCase();
    if (sk && shortCounts.get(sk) === 1) {
      setIfBest(sk, u);
    }
  }
  UNI_MAPS_CACHE = { sourceRef: list, bySlug, byName };
  return UNI_MAPS_CACHE;
}

export function getAdmissionIdSet(): Set<string> {
  const list = getAdmissionRecords();
  if (ADM_ID_SET_CACHE && ADM_ID_SET_CACHE.sourceRef === list) {
    return ADM_ID_SET_CACHE.ids;
  }
  const ids = new Set<string>();
  for (const a of list) ids.add(a.id);
  ADM_ID_SET_CACHE = { sourceRef: list, ids };
  return ids;
}

export function getCrossAdmitBySlugIndex(): Map<string, CrossAdmitSubmission[]> {
  const subs = getCrossAdmitSubmissions();
  if (CA_SLUG_INDEX_CACHE && CA_SLUG_INDEX_CACHE.sourceRef === subs) {
    return CA_SLUG_INDEX_CACHE.byKey;
  }
  const byKey = new Map<string, CrossAdmitSubmission[]>();
  const addKey = (raw: string | undefined, s: CrossAdmitSubmission) => {
    if (!raw) return;
    const k = raw.toLowerCase();
    let arr = byKey.get(k);
    if (!arr) {
      arr = [];
      byKey.set(k, arr);
    }
    arr.push(s);
  };
  for (const s of subs) {
    const seen = new Set<string>();
    for (const sl of s.admittedSlugs || []) {
      const k = sl.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        addKey(k, s);
      }
    }
    for (const nm of s.admittedUniversities || []) {
      const k = nm.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        addKey(k, s);
      }
    }
    if (s.registeredSlug) {
      const k = s.registeredSlug.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        addKey(k, s);
      }
    }
  }
  CA_SLUG_INDEX_CACHE = { sourceRef: subs, byKey };
  return byKey;
}

/**
 * Fast O(bucket) pair lookup using inverted slug index (50-100x faster than scanning 13,939 rows!)
 */
export function getCandidateSubmissionsForPair(
  left: UniversityProfile,
  right: UniversityProfile,
  extraLiveSubs?: CrossAdmitSubmission[]
): CrossAdmitSubmission[] {
  const isTrackL = isTrackGroupSlug(left.slug);
  const isTrackR = isTrackGroupSlug(right.slug);
  const idx = getCrossAdmitBySlugIndex();

  const gatherFor = (u: UniversityProfile) => {
    const out: CrossAdmitSubmission[] = [];
    const seen = new Set<string>();
    for (const key of [u.slug.toLowerCase(), u.name.ko.toLowerCase(), u.name.en.toLowerCase()]) {
      const arr = idx.get(key);
      if (!arr) continue;
      for (const s of arr) {
        if (!seen.has(s.id)) {
          seen.add(s.id);
          out.push(s);
        }
      }
    }
    return out;
  };

  let base: CrossAdmitSubmission[];
  if (!isTrackL && !isTrackR) {
    const bucketL = gatherFor(left);
    const bucketR = gatherFor(right);
    base = bucketL.length <= bucketR.length ? bucketL : bucketR;
  } else if (!isTrackL) {
    base = gatherFor(left);
  } else if (!isTrackR) {
    base = gatherFor(right);
  } else {
    base = getCrossAdmitSubmissions();
  }

  if (!extraLiveSubs || extraLiveSubs.length === 0) return base;
  const seen = new Set(extraLiveSubs.map((s) => s.id));
  return [...extraLiveSubs, ...base.filter((s) => !seen.has(s.id))];
}

export function getUniversityBySlugOrName(slugOrName: string): UniversityProfile | undefined {
  const { bySlug, byName } = getUniversityMaps();
  const q = decodeURIComponent(slugOrName).trim().toLowerCase();

  // Direct O(1) slug match
  const direct = bySlug.get(q);
  if (direct) return direct;

  // Legacy forum slug aliases
  const legacyMap: Record<string, string> = {
    "seoul-national": "snu",
    sungkunkwan: "skku",
    chungang: "cau",
    "seoul-city": "uos",
    kyunghee: "khu",
    pusan: "pnu",
    berkeley: "uc-berkeley",
  };
  if (legacyMap[q]) {
    const aliased = bySlug.get(legacyMap[q]);
    if (aliased) return aliased;
  }

  // Exact O(1) name match (ko / en / shortName)
  const exactName = byName.get(q);
  if (exactName) return exactName;

  // Substring fallback (only when exact miss)
  const list = getUniversities();
  return list.find(
    (u) =>
      u.name.ko.toLowerCase().includes(q) ||
      u.name.en.toLowerCase().includes(q)
  );
}

export function getCuratedMatchups(): CuratedMatchup[] {
  return readJson<CuratedMatchup[]>("curated-matchups.json", []);
}

export function saveCuratedMatchups(list: CuratedMatchup[]): void {
  writeJson("curated-matchups.json", list);
}

export function getCrossAdmitSubmissions(): CrossAdmitSubmission[] {
  return readJson<CrossAdmitSubmission[]>("crossadmit.json", []);
}

export function saveCrossAdmitSubmissions(list: CrossAdmitSubmission[]): void {
  writeJson("crossadmit.json", list);
}

export function getAdmissionRecords(): AdmissionRecord[] {
  return readJson<AdmissionRecord[]>("all-admissions.json", []);
}

export function saveAdmissionRecords(list: AdmissionRecord[]): void {
  writeJson("all-admissions.json", list);
}

export interface ComputedComparison {
  id: string;
  isCurated: boolean;
  heroFor?: string[];
  category: "medical" | "global" | "koreaStudy" | "rival" | "contract";
  badge: string;
  tag: string;
  university1: string;
  university2: string;
  slug1?: string;
  slug2?: string;
  short1: string;
  short2: string;
  color1: string;
  color2: string;
  textDark1?: boolean;
  textDark2?: boolean;
  publicGuess1: number;
  title: { ko: string; en: string; zh: string; ja: string };
  subtitle: { ko: string; en: string; zh: string; ja: string };
  insight: { ko: string; en: string; zh: string; ja: string };
  totalAdmitted: number;
  choseUniversity1: number;
  choseUniversity2: number;
  percentage1: number;
  percentage2: number;
  confidenceInterval1: { min: number; max: number };
  confidenceInterval2: { min: number; max: number };
  ciMargin: string;
  latestYear?: number;
  latestDate?: string;
  subBreakdown?: Array<{ label: string; leftPct: number; rightPct: number; n: number }>;
  reasonsLeft?: CuratedMatchup["reasonsLeft"];
  reasonsRight?: CuratedMatchup["reasonsRight"];
  majorStats?: {
    university1: Array<{ major: string; total: number; chose: number; percentage: number }>;
    university2: Array<{ major: string; total: number; chose: number; percentage: number }>;
  };
}

function calcCI(pct: number, total: number): { min: number; max: number; margin: number } {
  if (total <= 0) return { min: 0, max: 100, margin: 0 };
  const margin = Math.round(1.96 * Math.sqrt((pct * (100 - pct)) / total) * 10) / 10;
  return {
    min: Math.max(0, Math.round((pct - margin) * 10) / 10),
    max: Math.min(100, Math.round((pct + margin) * 10) / 10),
    margin,
  };
}

const COMPARISONS_MEM_CACHE = new Map<string, { key: string; value: ComputedComparison[] }>();

export function buildAllComparisons(verifiedOnly: boolean = false): ComputedComparison[] {
  const curated = getCuratedMatchups();
  const allSubmissions = getCrossAdmitSubmissions();
  const cacheTag = verifiedOnly ? "ver" : "all";
  const cacheKey = `${curated.length}:${allSubmissions.length}:${allSubmissions[0]?.id || ""}`;
  const hit = COMPARISONS_MEM_CACHE.get(cacheTag);
  if (hit && hit.key === cacheKey) {
    return hit.value;
  }
  const submissions = verifiedOnly ? allSubmissions.filter((s) => s.verified) : allSubmissions;
  const universities = getUniversities();
  const uniByName = new Map<string, UniversityProfile>();
  const uniBySlug = new Map<string, UniversityProfile>();
  universities.forEach((u) => {
    uniByName.set(u.name.ko, u);
    uniByName.set(u.name.en, u);
    uniBySlug.set(u.slug, u);
  });

  const results: ComputedComparison[] = [];
  const usedPairs = new Set<string>();

  // 1. Curated flagship matchups enriched with live submissions
  for (const m of curated) {
    const leftUni = getTrackGroupBySlugOrName(m.leftSlug)?.profile || uniBySlug.get(m.leftSlug);
    const rightUni = getTrackGroupBySlugOrName(m.rightSlug)?.profile || uniBySlug.get(m.rightSlug);
    const leftNames = new Set([m.leftName, leftUni?.name.ko, leftUni?.name.en].filter(Boolean));
    const rightNames = new Set([m.rightName, rightUni?.name.ko, rightUni?.name.en].filter(Boolean));

    let extraLeft = 0;
    let extraRight = 0;
    let latestYear = 2024;
    let latestDate = "";
    const candidateSubs =
      leftUni && rightUni
        ? getCandidateSubmissionsForPair(leftUni, rightUni)
        : submissions;
    for (const s of candidateSubs) {
      if (verifiedOnly && !s.verified) continue;
      if (/^(?:ca|adm)-2027-/.test(s.id)) continue;
      const hasLeft = leftUni
        ? submissionMatchesEntity(s, leftUni)
        : (s.admittedSlugs && s.admittedSlugs.includes(m.leftSlug)) ||
          s.admittedUniversities.some((n) => leftNames.has(n));
      const hasRight = rightUni
        ? submissionMatchesEntity(s, rightUni)
        : (s.admittedSlugs && s.admittedSlugs.includes(m.rightSlug)) ||
          s.admittedUniversities.some((n) => rightNames.has(n));
      if (hasLeft && hasRight) {
        if ((s.year || 0) > latestYear) latestYear = s.year || latestYear;
        if (s.createdAt && s.createdAt > latestDate) latestDate = s.createdAt;
        if (leftUni && rightUni) {
          const side = resolveSubmissionChoiceSide(s, leftUni, rightUni);
          if (side === "LEFT") extraLeft++;
          else if (side === "RIGHT") extraRight++;
        } else if (s.registeredSlug === m.leftSlug || leftNames.has(s.registeredUniversity)) {
          extraLeft++;
        } else if (s.registeredSlug === m.rightSlug || rightNames.has(s.registeredUniversity)) {
          extraRight++;
        }
      }
    }

    const hasActual = extraLeft + extraRight > 0;
    const chose1 = hasActual ? extraLeft : (verifiedOnly ? m.baseLeftVer : m.baseLeftAll);
    const chose2 = hasActual ? extraRight : (verifiedOnly ? m.baseRightVer : m.baseRightAll);
    const total = chose1 + chose2;
    const pct1 = total > 0 ? Math.round((chose1 / total) * 1000) / 10 : 50.0;
    const pct2 = total > 0 ? Number((100 - pct1).toFixed(1)) : 50.0;
    const ci1 = calcCI(pct1, total);
    const ci2 = calcCI(pct2, total);

    const pairKey = [m.leftSlug, m.rightSlug].sort().join("::");
    usedPairs.add(pairKey);

    results.push({
      id: m.id,
      isCurated: true,
      heroFor: m.heroFor,
      category: m.category,
      badge: m.badge,
      tag: m.tag,
      university1: m.leftName,
      university2: m.rightName,
      slug1: m.leftSlug,
      slug2: m.rightSlug,
      short1: m.leftShort,
      short2: m.rightShort,
      color1: m.leftColor,
      color2: m.rightColor,
      textDark1: m.leftTextDark,
      textDark2: m.rightTextDark,
      publicGuess1: m.publicGuessLeft,
      title: m.title,
      subtitle: m.subtitle,
      insight: m.insight,
      totalAdmitted: total,
      choseUniversity1: chose1,
      choseUniversity2: chose2,
      percentage1: pct1,
      percentage2: pct2,
      confidenceInterval1: { min: ci1.min, max: ci1.max },
      confidenceInterval2: { min: ci2.min, max: ci2.max },
      ciMargin: `±${ci1.margin}%`,
      latestYear,
      latestDate: latestDate || undefined,
      subBreakdown: m.subBreakdown,
      reasonsLeft: m.reasonsLeft,
      reasonsRight: m.reasonsRight,
    });
  }

  // 2. Dynamic comparisons derived from user submissions not already in curated list
  const pairStats = new Map<
    string,
    {
      u1: string;
      u2: string;
      slug1?: string;
      slug2?: string;
      chose1: number;
      chose2: number;
      total: number;
      latestYear: number;
      latestDate: string;
    }
  >();

  for (const s of submissions) {
    if (/^(?:ca|adm)-2027-/.test(s.id)) continue;
    const excludedSlugs = new Set<string>([
      ...(s.waitlistedSlugs || []).map((x) => x.toLowerCase()),
      ...(s.rejectedSlugs || []).map((x) => x.toLowerCase()),
    ]);
    // Resolve canonical admitted entries (matching buildVsPairData 1:1!)
    const resolvedEntries: Array<{ slug?: string; label: string; prof?: UniversityProfile }> = [];
    const seenCanon = new Set<string>();
    const names = s.admittedUniversities || [];
    const slugs = s.admittedSlugs || [];
    const maxLen = Math.max(names.length, slugs.length);
    for (let idx = 0; idx < maxLen; idx++) {
      const rawSlug = slugs[idx]?.trim().toLowerCase();
      const rawName = names[idx]?.trim();
      const prof =
        (rawSlug ? uniBySlug.get(rawSlug) : undefined) ||
        (rawName ? uniByName.get(rawName) : undefined);
      const canonSlug = prof?.slug || rawSlug;
      if (canonSlug && excludedSlugs.has(canonSlug.toLowerCase())) continue;
      const canonKey = (canonSlug || rawName || "").toLowerCase();
      if (!canonKey || seenCanon.has(canonKey)) continue;
      seenCanon.add(canonKey);
      resolvedEntries.push({
        slug: prof?.slug,
        label: prof ? (prof.region === "KR" ? prof.name.ko : prof.name.en) : rawName || canonKey,
        prof,
      });
    }

    const regProf =
      (s.registeredSlug ? uniBySlug.get(s.registeredSlug.toLowerCase()) : undefined) ||
      uniByName.get(s.registeredUniversity);
    const regCanonKey = (regProf?.slug || s.registeredSlug || s.registeredUniversity || "").toLowerCase();

    for (let i = 0; i < resolvedEntries.length; i++) {
      for (let j = i + 1; j < resolvedEntries.length; j++) {
        const [e1, e2] =
          (resolvedEntries[i].slug || resolvedEntries[i].label) <=
          (resolvedEntries[j].slug || resolvedEntries[j].label)
            ? [resolvedEntries[i], resolvedEntries[j]]
            : [resolvedEntries[j], resolvedEntries[i]];
        const key1 = (e1.slug || e1.label).toLowerCase();
        const key2 = (e2.slug || e2.label).toLowerCase();
        const slugPair = [key1, key2].sort().join("::");
        if (usedPairs.has(slugPair)) continue;

        const key = `${e1.label} vs ${e2.label}`;
        const existing = pairStats.get(slugPair) || {
          u1: e1.label,
          u2: e2.label,
          slug1: e1.slug,
          slug2: e2.slug,
          chose1: 0,
          chose2: 0,
          total: 0,
          latestYear: 0,
          latestDate: "",
        };
        existing.total++;
        if ((s.year || 0) > existing.latestYear) existing.latestYear = s.year || existing.latestYear;
        if (s.createdAt && s.createdAt > existing.latestDate) existing.latestDate = s.createdAt;
        if (regCanonKey === key1 || s.registeredUniversity === e1.label) existing.chose1++;
        else if (regCanonKey === key2 || s.registeredUniversity === e2.label) existing.chose2++;
        pairStats.set(slugPair, existing);
      }
    }
  }

  for (const [key, st] of pairStats.entries()) {
    const decisive = st.chose1 + st.chose2;
    if (decisive < 2) continue;
    const pct1 = Math.round((st.chose1 / decisive) * 1000) / 10;
    const pct2 = Number((100 - pct1).toFixed(1));
    const ci1 = calcCI(pct1, decisive);
    const ci2 = calcCI(pct2, decisive);
    const p1 = st.slug1 ? uniBySlug.get(st.slug1) : undefined;
    const p2 = st.slug2 ? uniBySlug.get(st.slug2) : undefined;
    const isGlobal = p1?.region !== "KR" || p2?.region !== "KR";

    results.push({
      id: encodeURIComponent(key.toLowerCase().replace(/\s+/g, "-").replace(/[()]/g, "")),
      isCurated: false,
      category: isGlobal ? "global" : "rival",
      badge: `표본 ${decisive}명`,
      tag: isGlobal ? "글로벌 비교" : "국내 비교",
      university1: st.u1,
      university2: st.u2,
      slug1: st.slug1,
      slug2: st.slug2,
      short1: p1?.shortName || st.u1.slice(0, 6),
      short2: p2?.shortName || st.u2.slice(0, 6),
      color1: "#38BDF8",
      color2: "#A3E635",
      textDark1: true,
      textDark2: true,
      publicGuess1: 50,
      title: {
        ko: `${st.u1} vs ${st.u2}`,
        en: `${p1?.name.en || st.u1} vs ${p2?.name.en || st.u2}`,
        zh: `${p1?.name.zh || st.u1} vs ${p2?.name.zh || st.u2}`,
        ja: `${p1?.name.ja || st.u1} vs ${p2?.name.ja || st.u2}`,
      },
      subtitle: {
        ko: `두 대학 동시합격자 ${decisive}명의 실제 최종 등록 통계`,
        en: `Actual enrollment split across ${decisive} dual-admitted students`,
        zh: `${decisive} 名双录取学生的实际最终入读比例`,
        ja: `同時合格者 ${decisive} 名の実際の最終進学統計`,
      },
      insight: {
        ko: `현재 집계된 복수합격 기록 기준 ${pct1 >= pct2 ? st.u1 : st.u2} 선택 비율이 ${Math.max(pct1, pct2)}%입니다.`,
        en: `Based on recorded dual admits, ${pct1 >= pct2 ? p1?.name.en || st.u1 : p2?.name.en || st.u2} leads at ${Math.max(pct1, pct2)}%.`,
        zh: `根据当前记录，${pct1 >= pct2 ? p1?.name.zh || st.u1 : p2?.name.zh || st.u2} 占比 ${Math.max(pct1, pct2)}%。`,
        ja: `現在の集計では ${pct1 >= pct2 ? p1?.name.ja || st.u1 : p2?.name.ja || st.u2} が ${Math.max(pct1, pct2)}% です。`,
      },
      totalAdmitted: decisive,
      choseUniversity1: st.chose1,
      choseUniversity2: st.chose2,
      percentage1: pct1,
      percentage2: pct2,
      confidenceInterval1: { min: ci1.min, max: ci1.max },
      confidenceInterval2: { min: ci2.min, max: ci2.max },
      ciMargin: `±${ci1.margin}%`,
      latestYear: st.latestYear || 2024,
      latestDate: st.latestDate || undefined,
    });
  }

  COMPARISONS_MEM_CACHE.set(cacheTag, { key: cacheKey, value: results });
  return results;
}
