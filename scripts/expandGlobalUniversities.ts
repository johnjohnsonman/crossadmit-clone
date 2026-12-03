import fs from "fs";
import path from "path";
import type { UniversityProfile, WorldRegion, UniversityMajor } from "../lib/types";

type SeedUni = [
  slug: string,
  ko: string,
  en: string,
  shortName: string,
  country: string,
  countryCode: string,
  region: WorldRegion,
  city: string,
  lat: number,
  lng: number,
  color: string,
  website: string,
  hasMedical: boolean,
  yieldRate: number
];

const GLOBAL_EXPANSION: SeedUni[] = [
  // ==================== 🇺🇸 UNITED STATES (+56) ====================
  ["vanderbilt", "밴더빌트 대학교", "Vanderbilt University", "Vanderbilt", "United States", "US", "US", "Nashville, TN", 36.1447, -86.8027, "#866D4B", "https://www.vanderbilt.edu", true, 54.0],
  ["washu", "워싱턴 대학교 세인트루이스", "Washington University in St. Louis", "WashU", "United States", "US", "US", "St. Louis, MO", 38.6488, -90.3108, "#A51417", "https://wustl.edu", true, 49.0],
  ["notre-dame", "노트르담 대학교", "University of Notre Dame", "Notre Dame", "United States", "US", "US", "Notre Dame, IN", 41.7056, -86.2353, "#0C2340", "https://www.nd.edu", false, 59.0],
  ["emory", "에모리 대학교", "Emory University", "Emory", "United States", "US", "US", "Atlanta, GA", 33.7925, -84.3240, "#012169", "https://www.emory.edu", true, 41.0],
  ["georgetown", "조지타운 대학교", "Georgetown University", "Georgetown", "United States", "US", "US", "Washington, DC", 38.9076, -77.0723, "#041E42", "https://www.georgetown.edu", true, 48.0],
  ["unc", "노스캐롤라이나 대학교 채플힐", "University of North Carolina at Chapel Hill", "UNC", "United States", "US", "US", "Chapel Hill, NC", 35.9049, -79.0469, "#4B9CD3", "https://www.unc.edu", true, 45.0],
  ["uci", "UC 어바인", "UC Irvine", "UCI", "United States", "US", "US", "Irvine, CA", 33.6405, -117.8443, "#0064A4", "https://uci.edu", true, 23.0],
  ["ucsb", "UC 산타바바라", "UC Santa Barbara", "UCSB", "United States", "US", "US", "Santa Barbara, CA", 34.4140, -119.8489, "#003660", "https://www.ucsb.edu", false, 18.0],
  ["uc-davis", "UC 데이비스", "UC Davis", "UC Davis", "United States", "US", "US", "Davis, CA", 38.5382, -121.7617, "#022851", "https://www.ucdavis.edu", true, 19.0],
  ["ucsc", "UC 산타크루즈", "UC Santa Cruz", "UCSC", "United States", "US", "US", "Santa Cruz, CA", 36.9916, -122.0583, "#003C6C", "https://www.ucsc.edu", false, 15.0],
  ["ufl", "플로리다 대학교", "University of Florida", "UF", "United States", "US", "US", "Gainesville, FL", 29.6436, -82.3549, "#0021A5", "https://www.ufl.edu", true, 46.0],
  ["uw-madison", "위스콘신 대학교 매디슨", "University of Wisconsin-Madison", "UW-Madison", "United States", "US", "US", "Madison, WI", 43.0766, -89.4125, "#C5050C", "https://www.wisc.edu", true, 30.0],
  ["ohio-state", "오하이오 주립대학교", "Ohio State University", "Ohio State", "United States", "US", "US", "Columbus, OH", 40.0067, -83.0305, "#BB0000", "https://www.osu.edu", true, 26.0],
  ["penn-state", "펜실베이니아 주립대학교", "Penn State University", "Penn State", "United States", "US", "US", "University Park, PA", 40.7982, -77.8599, "#041E42", "https://www.psu.edu", true, 24.0],
  ["umd", "메릴랜드 대학교 칼리지파크", "University of Maryland, College Park", "UMD", "United States", "US", "US", "College Park, MD", 38.9869, -76.9426, "#E21833", "https://umd.edu", false, 24.0],
  ["umn", "미네소타 대학교 트윈시티", "University of Minnesota Twin Cities", "UMN", "United States", "US", "US", "Minneapolis, MN", 44.9740, -93.2277, "#7A0019", "https://twin-cities.umn.edu", true, 23.0],
  ["vt", "버지니아 공과대학교", "Virginia Tech", "Virginia Tech", "United States", "US", "US", "Blacksburg, VA", 37.2284, -80.4234, "#630031", "https://www.vt.edu", true, 28.0],
  ["tufts", "터프츠 대학교", "Tufts University", "Tufts", "United States", "US", "US", "Medford, MA", 42.4075, -71.1190, "#3E8EDE", "https://www.tufts.edu", true, 51.0],
  ["boston-college", "보스턴 칼리지", "Boston College", "BC", "United States", "US", "US", "Chestnut Hill, MA", 42.3355, -71.1685, "#8A100B", "https://www.bc.edu", false, 36.0],
  ["northeastern", "노스이스턴 대학교", "Northeastern University", "Northeastern", "United States", "US", "US", "Boston, MA", 42.3398, -71.0892, "#C8102E", "https://www.northeastern.edu", false, 40.0],
  ["wake-forest", "웨이크 포레스트 대학교", "Wake Forest University", "Wake Forest", "United States", "US", "US", "Winston-Salem, NC", 36.1355, -80.2775, "#9E7E38", "https://www.wfu.edu", true, 39.0],
  ["case-western", "케이스 웨스턴 리저브 대학교", "Case Western Reserve University", "CWRU", "United States", "US", "US", "Cleveland, OH", 41.5043, -81.6084, "#0A304E", "https://case.edu", true, 21.0],
  ["rochester", "로체스터 대학교", "University of Rochester", "Rochester", "United States", "US", "US", "Rochester, NY", 43.1306, -77.6260, "#003B71", "https://www.rochester.edu", true, 22.0],
  ["lehigh", "리하이 대학교", "Lehigh University", "Lehigh", "United States", "US", "US", "Bethlehem, PA", 40.6068, -75.3783, "#502D0E", "https://www2.lehigh.edu", false, 29.0],
  ["rpi", "렌셀러 폴리테크닉 인스티튜트", "Rensselaer Polytechnic Institute", "RPI", "United States", "US", "US", "Troy, NY", 42.7298, -73.6789, "#D6001C", "https://www.rpi.edu", false, 18.0],
  ["william-mary", "윌리엄 앤 메리 대학교", "William & Mary", "W&M", "United States", "US", "US", "Williamsburg, VA", 37.2707, -76.7075, "#115740", "https://www.wm.edu", false, 30.0],
  ["tulane", "툴레인 대학교", "Tulane University", "Tulane", "United States", "US", "US", "New Orleans, LA", 29.9407, -90.1203, "#006747", "https://tulane.edu", true, 42.0],
  ["umiami", "마이애미 대학교", "University of Miami", "UMiami", "United States", "US", "US", "Coral Gables, FL", 25.7174, -80.2781, "#F47321", "https://welcome.miami.edu", true, 27.0],
  ["texas-am", "텍사스 A&M 대학교", "Texas A&M University", "Texas A&M", "United States", "US", "US", "College Station, TX", 30.6187, -96.3365, "#500000", "https://www.tamu.edu", true, 40.0],
  ["ncsu", "노스캐롤라이나 주립대학교", "North Carolina State University", "NC State", "United States", "US", "US", "Raleigh, NC", 35.7847, -78.6821, "#CC0000", "https://www.ncsu.edu", false, 33.0],
  ["rutgers", "럿거스 대학교", "Rutgers University-New Brunswick", "Rutgers", "United States", "US", "US", "New Brunswick, NJ", 40.5008, -74.4474, "#CC0033", "https://www.rutgers.edu", true, 25.0],
  ["stony-brook", "스토니브룩 대학교", "Stony Brook University", "Stony Brook", "United States", "US", "US", "Stony Brook, NY", 40.9126, -73.1234, "#990000", "https://www.stonybrook.edu", true, 22.0],
  ["umass-amherst", "매사추세츠 대학교 애머스트", "UMass Amherst", "UMass", "United States", "US", "US", "Amherst, MA", 42.3868, -72.5301, "#881C1C", "https://www.umass.edu", false, 19.0],
  ["pitt", "피츠버그 대학교", "University of Pittsburgh", "Pitt", "United States", "US", "US", "Pittsburgh, PA", 40.4444, -79.9608, "#003594", "https://www.pitt.edu", true, 21.0],
  ["indiana", "인디애나 대학교 블루밍턴", "Indiana University Bloomington", "IU", "United States", "US", "US", "Bloomington, IN", 39.1688, -86.5230, "#990000", "https://bloomington.iu.edu", false, 23.0],
  ["msu", "미시간 주립대학교", "Michigan State University", "MSU", "United States", "US", "US", "East Lansing, MI", 42.7018, -84.4822, "#18453B", "https://msu.edu", true, 24.0],
  ["asu", "애리조나 주립대학교", "Arizona State University", "ASU", "United States", "US", "US", "Tempe, AZ", 33.4242, -111.9281, "#8C1D40", "https://www.asu.edu", false, 29.0],
  ["cu-boulder", "콜로라도 대학교 볼더", "University of Colorado Boulder", "CU Boulder", "United States", "US", "US", "Boulder, CO", 40.0076, -105.2659, "#CFB87C", "https://www.colorado.edu", false, 22.0],
  ["gwu", "조지 워싱턴 대학교", "George Washington University", "GWU", "United States", "US", "US", "Washington, DC", 38.8997, -77.0486, "#033C5A", "https://www.gwu.edu", true, 22.0],
  ["syracuse", "시러큐스 대학교", "Syracuse University", "Syracuse", "United States", "US", "US", "Syracuse, NY", 43.0392, -76.1351, "#F76900", "https://www.syracuse.edu", false, 22.0],
  ["fordham", "포덤 대학교", "Fordham University", "Fordham", "United States", "US", "US", "New York, NY", 40.8620, -73.8857, "#900028", "https://www.fordham.edu", false, 16.0],
  ["babson", "밥슨 칼리지", "Babson College", "Babson", "United States", "US", "US", "Wellesley, MA", 42.2982, -71.2652, "#006644", "https://www.babson.edu", false, 44.0],
  ["ut-dallas", "텍사스 대학교 댈러스", "University of Texas at Dallas", "UTD", "United States", "US", "US", "Richardson, TX", 32.9857, -96.7501, "#E87500", "https://www.utdallas.edu", false, 31.0],
  ["williams", "윌리엄스 칼리지", "Williams College", "Williams", "United States", "US", "US", "Williamstown, MA", 42.7129, -73.2031, "#500082", "https://www.williams.edu", false, 46.0],
  ["amherst", "애머스트 칼리지", "Amherst College", "Amherst", "United States", "US", "US", "Amherst, MA", 42.3709, -72.5170, "#3F1F69", "https://www.amherst.edu", false, 42.0],
  ["swarthmore", "스와스모어 칼리지", "Swarthmore College", "Swarthmore", "United States", "US", "US", "Swarthmore, PA", 39.9052, -75.3541, "#7B1E2E", "https://www.swarthmore.edu", false, 41.0],
  ["pomona", "포모나 칼리지", "Pomona College", "Pomona", "United States", "US", "US", "Claremont, CA", 34.0977, -117.7126, "#0057B8", "https://www.pomona.edu", false, 47.0],
  ["wellesley", "웰즐리 칼리지", "Wellesley College", "Wellesley", "United States", "US", "US", "Wellesley, MA", 42.2936, -71.3059, "#002776", "https://www.wellesley.edu", false, 43.0],
  ["harvey-mudd", "하비 머드 칼리지", "Harvey Mudd College", "HMC", "United States", "US", "US", "Claremont, CA", 34.1061, -117.7103, "#FDB913", "https://www.hmc.edu", false, 39.0],
  ["bowdoin", "보든 칼리지", "Bowdoin College", "Bowdoin", "United States", "US", "US", "Brunswick, ME", 43.9080, -69.9639, "#111111", "https://www.bowdoin.edu", false, 53.0],
  ["cmc", "클레어몬트 맥케나 칼리지", "Claremont McKenna College", "CMC", "United States", "US", "US", "Claremont, CA", 34.1008, -117.7077, "#981E32", "https://www.cmc.edu", false, 46.0],
  ["middlebury", "미들베리 칼리지", "Middlebury College", "Middlebury", "United States", "US", "US", "Middlebury, VT", 44.0086, -73.1763, "#0D395F", "https://www.middlebury.edu", false, 41.0],
  ["risd", "로드아일랜드 스쿨 오브 디자인", "Rhode Island School of Design", "RISD", "United States", "US", "US", "Providence, RI", 41.8263, -71.4076, "#222222", "https://www.risd.edu", false, 52.0],
  ["parsons", "파슨스 디자인 스쿨", "Parsons School of Design", "Parsons", "United States", "US", "US", "New York, NY", 40.7353, -73.9945, "#E82E21", "https://www.newschool.edu/parsons", false, 35.0],
  ["juilliard", "줄리아드 스쿨", "The Juilliard School", "Juilliard", "United States", "US", "US", "New York, NY", 40.7738, -73.9828, "#1D3557", "https://www.juilliard.edu", false, 78.0],
  ["smu", "서던 메소디스트 대학교", "Southern Methodist University", "SMU", "United States", "US", "US", "Dallas, TX", 32.8412, -96.7845, "#CC0035", "https://www.smu.edu", false, 24.0],

  // ==================== 🇯🇵 JAPAN (+22) ====================
  ["nagoya", "나고야 대학교", "Nagoya University", "Nagoya", "Japan", "JP", "JP", "Nagoya", 35.1546, 136.9665, "#006437", "https://en.nagoya-u.ac.jp", true, 76.0],
  ["kyushu", "규슈 대학교", "Kyushu University", "Kyushu", "Japan", "JP", "JP", "Fukuoka", 33.5957, 130.2194, "#7B1E3D", "https://www.kyushu-u.ac.jp/en", true, 74.0],
  ["hokkaido", "홋카이도 대학교", "Hokkaido University", "Hokkaido", "Japan", "JP", "JP", "Sapporo", 43.0714, 141.3413, "#006837", "https://www.global.hokudai.ac.jp", true, 73.0],
  ["tsukuba", "쓰쿠바 대학교", "University of Tsukuba", "Tsukuba", "Japan", "JP", "JP", "Tsukuba", 36.1112, 140.1014, "#6600CC", "https://www.tsukuba.ac.jp/en", true, 70.0],
  ["kobe", "고베 대학교", "Kobe University", "Kobe", "Japan", "JP", "JP", "Kobe", 34.7267, 135.2356, "#A6192E", "https://www.kobe-u.ac.jp/en", true, 68.0],
  ["hiroshima", "히로시마 대학교", "Hiroshima University", "Hiroshima", "Japan", "JP", "JP", "Higashihiroshima", 34.4021, 132.7131, "#00693E", "https://www.hiroshima-u.ac.jp/en", true, 63.0],
  ["chiba", "지바 대학교", "Chiba University", "Chiba", "Japan", "JP", "JP", "Chiba", 35.6275, 140.1030, "#A31F34", "https://www.chiba-u.ac.jp/e", true, 62.0],
  ["ynu", "요코하마 국립대학교", "Yokohama National University", "YNU", "Japan", "JP", "JP", "Yokohama", 35.4733, 139.5913, "#003B71", "https://www.ynu.ac.jp/english", false, 64.0],
  ["tufs", "도쿄외국어대학교", "Tokyo University of Foreign Studies", "TUFS", "Japan", "JP", "JP", "Fuchu, Tokyo", 35.6736, 139.5202, "#006934", "https://www.tufs.ac.jp/english", false, 66.0],
  ["sophia", "상지대학교 (소피아대)", "Sophia University", "Sophia", "Japan", "JP", "JP", "Tokyo", 35.6836, 139.7316, "#7A0026", "https://www.sophia.ac.jp/eng", false, 58.0],
  ["meiji", "메이지 대학교", "Meiji University", "Meiji", "Japan", "JP", "JP", "Tokyo", 35.6975, 139.7616, "#4B1E78", "https://www.meiji.ac.jp/cip/english", false, 50.0],
  ["aoyama", "아오야마 가쿠인 대학교", "Aoyama Gakuin University", "AGU", "Japan", "JP", "JP", "Tokyo", 35.6606, 139.7101, "#006944", "https://www.aoyama.ac.jp/en", false, 47.0],
  ["rikkyo", "릿쿄 대학교", "Rikkyo University", "Rikkyo", "Japan", "JP", "JP", "Tokyo", 35.7302, 139.7031, "#5C2D91", "https://english.rikkyo.ac.jp", false, 48.0],
  ["chuo", "주오 대학교", "Chuo University", "Chuo", "Japan", "JP", "JP", "Tokyo", 35.6426, 139.4036, "#003A70", "https://www.chuo-u.ac.jp/english", false, 45.0],
  ["hosei", "호세이 대학교", "Hosei University", "Hosei", "Japan", "JP", "JP", "Tokyo", 35.6959, 139.7414, "#E65100", "https://www.hosei.ac.jp/english", false, 42.0],
  ["doshisha", "도시샤 대학교", "Doshisha University", "Doshisha", "Japan", "JP", "JP", "Kyoto", 35.0298, 135.7607, "#592A7A", "https://www.doshisha.ac.jp/en", false, 51.0],
  ["ritsumeikan", "리쓰메이칸 대학교", "Ritsumeikan University", "Ritsumeikan", "Japan", "JP", "JP", "Kyoto", 35.0325, 135.7242, "#990000", "https://en.ritsumei.ac.jp", false, 46.0],
  ["kwansei", "간세이 가쿠인 대학교", "Kwansei Gakuin University", "KGU", "Japan", "JP", "JP", "Nishinomiya", 34.7676, 135.3468, "#003875", "https://global.kwansei.ac.jp", false, 44.0],
  ["kansai", "간사이 대학교", "Kansai University", "Kansai", "Japan", "JP", "JP", "Suita, Osaka", 34.7736, 135.5112, "#002B5C", "https://www.kansai-u.ac.jp/English", false, 43.0],
  ["tus", "도쿄이과대학교", "Tokyo University of Science", "TUS", "Japan", "JP", "JP", "Tokyo", 35.6994, 139.7413, "#003E7E", "https://www.tus.ac.jp/en", false, 52.0],
  ["icu-jp", "국제기독교대학교 (ICU)", "International Christian University", "ICU", "Japan", "JP", "JP", "Mitaka, Tokyo", 35.6860, 139.5301, "#004B87", "https://www.icu.ac.jp/en", false, 56.0],
  ["apu", "리쓰메이칸 아시아태평양대 (APU)", "Ritsumeikan Asia Pacific University", "APU", "Japan", "JP", "JP", "Beppu, Oita", 33.3378, 131.4666, "#B71C1C", "https://en.apu.ac.jp", false, 49.0],

  // ==================== 🇨🇳 CHINA (+20) ====================
  ["ustc", "중국과학기술대학교", "University of Science and Technology of China", "USTC", "China", "CN", "CN", "Hefei", 31.8380, 117.2696, "#004B97", "https://en.ustc.edu.cn", false, 78.0],
  ["nanjing", "난징 대학교", "Nanjing University", "NJU", "China", "CN", "CN", "Nanjing", 32.0566, 118.7794, "#6A0DAD", "https://www.nju.edu.cn/en", true, 76.0],
  ["ruc", "중국인민대학교", "Renmin University of China", "RUC", "China", "CN", "CN", "Beijing", 39.9698, 116.3132, "#A6192E", "https://www.ruc.edu.cn/en", false, 74.0],
  ["wuhan", "우한 대학교", "Wuhan University", "WHU", "China", "CN", "CN", "Wuhan", 30.5363, 114.3643, "#005E3C", "https://en.whu.edu.cn", true, 71.0],
  ["sysu", "중산 대학교", "Sun Yat-sen University", "SYSU", "China", "CN", "CN", "Guangzhou", 23.0965, 113.2989, "#005826", "https://www.sysu.edu.cn/sysuen", true, 70.0],
  ["hit", "하얼빈 공업대학교", "Harbin Institute of Technology", "HIT", "China", "CN", "CN", "Harbin", 45.7432, 126.6326, "#003B7B", "https://en.hit.edu.cn", false, 73.0],
  ["xjtu", "시안 교통대학교", "Xi'an Jiaotong University", "XJTU", "China", "CN", "CN", "Xi'an", 34.2468, 108.9839, "#004A8F", "https://en.xjtu.edu.cn", true, 71.0],
  ["hust", "화중과학기술대학교", "Huazhong University of Science and Technology", "HUST", "China", "CN", "CN", "Wuhan", 30.5149, 114.4136, "#005BAC", "https://english.hust.edu.cn", true, 69.0],
  ["tongji", "퉁지 대학교", "Tongji University", "Tongji", "China", "CN", "CN", "Shanghai", 31.2830, 121.5015, "#004EA2", "https://en.tongji.edu.cn", true, 70.0],
  ["bnu", "베이징 사범대학교", "Beijing Normal University", "BNU", "China", "CN", "CN", "Beijing", 39.9619, 116.3662, "#004098", "https://english.bnu.edu.cn", false, 68.0],
  ["beihang", "베이항 대학교", "Beihang University", "Beihang", "China", "CN", "CN", "Beijing", 39.9817, 116.3473, "#005BAC", "https://ev.buaa.edu.cn", false, 71.0],
  ["nankai", "난카이 대학교", "Nankai University", "Nankai", "China", "CN", "CN", "Tianjin", 39.1042, 117.1715, "#6F2C91", "https://en.nankai.edu.cn", true, 68.0],
  ["tianjin", "톈진 대학교", "Tianjin University", "TJU", "China", "CN", "CN", "Tianjin", 39.1086, 117.1695, "#004E9E", "https://www.tju.edu.cn/english", false, 66.0],
  ["xiamen", "샤먼 대학교", "Xiamen University", "XMU", "China", "CN", "CN", "Xiamen", 24.4357, 118.0970, "#003B7B", "https://en.xmu.edu.cn", true, 65.0],
  ["sichuan", "쓰촨 대학교", "Sichuan University", "SCU", "China", "CN", "CN", "Chengdu", 30.6309, 104.0844, "#9E1B32", "https://en.scu.edu.cn", true, 64.0],
  ["shandong", "산둥 대학교", "Shandong University", "SDU", "China", "CN", "CN", "Jinan", 36.6758, 117.0604, "#9B1C2E", "https://www.en.sdu.edu.cn", true, 63.0],
  ["seu", "둥난 대학교", "Southeast University", "SEU", "China", "CN", "CN", "Nanjing", 32.0558, 118.7950, "#006940", "https://www.seu.edu.cn/english", true, 66.0],
  ["scut", "화남이공대학교", "South China University of Technology", "SCUT", "China", "CN", "CN", "Guangzhou", 23.1579, 113.3446, "#A6192E", "https://www.scut.edu.cn/en", true, 64.0],
  ["bit-cn", "베이징 이공대학교", "Beijing Institute of Technology", "BIT", "China", "CN", "CN", "Beijing", 39.9593, 116.3168, "#006837", "https://english.bit.edu.cn", false, 67.0],
  ["ecnu", "화동사범대학교", "East China Normal University", "ECNU", "China", "CN", "CN", "Shanghai", 31.2279, 121.4063, "#A6192E", "https://english.ecnu.edu.cn", false, 65.0],

  // ==================== 🇬🇧 UNITED KINGDOM (+14) ====================
  ["durham", "더럼 대학교", "Durham University", "Durham", "United Kingdom", "UK", "UK", "Durham", 54.7650, -1.5782, "#68246D", "https://www.durham.ac.uk", false, 52.0],
  ["st-andrews", "세인트앤드루스 대학교", "University of St Andrews", "St Andrews", "United Kingdom", "UK", "UK", "St Andrews", 56.3417, -2.7943, "#00539B", "https://www.st-andrews.ac.uk", true, 54.0],
  ["glasgow", "글래스고 대학교", "University of Glasgow", "Glasgow", "United Kingdom", "UK", "UK", "Glasgow", 55.8721, -4.2882, "#003865", "https://www.gla.ac.uk", true, 46.0],
  ["birmingham", "버밍엄 대학교", "University of Birmingham", "Birmingham", "United Kingdom", "UK", "UK", "Birmingham", 52.4508, -1.9305, "#605270", "https://www.birmingham.ac.uk", true, 43.0],
  ["leeds", "리즈 대학교", "University of Leeds", "Leeds", "United Kingdom", "UK", "UK", "Leeds", 53.8067, -1.5550, "#00694E", "https://www.leeds.ac.uk", true, 44.0],
  ["sheffield", "셰필드 대학교", "University of Sheffield", "Sheffield", "United Kingdom", "UK", "UK", "Sheffield", 53.3811, -1.4885, "#440099", "https://www.sheffield.ac.uk", true, 41.0],
  ["nottingham", "노팅엄 대학교", "University of Nottingham", "Nottingham", "United Kingdom", "UK", "UK", "Nottingham", 52.9388, -1.1966, "#10263B", "https://www.nottingham.ac.uk", true, 42.0],
  ["southampton", "사우샘프턴 대학교", "University of Southampton", "Southampton", "United Kingdom", "UK", "UK", "Southampton", 50.9346, -1.3960, "#005C84", "https://www.southampton.ac.uk", true, 40.0],
  ["york-uk", "요크 대학교", "University of York", "York", "United Kingdom", "UK", "UK", "York", 53.9461, -1.0518, "#25303B", "https://www.york.ac.uk", true, 39.0],
  ["exeter", "엑서터 대학교", "University of Exeter", "Exeter", "United Kingdom", "UK", "UK", "Exeter", 50.7371, -3.5351, "#003C3C", "https://www.exeter.ac.uk", true, 41.0],
  ["bath", "바스 대학교", "University of Bath", "Bath", "United Kingdom", "UK", "UK", "Bath", 51.3782, -2.3264, "#004489", "https://www.bath.ac.uk", false, 47.0],
  ["qmul", "퀸 메리 런던 대학교", "Queen Mary University of London", "QMUL", "United Kingdom", "UK", "UK", "London", 51.5241, -0.0404, "#0D3273", "https://www.qmul.ac.uk", true, 40.0],
  ["lancaster", "랭커스터 대학교", "Lancaster University", "Lancaster", "United Kingdom", "UK", "UK", "Lancaster", 54.0104, -2.7877, "#B5121B", "https://www.lancaster.ac.uk", true, 39.0],
  ["cardiff", "카디프 대학교", "Cardiff University", "Cardiff", "United Kingdom", "UK", "UK", "Cardiff", 51.4879, -3.1791, "#D3374A", "https://www.cardiff.ac.uk", true, 38.0],

  // ==================== 🇪🇺 CONTINENTAL EUROPE (+51) ====================
  // Germany
  ["lmu-munich", "뮌헨 대학교 (LMU)", "LMU Munich", "LMU Munich", "Germany", "DE", "EU", "Munich", 48.1508, 11.5802, "#00883A", "https://www.lmu.de/en", true, 66.0],
  ["heidelberg", "하이델베르크 대학교", "Heidelberg University", "Heidelberg", "Germany", "DE", "EU", "Heidelberg", 49.4104, 8.7064, "#990000", "https://www.uni-heidelberg.de/en", true, 65.0],
  ["humboldt-berlin", "훔볼트 대학교 베를린", "Humboldt University of Berlin", "HU Berlin", "Germany", "DE", "EU", "Berlin", 52.5186, 13.3933, "#00376C", "https://www.hu-berlin.de/en", true, 62.0],
  ["rwth-aachen", "아헨 공과대학교 (RWTH)", "RWTH Aachen University", "RWTH Aachen", "Germany", "DE", "EU", "Aachen", 50.7785, 6.0604, "#00549F", "https://www.rwth-aachen.de", true, 67.0],
  ["kit", "카를스루에 공과대학교 (KIT)", "Karlsruhe Institute of Technology", "KIT", "Germany", "DE", "EU", "Karlsruhe", 49.0119, 8.4170, "#009682", "https://www.kit.edu/english", false, 64.0],
  ["tu-berlin", "베를린 공과대학교", "Technical University of Berlin", "TU Berlin", "Germany", "DE", "EU", "Berlin", 52.5125, 13.3269, "#C50E1F", "https://www.tu.berlin/en", false, 60.0],
  ["fu-berlin", "베를린 자유대학교", "Free University of Berlin", "FU Berlin", "Germany", "DE", "EU", "Berlin", 52.4530, 13.2906, "#003366", "https://www.fu-berlin.de/en", true, 59.0],
  ["freiburg", "프라이부르크 대학교", "University of Freiburg", "Freiburg", "Germany", "DE", "EU", "Freiburg", 47.9942, 7.8467, "#004A99", "https://uni-freiburg.de/en", true, 57.0],
  ["bonn", "본 대학교", "University of Bonn", "Bonn", "Germany", "DE", "EU", "Bonn", 50.7339, 7.1023, "#004E9F", "https://www.uni-bonn.de/en", true, 58.0],
  ["mannheim", "만하임 대학교", "University of Mannheim", "Mannheim", "Germany", "DE", "EU", "Mannheim", 49.4832, 8.4631, "#003056", "https://www.uni-mannheim.de/en", false, 61.0],
  // France
  ["sorbonne", "소르본 대학교", "Sorbonne University", "Sorbonne", "France", "FR", "EU", "Paris", 48.8486, 2.3435, "#1E2D5A", "https://www.sorbonne-universite.fr/en", true, 64.0],
  ["sciences-po", "시앙스포 (파리정치대학)", "Sciences Po", "Sciences Po", "France", "FR", "EU", "Paris", 48.8540, 2.3284, "#E6142D", "https://www.sciencespo.fr/en", false, 71.0],
  ["polytechnique", "에콜 폴리테크니크 (IP Paris)", "Institut Polytechnique de Paris", "IP Paris", "France", "FR", "EU", "Palaiseau", 48.7145, 2.2113, "#003E5C", "https://www.ip-paris.fr/en", false, 76.0],
  ["hec-paris", "HEC 파리", "HEC Paris", "HEC Paris", "France", "FR", "EU", "Jouy-en-Josas", 48.7586, 2.1670, "#003A70", "https://www.hec.edu/en", false, 78.0],
  ["paris-saclay", "파리-사클레 대학교", "Université Paris-Saclay", "Paris-Saclay", "France", "FR", "EU", "Gif-sur-Yvette", 48.7096, 2.1710, "#63003C", "https://www.universite-paris-saclay.fr/en", true, 65.0],
  ["insead", "인시아드 (INSEAD)", "INSEAD", "INSEAD", "France", "FR", "EU", "Fontainebleau", 48.4063, 2.6844, "#00664F", "https://www.insead.edu", false, 75.0],
  ["essec", "ESSEC 경영대학원", "ESSEC Business School", "ESSEC", "France", "FR", "EU", "Cergy", 49.0332, 2.0785, "#006699", "https://www.essec.edu/en", false, 66.0],
  // Netherlands
  ["uva-nl", "암스테르담 대학교", "University of Amsterdam", "UvA", "Netherlands", "NL", "EU", "Amsterdam", 52.3558, 4.9557, "#BC0031", "https://www.uva.nl/en", true, 63.0],
  ["tu-delft", "델프트 공과대학교", "Delft University of Technology", "TU Delft", "Netherlands", "NL", "EU", "Delft", 52.0020, 4.3702, "#00A6D6", "https://www.tudelft.nl/en", false, 70.0],
  ["utrecht", "위트레흐트 대학교", "Utrecht University", "Utrecht", "Netherlands", "NL", "EU", "Utrecht", 52.0856, 5.1743, "#FFCD00", "https://www.uu.nl/en", true, 60.0],
  ["leiden", "레이던 대학교", "Leiden University", "Leiden", "Netherlands", "NL", "EU", "Leiden", 52.1573, 4.4852, "#001158", "https://www.universiteitleiden.nl/en", true, 61.0],
  ["erasmus", "에라스뮈스 대학교 로테르담", "Erasmus University Rotterdam", "Erasmus", "Netherlands", "NL", "EU", "Rotterdam", 51.9175, 4.5262, "#0C2340", "https://www.eur.nl/en", true, 62.0],
  ["tu-eindhoven", "에인트호번 공과대학교", "Eindhoven University of Technology", "TU/e", "Netherlands", "NL", "EU", "Eindhoven", 51.4486, 5.4907, "#C81919", "https://www.tue.nl/en", false, 61.0],
  ["groningen", "흐로닝언 대학교", "University of Groningen", "Groningen", "Netherlands", "NL", "EU", "Groningen", 53.2194, 6.5629, "#CC0000", "https://www.rug.nl", true, 56.0],
  // Switzerland
  ["uzh", "취리히 대학교", "University of Zurich", "UZH", "Switzerland", "CH", "EU", "Zurich", 47.3744, 8.5509, "#0028A5", "https://www.uzh.ch/en.html", true, 67.0],
  ["unige", "제네바 대학교", "University of Geneva", "UNIGE", "Switzerland", "CH", "EU", "Geneva", 46.1986, 6.1440, "#CF0063", "https://www.unige.ch/en", true, 63.0],
  ["unibas", "바젤 대학교", "University of Basel", "Basel", "Switzerland", "CH", "EU", "Basel", 47.5582, 7.5836, "#A5D7D2", "https://www.unibas.ch/en.html", true, 60.0],
  // Italy
  ["polimi", "밀라노 공과대학교", "Politecnico di Milano", "PoliMi", "Italy", "IT", "EU", "Milan", 45.4781, 9.2273, "#0A2C5E", "https://www.polimi.it/en", false, 68.0],
  ["bocconi", "보코니 대학교", "Bocconi University", "Bocconi", "Italy", "IT", "EU", "Milan", 45.4494, 9.1904, "#003B71", "https://www.unibocconi.eu", false, 72.0],
  ["bologna", "볼로냐 대학교", "University of Bologna", "Bologna", "Italy", "IT", "EU", "Bologna", 44.4968, 11.3526, "#BB2E29", "https://www.unibo.it/en", true, 62.0],
  ["sapienza", "로마 라 사피엔차 대학교", "Sapienza University of Rome", "Sapienza", "Italy", "IT", "EU", "Rome", 41.9038, 12.5150, "#822433", "https://www.uniroma1.it/en", true, 61.0],
  ["padua", "파도바 대학교", "University of Padua", "Padua", "Italy", "IT", "EU", "Padua", 45.4068, 11.8775, "#9B0014", "https://www.unipd.it/en", true, 57.0],
  ["polito", "토리노 공과대학교", "Politecnico di Torino", "PoliTo", "Italy", "IT", "EU", "Turin", 45.0626, 7.6624, "#003576", "https://www.polito.it/en", false, 59.0],
  // Spain
  ["ub-spain", "바르셀로나 대학교", "University of Barcelona", "UB", "Spain", "ES", "EU", "Barcelona", 41.3866, 2.1636, "#0071BC", "https://web.ub.edu/en", true, 60.0],
  ["uam-spain", "마드리드 자치대학교", "Autonomous University of Madrid", "UAM", "Spain", "ES", "EU", "Madrid", 40.5450, -3.6946, "#008249", "https://www.uam.es", true, 58.0],
  ["ie-university", "IE 대학교", "IE University", "IE", "Spain", "ES", "EU", "Madrid", 40.4770, -3.6887, "#000066", "https://www.ie.edu", false, 63.0],
  ["ucm-spain", "마드리드 콤플루텐세 대학교", "Complutense University of Madrid", "UCM", "Spain", "ES", "EU", "Madrid", 40.4491, -3.7267, "#B71234", "https://www.ucm.es/english", true, 57.0],
  ["upf", "폼페우 파브라 대학교", "Universitat Pompeu Fabra", "UPF", "Spain", "ES", "EU", "Barcelona", 41.3897, 2.1904, "#C8102E", "https://www.upf.edu/en", false, 61.0],
  // Nordics
  ["kth", "KTH 왕립공과대학교", "KTH Royal Institute of Technology", "KTH", "Sweden", "SE", "EU", "Stockholm", 59.3498, 18.0707, "#1954A6", "https://www.kth.se/en", false, 68.0],
  ["uppsala", "웁살라 대학교", "Uppsala University", "Uppsala", "Sweden", "SE", "EU", "Uppsala", 59.8575, 17.6295, "#990000", "https://www.uu.se/en", true, 64.0],
  ["lund", "룬드 대학교", "Lund University", "Lund", "Sweden", "SE", "EU", "Lund", 55.7119, 13.2035, "#8C592B", "https://www.lunduniversity.lu.se", true, 65.0],
  ["copenhagen", "코펜하겐 대학교", "University of Copenhagen", "UCPH", "Denmark", "DK", "EU", "Copenhagen", 55.6805, 12.5723, "#901A1E", "https://www.ku.dk/english", true, 67.0],
  ["dtu", "덴마크 공과대학교 (DTU)", "Technical University of Denmark", "DTU", "Denmark", "DK", "EU", "Kongens Lyngby", 55.7856, 12.5214, "#990000", "https://www.dtu.dk/english", false, 64.0],
  ["helsinki", "헬싱키 대학교", "University of Helsinki", "Helsinki", "Finland", "FI", "EU", "Helsinki", 60.1695, 24.9499, "#003262", "https://www.helsinki.fi/en", true, 65.0],
  ["aalto", "알토 대학교", "Aalto University", "Aalto", "Finland", "FI", "EU", "Espoo", 60.1865, 24.8283, "#005EB8", "https://www.aalto.fi/en", false, 63.0],
  ["oslo", "오슬로 대학교", "University of Oslo", "UiO", "Norway", "NO", "EU", "Oslo", 59.9399, 10.7219, "#B60000", "https://www.uio.no/english", true, 64.0],
  // Belgium, Ireland, Austria, Poland, Czechia, Portugal
  ["ku-leuven", "루벤 가톨릭 대학교 (KU Leuven)", "KU Leuven", "KU Leuven", "Belgium", "BE", "EU", "Leuven", 50.8779, 4.7003, "#1D8DB0", "https://www.kuleuven.be/english", true, 67.0],
  ["ghent", "겐트 대학교", "Ghent University", "Ghent", "Belgium", "BE", "EU", "Ghent", 51.0468, 3.7276, "#1E64C8", "https://www.ugent.be/en", true, 61.0],
  ["tcd", "트리니티 칼리지 더블린", "Trinity College Dublin", "TCD", "Ireland", "IE", "EU", "Dublin", 53.3438, -6.2546, "#0569B9", "https://www.tcd.ie", true, 65.0],
  ["ucd", "더블린 대학교 (UCD)", "University College Dublin", "UCD", "Ireland", "IE", "EU", "Dublin", 53.3066, -6.2211, "#007DC5", "https://www.ucd.ie", true, 58.0],
  ["vienna", "빈 대학교", "University of Vienna", "Vienna", "Austria", "AT", "EU", "Vienna", 48.2132, 16.3601, "#0063A6", "https://www.univie.ac.at/en", false, 62.0],
  ["tu-wien", "빈 공과대학교", "TU Wien", "TU Wien", "Austria", "AT", "EU", "Vienna", 48.1987, 16.3699, "#006699", "https://www.tuwien.at/en", false, 59.0],
  ["warsaw", "바르샤바 대학교", "University of Warsaw", "Warsaw", "Poland", "PL", "EU", "Warsaw", 52.2403, 21.0186, "#003B71", "https://en.uw.edu.pl", false, 57.0],
  ["charles-prague", "카렐 대학교 (프라하)", "Charles University", "Charles", "Czechia", "CZ", "EU", "Prague", 50.0865, 14.4237, "#A40024", "https://cuni.cz/UKEN-1.html", true, 60.0],
  ["ulisboa", "리스본 대학교", "University of Lisbon", "ULisboa", "Portugal", "PT", "EU", "Lisbon", 38.7527, -9.1583, "#004F9F", "https://www.ulisboa.pt/en", true, 56.0],

  // ==================== 🇮🇳 INDIA (+24) ====================
  ["iit-bombay", "인도공과대학교 봄베이 (IIT Bombay)", "IIT Bombay", "IIT Bombay", "India", "IN", "IN", "Mumbai", 19.1334, 72.9133, "#003B73", "https://www.iitb.ac.in", false, 86.0],
  ["iit-delhi", "인도공과대학교 델리 (IIT Delhi)", "IIT Delhi", "IIT Delhi", "India", "IN", "IN", "New Delhi", 28.5450, 77.1926, "#B31B1B", "https://home.iitd.ac.in", false, 84.0],
  ["iit-madras", "인도공과대학교 마드라스 (IIT Madras)", "IIT Madras", "IIT Madras", "India", "IN", "IN", "Chennai", 12.9915, 80.2337, "#7B1E24", "https://www.iitm.ac.in", false, 82.0],
  ["iit-kanpur", "인도공과대학교 칸푸르 (IIT Kanpur)", "IIT Kanpur", "IIT Kanpur", "India", "IN", "IN", "Kanpur", 26.5123, 80.2329, "#004C97", "https://www.iitk.ac.in", false, 79.0],
  ["iit-kharagpur", "인도공과대학교 카라그푸르 (IIT KGP)", "IIT Kharagpur", "IIT KGP", "India", "IN", "IN", "Kharagpur", 22.3149, 87.3105, "#0B3D91", "https://www.iitkgp.ac.in", false, 77.0],
  ["iit-roorkee", "인도공과대학교 루르키 (IIT Roorkee)", "IIT Roorkee", "IIT Roorkee", "India", "IN", "IN", "Roorkee", 29.8649, 77.8965, "#1C3F6E", "https://www.iitr.ac.in", false, 75.0],
  ["iit-guwahati", "인도공과대학교 구와하티 (IITG)", "IIT Guwahati", "IIT Guwahati", "India", "IN", "IN", "Guwahati", 26.1878, 91.6916, "#1E4D2B", "https://www.iitg.ac.in", false, 72.0],
  ["iit-hyderabad", "인도공과대학교 하이데라바드 (IITH)", "IIT Hyderabad", "IIT Hyd", "India", "IN", "IN", "Hyderabad", 17.5947, 78.1230, "#F57C00", "https://www.iith.ac.in", false, 73.0],
  ["iit-bhu", "인도공과대학교 바라나시 (IIT BHU)", "IIT (BHU) Varanasi", "IIT BHU", "India", "IN", "IN", "Varanasi", 25.2623, 82.9894, "#8B0000", "https://www.iitbhu.ac.in", false, 70.0],
  ["iisc", "인도과학원 (IISc 벵갈루루)", "Indian Institute of Science (IISc)", "IISc", "India", "IN", "IN", "Bengaluru", 13.0219, 77.5671, "#111827", "https://iisc.ac.in", false, 85.0],
  ["bits-pilani", "비츠 필라니 (BITS Pilani)", "BITS Pilani", "BITS Pilani", "India", "IN", "IN", "Pilani", 28.3639, 75.5870, "#1D3B72", "https://www.bits-pilani.ac.in", false, 71.0],
  ["iiit-hyderabad", "IIIT 하이데라바드", "IIIT Hyderabad", "IIIT-H", "India", "IN", "IN", "Hyderabad", 17.4456, 78.3489, "#003366", "https://www.iiit.ac.in", false, 74.0],
  ["nit-trichy", "NIT 티루치라팔리", "NIT Tiruchirappalli", "NIT Trichy", "India", "IN", "IN", "Tiruchirappalli", 10.7589, 78.8132, "#1A365D", "https://www.nitt.edu", false, 68.0],
  ["nit-surathkal", "NIT 카르나타카 (수라트칼)", "NIT Karnataka, Surathkal", "NITK", "India", "IN", "IN", "Mangaluru", 13.0108, 74.7943, "#0D47A1", "https://www.nitk.ac.in", false, 66.0],
  ["nit-warangal", "NIT 와랑갈", "NIT Warangal", "NITW", "India", "IN", "IN", "Warangal", 17.9835, 79.5308, "#283593", "https://www.nitw.ac.in", false, 65.0],
  ["delhi-univ", "델리 대학교 (DU)", "University of Delhi", "Delhi Univ", "India", "IN", "IN", "New Delhi", 28.6889, 77.2116, "#5C2D91", "https://www.du.ac.in", true, 72.0],
  ["jnu", "자와할랄 네루 대학교 (JNU)", "Jawaharlal Nehru University", "JNU", "India", "IN", "IN", "New Delhi", 28.5402, 77.1662, "#800000", "https://www.jnu.ac.in", false, 67.0],
  ["anna-univ", "안나 대학교", "Anna University", "Anna Univ", "India", "IN", "IN", "Chennai", 13.0109, 80.2354, "#003B73", "https://www.annauniv.edu", false, 61.0],
  ["jadavpur", "자다브푸르 대학교", "Jadavpur University", "Jadavpur", "India", "IN", "IN", "Kolkata", 22.4989, 88.3714, "#004D40", "https://jadavpuruniversity.in", false, 64.0],
  ["ashoka", "아쇼카 대학교", "Ashoka University", "Ashoka", "India", "IN", "IN", "Sonipat, NCR", 28.9476, 77.1016, "#C41230", "https://www.ashoka.edu.in", false, 63.0],
  ["vit", "벨로르 공과대학교 (VIT)", "Vellore Institute of Technology", "VIT", "India", "IN", "IN", "Vellore", 12.9692, 79.1559, "#1E3A8A", "https://vit.ac.in", false, 54.0],
  ["manipal", "마니팔 고등교육아카데미 (MAHE)", "Manipal Academy of Higher Education", "Manipal", "India", "IN", "IN", "Manipal", 13.3525, 74.7928, "#D84315", "https://manipal.edu", true, 56.0],
  ["iim-ahmedabad", "인도경영대학원 아메다바드 (IIMA)", "IIM Ahmedabad", "IIM-A", "India", "IN", "IN", "Ahmedabad", 23.0315, 72.5327, "#8B2635", "https://www.iima.ac.in", false, 88.0],
  ["iim-bangalore", "인도경영대학원 벵갈루루 (IIMB)", "IIM Bangalore", "IIM-B", "India", "IN", "IN", "Bengaluru", 12.8955, 77.6024, "#005596", "https://www.iimb.ac.in", false, 85.0],

  // ==================== 🌎 LATIN AMERICA (+24) ====================
  // Brazil
  ["usp", "상파울루 대학교 (USP)", "University of São Paulo (USP)", "USP", "Brazil", "BR", "LATAM", "São Paulo", -23.5614, -46.7308, "#005DAA", "https://www5.usp.br", true, 80.0],
  ["unicamp", "캄피나스 주립대학교 (UNICAMP)", "University of Campinas (UNICAMP)", "UNICAMP", "Brazil", "BR", "LATAM", "Campinas", -22.8184, -47.0647, "#CC0000", "https://www.unicamp.br", true, 76.0],
  ["ufrj", "리우데자네이루 연방대학교 (UFRJ)", "Federal University of Rio de Janeiro", "UFRJ", "Brazil", "BR", "LATAM", "Rio de Janeiro", -22.8625, -43.2233, "#003B73", "https://ufrj.br", true, 71.0],
  ["unesp", "상파울루 주립대학교 (UNESP)", "São Paulo State University (UNESP)", "UNESP", "Brazil", "BR", "LATAM", "São Paulo", -23.5453, -46.6388, "#0082C8", "https://www2.unesp.br", true, 65.0],
  ["ufmg", "미나스제라이스 연방대학교 (UFMG)", "Federal University of Minas Gerais", "UFMG", "Brazil", "BR", "LATAM", "Belo Horizonte", -19.8691, -43.9664, "#990000", "https://ufmg.br", true, 68.0],
  ["puc-rio", "리우 가톨릭 대학교 (PUC-Rio)", "Pontifical Catholic University of Rio de Janeiro", "PUC-Rio", "Brazil", "BR", "LATAM", "Rio de Janeiro", -22.9794, -43.2334, "#003366", "https://www.puc-rio.br", false, 64.0],
  ["fgv", "제툴리우 바르가스 재단 (FGV)", "Fundação Getulio Vargas (FGV)", "FGV", "Brazil", "BR", "LATAM", "Rio de Janeiro", -22.9410, -43.1802, "#003A70", "https://portal.fgv.br/en", false, 70.0],
  // Mexico
  ["unam", "멕시코 국립자치대학교 (UNAM)", "National Autonomous University of Mexico", "UNAM", "Mexico", "MX", "LATAM", "Mexico City", 19.3322, -99.1870, "#002B7A", "https://www.unam.mx", true, 79.0],
  ["tec-monterrey", "몬테레이 공과대학교 (Tec)", "Tecnológico de Monterrey", "Tec de Monterrey", "Mexico", "MX", "LATAM", "Monterrey", 25.6516, -100.2895, "#0039A6", "https://tec.mx/en", true, 74.0],
  ["ipn-mx", "멕시코 국립폴리테크닉 (IPN)", "Instituto Politécnico Nacional (IPN)", "IPN", "Mexico", "MX", "LATAM", "Mexico City", 19.5046, -99.1469, "#6C1D45", "https://www.ipn.mx", true, 66.0],
  ["uam-mx", "메트로폴리탄 자치대학교 (UAM)", "Universidad Autónoma Metropolitana", "UAM", "Mexico", "MX", "LATAM", "Mexico City", 19.3600, -99.0736, "#00693E", "https://www.uam.mx", false, 61.0],
  ["itam", "멕시코 자치공과대학교 (ITAM)", "Instituto Tecnológico Autónomo de México", "ITAM", "Mexico", "MX", "LATAM", "Mexico City", 19.3444, -99.2000, "#006847", "https://www.itam.mx", false, 69.0],
  // Chile
  ["uc-chile", "칠레 가톨릭 대학교 (UC Chile)", "Pontificia Universidad Católica de Chile", "UC Chile", "Chile", "CL", "LATAM", "Santiago", -33.4414, -70.6406, "#003B73", "https://www.uc.cl/en", true, 78.0],
  ["uchile", "칠레 대학교", "Universidad de Chile", "UChile", "Chile", "CL", "LATAM", "Santiago", -33.4445, -70.6509, "#002B5C", "https://uchile.cl/english", true, 74.0],
  ["udec", "콘셉시온 대학교", "Universidad de Concepción", "UdeC", "Chile", "CL", "LATAM", "Concepción", -36.8286, -73.0355, "#00467F", "https://www.udec.cl", true, 62.0],
  // Argentina
  ["uba", "부에노스아이레스 대학교 (UBA)", "Universidad de Buenos Aires (UBA)", "UBA", "Argentina", "AR", "LATAM", "Buenos Aires", -34.5997, -58.3736, "#003B73", "https://www.uba.ar", true, 77.0],
  ["unlp", "라플라타 국립대학교 (UNLP)", "Universidad Nacional de La Plata", "UNLP", "Argentina", "AR", "LATAM", "La Plata", -34.9136, -57.9513, "#1C3F6E", "https://unlp.edu.ar", true, 64.0],
  ["utdt", "토르쿠아토 디 텔라 대학교", "Universidad Torcuato Di Tella", "UTDT", "Argentina", "AR", "LATAM", "Buenos Aires", -34.5476, -58.4465, "#004B87", "https://www.utdt.edu", false, 66.0],
  // Colombia
  ["uniandes", "로스안데스 대학교", "Universidad de los Andes", "Uniandes", "Colombia", "CO", "LATAM", "Bogotá", 4.6015, -74.0661, "#F2A900", "https://uniandes.edu.co/en", true, 75.0],
  ["unal", "콜롬비아 국립대학교", "Universidad Nacional de Colombia", "UNAL", "Colombia", "CO", "LATAM", "Bogotá", 4.6382, -74.0841, "#78BE20", "https://unal.edu.co", true, 71.0],
  ["javeriana", "하베리아나 가톨릭 대학교", "Pontificia Universidad Javeriana", "Javeriana", "Colombia", "CO", "LATAM", "Bogotá", 4.6285, -74.0647, "#0033A0", "https://www.javeriana.edu.co", true, 64.0],
  // Peru, Costa Rica, Uruguay
  ["pucp", "페루 가톨릭 대학교 (PUCP)", "Pontificia Universidad Católica del Perú", "PUCP", "Peru", "PE", "LATAM", "Lima", -12.0694, -77.0794, "#042354", "https://www.pucp.edu.pe", false, 72.0],
  ["ucr-cr", "코스타리카 대학교 (UCR)", "Universidad de Costa Rica", "UCR", "Costa Rica", "CR", "LATAM", "San José", 9.9378, -84.0510, "#005DA4", "https://www.ucr.ac.cr", true, 66.0],
  ["udelar", "우루과이 공화국 대학교 (UdelaR)", "Universidad de la República", "UdelaR", "Uruguay", "UY", "LATAM", "Montevideo", -34.9026, -56.1766, "#003366", "https://udelar.edu.uy", true, 65.0],

  // ==================== 🇨🇦 CANADA (+8) ====================
  ["ualberta", "앨버타 대학교", "University of Alberta", "UAlberta", "Canada", "CA", "CA", "Edmonton", 53.5232, -113.5263, "#007C41", "https://www.ualberta.ca", true, 54.0],
  ["mcmaster", "맥마스터 대학교", "McMaster University", "McMaster", "Canada", "CA", "CA", "Hamilton", 43.2609, -79.9192, "#7A003C", "https://www.mcmaster.ca", true, 55.0],
  ["queens-ca", "퀸즈 대학교", "Queen's University", "Queen's", "Canada", "CA", "CA", "Kingston", 44.2253, -76.4951, "#002452", "https://www.queensu.ca", true, 53.0],
  ["western-ca", "웨스턴 대학교", "Western University", "Western", "Canada", "CA", "CA", "London, ON", 43.0096, -81.2737, "#4F2683", "https://www.uwo.ca", true, 51.0],
  ["umontreal", "몬트리올 대학교", "Université de Montréal", "UdeM", "Canada", "CA", "CA", "Montreal", 45.5017, -73.6157, "#0057AC", "https://www.umontreal.ca/en", true, 56.0],
  ["ucalgary", "캘거리 대학교", "University of Calgary", "UCalgary", "Canada", "CA", "CA", "Calgary", 51.0776, -114.1407, "#D6001C", "https://www.ucalgary.ca", true, 49.0],
  ["sfu", "사이먼 프레이저 대학교 (SFU)", "Simon Fraser University", "SFU", "Canada", "CA", "CA", "Burnaby", 49.2781, -122.9199, "#CC0633", "https://www.sfu.ca", false, 47.0],
  ["uottawa", "오타와 대학교", "University of Ottawa", "uOttawa", "Canada", "CA", "CA", "Ottawa", 45.4231, -75.6831, "#8F001A", "https://www.uottawa.ca/en", true, 48.0],

  // ==================== 🇦🇺 AUSTRALIA & NEW ZEALAND (+8) ====================
  ["monash", "모나시 대학교", "Monash University", "Monash", "Australia", "AU", "AU", "Melbourne", -37.9105, 145.1362, "#006DAE", "https://www.monash.edu", true, 58.0],
  ["uq", "퀸즐랜드 대학교 (UQ)", "University of Queensland", "UQ", "Australia", "AU", "AU", "Brisbane", -27.4975, 153.0137, "#51247A", "https://www.uq.edu.au", true, 57.0],
  ["uwa", "서호주 대학교 (UWA)", "University of Western Australia", "UWA", "Australia", "AU", "AU", "Perth", -31.9801, 115.8180, "#003087", "https://www.uwa.edu.au", true, 54.0],
  ["adelaide", "애들레이드 대학교", "University of Adelaide", "Adelaide", "Australia", "AU", "AU", "Adelaide", -34.9206, 138.6062, "#002B5C", "https://www.adelaide.edu.au", true, 52.0],
  ["uts", "시드니 공과대학교 (UTS)", "University of Technology Sydney", "UTS", "Australia", "AU", "AU", "Sydney", -33.8832, 151.2005, "#0F4BEB", "https://www.uts.edu.au", false, 50.0],
  ["rmit", "RMIT 대학교", "RMIT University", "RMIT", "Australia", "AU", "AU", "Melbourne", -37.8080, 144.9633, "#E60028", "https://www.rmit.edu.au", false, 48.0],
  ["auckland", "오클랜드 대학교", "University of Auckland", "Auckland", "New Zealand", "NZ", "AU", "Auckland", -36.8523, 174.7691, "#00467F", "https://www.auckland.ac.nz", true, 63.0],
  ["otago", "오타고 대학교", "University of Otago", "Otago", "New Zealand", "NZ", "AU", "Dunedin", -45.8647, 170.5142, "#00508F", "https://www.otago.ac.nz", true, 55.0],

  // ==================== 🌏 SOUTHEAST & EAST ASIA (+19) ====================
  ["smu-sg", "싱가포르 경영대학교 (SMU)", "Singapore Management University", "SMU (SG)", "Singapore", "SG", "ASIA", "Singapore", 1.2963, 103.8502, "#151C55", "https://www.smu.edu.sg", false, 64.0],
  ["sutd", "싱가포르 기술디자인대 (SUTD)", "Singapore University of Technology and Design", "SUTD", "Singapore", "SG", "ASIA", "Singapore", 1.3413, 103.9638, "#111111", "https://www.sutd.edu.sg", false, 58.0],
  ["polyu", "홍콩 이공대학교 (PolyU)", "Hong Kong Polytechnic University", "PolyU", "Hong Kong", "HK", "ASIA", "Hong Kong", 22.3045, 114.1796, "#A02337", "https://www.polyu.edu.hk", false, 61.0],
  ["hkbu", "홍콩 침회대학교 (HKBU)", "Hong Kong Baptist University", "HKBU", "Hong Kong", "HK", "ASIA", "Hong Kong", 22.3372, 114.1819, "#003B71", "https://www.hkbu.edu.hk", false, 54.0],
  ["nthu-tw", "국립청화대학교 (대만)", "National Tsing Hua University", "NTHU", "Taiwan", "TW", "ASIA", "Hsinchu", 24.7961, 120.9967, "#7F1084", "https://www.nthu.edu.tw", false, 70.0],
  ["nycu-tw", "국립양명교통대학교 (대만)", "National Yang Ming Chiao Tung University", "NYCU", "Taiwan", "TW", "ASIA", "Hsinchu / Taipei", 24.7870, 120.9975, "#0033A0", "https://www.nycu.edu.tw/nycu/en", true, 69.0],
  ["ncku-tw", "국립성공대학교 (대만)", "National Cheng Kung University", "NCKU", "Taiwan", "TW", "ASIA", "Tainan", 22.9966, 120.2194, "#990000", "https://www.ncku.edu.tw", true, 66.0],
  ["um-my", "말라야 대학교 (UM)", "Universiti Malaya", "UM", "Malaysia", "MY", "ASIA", "Kuala Lumpur", 3.1209, 101.6538, "#1D3557", "https://www.um.edu.my", true, 73.0],
  ["usm-my", "말레이시아 과학대학교 (USM)", "Universiti Sains Malaysia", "USM", "Malaysia", "MY", "ASIA", "Penang", 5.3559, 100.3025, "#4A148C", "https://www.usm.my", true, 62.0],
  ["upm-my", "푸트라 말레이시아 대학교 (UPM)", "Universiti Putra Malaysia", "UPM", "Malaysia", "MY", "ASIA", "Serdang", 2.9992, 101.7079, "#A6192E", "https://www.upm.edu.my", true, 60.0],
  ["ukm-my", "말레이시아 국립대학교 (UKM)", "Universiti Kebangsaan Malaysia", "UKM", "Malaysia", "MY", "ASIA", "Bangi", 2.9277, 101.7782, "#C8102E", "https://www.ukm.my", true, 61.0],
  ["utm-my", "말레이시아 공과대학교 (UTM)", "Universiti Teknologi Malaysia", "UTM", "Malaysia", "MY", "ASIA", "Johor Bahru", 1.5597, 103.6382, "#7B1E3D", "https://www.utm.my", false, 59.0],
  ["chula", "출라롱콘 대학교", "Chulalongkorn University", "Chula", "Thailand", "TH", "ASIA", "Bangkok", 13.7383, 100.5321, "#DE5C8E", "https://www.chula.ac.th/en", true, 76.0],
  ["mahidol", "마히돌 대학교", "Mahidol University", "Mahidol", "Thailand", "TH", "ASIA", "Bangkok", 13.7944, 100.3247, "#002D72", "https://mahidol.ac.th", true, 70.0],
  ["ui-id", "인도네시아 대학교 (UI)", "Universitas Indonesia", "UI", "Indonesia", "ID", "ASIA", "Depok / Jakarta", -6.3606, 106.8272, "#FFD100", "https://www.ui.ac.id/en", true, 74.0],
  ["itb-id", "반둥 공과대학교 (ITB)", "Institut Teknologi Bandung", "ITB", "Indonesia", "ID", "ASIA", "Bandung", -6.8915, 107.6107, "#005AAB", "https://www.itb.ac.id", false, 73.0],
  ["ugm-id", "가자 마다 대학교 (UGM)", "Universitas Gadjah Mada", "UGM", "Indonesia", "ID", "ASIA", "Yogyakarta", -7.7714, 110.3775, "#073C64", "https://ugm.ac.id/en", true, 71.0],
  ["vnu-hanoi", "베트남 하노이 국립대학교", "Vietnam National University, Hanoi", "VNU Hanoi", "Vietnam", "VN", "ASIA", "Hanoi", 21.0381, 105.7827, "#00693E", "https://vnu.edu.vn/eng", true, 70.0],
  ["vnu-hcm", "베트남 호치민 국립대학교", "Vietnam National University, HCMC", "VNU HCMC", "Vietnam", "VN", "ASIA", "Ho Chi Minh City", 10.8700, 106.8031, "#0054A6", "https://vnuhcm.edu.vn", true, 69.0],
  ["up-ph", "필리핀 국립대학교 (UP)", "University of the Philippines", "UP", "Philippines", "PH", "ASIA", "Quezon City", 14.6539, 121.0685, "#7B1113", "https://up.edu.ph", true, 75.0],

  // ==================== 🌍 MIDDLE EAST & AFRICA (+16) ====================
  ["hebrew-u", "예루살렘 히브리 대학교", "Hebrew University of Jerusalem", "Hebrew U", "Israel", "IL", "MEA", "Jerusalem", 31.7760, 35.1973, "#003B73", "https://en.huji.ac.il", true, 71.0],
  ["tel-aviv", "텔아비브 대학교", "Tel Aviv University", "TAU", "Israel", "IL", "MEA", "Tel Aviv", 32.1133, 34.8044, "#005596", "https://english.tau.ac.il", true, 70.0],
  ["technion", "테크니온 이스라엘 공과대학교", "Technion – Israel Institute of Technology", "Technion", "Israel", "IL", "MEA", "Haifa", 32.7775, 35.0217, "#002B5C", "https://www.technion.ac.il/en", true, 75.0],
  ["nyu-abudhabi", "NYU 아부다비", "NYU Abu Dhabi", "NYUAD", "UAE", "AE", "MEA", "Abu Dhabi", 24.5240, 54.4346, "#57068C", "https://nyuad.nyu.edu", false, 72.0],
  ["khalifa", "칼리파 대학교", "Khalifa University", "Khalifa", "UAE", "AE", "MEA", "Abu Dhabi", 24.4472, 54.3955, "#003B71", "https://www.ku.ac.ae", true, 67.0],
  ["uaeu", "아랍에미리트 대학교 (UAEU)", "United Arab Emirates University", "UAEU", "UAE", "AE", "MEA", "Al Ain", 24.2007, 55.6806, "#9E1B32", "https://www.uaeu.ac.ae/en", true, 61.0],
  ["kaust", "킹압둘라 과학기술대학교 (KAUST)", "King Abdullah University of Science and Technology", "KAUST", "Saudi Arabia", "SA", "MEA", "Thuwal", 22.3095, 39.1047, "#006C67", "https://www.kaust.edu.sa/en", false, 78.0],
  ["kfupm", "킹파흐드 석유광물대학교 (KFUPM)", "King Fahd University of Petroleum & Minerals", "KFUPM", "Saudi Arabia", "SA", "MEA", "Dhahran", 26.3071, 50.1459, "#00693E", "https://www.kfupm.edu.sa", false, 74.0],
  ["ksu-sa", "킹사우드 대학교", "King Saud University", "KSU", "Saudi Arabia", "SA", "MEA", "Riyadh", 24.7166, 46.6194, "#0072CE", "https://ksu.edu.sa/en", true, 66.0],
  ["qatar-u", "카타르 대학교", "Qatar University", "QU", "Qatar", "QA", "MEA", "Doha", 25.3773, 51.4912, "#8A1538", "https://www.qu.edu.qa", true, 64.0],
  ["koc", "코치 대학교", "Koç University", "Koç", "Turkey", "TR", "MEA", "Istanbul", 41.2054, 29.0743, "#A6192E", "https://www.ku.edu.tr/en", true, 68.0],
  ["metu", "중동공과대학교 (METU)", "Middle East Technical University", "METU", "Turkey", "TR", "MEA", "Ankara", 39.8914, 32.7847, "#CC0000", "https://www.metu.edu.tr", false, 70.0],
  ["uct", "케이프타운 대학교 (UCT)", "University of Cape Town", "UCT", "South Africa", "ZA", "MEA", "Cape Town", -33.9577, 18.4612, "#003B73", "https://www.uct.ac.za", true, 73.0],
  ["wits", "비트바테르스란트 대학교 (Wits)", "University of the Witwatersrand", "Wits", "South Africa", "ZA", "MEA", "Johannesburg", -26.1929, 28.0305, "#002F6C", "https://www.wits.ac.za", true, 67.0],
  ["stellenbosch", "스텔렌보스 대학교", "Stellenbosch University", "Stellenbosch", "South Africa", "ZA", "MEA", "Stellenbosch", -33.9328, 18.8644, "#61223B", "https://www.sun.ac.za/english", true, 66.0],
  ["cairo-u", "카이로 대학교", "Cairo University", "Cairo Univ", "Egypt", "EG", "MEA", "Giza / Cairo", 30.0273, 31.2089, "#1E3A8A", "https://cu.edu.eg/Home", true, 65.0],
];

function buildDefaultMajors(hasMedical: boolean): UniversityMajor[] {
  const base: UniversityMajor[] = [
    { name: "컴퓨터공학", nameEn: "Computer Science", track: "stem" },
    { name: "경영학 / 경제학", nameEn: "Business & Economics", track: "business" },
    { name: "전자·기계공학", nameEn: "Electrical & Mechanical Eng.", track: "stem" },
    { name: "데이터사이언스", nameEn: "Data Science & AI", track: "stem" },
    { name: "국제학 / 정치외교", nameEn: "International Relations", track: "intl" },
  ];
  if (hasMedical) {
    base.unshift({ name: "의학 / 생명과학", nameEn: "Medicine & Life Sciences", track: "medical" });
  } else {
    base.push({ name: "자연과학 / 수학", nameEn: "Natural Sciences & Math", track: "stem" });
  }
  return base;
}

function getDomain(website: string): string {
  try {
    return new URL(website).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function toUniversityProfile(seed: SeedUni): UniversityProfile {
  const [
    slug,
    ko,
    en,
    shortName,
    country,
    countryCode,
    region,
    city,
    lat,
    lng,
    color,
    website,
    hasMedical,
    yieldRate,
  ] = seed;

  const host = getDomain(website);
  const logoUrl = host
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`
    : undefined;

  return {
    slug,
    name: {
      ko,
      en,
      zh: en,
      ja: en,
    },
    shortName,
    country,
    countryCode,
    region,
    city,
    lat,
    lng,
    color,
    type: "해외",
    website,
    hasMedical,
    majors: buildDefaultMajors(hasMedical),
    yieldRate,
    members: Math.round(120 + yieldRate * 4.5),
    logoUrl,
    coverGradient: `linear-gradient(135deg, ${color} 0%, #0F172A 100%)`,
    description: {
      ko: `${city}, ${country}에 위치한 ${en}(${ko})의 동시합격 비교 통계, 입시 정보 및 글로벌 학생 라운지입니다.`,
      en: `Cross-admit enrollment comparison, admissions overview, and student lounge for ${en} in ${city}, ${country}.`,
      zh: `位于 ${city}, ${country} 的 ${en} 双录取对比统计、招生信息与学生交流社区。`,
      ja: `${city}, ${country}にある${en}のW合格進学比較、入試情報および学生ラウンジ。`,
    },
    notices: [
      {
        id: `${slug}-n1`,
        dday: "2026/27",
        urgent: false,
        tag: "Admissions",
        source: `${shortName} Admissions`,
        sourceUrl: website,
        date: "2026-09",
        title: {
          ko: `${en} 2026–2027 학부·대학원 국제전형 모집요강 안내`,
          en: `${en} 2026–2027 Undergraduate & Graduate International Admissions`,
          zh: `${en} 2026–2027 本科及研究生国际招生简章`,
          ja: `${en} 2026–2027 学部・大学院 国際入試案内`,
        },
        summary: {
          ko: `공식 입학처 웹사이트에서 지원 일정, 어학 요건 및 장학금 정보를 확인하세요.`,
          en: `Check application deadlines, language requirements, and scholarships on the official admissions portal.`,
          zh: `请在官方招生网站查看申请截止日期、语言要求和奖学金信息。`,
          ja: `公式入試サイトで出願日程・語学要件・奨学金情報をご確認ください。`,
        },
      },
    ],
    news: [
      {
        id: `${slug}-nw1`,
        source: `${shortName} Official`,
        sourceUrl: website,
        date: "2026",
        tag: "Campus",
        title: {
          ko: `${en} 공식 입학·캠퍼스 포털 바로가기`,
          en: `Explore ${en} official programs and research news`,
          zh: `访问 ${en} 官方网站了解最新资讯`,
          ja: `${en} 公式ポータルで最新情報をチェック`,
        },
      },
    ],
    gallery: [
      {
        id: `${slug}-g1`,
        title: `${en} Main Campus (${city})`,
        author: "CrossAdmit Global",
        fallbackGradient: `linear-gradient(135deg, ${color} 0%, #1E293B 100%)`,
        icon: "🏛️",
        likes: 12,
        createdAt: "2026",
      },
    ],
    youtube: [
      {
        id: `${slug}-yt1`,
        title: `${en} Campus Tour & Student Life`,
        channel: `${shortName} Campus`,
        duration: "Campus Tour",
        views: "YouTube",
        tag: "Tour",
        searchQuery: `${en} campus tour student life`,
        bg: color,
      },
    ],
    freePosts: [
      {
        id: `${slug}-f1`,
        user: "global_guide",
        badge: "Guide",
        title: `${en} 지원자·합격자 자유 소통 스레드 (${city}, ${country})`,
        tag: "자유",
        likes: 5,
        comments: 0,
        createdAt: "2026",
      },
    ],
    lifeQA: [
      {
        id: `${slug}-qa1`,
        q: `${en} 국제학생 기숙사 및 생활비는 어느 정도인가요?`,
        a: `${city} 현지 캠퍼스 기숙사 및 공식 국제학생처(International Office) 가이드를 참고하고, 재학생 후기를 함께 남겨보세요.`,
        tag: "생활·기숙사",
        user: "mentor",
        likes: 4,
        createdAt: "2026",
      },
    ],
    careerPosts: [
      {
        id: `${slug}-c1`,
        user: "alumni_desk",
        badge: "Career",
        title: `${en} 졸업 후 진로·취업·대학원 진학 정보 공유`,
        tag: "커리어",
        likes: 3,
        comments: 0,
        createdAt: "2026",
      },
    ],
  };
}

function main() {
  const filePath = path.join(process.cwd(), "data", "universities.json");
  const existing: UniversityProfile[] = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  const existingSlugs = new Set(existing.map((u) => u.slug.toLowerCase()));
  const existingEn = new Set(existing.map((u) => u.name.en.toLowerCase()));

  let added = 0;
  const addedByRegion: Record<string, number> = {};

  for (const seed of GLOBAL_EXPANSION) {
    const slug = seed[0].toLowerCase();
    const en = seed[2].toLowerCase();
    if (existingSlugs.has(slug) || existingEn.has(en)) {
      continue;
    }
    const profile = toUniversityProfile(seed);
    existing.push(profile);
    existingSlugs.add(slug);
    existingEn.add(en);
    added++;
    addedByRegion[profile.region] = (addedByRegion[profile.region] || 0) + 1;
  }

  fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), "utf-8");

  const finalByRegion: Record<string, number> = {};
  const countries = new Set<string>();
  for (const u of existing) {
    finalByRegion[u.region] = (finalByRegion[u.region] || 0) + 1;
    countries.add(u.country);
  }

  console.log(
    JSON.stringify(
      {
        added,
        addedByRegion,
        totalUniversities: existing.length,
        totalCountries: countries.size,
        finalByRegion,
        sizeKB: Math.round(fs.statSync(filePath).size / 1024),
      },
      null,
      2
    )
  );
}

main();
