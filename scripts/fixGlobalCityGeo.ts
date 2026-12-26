/**
 * Fix country/state-fallback, non-Latin, and coordinate-mismatched city names
 * across data/universities.json using GeoNames cities15000.txt (~33k world cities).
 *
 * Also disambiguates homonymous US cities (e.g. Portland, OR vs Portland, ME;
 * Manhattan, KS vs New York; Washington, D.C. vs Tacoma/Seattle, WA) so every
 * city hub centroid on /map is geographically exact.
 */
import fs from "fs";
import path from "path";
import type { UniversityProfile } from "../lib/types";

const CITIES_TXT =
  "C:\\Users\\p\\.gemini\\antigravity\\brain\\878bc2a1-9249-4e4b-aeab-dd967471d0ef\\scratch\\cities15000.txt";

interface GeoCity {
  name: string;
  ascii: string;
  lat: number;
  lng: number;
  cc: string;
  admin1: string;
  pop: number;
}

// Major metro anchors: universities inside radiusKm in same country snap to the clean metro city name
// (Keeps Tokyo 23 wards -> Tokyo, NYC 5 boroughs -> New York, London boroughs -> London, etc.,
//  while deliberately keeping iconic college towns like Cambridge MA, Berkeley, Stanford, Oxford separate!)
const METRO_ANCHORS: Array<{
  cc: string;
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
  excludeCityNames?: Set<string>;
}> = [
  { cc: "JP", name: "Tokyo", lat: 35.6895, lng: 139.6917, radiusKm: 24 },
  { cc: "JP", name: "Yokohama", lat: 35.4437, lng: 139.638, radiusKm: 13 },
  { cc: "JP", name: "Osaka", lat: 34.6937, lng: 135.5023, radiusKm: 14 },
  { cc: "JP", name: "Kyoto", lat: 35.0116, lng: 135.7681, radiusKm: 12 },
  { cc: "JP", name: "Nagoya", lat: 35.1815, lng: 136.9066, radiusKm: 15 },
  { cc: "JP", name: "Kobe", lat: 34.6901, lng: 135.1955, radiusKm: 12 },
  { cc: "JP", name: "Fukuoka", lat: 33.5902, lng: 130.4017, radiusKm: 13 },
  { cc: "JP", name: "Sapporo", lat: 43.0618, lng: 141.3545, radiusKm: 15 },
  { cc: "JP", name: "Sendai", lat: 38.2682, lng: 140.8694, radiusKm: 13 },
  { cc: "JP", name: "Hiroshima", lat: 34.3853, lng: 132.4553, radiusKm: 12 },
  { cc: "US", name: "New York", lat: 40.7128, lng: -74.006, radiusKm: 22, excludeCityNames: new Set(["hoboken", "jersey city", "newark"]) },
  { cc: "US", name: "Los Angeles", lat: 34.0522, lng: -118.2437, radiusKm: 19, excludeCityNames: new Set(["pasadena", "claremont", "malibu", "irvine", "long beach", "santa monica"]) },
  { cc: "US", name: "Chicago", lat: 41.8781, lng: -87.6298, radiusKm: 16, excludeCityNames: new Set(["evanston"]) },
  { cc: "US", name: "Washington, D.C.", lat: 38.9072, lng: -77.0369, radiusKm: 11 },
  { cc: "US", name: "Philadelphia", lat: 39.9526, lng: -75.1652, radiusKm: 12 },
  { cc: "US", name: "Boston", lat: 42.349, lng: -71.078, radiusKm: 4.5, excludeCityNames: new Set(["cambridge", "cambridge, ma", "somerville", "medford", "chestnut hill", "brookline"]) },
  { cc: "US", name: "San Francisco", lat: 37.7749, lng: -122.4194, radiusKm: 9, excludeCityNames: new Set(["berkeley", "oakland", "stanford"]) },
  { cc: "US", name: "Houston", lat: 29.7604, lng: -95.3698, radiusKm: 20 },
  { cc: "US", name: "Dallas", lat: 32.7767, lng: -96.797, radiusKm: 16 },
  { cc: "US", name: "Atlanta", lat: 33.749, lng: -84.388, radiusKm: 14 },
  { cc: "US", name: "Seattle", lat: 47.6062, lng: -122.3321, radiusKm: 13 },
  { cc: "US", name: "Miami", lat: 25.7617, lng: -80.1918, radiusKm: 15 },
  { cc: "GB", name: "London", lat: 51.5074, lng: -0.1278, radiusKm: 22 },
  { cc: "FR", name: "Paris", lat: 48.8566, lng: 2.3522, radiusKm: 10 },
  { cc: "DE", name: "Berlin", lat: 52.52, lng: 13.405, radiusKm: 18 },
  { cc: "DE", name: "Munich", lat: 48.1351, lng: 11.582, radiusKm: 15 },
  { cc: "DE", name: "Hamburg", lat: 53.5511, lng: 9.9937, radiusKm: 15 },
  { cc: "IT", name: "Rome", lat: 41.9028, lng: 12.4964, radiusKm: 15 },
  { cc: "IT", name: "Milan", lat: 45.4642, lng: 9.19, radiusKm: 13 },
  { cc: "ES", name: "Madrid", lat: 40.4168, lng: -3.7038, radiusKm: 15 },
  { cc: "ES", name: "Barcelona", lat: 41.3874, lng: 2.1686, radiusKm: 12 },
  { cc: "IN", name: "New Delhi", lat: 28.6139, lng: 77.209, radiusKm: 24 },
  { cc: "IN", name: "Mumbai", lat: 19.076, lng: 72.8777, radiusKm: 22 },
  { cc: "IN", name: "Bengaluru", lat: 12.9716, lng: 77.5946, radiusKm: 22 },
  { cc: "IN", name: "Hyderabad", lat: 17.385, lng: 78.4867, radiusKm: 22 },
  { cc: "IN", name: "Chennai", lat: 13.0827, lng: 80.2707, radiusKm: 22 },
  { cc: "IN", name: "Kolkata", lat: 22.5726, lng: 88.3639, radiusKm: 20 },
  { cc: "IN", name: "Pune", lat: 18.5204, lng: 73.8567, radiusKm: 18 },
  { cc: "CN", name: "Beijing", lat: 39.9042, lng: 116.4074, radiusKm: 32 },
  { cc: "CN", name: "Shanghai", lat: 31.2304, lng: 121.4737, radiusKm: 30 },
  { cc: "CN", name: "Guangzhou", lat: 23.1291, lng: 113.2644, radiusKm: 25 },
  { cc: "CN", name: "Shenzhen", lat: 22.5431, lng: 114.0579, radiusKm: 25 },
  { cc: "CN", name: "Nanjing", lat: 32.0603, lng: 118.7969, radiusKm: 22 },
  { cc: "CN", name: "Wuhan", lat: 30.5928, lng: 114.3055, radiusKm: 22 },
  { cc: "CN", name: "Hangzhou", lat: 30.2741, lng: 120.1551, radiusKm: 22 },
  { cc: "CN", name: "Chengdu", lat: 30.5728, lng: 104.0668, radiusKm: 22 },
  { cc: "CN", name: "Xi'an", lat: 34.3416, lng: 108.9398, radiusKm: 22 },
  { cc: "HK", name: "Hong Kong", lat: 22.3193, lng: 114.1694, radiusKm: 30 },
  { cc: "SG", name: "Singapore", lat: 1.3521, lng: 103.8198, radiusKm: 30 },
  { cc: "TW", name: "Taipei", lat: 25.033, lng: 121.5654, radiusKm: 16 },
  { cc: "CA", name: "Toronto", lat: 43.6532, lng: -79.3832, radiusKm: 18 },
  { cc: "CA", name: "Montreal", lat: 45.5017, lng: -73.5673, radiusKm: 15 },
  { cc: "CA", name: "Vancouver", lat: 49.2827, lng: -123.1207, radiusKm: 16 },
  { cc: "AU", name: "Sydney", lat: -33.8688, lng: 151.2093, radiusKm: 22 },
  { cc: "AU", name: "Melbourne", lat: -37.8136, lng: 144.9631, radiusKm: 22 },
  { cc: "MX", name: "Mexico City", lat: 19.4326, lng: -99.1332, radiusKm: 24 },
  { cc: "BR", name: "São Paulo", lat: -23.5505, lng: -46.6333, radiusKm: 24 },
  { cc: "BR", name: "Rio de Janeiro", lat: -22.9068, lng: -43.1729, radiusKm: 22 },
  { cc: "AR", name: "Buenos Aires", lat: -34.6037, lng: -58.3816, radiusKm: 22 },
  { cc: "TR", name: "Istanbul", lat: 41.0082, lng: 28.9784, radiusKm: 26 },
  { cc: "TR", name: "Ankara", lat: 39.9334, lng: 32.8597, radiusKm: 20 },
  { cc: "RU", name: "Moscow", lat: 55.7558, lng: 37.6173, radiusKm: 25 },
  { cc: "RU", name: "Saint Petersburg", lat: 59.9343, lng: 30.3351, radiusKm: 22 },
  { cc: "TH", name: "Bangkok", lat: 13.7563, lng: 100.5018, radiusKm: 22 },
  { cc: "ID", name: "Jakarta", lat: -6.2088, lng: 106.8456, radiusKm: 22 },
  { cc: "PH", name: "Manila", lat: 14.5995, lng: 120.9842, radiusKm: 22 },
  { cc: "EG", name: "Cairo", lat: 30.0444, lng: 31.2357, radiusKm: 26 },
  { cc: "EG", name: "Alexandria", lat: 31.2001, lng: 29.9187, radiusKm: 18 },
  { cc: "ZA", name: "Johannesburg", lat: -26.2041, lng: 28.0473, radiusKm: 22 },
  { cc: "ZA", name: "Pretoria", lat: -25.7479, lng: 28.2293, radiusKm: 18 },
  { cc: "ZA", name: "Cape Town", lat: -33.9249, lng: 18.4241, radiusKm: 24 },
  { cc: "ZA", name: "Durban", lat: -29.8587, lng: 31.0218, radiusKm: 20 },
  { cc: "NG", name: "Lagos", lat: 6.5244, lng: 3.3792, radiusKm: 26 },
  { cc: "NG", name: "Abuja", lat: 9.0765, lng: 7.3986, radiusKm: 22 },
  { cc: "KE", name: "Nairobi", lat: -1.2921, lng: 36.8219, radiusKm: 24 },
  { cc: "MA", name: "Casablanca", lat: 33.5731, lng: -7.5898, radiusKm: 20 },
  { cc: "MA", name: "Rabat", lat: 34.0209, lng: -6.8416, radiusKm: 16 },
  { cc: "DZ", name: "Algiers", lat: 36.7538, lng: 3.0588, radiusKm: 22 },
  { cc: "TN", name: "Tunis", lat: 36.8065, lng: 10.1815, radiusKm: 18 },
  { cc: "ET", name: "Addis Ababa", lat: 9.0192, lng: 38.7525, radiusKm: 22 },
  { cc: "GH", name: "Accra", lat: 5.6037, lng: -0.187, radiusKm: 22 },
  { cc: "SN", name: "Dakar", lat: 14.7167, lng: -17.4677, radiusKm: 18 },
  { cc: "CI", name: "Abidjan", lat: 5.36, lng: -4.0083, radiusKm: 20 },
  { cc: "UG", name: "Kampala", lat: 0.3476, lng: 32.5825, radiusKm: 20 },
  { cc: "TZ", name: "Dar es Salaam", lat: -6.7924, lng: 39.2083, radiusKm: 20 },
  { cc: "CD", name: "Kinshasa", lat: -4.4419, lng: 15.2663, radiusKm: 22 },
  { cc: "AO", name: "Luanda", lat: -8.839, lng: 13.2894, radiusKm: 20 },
  { cc: "SD", name: "Khartoum", lat: 15.5007, lng: 32.5599, radiusKm: 20 },
  { cc: "CM", name: "Yaoundé", lat: 3.848, lng: 11.5021, radiusKm: 18 },
  { cc: "ZW", name: "Harare", lat: -17.8252, lng: 31.0335, radiusKm: 18 },
  { cc: "ZM", name: "Lusaka", lat: -15.3875, lng: 28.3228, radiusKm: 18 },
  { cc: "MZ", name: "Maputo", lat: -25.9692, lng: 32.5732, radiusKm: 18 },
  { cc: "MG", name: "Antananarivo", lat: -18.8792, lng: 47.5079, radiusKm: 18 },
  { cc: "KZ", name: "Almaty", lat: 43.222, lng: 76.8512, radiusKm: 20 },
  { cc: "UZ", name: "Tashkent", lat: 41.2995, lng: 69.2401, radiusKm: 20 },
  { cc: "IR", name: "Tehran", lat: 35.6892, lng: 51.389, radiusKm: 22 },
];

// Region / State / Country names that should NEVER be a city name
const BAD_REGION_NAMES = new Set([
  // Countries
  "india", "france", "united states", "usa", "japan", "china", "germany", "united kingdom", "uk",
  "brazil", "indonesia", "italy", "spain", "turkey", "türkiye", "russia", "mexico", "philippines",
  "poland", "canada", "taiwan", "australia", "thailand", "pakistan", "argentina", "vietnam",
  "malaysia", "bangladesh", "colombia", "chile", "peru", "netherlands", "belgium", "switzerland",
  "austria", "sweden", "norway", "denmark", "finland", "ireland", "portugal", "czech republic",
  "czechia", "hungary", "greece", "romania", "ukraine", "saudi arabia", "united arab emirates",
  "israel", "iran", "egypt", "south africa", "nigeria", "kenya", "new zealand",
  // US States
  "alabama", "alaska", "arizona", "arkansas", "california", "colorado", "connecticut", "delaware",
  "florida", "georgia", "hawaii", "idaho", "illinois", "indiana", "iowa", "kansas", "kentucky",
  "louisiana", "maine", "maryland", "massachusetts", "michigan", "minnesota", "mississippi",
  "missouri", "montana", "nebraska", "nevada", "new hampshire", "new jersey", "new mexico",
  "north carolina", "north dakota", "ohio", "oklahoma", "oregon", "pennsylvania", "rhode island",
  "south carolina", "south dakota", "tennessee", "texas", "utah", "vermont", "virginia",
  "west virginia", "wisconsin", "wyoming", "puerto rico",
  // CA / AU / UK / EU / IN / JP / CN regions
  "ontario", "quebec", "québec", "british columbia", "alberta", "manitoba", "saskatchewan",
  "nova scotia", "new brunswick", "newfoundland and labrador", "prince edward island",
  "new south wales", "victoria", "queensland", "western australia", "south australia", "tasmania",
  "england", "scotland", "wales", "northern ireland",
  "maharashtra", "tamil nadu", "karnataka", "uttar pradesh", "west bengal", "gujarat",
  "rajasthan", "kerala", "telangana", "andhra pradesh", "madhya pradesh", "bihar", "punjab",
  "haryana", "odisha", "assam", "jharkhand", "chhattisgarh", "uttarakhand", "himachal pradesh",
  "goa", "jammu and kashmir",
  "hokkaido", "aomori", "iwate", "miyagi", "akita", "yamagata", "fukushima", "ibaraki", "tochigi",
  "gunma", "saitama prefecture", "chiba prefecture", "kanagawa", "niigata prefecture", "toyama",
  "ishikawa", "fukui", "yamanashi", "nagano", "gifu", "shizuoka prefecture", "aichi", "mie",
  "shiga", "hyogo", "hyōgo", "nara prefecture", "wakayama", "tottori", "shimane", "okayama prefecture",
  "yamaguchi", "tokushima", "kagawa", "ehime", "kochi", "saga", "oita", "miyazaki", "kagoshima",
  "okinawa", "osaka prefecture", "kyoto prefecture", "tokyo metropolis",
  "bavaria", "north rhine-westphalia", "baden-württemberg", "hesse", "lower saxony", "saxony",
  "ile-de-france", "île-de-france", "auvergne-rhône-alpes", "occitanie", "nouvelle-aquitaine",
  "catalonia", "andalusia", "lombardy", "lazio", "piedmont", "tuscany", "veneto", "emilia-romagna",
  "guangdong", "jiangsu", "zhejiang", "shandong", "sichuan", "hubei", "hunan", "henan", "fujian",
  "shaanxi", "liaoning", "heilongjiang", "jilin", "anhui", "hebei", "shanxi", "jiangxi", "yunnan",
  "guizhou", "gansu", "guangxi", "inner mongolia", "xinjiang",
  "minas gerais", "bahia", "paraná", "rio grande do sul", "pernambuco", "ceará",
  "east java", "west java", "central java", "north sumatra", "south sulawesi",
]);

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function hasNonLatin(s: string): boolean {
  return /[^\x00-\u024F\u1E00-\u1EFF\s.,'\-()&/]/.test(s);
}

function cleanCityLabel(raw: string): string {
  return raw
    .replace(/\s+(Prefecture|Province|Metropolis|Metropolitan City|Special Ward|Ward|County|District|Municipality|Autonomous Region|State|Department|Governorate|Oblast|Krai|Voivodeship|Canton|Region|Division|Tehsil|Taluka|Commune|Borough)$/i, "")
    .replace(/^City of\s+/i, "")
    .replace(/^Greater\s+/i, "")
    .replace(/\s+City$/i, (m, offset, str) => {
      // Keep iconic "X City" names
      if (/^(New York|Mexico|Kansas|Oklahoma|Salt Lake|Ho Chi Minh|Quebec|Québec|Panama|Guatemala|Kuwait|Iowa|Jersey|Atlantic|Rapid|Sioux|Traverse|Bay|Park|Garden|Jefferson|Johnson|Carson|Bossier|Daly|Redwood|Union|National|Quezon|Cebu|Davao|Makati|Pasay|Taguig|Baguio|Iloilo|Bacolod|Cagayan|General Santos|Zamboanga|George|New Taipei|Taichung|Tainan|Kaohsiung|Hsinchu|Taoyuan|Chiayi|Keelung)\s+City$/i.test(str)) {
        return m;
      }
      return "";
    })
    .trim();
}

function loadGeoCities(): Map<string, GeoCity[]> {
  const lines = fs.readFileSync(CITIES_TXT, "utf8").split("\n");
  const byCC = new Map<string, GeoCity[]>();
  for (const line of lines) {
    if (!line) continue;
    const cols = line.split("\t");
    if (cols.length < 15) continue;
    const cc = cols[8];
    const lat = parseFloat(cols[4]);
    const lng = parseFloat(cols[5]);
    if (!cc || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const name = cols[1];
    const ascii = cols[2] || name;
    const admin1 = cols[10] || "";
    const pop = parseInt(cols[14], 10) || 0;
    let arr = byCC.get(cc);
    if (!arr) { arr = []; byCC.set(cc, arr); }
    arr.push({ name, ascii, lat, lng, cc, admin1, pop });
  }
  return byCC;
}

function findNearestGeoCity(
  cc: string,
  lat: number,
  lng: number,
  byCC: Map<string, GeoCity[]>
): { city: GeoCity; distKm: number } | null {
  const candidates = byCC.get(cc);
  if (!candidates || candidates.length === 0) return null;

  let best: GeoCity | null = null;
  let bestScore = Infinity;
  let bestDist = Infinity;

  for (const c of candidates) {
    // Fast bbox prefilter (~2.5 deg)
    if (Math.abs(c.lat - lat) > 3.5 || Math.abs(c.lng - lng) > 4.5) continue;
    const d = haversineKm(lat, lng, c.lat, c.lng);
    // Slight preference for larger nearby cities (within ~12km, prefer actual major city over tiny suburb)
    const popBonus = c.pop >= 500000 ? 0.65 : c.pop >= 150000 ? 0.82 : 1.0;
    const score = d < 18 ? d * popBonus : d;
    if (score < bestScore) {
      bestScore = score;
      bestDist = d;
      best = c;
    }
  }

  // Fallback without bbox limit (for remote regions)
  if (!best) {
    for (const c of candidates) {
      const d = haversineKm(lat, lng, c.lat, c.lng);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
  }
  return best ? { city: best, distKm: bestDist } : null;
}

function main() {
  const byCC = loadGeoCities();
  const uniPath = path.join(process.cwd(), "data", "universities.json");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(uniPath, "utf8"));

  // Build quick name->coords lookup per country from cities15000 so we can validate existing city names
  const nameIndexByCC = new Map<string, Map<string, GeoCity[]>>();
  for (const [cc, list] of byCC.entries()) {
    const nm = new Map<string, GeoCity[]>();
    for (const c of list) {
      for (const k of [c.name.toLowerCase(), c.ascii.toLowerCase()]) {
        if (!k) continue;
        let arr = nm.get(k);
        if (!arr) { arr = []; nm.set(k, arr); }
        arr.push(c);
      }
    }
    nameIndexByCC.set(cc, nm);
  }

  let fixedMetro = 0;
  let fixedBadOrState = 0;
  let fixedMismatch = 0;
  let fixedUsStateDisambig = 0;
  let suspiciousCoord: Array<{ slug: string; name: string; cc: string; lat: number; lng: number; distKm: number }> = [];

  // Track resolved US state per university for US homonym disambiguation
  const usAdmin1BySlug = new Map<string, string>();

  for (const u of unis) {
    if (!Number.isFinite(u.lat) || !Number.isFinite(u.lng)) continue;
    const cc = (u.countryCode || "").toUpperCase();

    // Preserve all 252 Korean universities' curated city names
    if (cc === "KR") continue;

    const rawCity = (u.city || "").trim();
    const baseRaw = rawCity.split(",")[0].trim();
    const baseLower = baseRaw.toLowerCase();

    // 1. Check metro anchors first (consolidates Tokyo wards, NYC boroughs, London boroughs, etc.)
    let metroHit: string | null = null;
    for (const m of METRO_ANCHORS) {
      if (m.cc !== cc) continue;
      if (m.excludeCityNames && m.excludeCityNames.has(baseLower)) continue;
      if (haversineKm(u.lat, u.lng, m.lat, m.lng) <= m.radiusKm) {
        metroHit = m.name;
        break;
      }
    }

    const nearest = findNearestGeoCity(cc, u.lat, u.lng, byCC);
    if (cc === "US" && nearest?.city.admin1) {
      usAdmin1BySlug.set(u.slug, nearest.city.admin1);
    }

    if (nearest && nearest.distKm > 350 && !["FR", "US", "RU", "BR", "CA", "AU", "CN", "ID"].includes(cc)) {
      suspiciousCoord.push({
        slug: u.slug,
        name: u.name.en,
        cc,
        lat: u.lat,
        lng: u.lng,
        distKm: Math.round(nearest.distKm),
      });
    }

    if (metroHit) {
      if (u.city !== metroHit) {
        u.city = metroHit;
        fixedMetro++;
      }
      continue;
    }

    // 2. Check if existing city is clearly bad: empty, country/state/region, non-Latin, or "New York"/"Washington" outside metro
    const cleanedBase = cleanCityLabel(baseRaw);
    const cleanedLower = cleanedBase.toLowerCase();
    const isStateOrCountry =
      !cleanedBase ||
      BAD_REGION_NAMES.has(baseLower) ||
      BAD_REGION_NAMES.has(cleanedLower) ||
      cleanedLower === (u.country || "").toLowerCase() ||
      hasNonLatin(cleanedBase) ||
      (cc === "US" && (cleanedLower === "new york" || cleanedLower === "washington" || cleanedLower === "washington, d.c.")) ||
      (cc === "JP" && cleanedLower === "tokyo") ||
      (cc === "GB" && cleanedLower === "london") ||
      (cc === "FR" && cleanedLower === "paris") ||
      (cc === "IN" && (cleanedLower === "new delhi" || cleanedLower === "delhi"));

    if (isStateOrCountry && nearest && nearest.distKm <= 180) {
      u.city = cleanCityLabel(nearest.city.ascii || nearest.city.name);
      fixedBadOrState++;
      continue;
    }

    // 3. Validate existing city against GeoNames distance: if existing city name matches a GeoNames city
    // in this country, check if ANY same-name city is within 90km. If NOT -> coordinate mismatch! Fix it!
    const nm = nameIndexByCC.get(cc);
    const matchedCities = nm?.get(cleanedLower);
    if (matchedCities && matchedCities.length > 0) {
      let minDist = Infinity;
      for (const mc of matchedCities) {
        const d = haversineKm(u.lat, u.lng, mc.lat, mc.lng);
        if (d < minDist) minDist = d;
      }
      if (minDist > 90 && nearest && nearest.distKm <= 150) {
        u.city = cleanCityLabel(nearest.city.ascii || nearest.city.name);
        fixedMismatch++;
        continue;
      }
    }

    // 4. Clean suffix noise (e.g. "Fukuoka Prefecture" -> "Fukuoka", "City of York" -> "York")
    if (cleanedBase && cleanedBase !== baseRaw && !rawCity.includes(",")) {
      u.city = cleanedBase;
    }
  }

  // 5. Disambiguate homonymous US cities that appear in multiple US states (e.g. Portland OR vs Portland ME,
  //    Columbus OH vs Columbus GA, Springfield IL vs Springfield MA, Manhattan KS vs Manhattan NY, Cambridge MA)
  const usByBase = new Map<string, Set<string>>();
  for (const u of unis) {
    if (u.countryCode !== "US") continue;
    const base = (u.city || "").split(",")[0].trim();
    const st = usAdmin1BySlug.get(u.slug);
    if (!base || !st) continue;
    let set = usByBase.get(base.toLowerCase());
    if (!set) { set = new Set(); usByBase.set(base.toLowerCase(), set); }
    set.add(st);
  }
  const ALWAYS_STATE_US = new Set(["cambridge", "manhattan", "portland", "springfield", "columbus", "charleston", "richmond", "newark", "rochester", "athens", "bloomington", "columbia", "albany", "lafayette", "wilmington", "fayetteville", "jacksonville", "montgomery", "peoria", "aurora", "oxford", "pasadena", "glendale", "arlington", "alexandria", "salem", "burlington", "lancaster", "madison", "greenville", "auburn", "troy", "canton"]);
  for (const u of unis) {
    if (u.countryCode !== "US") continue;
    if (u.city === "Washington, D.C." || u.city === "New York") continue;
    const base = (u.city || "").split(",")[0].trim();
    const st = usAdmin1BySlug.get(u.slug);
    if (!base || !st) continue;
    const states = usByBase.get(base.toLowerCase());
    if ((states && states.size > 1) || ALWAYS_STATE_US.has(base.toLowerCase())) {
      const target = `${base}, ${st}`;
      if (u.city !== target) {
        u.city = target;
        fixedUsStateDisambig++;
      }
    }
  }

  // 6. Save minified universities.json & rebuild lean 13-field universities-lite.json
  fs.writeFileSync(uniPath, JSON.stringify(unis), "utf8");
  const lite = unis.map((u) => ({
    slug: u.slug,
    name: u.name,
    shortName: u.shortName,
    color: u.color,
    ...(u.logoUrl ? { logoUrl: u.logoUrl } : {}),
    region: u.region,
    country: u.country,
    countryCode: u.countryCode,
    city: u.city,
    lat: u.lat,
    lng: u.lng,
    yieldRate: u.yieldRate,
    ...(u.coverPhotoUrl ? { coverPhotoUrl: u.coverPhotoUrl } : {}),
  }));
  fs.writeFileSync(path.join(process.cwd(), "data", "universities-lite.json"), JSON.stringify(lite), "utf8");

  console.log(`Geo-cleaned ${unis.length} universities!`);
  console.log(`  fixedMetro=${fixedMetro}, fixedBadOrState=${fixedBadOrState}, fixedMismatch=${fixedMismatch}, fixedUsStateDisambig=${fixedUsStateDisambig}`);
  console.log(`  suspiciousCoord (>350km from any city in country): ${suspiciousCoord.length}`);
  suspiciousCoord.slice(0, 15).forEach((s) => console.log("   SUSPECT:", s.slug, s.name, s.cc, s.lat, s.lng, s.distKm + "km"));
}

main();
