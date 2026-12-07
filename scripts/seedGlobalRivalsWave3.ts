import fs from "fs";
import path from "path";
import type { UniversityProfile, CrossAdmitSubmission, AdmissionRecord } from "../lib/types";

const DATA_DIR = path.join(process.cwd(), "data");
const UNI_PATH = path.join(DATA_DIR, "universities.json");
const CA_PATH = path.join(DATA_DIR, "crossadmit.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");

interface RivalSeed {
  win: string;
  lose: string[];
  major: string;
  admType: string;
  score: string;
  quote: string;
  year: number;
  tags: string[];
  scholarship?: string;
}

const GLOBAL_RIVAL_SEEDS: RivalSeed[] = [
  // ==================== LATAM (Brazil, Mexico, Chile, Colombia, Argentina) ====================
  {
    win: "usp",
    lose: ["unicamp", "unesp", "ufrj"],
    major: "Computer Science",
    admType: "FUVEST",
    score: "FUVEST Top 1% · ENEM 828",
    quote: "Passed both USP (IME) and UNICAMP for Computer Science. Chose USP in São Paulo for direct access to Faria Lima fintech/tech internships and the largest alumni network in Brazil.",
    year: 2026,
    tags: ["Career & Internships", "Alumni Network", "Location"],
  },
  {
    win: "usp",
    lose: ["unicamp", "ufmg"],
    major: "Electrical Engineering",
    admType: "FUVEST",
    score: "FUVEST Poli · ENEM 815",
    quote: "Poli-USP's double-degree agreements with French Grandes Écoles (École Polytechnique, CentraleSupélec) and consulting recruiting made USP my clear #1 over UNICAMP.",
    year: 2026,
    tags: ["Global Exchange", "Brand Prestige", "Career"],
  },
  {
    win: "unicamp",
    lose: ["usp", "unesp"],
    major: "Computer Engineering",
    admType: "COMVEST",
    score: "COMVEST Top 2% · ENEM 812",
    quote: "Picked UNICAMP over USP for Computer Engineering: Barão Geraldo campus life is safer and more affordable than São Paulo, and UNICAMP's IC research lab output in AI is unmatched.",
    year: 2026,
    tags: ["Research & Labs", "Campus Life", "Cost of Living"],
  },
  {
    win: "usp",
    lose: ["fgv", "puc-rio"],
    major: "Economics",
    admType: "FUVEST",
    score: "FUVEST FEA · ENEM 804",
    quote: "Admitted to FEA-USP (tuition-free) and FGV EESP. Choosing USP saved over R$250k in tuition while keeping identical investment banking placement in São Paulo.",
    year: 2025,
    tags: ["Tuition-Free", "ROI", "Finance Placement"],
  },
  {
    win: "fgv",
    lose: ["usp", "puc-rio"],
    major: "Economics & Finance",
    admType: "Vestibular FGV",
    score: "FGV Merit 100% Scholarship",
    quote: "Received a full merit scholarship at FGV EESP; smaller class sizes, English quant seminars, and direct IB/PE recruiting beat FEA-USP for my goals.",
    year: 2026,
    tags: ["Scholarship", "Small Classes", "Finance"],
    scholarship: "FGV 100% Merit Scholarship",
  },
  {
    win: "usp",
    lose: ["ufrj", "ufmg", "unicamp"],
    major: "Medicine",
    admType: "FUVEST",
    score: "FUVEST Pinheiros · ENEM 846",
    quote: "FMUSP (Hospital das Clínicas) is the top medical center in Latin America—once I cleared FUVEST for Pinheiros, I immediately declined UNICAMP and UFRJ.",
    year: 2026,
    tags: ["Hospital & Clinical", "Prestige", "Research"],
  },
  {
    win: "tec-monterrey",
    lose: ["unam", "ipn-mx", "itam"],
    major: "Computer Science & Technology",
    admType: "Admisión Tec",
    score: "PAA 1510 · 70% Beca Talento Académico",
    quote: "Con la beca de talento académico del 70%, el Tec de Monterrey campus Monterrey ofrece convenios directos con empresas tech de EE.UU. y una red de emprendimiento superior a UNAM e IPN.",
    year: 2026,
    tags: ["Scholarship", "Tech Recruiting", "Entrepreneurship"],
    scholarship: "70% Beca Talento Académico",
  },
  {
    win: "unam",
    lose: ["tec-monterrey", "ipn-mx", "uam-mx"],
    major: "Physics & Mathematics",
    admType: "Examen UNAM",
    score: "114/120 aciertos UNAM",
    quote: "Elegí la Facultad de Ciencias de la UNAM sobre el Tec de Monterrey porque quiero hacer investigación pura y doctorado en el extranjero, además de ser pública y líder en ciencia en México.",
    year: 2026,
    tags: ["Research", "Tuition-Free", "Academic Prestige"],
  },
  {
    win: "itam",
    lose: ["unam", "tec-monterrey"],
    major: "Economics",
    admType: "Admisión ITAM",
    score: "PAA 1540 · Beca Excelencia",
    quote: "Para Economía y Finanzas en Ciudad de México, el rigor matemático del ITAM y su colocación en Banxico, McKinsey y Wall Street me convencieron frente al Tec y la UNAM.",
    year: 2025,
    tags: ["Economics Rigor", "Placement", "Alumni Network"],
  },
  {
    win: "uc-chile",
    lose: ["uchile", "udec"],
    major: "Civil Engineering",
    admType: "PAES Chile",
    score: "PAES M1 985 · M2 940 · NEM 7.0",
    quote: "Quedé en Ingeniería Civil en la UC y en Beauchef (UChile). Elegí la Pontificia Universidad Católica por el currículum flexible (Major/Minor), infraestructura en San Joaquín y empleabilidad.",
    year: 2026,
    tags: ["Curriculum Flexibility", "Campus", "Employability"],
  },
  {
    win: "uchile",
    lose: ["uc-chile", "udec"],
    major: "Medicine",
    admType: "PAES Chile",
    score: "PAES 962 ponderado",
    quote: "Elegí Medicina en la Universidad de Chile por su tradición en salud pública, rotaciones clínicas en el Hospital Clínico J.J. Aguirre y diversidad estudiantil.",
    year: 2026,
    tags: ["Clinical Training", "Tradition", "Public Impact"],
  },
  {
    win: "uniandes",
    lose: ["unal"],
    major: "Industrial Engineering",
    admType: "ICFES Saber 11",
    score: "ICFES 428/500 · Quiero Estudiar",
    quote: "Con la beca Quiero Estudiar en Los Andes pude elegir Uniandes sobre la Nacional por sus dobles programas, laboratorios y conexiones con consultoras internacionales.",
    year: 2026,
    tags: ["Scholarship", "Double Major", "Global Career"],
    scholarship: "Beca Quiero Estudiar",
  },
  {
    win: "unal",
    lose: ["uniandes"],
    major: "Systems & Computer Engineering",
    admType: "Examen UNAL",
    score: "Puntaje UNAL 890 · ICFES 415",
    quote: "La Universidad Nacional de Colombia tiene el nivel técnico más exigente del país en ingeniería y sin endeudamiento de matrícula frente a universidades privadas.",
    year: 2025,
    tags: ["Academic Rigor", "Tuition-Free", "Engineering"],
  },
  {
    win: "uba",
    lose: ["utdt", "unlp"],
    major: "Computer Science",
    admType: "CBC UBA",
    score: "Promedio 9.4 · OIA Medalist",
    quote: "Exactas UBA (Ciencias de la Computación) tiene prestigio mundial en algoritmos e investigación y es gratuita; varios egresados van directo a Google, Meta y doctorados en EE.UU.",
    year: 2026,
    tags: ["CS Reputation", "Tuition-Free", "Global Placement"],
  },
  {
    win: "utdt",
    lose: ["uba"],
    major: "Economics & Business",
    admType: "Admisión Di Tella",
    score: "Beca Mérito 75%",
    quote: "Elegí la Torcuato Di Tella sobre la UBA por la graduación en tiempo y forma, profesores con PhD de EE.UU. y el acceso directo a finanzas corporativas.",
    year: 2026,
    tags: ["Faculty", "Fast Graduation", "Finance"],
    scholarship: "75% Merit Scholarship",
  },

  // ==================== MEA (UAE, Saudi Arabia, Turkey, Israel, South Africa, Egypt) ====================
  {
    win: "nyu-abudhabi",
    lose: ["khalifa", "aus-ae", "nyu"],
    major: "Computer Science & Economics",
    admType: "ED / Global Admission",
    score: "SAT 1530 · IB 43/45",
    quote: "NYU Abu Dhabi offered a full-ride scholarship covering tuition, housing, flights, and study-away semesters in New York and London—impossible to turn down over Khalifa and AUS.",
    year: 2026,
    tags: ["Full Ride", "Global Network", "Study Away"],
    scholarship: "Full Ride (Tuition + Housing + Flights)",
  },
  {
    win: "khalifa",
    lose: ["uaeu", "aus-ae"],
    major: "Aerospace & Robotics Engineering",
    admType: "Direct Admission",
    score: "EmSAT Math 1925 · 98.5% HS",
    quote: "Khalifa University is the #1 STEM research university in the UAE with massive robotics/AI lab funding and full tuition waivers for high-achieving engineering students.",
    year: 2026,
    tags: ["STEM Labs", "Scholarship", "UAE #1"],
    scholarship: "Full Tuition Scholarship",
  },
  {
    win: "kaust",
    lose: ["kfupm", "ksu-sa", "eth-zurich"],
    major: "AI & Computer Science (MS/PhD)",
    admType: "Graduate Fellowship",
    score: "GPA 3.92 · GRE 332 · 2 Pubs",
    quote: "The KAUST Fellowship covers full tuition, housing on the Red Sea campus, and a generous living stipend alongside world-class supercomputing clusters.",
    year: 2026,
    tags: ["Full Fellowship", "Supercomputing", "Research"],
    scholarship: "KAUST Full Fellowship",
  },
  {
    win: "kfupm",
    lose: ["ksu-sa", "kau-sa", "qatar-u"],
    major: "Computer Science & Engineering",
    admType: "Qudurat & Tahsili",
    score: "Qudurat 99 · Tahsili 98",
    quote: "KFUPM is the undisputed top engineering university in Saudi Arabia and the GCC—direct recruiting from Saudi Aramco, SABIC, and global tech firms made it my immediate choice.",
    year: 2026,
    tags: ["Engineering #1", "Aramco & Tech Recruiting", "ROI"],
  },
  {
    win: "koc",
    lose: ["metu", "khalifa"],
    major: "Computer Engineering",
    admType: "YKS Sayısal",
    score: "YKS Sayısal Top 150 · Full Scholarship",
    quote: "With a 100% Anatolian Scholarship at Koç University, the US-style research faculty, double-major freedom, and direct PhD/Big Tech placement in Europe and the US won over METU.",
    year: 2026,
    tags: ["Full Scholarship", "Global PhD Pipeline", "Double Major"],
    scholarship: "100% Merit Scholarship + Dorm",
  },
  {
    win: "metu",
    lose: ["koc"],
    major: "Electrical & Electronics Engineering",
    admType: "YKS Sayısal",
    score: "YKS Sayısal Top 600",
    quote: "ODTÜ (METU) has Turkey's strongest engineering alumni culture, 100% English instruction, and an unmatched campus spirit in Ankara—chose METU over private options.",
    year: 2026,
    tags: ["Alumni Culture", "English Engineering", "Campus"],
  },
  {
    win: "technion",
    lose: ["tel-aviv", "hebrew-u"],
    major: "Computer Science",
    admType: "Bagrut & Psychometric",
    score: "Psychometric 752 · Bagrut 115",
    quote: "For deep-tech, hardware, and CS startups, Technion's engineering depth and alumni founders across Israel and Silicon Valley made it my #1 pick over Tel Aviv University.",
    year: 2026,
    tags: ["Deep Tech", "Startup Ecosystem", "CS Depth"],
  },
  {
    win: "tel-aviv",
    lose: ["technion", "hebrew-u"],
    major: "CS & Economics",
    admType: "Bagrut & Psychometric",
    score: "Psychometric 740 · Bagrut 113",
    quote: "Chose Tel Aviv University over Technion because living in Tel Aviv let me work part-time at a Series B AI startup from sophomore year.",
    year: 2025,
    tags: ["Location", "Startup Internships", "Interdisciplinary"],
  },
  {
    win: "uct",
    lose: ["wits", "stellenbosch"],
    major: "Actuarial Science & CS",
    admType: "NSC Matric",
    score: "94% Matric Avg · 7 Distinctions",
    quote: "University of Cape Town is Africa's highest-ranked university globally with strong international recognition in actuarial science and finance, plus Cape Town campus life.",
    year: 2026,
    tags: ["Global Ranking", "Campus", "Finance"],
  },
  {
    win: "wits",
    lose: ["uct", "stellenbosch"],
    major: "Medicine (MBBCh)",
    admType: "NSC Matric",
    score: "93% Matric Avg · Wits Clinical",
    quote: "Chose Wits over UCT for clinical exposure across Johannesburg's major academic hospitals and staying close to family.",
    year: 2025,
    tags: ["Clinical Exposure", "Location", "Medical School"],
  },

  // ==================== INDIA (IITs, IISc, BITS, IIIT, NIT, DU) ====================
  {
    win: "iit-bombay",
    lose: ["iit-delhi", "iit-madras", "iisc"],
    major: "Computer Science & Engineering",
    admType: "JEE Advanced",
    score: "JEE Advanced AIR 42",
    quote: "IIT Bombay CSE is the dream for almost every top-50 JEE ranker—Powai campus culture, Mood Indigo, quant/HFT placements (Jane Street, Quadeye), and startup founder network.",
    year: 2026,
    tags: ["Quant & Tech Placements", "Startup Culture", "Prestige"],
  },
  {
    win: "iit-bombay",
    lose: ["iit-delhi", "iit-kanpur"],
    major: "Electrical Engineering",
    admType: "JEE Advanced",
    score: "JEE Advanced AIR 310",
    quote: "Picked IIT Bombay EE over IIT Delhi EE and IIT Kanpur CSE/EE mainly for Mumbai's finance/tech exposure and flexible minor options.",
    year: 2026,
    tags: ["Finance & Tech", "Flexibility", "Campus"],
  },
  {
    win: "iit-delhi",
    lose: ["iit-bombay", "iit-madras", "iit-kanpur"],
    major: "Computer Science & Engineering",
    admType: "JEE Advanced",
    score: "JEE Advanced AIR 88",
    quote: "Chose IIT Delhi CSE because Delhi-NCR is India's biggest startup hub (Zomato, Flipkart founders) and closer to home in North India while offering identical Day 1 placements to IITB.",
    year: 2026,
    tags: ["Startup Hub", "Location", "Day 1 Placements"],
  },
  {
    win: "iit-madras",
    lose: ["iit-kanpur", "iit-kharagpur", "iit-roorkee"],
    major: "Computer Science & Engineering",
    admType: "JEE Advanced",
    score: "JEE Advanced AIR 145",
    quote: "IIT Madras has ranked #1 NIRF for years running, with the IITM Research Park right on campus and an incredible AI/deep-tech faculty.",
    year: 2026,
    tags: ["Research Park", "NIRF #1", "AI Labs"],
  },
  {
    win: "iisc",
    lose: ["iit-bombay", "iit-madras"],
    major: "B.S. Research (Mathematics & Computing)",
    admType: "JEE Advanced / IAT",
    score: "JEE Advanced AIR 215",
    quote: "Wanted a pure research & AI PhD trajectory rather than standard B.Tech placements—IISc Bengaluru's faculty-to-student ratio and global PhD admits are in a league of their own.",
    year: 2026,
    tags: ["Research", "PhD Pipeline", "Bengaluru"],
  },
  {
    win: "bits-pilani",
    lose: ["nit-trichy", "nit-surathkal", "iit-guwahati"],
    major: "Computer Science",
    admType: "BITSAT",
    score: "BITSAT 342/390 · JEE Main 99.6%",
    quote: "Picked BITS Pilani CSE over NIT Trichy CSE and lower-branch IITs: zero-attendance flexibility, Practice School 6-month industry internships, and elite startup alumni.",
    year: 2026,
    tags: ["Zero Attendance", "Practice School", "Alumni Network"],
  },
  {
    win: "iiit-hyderabad",
    lose: ["bits-pilani", "nit-trichy", "iit-roorkee"],
    major: "Computer Science & Engineering",
    admType: "JEE Main / UGEE",
    score: "JEE Main 99.92%ile",
    quote: "If you're 100% sure about coding, ICPC, and AI research from Semester 1 without wasting a year on chemistry/workshop courses, IIIT Hyderabad CSE beats almost everywhere.",
    year: 2026,
    tags: ["Pure CS Curriculum", "ICPC & AI", "Placements"],
  },
  {
    win: "delhi-univ",
    lose: ["ashoka"],
    major: "Economics (SRCC / St. Stephen's)",
    admType: "CUET UG",
    score: "CUET 796/800",
    quote: "Admitted to both DU North Campus (SRCC) and Ashoka University. SRCC's ROI, legendary finance/consulting societies, and negligible fees made DU the clear decision.",
    year: 2026,
    tags: ["ROI", "Consulting & Finance", "Heritage"],
  },

  // ==================== ASIA (Singapore, Hong Kong, Taiwan, SEA) ====================
  {
    win: "nus",
    lose: ["ntu-sg", "smu-sg", "hku"],
    major: "Computer Science",
    admType: "A-Levels / IB",
    score: "IB 44/45 · 90 RP",
    quote: "Chose NUS School of Computing over NTU and HKU for NOC (NUS Overseas Colleges) Silicon Valley internships and stronger Big Tech/quant recruiting in Singapore.",
    year: 2026,
    tags: ["NOC Startups", "CS Prestige", "Singapore Tech"],
  },
  {
    win: "ntu-sg",
    lose: ["nus", "smu-sg"],
    major: "Data Science & AI",
    admType: "A-Levels / Scholarship",
    score: "IB 43/45 · Nanyang Scholarship",
    quote: "NTU awarded me the Nanyang Scholarship (full tuition + living allowance + travel grant), which tipped the scale decisively over unfunded NUS.",
    year: 2026,
    tags: ["Full Scholarship", "AI Program", "Campus"],
    scholarship: "Nanyang Scholarship (Full Tuition + Allowance)",
  },
  {
    win: "hku",
    lose: ["hkust", "cuhk"],
    major: "Quantitative Finance (QFin)",
    admType: "IB / HKDSE",
    score: "IB 44/45 · DSE 5**x5",
    quote: "HKU QFin's proximity to Central Hong Kong investment banks and strongest international brand made me pick HKU over HKUST QFin and CUHK.",
    year: 2026,
    tags: ["Investment Banking", "Location", "Brand"],
  },
  {
    win: "hkust",
    lose: ["hku", "cuhk"],
    major: "Computer Science & AI",
    admType: "IB / International",
    score: "IB 43/45 · Full Tuition Award",
    quote: "HKUST's engineering/CS research ranking, Clear Water Bay campus, and full tuition entrance scholarship won me over from HKU.",
    year: 2026,
    tags: ["Scholarship", "CS Research", "Campus"],
    scholarship: "HKUST Full Tuition Entrance Scholarship",
  },
  {
    win: "ntu-tw",
    lose: ["nthu-tw", "nycu-tw"],
    major: "Electrical Engineering (電機系)",
    admType: "GSAT 學測",
    score: "學測 60/60 滿級分",
    quote: "台大電機(NTU EE)擁有台灣最強的半導體與AI研究資源，加上台北生活機能與台積電/NVIDIA/Google實習機會，同時錄取清大交大後毫不猶豫選擇台大。",
    year: 2026,
    tags: ["Semiconductor & AI", "Taipei", "Top Prestige"],
  },
  {
    win: "nycu-tw",
    lose: ["nthu-tw", "ncku-tw"],
    major: "Computer Science (資工系)",
    admType: "GSAT 學測",
    score: "學測 58/60",
    quote: "陽明交大(NYCU)緊鄰新竹科學園區，聯發科與台積電產學合作最密切，資工系實務氛圍濃厚，因此在清大與交大間選擇了交大。",
    year: 2026,
    tags: ["Hsinchu Science Park", "CS & IC Design", "Industry"],
  },

  // ==================== STUDY IN KOREA (International Applicants — ZH / JA / EN) ====================
  {
    win: "yonsei",
    lose: ["korea", "skku", "hanyang"],
    major: "Underwood International College (UIC) / 경영학",
    admType: "외국인 특별전형 (Study in Korea)",
    score: "TOPIK 6급 · IELTS 7.5 · 高考一本线+",
    quote: "同时拿到了延世大学、高丽大学和成均馆大学的外国人本科录取。延世UIC全英文授课体系非常成熟，新村地段方便且对国际学生奖学金友好，最终选择了延世大学！",
    year: 2026,
    tags: ["Study in Korea", "English Track", "Sinchon"],
  },
  {
    win: "korea",
    lose: ["yonsei", "skku", "cau"],
    major: "Media & Communication (미디어학부)",
    admType: "외국인 특별전형 (Study in Korea)",
    score: "TOPIK 6급 · GKS-U Scholar",
    quote: "延世和高丽都录取了，高丽大学给的外国人入学全额奖学金(Global Leader)加上安岩校区浓郁的校园氛围和传媒口碑，让我最终选择了高丽大学。",
    year: 2026,
    tags: ["Scholarship", "Media", "Study in Korea"],
    scholarship: "Korea Univ. Global Leader Scholarship",
  },
  {
    win: "skku",
    lose: ["hanyang", "khu", "cau"],
    major: "Global Economics / Computer Science",
    admType: "외국인 특별전형 (Study in Korea)",
    score: "TOPIK 6급 · SAT 1450",
    quote: "成均馆大学对国际生提供三星背景的理工与商科资源，QS排名高、回国认证度强，而且水原/首尔双校区奖学金比例高，对比汉阳和庆熙后选择了成均馆。",
    year: 2026,
    tags: ["QS Ranking", "Scholarship", "Study in Korea"],
  },
  {
    win: "snu",
    lose: ["yonsei", "korea", "kaist"],
    major: "Computer Science & Engineering",
    admType: "외국인 특별전형 (GKS-U)",
    score: "TOPIK 6급 · EJU / IB 42",
    quote: "韓国留学でソウル大学・延世大学・高麗大学の3校に合格しました。ソウル大は国立で学費が圧倒的に安く、AI研究室のレベルと世界的な知名度が決め手になりました。",
    year: 2026,
    tags: ["Tuition Value", "Research", "韓国留学"],
    scholarship: "GKS Korean Government Scholarship",
  },
  {
    win: "hanyang",
    lose: ["khu", "cau", "konkuk"],
    major: "Software & AI Engineering",
    admType: "외국인 특별전형 (Study in Korea)",
    score: "TOPIK 5급 · GPA 3.85",
    quote: "Chose Hanyang University over Kyung Hee and Chung-Ang for Software Engineering: Wangsimni Seoul campus location, strong practical engineering reputation, and 50% TOPIK scholarship.",
    year: 2026,
    tags: ["Engineering", "TOPIK Scholarship", "Seoul"],
    scholarship: "50% International Tuition Waiver",
  },
];

function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(UNI_PATH, "utf8"));
  const ca: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(CA_PATH, "utf8"));
  const adm: AdmissionRecord[] = JSON.parse(fs.readFileSync(ADM_PATH, "utf8"));

  const bySlug = new Map(unis.map((u) => [u.slug, u]));
  const existingCaIds = new Set(ca.map((x) => x.id));
  const existingAdmIds = new Set(adm.map((x) => x.id));

  let addedCa = 0;
  let addedAdm = 0;

  GLOBAL_RIVAL_SEEDS.forEach((s, idx) => {
    const winU = bySlug.get(s.win);
    if (!winU) {
      console.warn("Missing win slug:", s.win);
      return;
    }
    const loseUs = s.lose.map((sl) => bySlug.get(sl)).filter(Boolean) as UniversityProfile[];
    if (loseUs.length === 0) {
      console.warn("No valid lose slugs for:", s.win, s.lose);
      return;
    }

    const caId = `gl-w3-ca-${String(idx + 1).padStart(3, "0")}`;
    const admId = `gl-w3-adm-${String(idx + 1).padStart(3, "0")}`;
    if (existingCaIds.has(caId)) return;

    const dt = new Date(Date.UTC(2026, 2, 12 - (idx % 20), 10, 0, 0)).toISOString();
    const displayWin = winU.region === "KR" ? winU.name.ko : winU.name.en;
    const displayLose = loseUs.map((u) => (u.region === "KR" ? u.name.ko : u.name.en));
    const admittedNames = [displayWin, ...displayLose];
    const admittedSlugs = [winU.slug, ...loseUs.map((u) => u.slug)];

    ca.push({
      id: caId,
      admittedUniversities: admittedNames,
      admittedSlugs,
      registeredUniversity: displayWin,
      registeredSlug: winU.slug,
      registeredMajor: s.major,
      admittedMajors: Object.fromEntries(admittedNames.map((nm) => [nm, s.major])),
      reasonTags: s.tags,
      quote: s.quote,
      review: s.quote,
      verified: true,
      year: s.year,
      source: "direct",
      admissionType: s.admType,
      createdAt: dt,
      specs: {
        testScore: s.score,
        scholarship: s.scholarship,
      },
    });
    existingCaIds.add(caId);
    addedCa++;

    if (!existingAdmIds.has(admId)) {
      adm.push({
        id: admId,
        university: winU.name.ko,
        universityEn: winU.name.en,
        universitySlug: winU.slug,
        major: s.major,
        year: s.year,
        admissionType: s.admType,
        status: "등록",
        createdAt: dt,
        source: "verified",
        username: `gl_${winU.slug.replace(/[^a-z0-9]/g, "")}_26`,
        alsoAdmitted: loseUs.map((u) => u.name.ko),
        testScores: { type: s.admType, score: s.score },
        specialSkills: s.scholarship ? [`🏆 ${s.scholarship}`] : undefined,
        review: s.quote,
        likes: 4 + (idx % 12),
        comments: [],
      });
      existingAdmIds.add(admId);
      addedAdm++;
    }
  });

  fs.writeFileSync(CA_PATH, JSON.stringify(ca, null, 2), "utf8");
  fs.writeFileSync(ADM_PATH, JSON.stringify(adm, null, 2), "utf8");
  console.log({ addedCa, addedAdm, totalCa: ca.length, totalAdm: adm.length });
}

main();
