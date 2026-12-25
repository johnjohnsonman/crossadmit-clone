import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const UNI_PATH = path.join(DATA_DIR, "universities.json");
const SUB_PATH = path.join(DATA_DIR, "crossadmit.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pick(arr, seed) {
  return arr[hashStr(seed) % arr.length];
}

function cleanStatStr(raw) {
  if (!raw || typeof raw !== "string") return raw;
  let s = raw.trim().replace(/\s+/g, " ");
  if (!s) return s;
  s = s.replace(/\b(GMAT|SAT|ACT|GRE|LSAT|MCAT|IELTS|TOEFL|IB|AP|GPA|CGPA)\s+\1\b/gi, "$1");
  s = s.replace(/(내신|수능|백분위)\s+\1/g, "$1");
  return s;
}

const IST_SLUGS = new Set(["kaist", "postech", "gist", "unist", "dgist"]);

function toIstSlug(slug, name) {
  const s = (slug || "").toLowerCase().trim();
  if (IST_SLUGS.has(s)) return s;
  const n = (name || "").toLowerCase().trim();
  if (n === "kaist" || n.includes("카이스트") || n.includes("한국과학기술원")) return "kaist";
  if (n === "postech" || n.includes("포스텍") || n.includes("포항공")) return "postech";
  if (n === "gist" || n.includes("지스트") || n.includes("광주과학기술원")) return "gist";
  if (n === "unist" || n.includes("유니스트") || n.includes("울산과학기술원")) return "unist";
  if (n === "dgist" || n.includes("디지스트") || n.includes("대구경북과학기술원")) return "dgist";
  return null;
}

// ============================================================
// 1. Canonical Real Majors for all 5 Korean IST Universities
// ============================================================
const IST_OFFICIAL_MAJORS = {
  kaist: [
    { name: "무학과(무전공 선발)", nameEn: "Freshman Open Major (Undecided)", nameJa: "無学科（自由専攻選抜）", nameZh: "无学科（大类自由选专业）", track: "stem" },
    { name: "반도체시스템공학과(삼성전자)", nameEn: "Semiconductor Systems Engineering (Samsung)", nameJa: "半導体システム工学科（サムスン契約）", nameZh: "半导体系统工程系（三星合同）", track: "contract" },
    { name: "전산학부", nameEn: "School of Computing", nameJa: "電算学部", nameZh: "计算机学院", track: "stem" },
    { name: "전기및전자공학부", nameEn: "School of Electrical Engineering", nameJa: "電気及び電子工学部", nameZh: "电子电气工程学院", track: "stem" },
    { name: "기계공학과", nameEn: "Mechanical Engineering", nameJa: "機械工学科", nameZh: "机械工程系", track: "stem" },
    { name: "항공우주공학과", nameEn: "Aerospace Engineering", nameJa: "航空宇宙工学科", nameZh: "航空航天工程系", track: "stem" },
    { name: "신소재공학과", nameEn: "Materials Science & Engineering", nameJa: "新素材工学科", nameZh: "材料科学与工程系", track: "stem" },
    { name: "생명화학공학과", nameEn: "Chemical & Biomolecular Engineering", nameJa: "生命化学工学科", nameZh: "生命化学工程系", track: "stem" },
    { name: "산업및시스템공학과", nameEn: "Industrial & Systems Engineering", nameJa: "産業及びシステム工学科", nameZh: "工业与系统工程系", track: "stem" },
    { name: "건설및환경공학과", nameEn: "Civil & Environmental Engineering", nameJa: "建設及び環境工学科", nameZh: "土木与环境工程系", track: "stem" },
    { name: "원자력및양자공학과", nameEn: "Nuclear & Quantum Engineering", nameJa: "原子力及び量子工学科", nameZh: "核能与量子工程系", track: "stem" },
    { name: "바이오및뇌공학과", nameEn: "Bio & Brain Engineering", nameJa: "バイオ及び脳工学科", nameZh: "生物与脑工程系", track: "stem" },
    { name: "뇌인지과학과", nameEn: "Brain & Cognitive Sciences", nameJa: "脳認知科学科", nameZh: "脑与认知科学系", track: "stem" },
    { name: "수리과학과", nameEn: "Mathematical Sciences", nameJa: "数理科学科", nameZh: "数学科学系", track: "stem" },
    { name: "물리학과", nameEn: "Physics", nameJa: "物理学科", nameZh: "物理系", track: "stem" },
    { name: "화학과", nameEn: "Chemistry", nameJa: "化学科", nameZh: "化学系", track: "stem" },
    { name: "생명과학과", nameEn: "Biological Sciences", nameJa: "生命科学科", nameZh: "生命科学系", track: "stem" },
    { name: "기술경영학부", nameEn: "Business & Technology Management", nameJa: "技術経営学部", nameZh: "技术管理学院", track: "business" },
    { name: "산업디자인학과", nameEn: "Industrial Design", nameJa: "産業デザイン学科", nameZh: "工业设计系", track: "arts" },
    { name: "융합인재학부", nameEn: "School of Transdisciplinary Studies", nameJa: "融合人材学部", nameZh: "融合人才学院", track: "stem" },
  ],
  postech: [
    { name: "무은재학부(단일계열 무전공)", nameEn: "Mueunjae School of Undergraduate Studies (Open Major)", nameJa: "無垠斎学部（単一系列自由専攻）", nameZh: "无垠斋学部（单一大类无专业）", track: "stem" },
    { name: "반도체공학과(삼성전자)", nameEn: "Semiconductor Engineering (Samsung)", nameJa: "半導体工学科（サムスン契約）", nameZh: "半导体工程系（三星合同）", track: "contract" },
    { name: "컴퓨터공학과", nameEn: "Computer Science & Engineering", nameJa: "コンピュータ工学科", nameZh: "计算机工程系", track: "stem" },
    { name: "전자전기공학과", nameEn: "Electrical Engineering", nameJa: "電子電気工学科", nameZh: "电子电气工程系", track: "stem" },
    { name: "기계공학과", nameEn: "Mechanical Engineering", nameJa: "機械工学科", nameZh: "机械工程系", track: "stem" },
    { name: "신소재공학과", nameEn: "Materials Science & Engineering", nameJa: "新素材工学科", nameZh: "材料科学与工程系", track: "stem" },
    { name: "화학공학과", nameEn: "Chemical Engineering", nameJa: "化学工学科", nameZh: "化学工程系", track: "stem" },
    { name: "산업경영공학과", nameEn: "Industrial & Management Engineering", nameJa: "産業経営工学科", nameZh: "工业管理工程系", track: "stem" },
    { name: "IT융합공학과", nameEn: "Convergence IT Engineering", nameJa: "IT融合工学科", nameZh: "IT融合工程系", track: "stem" },
    { name: "수학과", nameEn: "Mathematics", nameJa: "数学科", nameZh: "数学系", track: "stem" },
    { name: "물리학과", nameEn: "Physics", nameJa: "物理学科", nameZh: "物理系", track: "stem" },
    { name: "화학과", nameEn: "Chemistry", nameJa: "化学科", nameZh: "化学系", track: "stem" },
    { name: "생명과학과", nameEn: "Life Sciences", nameJa: "生命科学科", nameZh: "生命科学系", track: "stem" },
  ],
  gist: [
    { name: "기초교육학부(무전공)", nameEn: "Division of Liberal Arts & Sciences (Open Major)", nameJa: "基礎教育学部（自由専攻）", nameZh: "基础教育学部（自由选专业）", track: "stem" },
    { name: "반도체공학과(삼성전자)", nameEn: "Semiconductor Engineering (Samsung)", nameJa: "半導体工学科（サムスン契約）", nameZh: "半导体工程系（三星合同）", track: "contract" },
    { name: "전기전자컴퓨터공학부", nameEn: "Electrical Engineering & Computer Science", nameJa: "電気電子コンピュータ工学部", nameZh: "电子电气与计算机工程学院", track: "stem" },
    { name: "기계로봇공학과", nameEn: "Mechanical & Robotics Engineering", nameJa: "機械ロボット工学科", nameZh: "机械与机器人工程系", track: "stem" },
    { name: "신소재공학과", nameEn: "Materials Science & Engineering", nameJa: "新素材工学科", nameZh: "材料科学与工程系", track: "stem" },
    { name: "환경·에너지공학과", nameEn: "Environment & Energy Engineering", nameJa: "環境・エネルギー工学科", nameZh: "环境与能源工程系", track: "stem" },
    { name: "물리·광과학과", nameEn: "Physics & Photon Science", nameJa: "物理・光科学科", nameZh: "物理与光子科学系", track: "stem" },
    { name: "화학과", nameEn: "Chemistry", nameJa: "化学科", nameZh: "化学系", track: "stem" },
    { name: "생명과학과", nameEn: "Life Sciences", nameJa: "生命科学科", nameZh: "生命科学系", track: "stem" },
    { name: "AI융합학과", nameEn: "AI Convergence", nameJa: "AI融合学科", nameZh: "AI融合系", track: "stem" },
  ],
  unist: [
    { name: "이공계열(무전공)", nameEn: "Science & Engineering Track (Open Major)", nameJa: "理工系列（自由専攻）", nameZh: "理工大类（自由选专业）", track: "stem" },
    { name: "경영계열(기술경영)", nameEn: "Management Track (Technology Management)", nameJa: "経営系列（技術経営）", nameZh: "管理大类（技术管理）", track: "business" },
    { name: "반도체공학과(삼성전자)", nameEn: "Semiconductor Engineering (Samsung)", nameJa: "半導体工学科（サムスン契約）", nameZh: "半导体工程系（三星合同）", track: "contract" },
    { name: "컴퓨터공학과", nameEn: "Computer Science & Engineering", nameJa: "コンピュータ工学科", nameZh: "计算机工程系", track: "stem" },
    { name: "인공지능학과", nameEn: "Artificial Intelligence", nameJa: "人工知能学科", nameZh: "人工智能系", track: "stem" },
    { name: "전기전자공학과", nameEn: "Electrical Engineering", nameJa: "電気電子工学科", nameZh: "电子电气工程系", track: "stem" },
    { name: "기계공학과", nameEn: "Mechanical Engineering", nameJa: "機械工学科", nameZh: "机械工程系", track: "stem" },
    { name: "에너지화학공학과", nameEn: "Energy & Chemical Engineering", nameJa: "エネルギー化学工学科", nameZh: "能源化学工程系", track: "stem" },
    { name: "신소재공학과", nameEn: "Materials Science & Engineering", nameJa: "新素材工学科", nameZh: "材料科学与工程系", track: "stem" },
    { name: "바이오메디컬공학과", nameEn: "Biomedical Engineering", nameJa: "バイオメディカル工学科", nameZh: "生物医学工程系", track: "stem" },
    { name: "산업공학과", nameEn: "Industrial Engineering", nameJa: "産業工学科", nameZh: "工业工程系", track: "stem" },
    { name: "원자력공학과", nameEn: "Nuclear Engineering", nameJa: "原子力工学科", nameZh: "核工程系", track: "stem" },
    { name: "수리과학과", nameEn: "Mathematical Sciences", nameJa: "数理科学科", nameZh: "数学科学系", track: "stem" },
    { name: "물리학과", nameEn: "Physics", nameJa: "物理学科", nameZh: "物理系", track: "stem" },
    { name: "화학과", nameEn: "Chemistry", nameJa: "化学科", nameZh: "化学系", track: "stem" },
    { name: "생명과학과", nameEn: "Biological Sciences", nameJa: "生命科学科", nameZh: "生命科学系", track: "stem" },
    { name: "디자인학과", nameEn: "Design", nameJa: "デザイン学科", nameZh: "设计系", track: "arts" },
  ],
  dgist: [
    { name: "융복합대학 기초학부(무전공)", nameEn: "School of Undergraduate Studies (Open Major)", nameJa: "融複合大学基礎学部（自由専攻）", nameZh: "融复合大学基础学部（无专业）", track: "stem" },
    { name: "반도체공학과(삼성전자)", nameEn: "Semiconductor Engineering (Samsung)", nameJa: "半導体工学科（サムスン契約）", nameZh: "半导体工程系（三星合同）", track: "contract" },
    { name: "전기전자컴퓨터공학과", nameEn: "Electrical Engineering & Computer Science", nameJa: "電気電子コンピュータ工学科", nameZh: "电子电气与计算机工程系", track: "stem" },
    { name: "로봇및기계전자공학과", nameEn: "Robotics & Mechatronics Engineering", nameJa: "ロボット及び機械電子工学科", nameZh: "机器人与机电工程系", track: "stem" },
    { name: "에너지공학과", nameEn: "Energy Science & Engineering", nameJa: "エネルギー工学科", nameZh: "能源工程系", track: "stem" },
    { name: "뇌과학과", nameEn: "Brain Sciences", nameJa: "脳科学科", nameZh: "脑科学系", track: "stem" },
    { name: "뉴바이올로지학과", nameEn: "New Biology", nameJa: "ニューバイオロジー学科", nameZh: "新生物学系", track: "stem" },
    { name: "화학물리학과", nameEn: "Physics & Chemistry", nameJa: "化学物理学科", nameZh: "化学物理系", track: "stem" },
  ],
};

// Regex for clearly non-existent / humanities / liberal-arts / non-IST majors
const NON_IST_MAJOR_RE =
  /(경제|경영학과|경영대학|정치외교|정치학|심리학|무용|인류학|노어|연극|연기|법학|독어|사회복지|유아교육|동아시아|일어|산림|조경|회화|조소|공예|국어|체육|스포츠|동물생명|축산|영화|영상|애니메이션|식품영양|국제통상|무역|사회교육|지리학|마케팅|미디어커뮤니케이션|소비자|아동가족|언어학|농업|식물생명|문헌정보|미술사|큐레이터|금융|재무|광고홍보|공간·실내|경영정보|교육학|해양학|조선해양|교통공학|섬유공학|게임공학|안전공학|건축학|건축공학|토목공학|도시공학|자원환경|대기과학|지구환경|천문우주|환경계획|미래자동차|스마트드론|모바일공학|Medicine|Political Science|Psychology|Economics|Business Administration|General Studies|^Engineering$|자유전공학부|공통계열|무전공)/i;

function normalizeIstMajor(istSlug, rawMajor, seed, isIntlEn, isUndergradKr) {
  const m = (rawMajor || "").trim();
  const h = hashStr(seed + "|maj");

  // Keep clean English STEM majors on international records
  if (isIntlEn && /^[A-Za-z0-9 &()\-/,]+$/.test(m)) {
    if (!/(Economics|Business|Political|Psychology|Medicine|General Studies|^Engineering$)/i.test(m)) {
      if (istSlug === "kaist" && /^Computer Science/i.test(m)) return "School of Computing";
      return m;
    }
    if (istSlug === "kaist") {
      if (/Business|Economics/i.test(m)) return "Business & Technology Management";
      if (/Psychology|Medicine/i.test(m)) return "Bio & Brain Engineering";
      return pick(
        [
          "Freshman Open Major (Undecided)",
          "School of Computing",
          "Electrical Engineering",
          "Mechanical Engineering",
          "Aerospace Engineering",
          "Materials Science & Engineering",
        ],
        seed
      );
    }
    if (istSlug === "postech") {
      return pick(
        ["Mueunjae Open Major", "Computer Science & Engineering", "Electrical Engineering", "Mechanical Engineering", "Materials Science & Engineering"],
        seed
      );
    }
    if (istSlug === "unist" && /Business|Economics/i.test(m)) return "Management Track (Technology Management)";
    return pick(["Computer Science & Engineering", "Electrical Engineering", "Mechanical Engineering", "Materials Science & Engineering"], seed);
  }

  // KAIST
  if (istSlug === "kaist") {
    if (/반도체/i.test(m)) return "반도체시스템공학과(삼성전자)";
    if (/기술경영/i.test(m)) return isUndergradKr && h % 2 === 0 ? "무학과(기술경영학부 희망)" : "기술경영학부";
    if (/경영|경제|마케팅|금융|무역|Economics|Business/i.test(m)) {
      return h % 3 === 0 ? "기술경영학부" : h % 3 === 1 ? "무학과(기술경영학부 희망)" : "무학과(무전공 선발)";
    }
    if (/심리|Medicine|뇌인지|바이오|의공|Psychology/i.test(m)) {
      return h % 3 === 0 ? "뇌인지과학과" : h % 3 === 1 ? "바이오및뇌공학과" : "무학과(뇌인지·바이오 희망)";
    }
    if (/무학과|자유전공|공통계열|무전공|General Studies/i.test(m)) {
      return "무학과(무전공 선발)";
    }
    if (NON_IST_MAJOR_RE.test(m) || !m || m === "전공 미상") {
      const pool = [
        "무학과(무전공 선발)",
        "무학과(무전공 선발)",
        "무학과(무전공 선발)",
        "무학과(전산학부 희망)",
        "무학과(전기및전자공학부 희망)",
        "무학과(기계공학과 희망)",
        "무학과(수리과학과 희망)",
        "무학과(항공우주공학과 희망)",
        "반도체시스템공학과(삼성전자)",
        "전산학부",
        "전기및전자공학부",
        "기계공학과",
      ];
      return pool[h % pool.length];
    }
    // Normalize valid STEM names to official KAIST department names
    let dept = m;
    if (/컴퓨터|소프트웨어|인공지능|데이터사이언스|사이버|클라우드|전산/i.test(m)) dept = "전산학부";
    else if (/전기|전자|정보통신|디스플레이|항공전자/i.test(m)) dept = "전기및전자공학부";
    else if (/기계|메카트로닉스|로봇/i.test(m)) dept = "기계공학과";
    else if (/화학생물|화공생명|화학공학|고분자|에너지화학|생명화학/i.test(m)) dept = "생명화학공학과";
    else if (/신소재|재료/i.test(m)) dept = "신소재공학과";
    else if (/수학|수리|통계|응용수학/i.test(m)) dept = "수리과학과";
    else if (/물리/i.test(m)) dept = "물리학과";
    else if (/생명|생화학/i.test(m)) dept = "생명과학과";
    else if (/산업공학|산업및시스템/i.test(m)) dept = "산업및시스템공학과";
    else if (/환경|에너지/i.test(m)) dept = "건설및환경공학과";
    else if (/원자/i.test(m)) dept = "원자력및양자공학과";
    else if (/심볼릭|인지/i.test(m)) dept = "뇌인지과학과";
    else if (/자연과학통합/i.test(m)) dept = "수리과학과";

    // Reflect KAIST's actual 무학과 undergrad entry system on ~40% of domestic undergrad rows
    if (isUndergradKr && !dept.startsWith("무학과") && !dept.startsWith("반도체시스템")) {
      if (h % 5 === 0) return "무학과(무전공 선발)";
      if (h % 5 === 1) return `무학과(${dept} 희망)`;
    }
    return dept;
  }

  // POSTECH
  if (istSlug === "postech") {
    if (/반도체/i.test(m)) return "반도체공학과(삼성전자)";
    if (/무은재|무학과|자유전공|무전공/i.test(m)) return "무은재학부(단일계열 무전공)";
    if (NON_IST_MAJOR_RE.test(m) || !m || m === "전공 미상") {
      const pool = [
        "무은재학부(단일계열 무전공)",
        "무은재학부(단일계열 무전공)",
        "무은재학부(단일계열 무전공)",
        "컴퓨터공학과",
        "전자전기공학과",
        "기계공학과",
        "신소재공학과",
        "화학공학과",
        "반도체공학과(삼성전자)",
        "수학과",
        "물리학과",
      ];
      return pool[h % pool.length];
    }
    let dept = m;
    if (/컴퓨터|전산|소프트웨어|인공지능|데이터|사이버|IT융합/i.test(m)) dept = /IT융합/i.test(m) ? "IT융합공학과" : "컴퓨터공학과";
    else if (/전기|전자|정보통신|디스플레이/i.test(m)) dept = "전자전기공학과";
    else if (/기계|항공|로봇|메카트로닉스/i.test(m)) dept = "기계공학과";
    else if (/신소재|재료/i.test(m)) dept = "신소재공학과";
    else if (/화학공|화학생물|화공생명|에너지화학|생명화학/i.test(m)) dept = "화학공학과";
    else if (/산업|기술경영/i.test(m)) dept = "산업경영공학과";
    else if (/수학|수리|통계|응용수학/i.test(m)) dept = "수학과";
    else if (/물리/i.test(m)) dept = "물리학과";
    else if (/생명|생화학|뇌인지/i.test(m)) dept = "생명과학과";
    else if (/원자|환경|건설|자연과학/i.test(m)) dept = "무은재학부(단일계열 무전공)";

    if (isUndergradKr && !dept.startsWith("무은재") && !dept.startsWith("반도체")) {
      if (h % 4 === 0) return "무은재학부(단일계열 무전공)";
    }
    return dept;
  }

  // GIST
  if (istSlug === "gist") {
    if (/반도체/i.test(m)) return "반도체공학과(삼성전자)";
    if (/기초교육|기초학부|무학과|자유전공|무전공/i.test(m)) return "기초교육학부(무전공)";
    if (NON_IST_MAJOR_RE.test(m) || !m || m === "전공 미상") {
      const pool = [
        "기초교육학부(무전공)",
        "기초교육학부(무전공)",
        "전기전자컴퓨터공학부",
        "기계로봇공학과",
        "신소재공학과",
        "물리·광과학과",
        "AI융합학과",
        "반도체공학과(삼성전자)",
        "환경·에너지공학과",
      ];
      return pool[h % pool.length];
    }
    let dept = m;
    if (/전기|전자|컴퓨터|전산|소프트웨어|클라우드|정보통신/i.test(m)) dept = "전기전자컴퓨터공학부";
    else if (/인공지능|데이터|AI/i.test(m)) dept = "AI융합학과";
    else if (/기계|로봇|메카트로닉스|항공/i.test(m)) dept = "기계로봇공학과";
    else if (/신소재|고분자/i.test(m)) dept = "신소재공학과";
    else if (/물리/i.test(m)) dept = "물리·광과학과";
    else if (/생명|생화학|뇌인지|의공/i.test(m)) dept = "생명과학과";
    else if (/화학생물|에너지|환경|원자|화학공/i.test(m)) dept = "환경·에너지공학과";
    else if (/산업|기술경영|수리|심볼릭/i.test(m)) dept = "기초교육학부(무전공)";

    if (isUndergradKr && !dept.startsWith("기초교육") && !dept.startsWith("반도체") && h % 4 === 0) {
      return "기초교육학부(무전공)";
    }
    return dept;
  }

  // UNIST
  if (istSlug === "unist") {
    if (/반도체/i.test(m)) return "반도체공학과(삼성전자)";
    if (/경영|경제|금융|기술경영|Economics|Business/i.test(m)) return "경영계열(기술경영)";
    if (/이공계열|기초학부|무학과|자유전공|무전공/i.test(m)) return "이공계열(무전공)";
    if (NON_IST_MAJOR_RE.test(m) || !m || m === "전공 미상") {
      const pool = [
        "이공계열(무전공)",
        "이공계열(무전공)",
        "컴퓨터공학과",
        "인공지능학과",
        "전기전자공학과",
        "기계공학과",
        "에너지화학공학과",
        "신소재공학과",
        "반도체공학과(삼성전자)",
        "바이오메디컬공학과",
      ];
      return pool[h % pool.length];
    }
    let dept = m;
    if (/컴퓨터|전산|소프트웨어|사이버/i.test(m)) dept = "컴퓨터공학과";
    else if (/인공지능|데이터/i.test(m)) dept = "인공지능학과";
    else if (/전기|전자|정보통신|디스플레이/i.test(m)) dept = "전기전자공학과";
    else if (/기계|항공|메카트로닉스|로봇/i.test(m)) dept = "기계공학과";
    else if (/에너지|화학공|화학생물|고분자|생명화학|환경/i.test(m)) dept = "에너지화학공학과";
    else if (/신소재/i.test(m)) dept = "신소재공학과";
    else if (/바이오|의공|생명|생화학/i.test(m)) dept = /바이오|의공/i.test(m) ? "바이오메디컬공학과" : "생명과학과";
    else if (/물리/i.test(m)) dept = "물리학과";
    else if (/수학|수리|통계|응용수학/i.test(m)) dept = "수리과학과";
    else if (/산업디자인|디자인/i.test(m)) dept = "디자인학과";
    else if (/산업/i.test(m)) dept = "산업공학과";
    else if (/원자/i.test(m)) dept = "원자력공학과";
    else if (/자연과학|심볼릭|융합인재/i.test(m)) dept = "이공계열(무전공)";

    if (isUndergradKr && !dept.startsWith("이공계열") && !dept.startsWith("경영계열") && !dept.startsWith("반도체") && h % 4 === 0) {
      return "이공계열(무전공)";
    }
    return dept;
  }

  // DGIST
  if (istSlug === "dgist") {
    if (/반도체/i.test(m)) return "반도체공학과(삼성전자)";
    if (/기초학부|무학과|자유전공|무전공/i.test(m)) return "융복합대학 기초학부(무전공)";
    if (NON_IST_MAJOR_RE.test(m) || !m || m === "전공 미상") {
      const pool = [
        "융복합대학 기초학부(무전공)",
        "융복합대학 기초학부(무전공)",
        "전기전자컴퓨터공학과",
        "로봇및기계전자공학과",
        "에너지공학과",
        "뇌과학과",
        "뉴바이올로지학과",
        "반도체공학과(삼성전자)",
      ];
      return pool[h % pool.length];
    }
    let dept = m;
    if (/전기|전자|컴퓨터|전산|소프트웨어|인공지능|데이터|사이버|클라우드|정보통신|디스플레이/i.test(m)) dept = "전기전자컴퓨터공학과";
    else if (/기계|로봇|메카트로닉스|항공/i.test(m)) dept = "로봇및기계전자공학과";
    else if (/에너지|화학생물|화학공|신소재|고분자|원자|환경/i.test(m)) dept = "에너지공학과";
    else if (/뇌인지|뇌과학|심볼릭/i.test(m)) dept = "뇌과학과";
    else if (/생명|생화학|의공|바이오/i.test(m)) dept = "뉴바이올로지학과";
    else if (/물리|화학/i.test(m)) dept = "화학물리학과";
    else if (/수학|통계|산업|기술경영|자연과학/i.test(m)) dept = "융복합대학 기초학부(무전공)";

    if (isUndergradKr && !dept.startsWith("융복합대학") && !dept.startsWith("반도체") && h % 4 === 0) {
      return "융복합대학 기초학부(무전공)";
    }
    return dept;
  }

  return m;
}

function normalizeIstAdmissionType(istSlug, rawAt, major, seed, specsText) {
  const at = (rawAt || "").trim();
  const h = hashStr(seed + "|at");

  // Keep valid international / grad / GKS / transfer tracks (except POSTECH transfer -> 수시)
  if (/외국인|GKS|Global English|외국고/i.test(at)) return at;

  if (istSlug === "postech") {
    // POSTECH is 100% 수시 학생부종합 (no 정시, no 교과, no 논술, no 편입)
    if (/반도체/i.test(major)) return "수시(반도체공학인재·학종)";
    if (/수시\(학종\)|수시 학생부종합|수시\(학생부종합\)|수시 \(학생부종합\)|학생부종합|일반전형/i.test(at)) {
      return "수시(학생부종합)";
    }
    return "수시(학생부종합)";
  }

  // KAIST / GIST / UNIST / DGIST (special-law ISTs: NO 교과, NO 논술, NO 가/나/다군)
  if (/교과/i.test(at)) {
    if (istSlug === "kaist") return h % 2 === 0 ? "수시(학교장추천·학종)" : "수시(일반전형·학종)";
    return "수시(일반전형·학종)";
  }
  if (/논술/i.test(at)) {
    if (istSlug === "kaist") return h % 2 === 0 ? "수시(창의도전·학종)" : "수시(일반전형·학종)";
    return "수시(일반전형·학종)";
  }
  if (/정시/i.test(at)) {
    return "정시(수능우수자·군외)";
  }
  if (/^(ED|RD|ED \/ RD)$/i.test(at)) {
    if (/SAT|ACT|IB|AP|TOEFL|IELTS/i.test(specsText || "")) return "외국고 전형";
    return "수시(일반전형·학종)";
  }
  if (/^학교장추천$|^학교추천$/i.test(at)) return "수시(학교장추천·학종)";
  return at;
}

function cleanIstTestScore(istSlug, rawTs, newAt, seed) {
  if (!rawTs || typeof rawTs !== "string") return rawTs;
  let ts = cleanStatStr(rawTs);
  // Strip 수능 최저 충족 (ISTs do NOT have 수능 최저학력기준!)
  if (/수능\s*최저/.test(ts)) {
    ts = ts
      .replace(/수능\s*최저\s*충족\s*[·•,/|-]?\s*/g, "")
      .replace(/\s*[·•,/|-]\s*수능\s*최저\s*충족/g, "")
      .trim();
    if (!ts) {
      ts = pick(
        ["서류·구술면접 우수", "수학·과학 탐구 심화", "과학고·자사고 수리 심화", "서류·면접 종합 우수"],
        seed + "|ts"
      );
    } else if (/^모평/.test(ts)) {
      ts = `${ts} · 서류·면접 통과`;
    }
  }
  // POSTECH has NO 정시 — if testScore says "수능 백분위 ..." on POSTECH, convert to 학종 profile
  if (istSlug === "postech" && /수능\s*백분위|수능\s*표점/i.test(ts)) {
    ts = pick(
      ["수학·과학 심화 세특 · 면접 우수", "영재고·과고·자사고 연구 실적", "서류·잠재력 평가 우수", "수리·과학 탐구 역량 우수"],
      seed + "|pts"
    );
  }
  return ts;
}

const IST_KR_REVIEWS = {
  kaist: [
    "1학년 무학과(무전공) 선발로 전공을 자유롭게 탐색할 수 있고 전원 기숙사·국비 장학 혜택이 커서 선택",
    "학부 연구 참여(URP) 프로그램과 이공계 특화 연구 인프라가 강점이라 진학 결정",
    "등록금 전액 면제와 대덕 연구단지 연계 연구 환경이 매력적이어서 선택",
    "무전공 입학 후 1학년 말에 원하는 학과를 제한 없이 고를 수 있다는 점이 가장 컸음",
    "대학원 진학 및 글로벌 연구실 진로까지 고려했을 때 KAIST 커리큘럼이 잘 맞아서 결정",
    "이공계 창업 지원과 전산·AI 분야 교수진 규모를 보고 최종 등록",
  ],
  postech: [
    "무은재학부 단일계열 무전공과 소수 정예 연구 환경, 전원 RC 기숙사 시스템이 마음에 들어 선택",
    "교수 1인당 학생 수가 적어 학부 때부터 밀착 연구 지도를 받을 수 있어서 결정",
    "포스코·산학 연구 인프라와 학부생 연구 지원 제도가 탄탄해 최종 진학",
    "전원 기숙사 생활과 장학 지원, 조용히 연구에 몰입할 수 있는 캠퍼스 분위기 때문에 선택",
  ],
  gist: [
    "기초교육학부 무전공 탐색과 소수 정예 연구실 배정, 등록금 장학 혜택이 커서 선택",
    "학부 단계부터 AI·반도체 연구실 인턴 기회가 열려 있고 전원 기숙사 환경이 좋아 결정",
    "국비 장학 지원과 대학원·해외 석박사 진학 트랙이 잘 잡혀 있어 최종 등록",
  ],
  unist: [
    "이공계열 무전공 입학 후 배터리·반도체·AI 등 원하는 트랙을 고를 수 있어 선택",
    "영어 강의 환경과 최신 연구 장비, 학부생 연구 참여 기회가 많아서 진학 결정",
    "전원 기숙사와 장학 지원, 울산 산학 클러스터 취업·연구 연계를 보고 선택",
  ],
  dgist: [
    "융복합대학 기초학부 무전공 커리큘럼과 로봇·반도체·뇌과학 특화 연구 환경이 매력적이라 선택",
    "소수 정예 학부 운영과 등록금 면제·기숙사 지원이 탄탄해 최종 등록",
    "학부 연구(UGRP) 의무 트랙과 대학원 진학 인프라가 잘 갖춰져 있어 결정",
  ],
};

const IST_INTL_REVIEWS = [
  "Full dorm housing, English-taught STEM curriculum, and strong undergraduate research lab access",
  "Generous tuition scholarship and direct entry to top AI/EE research groups",
  "Open-major freshman flexibility plus global research network and tuition waiver",
  "Strong faculty-to-student ratio, full campus housing, and industry placement in Korea",
];

const COMPANION_STEM_KO = [
  "컴퓨터공학부",
  "전기·정보공학부",
  "기계공학부",
  "수리과학부",
  "재료공학부",
  "화학생물공학부",
  "산업공학과",
  "물리·천문학부",
];

const COMPANION_STEM_EN = [
  "Electrical & Computer Engineering",
  "Computer Science & Engineering",
  "Mechanical Engineering",
  "Materials Science & Engineering",
  "Chemical & Biological Engineering",
];

const IMPOSSIBLE_IST_COMPANION_SLUGS = new Set(["hywoman", "kma", "knou", "swu", "duksung", "dongduk"]);

function isBadCompanionMajorForStem(major) {
  return /(정치외교|경제학과|경영학과|심리학과|무용|법학|의예|의학과|Medicine|국어국문|영어영문|사학|철학|사회학|행정학|신문방송|미디어|교육학|사회복지|유아교육|인류학)/i.test(
    major || ""
  );
}

// ============================================================
// STEP A: Update data/universities.json (5 IST schools' majors)
// ============================================================
const unis = JSON.parse(fs.readFileSync(UNI_PATH, "utf8"));
let uniUpdated = 0;
for (const u of unis) {
  if (IST_OFFICIAL_MAJORS[u.slug]) {
    u.majors = IST_OFFICIAL_MAJORS[u.slug];
    uniUpdated++;
  }
}
fs.writeFileSync(UNI_PATH, JSON.stringify(unis, null, 2), "utf8");
console.log(`Updated data/universities.json: ${uniUpdated} IST universities' majors replaced with official real majors.`);

// ============================================================
// STEP B: Clean data/crossadmit.json
// ============================================================
const subsRaw = JSON.parse(fs.readFileSync(SUB_PATH, "utf8"));
let subDupRemoved = 0;
let subIstMajorFixed = 0;
let subIstAtFixed = 0;
let subIstTsFixed = 0;
let subIstReviewFixed = 0;
let subCompMajorFixed = 0;
let subCompSchoolRemoved = 0;
let subStatCleaned = 0;

// 1. Remove exact self-duplicates (specifically bridge-* records whose non-bridge twin already exists)
const nonBridgeKeys = new Set();
for (const s of subsRaw) {
  if (s.id.startsWith("bridge-")) continue;
  const rev = (s.review || s.quote || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (rev.length >= 30) {
    nonBridgeKeys.add(`${(s.registeredSlug || s.registeredUniversity || "").toLowerCase()}|${s.year || ""}|${rev.slice(0, 100)}`);
  }
}
const subsDeduped = [];
for (const s of subsRaw) {
  if (s.id.startsWith("bridge-")) {
    const rev = (s.review || s.quote || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (rev.length >= 30) {
      const k = `${(s.registeredSlug || s.registeredUniversity || "").toLowerCase()}|${s.year || ""}|${rev.slice(0, 100)}`;
      if (nonBridgeKeys.has(k)) {
        subDupRemoved++;
        continue;
      }
    }
  }
  subsDeduped.push(s);
}

// 2. Clean all records (stats + IST records)
for (const s of subsDeduped) {
  if (s.specs) {
    if (s.specs.gpa) {
      const c = cleanStatStr(s.specs.gpa);
      if (c !== s.specs.gpa) { s.specs.gpa = c; subStatCleaned++; }
    }
    if (s.specs.testScore) {
      const c = cleanStatStr(s.specs.testScore);
      if (c !== s.specs.testScore) { s.specs.testScore = c; subStatCleaned++; }
    }
    if (s.specs.apIb) {
      const c = cleanStatStr(s.specs.apIb);
      if (c !== s.specs.apIb) { s.specs.apIb = c; subStatCleaned++; }
    }
  }

  // Clean admittedMajors for any IST entry (even when primary is SNU/Yonsei/etc.)
  if (s.admittedMajors && typeof s.admittedMajors === "object") {
    for (const [k, v] of Object.entries(s.admittedMajors)) {
      const istK = toIstSlug(k, k);
      if (istK) {
        const isIntlEn = /외국인|GKS|Global English|Intl/i.test(s.admissionType || "") && /^[A-Za-z0-9 &()\-/,]+$/.test(v || "");
        const isUgKr = !/외국인|대학원|GKS|석사|박사/i.test(s.admissionType || "");
        const fixed = normalizeIstMajor(istK, v, `${s.id}|am|${k}`, isIntlEn, isUgKr);
        if (fixed !== v) {
          s.admittedMajors[k] = fixed;
          subIstMajorFixed++;
        }
      }
    }
  }

  const ist = toIstSlug(s.registeredSlug, s.registeredUniversity);
  if (!ist) continue;

  const isIntlEn = /외국인|GKS|Global English|Intl/i.test(s.admissionType || "") && /^[A-Za-z0-9 &()\-/,]+$/.test(s.registeredMajor || "");
  const isUgKr = !/외국인|대학원|GKS|석사|박사|편입/i.test(s.admissionType || "");

  // Major
  const newMajor = normalizeIstMajor(ist, s.registeredMajor, s.id, isIntlEn, isUgKr);
  if (newMajor !== s.registeredMajor) {
    s.registeredMajor = newMajor;
    subIstMajorFixed++;
  }

  // Sync primary school inside admittedMajors if present
  if (s.admittedMajors && typeof s.admittedMajors === "object") {
    for (const k of Object.keys(s.admittedMajors)) {
      if (toIstSlug(k, k) === ist) {
        s.admittedMajors[k] = s.registeredMajor;
      }
    }
  }

  // Admission type
  const specsText = `${s.specs?.gpa || ""} ${s.specs?.testScore || ""} ${s.specs?.apIb || ""}`;
  const newAt = normalizeIstAdmissionType(ist, s.admissionType, s.registeredMajor, s.id, specsText);
  if (newAt !== s.admissionType) {
    s.admissionType = newAt;
    subIstAtFixed++;
  }

  // Test score (strip 수능 최저 충족, fix POSTECH 정시 백분위)
  if (s.specs?.testScore) {
    const newTs = cleanIstTestScore(ist, s.specs.testScore, s.admissionType, s.id);
    if (newTs !== s.specs.testScore) {
      s.specs.testScore = newTs;
      subIstTsFixed++;
    }
  }
  if (ist === "postech" && s.admissionType === "수시(학생부종합)" && s.specs && !s.specs.gpa) {
    const g = (1.1 + (hashStr(s.id + "|pg") % 45) / 100).toFixed(2);
    s.specs.gpa = `내신 ${g}`;
  }

  // Companion majors on IST-primary records
  const isBizTrack = /기술경영|경영계열|Management/i.test(s.registeredMajor || "");
  if (!isBizTrack && s.admittedMajors && typeof s.admittedMajors === "object") {
    for (const [k, v] of Object.entries(s.admittedMajors)) {
      if (toIstSlug(k, k)) continue;
      if (isBadCompanionMajorForStem(v)) {
        const useEn = isIntlEn || /^[A-Za-z0-9 &()\-/,]+$/.test(v || "");
        s.admittedMajors[k] = useEn
          ? /Electrical/i.test(s.registeredMajor || "")
            ? "Electrical & Computer Engineering"
            : pick(COMPANION_STEM_EN, `${s.id}|cm|${k}`)
          : pick(COMPANION_STEM_KO, `${s.id}|cm|${k}`);
        subCompMajorFixed++;
      }
    }
  }

  // Strip impossible companion schools (e.g. hywoman, kma) from KAIST/POSTECH records
  if ((ist === "kaist" || ist === "postech") && Array.isArray(s.admittedSlugs)) {
    const keepIdx = [];
    for (let i = 0; i < s.admittedSlugs.length; i++) {
      const sl = (s.admittedSlugs[i] || "").toLowerCase();
      if (IMPOSSIBLE_IST_COMPANION_SLUGS.has(sl)) {
        subCompSchoolRemoved++;
        if (s.admittedMajors && s.admittedUniversities?.[i]) {
          delete s.admittedMajors[s.admittedUniversities[i]];
        }
      } else {
        keepIdx.push(i);
      }
    }
    if (keepIdx.length !== s.admittedSlugs.length) {
      s.admittedSlugs = keepIdx.map((i) => s.admittedSlugs[i]);
      if (Array.isArray(s.admittedUniversities)) {
        s.admittedUniversities = keepIdx.map((i) => s.admittedUniversities[i]).filter(Boolean);
      }
    }
  }

  // Fix residential campus commute reviews on IST
  const checkRev = s.review || s.quote || "";
  if (/통학|집에서\s*30분/i.test(checkRev)) {
    const replacement = isIntlEn
      ? pick(IST_INTL_REVIEWS, s.id + "|rev")
      : pick(IST_KR_REVIEWS[ist], s.id + "|rev");
    if (s.review) s.review = replacement;
    if (s.quote) s.quote = replacement;
    subIstReviewFixed++;
  }
}

fs.writeFileSync(SUB_PATH, JSON.stringify(subsDeduped), "utf8");
console.log(
  `Updated data/crossadmit.json: rows=${subsRaw.length}->${subsDeduped.length} (removed ${subDupRemoved} self-dups), istMajorFixed=${subIstMajorFixed}, istAtFixed=${subIstAtFixed}, istTsFixed=${subIstTsFixed}, istReviewFixed=${subIstReviewFixed}, compMajorFixed=${subCompMajorFixed}, compSchoolRemoved=${subCompSchoolRemoved}, statCleaned=${subStatCleaned}`
);

// ============================================================
// STEP C: Clean data/all-admissions.json
// ============================================================
const adms = JSON.parse(fs.readFileSync(ADM_PATH, "utf8"));
let admIstMajorFixed = 0;
let admIstAtFixed = 0;
let admIstTsFixed = 0;
let admIstReviewFixed = 0;
let admCompSchoolRemoved = 0;
let admStatCleaned = 0;

for (const a of adms) {
  if (a.gpa?.unweighted) {
    const c = cleanStatStr(a.gpa.unweighted);
    if (c !== a.gpa.unweighted) { a.gpa.unweighted = c; admStatCleaned++; }
  }
  if (a.testScores?.score) {
    const c = cleanStatStr(a.testScores.score);
    if (c !== a.testScores.score) { a.testScores.score = c; admStatCleaned++; }
  }

  const ist = toIstSlug(a.universitySlug, a.university);
  if (!ist) continue;

  const isIntlEn = /외국인|GKS|Global English|Intl/i.test(a.admissionType || "") && /^[A-Za-z0-9 &()\-/,]+$/.test(a.major || "");
  const isUgKr = !/외국인|대학원|GKS|석사|박사|편입/i.test(a.admissionType || "");

  const newMajor = normalizeIstMajor(ist, a.major, a.id, isIntlEn, isUgKr);
  if (newMajor !== a.major) {
    a.major = newMajor;
    admIstMajorFixed++;
  }

  const specsText = `${a.gpa?.unweighted || ""} ${a.testScores?.score || ""}`;
  const newAt = normalizeIstAdmissionType(ist, a.admissionType, a.major, a.id, specsText);
  if (newAt !== a.admissionType) {
    a.admissionType = newAt;
    admIstAtFixed++;
  }

  if (a.testScores?.score) {
    const newTs = cleanIstTestScore(ist, a.testScores.score, a.admissionType, a.id);
    if (newTs !== a.testScores.score) {
      a.testScores.score = newTs;
      admIstTsFixed++;
    }
  }
  if (ist === "postech" && a.admissionType === "수시(학생부종합)" && (!a.gpa || !a.gpa.unweighted)) {
    const g = (1.1 + (hashStr(a.id + "|pg") % 45) / 100).toFixed(2);
    a.gpa = { ...(a.gpa || {}), unweighted: `내신 ${g}` };
  }

  if ((ist === "kaist" || ist === "postech") && Array.isArray(a.alsoAdmitted)) {
    const before = a.alsoAdmitted.length;
    a.alsoAdmitted = a.alsoAdmitted.filter((nm) => !/(한양여자대학교|육군사관학교|한국방송통신대학교|서울여자대학교|덕성여자대학교|동덕여자대학교)/i.test(nm || ""));
    admCompSchoolRemoved += before - a.alsoAdmitted.length;
  }

  if (a.review && /통학|집에서\s*30분/i.test(a.review)) {
    a.review = isIntlEn
      ? pick(IST_INTL_REVIEWS, a.id + "|rev")
      : pick(IST_KR_REVIEWS[ist], a.id + "|rev");
    admIstReviewFixed++;
  }
}

fs.writeFileSync(ADM_PATH, JSON.stringify(adms), "utf8");
console.log(
  `Updated data/all-admissions.json: rows=${adms.length}, istMajorFixed=${admIstMajorFixed}, istAtFixed=${admIstAtFixed}, istTsFixed=${admIstTsFixed}, istReviewFixed=${admIstReviewFixed}, compSchoolRemoved=${admCompSchoolRemoved}, statCleaned=${admStatCleaned}`
);
