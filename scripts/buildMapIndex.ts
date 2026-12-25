import fs from "fs";
import path from "path";
import zlib from "zlib";
import { getUniversities, getCrossAdmitSubmissions } from "../lib/dataStore";
import { US_NEWS_RANKINGS } from "../lib/usNewsRankings";
import type { PrebuiltLiveWireBundle } from "./buildLivewirePrebuilt";
import type {
  LocalizedLabel4,
  MapCityHub,
  MapRecentRecord,
  MapSummaryBundle,
  MapTopRivalMini,
  MapUniDetail,
  MapUniSummary,
} from "../lib/mapTypes";
import type { WorldRegion } from "../lib/types";

// Localized names for major global & Korean university cities
const CITY_I18N: Record<string, LocalizedLabel4> = {
  // Korea
  seoul: { ko: "서울", en: "Seoul", ja: "ソウル", zh: "首尔" },
  busan: { ko: "부산", en: "Busan", ja: "釜山", zh: "釜山" },
  daejeon: { ko: "대전", en: "Daejeon", ja: "大田", zh: "大田" },
  daegu: { ko: "대구", en: "Daegu", ja: "大邱", zh: "大邱" },
  gwangju: { ko: "광주", en: "Gwangju", ja: "光州", zh: "光州" },
  incheon: { ko: "인천", en: "Incheon", ja: "仁川", zh: "仁川" },
  ulsan: { ko: "울산", en: "Ulsan", ja: "蔚山", zh: "蔚山" },
  suwon: { ko: "수원", en: "Suwon", ja: "水原", zh: "水原" },
  yongin: { ko: "용인", en: "Yongin", ja: "龍仁", zh: "龙仁" },
  seongnam: { ko: "성남", en: "Seongnam", ja: "城南", zh: "城南" },
  anyang: { ko: "안양", en: "Anyang", ja: "安養", zh: "安养" },
  hwaseong: { ko: "화성", en: "Hwaseong", ja: "華城", zh: "华城" },
  cheongju: { ko: "청주", en: "Cheongju", ja: "清州", zh: "清州" },
  cheonan: { ko: "천안", en: "Cheonan", ja: "天安", zh: "天安" },
  asan: { ko: "아산", en: "Asan", ja: "牙山", zh: "牙山" },
  jeonju: { ko: "전주", en: "Jeonju", ja: "全州", zh: "全州" },
  chuncheon: { ko: "춘천", en: "Chuncheon", ja: "春川", zh: "春川" },
  wonju: { ko: "원주", en: "Wonju", ja: "原州", zh: "原州" },
  changwon: { ko: "창원", en: "Changwon", ja: "昌原", zh: "昌原" },
  gyeongsan: { ko: "경산", en: "Gyeongsan", ja: "慶山", zh: "庆山" },
  gimhae: { ko: "김해", en: "Gimhae", ja: "金海", zh: "金海" },
  jeju: { ko: "제주", en: "Jeju", ja: "済州", zh: "济州" },
  pohang: { ko: "포항", en: "Pohang", ja: "浦項", zh: "浦项" },
  jinju: { ko: "진주", en: "Jinju", ja: "晋州", zh: "晋州" },
  sejong: { ko: "세종", en: "Sejong", ja: "世宗", zh: "世宗" },
  goyang: { ko: "고양", en: "Goyang", ja: "高陽", zh: "高阳" },
  ansan: { ko: "안산", en: "Ansan", ja: "安山", zh: "安山" },
  bucheon: { ko: "부천", en: "Bucheon", ja: "富川", zh: "富川" },
  gangneung: { ko: "강릉", en: "Gangneung", ja: "江陵", zh: "江陵" },
  gyeongju: { ko: "경주", en: "Gyeongju", ja: "慶州", zh: "庆州" },
  iksan: { ko: "익산", en: "Iksan", ja: "益山", zh: "益山" },
  anseong: { ko: "안성", en: "Anseong", ja: "安城", zh: "安城" },
  naju: { ko: "나주", en: "Naju", ja: "羅州", zh: "罗州" },
  // Japan
  tokyo: { ko: "도쿄", en: "Tokyo", ja: "東京", zh: "东京" },
  kyoto: { ko: "교토", en: "Kyoto", ja: "京都", zh: "京都" },
  osaka: { ko: "오사카", en: "Osaka", ja: "大阪", zh: "大阪" },
  nagoya: { ko: "나고야", en: "Nagoya", ja: "名古屋", zh: "名古屋" },
  fukuoka: { ko: "후쿠오카", en: "Fukuoka", ja: "福岡", zh: "福冈" },
  kobe: { ko: "고베", en: "Kobe", ja: "神戸", zh: "神户" },
  yokohama: { ko: "요코하마", en: "Yokohama", ja: "横浜", zh: "横滨" },
  sapporo: { ko: "삿포로", en: "Sapporo", ja: "札幌", zh: "札幌" },
  sendai: { ko: "센다이", en: "Sendai", ja: "仙台", zh: "仙台" },
  tsukuba: { ko: "쓰쿠바", en: "Tsukuba", ja: "つくば", zh: "筑波" },
  hiroshima: { ko: "히로시마", en: "Hiroshima", ja: "広島", zh: "广岛" },
  // US
  "new-york": { ko: "뉴욕", en: "New York", ja: "ニューヨーク", zh: "纽约" },
  boston: { ko: "보스턴", en: "Boston", ja: "ボストン", zh: "波士顿" },
  "cambridge-us": { ko: "케임브리지 (미국)", en: "Cambridge, MA", ja: "ケンブリッジ (米)", zh: "剑桥 (美国)" },
  chicago: { ko: "시카고", en: "Chicago", ja: "シカゴ", zh: "芝加哥" },
  "los-angeles": { ko: "로스앤젤레스", en: "Los Angeles", ja: "ロサンゼルス", zh: "洛杉矶" },
  "san-diego": { ko: "샌디에이고", en: "San Diego", ja: "サンディエゴ", zh: "圣地亚哥" },
  "san-francisco": { ko: "샌프란시스코", en: "San Francisco", ja: "サンフランシスコ", zh: "旧金山" },
  stanford: { ko: "스탠포드", en: "Stanford", ja: "スタンフォード", zh: "斯坦福" },
  berkeley: { ko: "버클리", en: "Berkeley", ja: "バークレー", zh: "伯克利" },
  philadelphia: { ko: "필라델피아", en: "Philadelphia", ja: "フィラデルフィア", zh: "费城" },
  washington: { ko: "워싱턴 D.C.", en: "Washington, D.C.", ja: "ワシントンD.C.", zh: "华盛顿特区" },
  claremont: { ko: "클레어몬트", en: "Claremont", ja: "クレアモント", zh: "克莱蒙特" },
  pittsburgh: { ko: "피츠버그", en: "Pittsburgh", ja: "ピッツバーグ", zh: "匹兹堡" },
  atlanta: { ko: "애틀랜타", en: "Atlanta", ja: "アトランタ", zh: "亚特兰大" },
  houston: { ko: "휴스턴", en: "Houston", ja: "ヒューストン", zh: "休斯敦" },
  providence: { ko: "프로비던스", en: "Providence", ja: "プロビデンス", zh: "普罗维登斯" },
  seattle: { ko: "시애틀", en: "Seattle", ja: "シアトル", zh: "西雅图" },
  austin: { ko: "오스틴", en: "Austin", ja: "オースティン", zh: "奥斯汀" },
  "ann-arbor": { ko: "앤아버", en: "Ann Arbor", ja: "アナーバー", zh: "安娜堡" },
  "new-haven": { ko: "뉴헤이븐", en: "New Haven", ja: "ニューヘイブン", zh: "纽黑文" },
  princeton: { ko: "프린스턴", en: "Princeton", ja: "プリンストン", zh: "普林斯顿" },
  ithaca: { ko: "이타카", en: "Ithaca", ja: "イサカ", zh: "伊萨卡" },
  // China / HK / TW / SG
  beijing: { ko: "베이징", en: "Beijing", ja: "北京", zh: "北京" },
  shanghai: { ko: "상하이", en: "Shanghai", ja: "上海", zh: "上海" },
  nanjing: { ko: "난징", en: "Nanjing", ja: "南京", zh: "南京" },
  wuhan: { ko: "우한", en: "Wuhan", ja: "武漢", zh: "武汉" },
  guangzhou: { ko: "광저우", en: "Guangzhou", ja: "広州", zh: "广州" },
  "xi-an": { ko: "시안", en: "Xi'an", ja: "西安", zh: "西安" },
  hangzhou: { ko: "항저우", en: "Hangzhou", ja: "杭州", zh: "杭州" },
  chengdu: { ko: "청두", en: "Chengdu", ja: "成都", zh: "成都" },
  hefei: { ko: "허페이", en: "Hefei", ja: "合肥", zh: "合肥" },
  tianjin: { ko: "톈진", en: "Tianjin", ja: "天津", zh: "天津" },
  "hong-kong": { ko: "홍콩", en: "Hong Kong", ja: "香港", zh: "香港" },
  taipei: { ko: "타이베이", en: "Taipei", ja: "台北", zh: "台北" },
  singapore: { ko: "싱가포르", en: "Singapore", ja: "シンガポール", zh: "新加坡" },
  shenzhen: { ko: "선전", en: "Shenzhen", ja: "深セン", zh: "深圳" },
  changsha: { ko: "창사", en: "Changsha", ja: "長沙", zh: "长沙" },
  // UK / Europe
  london: { ko: "런던", en: "London", ja: "ロンドン", zh: "伦敦" },
  "london-gb": { ko: "런던", en: "London", ja: "ロンドン", zh: "伦敦" },
  "london-ca": { ko: "런던 (캐나다)", en: "London, ON", ja: "ロンドン (加)", zh: "伦敦 (加)" },
  oxford: { ko: "옥스퍼드", en: "Oxford", ja: "オックスフォード", zh: "牛津" },
  "cambridge-gb": { ko: "케임브리지 (영국)", en: "Cambridge, UK", ja: "ケンブリッジ (英)", zh: "剑桥 (英国)" },
  edinburgh: { ko: "에든버러", en: "Edinburgh", ja: "エディンバラ", zh: "爱丁堡" },
  manchester: { ko: "맨체스터", en: "Manchester", ja: "マンチェスター", zh: "曼彻斯特" },
  paris: { ko: "파리", en: "Paris", ja: "パリ", zh: "巴黎" },
  barcelona: { ko: "바르셀로나", en: "Barcelona", ja: "バルセロナ", zh: "巴塞罗那" },
  madrid: { ko: "마드리드", en: "Madrid", ja: "マドリード", zh: "马德里" },
  munich: { ko: "뮌헨", en: "Munich", ja: "ミュンヘン", zh: "慕尼黑" },
  berlin: { ko: "베를린", en: "Berlin", ja: "ベルリン", zh: "柏林" },
  zurich: { ko: "취리히", en: "Zurich", ja: "チューリッヒ", zh: "苏黎世" },
  amsterdam: { ko: "암스테르담", en: "Amsterdam", ja: "アムステルダム", zh: "阿姆斯特丹" },
  milan: { ko: "밀라노", en: "Milan", ja: "ミラノ", zh: "米兰" },
  istanbul: { ko: "이스탄불", en: "Istanbul", ja: "イスタンブール", zh: "伊斯坦布尔" },
  stockholm: { ko: "스톡홀름", en: "Stockholm", ja: "ストックホルム", zh: "斯德哥尔摩" },
  budapest: { ko: "부다페스트", en: "Budapest", ja: "ブダペスト", zh: "布达佩斯" },
  // India
  "new-delhi": { ko: "뉴델리", en: "New Delhi", ja: "ニューデリー", zh: "新德里" },
  hyderabad: { ko: "하이데라바드", en: "Hyderabad", ja: "ハイデラバード", zh: "海得拉巴" },
  bengaluru: { ko: "벵갈루루", en: "Bengaluru", ja: "ベンガルール", zh: "班加罗尔" },
  mumbai: { ko: "뭄바이", en: "Mumbai", ja: "ムンバイ", zh: "孟买" },
  chennai: { ko: "첸나이", en: "Chennai", ja: "チェンナイ", zh: "金奈" },
  kolkata: { ko: "콜카타", en: "Kolkata", ja: "コルカタ", zh: "加尔各答" },
  varanasi: { ko: "바라나시", en: "Varanasi", ja: "バラナシ", zh: "瓦拉纳西" },
  // CA / AU / SEA / LATAM
  toronto: { ko: "토론토", en: "Toronto", ja: "トロント", zh: "多伦多" },
  montreal: { ko: "몬트리올", en: "Montreal", ja: "モントリオール", zh: "蒙特利尔" },
  vancouver: { ko: "밴쿠버", en: "Vancouver", ja: "バンクーバー", zh: "温哥华" },
  melbourne: { ko: "멜버른", en: "Melbourne", ja: "メルボルン", zh: "墨尔本" },
  sydney: { ko: "시드니", en: "Sydney", ja: "シドニー", zh: "悉尼" },
  brisbane: { ko: "브리즈번", en: "Brisbane", ja: "ブリスベン", zh: "布里斯班" },
  bangkok: { ko: "방콕", en: "Bangkok", ja: "バンコク", zh: "曼谷" },
  hanoi: { ko: "하노이", en: "Hanoi", ja: "ハノイ", zh: "河内" },
  dhaka: { ko: "다카", en: "Dhaka", ja: "ダッカ", zh: "达卡" },
  "mexico-city": { ko: "멕시코시티", en: "Mexico City", ja: "メキシコシティ", zh: "墨西哥城" },
  "sao-paulo": { ko: "상파울루", en: "São Paulo", ja: "サンパウロ", zh: "圣保罗" },
  "rio-de-janeiro": { ko: "리우데자네이루", en: "Rio de Janeiro", ja: "リオデジャネイロ", zh: "里约热内卢" },
  "buenos-aires": { ko: "부에노스아이레스", en: "Buenos Aires", ja: "ブエノスアイレス", zh: "布宜诺斯艾利斯" },
  bogota: { ko: "보고타", en: "Bogotá", ja: "ボゴタ", zh: "波哥大" },
  "santiago-cl": { ko: "산티아고", en: "Santiago", ja: "サンティアゴ", zh: "圣地亚哥" },
  lima: { ko: "리마", en: "Lima", ja: "リマ", zh: "利马" },
};

// Notable single-school / 2-school college towns worth featuring in /map/[city]
const NOTABLE_COLLEGE_TOWNS = new Set([
  "cambridge-us",
  "cambridge-gb",
  "oxford",
  "stanford",
  "berkeley",
  "princeton",
  "new-haven",
  "ann-arbor",
  "pohang",
  "osaka",
  "sapporo",
  "mumbai",
  "zurich",
  "munich",
  "berlin",
  "vancouver",
]);

function slugifyCity(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function main() {
  const t0 = Date.now();
  const universities = getUniversities();
  const uniBySlug = new Map(universities.map((u) => [u.slug.toLowerCase(), u]));
  const uniByName = new Map<string, (typeof universities)[number]>();
  for (const u of universities) {
    uniByName.set(u.name.ko.toLowerCase(), u);
    uniByName.set(u.name.en.toLowerCase(), u);
    uniByName.set(u.shortName.toLowerCase(), u);
    const stripped = u.name.ko.replace(/\([^)]*캠\)$/, "").trim().toLowerCase();
    if (stripped && !uniByName.has(stripped)) uniByName.set(stripped, u);
  }

  const resolveSlug = (slug?: string, name?: string): string | undefined => {
    if (slug) {
      const hit = uniBySlug.get(slug.toLowerCase().trim());
      if (hit) return hit.slug;
    }
    if (name) {
      const hit = uniByName.get(name.toLowerCase().trim());
      if (hit) return hit.slug;
    }
    return undefined;
  };

  // 1. Load prebuilt LiveWire bundle for exact DB counts, majors, admissionTypes, recent records
  const lwPath = path.join(process.cwd(), "data", "livewire-prebuilt.json.gz");
  const lwBundle = JSON.parse(zlib.gunzipSync(fs.readFileSync(lwPath)).toString("utf8")) as PrebuiltLiveWireBundle;
  const facetBySlug = new Map(lwBundle.schoolFacets.map((f) => [f.slug.toLowerCase(), f]));

  const majorMaps = new Map<string, Map<string, number>>();
  const atMaps = new Map<string, Map<string, number>>();
  const recentMap = new Map<string, MapRecentRecord[]>();

  for (const r of lwBundle.records) {
    const rs = r.rs?.toLowerCase();
    if (!rs || !uniBySlug.has(rs)) continue;

    // Majors
    if (r.mj && r.mj !== "전공 미상" && r.mj !== "-") {
      let mm = majorMaps.get(rs);
      if (!mm) { mm = new Map(); majorMaps.set(rs, mm); }
      mm.set(r.mj, (mm.get(r.mj) || 0) + 1);
    }
    // Admission types
    if (r.at && r.at !== "-") {
      let am = atMaps.get(rs);
      if (!am) { am = new Map(); atMaps.set(rs, am); }
      am.set(r.at, (am.get(r.at) || 0) + 1);
    }
    // Top 5 recent/highest-quality records (lwBundle.records is already quality-sorted!)
    let recList = recentMap.get(rs);
    if (!recList) { recList = []; recentMap.set(rs, recList); }
    if (recList.length < 5) {
      recList.push({
        id: r.id,
        dh: r.dh,
        yr: r.yr,
        at: r.at,
        mj: r.mj,
        st: r.st === "지원" ? "합격" : r.st,
        ...(r.gp ? { gp: r.gp } : {}),
        ...(r.ts ? { ts: r.ts } : {}),
        ...(r.sc ? { sc: r.sc } : {}),
        aa: r.aa.slice(0, 4).map((b) => {
          const u = b.s ? uniBySlug.get(b.s.toLowerCase()) : undefined;
          return {
            ...(u?.slug ? { s: u.slug } : b.s ? { s: b.s } : {}),
            n: u ? (u.region === "KR" ? u.name.ko : u.shortName) : b.n || b.s || "",
            ...(b.m ? { m: b.m } : {}),
          };
        }),
        ...(r.rv ? { rv: r.rv.length > 180 ? `${r.rv.slice(0, 177).trim()}...` : r.rv } : {}),
      });
    }
  }

  // 2. Compute exact head-to-head CrossAdmit wins/losses & pair counts from crossadmit.json
  const subs = getCrossAdmitSubmissions();
  const winsByUni = new Map<string, number>();
  const lossesByUni = new Map<string, number>();
  // pairStats: slugA -> Map<slugB, { wins, losses }>
  const pairStats = new Map<string, Map<string, { wins: number; losses: number }>>();

  const recordOutcome = (winner: string, loser: string) => {
    if (winner === loser) return;
    winsByUni.set(winner, (winsByUni.get(winner) || 0) + 1);
    lossesByUni.set(loser, (lossesByUni.get(loser) || 0) + 1);

    let wm = pairStats.get(winner);
    if (!wm) { wm = new Map(); pairStats.set(winner, wm); }
    const we = wm.get(loser) || { wins: 0, losses: 0 };
    we.wins++;
    wm.set(loser, we);

    let lm = pairStats.get(loser);
    if (!lm) { lm = new Map(); pairStats.set(loser, lm); }
    const le = lm.get(winner) || { wins: 0, losses: 0 };
    le.losses++;
    lm.set(winner, le);
  };

  for (const s of subs) {
    const regSlug = resolveSlug(s.registeredSlug, s.registeredUniversity);
    if (!regSlug) continue;
    const seenLosers = new Set<string>();
    const names = s.admittedUniversities || [];
    const slugs = s.admittedSlugs || [];
    const len = Math.max(names.length, slugs.length);
    for (let i = 0; i < len; i++) {
      const other = resolveSlug(slugs[i], names[i]);
      if (!other || other === regSlug || seenLosers.has(other)) continue;
      seenLosers.add(other);
      recordOutcome(regSlug, other);
    }
  }

  // 3. Determine city slug collision disambiguation (e.g. Cambridge US vs Cambridge GB)
  const cityBaseCountries = new Map<string, Set<string>>();
  for (const u of universities) {
    const base = (u.city || "").split(",")[0].trim();
    if (!base) continue;
    const bSlug = slugifyCity(base);
    if (!bSlug) continue;
    let set = cityBaseCountries.get(bSlug);
    if (!set) { set = new Set(); cityBaseCountries.set(bSlug, set); }
    set.add((u.countryCode || "XX").toUpperCase());
  }

  const getCitySlugForUni = (u: (typeof universities)[number]): { citySlug: string; cityBase: string } => {
    const cityBase = (u.city || "").split(",")[0].trim() || u.country;
    const baseSlug = slugifyCity(cityBase) || slugifyCity(u.country) || "other";
    const countries = cityBaseCountries.get(baseSlug);
    if (countries && countries.size > 1) {
      return { citySlug: `${baseSlug}-${(u.countryCode || "xx").toLowerCase()}`, cityBase };
    }
    return { citySlug: baseSlug, cityBase };
  };

  // 4. Compute authoritative CrossAdmit Rate + Anchored Bradley-Terry Elo Ranking
  const initPrior = new Map<string, number>();
  const elo = new Map<string, number>();
  for (const u of universities) {
    const usNews = US_NEWS_RANKINGS[u.slug];
    let prior = 1300 + ((u.yieldRate || 45) - 50) * 2.2;
    if (usNews?.global != null) {
      prior = Math.max(1460, 2000 - Math.log2(usNews.global) * 52);
    } else if (usNews?.national != null) {
      const base = usNews.nationalType === "LAC" ? 1820 : 1940;
      prior = Math.max(1480, base - Math.log2(usNews.national) * 46);
    } else {
      // Unranked specialty schools stay capped below ranked research universities
      prior = Math.min(1440, prior);
    }
    initPrior.set(u.slug, prior);
    elo.set(u.slug, prior);
  }

  // 15 iterations anchored to fixed initPrior so isolated clusters cannot drift upward artificially
  for (let iter = 0; iter < 15; iter++) {
    const nextElo = new Map<string, number>();
    for (const u of universities) {
      const slug = u.slug;
      const base = initPrior.get(slug) || 1320;
      const rMap = pairStats.get(slug);
      if (!rMap || rMap.size === 0) {
        nextElo.set(slug, base);
        continue;
      }
      let weightedPerf = 0;
      let totalW = 0;
      for (const [opp, st] of rMap.entries()) {
        const oppElo = elo.get(opp) || 1320;
        const n = st.wins + st.losses;
        const p = (st.wins + 1) / (n + 2);
        const diff = Math.max(-180, Math.min(180, 280 * Math.log10(p / (1 - p))));
        const w = Math.min(n, 25);
        weightedPerf += (oppElo + diff) * w;
        totalW += w;
      }
      const priorWeight = Math.max(totalW * 1.4, 30);
      const updated = (base * priorWeight + weightedPerf) / (priorWeight + totalW);
      nextElo.set(slug, Math.max(base - 105, Math.min(base + 105, updated)));
    }
    for (const [k, v] of nextElo.entries()) elo.set(k, v);
  }

  const rawUniItems = universities
    .filter((u) => Number.isFinite(u.lat) && Number.isFinite(u.lng))
    .map((u) => {
      const slug = u.slug;
      const facet = facetBySlug.get(slug.toLowerCase());
      const wins = winsByUni.get(slug) || 0;
      const losses = lossesByUni.get(slug) || 0;
      const totalH2H = wins + losses;
      const measured = totalH2H >= 5;

      // CrossAdmit Rate: Bayesian-blended Revealed Preference Rate (matching /api/rankings)
      const blendedPref =
        totalH2H > 0
          ? (u.yieldRate * 12 + (wins / totalH2H) * 100 * totalH2H) / (12 + totalH2H)
          : u.yieldRate;
      const crossAdmitRate = Math.round(blendedPref * 10) / 10;

      // Combine opponent-adjusted Elo + revealed CrossAdmit Rate + DB volume confidence
      const rankScore =
        (elo.get(slug) || 1320) +
        (crossAdmitRate - 50) * 3.0 +
        Math.min(55, Math.log10((facet?.count || 0) + 1) * 16);
      const { citySlug, cityBase } = getCitySlugForUni(u);

      return {
        u,
        slug,
        citySlug,
        cityBase,
        facet,
        wins,
        losses,
        totalH2H,
        measured,
        crossAdmitRate,
        rankScore,
      };
    });

  // Assign globalRank & countryRank
  rawUniItems.sort((a, b) => b.rankScore - a.rankScore || (b.facet?.count || 0) - (a.facet?.count || 0));
  const globalRankMap = new Map<string, number>();
  const countryRankCounter = new Map<string, number>();
  const countryRankMap = new Map<string, number>();

  rawUniItems.forEach((item, idx) => {
    globalRankMap.set(item.slug, idx + 1);
    const cc = (item.u.countryCode || "XX").toUpperCase();
    const cRank = (countryRankCounter.get(cc) || 0) + 1;
    countryRankCounter.set(cc, cRank);
    countryRankMap.set(item.slug, cRank);
  });

  const uniSummaries: MapUniSummary[] = [];
  const uniDetails: Record<string, MapUniDetail> = {};

  for (const item of rawUniItems) {
    const { u, slug, citySlug, cityBase, facet, wins, losses, totalH2H, measured, crossAdmitRate } = item;
    const rivalsMap = pairStats.get(slug);
    const rivals: MapTopRivalMini[] = [];
    if (rivalsMap) {
      const sortedPairs = Array.from(rivalsMap.entries())
        .map(([otherSlug, st]) => ({
          otherSlug,
          wins: st.wins,
          losses: st.losses,
          total: st.wins + st.losses,
        }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 8);

      for (const p of sortedPairs) {
        const ou = uniBySlug.get(p.otherSlug.toLowerCase());
        if (!ou) continue;
        const [s1, s2] = [slug, ou.slug].sort();
        rivals.push({
          slug: ou.slug,
          name: ou.name,
          shortName: ou.shortName,
          ...(ou.logoUrl ? { logoUrl: ou.logoUrl } : {}),
          total: p.total,
          wins: p.wins,
          losses: p.losses,
          winRate: Math.round((p.wins / p.total) * 100),
          pairSlug: `${s1}-vs-${s2}`,
        });
      }
    }

    const mm = majorMaps.get(slug.toLowerCase());
    const majorTotal = mm ? Array.from(mm.values()).reduce((a, b) => a + b, 0) : 0;
    const topMajors = mm
      ? Array.from(mm.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([major, count]) => ({
            major,
            count,
            pct: majorTotal > 0 ? Math.round((count / majorTotal) * 100) : 0,
          }))
      : [];

    const am = atMaps.get(slug.toLowerCase());
    const atTotal = am ? Array.from(am.values()).reduce((a, b) => a + b, 0) : 0;
    const topAdmissionTypes = am
      ? Array.from(am.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([label, count]) => ({
            label,
            count,
            pct: atTotal > 0 ? Math.round((count / atTotal) * 100) : 0,
          }))
      : [];

    const topRival = rivals[0]
      ? {
          slug: rivals[0].slug,
          shortName: rivals[0].shortName,
          koName: rivals[0].name.ko,
          total: rivals[0].total,
          winRate: rivals[0].winRate,
          pairSlug: rivals[0].pairSlug,
        }
      : undefined;

    uniSummaries.push({
      slug,
      name: u.name,
      shortName: u.shortName,
      country: u.country,
      countryCode: u.countryCode,
      region: u.region,
      city: cityBase,
      citySlug,
      lat: u.lat,
      lng: u.lng,
      color: u.color,
      ...(u.logoUrl ? { logoUrl: u.logoUrl } : {}),
      hasMedical: Boolean(u.hasMedical),
      crossAdmitRate,
      rateSource: measured ? "measured" : "estimated",
      globalRank: globalRankMap.get(slug) || 999,
      countryRank: countryRankMap.get(slug) || 99,
      dbCount: facet?.count || 0,
      enrolledCount: facet?.enrolledCount || 0,
      crossAdmitTotal: totalH2H,
      ...(topRival ? { topRival } : {}),
    });

    uniDetails[slug] = {
      slug,
      rivals,
      topMajors,
      topAdmissionTypes,
      recentRecords: recentMap.get(slug.toLowerCase()) || [],
      crossAdmitWins: wins,
      crossAdmitLosses: losses,
      waitlistedCount: facet?.waitlistedCount || 0,
      rejectedCount: facet?.rejectedCount || 0,
      alsoAdmittedCount: facet?.alsoAdmittedCount || 0,
    };
  }

  // 5. Build City Hubs (Chairpedia-style city board directory!)
  const byCity = new Map<string, MapUniSummary[]>();
  for (const u of uniSummaries) {
    let arr = byCity.get(u.citySlug);
    if (!arr) { arr = []; byCity.set(u.citySlug, arr); }
    arr.push(u);
  }

  const cities: MapCityHub[] = [];
  for (const [citySlug, list] of byCity.entries()) {
    // Include all cities with >= 2 universities OR notable college towns
    if (list.length < 2 && !NOTABLE_COLLEGE_TOWNS.has(citySlug)) continue;
    list.sort((a, b) => a.globalRank - b.globalRank || b.dbCount - a.dbCount);
    const first = list[0];
    const lat = Math.round((list.reduce((s, x) => s + x.lat, 0) / list.length) * 10000) / 10000;
    const lng = Math.round((list.reduce((s, x) => s + x.lng, 0) / list.length) * 10000) / 10000;
    const totalDbCount = list.reduce((s, x) => s + x.dbCount, 0);
    const avgCrossAdmitRate =
      Math.round((list.reduce((s, x) => s + x.crossAdmitRate, 0) / list.length) * 10) / 10;

    const localizedName: LocalizedLabel4 = CITY_I18N[citySlug] || {
      ko: first.city,
      en: first.city,
      ja: first.city,
      zh: first.city,
    };

    const top3Ko = list.slice(0, 3).map((x) => x.name.ko).join(" · ");
    const top3En = list.slice(0, 3).map((x) => x.shortName || x.name.en).join(", ");
    const top3Ja = list.slice(0, 3).map((x) => x.name.ja || x.name.en).join("・");
    const top3Zh = list.slice(0, 3).map((x) => x.name.zh || x.name.en).join("、");

    const summary: LocalizedLabel4 = {
      ko: `${localizedName.ko}에는 ${top3Ko} 등 ${list.length}개 대학이 위치하며, CrossAdmit에 누적 ${totalDbCount.toLocaleString()}건의 합격·동시합격 DB가 집계되어 있습니다.`,
      en: `${localizedName.en} is home to ${list.length} universities including ${top3En}, with ${totalDbCount.toLocaleString()} real admissions & cross-admit records tracked on CrossAdmit.`,
      ja: `${localizedName.ja}には${top3Ja}など${list.length}大学があり、CrossAdmitに累計${totalDbCount.toLocaleString()}件の合格・併願DBが集計されています。`,
      zh: `${localizedName.zh}汇聚了${top3Zh}等 ${list.length} 所大学，CrossAdmit 累计收录 ${totalDbCount.toLocaleString()} 条真实录取与双录取记录。`,
    };

    const featured = list.length >= 3 || NOTABLE_COLLEGE_TOWNS.has(citySlug);

    cities.push({
      slug: citySlug,
      name: localizedName,
      country: first.country,
      countryCode: first.countryCode,
      region: first.region as WorldRegion,
      lat,
      lng,
      universityCount: list.length,
      totalDbCount,
      avgCrossAdmitRate,
      topUniversitySlug: first.slug,
      summary,
      universitySlugs: list.map((x) => x.slug),
      featured,
    });
  }

  cities.sort((a, b) => b.totalDbCount - a.totalDbCount || b.universityCount - a.universityCount);

  const summaryBundle: MapSummaryBundle = {
    version: 1,
    builtAt: new Date().toISOString(),
    totalUniversities: uniSummaries.length,
    totalDbRecords: lwBundle.records.length,
    totalCities: cities.length,
    universities: uniSummaries,
    cities,
  };

  const summaryPath = path.join(process.cwd(), "data", "map-summary.json");
  const detailsPath = path.join(process.cwd(), "data", "map-details.json.gz");

  const summaryJson = JSON.stringify(summaryBundle);
  fs.writeFileSync(summaryPath, summaryJson, "utf8");

  const detailsJson = JSON.stringify(uniDetails);
  const detailsGz = zlib.gzipSync(detailsJson, { level: 6 });
  fs.writeFileSync(detailsPath, detailsGz);

  const featuredCount = cities.filter((c) => c.featured).length;
  console.log(
    `Built map-summary.json (${Math.round(summaryJson.length / 1024)}KB) + map-details.json.gz (${Math.round(detailsGz.length / 1024)}KB) in ${Date.now() - t0}ms | unis=${uniSummaries.length} | cities=${cities.length} (featured SSG=${featuredCount})`
  );
  console.log(
    "Top 10 Global Rank:",
    uniSummaries.slice(0, 10).map((u) => `#${u.globalRank} ${u.shortName} (${u.crossAdmitRate}%, DB ${u.dbCount})`).join(" | ")
  );
  console.log(
    "Top 10 Korea Rank:",
    uniSummaries
      .filter((u) => u.countryCode === "KR")
      .slice(0, 10)
      .map((u) => `KR#${u.countryRank}(G#${u.globalRank}) ${u.name.ko} (${u.crossAdmitRate}%, DB ${u.dbCount})`)
      .join(" | ")
  );
  console.log(
    "Top 10 Cities:",
    cities.slice(0, 10).map((c) => `${c.slug}(${c.universityCount}교, DB ${c.totalDbCount})`).join(" | ")
  );
}

main();
