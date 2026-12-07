import type { UniversityProfile, CrossAdmitSpecs } from "../../lib/types";

export interface AliasRule {
  slug: string;
  rx: RegExp;
  priority: number; // higher runs first and masks matched span
  subredditsOnly?: string[]; // e.g., bare "ntu" only in SG subreddits
  literalHint?: string; // fast lowercase substring pre-check before regex
}

export interface ParsedAdmissionOutcome {
  acceptedSlugs: string[];
  enrolledSlug: string | null;
  waitlistedSlugs: string[];
  rejectedSlugs: string[];
  confidence: "structured" | "clause" | "none";
  review: string;
}

export function cleanTextStr(s: string): string {
  const noNull = s.replace(/\u0000/g, "");
  return typeof noNull.toWellFormed === "function"
    ? noNull.toWellFormed()
    : noNull.replace(/[\uD800-\uDFFF]/g, "");
}

function escapeRx(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Non-university phrases masked BEFORE matching short university aliases
 * to eliminate collisions like "New York" -> York, "brown hair" -> Brown, "white rice" -> Rice, etc.
 */
const NOISE_MASK_PATTERNS: RegExp[] = [
  /\bnew\s+york\s+city\b/gi,
  /\bnew\s+york\s+state\b/gi,
  /\bin\s+new\s+york\b/gi,
  /\bfrom\s+new\s+york\b/gi,
  /\byorkshire\b/gi,
  /\bbrown\s+(?:hair|eyes|skin|kid|guy|girl|male|female|man|woman|boy|student|south\s+asian|indian|pakistani|bengali|rice|sugar|bag|bear)\b/gi,
  /\b(?:eat|eating|fried|white|brown|jasmine|steamed|bowl\s+of)\s+rice\b/gi,
  /\b(?:take\s+a|taking\s+a|hot|bubble|blood)\s+bath\b/gi,
  /\bsouth\s+korea\b/gi,
  /\bnorth\s+korea\b/gi,
  /\bin\s+korea\b/gi,
  /\bfrom\s+korea\b/gi,
  /\bwash(?:ing)?\s+my\b/gi,
];

/**
 * Build longest-match priority-sorted alias rules so compound names (Penn State, British Columbia,
 * Michigan State, Duke Kunshan, NC State, George Washington, Washington Univ in St. Louis) ALWAYS
 * consume their span BEFORE shorter aliases (Penn, Columbia, Michigan, Duke, Washington).
 */
export function buildStrictAliasRules(unis: UniversityProfile[]): AliasRule[] {
  const slugSet = new Set(unis.map((u) => u.slug));
  const rules: AliasRule[] = [];

  const add = (slug: string, patterns: string[], priority: number, subredditsOnly?: string[]) => {
    if (!slugSet.has(slug)) return;
    for (const p of patterns) {
      rules.push({ slug, rx: new RegExp(p, "gi"), priority, subredditsOnly });
    }
  };

  // === TIER 1: Compound / easily-colliding names MUST run first (priority 100) ===
  add("penn-state", ["pennsylvania state university", "penn\\s+state(?:\\s+university)?", "\\bpsu\\b"], 100);
  add("ubc", ["university of british columbia", "british columbia", "\\bubc\\b", "\\bsauder\\b"], 100);
  add("msu", ["michigan state university", "michigan\\s+state"], 100);
  add("duke-kunshan", ["duke\\s+kunshan(?:\\s+university)?", "\\bdku\\b"], 100);
  add("ncsu", ["north carolina state(?:\\s+university)?", "\\bnc\\s+state\\b", "\\bncsu\\b"], 100);
  add("gwu", ["george washington(?:\\s+university)?", "\\bgwu\\b"], 100);
  add("washu", ["washington university in st\\.?\\s*louis", "\\bwashu\\b", "\\bwash\\s+u\\b"], 100);
  add("nyu-shanghai", ["nyu\\s+shanghai"], 100);
  add("nyu", ["new york university", "\\bnyu\\b", "nyu\\s+stern", "nyu\\s+law", "nyu\\s+courant", "nyu\\s+tandon", "nyu\\s+grossman"], 98);
  add("boston-college", ["boston\\s+college"], 100);
  add("bu", ["boston\\s+university"], 98);
  add("ohio-state", ["ohio\\s+state(?:\\s+university)?", "\\bosu\\b"], 100);
  add("uc-berkeley", ["uc\\s+berkeley", "university of california[,\\s-]+berkeley", "\\bucb\\b", "\\bhaas\\b", "berkeley\\s+law", "\\bberkeley\\b"], 96);
  add("ucla", ["uc\\s+los\\s+angeles", "university of california[,\\s-]+los\\s+angeles", "\\bucla\\b", "david\\s+geffen"], 96);
  add("ucsd", ["uc\\s+san\\s+diego", "university of california[,\\s-]+san\\s+diego", "\\bucsd\\b"], 96);
  add("uci", ["uc\\s+irvine", "university of california[,\\s-]+irvine", "\\buci\\b"], 96);
  add("ucsb", ["uc\\s+santa\\s+barbara", "university of california[,\\s-]+santa\\s+barbara", "\\bucsb\\b"], 96);
  add("uc-davis", ["uc\\s+davis", "university of california[,\\s-]+davis", "\\bucd\\b"], 96);
  add("ucsc", ["uc\\s+santa\\s+cruz", "\\bucsc\\b"], 96);
  add("ucr", ["uc\\s+riverside", "\\bucr\\b"], 96);
  add("uc-sf", ["uc\\s+san\\s+francisco", "\\bucsf\\b"], 96);
  add("ut-austin", ["ut\\s+austin", "university of texas(?:\\s+at)?\\s+austin", "\\bmccombs\\b", "texas\\s+law"], 96);
  add("ut-dallas", ["ut\\s+dallas", "university of texas(?:\\s+at)?\\s+dallas", "\\butd\\b"], 96);
  add("texas-am", ["texas\\s+a&m", "\\btamu\\b"], 96);
  add("uw-madison", ["uw\\s+madison", "university of wisconsin(?:[\\s-]+madison)?"], 96);
  add("uw", ["university of washington", "uw\\s+seattle"], 95);
  add("uiuc", ["university of illinois(?:\\s+at)?\\s+urbana(?:[\\s-]+champaign)?", "\\buiuc\\b"], 96);
  add("umass-amherst", ["umass\\s+amherst", "university of massachusetts\\s+amherst", "\\bumass\\b"], 95);
  add("cu-boulder", ["cu\\s+boulder", "university of colorado\\s+boulder"], 95);
  add("stony-brook", ["stony\\s+brook(?:\\s+university)?"], 95);
  add("case-western", ["case\\s+western(?:\\s+reserve)?", "\\bcwru\\b"], 95);
  add("wake-forest", ["wake\\s+forest(?:\\s+university)?"], 95);
  add("notre-dame", ["notre\\s+dame", "university of notre dame"], 95);
  add("harvey-mudd", ["harvey\\s+mudd(?:\\s+college)?", "\\bhmc\\b"], 95);
  add("cmc", ["claremont\\s+mckenna(?:\\s+college)?", "\\bcmc\\b"], 95);
  add("virginia-tech", ["virginia\\s+tech"], 95);
  add("vt", ["virginia\\s+tech"], 95);
  add("ntu", ["national\\s+taiwan\\s+university", "\\bntu\\s+taiwan\\b"], 98);
  add("ntu-sg", ["nanyang\\s+technological\\s+university", "\\bntu\\s+singapore\\b"], 98);
  add("ntu-sg", ["\\bntu\\b"], 60, ["sgexams", "nus", "ntu"]);

  // === TIER 2: Major global universities (priority 85) ===
  add("harvard", ["\\bharvard\\b", "\\bhbs\\b", "\\bhls\\b", "\\bhms\\b", "\\bhsdm\\b"], 85);
  add("stanford", ["\\bstanford\\b", "\\bstanford\\s+gsb\\b", "stanford\\s+law"], 85);
  add("mit", ["massachusetts institute of technology", "mit\\s+sloan", "\\bmit\\b"], 85);
  add("yale", ["\\byale\\b", "yale\\s+som", "\\byls\\b"], 85);
  add("princeton", ["\\bprinceton\\b"], 85);
  add("columbia", ["columbia\\s+university", "columbia\\s+college", "columbia\\s+seas", "columbia\\s+law", "\\bcbs\\b", "\\bcls\\b", "\\bcolumbia\\b"], 82);
  add("upenn", ["university of pennsylvania", "\\bupenn\\b", "\\bwharton\\b", "penn\\s+carey", "perelman", "\\bpenn\\b(?!\\s+state)"], 82);
  add("cornell", ["\\bcornell\\b", "weill\\s+cornell", "cornell\\s+tech", "cornell\\s+johnson"], 85);
  add("brown", ["brown\\s+university", "\\bbrown\\b"], 80);
  add("dartmouth", ["\\bdartmouth\\b", "\\btuck\\b"], 85);
  add("caltech", ["\\bcaltech\\b", "california institute of technology"], 85);
  add("uchicago", ["\\buchicago\\b", "university of chicago", "chicago\\s+booth"], 85);
  add("usc", ["university of southern california", "\\busc\\b", "usc\\s+marshall", "usc\\s+viterbi"], 85);
  add("cmu", ["carnegie\\s+mellon", "\\bcmu\\b", "\\btepper\\b"], 85);
  add("duke", ["duke\\s+university", "\\bfuqua\\b", "duke\\s+law", "\\bduke\\b"], 82);
  add("northwestern", ["northwestern\\s+university", "\\bkellogg\\b", "\\bnorthwestern\\b"], 85);
  add("jhu", ["johns\\s+hopkins", "\\bjhu\\b"], 85);
  add("umich", ["university of michigan", "\\bumich\\b", "michigan\\s+ross", "michigan\\s+law", "\\buofm\\b"], 84);
  add("gatech", ["georgia\\s+tech", "georgia institute of technology", "\\bgatech\\b"], 85);
  add("purdue", ["\\bpurdue\\b"], 85);
  add("uva", ["university of virginia", "\\buva\\b", "\\bdarden\\b"], 84);
  add("rice", ["rice\\s+university", "\\brice\\b"], 80);
  add("vanderbilt", ["\\bvanderbilt\\b", "\\bvandy\\b"], 85);
  add("emory", ["emory\\s+university", "\\bemory\\b", "\\bgoizueta\\b"], 85);
  add("georgetown", ["\\bgeorgetown\\b", "\\bgulc\\b", "\\bmcdonough\\b"], 85);
  add("unc", ["unc\\s+chapel\\s+hill", "university of north carolina", "\\bunc\\b", "kenan-flagler"], 83);
  add("ufl", ["university of florida", "\\bufl\\b"], 85);
  add("umd", ["university of maryland", "\\bumd\\b"], 84);
  add("umn", ["university of minnesota", "\\bumn\\b"], 84);
  add("pitt", ["university of pittsburgh", "\\bpitt\\b"], 84);
  add("rochester", ["university of rochester"], 84);
  add("tufts", ["tufts\\s+university", "\\btufts\\b"], 84);
  add("northeastern", ["northeastern\\s+university", "\\bnortheastern\\b", "\\bneu\\b"], 84);
  add("lehigh", ["\\blehigh\\b"], 84);
  add("tulane", ["\\btulane\\b"], 84);
  add("umiami", ["university of miami", "\\bumiami\\b"], 84);
  add("rutgers", ["\\brutgers\\b"], 84);
  add("indiana", ["indiana\\s+university", "iu\\s+kelley", "kelley\\s+school"], 84);
  add("asu", ["arizona\\s+state(?:\\s+university)?", "\\basu\\b"], 84);
  add("syracuse", ["\\bsyracuse\\b"], 84);
  add("fordham", ["\\bfordham\\b"], 84);
  add("babson", ["\\bbabson\\b"], 84);
  add("williams", ["williams\\s+college"], 84);
  add("amherst", ["amherst\\s+college"], 84);
  add("swarthmore", ["\\bswarthmore\\b"], 84);
  add("pomona", ["pomona\\s+college"], 84);
  add("wellesley", ["\\bwellesley\\b"], 84);
  add("bowdoin", ["\\bbowdoin\\b"], 84);
  add("middlebury", ["\\bmiddlebury\\b"], 84);
  add("carleton", ["carleton\\s+college"], 84);
  add("grinnell", ["\\bgrinnell\\b"], 84);
  add("haverford", ["\\bhaverford\\b"], 84);
  add("vassar", ["\\bvassar\\b"], 84);
  add("colgate", ["\\bcolgate\\b"], 84);
  add("hamilton", ["hamilton\\s+college"], 84);
  add("barnard", ["\\bbarnard\\b"], 84);
  add("smith", ["smith\\s+college"], 84);
  add("wesleyan", ["wesleyan\\s+university"], 84);
  add("davidson", ["davidson\\s+college"], 84);
  add("colby", ["colby\\s+college"], 84);
  add("bates", ["bates\\s+college"], 84);
  add("macalester", ["\\bmacalester\\b"], 84);
  add("oberlin", ["\\boberlin\\b"], 84);
  add("kenyon", ["kenyon\\s+college"], 84);
  add("reed", ["reed\\s+college"], 84);
  // US Mid-Tier / State / Regional / CSU / SUNY / Tech / Art / Specialty
  add("cal-poly-slo", ["cal\\s+poly\\s+slo", "cal\\s+poly\\s+san\\s+luis\\s+obispo", "\\bcal\\s+poly\\b(?!\\s+pomona)"], 95);
  add("sdsu", ["san\\s+diego\\s+state(?:\\s+university)?", "\\bsdsu\\b"], 92);
  add("sjsu", ["san\\s+jose\\s+state(?:\\s+university)?", "\\bsjsu\\b"], 92);
  add("uc-merced", ["uc\\s+merced", "university of california[,\\s-]+merced", "\\bucm\\b"], 95);
  add("fsu", ["florida\\s+state(?:\\s+university)?", "\\bfsu\\b"], 90);
  add("usf", ["university of south florida", "\\busf\\b"], 88);
  add("ucf", ["university of central florida", "\\bucf\\b"], 90);
  add("uconn", ["university of connecticut", "\\buconn\\b"], 90);
  add("clemson", ["clemson\\s+university", "\\bclemson\\b"], 88);
  add("auburn", ["auburn\\s+university", "\\bauburn\\b"], 86);
  add("alabama", ["university of alabama", "\\bbama\\b"], 86);
  add("utk", ["university of tennessee(?:[,\\s-]+knoxville)?", "\\butk\\b"], 90);
  add("uiowa", ["university of iowa", "\\buiowa\\b"], 88);
  add("iastate", ["iowa\\s+state(?:\\s+university)?"], 92);
  add("unl", ["university of nebraska(?:[\\s-]+lincoln)?", "\\bunl\\b"], 88);
  add("ku", ["university of kansas"], 88);
  add("uoregon", ["university of oregon", "\\buoregon\\b"], 88);
  add("oregon-state", ["oregon\\s+state(?:\\s+university)?"], 92);
  add("utah", ["university of utah"], 88);
  add("arizona", ["university of arizona", "\\buofa\\b"], 88);
  add("baylor", ["baylor\\s+university", "\\bbaylor\\b"], 86);
  add("binghamton", ["binghamton\\s+university", "suny\\s+binghamton", "\\bbing\\b"], 86);
  add("ubuffalo", ["university at buffalo", "suny\\s+buffalo", "\\bubuffalo\\b"], 90);
  add("stevens", ["stevens\\s+institute\\s+of\\s+technology", "stevens\\s+tech"], 92);
  add("njit", ["new\\s+jersey\\s+institute\\s+of\\s+technology", "\\bnjit\\b"], 92);
  add("wpi", ["worcester\\s+polytechnic(?:\\s+institute)?", "\\bwpi\\b"], 92);
  add("rpi", ["rensselaer\\s+polytechnic(?:\\s+institute)?", "\\brpi\\b"], 92);
  add("rit", ["rochester\\s+institute\\s+of\\s+technology", "\\brit\\b"], 90);
  add("drexel", ["drexel\\s+university", "\\bdrexel\\b"], 88);
  add("temple", ["temple\\s+university"], 88);
  add("olin", ["olin\\s+college(?:\\s+of\\s+engineering)?"], 92);
  add("villanova", ["villanova\\s+university", "\\bvillanova\\b"], 88);
  add("pitzer", ["pitzer\\s+college", "\\bpitzer\\b"], 88);
  add("juilliard", ["juilliard\\s+school", "\\bjuilliard\\b"], 90);
  add("risd", ["rhode\\s+island\\s+school\\s+of\\s+design", "\\brisd\\b"], 90);
  add("pratt", ["pratt\\s+institute"], 90);
  add("berklee", ["berklee\\s+college\\s+of\\s+music", "\\bberklee\\b"], 90);
  add("calarts", ["california\\s+institute\\s+of\\s+the\\s+arts", "\\bcalarts\\b"], 92);
  add("scad", ["savannah\\s+college\\s+of\\s+art", "\\bscad\\b"], 90);
  add("rockefeller", ["rockefeller\\s+university"], 90);
  add("usc-carolina", ["university of south carolina"], 94);

  // UK
  add("oxford", ["university of oxford", "\\boxford\\b"], 85);
  add("cambridge", ["university of cambridge", "\\bcambridge\\b"], 85);
  add("imperial", ["imperial\\s+college(?:\\s+london)?", "\\bimperial\\b"], 85);
  add("ucl", ["university college london", "\\bucl\\b"], 85);
  add("lse", ["london school of economics", "\\blse\\b"], 85);
  add("edinburgh", ["university of edinburgh", "\\bedinburgh\\b"], 85);
  add("kcl", ["king'?s college london", "\\bkcl\\b"], 85);
  add("manchester", ["university of manchester"], 85);
  add("warwick", ["university of warwick", "\\bwarwick\\b"], 85);
  add("bristol", ["university of bristol", "\\bbristol\\b"], 84);
  add("durham", ["durham\\s+university", "\\bdurham\\b"], 84);
  add("st-andrews", ["st\\.?\\s+andrews"], 84);
  add("glasgow", ["university of glasgow"], 84);
  add("birmingham", ["university of birmingham"], 84);
  add("leeds", ["university of leeds"], 84);
  add("sheffield", ["university of sheffield"], 84);
  add("nottingham", ["university of nottingham"], 84);
  add("southampton", ["university of southampton"], 84);
  add("bath", ["university of bath", "bath\\s+uni"], 84);
  add("exeter", ["university of exeter"], 84);
  add("york", ["university of york", "york\\s+uni"], 84);
  add("lbs", ["london business school", "\\blbs\\b"], 85);

  // Canada
  add("utoronto", ["university of toronto", "\\buoft\\b", "\\bu\\s+of\\s+t\\b", "\\brotman\\b"], 85);
  add("mcgill", ["\\bmcgill\\b"], 85);
  add("waterloo", ["university of waterloo", "\\buwaterloo\\b", "\\bwaterloo\\b"], 85);
  add("mcmaster", ["\\bmcmaster\\b"], 85);
  add("queens", ["queen'?s\\s+university", "queens\\s+commerce", "smith\\s+commerce"], 84);
  add("western", ["western\\s+university", "western\\s+ivey", "\\bivey\\b"], 84);
  add("alberta", ["university of alberta", "\\bualberta\\b"], 84);
  add("sfu", ["simon\\s+fraser", "\\bsfu\\b"], 84);
  add("ottawa", ["university of ottawa", "\\buottawa\\b"], 84);

  // Europe
  add("eth-zurich", ["eth\\s+zurich", "eth\\s+zürich", "\\bethz\\b"], 85);
  add("epfl", ["\\bepfl\\b"], 85);
  add("tum", ["technical university of munich", "tu\\s+munich", "\\btum\\b"], 85);
  add("rwth", ["rwth\\s+aachen", "\\brwth\\b"], 85);
  add("lmu", ["lmu\\s+munich", "ludwig\\s+maximilian"], 85);
  add("tu-delft", ["tu\\s+delft", "\\btudelft\\b"], 85);
  add("insead", ["\\binsead\\b"], 85);
  add("hec-paris", ["hec\\s+paris"], 85);
  add("bocconi", ["\\bbocconi\\b"], 85);
  add("sorbonne", ["\\bsorbonne\\b"], 85);
  add("polytechnique", ["ecole\\s+polytechnique", "école\\s+polytechnique"], 85);
  add("sciences-po", ["sciences\\s+po"], 85);

  // Asia & Australia
  add("nus", ["national university of singapore", "\\bnus\\b"], 85);
  add("smu", ["singapore management university", "\\bsmu\\b"], 85);
  add("snu", ["seoul national university", "\\bsnu\\b"], 85);
  add("yonsei", ["yonsei\\s+university", "\\byonsei\\b"], 85);
  add("korea", ["korea\\s+university"], 85);
  add("kaist", ["\\bkaist\\b"], 85);
  add("postech", ["\\bpostech\\b"], 85);
  add("skku", ["sungkyunkwan", "\\bskku\\b"], 85);
  add("hanyang", ["hanyang\\s+university", "\\bhanyang\\b"], 85);
  add("utokyo", ["university of tokyo", "\\butokyo\\b", "\\btodai\\b"], 85);
  add("kyoto", ["kyoto\\s+university", "\\bkyodai\\b"], 85);
  add("waseda", ["waseda\\s+university", "\\bwaseda\\b"], 85);
  add("keio", ["keio\\s+university", "\\bkeio\\b"], 85);
  add("osaka", ["osaka\\s+university", "\\bhandai\\b"], 85);
  add("tohoku", ["tohoku\\s+university", "\\btohoku\\b"], 85);
  add("science-tokyo", ["institute of science tokyo", "tokyo\\s+institute\\s+of\\s+technology", "tokyo\\s+tech", "\\btitech\\b"], 92);
  add("hitotsubashi", ["hitotsubashi\\s+university", "\\bhitotsubashi\\b"], 88);
  add("nagoya", ["nagoya\\s+university", "\\bmeidi\\b"], 86);
  add("kyushu", ["kyushu\\s+university", "\\bkyudai\\b"], 86);
  add("hokkaido", ["hokkaido\\s+university", "\\bhokudai\\b"], 86);
  add("tsukuba", ["university of tsukuba", "\\btsukuba\\b"], 86);
  add("kobe", ["kobe\\s+university"], 86);
  add("hiroshima", ["hiroshima\\s+university"], 86);
  add("chiba", ["chiba\\s+university"], 86);
  add("ynu", ["yokohama\\s+national\\s+university", "\\bynu\\b"], 88);
  add("tufs", ["tokyo\\s+university\\s+of\\s+foreign\\s+studies", "\\btufs\\b"], 88);
  add("sophia", ["sophia\\s+university", "\\bsophia\\b"], 85, ["studyinjapan", "mext", "movingtojapan", "japanlife", "waseda", "collegeresults", "intltoUsa".toLowerCase()]);
  add("sophia", ["sophia\\s+university"], 86);
  add("meiji", ["meiji\\s+university", "\\bmeiji\\b"], 85);
  add("aoyama", ["aoyama\\s+gakuin(?:\\s+university)?", "\\baogaku\\b"], 88);
  add("rikkyo", ["rikkyo\\s+university", "\\brikkyo\\b"], 86);
  add("chuo", ["chuo\\s+university"], 86);
  add("hosei", ["hosei\\s+university", "\\bhosei\\b"], 86);
  add("doshisha", ["doshisha\\s+university", "\\bdoshisha\\b"], 85);
  add("ritsumeikan", ["ritsumeikan\\s+university", "\\britsumeikan\\b"], 85);
  add("kwansei", ["kwansei\\s+gakuin(?:\\s+university)?"], 88);
  add("kansai", ["kansai\\s+university"], 86);
  add("tus", ["tokyo\\s+university\\s+of\\s+science"], 90);
  add("icu-jp", ["international\\s+christian\\s+university"], 92);
  add("icu-jp", ["\\bicu\\b"], 75, ["studyinjapan", "mext", "movingtojapan", "japanlife", "waseda"]);
  add("apu", ["ritsumeikan\\s+asia\\s+pacific(?:\\s+university)?"], 94);
  add("apu", ["\\bapu\\b"], 75, ["studyinjapan", "mext", "movingtojapan", "japanlife"]);
  add("kanazawa", ["kanazawa\\s+university"], 86);
  add("okayama", ["okayama\\s+university"], 86);
  add("kumamoto", ["kumamoto\\s+university"], 86);
  add("niigata", ["niigata\\s+university"], 86);
  add("tmu-jp", ["tokyo\\s+metropolitan\\s+university"], 90);
  add("omu-jp", ["osaka\\s+metropolitan\\s+university", "osaka\\s+city\\s+university"], 90);
  add("kindai", ["kindai\\s+university", "kinki\\s+university", "\\bkindai\\b"], 86);
  add("toyo-jp", ["toyo\\s+university"], 86);
  add("shibaura", ["shibaura\\s+institute\\s+of\\s+technology", "\\bshibaura\\b"], 88);

  // China (flagship + regional + Sino-foreign joint ventures)
  add("tsinghua", ["tsinghua\\s+university", "\\btsinghua\\b"], 85);
  add("peking", ["peking\\s+university", "beijing\\s+university", "\\bpku\\b", "\\bbeida\\b"], 85);
  add("fudan", ["fudan\\s+university", "\\bfudan\\b"], 85);
  add("sjtu", ["shanghai\\s+jiao\\s+tong", "\\bsjtu\\b"], 85);
  add("zju", ["zhejiang\\s+university", "\\bzju\\b"], 85);
  add("ustc", ["university of science and technology of china", "\\bustc\\b"], 90);
  add("nanjing", ["nanjing\\s+university", "\\bnju\\b"], 88);
  add("ruc", ["renmin\\s+university(?:\\s+of\\s+china)?", "\\bruc\\b"], 88);
  add("wuhan", ["wuhan\\s+university", "\\bwhu\\b"], 88);
  add("sysu", ["sun\\s+yat[\\s-]sen\\s+university", "\\bsysu\\b"], 88);
  add("hit", ["harbin\\s+institute\\s+of\\s+technology"], 92);
  add("xjtu", ["xi'?an\\s+jiaotong\\s+university", "\\bxjtu\\b"], 90);
  add("hust", ["huazhong\\s+university\\s+of\\s+science", "\\bhust\\b"], 90);
  add("tongji", ["tongji\\s+university", "\\btongji\\b"], 88);
  add("bnu", ["beijing\\s+normal\\s+university", "\\bbnu\\b"], 88);
  add("beihang", ["beihang\\s+university", "\\bbeihang\\b"], 88);
  add("nankai", ["nankai\\s+university", "\\bnankai\\b"], 88);
  add("tianjin", ["tianjin\\s+university"], 88);
  add("xiamen", ["xiamen\\s+university", "\\bxmu\\b"], 88);
  add("sichuan", ["sichuan\\s+university"], 88);
  add("shandong", ["shandong\\s+university"], 88);
  add("seu", ["southeast\\s+university"], 88);
  add("scut", ["south\\s+china\\s+university\\s+of\\s+technology", "\\bscut\\b"], 90);
  add("bit-cn", ["beijing\\s+institute\\s+of\\s+technology"], 92);
  add("ecnu", ["east\\s+china\\s+normal\\s+university", "\\becnu\\b"], 90);
  add("csu-cn", ["central\\s+south\\s+university"], 88);
  add("dlut", ["dalian\\s+university\\s+of\\s+technology", "\\bdlut\\b"], 90);
  add("jlu-cn", ["jilin\\s+university"], 88);
  add("cqu", ["chongqing\\s+university"], 88);
  add("uestc", ["university of electronic science and technology of china", "\\buestc\\b"], 92);
  add("sustech", ["southern\\s+university\\s+of\\s+science\\s+and\\s+technology", "\\bsustech\\b"], 90);
  add("westlake", ["westlake\\s+university"], 90);
  add("shanghaitech", ["shanghaitech(?:\\s+university)?"], 90);
  add("cuhk-sz", ["cuhk[\\s-]shenzhen", "chinese\\s+university\\s+of\\s+hong\\s+kong[,\\s-]+shenzhen"], 96);
  add("soochow-cn", ["soochow\\s+university"], 88);
  add("szu", ["shenzhen\\s+university"], 88);
  add("blcu-cn", ["beijing\\s+language\\s+and\\s+culture\\s+university", "\\bblcu\\b"], 90);
  add("bfsu-cn", ["beijing\\s+foreign\\s+studies\\s+university", "\\bbfsu\\b"], 90);
  add("uibe-cn", ["university of international business and economics", "\\buibe\\b"], 90);
  add("xjtlu", ["xi'?an\\s+jiaotong[\\s-]liverpool", "\\bxjtlu\\b"], 96);
  add("unnc-cn", ["university of nottingham\\s+ningbo", "\\bunnc\\b"], 96);
  add("hku", ["university of hong kong", "\\bhku\\b"], 85);
  add("cuhk", ["chinese university of hong kong", "\\bcuhk\\b"], 85);
  add("hkust", ["hong kong university of science", "\\bhkust\\b"], 85);
  add("cityu", ["city university of hong kong", "\\bcityu\\b"], 85);
  add("polyu", ["hong kong polytechnic", "\\bpolyu\\b"], 85);
  add("melbourne", ["university of melbourne", "\\bunimelb\\b"], 85);
  add("sydney", ["university of sydney", "\\busyd\\b"], 85);
  add("unsw", ["\\bunsw\\b"], 85);
  add("anu", ["australian national university", "\\banu\\b"], 85);
  add("monash", ["monash\\s+university", "\\bmonash\\b"], 85);
  add("uq", ["university of queensland"], 85);
  add("iit-bombay", ["iit\\s+bombay", "\\biitb\\b"], 85);
  add("iit-delhi", ["iit\\s+delhi", "\\biitd\\b"], 85);
  add("iit-madras", ["iit\\s+madras", "\\biitm\\b"], 85);
  add("iit-kanpur", ["iit\\s+kanpur", "\\biitk\\b"], 85);
  add("iit-kharagpur", ["iit\\s+kharagpur", "\\biitkgp\\b"], 85);
  add("iit-roorkee", ["iit\\s+roorkee"], 85);
  add("bits-pilani", ["bits\\s+pilani"], 85);

  // === TIER 3: Full official English names for ALL 1,037 universities (priority 90 by length) ===
  for (const u of unis) {
    const en = u.name.en.trim();
    if (en.length >= 12) {
      rules.push({
        slug: u.slug,
        rx: new RegExp(`\\b${escapeRx(en)}\\b`, "gi"),
        priority: 90 + Math.min(9, Math.floor(en.length / 8)),
        literalHint: en.toLowerCase(),
      });
    }
  }

  // Sort strictly descending by priority so longest/compound matches consume text first
  rules.sort((a, b) => b.priority - a.priority);
  return rules;
}

/**
 * Extract university slugs from a text segment using longest-match span masking
 * (returns slugs in order of appearance in the segment, zero duplicate or substring collisions).
 */
export function matchUniversitiesOrdered(
  segment: string,
  rules: AliasRule[],
  subreddit = ""
): Array<{ slug: string; index: number; end: number }> {
  if (!segment || segment.length < 2) return [];
  const subLower = subreddit.toLowerCase();

  let masked = segment;
  for (const noiseRx of NOISE_MASK_PATTERNS) {
    noiseRx.lastIndex = 0;
    masked = masked.replace(noiseRx, (m) => " ".repeat(m.length));
  }

  const hits: Array<{ slug: string; index: number; end: number }> = [];
  const seenSlugs = new Set<string>();
  const lowerMaskedInit = masked.toLowerCase();

  for (const rule of rules) {
    if (rule.subredditsOnly && !rule.subredditsOnly.includes(subLower)) continue;
    if (rule.literalHint && !lowerMaskedInit.includes(rule.literalHint)) continue;
    rule.rx.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.rx.exec(masked)) !== null) {
      const idx = m.index;
      const len = m[0].length;
      if (!seenSlugs.has(rule.slug)) {
        seenSlugs.add(rule.slug);
        hits.push({ slug: rule.slug, index: idx, end: idx + len });
      }
      // Mask out consumed characters so shorter aliases cannot re-match inside this span!
      masked = masked.slice(0, idx) + " ".repeat(len) + masked.slice(idx + len);
      rule.rx.lastIndex = idx + len;
    }
  }

  hits.sort((a, b) => a.index - b.index);
  return hits;
}

/**
 * Hard-reject posts that are NOT real admission outcomes (Chance Me, Profile Reviews, School Lists, Advice/Meta).
 */
const HARD_REJECT_TITLE_RX =
  /\b(?:chance\s*me|chanceme|reverse\s*chance|profile\s*(?:review|eval(?:uation)?)|reality\s*check|school\s*list|college\s*list|building\s*(?:my|a)\s*list|where\s+should\s+i\s+apply|should\s+i\s+apply|thinking\s+(?:of|about)\s+applying|planning\s+to\s+apply|am\s+i\s+(?:cooked|screwed|too\s+ambitious)|how\s+(?:hard|competitive|accurate)|what\s+are\s+my\s+chances|ideal\s+deferred|history\s+between|help\s+me\s+(?:build|narrow|make)\s+(?:my|a)\s+list|questions?,?\s+with\s+context|regretting\s+my\s+undergraduate|how\s+do\s+they\s+weigh|reject\s+the\s+offer\s+asap)\b/i;

const HARD_REJECT_BODY_INTRO_RX =
  /\b(?:please\s+chance\s+me|chance\s+me\s+for|profile\s+evaluation\s+for|looking\s+for\s+(?:a\s+)?reality\s+check|planning\s+to\s+apply\s+to\s+some|making\s+the\s+same\s+list\s+to\s+try\s+to\s+get\s+in|wondering,?\s+if\s+i\s+wanted\s+to\s+transfer\s+out|am\s+i\s+being\s+too\s+ambitious)\b/i;

const STRONG_RESULT_CUE_RX =
  /\b(?:accepted|admitted|acceptance|acceptances|admits?|got\s+in(?:to)?|committed|attending|enrolled|deposited|matriculating|firmed|firm\s+choice|cycle\s+recap|results|sankey|waitlisted|rejected|denied|deferred|offer(?:s)?\s+(?:from|received)|baked\s+bread|bread\s+baked|converted|matched\s+(?:to|with))\b/i;

export function isNonResultPost(title: string, body: string): boolean {
  const t = title.trim();
  const intro = body.slice(0, 320);
  if (/orbi|오르비/i.test(`${t} ${body}`)) return true;
  if (HARD_REJECT_TITLE_RX.test(t)) return true;
  if (HARD_REJECT_BODY_INTRO_RX.test(intro)) return true;

  // If title is a question and neither title nor body contains a real decision declaration, reject
  if (/\?\s*$/.test(t)) {
    const hasPersonalResult =
      /\b(?:i\s+(?:was|got|have\s+been|am|'m)\s+(?:accepted|admitted|waitlisted|rejected|denied|deferred|committed)|got\s+into|received\s+(?:an?\s+)?(?:offer|admit)|accepted\s+(?:to|at|into|by)|admitted\s+(?:to|at|into)|committed\s+to|deposited\s+at|firmed)\b/i.test(
        `${t}\n${body}`
      );
    if (!hasPersonalResult) return true;
  }

  if (!STRONG_RESULT_CUE_RX.test(`${t}\n${body}`)) return true;
  return false;
}

// Section header patterns for structured posts (collegeresults, lawschooladmissions, TransferToTop25, etc.)
const HEADER_ACCEPTED_RX =
  /^\s*[#*\-_>\d.•✅🎉🍞\s]*(?:acceptances?|accepted|admits?|admitted|offers?(?:\s+received)?|a'?s|in|got\s+in(?:to)?)\s*(?:\([^)]*\))?\s*[:\-–—]?\s*(.*)$/i;
const HEADER_WAITLISTED_RX =
  /^\s*[#*\-_>\d.•⏳🟡\s]*(?:waitlist(?:s|ed)?|deferred|deferrals?|wl'?s?|holds?)\s*(?:\([^)]*\))?\s*[:\-–—]?\s*(.*)$/i;
const HEADER_REJECTED_RX =
  /^\s*[#*\-_>\d.•❌🔴\s]*(?:rejections?|rejected|denied|denials?|r'?s?)\s*(?:\([^)]*\))?\s*[:\-–—]?\s*(.*)$/i;
const HEADER_STOP_RX =
  /^\s*[#*\-_>\d.•\s]*(?:pending|ghosted|withdrew|withdrawn|waiting\s+(?:on|for)|still\s+waiting|applied|schools?\s+applied|extracurriculars?|ecs?|awards?|honors?|essays?|lor|lors?|demographics?|hooks?|stats?|academics?|testing|reflection|advice|additional\s+info|comments?|notes?|background|context|summary|reach(?:es)?|target(?:s)?|safet(?:y|ies)|update|edit)\s*(?:\([^)]*\))?\s*[:\-–—]?\s*$/i;

// Inline per-school status markers inside a line
const INLINE_COMMIT_RX =
  /\b(?:committed|attending|enrolled|deposited|matriculating|firmed|firm\s+choice|going\s+here|final\s+choice|chosen)\b|🎉|🥳|✅/i;
const INLINE_REJECT_RX =
  /\b(?:rejected|denied|rej)\b|\(\s*r\s*\)|\-\s*r\b|❌/i;
const INLINE_WAITLIST_RX =
  /\b(?:waitlist(?:ed)?|deferred|deferral|wl)\b|\(\s*wl\s*\)|⏳/i;
const CURRENT_OR_TRANSFER_FROM_RX =
  /\b(?:transferring\s+from|transfer\s+from|currently\s+(?:at|attending|enrolled)|current\s+(?:student|undergrad)\s+at|undergrad(?:uate)?\s+(?:at|from)|graduated\s+from|went\s+to|alumni\s+of|leaving|transfer\s+out\s+of)\b/i;
const HYPOTHETICAL_CLAUSE_RX =
  /\b(?:if\s+i\s+(?:get|am|were)|hope\s+to\s+get|want\s+to\s+get|wanted\s+to\s+get|dream\s+school|planning\s+to\s+apply|thinking\s+(?:of|about)\s+applying|should\s+i\s+apply|would\s+i\s+get|chance\s+me|not\s+(?:accepted|admitted|attending|going\s+to)|wasn'?t\s+(?:accepted|admitted)|didn'?t\s+get\s+in(?:to)?|never\s+got\s+in)\b/i;

/**
 * STRICT v2 Whitelist Parser:
 * Separates Accepted / Enrolled / Waitlisted / Rejected with ZERO leakage from Rejections/Waitlists into Accepted.
 */
export function parseAdmissionPostStrict(
  title: string,
  body: string,
  rules: AliasRule[],
  subreddit = ""
): ParsedAdmissionOutcome {
  const cleanTitle = cleanTextStr(title).trim();
  const cleanBody = cleanTextStr(body).trim();

  // Build crisp 1,200-char readable review preserving structure
  const compactBody = cleanBody.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const review = cleanTextStr(
    cleanTitle
      ? compactBody
        ? `${cleanTitle} — ${compactBody}`
        : cleanTitle
      : compactBody
  ).slice(0, 1200).trim();

  if (isNonResultPost(cleanTitle, cleanBody)) {
    return {
      acceptedSlugs: [],
      enrolledSlug: null,
      waitlistedSlugs: [],
      rejectedSlugs: [],
      confidence: "none",
      review,
    };
  }

  const accepted = new Set<string>();
  const waitlisted = new Set<string>();
  const rejected = new Set<string>();
  let enrolledSlug: string | null = null;
  let usedStructured = false;

  // === PATH A: Structured Section-by-Section Line Walk ===
  const rawLines = cleanBody.split(/\r?\n/);
  let sectionHits = 0;
  let currentBucket: "accepted" | "waitlisted" | "rejected" | "other" = "other";

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Check section header transitions (only when line looks like a heading/label, <= 120 chars or has ':')
    const isShortOrLabeled = line.length <= 90 || line.includes(":");
    if (isShortOrLabeled) {
      const mAcc = line.match(HEADER_ACCEPTED_RX);
      if (mAcc && (/^[^a-z]*\b(?:acceptances?|accepted|admits?|admitted|offers?(?:\s+received)?|a'?s|in|got\s+in(?:to)?)\b/i.test(line))) {
        const rest = (mAcc[1] || "").trim();
        // Only treat as section header if it ends with ':'/'-' OR has short label OR inline school list
        if (line.includes(":") || line.length <= 30 || rest.length > 0) {
          currentBucket = "accepted";
          sectionHits++;
          if (rest) {
            processStructuredLine(rest, "accepted", rules, subreddit, accepted, waitlisted, rejected, (s) => {
              if (!enrolledSlug) enrolledSlug = s;
            });
          }
          continue;
        }
      }
      const mWl = line.match(HEADER_WAITLISTED_RX);
      if (mWl && (line.includes(":") || line.length <= 30)) {
        currentBucket = "waitlisted";
        sectionHits++;
        const rest = (mWl[1] || "").trim();
        if (rest) {
          processStructuredLine(rest, "waitlisted", rules, subreddit, accepted, waitlisted, rejected, () => {});
        }
        continue;
      }
      const mRej = line.match(HEADER_REJECTED_RX);
      if (mRej && (line.includes(":") || line.length <= 30)) {
        currentBucket = "rejected";
        sectionHits++;
        const rest = (mRej[1] || "").trim();
        if (rest) {
          processStructuredLine(rest, "rejected", rules, subreddit, accepted, waitlisted, rejected, () => {});
        }
        continue;
      }
      if (HEADER_STOP_RX.test(line)) {
        currentBucket = "other";
        continue;
      }
    }

    if (currentBucket !== "other") {
      // Stop bucket if we hit a long prose paragraph unrelated to a list (>260 chars without bullet)
      if (line.length > 260 && !/^[\-*•\d]/.test(line)) {
        currentBucket = "other";
        continue;
      }
      processStructuredLine(line, currentBucket, rules, subreddit, accepted, waitlisted, rejected, (s) => {
        if (!enrolledSlug) enrolledSlug = s;
      });
    }
  }

  if (sectionHits >= 1 && (accepted.size > 0 || waitlisted.size > 0 || rejected.size > 0)) {
    usedStructured = true;
  }

  // === PATH B: Strict Clause-Level Positive/Negative Whitelist Extraction ===
  // Runs on title + body (always runs for commit detection + clause extraction when not structured,
  // and also checks title/commit sentences on structured posts).
  const fullForClauses = usedStructured
    ? `${cleanTitle}\n${rawLines
        .filter((l) =>
          /\b(?:committed|attending|enrolled|deposited|matriculating|firmed|firm\s+choice|going\s+to|final\s+choice|chose|decided\s+on)\b/i.test(
            l
          )
        )
        .join("\n")}`
    : `${cleanTitle}\n${cleanBody}`;

  const clauses = fullForClauses
    .split(/(?:\r?\n|[.!?;]|—|\s+[-–]\s+|\b(?:but|however|while|whereas|although|though)\b)/i)
    .map((c) => c.trim())
    .filter((c) => c.length >= 4);

  for (const clause of clauses) {
    if (CURRENT_OR_TRANSFER_FROM_RX.test(clause)) {
      // Still allow explicit "transferring from X to Y (accepted)" ONLY for the school AFTER "to"!
      const toMatch = clause.match(/\b(?:accepted|admitted|got\s+into|committed|attending)[^,]{0,20}\bto\s+(.+)$/i);
      if (toMatch) {
        const hits = matchUniversitiesOrdered(toMatch[1], rules, subreddit);
        for (const h of hits) accepted.add(h.slug);
      }
      continue;
    }

    // 1. Explicit negative outcomes in clause (check BEFORE positive so "waitlisted at X" never leaks!)
    const rejMatch = clause.match(
      /\b(?:rejected\s+(?:from|by|at)|denied\s+(?:from|by|at)|got\s+rejected\s+(?:from|by|at)|took\s+an\s+l\s+(?:from|at))\s+(.+)$/i
    );
    if (rejMatch) {
      const target = rejMatch[1].split(/\b(?:and\s+(?:accepted|admitted|got\s+into|waitlisted)|waitlisted|accepted|admitted)\b/i)[0];
      for (const h of matchUniversitiesOrdered(target, rules, subreddit)) {
        rejected.add(h.slug);
      }
    }
    // Inline immediate suffix marker right after each school name: "<School> (R)" / "<School> WL" / "<School> - rejected"
    for (const h of matchUniversitiesOrdered(clause, rules, subreddit)) {
      const immediateSuffix = clause.slice(h.end, h.end + 18).split(/[,;]|\band\b/i)[0];
      if (/^\s*[\(\-–:]?\s*(?:rejected|denied|rej)\b|^\s*\(\s*R\s*\)|^\s+R(?:\b|$)/.test(immediateSuffix)) {
        rejected.add(h.slug);
      } else if (/^\s*[\(\-–:]?\s*(?:wl|waitlist(?:ed)?|deferred)\b/i.test(immediateSuffix)) {
        waitlisted.add(h.slug);
      }
    }

    const wlMatch = clause.match(
      /\b(?:waitlisted\s+(?:at|by|from|to)|deferred\s+(?:from|by|at)|on\s+the\s+waitlist\s+(?:at|for))\s+(.+)$/i
    );
    if (wlMatch) {
      const target = wlMatch[1].split(/\b(?:and\s+(?:accepted|admitted|got\s+into|rejected)|rejected|accepted|admitted)\b/i)[0];
      for (const h of matchUniversitiesOrdered(target, rules, subreddit)) {
        waitlisted.add(h.slug);
      }
    }

    if (HYPOTHETICAL_CLAUSE_RX.test(clause)) continue;

    // 2. Explicit commitment / enrollment clause
    const commitMatch = clause.match(
      /\b(?:committed\s+to|attending|enrolled\s+(?:at|in)|deposited\s+at|matriculating\s+at|firmed|firm\s+choice(?:\s+is|\s*:)?|will\s+attend|going\s+to\s+attend|final\s+choice(?:\s+is|\s*:)?|decided\s+on|chose|headed\s+to|heading\s+to|matched\s+(?:to|with))\s+(.+)$/i
    );
    if (commitMatch && !/\b(?:not\s+attending|not\s+going|if\s+i\s+attend|currently\s+attending|currently\s+enrolled)\b/i.test(clause)) {
      const target = commitMatch[1].split(/\b(?:over|instead\s+of|after|despite|with|because|for\s+my)\b/i)[0];
      const hits = matchUniversitiesOrdered(target, rules, subreddit);
      if (hits.length > 0 && !rejected.has(hits[0].slug) && !waitlisted.has(hits[0].slug)) {
        if (!enrolledSlug) enrolledSlug = hits[0].slug;
        accepted.add(hits[0].slug);
      }
      // Check "chose X over Y" -> Y is ALSO admitted!
      const overMatch = commitMatch[1].match(/\b(?:over|instead\s+of)\s+(.+)$/i);
      if (overMatch && !usedStructured) {
        for (const h of matchUniversitiesOrdered(overMatch[1], rules, subreddit)) {
          if (!rejected.has(h.slug) && !waitlisted.has(h.slug)) accepted.add(h.slug);
        }
      }
    }

    // 3. Explicit positive acceptance clause (only in non-structured mode so we never add unverified mentions)
    if (!usedStructured) {
      const accMatch = clause.match(
        /\b(?:accepted\s+(?:to|at|by|into)|admitted\s+(?:to|at|by|into)|got\s+into|got\s+in\s+(?:at|to)|in\s+at|offers?\s+(?:from|at)|received\s+(?:an?\s+)?(?:offer|admit)s?\s+(?:from|at)|admits?\s+(?:from|at)|converted)\s+(.+)$/i
      );
      if (accMatch) {
        const target = accMatch[1].split(
          /\b(?:waitlist(?:ed)?|rejected|denied|deferred|still\s+waiting|pending|and\s+(?:waitlist|reject|deni|defer))\b/i
        )[0];
        for (const h of matchUniversitiesOrdered(target, rules, subreddit)) {
          if (!rejected.has(h.slug) && !waitlisted.has(h.slug)) {
            accepted.add(h.slug);
          }
        }
      }

      // "Deciding / choosing / torn between X and Y" (when post clearly says admitted/offers)
      const betweenMatch = clause.match(/\b(?:deciding|choosing|torn)\s+between\s+(.+)$/i);
      if (betweenMatch && /\b(?:accepted|admitted|offer|admit|got\s+into)\b/i.test(`${cleanTitle} ${cleanBody}`)) {
        const hits = matchUniversitiesOrdered(betweenMatch[1], rules, subreddit);
        if (hits.length >= 2 && hits.length <= 4) {
          for (const h of hits) {
            if (!rejected.has(h.slug) && !waitlisted.has(h.slug)) accepted.add(h.slug);
          }
        }
      }

      // "<School> (accepted / admitted / offer / bread / $$$)"
      for (const h of matchUniversitiesOrdered(clause, rules, subreddit)) {
        const immediateSuffix = clause.slice(h.end, h.end + 34).split(/[,;]|\band\b/i)[0];
        if (
          /^\s*(?:[\(\-–:]\s*)?(?:(?:[A-Za-z&/]+\s+){0,2})?(?:accepted|admitted|conditional\s+offer|unconditional\s+offer|offer\s+received|offer\b|admit\b|committed|attending|enrolled|deposited|firmed|baked\s+bread|bread\b)/i.test(
            immediateSuffix
          ) &&
          !/\b(?:no\s+offer|waiting\s+for\s+(?:an?\s+)?offer|hope\s+for\s+(?:an?\s+)?offer|want\s+(?:an?\s+)?offer|burnt\s+bread)\b/i.test(
            clause
          ) &&
          !INLINE_REJECT_RX.test(immediateSuffix) &&
          !INLINE_WAITLIST_RX.test(immediateSuffix)
        ) {
          if (!rejected.has(h.slug) && !waitlisted.has(h.slug)) accepted.add(h.slug);
        }
      }
    }
  }

  // === RECONCILIATION (Safety-First!) ===
  // Any school explicitly rejected or waitlisted MUST NOT remain in accepted
  for (const rSlug of rejected) {
    if (rSlug !== enrolledSlug) accepted.delete(rSlug);
    waitlisted.delete(rSlug);
  }
  for (const wSlug of waitlisted) {
    if (wSlug !== enrolledSlug) accepted.delete(wSlug);
  }
  if (enrolledSlug && (rejected.has(enrolledSlug) || waitlisted.has(enrolledSlug))) {
    enrolledSlug = null;
  }
  if (enrolledSlug) {
    accepted.add(enrolledSlug);
  }

  // Sanity cap: free-text posts claiming >8 accepted schools are noisy lists
  if (!usedStructured && accepted.size > 8) {
    return {
      acceptedSlugs: [],
      enrolledSlug: null,
      waitlistedSlugs: [],
      rejectedSlugs: [],
      confidence: "none",
      review,
    };
  }

  const acceptedSlugs = Array.from(accepted).slice(0, 15);
  const waitlistedSlugs = Array.from(waitlisted).slice(0, 12);
  const rejectedSlugs = Array.from(rejected).slice(0, 15);

  const hasAny = acceptedSlugs.length > 0 || waitlistedSlugs.length > 0 || rejectedSlugs.length > 0;
  return {
    acceptedSlugs,
    enrolledSlug: enrolledSlug && accepted.has(enrolledSlug) ? enrolledSlug : null,
    waitlistedSlugs,
    rejectedSlugs,
    confidence: !hasAny ? "none" : usedStructured ? "structured" : "clause",
    review,
  };
}

function processStructuredLine(
  line: string,
  defaultBucket: "accepted" | "waitlisted" | "rejected",
  rules: AliasRule[],
  subreddit: string,
  accepted: Set<string>,
  waitlisted: Set<string>,
  rejected: Set<string>,
  onCommit: (slug: string) => void
) {
  if (CURRENT_OR_TRANSFER_FROM_RX.test(line)) return;

  // Split comma/semicolon-separated items on the same line (e.g. "UIUC (attending), Yale (WL), Stanford (R)")
  const chunks = line.split(/[,;|•]+/).map((c) => c.trim()).filter(Boolean);
  for (const chunk of chunks) {
    const hits = matchUniversitiesOrdered(chunk, rules, subreddit);
    if (hits.length === 0) continue;

    let bucket = defaultBucket;
    if (INLINE_REJECT_RX.test(chunk)) bucket = "rejected";
    else if (INLINE_WAITLIST_RX.test(chunk)) bucket = "waitlisted";

    const isCommitted = bucket === "accepted" && INLINE_COMMIT_RX.test(chunk);

    for (const h of hits) {
      if (bucket === "accepted") {
        accepted.add(h.slug);
        if (isCommitted) onCommit(h.slug);
      } else if (bucket === "waitlisted") {
        waitlisted.add(h.slug);
      } else {
        rejected.add(h.slug);
      }
    }
  }
}

export function extractSpecsStrict(text: string): CrossAdmitSpecs {
  const specs: CrossAdmitSpecs = {};
  const gpaMatch =
    text.match(/(?:uw\s*gpa|unweighted\s*gpa|cgpa|gpa|sgpa)\s*[:=\-]?\s*([234]\.\d{1,2}(?:\s*\/\s*(?:4\.?0?|5\.?0?|10\.?0?))?)/i) ||
    text.match(/\b([34]\.\d{2})\s*(?:uw|unweighted|gpa|cgpa)\b/i) ||
    text.match(/\b(9\d(?:\.\d)?%)\s*(?:avg|average|top\s*6)\b/i);
  if (gpaMatch) specs.gpa = gpaMatch[1].trim();

  const tests: string[] = [];
  const patterns: Array<[RegExp, string]> = [
    [/\blsat\b\s*[:=\-]?\s*(1[4-8]\d)\b/i, "LSAT"],
    [/\bmcat\b\s*[:=\-]?\s*(5[0-2]\d)\b/i, "MCAT"],
    [/\bdat\b\s*[:=\-]?\s*(2[0-9]|1[89])\b/i, "DAT"],
    [/\bgmat\b\s*[:=\-]?\s*([67]\d{2}|[567]\d5)\b/i, "GMAT"],
    [/\bgre\b\s*[:=\-]?\s*(3[0-4]\d)\b/i, "GRE"],
    [/\bsat\b\s*[:=\-]?\s*(1[2-6]\d{2})\b/i, "SAT"],
    [/\bact\b\s*[:=\-]?\s*(2[6-9]|3[0-6])\b/i, "ACT"],
    [/\bib\b\s*[:=\-]?\s*(3[4-9]|4[0-5])\s*(?:\/\s*45)?\b/i, "IB"],
    [/\b(A\*A\*A\*?A?)\b/, "A-Level"],
    [/\b([789]\d(?:\.\d)?\s*rp)\b/i, "RP"],
    [/\btoefl\b\s*[:=\-]?\s*(9\d|1[0-2]\d)\b/i, "TOEFL"],
    [/\bielts\b\s*[:=\-]?\s*([6789]\.[05])\b/i, "IELTS"],
  ];
  for (const [rx, label] of patterns) {
    const m = text.match(rx);
    if (m) tests.push(label === "A-Level" ? `A-Level ${m[1]}` : label === "RP" ? m[1].toUpperCase() : `${label} ${m[1]}`);
    if (tests.length >= 2) break;
  }
  if (tests.length > 0) specs.testScore = tests.join(" · ");

  const sch = text.match(
    /(\$\d{2,3},?\d{3}(?:\s*\/\s*yr)?(?:\s*(?:scholarship|aid|grant|fellowship|merit))?|full[- ]ride|full[- ]tuition|full[- ]scholarship|half[- ]tuition|merit\s*(?:aid|scholarship)|mext|gks|csc scholarship)/i
  );
  if (sch) specs.scholarship = sch[1].trim();
  return specs;
}
