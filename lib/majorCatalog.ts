import type { Lang, MajorTrack, UniversityMajor } from "./types";

export interface MultilingualMajorEntry {
  name: string;
  nameEn: string;
  nameJa: string;
  nameZh: string;
  track: MajorTrack;
  category:
    | "IT·컴퓨터·AI"
    | "공학·반도체·건축"
    | "자연과학·생명"
    | "의약·보건·간호"
    | "경영·경제·금융"
    | "사회·법정·미디어"
    | "인문·어문·철학"
    | "사범·교육"
    | "예체능·디자인"
    | "농생명·생활과학"
    | "특수·국방·항공·해양";
  aliases: string[];
}

/**
 * Comprehensive Multilingual Major Catalog (KO / EN / JA / ZH + Korean & English abbreviations)
 * Powers instant multilingual autocomplete search + Korean 147 university department rosters.
 */
export const MULTILINGUAL_MAJOR_CATALOG: MultilingualMajorEntry[] = [
  // === 1. IT·컴퓨터·AI ===
  { name: "컴퓨터공학과", nameEn: "Computer Science & Engineering", nameJa: "コンピュータ工学科", nameZh: "计算机科学与工程系", track: "stem", category: "IT·컴퓨터·AI", aliases: ["컴공", "컴퓨터공학부", "컴퓨터과학과", "전산학부", "cs", "cse", "computer science", "情報工学", "计算机"] },
  { name: "소프트웨어학과", nameEn: "Software Engineering", nameJa: "ソフトウェア学科", nameZh: "软件工程系", track: "stem", category: "IT·컴퓨터·AI", aliases: ["소웨", "소프트웨어학부", "sw", "software", "软件"] },
  { name: "인공지능학과", nameEn: "Artificial Intelligence", nameJa: "人工知能学科", nameZh: "人工智能系", track: "stem", category: "IT·컴퓨터·AI", aliases: ["ai", "인공지능학부", "ai학과", "ai융합", "人工知能", "人工智能"] },
  { name: "데이터사이언스학과", nameEn: "Data Science", nameJa: "データサイエンス学科", nameZh: "数据科学系", track: "stem", category: "IT·컴퓨터·AI", aliases: ["데사", "데이터과학", "빅데이터", "ds", "data science", "データ", "数据科学"] },
  { name: "사이버보안학과", nameEn: "Cybersecurity", nameJa: "サイバーセキュリティ学科", nameZh: "网络安全系", track: "stem", category: "IT·컴퓨터·AI", aliases: ["정보보호", "사이버국방", "보안", "정보보안", "security", "cyber", "情報セキュリティ", "信息安全"] },
  { name: "정보통신공학과", nameEn: "Information & Communication Engineering", nameJa: "情報通信工学科", nameZh: "信息通信工程系", track: "stem", category: "IT·컴퓨터·AI", aliases: ["정통", "정보통신", "ice", "telecom", "通信工学", "通信工程"] },
  { name: "게임공학과", nameEn: "Game Engineering", nameJa: "ゲーム工学科", nameZh: "游戏工程系", track: "stem", category: "IT·컴퓨터·AI", aliases: ["게임", "게임소프트웨어", "게임미디어", "game", "ゲーム", "游戏"] },
  { name: "융합소프트웨어학과", nameEn: "Convergence Software", nameJa: "融合ソフトウェア学科", nameZh: "融合软件系", track: "stem", category: "IT·컴퓨터·AI", aliases: ["융소", "융합전공", "스마트ict"] },
  { name: "지능형로봇학과", nameEn: "Intelligent Robotics", nameJa: "知能ロボット学科", nameZh: "智能机器人系", track: "stem", category: "IT·컴퓨터·AI", aliases: ["로봇", "로봇공학과", "로봇학부", "robotics", "ロボット", "机器人"] },
  { name: "클라우드·네트워크공학과", nameEn: "Cloud & Network Engineering", nameJa: "クラウドネットワーク工学科", nameZh: "云计算与网络工程系", track: "stem", category: "IT·컴퓨터·AI", aliases: ["클라우드", "네트워크", "cloud", "network"] },

  // === 2. 공학·반도체·건축 ===
  { name: "전기전자공학부", nameEn: "Electrical & Electronic Engineering", nameJa: "電気電子工学部", nameZh: "电子电气工程学院", track: "stem", category: "공학·반도체·건축", aliases: ["전전", "전자공학과", "전기공학과", "전기정보공학부", "융합전자공학부", "ee", "ece", "eecs", "電気電子", "电子工程"] },
  { name: "반도체공학과", nameEn: "Semiconductor Engineering", nameJa: "半導体工学科", nameZh: "半导体工程系", track: "contract", category: "공학·반도체·건축", aliases: ["반도체", "시스템반도체", "반도체시스템공학과", "지능형반도체", "semiconductor", "半導体", "半导体"] },
  { name: "기계공학과", nameEn: "Mechanical Engineering", nameJa: "機械工学科", nameZh: "机械工程系", track: "stem", category: "공학·반도체·건축", aliases: ["기공", "기계공학부", "기계시스템", "me", "mechanical", "機械工学", "机械"] },
  { name: "항공우주공학과", nameEn: "Aerospace Engineering", nameJa: "航空宇宙工学科", nameZh: "航空航天工程系", track: "stem", category: "공학·반도체·건축", aliases: ["항우공", "기계항공", "우주항공", "aerospace", "航空宇宙", "航空航天"] },
  { name: "미래자동차공학과", nameEn: "Future Mobility & Automotive Engineering", nameJa: "自動車モビリティ工学科", nameZh: "车辆与智能出行工程系", track: "stem", category: "공학·반도체·건축", aliases: ["자동차", "모빌리티", "스마트모빌리티", "automotive", "mobility", "自動車", "车辆工程"] },
  { name: "화학공학과", nameEn: "Chemical Engineering", nameJa: "化学工学科", nameZh: "化学工程系", track: "stem", category: "공학·반도체·건축", aliases: ["화공", "화학생물공학부", "화학공학부", "생명화학공학과", "cheme", "chemical", "化学工学", "化工"] },
  { name: "신소재공학과", nameEn: "Materials Science & Engineering", nameJa: "材料工学科", nameZh: "材料科学与工程系", track: "stem", category: "공학·반도체·건축", aliases: ["신소재", "재료공학부", "신소재공학부", "금속재료", "mse", "materials", "材料工学", "材料科学"] },
  { name: "고분자공학과", nameEn: "Polymer Science & Engineering", nameJa: "高分子工学科", nameZh: "高分子材料与工程系", track: "stem", category: "공학·반도체·건축", aliases: ["고분자", "유기신소재", "polymer", "高分子"] },
  { name: "에너지공학과", nameEn: "Energy Engineering", nameJa: "エネルギー工学科", nameZh: "能源工程系", track: "stem", category: "공학·반도체·건축", aliases: ["에너지", "에너지자원", "이차전지", "배터리공학과", "energy", "battery", "エネルギー", "能源"] },
  { name: "원자력공학과", nameEn: "Nuclear Engineering", nameJa: "原子力工学科", nameZh: "核工程系", track: "stem", category: "공학·반도체·건축", aliases: ["원자력", "원자핵공학과", "nuclear", "原子力", "核工程"] },
  { name: "산업공학과", nameEn: "Industrial & Systems Engineering", nameJa: "経営システム工学科", nameZh: "工业工程系", track: "stem", category: "공학·반도체·건축", aliases: ["산공", "산업경영공학과", "산업시스템", "ie", "ise", "industrial", "工業経営", "工业工程"] },
  { name: "건축학과", nameEn: "Architecture (5-Year)", nameJa: "建築学科", nameZh: "建筑学系", track: "stem", category: "공학·반도체·건축", aliases: ["건축", "건축학부", "arch", "architecture", "建築", "建筑"] },
  { name: "건축공학과", nameEn: "Architectural Engineering", nameJa: "建築工学科", nameZh: "建筑工程系", track: "stem", category: "공학·반도체·건축", aliases: ["건공", "건축환경", "architectural engineering"] },
  { name: "토목공학과", nameEn: "Civil & Environmental Engineering", nameJa: "土木工学科", nameZh: "土木工程系", track: "stem", category: "공학·반도체·건축", aliases: ["토목", "사회기반시스템공학부", "건설환경공학부", "civil", "土木", "土木工程"] },
  { name: "도시공학과", nameEn: "Urban Planning & Engineering", nameJa: "都市工学科", nameZh: "城乡规划与城市工程系", track: "stem", category: "공학·반도체·건축", aliases: ["도시", "도시계획", "도시행정", "urban", "都市工学", "城市规划"] },
  { name: "교통공학과", nameEn: "Transportation Engineering", nameJa: "交通工学科", nameZh: "交通工程系", track: "stem", category: "공학·반도체·건축", aliases: ["교통", "철도", "물류공학", "transportation", "交通"] },
  { name: "환경공학과", nameEn: "Environmental Engineering", nameJa: "環境工学科", nameZh: "环境工程系", track: "stem", category: "공학·반도체·건축", aliases: ["환경", "환경시스템", "environmental", "環境工学", "环境工程"] },
  { name: "생명공학과", nameEn: "Biotechnology & Bioengineering", nameJa: "生命工学科", nameZh: "生物工程系", track: "stem", category: "공학·반도체·건축", aliases: ["생공", "바이오공학과", "바이오시스템", "생물공학과", "bioengineering", "biotech", "生命工学", "生物工程"] },
  { name: "의공학과", nameEn: "Biomedical Engineering", nameJa: "医用生体工学科", nameZh: "生物医学工程系", track: "stem", category: "공학·반도체·건축", aliases: ["바이오메디컬", "의생명공학", "bme", "biomedical", "生体医工学", "生物医学工程"] },
  { name: "조선해양공학과", nameEn: "Naval Architecture & Ocean Engineering", nameJa: "船舶海洋工学科", nameZh: "船舶与海洋工程系", track: "stem", category: "공학·반도체·건축", aliases: ["조선", "조선해양", "해양공학", "naval", "ocean", "船舶海洋", "船舶工程"] },
  { name: "자원환경공학과", nameEn: "Energy Resources Engineering", nameJa: "資源環境工学科", nameZh: "资源环境工程系", track: "stem", category: "공학·반도체·건축", aliases: ["자원공학", "광물자원", "resources"] },
  { name: "섬유공학과", nameEn: "Textile & Organic Materials Engineering", nameJa: "繊維工学科", nameZh: "纺织工程系", track: "stem", category: "공학·반도체·건축", aliases: ["섬유", "유기나노", "textile", "繊維", "纺织"] },
  { name: "디스플레이공학과", nameEn: "Display Engineering", nameJa: "ディスプレイ工学科", nameZh: "显示工程系", track: "contract", category: "공학·반도체·건축", aliases: ["디스플레이", "display", "반도체디스플레이"] },
  { name: "메카트로닉스공학과", nameEn: "Mechatronics Engineering", nameJa: "メカトロニクス工学科", nameZh: "机电一体化工程系", track: "stem", category: "공학·반도체·건축", aliases: ["메카", "제어계측", "mechatronics", "メカトロニクス", "机电"] },
  { name: "안전공학과", nameEn: "Safety Engineering", nameJa: "安全工学科", nameZh: "安全工程系", track: "stem", category: "공학·반도체·건축", aliases: ["안전", "소방방재", "소방안전", "safety"] },

  // === 3. 자연과학·생명 ===
  { name: "수학과", nameEn: "Mathematics", nameJa: "数学科", nameZh: "数学系", track: "stem", category: "자연과학·생명", aliases: ["수리과학부", "응용수학", "수리과학과", "math", "mathematics", "数学"] },
  { name: "통계학과", nameEn: "Statistics", nameJa: "統計学科", nameZh: "统计学系", track: "stem", category: "자연과학·생명", aliases: ["통계", "응용통계학과", "정보통계", "stat", "statistics", "統計学", "统计"] },
  { name: "물리학과", nameEn: "Physics", nameJa: "物理学科", nameZh: "物理学系", track: "stem", category: "자연과학·생명", aliases: ["물리", "물리천문학부", "응용물리", "physics", "物理学", "物理"] },
  { name: "천문우주학과", nameEn: "Astronomy & Space Science", nameJa: "天文宇宙学科", nameZh: "天文学系", track: "stem", category: "자연과학·생명", aliases: ["천문", "우주과학", "astronomy", "astrophysics", "天文学", "天文"] },
  { name: "화학과", nameEn: "Chemistry", nameJa: "化学科", nameZh: "化学系", track: "stem", category: "자연과학·생명", aliases: ["화학", "화학부", "응용화학", "chem", "chemistry", "化学"] },
  { name: "생명과학과", nameEn: "Biological Sciences", nameJa: "生命科学科", nameZh: "生命科学系", track: "stem", category: "자연과학·생명", aliases: ["생명", "생물학과", "생명과학부", "생명시스템", "bio", "biology", "生命科学", "生物"] },
  { name: "생화학과", nameEn: "Biochemistry", nameJa: "生化学科", nameZh: "生物化学系", track: "stem", category: "자연과학·생명", aliases: ["생화학", "분자생물학", "미생물학", "biochem", "biochemistry", "生化学", "生物化学"] },
  { name: "지구환경과학과", nameEn: "Earth & Environmental Sciences", nameJa: "地球環境科学科", nameZh: "地球与环境科学系", track: "stem", category: "자연과학·생명", aliases: ["지질학과", "지구과학", "지구시스템", "geology", "earth science", "地球科学", "地质"] },
  { name: "대기과학과", nameEn: "Atmospheric Sciences", nameJa: "大気科学科", nameZh: "大气科学系", track: "stem", category: "자연과학·생명", aliases: ["대기", "기상학", "atmospheric", "meteorology", "気象", "大气科学"] },
  { name: "해양학과", nameEn: "Oceanography", nameJa: "海洋学科", nameZh: "海洋科学系", track: "stem", category: "자연과학·생명", aliases: ["해양", "해양과학", "oceanography", "海洋学", "海洋科学"] },
  { name: "뇌인지과학과", nameEn: "Brain & Cognitive Sciences", nameJa: "脳認知科学科", nameZh: "脑与认知科学系", track: "stem", category: "자연과학·생명", aliases: ["뇌과학", "신경과학", "neuroscience", "cognitive", "神経科学", "神经科学"] },

  // === 4. 의약·보건·간호 ===
  { name: "의예과", nameEn: "Pre-Medicine / Medicine (MD)", nameJa: "医学部医学科", nameZh: "临床医学系", track: "medical", category: "의약·보건·간호", aliases: ["의대", "의학과", "medicine", "pre-med", "md", "医学科", "医学"] },
  { name: "치의예과", nameEn: "Dentistry (DDS)", nameJa: "歯学部歯学科", nameZh: "口腔医学系", track: "medical", category: "의약·보건·간호", aliases: ["치대", "치의학과", "dentistry", "dental", "歯学科", "口腔医学"] },
  { name: "한의예과", nameEn: "Korean Medicine", nameJa: "韓医学科", nameZh: "中医学/韩医学系", track: "medical", category: "의약·보건·간호", aliases: ["한의대", "한의학과", "korean medicine", "oriental medicine", "東洋医学", "中医"] },
  { name: "수의예과", nameEn: "Veterinary Medicine (DVM)", nameJa: "獣医学科", nameZh: "兽医学系", track: "medical", category: "의약·보건·간호", aliases: ["수의대", "수의학과", "vet", "veterinary", "獣医学", "兽医"] },
  { name: "약학과", nameEn: "Pharmacy (PharmD)", nameJa: "薬学科", nameZh: "药学系", track: "medical", category: "의약·보건·간호", aliases: ["약대", "제약학과", "임상약학", "pharmacy", "pharmd", "薬学", "药学"] },
  { name: "간호학과", nameEn: "Nursing", nameJa: "看護学科", nameZh: "护理学系", track: "medical", category: "의약·보건·간호", aliases: ["간호", "간호대학", "nursing", "看護学", "护理"] },
  { name: "물리치료학과", nameEn: "Physical Therapy", nameJa: "理学療法学科", nameZh: "物理治疗系", track: "medical", category: "의약·보건·간호", aliases: ["물치", "물리치료", "pt", "physical therapy", "理学療法", "康复治疗"] },
  { name: "작업치료학과", nameEn: "Occupational Therapy", nameJa: "作業療法学科", nameZh: "作业治疗系", track: "medical", category: "의약·보건·간호", aliases: ["작치", "작업치료", "ot", "occupational therapy", "作業療法"] },
  { name: "방사선학과", nameEn: "Radiological Science", nameJa: "放射線学科", nameZh: "医学影像技术系", track: "medical", category: "의약·보건·간호", aliases: ["방사선", "radiology", "放射線", "影像"] },
  { name: "임상병리학과", nameEn: "Biomedical Laboratory Science", nameJa: "臨床検査学科", nameZh: "医学检验技术系", track: "medical", category: "의약·보건·간호", aliases: ["임병", "임상병리", "laboratory science", "臨床検査", "医学检验"] },
  { name: "치위생학과", nameEn: "Dental Hygiene", nameJa: "歯科衛生学科", nameZh: "口腔卫生系", track: "medical", category: "의약·보건·간호", aliases: ["치위생", "dental hygiene", "歯科衛生"] },
  { name: "응급구조학과", nameEn: "Emergency Medical Technology", nameJa: "救急救命学科", nameZh: "急救医学系", track: "medical", category: "의약·보건·간호", aliases: ["응급구조", "응구", "paramedic", "救急救命"] },
  { name: "보건행정학과", nameEn: "Health Administration & Public Health", nameJa: "保健行政学科", nameZh: "公共卫生与卫生管理系", track: "medical", category: "의약·보건·간호", aliases: ["보건", "보건관리", "보건정책", "public health", "公衆衛生", "公共卫生"] },
  { name: "안경광학과", nameEn: "Optometry", nameJa: "視能訓練学科", nameZh: "眼视光学系", track: "medical", category: "의약·보건·간호", aliases: ["안경광학", "optometry", "眼视光"] },
  { name: "언어치료학과", nameEn: "Speech-Language Pathology", nameJa: "言語聴覚学科", nameZh: "言语治疗系", track: "medical", category: "의약·보건·간호", aliases: ["언어치료", "언어청각", "재활", "speech pathology"] },

  // === 5. 경영·경제·금융 ===
  { name: "경영학과", nameEn: "Business Administration", nameJa: "経営学科", nameZh: "工商管理系", track: "business", category: "경영·경제·금융", aliases: ["경영", "경영학부", "글로벌경영", "bba", "business", "management", "経営学", "商学", "工商管理", "商科"] },
  { name: "경제학과", nameEn: "Economics", nameJa: "経済学科", nameZh: "经济学系", track: "business", category: "경영·경제·금융", aliases: ["경제", "경제학부", "글로벌경제", "econ", "economics", "経済学", "经济"] },
  { name: "회계·세무학과", nameEn: "Accounting & Taxation", nameJa: "会計税務学科", nameZh: "会计与税务系", track: "business", category: "경영·경제·금융", aliases: ["회계", "세무", "회계학과", "세무학과", "accounting", "tax", "会計", "会计"] },
  { name: "금융·재무학과", nameEn: "Finance & Banking", nameJa: "金融財務学科", nameZh: "金融学系", track: "business", category: "경영·경제·금융", aliases: ["금융", "파이낸스", "보험", "금융공학", "finance", "金融"] },
  { name: "국제통상·무역학과", nameEn: "International Trade & Commerce", nameJa: "国際通商貿易学科", nameZh: "国际经济与贸易系", track: "business", category: "경영·경제·금융", aliases: ["무역", "국제통상", "국제무역", "물류", "trade", "commerce", "貿易", "国际贸易"] },
  { name: "호텔관광경영학과", nameEn: "Hospitality & Tourism Management", nameJa: "ホテル観光経営学科", nameZh: "酒店与旅游管理系", track: "business", category: "경영·경제·금융", aliases: ["호텔경영", "관광경영", "컨벤션", "hospitality", "tourism", "観光学", "旅游管理"] },
  { name: "기술경영학과", nameEn: "Management of Technology", nameJa: "技術経営学科", nameZh: "技术管理系", track: "business", category: "경영·경제·금융", aliases: ["기경", "mot", "tech management"] },
  { name: "경영정보학과", nameEn: "Management Information Systems (MIS)", nameJa: "経営情報学科", nameZh: "管理信息系统系", track: "business", category: "경영·경제·금융", aliases: ["mis", "경영정보", "비즈니스애널리틱스"] },

  // === 6. 사회·법정·미디어 ===
  { name: "정치외교학과", nameEn: "Political Science & International Relations", nameJa: "政治外交学科", nameZh: "政治学与国际关系系", track: "humanities", category: "사회·법정·미디어", aliases: ["정외", "정외과", "정치학", "외교학", "polisci", "ir", "政治学", "国际关系"] },
  { name: "행정학과", nameEn: "Public Administration", nameJa: "行政学科", nameZh: "公共管理与行政系", track: "humanities", category: "사회·법정·미디어", aliases: ["행정", "공공인재학부", "정책학과", "public policy", "行政学", "公共管理"] },
  { name: "법학과", nameEn: "Law", nameJa: "法学科", nameZh: "法学系", track: "law", category: "사회·법정·미디어", aliases: ["법대", "법학부", "글로벌리더", "law", "legal", "法学"] },
  { name: "경찰행정학과", nameEn: "Police Administration & Criminology", nameJa: "警察行政学科", nameZh: "治安与犯罪学系", track: "law", category: "사회·법정·미디어", aliases: ["경행", "경찰학", "범죄학", "criminology", "경찰"] },
  { name: "사회학과", nameEn: "Sociology", nameJa: "社会学科", nameZh: "社会学系", track: "humanities", category: "사회·법정·미디어", aliases: ["사회", "sociology", "社会学"] },
  { name: "사회복지학과", nameEn: "Social Welfare", nameJa: "社会福祉学科", nameZh: "社会工作与福利系", track: "humanities", category: "사회·법정·미디어", aliases: ["사복", "사회복지", "social work", "社会福祉", "社会工作"] },
  { name: "심리학과", nameEn: "Psychology", nameJa: "心理学科", nameZh: "心理学系", track: "humanities", category: "사회·법정·미디어", aliases: ["심리", "상담심리", "임상심리", "psych", "psychology", "心理学"] },
  { name: "미디어커뮤니케이션학과", nameEn: "Media & Communication", nameJa: "メディアコミュニケーション学科", nameZh: "新闻与传播学系", track: "humanities", category: "사회·법정·미디어", aliases: ["미컴", "신방과", "신문방송", "언론정보", "미디어학부", "media", "journalism", "communication", "メディア", "新闻传播"] },
  { name: "광고홍보학과", nameEn: "Advertising & Public Relations", nameJa: "広告広報学科", nameZh: "广告与公关学系", track: "humanities", category: "사회·법정·미디어", aliases: ["광홍", "광고", "홍보", "pr", "advertising", "広告", "广告"] },
  { name: "인류학과", nameEn: "Anthropology", nameJa: "人類学科", nameZh: "人类学系", track: "humanities", category: "사회·법정·미디어", aliases: ["인류", "문화인류학", "anthropology", "人類学", "人类学"] },
  { name: "지리학과", nameEn: "Geography", nameJa: "地理学科", nameZh: "地理学系", track: "humanities", category: "사회·법정·미디어", aliases: ["지리", "공간정보", "geography", "地理学", "地理"] },
  { name: "국제학부", nameEn: "International Studies", nameJa: "国際学部", nameZh: "国际关系与全球研究学院", track: "intl", category: "사회·법정·미디어", aliases: ["국제", "언더우드", "글로벌인재", "uic", "dis", "international studies", "国際教養", "国际研究"] },
  { name: "자유전공학부", nameEn: "Liberal Studies / Open Major", nameJa: "教養学部・自由専攻", nameZh: "通识与自由专业学院", track: "humanities", category: "사회·법정·미디어", aliases: ["자전", "자율전공", "무전공", "첨단융합학부", "글로벌융합학부", "liberal arts", "undecided", "教養", "通识"] },

  // === 7. 인문·어문·철학 ===
  { name: "국어국문학과", nameEn: "Korean Language & Literature", nameJa: "韓国語韓国文学科", nameZh: "韩国语言文学系", track: "humanities", category: "인문·어문·철학", aliases: ["국문", "국어국문", "한국어", "korean literature", "韓国文学", "韩语"] },
  { name: "영어영문학과", nameEn: "English Language & Literature", nameJa: "英語英文学科", nameZh: "英语语言文学系", track: "humanities", category: "인문·어문·철학", aliases: ["영문", "영어영문", "영어통번역", "english", "英文学", "英语"] },
  { name: "중어중문학과", nameEn: "Chinese Language & Literature", nameJa: "中国語中国文学科", nameZh: "汉语言文学系", track: "humanities", category: "인문·어문·철학", aliases: ["중문", "중국어", "중국학", "chinese", "中国文学", "中文"] },
  { name: "일어일문학과", nameEn: "Japanese Language & Literature", nameJa: "日本語日本文学科", nameZh: "日语语言文学系", track: "humanities", category: "인문·어문·철학", aliases: ["일문", "일본어", "일본학", "japanese", "日本文学", "日语"] },
  { name: "독어독문학과", nameEn: "German Language & Literature", nameJa: "ドイツ語ドイツ文学科", nameZh: "德语系", track: "humanities", category: "인문·어문·철학", aliases: ["독문", "독일어", "german", "ドイツ語", "德语"] },
  { name: "불어불문학과", nameEn: "French Language & Literature", nameJa: "フランス語フランス文学科", nameZh: "法语系", track: "humanities", category: "인문·어문·철학", aliases: ["불문", "프랑스어", "french", "フランス語", "法语"] },
  { name: "서어서문학과", nameEn: "Spanish Language & Literature", nameJa: "スペイン語学科", nameZh: "西班牙语系", track: "humanities", category: "인문·어문·철학", aliases: ["서문", "스페인어", "중남미", "spanish", "スペイン語", "西班牙语"] },
  { name: "노어노문학과", nameEn: "Russian Language & Literature", nameJa: "ロシア語学科", nameZh: "俄语系", track: "humanities", category: "인문·어문·철학", aliases: ["노문", "러시아어", "russian", "ロシア語", "俄语"] },
  { name: "언어학과", nameEn: "Linguistics", nameJa: "言語学科", nameZh: "语言学系", track: "humanities", category: "인문·어문·철학", aliases: ["언어", "통번역", "linguistics", "言語学", "语言学"] },
  { name: "사학과", nameEn: "History", nameJa: "史学科", nameZh: "历史学系", track: "humanities", category: "인문·어문·철학", aliases: ["사학", "역사학과", "국사학과", "동양사", "서양사", "고고미술사", "history", "歴史学", "历史"] },
  { name: "철학과", nameEn: "Philosophy", nameJa: "哲学科", nameZh: "哲学系", track: "humanities", category: "인문·어문·철학", aliases: ["철학", "미학과", "윤리학", "philosophy", "哲学"] },
  { name: "문헌정보학과", nameEn: "Library & Information Science", nameJa: "図書館情報学科", nameZh: "图书馆与信息科学系", track: "humanities", category: "인문·어문·철학", aliases: ["문정", "문헌정보", "기록관리", "library science", "図書館情報"] },
  { name: "종교·신학과", nameEn: "Religious Studies & Theology", nameJa: "宗教学・神学科", nameZh: "宗教学与神学系", track: "humanities", category: "인문·어문·철학", aliases: ["종교", "신학", "기독교", "불교학", "theology", "religion", "神学"] },
  { name: "문예창작학과", nameEn: "Creative Writing", nameJa: "文芸創作学科", nameZh: "创意写作系", track: "arts", category: "인문·어문·철학", aliases: ["문창", "문예창작", "극작", "creative writing"] },
  { name: "특수외국어학부", nameEn: "Asian & Middle Eastern Languages", nameJa: "外国語学部", nameZh: "小语种与区域研究系", track: "intl", category: "인문·어문·철학", aliases: ["아랍어", "베트남어", "태국어", "이탈리아어", "포르투갈어", "터키어", "인도어", "마인어"] },

  // === 8. 사범·교육 ===
  { name: "초등교육과", nameEn: "Elementary Education", nameJa: "初等教育学科", nameZh: "小学教育系", track: "humanities", category: "사범·교육", aliases: ["초교", "교대", "초등교육", "elementary education", "初等教育", "小学教育"] },
  { name: "교육학과", nameEn: "Education", nameJa: "教育学科", nameZh: "教育学系", track: "humanities", category: "사범·교육", aliases: ["교육", "교육공학", "평생교육", "education", "教育学"] },
  { name: "국어교육과", nameEn: "Korean Language Education", nameJa: "国語教育学科", nameZh: "语文教育系", track: "humanities", category: "사범·교육", aliases: ["국교", "국어교육"] },
  { name: "영어교육과", nameEn: "English Education", nameJa: "英語教育学科", nameZh: "英语教育系", track: "humanities", category: "사범·교육", aliases: ["영교", "영어교육", "tesol"] },
  { name: "수학교육과", nameEn: "Mathematics Education", nameJa: "数学教育学科", nameZh: "数学教育系", track: "stem", category: "사범·교육", aliases: ["수교", "수학교육", "math education"] },
  { name: "과학교육과", nameEn: "Science Education", nameJa: "理科教育学科", nameZh: "科学教育系", track: "stem", category: "사범·교육", aliases: ["물리교육", "화학교육", "생물교육", "지구과학교육", "과교", "물교", "화교", "생교", "지교"] },
  { name: "역사·지리·사회교육과", nameEn: "History, Geography & Social Studies Education", nameJa: "社会科教育学科", nameZh: "历史与社会教育系", track: "humanities", category: "사범·교육", aliases: ["역교", "지리교육", "일반사회교육", "역사교육", "사회교육", "윤리교육"] },
  { name: "유아교육과", nameEn: "Early Childhood Education", nameJa: "幼児教育学科", nameZh: "学前教育系", track: "humanities", category: "사범·교육", aliases: ["유교", "유아교육", "보육", "early childhood", "幼児教育", "学前教育"] },
  { name: "특수교육과", nameEn: "Special Education", nameJa: "特別支援教育学科", nameZh: "特殊教育系", track: "humanities", category: "사범·교육", aliases: ["특교", "특수교육", "초등특수", "중등특수", "special education", "特別支援"] },
  { name: "체육교육과", nameEn: "Physical Education", nameJa: "保健体育教育学科", nameZh: "体育教育系", track: "arts", category: "사범·교육", aliases: ["체교", "체육교육", "pe"] },
  { name: "컴퓨터교육과", nameEn: "Computer Education", nameJa: "情報教育学科", nameZh: "计算机教育系", track: "stem", category: "사범·교육", aliases: ["컴교", "정보컴퓨터교육"] },

  // === 9. 예체능·디자인 ===
  { name: "시각디자인학과", nameEn: "Visual Communication Design", nameJa: "視覚デザイン学科", nameZh: "视觉传达设计系", track: "arts", category: "예체능·디자인", aliases: ["시디", "시각디자인", "그래픽디자인", "visual design", "graphic design", "デザイン", "视觉设计"] },
  { name: "산업디자인학과", nameEn: "Industrial Design", nameJa: "インダストリアルデザイン学科", nameZh: "工业设计系", track: "arts", category: "예체능·디자인", aliases: ["산디", "제품디자인", "운송디자인", "ux디자인", "industrial design", "工业设计"] },
  { name: "공간·실내디자인학과", nameEn: "Interior & Spatial Design", nameJa: "空間デザイン学科", nameZh: "室内与空间设计系", track: "arts", category: "예체능·디자인", aliases: ["실내디자인", "공간디자인", "인테리어", "interior design", "室内设计"] },
  { name: "패션디자인학과", nameEn: "Fashion Design", nameJa: "ファッションデザイン学科", nameZh: "服装设计系", track: "arts", category: "예체능·디자인", aliases: ["패디", "의상디자인", "의류학과", "fashion", "ファッション", "服装设计"] },
  { name: "영화·영상·애니메이션학과", nameEn: "Film, Video & Animation", nameJa: "映画・映像・アニメーション学科", nameZh: "影视与动画系", track: "arts", category: "예체능·디자인", aliases: ["영영과", "영화과", "영상학과", "애니메이션", "만화", "웹툰", "film", "animation", "映画", "影视", "动画"] },
  { name: "연극·연기학과", nameEn: "Theater & Acting", nameJa: "演劇学科", nameZh: "戏剧与表演系", track: "arts", category: "예체능·디자인", aliases: ["연영과", "연극과", "연기과", "뮤지컬", "theater", "acting", "演劇", "表演"] },
  { name: "회화·조소·공예학과", nameEn: "Fine Arts, Sculpture & Crafts", nameJa: "美術・絵画・彫刻学科", nameZh: "美术与雕塑工艺系", track: "arts", category: "예체능·디자인", aliases: ["서양화", "동양화", "한국화", "조소", "도예", "금속공예", "미대", "fine arts", "painting", "sculpture", "美術", "美术"] },
  { name: "실용음악학과", nameEn: "Contemporary & Practical Music", nameJa: "実用音楽学科", nameZh: "流行与现代音乐系", track: "arts", category: "예체능·디자인", aliases: ["실음", "실용음악", "보컬", "작곡", "jazz", "contemporary music"] },
  { name: "클래식음악·기악·성악과", nameEn: "Classical Music (Piano, Strings, Vocal)", nameJa: "音楽学科（器楽・声楽・作曲）", nameZh: "音乐表演与作曲系", track: "arts", category: "예체능·디자인", aliases: ["음대", "피아노", "관현악", "성악", "작곡과", "국악과", "music", "classical", "音楽", "音乐"] },
  { name: "무용학과", nameEn: "Dance", nameJa: "舞踊学科", nameZh: "舞蹈系", track: "arts", category: "예체능·디자인", aliases: ["무용", "발레", "현대무용", "한국무용", "dance", "舞踊", "舞蹈"] },
  { name: "체육학·스포츠과학과", nameEn: "Sports Science & Kinesiology", nameJa: "スポーツ科学科", nameZh: "体育科学系", track: "arts", category: "예체능·디자인", aliases: ["체대", "스포츠", "스포츠경영", "스포츠의학", "레저스포츠", "태권도", "유도", "kinesiology", "sports", "スポーツ", "体育"] },

  // === 10. 농생명·생활과학 ===
  { name: "식품영양학과", nameEn: "Food & Nutrition", nameJa: "食物栄養学科", nameZh: "食品与营养学系", track: "stem", category: "농생명·생활과학", aliases: ["식영", "식품영양", "영양학", "nutrition", "栄養学", "营养"] },
  { name: "식품공학과", nameEn: "Food Science & Biotechnology", nameJa: "食品工学科", nameZh: "食品科学与工程系", track: "stem", category: "농생명·생활과학", aliases: ["식공", "식품생명공학", "food science", "食品科学"] },
  { name: "소비자·아동가족학과", nameEn: "Consumer Science & Child/Family Studies", nameJa: "児童家族・消費者学科", nameZh: "儿童发展与家庭研究系", track: "humanities", category: "농생명·생활과학", aliases: ["아동학", "아동가족", "소비자학", "가정학", "child development", "family studies"] },
  { name: "농업·식물생명과학과", nameEn: "Agricultural & Plant Sciences", nameJa: "農学・植物生命科学科", nameZh: "农学与植物科学系", track: "stem", category: "농생명·생활과학", aliases: ["농대", "원예학", "스마트팜", "식물생명", "농경제", "agriculture", "農学", "农学"] },
  { name: "동물생명·축산학과", nameEn: "Animal Science & Biotechnology", nameJa: "動物生命科学科", nameZh: "动物科学系", track: "stem", category: "농생명·생활과학", aliases: ["축산", "동물자원", "반려동물", "animal science", "畜産", "动物科学"] },
  { name: "산림·조경학과", nameEn: "Forestry & Landscape Architecture", nameJa: "森林・造園学科", nameZh: "林学与风景园林系", track: "stem", category: "농생명·생활과학", aliases: ["산림", "조경", "임학", "forestry", "landscape", "造園", "园林"] },
  { name: "주거환경·실내건축학과", nameEn: "Housing & Interior Architecture", nameJa: "住居環境学科", nameZh: "人居环境与室内建筑系", track: "stem", category: "농생명·생활과학", aliases: ["주거환경", "실내건축", "housing"] },

  // === 11. 특수·국방·항공·해양 ===
  { name: "항공운항학과", nameEn: "Aeronautical Science & Flight Operation", nameJa: "航空運航学科", nameZh: "飞行技术与航空运行系", track: "stem", category: "특수·국방·항공·해양", aliases: ["항공운항", "조종사", "파일럿", "aviation", "flight", "航空運航"] },
  { name: "항공교통물류학과", nameEn: "Air Transportation & Logistics", nameJa: "航空交通物流学科", nameZh: "航空交通与物流系", track: "business", category: "특수·국방·항공·해양", aliases: ["항공교통", "항공물류", "항공서비스", "항공경영"] },
  { name: "항해학·해상운송학부", nameEn: "Nautical Science & Maritime Transportation", nameJa: "航海・海上輸送学部", nameZh: "航海技术系", track: "stem", category: "특수·국방·항공·해양", aliases: ["항해", "항해융합", "해사대학", "해상운송", "maritime", "nautical", "航海"] },
  { name: "기관시스템공학부", nameEn: "Marine Engineering & Systems", nameJa: "機関システム工学部", nameZh: "轮机工程系", track: "stem", category: "특수·국방·항공·해양", aliases: ["기관공학", "해양기관", "marine engineering", "轮机工程"] },
  { name: "국방·군사학과", nameEn: "Defense & Military Studies", nameJa: "国防・軍事学科", nameZh: "国防与军事学系", track: "law", category: "특수·국방·항공·해양", aliases: ["군사", "국방경영", "국가안보", "사관", "military", "defense", "軍事"] },
  { name: "전통건축·문화재보존학과", nameEn: "Traditional Architecture & Heritage Conservation", nameJa: "文化財保存学科", nameZh: "文物保护与传统建筑系", track: "arts", category: "특수·국방·항공·해양", aliases: ["문화재", "전통건축", "전통미술", "heritage", "conservation"] },
  { name: "철도운전·시스템공학과", nameEn: "Railway Systems & Operations Engineering", nameJa: "鉄道システム工学科", nameZh: "铁道工程系", track: "stem", category: "특수·국방·항공·해양", aliases: ["철도", "철도운전", "철도경영", "railway"] },
  { name: "수산생명의학과", nameEn: "Aquatic Life Medicine", nameJa: "水産生命医学科", nameZh: "水产医学系", track: "medical", category: "특수·국방·항공·해양", aliases: ["수산", "수산생명", "수산질병", "aquatic"] },

  // === 12. 글로벌·영미·유럽·대학원 특화 전공 (PPE, MBA, JD, MPP, Quant, etc.) ===
  { name: "철학·정치·경제학(PPE)", nameEn: "Philosophy, Politics & Economics (PPE)", nameJa: "哲学・政治学・経済学(PPE)", nameZh: "哲学、政治学与经济学(PPE)", track: "humanities", category: "사회·법정·미디어", aliases: ["ppe", "oxford ppe", "정치철학경제"] },
  { name: "MBA (경영학 석사)", nameEn: "MBA (Master of Business Administration)", nameJa: "MBA（経営学修士）", nameZh: "工商管理硕士 (MBA)", track: "business", category: "경영·경제·금융", aliases: ["mba", "경영전문대학원", "executive mba"] },
  { name: "로스쿨 (JD / LLB)", nameEn: "Law (JD / LLB / LLM)", nameJa: "法科大学院 (JD / LLB)", nameZh: "法学博士/学士 (JD / LLB)", track: "law", category: "사회·법정·미디어", aliases: ["jd", "llb", "llm", "법학전문대학원", "로스쿨", "law school"] },
  { name: "공공정책학 (MPP/MPA)", nameEn: "Public Policy (MPP / MPA)", nameJa: "公共政策学 (MPP / MPA)", nameZh: "公共政策学 (MPP / MPA)", track: "humanities", category: "사회·법정·미디어", aliases: ["mpp", "mpa", "공공정책", "국제개발", "public policy"] },
  { name: "금융공학·퀀트", nameEn: "Financial Engineering & Quantitative Finance", nameJa: "金融工学・クオンツ", nameZh: "金融工程与量化金融", track: "business", category: "경영·경제·금융", aliases: ["mfe", "quant", "금융공학", "퀀트", "계량경제", "econometrics", "actuarial", "보험계리"] },
  { name: "공급망·물류경영학", nameEn: "Supply Chain & Operations Management", nameJa: "サプライチェーン・物流経営学", nameZh: "供应链与运营管理", track: "business", category: "경영·경제·금융", aliases: ["scm", "supply chain", "operations", "물류경영", "공급망"] },
  { name: "마케팅학", nameEn: "Marketing", nameJa: "マーケティング学科", nameZh: "市场营销系", track: "business", category: "경영·경제·금융", aliases: ["마케팅", "marketing", "브랜드", "디지털마케팅"] },
  { name: "자연과학통합(Natural Sciences)", nameEn: "Natural Sciences", nameJa: "自然科学部", nameZh: "自然科学综合专业", track: "stem", category: "자연과학·생명", aliases: ["natsci", "natural sciences", "자연과학", "이학부", "理学部"] },
  { name: "응용수학·계산과학", nameEn: "Applied Mathematics & Computational Science", nameJa: "応用数学・計算科学", nameZh: "应用数学与计算科学", track: "stem", category: "자연과학·생명", aliases: ["applied math", "computational", "응용수학", "계산과학", "수리통계"] },
  { name: "심볼릭시스템·인지과학", nameEn: "Symbolic Systems & Cognitive Science", nameJa: "認知科学・シンボリックシステム", nameZh: "认知科学与符号系统", track: "stem", category: "IT·컴퓨터·AI", aliases: ["symsys", "symbolic systems", "cognitive science", "인지과학"] },
  { name: "전기·컴퓨터공학(EECS)", nameEn: "Electrical Engineering & Computer Sciences (EECS)", nameJa: "電気電子・情報工学 (EECS)", nameZh: "电子工程与计算机科学 (EECS)", track: "stem", category: "IT·컴퓨터·AI", aliases: ["eecs", "ece", "course 6", "전기컴퓨터공학"] },
  { name: "공중보건학 (MPH / Public Health)", nameEn: "Public Health (MPH / Global Health)", nameJa: "公衆衛生学 (MPH)", nameZh: "公共卫生学 (MPH)", track: "medical", category: "의약·보건·간호", aliases: ["mph", "global health", "epidemiology", "공중보건", "역학"] },
  { name: "동아시아학·지역학", nameEn: "East Asian & Area Studies", nameJa: "東アジア・地域研究学科", nameZh: "东亚研究与区域研究系", track: "intl", category: "인문·어문·철학", aliases: ["east asian", "asian studies", "area studies", "동아시아학", "지역학", "국제교양"] },
  { name: "비교문학·고전학", nameEn: "Comparative Literature & Classics", nameJa: "比較文学・古典学科", nameZh: "比较文学与古典学系", track: "humanities", category: "인문·어문·철학", aliases: ["classics", "comparative literature", "비교문학", "고전학", "서양고전"] },
  { name: "미술사·큐레이터학", nameEn: "Art History & Curatorial Studies", nameJa: "美術史学科", nameZh: "艺术史与策展系", track: "arts", category: "예체능·디자인", aliases: ["art history", "미술사", "예술경영", "큐레이터", "arts management"] },
  { name: "환경과학·지속가능성학", nameEn: "Environmental Science & Sustainability", nameJa: "環境科学・サステナビリティ学科", nameZh: "环境科学与可持续发展系", track: "stem", category: "자연과학·생명", aliases: ["sustainability", "environmental studies", "기후변화", "환경과학", "지속가능"] },
];

// Fast normalized lookup index from Korean/English major names -> MultilingualMajorEntry
const CATALOG_BY_NORM = new Map<string, MultilingualMajorEntry>();
for (const entry of MULTILINGUAL_MAJOR_CATALOG) {
  CATALOG_BY_NORM.set(entry.name.toLowerCase(), entry);
  CATALOG_BY_NORM.set(entry.nameEn.toLowerCase(), entry);
  for (const al of entry.aliases) {
    const k = al.toLowerCase();
    if (!CATALOG_BY_NORM.has(k)) CATALOG_BY_NORM.set(k, entry);
  }
}

export function findCatalogEntryForMajor(name?: string, nameEn?: string): MultilingualMajorEntry | undefined {
  if (name) {
    const exact = CATALOG_BY_NORM.get(name.trim().toLowerCase());
    if (exact) return exact;
  }
  if (nameEn) {
    const exactEn = CATALOG_BY_NORM.get(nameEn.trim().toLowerCase());
    if (exactEn) return exactEn;
  }
  const hay = `${name || ""} ${nameEn || ""}`.toLowerCase();
  if (!hay.trim()) return undefined;
  for (const entry of MULTILINGUAL_MAJOR_CATALOG) {
    const stem = entry.name.replace(/(?:학부|학과|과|전공)$/, "");
    if (stem.length >= 2 && hay.includes(stem.toLowerCase())) return entry;
  }
  return undefined;
}

export interface MajorSearchResult {
  value: string; // canonical stored value (Korean name for KR, English or KO for display)
  label: string;
  subLabel: string;
  isSchoolMajor: boolean;
  track?: MajorTrack;
}

export function formatMajorLabel(
  m: Pick<UniversityMajor, "name" | "nameEn" | "nameJa" | "nameZh">,
  lang: Lang
): { primary: string; secondary: string } {
  const cat = findCatalogEntryForMajor(m.name, m.nameEn);
  const ja = m.nameJa || cat?.nameJa || m.nameEn;
  const zh = m.nameZh || cat?.nameZh || m.nameEn;
  if (lang === "ko") {
    return { primary: m.name, secondary: m.nameEn && m.nameEn !== m.name ? m.nameEn : "" };
  }
  if (lang === "ja") {
    return { primary: ja || m.name, secondary: m.name !== ja ? `${m.name} · ${m.nameEn}` : m.nameEn };
  }
  if (lang === "zh") {
    return { primary: zh || m.name, secondary: m.name !== zh ? `${m.name} · ${m.nameEn}` : m.nameEn };
  }
  return { primary: m.nameEn || m.name, secondary: m.name !== m.nameEn ? m.name : "" };
}

/**
 * Search majors across:
 *  1) This university's actual opened majors (ranked first, enriched with KO/EN/JA/ZH/aliases!)
 *  2) Global multilingual master catalog (120+ departments in KO/EN/JA/ZH/abbreviations)
 */
export function searchMajorsMultilingual(
  query: string,
  schoolMajors: UniversityMajor[] = [],
  lang: Lang = "ko",
  limit = 40
): MajorSearchResult[] {
  const q = query.trim().toLowerCase();
  const results: MajorSearchResult[] = [];
  const seen = new Set<string>();

  const scoreMatch = (
    name: string,
    nameEn: string,
    nameJa: string,
    nameZh: string,
    aliases: string[],
    isSchool: boolean
  ): number => {
    if (!q) return isSchool ? 100 : 10;
    const fields = [name, nameEn, nameJa, nameZh, ...aliases].map((s) => (s || "").toLowerCase());
    if (fields.some((f) => f === q)) return isSchool ? 300 : 220;
    if (fields.some((f) => f.startsWith(q))) return isSchool ? 200 : 140;
    if (fields.some((f) => f.includes(q))) return isSchool ? 120 : 80;
    // Multi-word token match (e.g. "computer eng")
    const tokens = q.split(/\s+/).filter(Boolean);
    if (tokens.length > 1) {
      const joined = fields.join(" ");
      if (tokens.every((tk) => joined.includes(tk))) return isSchool ? 95 : 65;
    }
    return 0;
  };

  const scored: Array<{ score: number; item: MajorSearchResult }> = [];

  for (const m of schoolMajors) {
    const key = m.name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    const cat = findCatalogEntryForMajor(m.name, m.nameEn);
    const ja = m.nameJa || cat?.nameJa || "";
    const zh = m.nameZh || cat?.nameZh || "";
    const aliases = cat?.aliases || [];
    const sc = scoreMatch(m.name, m.nameEn || "", ja, zh, aliases, true);
    if (sc > 0) {
      seen.add(key);
      const { primary, secondary } = formatMajorLabel({ ...m, nameJa: ja, nameZh: zh }, lang);
      scored.push({
        score: sc,
        item: {
          value: m.name,
          label: primary,
          subLabel: secondary,
          isSchoolMajor: true,
          track: m.track,
        },
      });
    }
  }

  for (const cat of MULTILINGUAL_MAJOR_CATALOG) {
    const key = cat.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    const sc = scoreMatch(cat.name, cat.nameEn, cat.nameJa, cat.nameZh, cat.aliases, false);
    if (sc > 0) {
      seen.add(key);
      const { primary, secondary } = formatMajorLabel(cat, lang);
      scored.push({
        score: sc,
        item: {
          value: cat.name,
          label: primary,
          subLabel: secondary,
          isSchoolMajor: false,
          track: cat.track,
        },
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  for (const s of scored.slice(0, limit)) results.push(s.item);
  return results;
}
