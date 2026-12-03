import { getUniversities } from "./dataStore";
import type { UniversityProfile } from "./types";

const BLOCKED_CONSUMER_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "naver.com",
  "daum.net",
  "hanmail.net",
  "kakao.com",
  "nate.com",
  "yahoo.com",
  "yahoo.co.jp",
  "yahoo.co.kr",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "me.com",
  "proton.me",
  "protonmail.com",
  "qq.com",
  "163.com",
  "126.com",
  "sina.com",
]);

const ACADEMIC_TLDS = [
  ".ac.kr",
  ".edu",
  ".ac.uk",
  ".ac.jp",
  ".edu.cn",
  ".edu.sg",
  ".edu.hk",
  ".edu.au",
  ".edu.tw",
  ".ac.nz",
  ".ac.th",
  ".ac.in",
  ".edu.my",
  ".ac.at",
  ".ac.be",
];

// Explicit alias domains for universities whose email domain differs from their main marketing website
const EXPLICIT_DOMAIN_TO_SLUG: Record<string, string> = {
  "snu.ac.kr": "snu",
  "yonsei.ac.kr": "yonsei",
  "korea.ac.kr": "korea",
  "kaist.ac.kr": "kaist",
  "postech.ac.kr": "postech",
  "skku.edu": "skku",
  "g.skku.edu": "skku",
  "sogang.ac.kr": "sogang",
  "hanyang.ac.kr": "hanyang",
  "cau.ac.kr": "cau",
  "khu.ac.kr": "khu",
  "hufs.ac.kr": "hufs",
  "uos.ac.kr": "uos",
  "ewha.ac.kr": "ewha",
  "ewhain.net": "ewha",
  "konkuk.ac.kr": "konkuk",
  "dongguk.edu": "dongguk",
  "hongik.ac.kr": "hongik",
  "inha.ac.kr": "inha",
  "ajou.ac.kr": "ajou",
  "pusan.ac.kr": "pnu",
  "knu.ac.kr": "knu",
  "jnu.ac.kr": "jnu",
  "cnu.ac.kr": "cnu",
  "unist.ac.kr": "unist",
  "gist.ac.kr": "gist",
  "dgist.ac.kr": "dgist",
  "harvard.edu": "harvard",
  "stanford.edu": "stanford",
  "mit.edu": "mit",
  "yale.edu": "yale",
  "princeton.edu": "princeton",
  "columbia.edu": "columbia",
  "upenn.edu": "upenn",
  "cornell.edu": "cornell",
  "brown.edu": "brown",
  "dartmouth.edu": "dartmouth",
  "caltech.edu": "caltech",
  "uchicago.edu": "uchicago",
  "duke.edu": "duke",
  "northwestern.edu": "northwestern",
  "jhu.edu": "jhu",
  "berkeley.edu": "uc-berkeley",
  "ucla.edu": "ucla",
  "ucsd.edu": "ucsd",
  "umich.edu": "umich",
  "cmu.edu": "cmu",
  "nyu.edu": "nyu",
  "usc.edu": "usc",
  "gatech.edu": "gatech",
  "illinois.edu": "uiuc",
  "utexas.edu": "ut-austin",
  "uw.edu": "uw",
  "washington.edu": "uw",
  "ox.ac.uk": "oxford",
  "cam.ac.uk": "cambridge",
  "imperial.ac.uk": "imperial",
  "ic.ac.uk": "imperial",
  "ucl.ac.uk": "ucl",
  "lse.ac.uk": "lse",
  "ed.ac.uk": "edinburgh",
  "kcl.ac.uk": "kcl",
  "manchester.ac.uk": "manchester",
  "u-tokyo.ac.jp": "todai",
  "g.ecc.u-tokyo.ac.jp": "todai",
  "kyoto-u.ac.jp": "kyodai",
  "waseda.jp": "waseda",
  "keio.jp": "keio",
  "tsinghua.edu.cn": "tsinghua",
  "pku.edu.cn": "peking",
  "fudan.edu.cn": "fudan",
  "sjtu.edu.cn": "sjtu",
  "zju.edu.cn": "zju",
  "nus.edu.sg": "nus",
  "u.nus.edu": "nus",
  "ntu.edu.sg": "ntu",
  "e.ntu.edu.sg": "ntu",
  "hku.hk": "hku",
  "connect.hku.hk": "hku",
  "cuhk.edu.hk": "cuhk",
  "ust.hk": "hkust",
  "connect.ust.hk": "hkust",
  "utoronto.ca": "utoronto",
  "mail.utoronto.ca": "utoronto",
  "ubc.ca": "ubc",
  "uwaterloo.ca": "waterloo",
  "mcgill.ca": "mcgill",
  "ethz.ch": "eth-zurich",
  "epfl.ch": "epfl",
  "tum.de": "tum",
  "lmu.de": "lmu",
  "unimelb.edu.au": "unimelb",
  "sydney.edu.au": "usyd",
  "unsw.edu.au": "unsw",
  "anu.edu.au": "anu",
};

function extractWebsiteHost(website: string): string | null {
  try {
    const url = new URL(website);
    return url.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return null;
  }
}

export interface EmailMatchResult {
  valid: boolean;
  reason?: string;
  domain: string;
  matchedUniversity: UniversityProfile | null;
  isGenericAcademic: boolean;
}

export function validateAcademicEmail(rawEmail: string): EmailMatchResult {
  const email = rawEmail.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@([a-z0-9-]+(?:\.[a-z0-9-]+)+)$/;
  const match = email.match(emailRegex);

  if (!match) {
    return {
      valid: false,
      reason: "올바른 이메일 주소 형식을 입력해 주세요.",
      domain: "",
      matchedUniversity: null,
      isGenericAcademic: false,
    };
  }

  const domain = match[1];

  if (BLOCKED_CONSUMER_DOMAINS.has(domain)) {
    return {
      valid: false,
      reason:
        "일반 포털 이메일(Gmail, Naver 등)은 사용할 수 없습니다. 학교 공식 이메일(.ac.kr / .edu / .ac.uk 등)을 입력해 주세요.",
      domain,
      matchedUniversity: null,
      isGenericAcademic: false,
    };
  }

  const universities = getUniversities();
  const bySlug = new Map(universities.map((u) => [u.slug, u]));

  // 1. Exact or subdomain match against explicit alias table
  for (const [knownDomain, slug] of Object.entries(EXPLICIT_DOMAIN_TO_SLUG)) {
    if (domain === knownDomain || domain.endsWith(`.${knownDomain}`)) {
      const uni = bySlug.get(slug) || null;
      if (uni) {
        return {
          valid: true,
          domain,
          matchedUniversity: uni,
          isGenericAcademic: false,
        };
      }
    }
  }

  // 2. Match against website hostnames of all 108 universities in universities.json
  for (const uni of universities) {
    const host = extractWebsiteHost(uni.website);
    if (!host) continue;
    // Strip leading "en." or "english." or "admission." prefixes from university site URLs
    const normalizedHost = host.replace(/^(en|english|www2|oia|admission|admissions)\./i, "");
    if (domain === normalizedHost || domain.endsWith(`.${normalizedHost}`)) {
      return {
        valid: true,
        domain,
        matchedUniversity: uni,
        isGenericAcademic: false,
      };
    }
  }

  // 3. Generic academic TLD match (e.g., smaller accredited university .ac.kr / .edu)
  const isAcademicTld = ACADEMIC_TLDS.some((tld) => domain.endsWith(tld));
  if (isAcademicTld) {
    return {
      valid: true,
      domain,
      matchedUniversity: null,
      isGenericAcademic: true,
    };
  }

  return {
    valid: false,
    reason:
      "지원되는 대학 공식 도메인(.ac.kr, .edu, .ac.uk, .ac.jp, .edu.cn, .ca 등)이 아닙니다.",
    domain,
    matchedUniversity: null,
    isGenericAcademic: false,
  };
}
