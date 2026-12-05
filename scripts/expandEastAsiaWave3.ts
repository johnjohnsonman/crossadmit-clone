import fs from "fs";
import path from "path";
import type { UniversityProfile, WorldRegion, UniversityMajor } from "../lib/types";

/**
 * Wave 3 — Massive East Asia University Expansion (KR + JP + CN)
 * Pushes CrossAdmit Global DB past 1,050+ accredited universities across 120 countries!
 * Every entry includes official ko / en / zh / ja names, exact city & lat/lng, brand color, website.
 */

type SeedUniML = [
  slug: string,
  ko: string,
  en: string,
  zh: string,
  ja: string,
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

const WAVE3_EAST_ASIA: SeedUniML[] = [
  // ==================== 🇰🇷 SOUTH KOREA (+68 major 4-year, 교대, 사관학교, 과기원, 지방 주요대) ====================
  ["kentech", "한국에너지공과대학교 (KENTECH)", "Korea Institute of Energy Technology", "韩国能源工科大学", "韓国エネルギー工科大学校", "KENTECH", "South Korea", "KR", "KR", "Naju", 35.0252, 126.7917, "#00529B", "https://www.kentech.ac.kr", false, 68.0],
  ["knpu", "경찰대학", "Korean National Police University", "韩国警察大学", "韓国警察大学", "경찰대", "South Korea", "KR", "KR", "Asan", 36.7380, 127.0748, "#002B5C", "https://www.police.ac.kr", false, 84.0],
  ["kma", "육군사관학교", "Korea Military Academy", "韩国陆军士官学校", "韓国陸軍士官学校", "육사", "South Korea", "KR", "KR", "Seoul", 37.6240, 127.0994, "#1B4D3E", "https://www.kma.ac.kr", false, 78.0],
  ["navy-ac", "해군사관학교", "Republic of Korea Naval Academy", "韩国海军士官学校", "韓国海軍士官学校", "해사", "South Korea", "KR", "KR", "Changwon", 35.1342, 128.6540, "#00205B", "https://www.navy.ac.kr", false, 75.0],
  ["afa-kr", "공군사관학교", "Republic of Korea Air Force Academy", "韩国空军士官学校", "韓国空軍士官学校", "공사", "South Korea", "KR", "KR", "Cheongju", 36.5786, 127.5150, "#0055A4", "https://www.afa.ac.kr", false, 76.0],
  ["afna-kr", "국군간호사관학교", "Korea Armed Forces Nursing Academy", "韩国国军护理士官学校", "韓国国軍看護士官学校", "국간사", "South Korea", "KR", "KR", "Daejeon", 36.3956, 127.3504, "#004B87", "https://www.afna.ac.kr", false, 70.0],
  ["bnue", "부산교육대학교", "Busan National University of Education", "釜山教育大学", "釜山教育大学校", "부산교대", "South Korea", "KR", "KR", "Busan", 35.1955, 129.0756, "#004B87", "https://www.bnue.ac.kr", false, 64.0],
  ["dnue", "대구교육대학교", "Daegu National University of Education", "大邱教育大学", "大邱教育大学校", "대구교대", "South Korea", "KR", "KR", "Daegu", 35.8529, 128.5892, "#005BAC", "https://www.dnue.ac.kr", false, 63.0],
  ["gnue-gj", "광주교육대학교", "Gwangju National University of Education", "光州教育大学", "光州教育大学校", "광주교대", "South Korea", "KR", "KR", "Gwangju", 35.1667, 126.9293, "#00693E", "https://www.gnue.ac.kr", false, 61.0],
  ["jnue", "전주교육대학교", "Jeonju National University of Education", "全州教育大学", "全州教育大学校", "전주교대", "South Korea", "KR", "KR", "Jeonju", 35.8054, 127.1520, "#004A8F", "https://www.jnue.kr", false, 60.0],
  ["cnue-cc", "춘천교육대학교", "Chuncheon National University of Education", "春川教育大学", "春川教育大学校", "춘천교대", "South Korea", "KR", "KR", "Chuncheon", 37.8594, 127.7448, "#003B71", "https://www.cnue.ac.kr", false, 61.0],
  ["cje", "청주교육대학교", "Cheongju National University of Education", "清州教育大学", "清州教育大学校", "청주교대", "South Korea", "KR", "KR", "Cheongju", 36.6152, 127.4795, "#004A98", "https://www.cje.ac.kr", false, 61.0],
  ["cue-jj", "진주교육대학교", "Chinju National University of Education", "晋州教育大学", "晋州教育大学校", "진주교대", "South Korea", "KR", "KR", "Jinju", 35.1894, 128.0713, "#003C71", "https://www.cue.ac.kr", false, 59.0],
  ["gongju-nue", "공주교육대학교", "Gongju National University of Education", "公州教育大学", "公州教育大学校", "공주교대", "South Korea", "KR", "KR", "Gongju", 36.4472, 127.1190, "#004B87", "https://www.gjue.ac.kr", false, 60.0],
  ["hanyang-erica", "한양대학교 ERICA", "Hanyang University ERICA", "汉阳大学ERICA校区", "漢陽大学校ERICA", "한양대ERICA", "South Korea", "KR", "KR", "Ansan", 37.2974, 126.8350, "#0E4A84", "https://www.hanyang.ac.kr", false, 60.0],
  ["yonsei-mirae", "연세대학교 미래캠퍼스", "Yonsei University Mirae Campus", "延世大学未来校区", "延世大学校未来キャンパス", "연세대미래", "South Korea", "KR", "KR", "Wonju", 37.2797, 127.9016, "#003876", "https://www.yonsei.ac.kr/wj", true, 59.0],
  ["korea-sejong", "고려대학교 세종캠퍼스", "Korea University Sejong Campus", "高丽大学世宗校区", "高麗大学校世宗キャンパス", "고려대세종", "South Korea", "KR", "KR", "Sejong", 36.6114, 127.2873, "#862633", "https://sejong.korea.ac.kr", false, 56.0],
  ["dongguk-wise", "동국대학교 WISE캠퍼스", "Dongguk University WISE Campus", "东国大学WISE校区", "東国大学校WISE", "동국대WISE", "South Korea", "KR", "KR", "Gyeongju", 35.8626, 129.1945, "#EA5514", "https://wise.dongguk.ac.kr", true, 54.0],
  ["konkuk-glocal", "건국대학교 글로컬캠퍼스", "Konkuk University Glocal Campus", "建国大学忠州校区", "建国大学校グローカル", "건국대글로컬", "South Korea", "KR", "KR", "Chungju", 36.9502, 127.8738, "#036B3F", "https://www.kku.ac.kr", true, 54.0],
  ["kmou", "국립한국해양대학교", "Korea Maritime & Ocean University", "韩国海洋大学", "韓国海洋大学校", "한국해양대", "South Korea", "KR", "KR", "Busan", 35.0757, 129.0897, "#004B87", "https://www.kmou.ac.kr", false, 56.0],
  ["knsu", "한국체육대학교", "Korea National Sport University", "韩国体育大学", "韓国体育大学校", "한국체대", "South Korea", "KR", "KR", "Seoul", 37.5193, 127.1310, "#003B71", "https://www.knsu.ac.kr", false, 60.0],
  ["ut-kr", "국립한국교통대학교", "Korea National University of Transportation", "韩国交通大学", "韓国交通大学校", "한국교통대", "South Korea", "KR", "KR", "Chungju", 36.9693, 127.8712, "#004A98", "https://www.ut.ac.kr", false, 50.0],
  ["andong-u", "국립안동대학교", "Andong National University", "安东大学", "安東大学校", "안동대", "South Korea", "KR", "KR", "Andong", 36.5435, 128.7966, "#005BAC", "https://www.andong.ac.kr", false, 46.0],
  ["scnu-kr", "국립순천대학교", "Sunchon National University", "顺天大学", "順天大学校", "순천대", "South Korea", "KR", "KR", "Suncheon", 34.9682, 127.4793, "#00693E", "https://www.scnu.ac.kr", false, 47.0],
  ["mokpo-u", "국립목포대학교", "Mokpo National University", "木浦大学", "木浦大学校", "목포대", "South Korea", "KR", "KR", "Muan", 34.9135, 126.4375, "#004B87", "https://www.mokpo.ac.kr", false, 46.0],
  ["kunsan-u", "국립군산대학교", "Kunsan National University", "群山大学", "群山大学校", "군산대", "South Korea", "KR", "KR", "Gunsan", 35.9455, 126.6822, "#003B71", "https://www.kunsan.ac.kr", false, 45.0],
  ["gwnu", "국립강릉원주대학교", "Gangneung-Wonju National University", "江陵原州大学", "江陵原州大学校", "강릉원주대", "South Korea", "KR", "KR", "Gangneung", 37.7697, 128.8676, "#004A8F", "https://www.gwnu.ac.kr", false, 48.0],
  ["hknu", "한경국립대학교", "Hankyong National University", "韩京国立大学", "韓京国立大学校", "한경국립대", "South Korea", "KR", "KR", "Anseong", 37.0114, 127.2643, "#00693E", "https://www.hknu.ac.kr", false, 47.0],
  ["mmu-kr", "국립목포해양대학교", "Mokpo National Maritime University", "木浦海洋大学", "木浦海洋大学校", "목포해양대", "South Korea", "KR", "KR", "Mokpo", 34.7915, 126.3652, "#003C71", "https://www.mmu.ac.kr", false, 52.0],
  ["knuch", "한국전통문화대학교", "Korea National University of Heritage", "韩国传统文化大学", "韓国伝統文化大学校", "한국전통문화대", "South Korea", "KR", "KR", "Buyeo", 36.3088, 126.8995, "#8C1D40", "https://www.nuch.ac.kr", false, 55.0],
  ["syu", "삼육대학교", "Sahmyook University", "三育大学", "三育大学校", "삼육대", "South Korea", "KR", "KR", "Seoul", 37.6438, 127.1055, "#005BAC", "https://www.syu.ac.kr", false, 51.0],
  ["skhu", "성공회대학교", "Sungkonghoe University", "圣公会大学", "聖公会大学校", "성공회대", "South Korea", "KR", "KR", "Seoul", 37.4878, 126.8253, "#004A8F", "https://www.skhu.ac.kr", false, 47.0],
  ["chongshin", "총신대학교", "Chongshin University", "总神大学", "総神大学校", "총신대", "South Korea", "KR", "KR", "Seoul", 37.4883, 126.9668, "#003B71", "https://www.chongshin.ac.kr", false, 48.0],
  ["chugye", "추계예술대학교", "Chugye University for the Arts", "秋溪艺术大学", "秋渓芸術大学校", "추계예대", "South Korea", "KR", "KR", "Seoul", 37.5625, 126.9532, "#5C2D91", "https://www.chugye.ac.kr", false, 50.0],
  ["kangnam-u", "강남대학교", "Kangnam University", "江南大学(韩国)", "江南大学校", "강남대", "South Korea", "KR", "KR", "Yongin", 37.2757, 127.1325, "#005BAC", "https://web.kangnam.ac.kr", false, 46.0],
  ["yongin-u", "용인대학교", "Yong In University", "龙仁大学", "龍仁大学校", "용인대", "South Korea", "KR", "KR", "Yongin", 37.2266, 127.1679, "#003B71", "https://www.yongin.ac.kr", false, 47.0],
  ["hs-kr", "한신대학교", "Hanshin University", "韩信大学", "韓信大学校", "한신대", "South Korea", "KR", "KR", "Osan", 37.1934, 127.0226, "#004B87", "https://www.hs.ac.kr", false, 45.0],
  ["anyang-u", "안양대학교", "Anyang University", "安养大学", "安養大学校", "안양대", "South Korea", "KR", "KR", "Anyang", 37.3916, 126.9195, "#003875", "https://www.anyang.ac.kr", false, 45.0],
  ["sungkyul", "성결대학교", "Sungkyul University", "圣洁大学", "聖潔大学校", "성결대", "South Korea", "KR", "KR", "Anyang", 37.3799, 126.9288, "#004A98", "https://www.sungkyul.ac.kr", false, 44.0],
  ["daejin", "대진대학교", "Daejin University", "大真大学", "大真大学校", "대진대", "South Korea", "KR", "KR", "Pocheon", 37.8749, 127.1566, "#005BAC", "https://www.daejin.ac.kr", false, 44.0],
  ["shinhan-u", "신한대학교", "Shinhan University", "信韩大学", "信韓大学校", "신한대", "South Korea", "KR", "KR", "Uijeongbu", 37.7099, 127.0471, "#003B71", "https://www.shinhan.ac.kr", false, 44.0],
  ["tukorea", "한국공학대학교", "Tech University of Korea", "韩国工学大学", "韓国工学大学校", "한국공대", "South Korea", "KR", "KR", "Siheung", 37.3402, 126.7335, "#004B87", "https://www.tukorea.ac.kr", false, 53.0],
  ["baekseok", "백석대학교", "Baekseok University", "白石大学", "白石大学校", "백석대", "South Korea", "KR", "KR", "Cheonan", 36.8396, 127.1846, "#004A98", "https://www.bu.ac.kr", false, 46.0],
  ["hoseo", "호서대학교", "Hoseo University", "湖西大学", "湖西大学校", "호서대", "South Korea", "KR", "KR", "Asan", 36.7363, 127.0745, "#8C1D40", "https://www.hoseo.ac.kr", false, 46.0],
  ["sunmoon", "선문대학교", "Sun Moon University", "鲜文大学", "鮮文大学校", "선문대", "South Korea", "KR", "KR", "Asan", 36.7989, 127.0750, "#005BAC", "https://www.sunmoon.ac.kr", false, 45.0],
  ["nsu-kr", "남서울대학교", "Namseoul University", "南首尔大学", "南ソウル大学校", "남서울대", "South Korea", "KR", "KR", "Cheonan", 36.9094, 127.1436, "#003B71", "https://www.nsu.ac.kr", false, 44.0],
  ["dju", "대전대학교", "Daejeon University", "大田大学", "大田大学校", "대전대", "South Korea", "KR", "KR", "Daejeon", 36.3356, 127.4601, "#00693E", "https://www.dju.ac.kr", true, 47.0],
  ["pcu-kr", "배재대학교", "Pai Chai University", "培材大学", "培材大学校", "배재대", "South Korea", "KR", "KR", "Daejeon", 36.3207, 127.3666, "#004A8F", "https://www.pcu.ac.kr", false, 45.0],
  ["mokwon", "목원대학교", "Mokwon University", "牧园大学", "牧園大学校", "목원대", "South Korea", "KR", "KR", "Daejeon", 36.3266, 127.3388, "#8C1D40", "https://www.mokwon.ac.kr", false, 44.0],
  ["wsu-kr", "우송대학교", "Woosong University", "又松大学", "又松大学校", "우송대", "South Korea", "KR", "KR", "Daejeon", 36.3372, 127.4461, "#003B71", "https://www.wsu.ac.kr", false, 47.0],
  ["cju-kr", "청주대학교", "Cheongju University", "清州大学", "清州大学校", "청주대", "South Korea", "KR", "KR", "Cheongju", 36.6521, 127.4950, "#004B87", "https://www.cju.ac.kr", false, 46.0],
  ["seowon", "서원대학교", "Seowon University", "西原大学", "西原大学校", "서원대", "South Korea", "KR", "KR", "Cheongju", 36.6251, 127.4793, "#005BAC", "https://www.seowon.ac.kr", false, 44.0],
  ["semyung", "세명대학교", "Semyung University", "世明大学", "世明大学校", "세명대", "South Korea", "KR", "KR", "Jecheon", 37.1774, 128.1947, "#00693E", "https://www.semyung.ac.kr", true, 45.0],
  ["daegu-u", "대구대학교", "Daegu University", "大邱大学", "大邱大学校", "대구대", "South Korea", "KR", "KR", "Gyeongsan", 35.9016, 128.8482, "#00693E", "https://www.daegu.ac.kr", false, 47.0],
  ["cu-kr", "대구가톨릭대학교", "Daegu Catholic University", "大邱天主教大学", "大邱カトリック大学校", "대구가톨릭대", "South Korea", "KR", "KR", "Gyeongsan", 35.9125, 128.8077, "#004A8F", "https://www.cu.ac.kr", true, 50.0],
  ["dhu-kr", "대구한의대학교", "Daegu Haany University", "大邱韩医大学", "大邱韓医大学校", "대구한의대", "South Korea", "KR", "KR", "Gyeongsan", 35.8253, 128.7547, "#00693E", "https://www.dhu.ac.kr", true, 48.0],
  ["ks-kr", "경성대학교", "Kyungsung University", "庆星大学", "慶星大学校", "경성대", "South Korea", "KR", "KR", "Busan", 35.1394, 129.0984, "#003B71", "https://kscms.ks.ac.kr", false, 48.0],
  ["bufs", "부산외국어대학교", "Busan University of Foreign Studies", "釜山外国语大学", "釜山外国語大学校", "부산외대", "South Korea", "KR", "KR", "Busan", 35.2672, 129.0790, "#004B87", "https://www.bufs.ac.kr", false, 47.0],
  ["silla-u", "신라대학교", "Silla University", "新罗大学", "新羅大学校", "신라대", "South Korea", "KR", "KR", "Busan", 35.1684, 128.9958, "#8C1D40", "https://www.silla.ac.kr", false, 44.0],
  ["kyungnam", "경남대학교", "Kyungnam University", "庆南大学", "慶南大学校", "경남대", "South Korea", "KR", "KR", "Changwon", 35.1803, 128.5542, "#003B71", "https://www.kyungnam.ac.kr", false, 46.0],
  ["jj-kr", "전주대학교", "Jeonju University", "全州大学", "全州大学校", "전주대", "South Korea", "KR", "KR", "Jeonju", 35.8147, 127.0897, "#004A98", "https://www.jj.ac.kr", false, 46.0],
  ["woosuk", "우석대학교", "Woosuk University", "又石大学", "又石大学校", "우석대", "South Korea", "KR", "KR", "Wanju", 35.9102, 127.0683, "#00693E", "https://www.woosuk.ac.kr", true, 45.0],
  ["honam-u", "호남대학교", "Honam University", "湖南大学(韩国)", "湖南大学校", "호남대", "South Korea", "KR", "KR", "Gwangju", 35.1510, 126.7689, "#005BAC", "https://www.honam.ac.kr", false, 44.0],
  ["dongshin", "동신대학교", "Dongshin University", "东新大学", "東新大学校", "동신대", "South Korea", "KR", "KR", "Naju", 35.0528, 126.7185, "#004B87", "https://www.dsu.ac.kr", true, 45.0],
  ["hanseo", "한서대학교", "Hanseo University", "韩瑞大学", "韓瑞大学校", "한서대", "South Korea", "KR", "KR", "Seosan", 36.6908, 126.5841, "#004A8F", "https://www.hanseo.ac.kr", false, 49.0],
  ["hallym-poly", "경동대학교", "Kyungdong University", "京畿/京洞大学", "京東大学校", "경동대", "South Korea", "KR", "KR", "Goseong", 38.2820, 128.5453, "#005BAC", "https://www.kduniv.ac.kr", false, 44.0],

  // ==================== 🇯🇵 JAPAN (+88 National, Public, GMARCH/日東駒専/四工大/成成明学/医科/美大) ====================
  ["tgu-jp", "도쿄학예대학교", "Tokyo Gakugei University", "东京学艺大学", "東京学芸大学", "東京学芸大", "Japan", "JP", "JP", "Koganei, Tokyo", 35.7062, 139.4892, "#004B87", "https://www.u-gakugei.ac.jp/english", false, 63.0],
  ["tuat-jp", "도쿄농공대학교", "Tokyo University of Agriculture and Technology", "东京农工大学", "東京農工大学", "東京農工大", "Japan", "JP", "JP", "Fuchu, Tokyo", 35.6838, 139.4792, "#00693E", "https://www.tuat.ac.jp/en", false, 65.0],
  ["tumst-jp", "도쿄해양대학교", "Tokyo University of Marine Science and Technology", "东京海洋大学", "東京海洋大学", "東京海洋大", "Japan", "JP", "JP", "Tokyo", 35.6263, 139.7476, "#005BAC", "https://www.kaiyodai.ac.jp/english", false, 61.0],
  ["geidai-jp", "도쿄예술대학교", "Tokyo University of the Arts", "东京艺术大学", "東京藝術大学", "東京藝大", "Japan", "JP", "JP", "Tokyo", 35.7193, 139.7725, "#1E1E1E", "https://www.geidai.ac.jp/english", false, 78.0],
  ["uec-jp", "전기통신대학교", "The University of Electro-Communications", "电气通信大学", "電気通信大学", "電通大", "Japan", "JP", "JP", "Chofu, Tokyo", 35.6562, 139.5440, "#003B71", "https://www.uec.ac.jp/eng", false, 62.0],
  ["saitama-u", "사이타마 대학교", "Saitama University", "埼玉大学", "埼玉大学", "埼玉大", "Japan", "JP", "JP", "Saitama", 35.8626, 139.6075, "#00693E", "https://en.saitama-u.ac.jp", false, 59.0],
  ["ibaraki-u", "이바라키 대학교", "Ibaraki University", "茨城大学", "茨城大学", "茨城大", "Japan", "JP", "JP", "Mito", 36.4017, 140.4426, "#004B87", "https://www.ibaraki.ac.jp/en", false, 56.0],
  ["utsunomiya-u", "우쓰노미야 대학교", "Utsunomiya University", "宇都宫大学", "宇都宮大学", "宇都宮大", "Japan", "JP", "JP", "Utsunomiya", 36.5504, 139.9293, "#00693E", "https://www.utsunomiya-u.ac.jp/en", false, 56.0],
  ["gunma-u", "군마 대학교", "Gunma University", "群马大学", "群馬大学", "群馬大", "Japan", "JP", "JP", "Maebashi", 36.4307, 139.0457, "#004A8F", "https://www.gunma-u.ac.jp/english", true, 57.0],
  ["toyama-u", "도야마 대학교", "University of Toyama", "富山大学", "富山大学", "富山大", "Japan", "JP", "JP", "Toyama", 36.6987, 137.1872, "#005BAC", "https://www.u-toyama.ac.jp/en", true, 57.0],
  ["fukui-u", "후쿠이 대학교", "University of Fukui", "福井大学", "福井大学", "福井大", "Japan", "JP", "JP", "Fukui", 36.0777, 136.2121, "#004B87", "https://www.u-fukui.ac.jp/eng", true, 56.0],
  ["yamanashi-u", "야마나시 대학교", "University of Yamanashi", "山梨大学", "山梨大学", "山梨大", "Japan", "JP", "JP", "Kofu", 35.6788, 138.5724, "#003B71", "https://www.yamanashi.ac.jp/en", true, 56.0],
  ["gifu-u", "기후 대학교", "Gifu University", "岐阜大学", "岐阜大学", "岐阜大", "Japan", "JP", "JP", "Gifu", 35.4646, 136.7376, "#00693E", "https://www.gifu-u.ac.jp/en", true, 58.0],
  ["shizuoka-u", "시즈오카 대학교", "Shizuoka University", "静冈大学", "静岡大学", "静岡大", "Japan", "JP", "JP", "Shizuoka", 34.9647, 138.4328, "#004A98", "https://www.shizuoka.ac.jp/english", false, 58.0],
  ["mie-u", "미에 대학교", "Mie University", "三重大学", "三重大学", "三重大", "Japan", "JP", "JP", "Tsu", 34.7458, 136.5244, "#00693E", "https://www.mie-u.ac.jp/en", true, 57.0],
  ["shiga-u", "시가 대학교", "Shiga University", "滋贺大学", "滋賀大学", "滋賀大", "Japan", "JP", "JP", "Hikone", 35.2804, 136.2463, "#004B87", "https://www.shiga-u.ac.jp/english", false, 59.0],
  ["kit-jp", "교토공예섬유대학교", "Kyoto Institute of Technology", "京都工艺纤维大学", "京都工芸繊維大学", "京工繊", "Japan", "JP", "JP", "Kyoto", 35.0493, 135.7824, "#003B71", "https://www.kit.ac.jp/en", false, 64.0],
  ["nara-wu", "나라여자대학교", "Nara Women's University", "奈良女子大学", "奈良女子大学", "奈良女子大", "Japan", "JP", "JP", "Nara", 34.6877, 135.8294, "#6B3FA0", "https://www.nara-wu.ac.jp/nwu/en", false, 63.0],
  ["wakayama-u", "와카야마 대학교", "Wakayama University", "和歌山大学", "和歌山大学", "和歌山大", "Japan", "JP", "JP", "Wakayama", 34.2659, 135.1520, "#005BAC", "https://www.wakayama-u.ac.jp/en", false, 56.0],
  ["tottori-u", "돗토리 대학교", "Tottori University", "鸟取大学", "鳥取大学", "鳥取大", "Japan", "JP", "JP", "Tottori", 35.5149, 134.1714, "#00693E", "https://www.tottori-u.ac.jp/english", true, 56.0],
  ["shimane-u", "시마네 대학교", "Shimane University", "岛根大学", "島根大学", "島根大", "Japan", "JP", "JP", "Matsue", 35.4877, 133.0689, "#004A8F", "https://www.shimane-u.ac.jp/en", true, 55.0],
  ["yamaguchi-u", "야마구치 대학교", "Yamaguchi University", "山口大学", "山口大学", "山口大", "Japan", "JP", "JP", "Yamaguchi", 34.1494, 131.4682, "#005BAC", "https://www.yamaguchi-u.ac.jp/english", true, 57.0],
  ["tokushima-u", "도쿠시마 대학교", "Tokushima University", "德岛大学", "徳島大学", "徳島大", "Japan", "JP", "JP", "Tokushima", 34.0792, 134.5608, "#004B87", "https://www.tokushima-u.ac.jp/e", true, 57.0],
  ["kagawa-u", "가가와 대학교", "Kagawa University", "香川大学", "香川大学", "香川大", "Japan", "JP", "JP", "Takamatsu", 34.3422, 134.0355, "#00693E", "https://www.kagawa-u.ac.jp/en", true, 56.0],
  ["ehime-u", "에히메 대학교", "Ehime University", "爱媛大学", "愛媛大学", "愛媛大", "Japan", "JP", "JP", "Matsuyama", 33.8501, 132.7720, "#005BAC", "https://www.ehime-u.ac.jp/en_e", true, 56.0],
  ["kochi-u", "고치 대학교", "Kochi University", "高知大学", "高知大学", "高知大", "Japan", "JP", "JP", "Kochi", 33.5488, 133.4892, "#004B87", "https://www.kochi-u.ac.jp/english", true, 55.0],
  ["saga-u", "사가 대학교", "Saga University", "佐贺大学", "佐賀大学", "佐賀大", "Japan", "JP", "JP", "Saga", 33.2427, 130.2903, "#004A8F", "https://www.saga-u.ac.jp/english", true, 55.0],
  ["oita-u", "오이타 대학교", "Oita University", "大分大学", "大分大学", "大分大", "Japan", "JP", "JP", "Oita", 33.1753, 131.6134, "#005BAC", "https://www.oita-u.ac.jp/english", true, 55.0],
  ["miyazaki-u", "미야자키 대학교", "University of Miyazaki", "宫崎大学", "宮崎大学", "宮崎大", "Japan", "JP", "JP", "Miyazaki", 31.8295, 131.4136, "#00693E", "https://www.miyazaki-u.ac.jp/english", true, 55.0],
  ["kagoshima-u", "가고시마 대학교", "Kagoshima University", "鹿儿岛大学", "鹿児島大学", "鹿児島大", "Japan", "JP", "JP", "Kagoshima", 31.5718, 130.5453, "#004B87", "https://www.kagoshima-u.ac.jp/en", true, 56.0],
  ["ryukyu-u", "류큐 대학교", "University of the Ryukyus", "琉球大学", "琉球大学", "琉球大", "Japan", "JP", "JP", "Nishihara, Okinawa", 26.2504, 127.7662, "#005BAC", "https://www.u-ryukyu.ac.jp/en", true, 56.0],
  ["nitech-jp", "나고야공업대학교", "Nagoya Institute of Technology", "名古屋工业大学", "名古屋工業大学", "名工大", "Japan", "JP", "JP", "Nagoya", 35.1569, 136.9248, "#003B71", "https://www.nitech.ac.jp/eng", false, 64.0],
  ["kyutech-jp", "규슈공업대학교", "Kyushu Institute of Technology", "九州工业大学", "九州工業大学", "九工大", "Japan", "JP", "JP", "Kitakyushu", 33.8939, 130.8400, "#004A8F", "https://www.kyutech.ac.jp/english", false, 61.0],
  ["tut-jp", "도요하시기술과학대학교", "Toyohashi University of Technology", "丰桥技术科学大学", "豊橋技術科学大学", "豊橋技科大", "Japan", "JP", "JP", "Toyohashi", 34.7020, 137.4085, "#005BAC", "https://www.tut.ac.jp/english", false, 59.0],
  ["nagaoka-ut", "나가오카기술과학대학교", "Nagaoka University of Technology", "长冈技术科学大学", "長岡技術科学大学", "長岡技科大", "Japan", "JP", "JP", "Nagaoka", 37.4247, 138.7782, "#004B87", "https://www.nagaokaut.ac.jp/e", false, 58.0],
  ["hirosaki-u", "히로사키 대학교", "Hirosaki University", "弘前大学", "弘前大学", "弘前大", "Japan", "JP", "JP", "Hirosaki", 40.5892, 140.4730, "#00693E", "https://www.hirosaki-u.ac.jp/en", true, 56.0],
  ["iwate-u", "이와테 대학교", "Iwate University", "岩手大学", "岩手大学", "岩手大", "Japan", "JP", "JP", "Morioka", 39.7131, 141.1370, "#004A8F", "https://www.iwate-u.ac.jp/english", false, 55.0],
  ["yamagata-u", "야마가타 대학교", "Yamagata University", "山形大学", "山形大学", "山形大", "Japan", "JP", "JP", "Yamagata", 38.2452, 140.3502, "#005BAC", "https://www.yamagata-u.ac.jp/en", true, 56.0],
  ["fukushima-u", "후쿠시마 대학교", "Fukushima University", "福岛大学", "福島大学", "福島大", "Japan", "JP", "JP", "Fukushima", 37.6833, 140.4535, "#00693E", "https://www.fukushima-u.ac.jp/english", false, 54.0],
  ["otaru-uc", "오타루상과대학교", "Otaru University of Commerce", "小樽商科大学", "小樽商科大学", "小樽商大", "Japan", "JP", "JP", "Otaru", 43.1904, 140.9801, "#003B71", "https://www.otaru-uc.ac.jp/en", false, 59.0],
  ["muroran-it", "무로란공업대학교", "Muroran Institute of Technology", "室兰工业大学", "室蘭工業大学", "室蘭工大", "Japan", "JP", "JP", "Muroran", 42.3789, 141.0338, "#004B87", "https://muroran-it.ac.jp/en", false, 55.0],
  ["aiu-jp", "국제교양대학교 (AIU)", "Akita International University", "国际教养大学", "国際教養大学", "AIU", "Japan", "JP", "JP", "Akita", 39.6275, 140.1945, "#003C71", "https://web.aiu.ac.jp/en", false, 68.0],
  ["aizu-u", "아이즈 대학교", "University of Aizu", "会津大学", "会津大学", "会津大", "Japan", "JP", "JP", "Aizuwakamatsu", 37.5236, 139.9377, "#005BAC", "https://u-aizu.ac.jp/en", false, 58.0],
  ["u-hyogo", "효고현립대학교", "University of Hyogo", "兵库县立大学", "兵庫県立大学", "兵庫県立大", "Japan", "JP", "JP", "Kobe", 34.6820, 135.0604, "#004A8F", "https://www.u-hyogo.ac.jp/english", false, 60.0],
  ["ncu-jp", "나고야시립대학교", "Nagoya City University", "名古屋市立大学", "名古屋市立大学", "名市大", "Japan", "JP", "JP", "Nagoya", 35.1387, 136.9347, "#003B71", "https://www.nagoya-cu.ac.jp/english", true, 63.0],
  ["kpu-jp", "교토부립대학교", "Kyoto Prefectural University", "京都府立大学", "京都府立大学", "京都府立大", "Japan", "JP", "JP", "Kyoto", 35.0485, 135.7647, "#00693E", "https://www.kpu.ac.jp/english", false, 61.0],
  ["u-shizuoka-ken", "시즈오카현립대학교", "University of Shizuoka", "静冈县立大学", "静岡県立大学", "静岡県立大", "Japan", "JP", "JP", "Shizuoka", 34.9969, 138.4454, "#005BAC", "https://www.u-shizuoka-ken.ac.jp/en", false, 59.0],
  ["kitakyu-u", "기타큐슈시립대학교", "The University of Kitakyushu", "北九州市立大学", "北九州市立大学", "北九大", "Japan", "JP", "JP", "Kitakyushu", 33.8428, 130.8758, "#004B87", "https://www.kitakyu-u.ac.jp/env/en", false, 57.0],
  ["oist-jp", "오키나와 과학기술대학원대학교 (OIST)", "Okinawa Institute of Science and Technology", "冲绳科学技术大学院大学", "沖縄科学技術大学院大学", "OIST", "Japan", "JP", "JP", "Onna, Okinawa", 26.4622, 127.8312, "#C8102E", "https://www.oist.jp", false, 77.0],
  // Major Private Universities (日東駒専, 成成明学獨國武, 四工大, 女子大, 医科, 美大)
  ["nihon-u", "니혼 대학교", "Nihon University", "日本大学", "日本大学", "日本大", "Japan", "JP", "JP", "Tokyo", 35.6914, 139.7405, "#E31937", "https://www.nihon-u.ac.jp/en", true, 48.0],
  ["komazawa-u", "고마자와 대학교", "Komazawa University", "驹泽大学", "駒澤大学", "駒澤大", "Japan", "JP", "JP", "Tokyo", 35.6295, 139.6606, "#5C2D91", "https://www.komazawa-u.ac.jp/english", false, 45.0],
  ["senshu-u", "센슈 대학교", "Senshu University", "专修大学", "専修大学", "専修大", "Japan", "JP", "JP", "Tokyo", 35.6976, 139.7524, "#00693E", "https://www.senshu-u.ac.jp/english", false, 45.0],
  ["seijo-u", "세이조 대학교", "Seijo University", "成城大学", "成城大学", "成城大", "Japan", "JP", "JP", "Tokyo", 35.6416, 139.5993, "#8C1D40", "https://www.seijo.ac.jp/en", false, 48.0],
  ["meijigakuin", "메이지가쿠인 대학교", "Meiji Gakuin University", "明治学院大学", "明治学院大学", "明治学院大", "Japan", "JP", "JP", "Tokyo", 35.6373, 139.7327, "#FDB913", "https://www.meijigakuin.ac.jp/en", false, 49.0],
  ["dokkyo-u", "돗쿄 대학교", "Dokkyo University", "独协大学", "獨協大学", "獨協大", "Japan", "JP", "JP", "Soka, Saitama", 35.8403, 139.7988, "#003B71", "https://www.dokkyo.ac.jp/english", false, 47.0],
  ["kokugakuin", "고쿠가쿠인 대학교", "Kokugakuin University", "国学院大学", "國學院大學", "國學院大", "Japan", "JP", "JP", "Tokyo", 35.6561, 139.7116, "#5C2D91", "https://www.kokugakuin.ac.jp/en", false, 48.0],
  ["musashi-u", "무사시 대학교", "Musashi University", "武藏大学", "武蔵大学", "武蔵大", "Japan", "JP", "JP", "Tokyo", 35.7366, 139.6713, "#00693E", "https://www.musashi.ac.jp/english", false, 48.0],
  ["tcu-jp", "도쿄도시대학교", "Tokyo City University", "东京都市大学", "東京都市大学", "東京都市大", "Japan", "JP", "JP", "Tokyo", 35.6050, 139.6502, "#005BAC", "https://www.tcu.ac.jp/english", false, 49.0],
  ["dendai-jp", "도쿄전기대학교", "Tokyo Denki University", "东京电机大学", "東京電機大学", "東京電機大", "Japan", "JP", "JP", "Tokyo", 35.7483, 139.8065, "#004B87", "https://www.dendai.ac.jp/en", false, 48.0],
  ["kogakuin-jp", "고가쿠인 대학교", "Kogakuin University", "工学院大学", "工学院大学", "工学院大", "Japan", "JP", "JP", "Tokyo", 35.6914, 139.6952, "#003B71", "https://www.kogakuin.ac.jp/english", false, 48.0],
  ["tsuda-jp", "쓰다주쿠 대학교", "Tsuda University", "津田塾大学", "津田塾大学", "津田塾大", "Japan", "JP", "JP", "Kodaira, Tokyo", 35.7248, 139.4611, "#6B3FA0", "https://www.tsuda.ac.jp/en", false, 53.0],
  ["twcu-jp", "도쿄여자대학교", "Tokyo Woman's Christian University", "东京女子大学", "東京女子大学", "東京女子大", "Japan", "JP", "JP", "Tokyo", 35.7107, 139.5939, "#004A8F", "https://www.twcu.ac.jp/main/english", false, 52.0],
  ["jwu-jp", "일본여자대학교", "Japan Women's University", "日本女子大学", "日本女子大学", "日本女子大", "Japan", "JP", "JP", "Tokyo", 35.7176, 139.7213, "#8C1D40", "https://www.jwu.ac.jp/eng", false, 52.0],
  ["juntendo", "준텐도 대학교", "Juntendo University", "顺天堂大学", "順天堂大学", "順天堂大", "Japan", "JP", "JP", "Tokyo", 35.7026, 139.7615, "#8C1D40", "https://www.juntendo.ac.jp/english", true, 64.0],
  ["jikei-jp", "도쿄지케이카이 의과대학교", "The Jikei University School of Medicine", "东京慈惠会医科大学", "東京慈恵会医科大学", "慈恵医大", "Japan", "JP", "JP", "Tokyo", 35.6621, 139.7536, "#003B71", "https://www.jikei.ac.jp/eng", true, 67.0],
  ["nms-jp", "니혼의과대학교", "Nippon Medical School", "日本医科大学", "日本医科大学", "日本医科大", "Japan", "JP", "JP", "Tokyo", 35.7204, 139.7615, "#8C1D40", "https://www.nms.ac.jp/en", true, 65.0],
  ["kitasato", "기타사토 대학교", "Kitasato University", "北里大学", "北里大学", "北里大", "Japan", "JP", "JP", "Tokyo", 35.6431, 139.7276, "#005BAC", "https://www.kitasato-u.ac.jp/en", true, 54.0],
  ["toho-u", "도호 대학교", "Toho University", "东邦大学", "東邦大学", "東邦大", "Japan", "JP", "JP", "Tokyo", 35.5718, 139.7229, "#004B87", "https://www.toho-u.ac.jp/english", true, 54.0],
  ["showa-u", "쇼와 대학교", "Showa University", "昭和大学", "昭和大学", "昭和大", "Japan", "JP", "JP", "Tokyo", 35.6095, 139.7042, "#8C1D40", "https://www.showa-u.ac.jp/en", true, 57.0],
  ["tokai-u", "도카이 대학교", "Tokai University", "东海大学", "東海大学", "東海大", "Japan", "JP", "JP", "Hiratsuka", 35.3652, 139.2741, "#004A98", "https://www.u-tokai.ac.jp/en", true, 47.0],
  ["teikyo-u", "데이쿄 대학교", "Teikyo University", "帝京大学", "帝京大学", "帝京大", "Japan", "JP", "JP", "Tokyo", 35.7606, 139.7114, "#003B71", "https://www.teikyo-u.ac.jp/en", true, 47.0],
  ["ryukoku-u", "류코쿠 대학교", "Ryukoku University", "龙谷大学", "龍谷大学", "龍谷大", "Japan", "JP", "JP", "Kyoto", 34.9628, 135.7694, "#8C1D40", "https://www.ryukoku.ac.jp/english2", false, 47.0],
  ["kyoto-su", "교토산업대학교", "Kyoto Sangyo University", "京都产业大学", "京都産業大学", "京産大", "Japan", "JP", "JP", "Kyoto", 35.0694, 135.7580, "#004B87", "https://www.kyoto-su.ac.jp/english", false, 46.0],
  ["konan-u", "고난 대학교", "Konan University", "甲南大学", "甲南大学", "甲南大", "Japan", "JP", "JP", "Kobe", 34.7277, 135.2683, "#8C1D40", "https://www.konan-u.ac.jp/english", false, 47.0],
  ["fukuoka-u", "후쿠오카 대학교", "Fukuoka University", "福冈大学", "福岡大学", "福岡大", "Japan", "JP", "JP", "Fukuoka", 33.5488, 130.3627, "#8C1D40", "https://www.fukuoka-u.ac.jp/english", true, 48.0],
  ["seinan-gu", "세이난가쿠인 대학교", "Seinan Gakuin University", "西南学院大学", "西南学院大学", "西南学院大", "Japan", "JP", "JP", "Fukuoka", 33.5836, 130.3522, "#00693E", "https://www.seinan-gu.ac.jp/eng", false, 50.0],
  ["meijo-u", "메이조 대학교", "Meijo University", "名城大学", "名城大学", "名城大", "Japan", "JP", "JP", "Nagoya", 35.1342, 136.9765, "#8C1D40", "https://www.meijo-u.ac.jp/english", false, 50.0],
  ["kanagawa-u", "가나가와 대학교", "Kanagawa University", "神奈川大学", "神奈川大学", "神奈川大", "Japan", "JP", "JP", "Yokohama", 35.4856, 139.6213, "#003B71", "https://www.kanagawa-u.ac.jp/english", false, 46.0],
  ["soka-u", "소카 대학교", "Soka University", "创价大学", "創価大学", "創価大", "Japan", "JP", "JP", "Hachioji, Tokyo", 35.6914, 139.3275, "#005BAC", "https://www.soka.ac.jp/en", false, 47.0],
  ["tamabi", "타마미술대학교", "Tama Art University", "多摩美术大学", "多摩美術大学", "多摩美", "Japan", "JP", "JP", "Tokyo", 35.6122, 139.3490, "#1E1E1E", "https://www.tamabi.ac.jp/english", false, 60.0],
  ["musabi", "무사시노미술대학교", "Musashino Art University", "武藏野美术大学", "武蔵野美術大学", "ムサビ", "Japan", "JP", "JP", "Kodaira, Tokyo", 35.7240, 139.4488, "#1E1E1E", "https://www.musabi.ac.jp/english", false, 60.0],
  ["tnd-jp", "도쿄농업대학교", "Tokyo University of Agriculture", "东京农业大学", "東京農業大学", "東京農大", "Japan", "JP", "JP", "Tokyo", 35.6423, 139.6317, "#00693E", "https://www.nodai.ac.jp/english", false, 48.0],
  ["tohoku-gakuin", "도호쿠가쿠인 대학교", "Tohoku Gakuin University", "东北学院大学", "東北学院大学", "東北学院大", "Japan", "JP", "JP", "Sendai", 38.2528, 140.8759, "#003B71", "https://www.tohoku-gakuin.ac.jp/en", false, 45.0],
  ["chukyo-u", "주쿄 대학교", "Chukyo University", "中京大学", "中京大学", "中京大", "Japan", "JP", "JP", "Nagoya", 35.1381, 136.9633, "#004B87", "https://www.chukyo-u.ac.jp/english", false, 47.0],

  // ==================== 🇨🇳 CHINA (+95 ALL Project 985 / 211 / Double First-Class + Sino-Foreign + HK/MO/TW) ====================
  ["neu-cn", "둥베이 대학교 (동북대)", "Northeastern University (China)", "东北大学", "東北大学(中国)", "东北大学", "China", "CN", "CN", "Shenyang", 41.7662, 123.4184, "#004B87", "https://english.neu.edu.cn", false, 65.0],
  ["ouc-cn", "중국해양대학교", "Ocean University of China", "中国海洋大学", "中国海洋大学", "中国海大", "China", "CN", "CN", "Qingdao", 36.1610, 120.4946, "#005BAC", "https://eweb.ouc.edu.cn", false, 64.0],
  ["muc-cn", "중앙민족대학교", "Minzu University of China", "中央民族大学", "中央民族大学", "中央民大", "China", "CN", "CN", "Beijing", 39.9510, 116.3202, "#8C1D40", "https://english.muc.edu.cn", false, 63.0],
  ["nwafu-cn", "서북농림과학기술대학교", "Northwest A&F University", "西北农林科技大学", "西北農林科技大学", "西北农林", "China", "CN", "CN", "Yangling", 34.2623, 108.0695, "#00693E", "https://en.nwafu.edu.cn", false, 61.0],
  ["cupl-cn", "중국정법대학교", "China University of Political Science and Law", "中国政法大学", "中国政法大学", "中国政法", "China", "CN", "CN", "Beijing", 39.9631, 116.3468, "#003B71", "https://en.cupl.edu.cn", false, 70.0],
  ["cufe-cn", "중앙재경대학교", "Central University of Finance and Economics", "中央财经大学", "中央財経大学", "中央财经", "China", "CN", "CN", "Beijing", 39.9587, 116.3422, "#004B87", "https://en.cufe.edu.cn", false, 70.0],
  ["sufe-cn", "상하이재경대학교", "Shanghai University of Finance and Economics", "上海财经大学", "上海財経大学", "上海财经", "China", "CN", "CN", "Shanghai", 31.3067, 121.4981, "#003875", "https://english.sufe.edu.cn", false, 72.0],
  ["uibe-cn", "대외경제무역대학교", "University of International Business and Economics", "对外经济贸易大学", "対外経済貿易大学", "对外经贸", "China", "CN", "CN", "Beijing", 39.9794, 116.4258, "#004A8F", "https://english.uibe.edu.cn", false, 69.0],
  ["zuel-cn", "중남재경정법대학교", "Zhongnan University of Economics and Law", "中南财经政法大学", "中南財経政法大学", "中南财大", "China", "CN", "CN", "Wuhan", 30.4743, 114.3832, "#004B87", "https://english.zuel.edu.cn", false, 64.0],
  ["swufe-cn", "서남재경대학교", "Southwestern University of Finance and Economics", "西南财经大学", "西南財経大学", "西南财大", "China", "CN", "CN", "Chengdu", 30.6844, 103.8165, "#003B71", "https://e.swufe.edu.cn", false, 64.0],
  ["bfsu-cn", "베이징외국어대학교", "Beijing Foreign Studies University", "北京外国语大学", "北京外国語大学", "北外", "China", "CN", "CN", "Beijing", 39.9547, 116.3106, "#8C1D40", "https://en.bfsu.edu.cn", false, 68.0],
  ["sisu-cn", "상하이외국어대학교", "Shanghai International Studies University", "上海外国语大学", "上海外国語大学", "上外", "China", "CN", "CN", "Shanghai", 31.2775, 121.4846, "#004A8F", "https://en.shisu.edu.cn", false, 67.0],
  ["cuc-cn", "중국전매대학교", "Communication University of China", "中国传媒大学", "中国伝媒大学", "中传", "China", "CN", "CN", "Beijing", 39.9126, 116.5567, "#C8102E", "https://en.cuc.edu.cn", false, 66.0],
  ["bupt-cn", "베이징우전대학교 (BUPT)", "Beijing University of Posts and Telecommunications", "北京邮电大学", "北京郵電大学", "北邮", "China", "CN", "CN", "Beijing", 39.9614, 116.3581, "#004B87", "https://english.bupt.edu.cn", false, 70.0],
  ["bjtu-cn", "베이징교통대학교", "Beijing Jiaotong University", "北京交通大学", "北京交通大学", "北交大", "China", "CN", "CN", "Beijing", 39.9514, 116.3422, "#003B71", "https://en.bjtu.edu.cn", false, 65.0],
  ["ustb-cn", "베이징과학기술대학교", "University of Science and Technology Beijing", "北京科技大学", "北京科技大学", "北科大", "China", "CN", "CN", "Beijing", 39.9901, 116.3596, "#005BAC", "https://en.ustb.edu.cn", false, 65.0],
  ["buct-cn", "베이징화공대학교", "Beijing University of Chemical Technology", "北京化工大学", "北京化工大学", "北化", "China", "CN", "CN", "Beijing", 39.9718, 116.4220, "#004B87", "https://english.buct.edu.cn", false, 62.0],
  ["bjfu-cn", "베이징임업대학교", "Beijing Forestry University", "北京林业大学", "北京林業大学", "北林", "China", "CN", "CN", "Beijing", 40.0020, 116.3446, "#00693E", "https://en.bjfu.edu.cn", false, 61.0],
  ["bjut-cn", "베이징공업대학교", "Beijing University of Technology", "北京工业大学", "北京工業大学", "北工大", "China", "CN", "CN", "Beijing", 39.8750, 116.4800, "#005BAC", "https://english.bjut.edu.cn", false, 63.0],
  ["ncepu-cn", "화북전력대학교", "North China Electric Power University", "华北电力大学", "華北電力大学", "华电", "China", "CN", "CN", "Beijing", 40.0894, 116.3106, "#004A8F", "https://english.ncepu.edu.cn", false, 63.0],
  ["nenu-cn", "동북사범대학교", "Northeast Normal University", "东北师范大学", "東北師範大学", "东北师大", "China", "CN", "CN", "Changchun", 43.8617, 125.3314, "#003B71", "https://en.nenu.edu.cn", false, 62.0],
  ["heu-cn", "하얼빈공정대학교", "Harbin Engineering University", "哈尔滨工程大学", "ハルビン工程大学", "哈工程", "China", "CN", "CN", "Harbin", 45.7745, 126.6820, "#004B87", "https://english.hrbeu.edu.cn", false, 65.0],
  ["dmu-cn", "다롄해사대학교", "Dalian Maritime University", "大连海事大学", "大連海事大学", "大海大", "China", "CN", "CN", "Dalian", 38.8706, 121.5290, "#005BAC", "https://english.dlmu.edu.cn", false, 61.0],
  ["ecust-cn", "화동이공대학교", "East China University of Science and Technology", "华东理工大学", "華東理工大学", "华理", "China", "CN", "CN", "Shanghai", 31.1436, 121.4258, "#004A8F", "https://www.ecust.edu.cn/en", false, 66.0],
  ["dhu-cn", "동화대학교", "Donghua University", "东华大学", "東華大学", "东华大学", "China", "CN", "CN", "Shanghai", 31.2044, 121.4168, "#8C1D40", "https://english.dhu.edu.cn", false, 64.0],
  ["shu-cn", "상하이대학교", "Shanghai University", "上海大学", "上海大学", "上海大学", "China", "CN", "CN", "Shanghai", 31.3160, 121.3933, "#004B87", "https://en.shu.edu.cn", true, 65.0],
  ["nuaa-cn", "난징항공항천대학교", "Nanjing University of Aeronautics and Astronautics", "南京航空航天大学", "南京航空航天大学", "南航", "China", "CN", "CN", "Nanjing", 32.0369, 118.8170, "#003B71", "https://iao.nuaa.edu.cn", false, 67.0],
  ["njust-cn", "난징이공대학교", "Nanjing University of Science and Technology", "南京理工大学", "南京理工大学", "南理工", "China", "CN", "CN", "Nanjing", 32.0289, 118.8568, "#5C2D91", "https://english.njust.edu.cn", false, 66.0],
  ["hhu-cn", "허하이 대학교", "Hohai University", "河海大学", "河海大学", "河海大学", "China", "CN", "CN", "Nanjing", 32.0581, 118.7568, "#005BAC", "https://en.hhu.edu.cn", false, 63.0],
  ["njau-cn", "난징농업대학교", "Nanjing Agricultural University", "南京农业大学", "南京農業大学", "南农", "China", "CN", "CN", "Nanjing", 32.0338, 118.8427, "#00693E", "https://english.njau.edu.cn", false, 62.0],
  ["njnu-cn", "난징사범대학교", "Nanjing Normal University", "南京师范大学", "南京師範大学", "南师大", "China", "CN", "CN", "Nanjing", 32.0558, 118.7706, "#00693E", "https://en.njnu.edu.cn", false, 63.0],
  ["cpu-cn", "중국약과대학교", "China Pharmaceutical University", "中国药科大学", "中国薬科大学", "中国药大", "China", "CN", "CN", "Nanjing", 31.9012, 118.9125, "#004B87", "https://en.cpu.edu.cn", true, 63.0],
  ["jiangnan-cn", "장난 대학교", "Jiangnan University", "江南大学", "江南大学", "江南大学", "China", "CN", "CN", "Wuxi", 31.4820, 120.2735, "#004A8F", "https://english.jiangnan.edu.cn", true, 62.0],
  ["cumt-cn", "중국광업대학교", "China University of Mining and Technology", "中国矿业大学", "中国鉱業大学", "中国矿大", "China", "CN", "CN", "Xuzhou", 34.2155, 117.1450, "#003B71", "https://global.cumt.edu.cn", false, 61.0],
  ["hfut-cn", "허페이공업대학교", "Hefei University of Technology", "合肥工业大学", "合肥工業大学", "合工大", "China", "CN", "CN", "Hefei", 31.8442, 117.2950, "#8C1D40", "https://en.hfut.edu.cn", false, 63.0],
  ["ahu-cn", "안후이 대학교", "Anhui University", "安徽大学", "安徽大学", "安徽大学", "China", "CN", "CN", "Hefei", 31.7661, 117.1856, "#004B87", "https://en.ahu.edu.cn", false, 60.0],
  ["fzu-cn", "푸저우 대학교", "Fuzhou University", "福州大学", "福州大学", "福州大学", "China", "CN", "CN", "Fuzhou", 26.0580, 119.1984, "#8C1D40", "https://english.fzu.edu.cn", false, 62.0],
  ["ncu-cn", "난창 대학교", "Nanchang University", "南昌大学", "南昌大学", "南昌大学", "China", "CN", "CN", "Nanchang", 28.6606, 115.8045, "#004A8F", "https://english.ncu.edu.cn", true, 61.0],
  ["upc-cn", "중국석유대학교 (화동)", "China University of Petroleum (East China)", "中国石油大学(华东)", "中国石油大学", "中国石大", "China", "CN", "CN", "Qingdao", 35.9410, 120.1780, "#004B87", "https://english.upc.edu.cn", false, 62.0],
  ["zzu-cn", "정저우 대학교", "Zhengzhou University", "郑州大学", "鄭州大学", "郑州大学", "China", "CN", "CN", "Zhengzhou", 34.8170, 113.5356, "#8C1D40", "https://english.zzu.edu.cn", true, 62.0],
  ["whut-cn", "우한이공대학교", "Wuhan University of Technology", "武汉理工大学", "武漢理工大学", "武汉理工", "China", "CN", "CN", "Wuhan", 30.5208, 114.3490, "#004B87", "https://english.whut.edu.cn", false, 64.0],
  ["hzau-cn", "화중농업대학교", "Huazhong Agricultural University", "华中农业大学", "華中農業大学", "华农", "China", "CN", "CN", "Wuhan", 30.4757, 114.3550, "#00693E", "https://english.hzau.edu.cn", false, 62.0],
  ["ccnu-cn", "화중사범대학교", "Central China Normal University", "华中师范大学", "華中師範大学", "华中师大", "China", "CN", "CN", "Wuhan", 30.5194, 114.3612, "#00693E", "https://english.ccnu.edu.cn", false, 63.0],
  ["cug-cn", "중국지질대학교 (우한)", "China University of Geosciences (Wuhan)", "中国地质大学(武汉)", "中国地質大学", "中国地大", "China", "CN", "CN", "Wuhan", 30.5210, 114.3990, "#004A8F", "https://en.cug.edu.cn", false, 62.0],
  ["hunnu-cn", "후난사범대학교", "Hunan Normal University", "湖南师范大学", "湖南師範大学", "湖南师大", "China", "CN", "CN", "Changsha", 28.1886, 112.9446, "#8C1D40", "https://english.hunnu.edu.cn", true, 61.0],
  ["jnu-cn", "지난 대학교 (광저우)", "Jinan University", "暨南大学", "暨南大学", "暨南大学", "China", "CN", "CN", "Guangzhou", 23.1286, 113.3478, "#004B87", "https://english.jnu.edu.cn", true, 64.0],
  ["scnu-cn", "화남사범대학교", "South China Normal University", "华南师范大学", "華南師範大学", "华南师大", "China", "CN", "CN", "Guangzhou", 23.1394, 113.3508, "#003B71", "https://english.scnu.edu.cn", false, 62.0],
  ["gxu-cn", "광시 대학교", "Guangxi University", "广西大学", "広西大学", "广西大学", "China", "CN", "CN", "Nanning", 22.8435, 108.2886, "#004B87", "https://english.gxu.edu.cn", true, 59.0],
  ["hainanu-cn", "하이난 대학교", "Hainan University", "海南大学", "海南大学", "海南大学", "China", "CN", "CN", "Haikou", 20.0587, 110.3282, "#005BAC", "https://en.hainanu.edu.cn", false, 58.0],
  ["swu-cn", "서남대학교", "Southwest University", "西南大学", "西南大学", "西南大学", "China", "CN", "CN", "Chongqing", 29.8220, 106.4250, "#004B87", "https://en.swu.edu.cn", false, 62.0],
  ["swjtu-cn", "서남교통대학교", "Southwest Jiaotong University", "西南交通大学", "西南交通大学", "西南交大", "China", "CN", "CN", "Chengdu", 30.7640, 103.9870, "#003B71", "https://en.swjtu.edu.cn", false, 63.0],
  ["ynu-cn", "윈난 대학교", "Yunnan University", "云南大学", "雲南大学", "云南大学", "China", "CN", "CN", "Kunming", 25.0566, 102.7026, "#004A8F", "https://english.ynu.edu.cn", true, 61.0],
  ["gzu-cn", "구이저우 대학교", "Guizhou University", "贵州大学", "貴州大学", "贵州大学", "China", "CN", "CN", "Guiyang", 26.4472, 106.6742, "#8C1D40", "https://en.gzu.edu.cn", true, 58.0],
  ["nwu-cn", "서북대학교 (시안)", "Northwest University (China)", "西北大学", "西北大学(中国)", "西北大学", "China", "CN", "CN", "Xi'an", 34.2500, 108.9280, "#004B87", "https://english.nwu.edu.cn", true, 62.0],
  ["xidian-cn", "시안전자과학기술대학교", "Xidian University", "西安电子科技大学", "西安電子科技大学", "西电", "China", "CN", "CN", "Xi'an", 34.2314, 108.9182, "#003B71", "https://en.xidian.edu.cn", false, 67.0],
  ["chd-cn", "창안 대학교", "Chang'an University", "长安大学", "長安大学", "长安大学", "China", "CN", "CN", "Xi'an", 34.2315, 108.9600, "#004B87", "https://en.chd.edu.cn", false, 61.0],
  ["snnu-cn", "산시사범대학교", "Shaanxi Normal University", "陕西师范大学", "陝西師範大学", "陕师大", "China", "CN", "CN", "Xi'an", 34.2057, 108.9522, "#8C1D40", "https://english.snnu.edu.cn", false, 61.0],
  ["xju-cn", "신장 대학교", "Xinjiang University", "新疆大学", "新疆大学", "新疆大学", "China", "CN", "CN", "Urumqi", 43.7676, 87.6143, "#004A8F", "https://en.xju.edu.cn", false, 58.0],
  ["imu-cn", "네이멍구 대학교", "Inner Mongolia University", "内蒙古大学", "内蒙古大学", "内蒙古大", "China", "CN", "CN", "Hohhot", 40.8130, 111.6900, "#004B87", "https://english.imu.edu.cn", false, 58.0],
  ["tyut-cn", "타이위안이공대학교", "Taiyuan University of Technology", "太原理工大学", "太原理工大学", "太原理工", "China", "CN", "CN", "Taiyuan", 37.8617, 112.5219, "#003B71", "https://english.tyut.edu.cn", false, 60.0],
  ["hebut-cn", "허베이공업대학교", "Hebei University of Technology", "河北工业大学", "河北工業大学", "河北工大", "China", "CN", "CN", "Tianjin", 39.2400, 117.0600, "#004B87", "https://english.hebut.edu.cn", false, 60.0],
  ["ccmu-cn", "수도북경의과대학교", "Capital Medical University", "首都医科大学", "首都医科大学", "首医大", "China", "CN", "CN", "Beijing", 39.8667, 116.3536, "#005BAC", "https://english.ccmu.edu.cn", true, 67.0],
  ["njmu-cn", "난징의과대학교", "Nanjing Medical University", "南京医科大学", "南京医科大学", "南医大", "China", "CN", "CN", "Nanjing", 31.9038, 118.8897, "#004B87", "https://english.njmu.edu.cn", true, 65.0],
  ["smu-cn", "남방의과대학교", "Southern Medical University", "南方医科大学", "南方医科大学", "南方医大", "China", "CN", "CN", "Guangzhou", 23.1869, 113.3292, "#004A8F", "https://portal.smu.edu.cn/en", true, 65.0],
  ["pumc-cn", "베이징협화의학원 (PUMC)", "Peking Union Medical College", "北京协和医学院", "北京協和医学院", "北京协和", "China", "CN", "CN", "Beijing", 39.9125, 116.4168, "#00693E", "https://english.pumc.edu.cn", true, 82.0],
  ["cafa-cn", "중앙미술학원 (CAFA)", "Central Academy of Fine Arts", "中央美术学院", "中央美術学院", "央美", "China", "CN", "CN", "Beijing", 39.9829, 116.4650, "#1E1E1E", "https://www.cafa.edu.cn/en", false, 72.0],
  ["ccom-cn", "중앙음악학원 (CCOM)", "Central Conservatory of Music", "中央音乐学院", "中央音楽学院", "央音", "China", "CN", "CN", "Beijing", 39.9036, 116.3642, "#8C1D40", "https://en.ccom.edu.cn", false, 74.0],
  ["bfa-cn", "베이징전영학원 (북경영화학원)", "Beijing Film Academy", "北京电影学院", "北京電影学院", "北电", "China", "CN", "CN", "Beijing", 39.9722, 116.3550, "#1E1E1E", "https://eng.bfa.edu.cn", false, 70.0],
  ["caa-cn", "중국미술학원", "China Academy of Art", "中国美术学院", "中国美術学院", "国美", "China", "CN", "CN", "Hangzhou", 30.2443, 120.1604, "#1E1E1E", "https://en.caa.edu.cn", false, 69.0],
  ["unnc-cn", "닝보 노팅엄 대학교", "University of Nottingham Ningbo China", "宁波诺丁汉大学", "寧波ノッティンガム大学", "宁诺", "China", "CN", "CN", "Ningbo", 29.8012, 121.5597, "#004A8F", "https://www.nottingham.edu.cn/en", false, 61.0],
  ["xjtlu-cn", "시안교통-리버풀 대학교 (XJTLU)", "Xi'an Jiaotong-Liverpool University", "西交利物浦大学", "西交利物浦大学", "西浦", "China", "CN", "CN", "Suzhou", 31.2747, 120.7376, "#212B58", "https://www.xjtlu.edu.cn/en", false, 62.0],
  ["zjut-cn", "저장공업대학교", "Zhejiang University of Technology", "浙江工业大学", "浙江工業大学", "浙工大", "China", "CN", "CN", "Hangzhou", 30.2940, 120.1650, "#004B87", "https://www.zjut.edu.cn/english", false, 60.0],
  ["gdut-cn", "광둥공업대학교", "Guangdong University of Technology", "广东工业大学", "広東工業大学", "广工", "China", "CN", "CN", "Guangzhou", 23.0389, 113.3970, "#005BAC", "https://english.gdut.edu.cn", false, 60.0],
  ["hdu-cn", "항저우전자과학기술대학교", "Hangzhou Dianzi University", "杭州电子科技大学", "杭州電子科技大学", "杭电", "China", "CN", "CN", "Hangzhou", 30.3150, 120.3435, "#004A8F", "https://english.hdu.edu.cn", false, 63.0],
  ["njupt-cn", "난징우전대학교", "Nanjing University of Posts and Telecommunications", "南京邮电大学", "南京郵電大学", "南邮", "China", "CN", "CN", "Nanjing", 32.1140, 118.9320, "#004B87", "https://english.njupt.edu.cn", false, 62.0],
  ["eduhk", "홍콩교육대학교", "The Education University of Hong Kong", "香港教育大学", "香港教育大学", "EdUHK", "Hong Kong", "HK", "ASIA", "Hong Kong", 22.4673, 114.1942, "#00693E", "https://www.eduhk.hk", false, 59.0],
  ["must-mo", "마카오과학기술대학교", "Macau University of Science and Technology", "澳门科技大学", "マカオ科技大学", "MUST", "Macau", "MO", "ASIA", "Macau", 22.1518, 113.5681, "#004B87", "https://www.must.edu.mo/en", true, 60.0],
  ["nsysu-tw", "국립중산대학교 (대만)", "National Sun Yat-sen University", "国立中山大学(台湾)", "国立中山大学", "NSYSU", "Taiwan", "TW", "ASIA", "Kaohsiung", 22.6267, 120.2654, "#004B87", "https://www.nsysu.edu.tw", true, 61.0],
  ["nchu-tw", "국립중흥대학교 (대만)", "National Chung Hsing University", "国立中兴大学", "国立中興大学", "NCHU", "Taiwan", "TW", "ASIA", "Taichung", 24.1235, 120.6753, "#00693E", "https://www.nchu.edu.tw", true, 60.0],
  ["ncu-tw", "국립중앙대학교 (대만)", "National Central University", "国立中央大学", "国立中央大学", "NCU Taiwan", "Taiwan", "TW", "ASIA", "Taoyuan", 24.9681, 121.1953, "#5C2D91", "https://www.ncu.edu.tw/en", false, 61.0],
  ["ntut-tw", "국립타이베이과학기술대학교", "National Taipei University of Technology", "国立台北科技大学", "国立台北科技大学", "Taipei Tech", "Taiwan", "TW", "ASIA", "Taipei", 25.0422, 121.5356, "#004B87", "https://www-en.ntut.edu.tw", false, 61.0],
];

function buildDefaultMajors(hasMedical: boolean): UniversityMajor[] {
  const majors: UniversityMajor[] = [
    { name: "컴퓨터공학", nameEn: "Computer Science", track: "stem" },
    { name: "전기전자공학", nameEn: "Electrical Engineering", track: "stem" },
    { name: "경영학", nameEn: "Business & Management", track: "business" },
    { name: "경제학", nameEn: "Economics", track: "business" },
    { name: "수학·데이터사이언스", nameEn: "Mathematics & Data Science", track: "stem" },
    { name: "국제관계학", nameEn: "International Relations", track: "humanities" },
  ];
  if (hasMedical) {
    majors.unshift({ name: "의학", nameEn: "Medicine", track: "medical" });
  }
  return majors;
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function toUniversityProfile(seed: SeedUniML): UniversityProfile {
  const [slug, ko, en, zh, ja, shortName, country, countryCode, region, city, lat, lng, color, website, hasMedical, yieldRate] = seed;
  const host = getDomain(website);
  const logoUrl = host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128` : undefined;

  return {
    slug,
    name: { ko, en, zh, ja },
    shortName,
    country,
    countryCode,
    region,
    city,
    lat,
    lng,
    color,
    type: region === "KR" ? (ko.includes("국립") || ko.includes("교육대") || ko.includes("사관") || ko.includes("경찰") ? "국립" : "사립") : "해외",
    website,
    hasMedical,
    majors: buildDefaultMajors(hasMedical),
    yieldRate,
    members: Math.round(120 + yieldRate * 4.5),
    logoUrl,
    coverGradient: `linear-gradient(135deg, ${color} 0%, #0F172A 100%)`,
    description: {
      ko: `${city}, ${country}에 위치한 ${ko}(${en})의 동시합격 비교 통계, 입시 정보 및 학생 라운지입니다.`,
      en: `Cross-admit enrollment comparison, admissions overview, and student lounge for ${en} in ${city}, ${country}.`,
      zh: `位于 ${city} 的 ${zh}（${en}）双录取对比统计、招生信息与学生交流社区。`,
      ja: `${city}にある${ja}（${en}）のW合格進学比較、入試情報および学生ラウンジ。`,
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
          ko: `${ko} 2026–2027 학부·대학원 입학 모집요강 안내`,
          en: `${en} 2026–2027 Undergraduate & Graduate Admissions`,
          zh: `${zh} 2026–2027 本科及研究生招生简章`,
          ja: `${ja} 2026–2027 学部・大学院 入試要項案内`,
        },
        summary: {
          ko: `공식 입학처 웹사이트에서 지원 일정, 전형 요건 및 장학금 정보를 확인하세요.`,
          en: `Check application deadlines, requirements, and scholarships on the official admissions portal.`,
          zh: `请在官方招生网站查看申请截止日期、语言要求与奖学金信息。`,
          ja: `公式入試サイトで出願日程・要件・奨学金情報をご確認ください。`,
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
          ko: `${ko} 공식 입학·캠퍼스 포털 바로가기`,
          en: `Explore ${en} official programs and campus news`,
          zh: `访问 ${zh} 官方网站了解最新资讯`,
          ja: `${ja} 公式ポータルで最新情報をチェック`,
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
        searchQuery: region === "KR" ? `${ko} 캠퍼스 투어 브이로그` : region === "JP" ? `${ja} キャンパスツアー` : `${en} campus tour student life`,
        bg: color,
      },
    ],
    freePosts: [
      {
        id: `${slug}-f1`,
        user: "global_guide",
        badge: "Guide",
        title: `${ko} 지원자·합격자 자유 소통 스레드`,
        tag: "자유",
        likes: 5,
        comments: 0,
        createdAt: "2026",
      },
    ],
    lifeQA: [
      {
        id: `${slug}-qa1`,
        q: `${ko} 기숙사 및 캠퍼스 생활 팁이 궁금합니다!`,
        a: `${city} 캠퍼스 기숙사 및 공식 학생지원처 가이드를 참고하고, 재학생 후기를 함께 남겨보세요.`,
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
        title: `${ko} 졸업 후 진로·취업·대학원 진학 정보 공유`,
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
  const existingKo = new Set(existing.map((u) => u.name.ko.replace(/\s+/g, "").toLowerCase()));

  let added = 0;
  const addedByRegion: Record<string, number> = {};

  for (const seed of WAVE3_EAST_ASIA) {
    const slug = seed[0].toLowerCase();
    const koKey = seed[1].replace(/\s+/g, "").toLowerCase();
    const enKey = seed[2].toLowerCase();
    if (existingSlugs.has(slug) || existingEn.has(enKey) || existingKo.has(koKey)) {
      continue;
    }
    const profile = toUniversityProfile(seed);
    existing.push(profile);
    existingSlugs.add(slug);
    existingEn.add(enKey);
    existingKo.add(koKey);
    added++;
    addedByRegion[profile.region] = (addedByRegion[profile.region] || 0) + 1;
  }

  fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), "utf-8");

  const finalByRegion: Record<string, number> = {};
  const countryCodes = new Set<string>();
  for (const u of existing) {
    finalByRegion[u.region] = (finalByRegion[u.region] || 0) + 1;
    countryCodes.add(u.countryCode);
  }

  console.log(
    JSON.stringify(
      {
        added,
        addedByRegion,
        totalUniversities: existing.length,
        totalCountries: countryCodes.size,
        finalByRegion,
      },
      null,
      2
    )
  );
}

main();
