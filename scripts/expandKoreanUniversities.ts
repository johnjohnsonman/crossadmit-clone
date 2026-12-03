import fs from "fs";
import path from "path";
import crypto from "crypto";
import type {
  UniversityProfile,
  UniversityMajor,
  CrossAdmitSubmission,
  AdmissionRecord,
} from "../lib/types";

interface NewKrSchoolSpec {
  slug: string;
  ko: string;
  en: string;
  zh: string;
  ja: string;
  shortName: string;
  city: string;
  lat: number;
  lng: number;
  color: string;
  type: "국립" | "사립";
  website: string;
  hasMedical: boolean;
  englishTrack: boolean;
  gksAvailable: boolean;
  yieldRate: number;
  wikiTitle: string;
  majors: UniversityMajor[];
  aliases: string[];
}

const NEW_KR_SCHOOLS: NewKrSchoolSpec[] = [
  {
    slug: "dongduk",
    ko: "동덕여자대학교",
    en: "Dongduk Women's University",
    zh: "同德女子大学",
    ja: "同徳女子大学校",
    shortName: "동덕여대",
    city: "Seoul",
    lat: 37.6064,
    lng: 127.0422,
    color: "#8B1538",
    type: "사립",
    website: "https://www.dongduk.ac.kr",
    hasMedical: false,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 62,
    wikiTitle: "Dongduk_Women%27s_University",
    majors: [
      { name: "약학과", nameEn: "Pharmacy", track: "medical" },
      { name: "경영학과", nameEn: "Business Administration", track: "business" },
      { name: "컴퓨터학과", nameEn: "Computer Science", track: "stem" },
      { name: "패션디자인학과", nameEn: "Fashion Design", track: "arts" },
    ],
    aliases: ["동덕여대", "동덕여자대학교"],
  },
  {
    slug: "seoultech",
    ko: "서울과학기술대학교",
    en: "Seoul National Univ. of Science & Technology",
    zh: "首尔科学技术大学",
    ja: "ソウル科学技術大学校",
    shortName: "서울과기대",
    city: "Seoul",
    lat: 37.6317,
    lng: 127.0775,
    color: "#003876",
    type: "국립",
    website: "https://www.seoultech.ac.kr",
    hasMedical: false,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 66,
    wikiTitle: "Seoul_National_University_of_Science_and_Technology",
    majors: [
      { name: "컴퓨터공학과", nameEn: "Computer Science", track: "stem" },
      { name: "기계시스템디자인공학과", nameEn: "Mechanical Engineering", track: "stem" },
      { name: "인공지능응용학과", nameEn: "Applied AI", track: "stem" },
      { name: "시각디자인학과", nameEn: "Visual Design", track: "arts" },
    ],
    aliases: ["서울과기대", "서울과학기술대학교", "seoultech"],
  },
  {
    slug: "sungshin",
    ko: "성신여자대학교",
    en: "Sungshin Women's University",
    zh: "诚信女子大学",
    ja: "誠信女子大学校",
    shortName: "성신여대",
    city: "Seoul",
    lat: 37.5913,
    lng: 127.0221,
    color: "#4B2E83",
    type: "사립",
    website: "https://www.sungshin.ac.kr",
    hasMedical: false,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 64,
    wikiTitle: "Sungshin_Women%27s_University",
    majors: [
      { name: "간호학과", nameEn: "Nursing", track: "medical" },
      { name: "AI융합학부", nameEn: "AI Convergence", track: "stem" },
      { name: "심리학과", nameEn: "Psychology", track: "humanities" },
      { name: "경영학부", nameEn: "Business", track: "business" },
    ],
    aliases: ["성신여대", "성신여자대학교"],
  },
  {
    slug: "gachon",
    ko: "가천대학교",
    en: "Gachon University",
    zh: "嘉泉大学",
    ja: "嘉泉大学校",
    shortName: "가천대",
    city: "Seongnam",
    lat: 37.4507,
    lng: 127.1288,
    color: "#004B8D",
    type: "사립",
    website: "https://www.gachon.ac.kr",
    hasMedical: true,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 68,
    wikiTitle: "Gachon_University",
    majors: [
      { name: "의예과", nameEn: "Medicine (Pre-Med)", track: "medical" },
      { name: "한의예과", nameEn: "Korean Medicine", track: "medical" },
      { name: "약학과", nameEn: "Pharmacy", track: "medical" },
      { name: "소프트웨어학과", nameEn: "Software Engineering", track: "stem" },
    ],
    aliases: ["가천대", "가천대학교", "gachon"],
  },
  {
    slug: "kwangwoon",
    ko: "광운대학교",
    en: "Kwangwoon University",
    zh: "光云大学",
    ja: "光雲大学校",
    shortName: "광운대",
    city: "Seoul",
    lat: 37.6194,
    lng: 127.0598,
    color: "#7A0026",
    type: "사립",
    website: "https://www.kw.ac.kr",
    hasMedical: false,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 63,
    wikiTitle: "Kwangwoon_University",
    majors: [
      { name: "전자공학과", nameEn: "Electronic Engineering", track: "stem" },
      { name: "컴퓨터정보공학부", nameEn: "Computer Engineering", track: "stem" },
      { name: "로봇학부", nameEn: "Robotics", track: "stem" },
      { name: "경영학부", nameEn: "Business", track: "business" },
    ],
    aliases: ["광운대", "광운대학교", "kwangwoon"],
  },
  {
    slug: "myongji",
    ko: "명지대학교",
    en: "Myongji University",
    zh: "明知大学",
    ja: "明知大学校",
    shortName: "명지대",
    city: "Seoul",
    lat: 37.5802,
    lng: 126.9235,
    color: "#002B5C",
    type: "사립",
    website: "https://www.mju.ac.kr",
    hasMedical: false,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 60,
    wikiTitle: "Myongji_University",
    majors: [
      { name: "경영학과", nameEn: "Business Administration", track: "business" },
      { name: "건축학부", nameEn: "Architecture", track: "stem" },
      { name: "컴퓨터공학과", nameEn: "Computer Engineering", track: "stem" },
      { name: "디지털미디어학과", nameEn: "Digital Media", track: "humanities" },
    ],
    aliases: ["명지대", "명지대학교", "명지대학교(인문캠)", "명지대학교(자연캠)"],
  },
  {
    slug: "sangmyung",
    ko: "상명대학교",
    en: "Sangmyung University",
    zh: "祥明大学",
    ja: "祥明大学校",
    shortName: "상명대",
    city: "Seoul",
    lat: 37.6026,
    lng: 126.9553,
    color: "#1B365D",
    type: "사립",
    website: "https://www.smu.ac.kr",
    hasMedical: false,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 60,
    wikiTitle: "Sangmyung_University",
    majors: [
      { name: "컴퓨터과학전공", nameEn: "Computer Science", track: "stem" },
      { name: "경영학부", nameEn: "Business", track: "business" },
      { name: "교육학과", nameEn: "Education", track: "humanities" },
      { name: "시각디자인전공", nameEn: "Visual Design", track: "arts" },
    ],
    aliases: ["상명대", "상명대학교", "상명대학교(서울캠)", "상명대학교(천안캠)"],
  },
  {
    slug: "swu",
    ko: "서울여자대학교",
    en: "Seoul Women's University",
    zh: "首尔女子大学",
    ja: "ソウル女子大学校",
    shortName: "서울여대",
    city: "Seoul",
    lat: 37.6281,
    lng: 127.0904,
    color: "#A51C30",
    type: "사립",
    website: "https://www.swu.ac.kr",
    hasMedical: false,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 59,
    wikiTitle: "Seoul_Women%27s_University",
    majors: [
      { name: "정보보호학부", nameEn: "Information Security", track: "stem" },
      { name: "소프트웨어융합학과", nameEn: "Software Convergence", track: "stem" },
      { name: "언론영상학부", nameEn: "Media & Communication", track: "humanities" },
      { name: "시각디자인전공", nameEn: "Visual Design", track: "arts" },
    ],
    aliases: ["서울여대", "서울여자대학교"],
  },
  {
    slug: "duksung",
    ko: "덕성여자대학교",
    en: "Duksung Women's University",
    zh: "德成女子大学",
    ja: "徳成女子大学校",
    shortName: "덕성여대",
    city: "Seoul",
    lat: 37.6512,
    lng: 127.0161,
    color: "#8A1538",
    type: "사립",
    website: "https://www.duksung.ac.kr",
    hasMedical: false,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 59,
    wikiTitle: "Duksung_Women%27s_University",
    majors: [
      { name: "약학과", nameEn: "Pharmacy", track: "medical" },
      { name: "컴퓨터공학전공", nameEn: "Computer Engineering", track: "stem" },
      { name: "심리학전공", nameEn: "Psychology", track: "humanities" },
      { name: "시각디자인전공", nameEn: "Visual Design", track: "arts" },
    ],
    aliases: ["덕성여대", "덕성여자대학교"],
  },
  {
    slug: "cbnu",
    ko: "충북대학교",
    en: "Chungbuk National University",
    zh: "忠北国立大学",
    ja: "忠北大学校",
    shortName: "충북대",
    city: "Cheongju",
    lat: 36.6285,
    lng: 127.4565,
    color: "#8B1538",
    type: "국립",
    website: "https://www.chungbuk.ac.kr",
    hasMedical: true,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 67,
    wikiTitle: "Chungbuk_National_University",
    majors: [
      { name: "의예과", nameEn: "Medicine (Pre-Med)", track: "medical" },
      { name: "약학과", nameEn: "Pharmacy", track: "medical" },
      { name: "수의예과", nameEn: "Veterinary Medicine", track: "medical" },
      { name: "소프트웨어학부", nameEn: "Software", track: "stem" },
    ],
    aliases: ["충북대", "충북대학교"],
  },
  {
    slug: "kangwon",
    ko: "강원대학교",
    en: "Kangwon National University",
    zh: "江原国立大学",
    ja: "江原大学校",
    shortName: "강원대",
    city: "Chuncheon",
    lat: 37.8693,
    lng: 127.7445,
    color: "#0047AB",
    type: "국립",
    website: "https://www.kangwon.ac.kr",
    hasMedical: true,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 65,
    wikiTitle: "Kangwon_National_University",
    majors: [
      { name: "의예과", nameEn: "Medicine (Pre-Med)", track: "medical" },
      { name: "약학과", nameEn: "Pharmacy", track: "medical" },
      { name: "수의예과", nameEn: "Veterinary Medicine", track: "medical" },
      { name: "컴퓨터공학과", nameEn: "Computer Engineering", track: "stem" },
    ],
    aliases: ["강원대", "강원대학교", "강원대학교(춘천캠)"],
  },
  {
    slug: "jejunu",
    ko: "제주대학교",
    en: "Jeju National University",
    zh: "济州国立大学",
    ja: "済州大学校",
    shortName: "제주대",
    city: "Jeju",
    lat: 33.4561,
    lng: 126.5621,
    color: "#005BAC",
    type: "국립",
    website: "https://www.jejunu.ac.kr",
    hasMedical: true,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 64,
    wikiTitle: "Jeju_National_University",
    majors: [
      { name: "의예과", nameEn: "Medicine (Pre-Med)", track: "medical" },
      { name: "수의예과", nameEn: "Veterinary Medicine", track: "medical" },
      { name: "약학과", nameEn: "Pharmacy", track: "medical" },
      { name: "컴퓨터공학전공", nameEn: "Computer Engineering", track: "stem" },
    ],
    aliases: ["제주대", "제주대학교"],
  },
  {
    slug: "gnu",
    ko: "경상국립대학교",
    en: "Gyeongsang National University",
    zh: "庆尚国立大学",
    ja: "慶尚国立大学校",
    shortName: "경상국립대",
    city: "Jinju",
    lat: 35.1541,
    lng: 128.0983,
    color: "#004EA2",
    type: "국립",
    website: "https://www.gnu.ac.kr",
    hasMedical: true,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 65,
    wikiTitle: "Gyeongsang_National_University",
    majors: [
      { name: "의예과", nameEn: "Medicine (Pre-Med)", track: "medical" },
      { name: "수의예과", nameEn: "Veterinary Medicine", track: "medical" },
      { name: "항공우주공학부", nameEn: "Aerospace Engineering", track: "stem" },
      { name: "약학과", nameEn: "Pharmacy", track: "medical" },
    ],
    aliases: ["경상국립대", "경상국립대학교", "경상대", "경상대학교"],
  },
  {
    slug: "wku",
    ko: "원광대학교",
    en: "Wonkwang University",
    zh: "圆光大学",
    ja: "円光大学校",
    shortName: "원광대",
    city: "Iksan",
    lat: 35.9692,
    lng: 126.9574,
    color: "#006341",
    type: "사립",
    website: "https://www.wku.ac.kr",
    hasMedical: true,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 64,
    wikiTitle: "Wonkwang_University",
    majors: [
      { name: "의예과", nameEn: "Medicine (Pre-Med)", track: "medical" },
      { name: "치의예과", nameEn: "Dentistry", track: "medical" },
      { name: "한의예과", nameEn: "Korean Medicine", track: "medical" },
      { name: "약학과", nameEn: "Pharmacy", track: "medical" },
    ],
    aliases: ["원광대", "원광대학교"],
  },
  {
    slug: "inje",
    ko: "인제대학교",
    en: "Inje University",
    zh: "仁济大学",
    ja: "仁済大学校",
    shortName: "인제대",
    city: "Gimhae",
    lat: 35.2496,
    lng: 128.9023,
    color: "#005596",
    type: "사립",
    website: "https://www.inje.ac.kr",
    hasMedical: true,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 66,
    wikiTitle: "Inje_University",
    majors: [
      { name: "의예과", nameEn: "Medicine (Pre-Med)", track: "medical" },
      { name: "약학과", nameEn: "Pharmacy", track: "medical" },
      { name: "간호학과", nameEn: "Nursing", track: "medical" },
      { name: "컴퓨터공학과", nameEn: "Computer Engineering", track: "stem" },
    ],
    aliases: ["인제대", "인제대학교"],
  },
  {
    slug: "kyonggi",
    ko: "경기대학교",
    en: "Kyonggi University",
    zh: "京畿大学",
    ja: "京畿大学校",
    shortName: "경기대",
    city: "Suwon",
    lat: 37.3005,
    lng: 127.0358,
    color: "#004C97",
    type: "사립",
    website: "https://www.kyonggi.ac.kr",
    hasMedical: false,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 58,
    wikiTitle: "Kyonggi_University",
    majors: [
      { name: "관광개발경영학과", nameEn: "Tourism & Hospitality", track: "business" },
      { name: "컴퓨터공학부", nameEn: "Computer Engineering", track: "stem" },
      { name: "경영학부", nameEn: "Business", track: "business" },
      { name: "경찰행정학과", nameEn: "Police Administration", track: "law" },
    ],
    aliases: ["경기대", "경기대학교", "경기대학교(수원캠)", "경기대학교(서울캠)"],
  },
  {
    slug: "cku",
    ko: "가톨릭관동대학교",
    en: "Catholic Kwandong University",
    zh: "天主教关东大学",
    ja: "カトリック関東大学校",
    shortName: "가톨릭관동대",
    city: "Gangneung",
    lat: 37.7376,
    lng: 128.8755,
    color: "#1B365D",
    type: "사립",
    website: "https://www.cku.ac.kr",
    hasMedical: true,
    englishTrack: false,
    gksAvailable: false,
    yieldRate: 62,
    wikiTitle: "Catholic_Kwandong_University",
    majors: [
      { name: "의학과", nameEn: "Medicine", track: "medical" },
      { name: "간호학과", nameEn: "Nursing", track: "medical" },
      { name: "항공운항학과", nameEn: "Flight Operation", track: "stem" },
    ],
    aliases: ["가톨릭관동대", "가톨릭관동대학교", "관동대"],
  },
  {
    slug: "inu",
    ko: "인천대학교",
    en: "Incheon National University",
    zh: "仁川国立大学",
    ja: "仁川大学校",
    shortName: "인천대",
    city: "Incheon",
    lat: 37.3751,
    lng: 126.6328,
    color: "#004B8D",
    type: "국립",
    website: "https://www.inu.ac.kr",
    hasMedical: false,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 62,
    wikiTitle: "Incheon_National_University",
    majors: [
      { name: "동북아국제통상학부", nameEn: "Northeast Asian Int'l Trade", track: "intl" },
      { name: "컴퓨터공학부", nameEn: "Computer Engineering", track: "stem" },
      { name: "생명공학부", nameEn: "Bioengineering", track: "stem" },
      { name: "경영학부", nameEn: "Business", track: "business" },
    ],
    aliases: ["인천대", "인천대학교"],
  },
  {
    slug: "kau",
    ko: "한국항공대학교",
    en: "Korea Aerospace University",
    zh: "韩国航空大学",
    ja: "韓国航空大学校",
    shortName: "항공대",
    city: "Goyang",
    lat: 37.5999,
    lng: 126.8647,
    color: "#003876",
    type: "사립",
    website: "https://www.kau.ac.kr",
    hasMedical: false,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 65,
    wikiTitle: "Korea_Aerospace_University",
    majors: [
      { name: "항공운항학과", nameEn: "Aeronautical Science & Flight", track: "stem" },
      { name: "항공우주공학과", nameEn: "Aerospace Engineering", track: "stem" },
      { name: "소프트웨어학과", nameEn: "Software", track: "stem" },
      { name: "항공교통물류학부", nameEn: "Air Transport & Logistics", track: "business" },
    ],
    aliases: ["항공대", "한국항공대", "한국항공대학교"],
  },
  {
    slug: "snue",
    ko: "서울교육대학교",
    en: "Seoul National Univ. of Education",
    zh: "首尔教育大学",
    ja: "ソウル教育大学校",
    shortName: "서울교대",
    city: "Seoul",
    lat: 37.4901,
    lng: 127.0155,
    color: "#004B8D",
    type: "국립",
    website: "https://www.snue.ac.kr",
    hasMedical: false,
    englishTrack: false,
    gksAvailable: false,
    yieldRate: 70,
    wikiTitle: "Seoul_National_University_of_Education",
    majors: [
      { name: "초등교육과", nameEn: "Elementary Education", track: "humanities" },
    ],
    aliases: ["서울교대", "서울교육대학교"],
  },
  {
    slug: "knue",
    ko: "한국교원대학교",
    en: "Korea National Univ. of Education",
    zh: "韩国教员大学",
    ja: "韓国教員大学校",
    shortName: "교원대",
    city: "Cheongju",
    lat: 36.6096,
    lng: 127.3602,
    color: "#003876",
    type: "국립",
    website: "https://www.knue.ac.kr",
    hasMedical: false,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 69,
    wikiTitle: "Korea_National_University_of_Education",
    majors: [
      { name: "초등교육과", nameEn: "Elementary Education", track: "humanities" },
      { name: "국어교육과", nameEn: "Korean Education", track: "humanities" },
      { name: "수학교육과", nameEn: "Mathematics Education", track: "stem" },
    ],
    aliases: ["교원대", "한국교원대", "한국교원대학교"],
  },
  {
    slug: "ginue",
    ko: "경인교육대학교",
    en: "Gyeongin National Univ. of Education",
    zh: "京仁教育大学",
    ja: "京仁教育大学校",
    shortName: "경인교대",
    city: "Incheon",
    lat: 37.5376,
    lng: 126.7176,
    color: "#1B4F9C",
    type: "국립",
    website: "https://www.ginue.ac.kr",
    hasMedical: false,
    englishTrack: false,
    gksAvailable: false,
    yieldRate: 66,
    wikiTitle: "Gyeongin_National_University_of_Education",
    majors: [
      { name: "초등교육과", nameEn: "Elementary Education", track: "humanities" },
    ],
    aliases: ["경인교대", "경인교육대학교"],
  },
  {
    slug: "handong",
    ko: "한동대학교",
    en: "Handong Global University",
    zh: "韩东大学",
    ja: "韓東大学校",
    shortName: "한동대",
    city: "Pohang",
    lat: 36.1031,
    lng: 129.3884,
    color: "#003B71",
    type: "사립",
    website: "https://www.handong.edu",
    hasMedical: false,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 64,
    wikiTitle: "Handong_Global_University",
    majors: [
      { name: "전산전자공학부", nameEn: "Computer Science & EE", track: "stem" },
      { name: "경영경제학부", nameEn: "Management & Economics", track: "business" },
      { name: "국제어문학부", nameEn: "International Studies", track: "intl" },
      { name: "법학부", nameEn: "Law", track: "law" },
    ],
    aliases: ["한동대", "한동대학교", "handong"],
  },
  {
    slug: "pknu",
    ko: "부경대학교",
    en: "Pukyong National University",
    zh: "釜庆国立大学",
    ja: "釜慶大学校",
    shortName: "부경대",
    city: "Busan",
    lat: 35.1342,
    lng: 129.1032,
    color: "#003876",
    type: "국립",
    website: "https://www.pknu.ac.kr",
    hasMedical: false,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 60,
    wikiTitle: "Pukyong_National_University",
    majors: [
      { name: "컴퓨터·인공지능공학부", nameEn: "Computer & AI Engineering", track: "stem" },
      { name: "수산생명의학과", nameEn: "Aquatic Life Medicine", track: "stem" },
      { name: "경영학부", nameEn: "Business", track: "business" },
    ],
    aliases: ["부경대", "부경대학교", "국립부경대학교"],
  },
  {
    slug: "donga",
    ko: "동아대학교",
    en: "Dong-A University",
    zh: "东亚大学",
    ja: "東亜大学校",
    shortName: "동아대",
    city: "Busan",
    lat: 35.1157,
    lng: 128.9669,
    color: "#003876",
    type: "사립",
    website: "https://www.donga.ac.kr",
    hasMedical: true,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 60,
    wikiTitle: "Dong-A_University",
    majors: [
      { name: "의예과", nameEn: "Medicine (Pre-Med)", track: "medical" },
      { name: "간호학과", nameEn: "Nursing", track: "medical" },
      { name: "경영학과", nameEn: "Business", track: "business" },
      { name: "컴퓨터공학과", nameEn: "Computer Engineering", track: "stem" },
    ],
    aliases: ["동아대", "동아대학교"],
  },
  {
    slug: "kmu",
    ko: "계명대학교",
    en: "Keimyung University",
    zh: "启明大学",
    ja: "啓明大学校",
    shortName: "계명대",
    city: "Daegu",
    lat: 35.8559,
    lng: 128.4876,
    color: "#C8102E",
    type: "사립",
    website: "https://www.kmu.ac.kr",
    hasMedical: true,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 61,
    wikiTitle: "Keimyung_University",
    majors: [
      { name: "의예과", nameEn: "Medicine (Pre-Med)", track: "medical" },
      { name: "약학과", nameEn: "Pharmacy", track: "medical" },
      { name: "경찰행정학과", nameEn: "Police Administration", track: "law" },
      { name: "컴퓨터공학과", nameEn: "Computer Engineering", track: "stem" },
    ],
    aliases: ["계명대", "계명대학교"],
  },
  {
    slug: "chosun",
    ko: "조선대학교",
    en: "Chosun University",
    zh: "朝鲜大学",
    ja: "朝鮮大学校",
    shortName: "조선대",
    city: "Gwangju",
    lat: 35.1419,
    lng: 126.9322,
    color: "#003B71",
    type: "사립",
    website: "https://www.chosun.ac.kr",
    hasMedical: true,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 61,
    wikiTitle: "Chosun_University",
    majors: [
      { name: "의예과", nameEn: "Medicine (Pre-Med)", track: "medical" },
      { name: "치의예과", nameEn: "Dentistry", track: "medical" },
      { name: "약학과", nameEn: "Pharmacy", track: "medical" },
      { name: "컴퓨터공학과", nameEn: "Computer Engineering", track: "stem" },
    ],
    aliases: ["조선대", "조선대학교"],
  },
  {
    slug: "sangji",
    ko: "상지대학교",
    en: "Sangji University",
    zh: "尚志大学",
    ja: "尚志大学校",
    shortName: "상지대",
    city: "Wonju",
    lat: 37.3693,
    lng: 127.9288,
    color: "#005BAC",
    type: "사립",
    website: "https://www.sangji.ac.kr",
    hasMedical: true,
    englishTrack: false,
    gksAvailable: false,
    yieldRate: 60,
    wikiTitle: "Sangji_University",
    majors: [
      { name: "한의예과", nameEn: "Korean Medicine", track: "medical" },
      { name: "간호학과", nameEn: "Nursing", track: "medical" },
      { name: "물리치료학과", nameEn: "Physical Therapy", track: "medical" },
    ],
    aliases: ["상지대", "상지대학교"],
  },
  {
    slug: "konyang",
    ko: "건양대학교",
    en: "Konyang University",
    zh: "建阳大学",
    ja: "建陽大学校",
    shortName: "건양대",
    city: "Daejeon",
    lat: 36.3065,
    lng: 127.3435,
    color: "#006341",
    type: "사립",
    website: "https://www.konyang.ac.kr",
    hasMedical: true,
    englishTrack: false,
    gksAvailable: false,
    yieldRate: 62,
    wikiTitle: "Konyang_University",
    majors: [
      { name: "의학과", nameEn: "Medicine", track: "medical" },
      { name: "간호학과", nameEn: "Nursing", track: "medical" },
      { name: "의공학과", nameEn: "Biomedical Engineering", track: "stem" },
    ],
    aliases: ["건양대", "건양대학교"],
  },
  {
    slug: "eulji",
    ko: "을지대학교",
    en: "Eulji University",
    zh: "乙支大学",
    ja: "乙支大学校",
    shortName: "을지대",
    city: "Daejeon",
    lat: 36.3422,
    lng: 127.4046,
    color: "#004B8D",
    type: "사립",
    website: "https://www.eulji.ac.kr",
    hasMedical: true,
    englishTrack: false,
    gksAvailable: false,
    yieldRate: 63,
    wikiTitle: "Eulji_University",
    majors: [
      { name: "의예과", nameEn: "Medicine (Pre-Med)", track: "medical" },
      { name: "간호학과", nameEn: "Nursing", track: "medical" },
      { name: "임상병리학과", nameEn: "Clinical Laboratory Science", track: "medical" },
    ],
    aliases: ["을지대", "을지대학교"],
  },
  {
    slug: "kosin",
    ko: "고신대학교",
    en: "Kosin University",
    zh: "高神大学",
    ja: "高神大学校",
    shortName: "고신대",
    city: "Busan",
    lat: 35.0757,
    lng: 129.0641,
    color: "#1B365D",
    type: "사립",
    website: "https://www.kosin.ac.kr",
    hasMedical: true,
    englishTrack: false,
    gksAvailable: false,
    yieldRate: 61,
    wikiTitle: "Kosin_University",
    majors: [
      { name: "의예과", nameEn: "Medicine (Pre-Med)", track: "medical" },
      { name: "간호학과", nameEn: "Nursing", track: "medical" },
    ],
    aliases: ["고신대", "고신대학교"],
  },
  {
    slug: "koreatech",
    ko: "한국기술교육대학교",
    en: "Korea Univ. of Technology & Education (KOREATECH)",
    zh: "韩国技术教育大学",
    ja: "韓国技術教育大学校",
    shortName: "한기대",
    city: "Cheonan",
    lat: 36.7637,
    lng: 127.2818,
    color: "#FF6B00",
    type: "사립",
    website: "https://www.koreatech.ac.kr",
    hasMedical: false,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 64,
    wikiTitle: "Korea_University_of_Technology_and_Education",
    majors: [
      { name: "컴퓨터공학부", nameEn: "Computer Science & Engineering", track: "stem" },
      { name: "메카트로닉스공학부", nameEn: "Mechatronics Engineering", track: "stem" },
      { name: "전기·전자·통신공학부", nameEn: "Electrical & Electronics Eng.", track: "stem" },
    ],
    aliases: ["한기대", "한국기술교육대", "한국기술교육대학교", "koreatech"],
  },
  {
    slug: "karts",
    ko: "한국예술종합학교",
    en: "Korea National Univ. of Arts (K-ARTS)",
    zh: "韩国艺术综合大学",
    ja: "韓国芸術総合学校",
    shortName: "한예종",
    city: "Seoul",
    lat: 37.6042,
    lng: 127.0566,
    color: "#111111",
    type: "국립",
    website: "https://www.karts.ac.kr",
    hasMedical: false,
    englishTrack: true,
    gksAvailable: true,
    yieldRate: 84,
    wikiTitle: "Korea_National_University_of_Arts",
    majors: [
      { name: "연극원 연기과", nameEn: "Acting / Drama", track: "arts" },
      { name: "영상원 영화과", nameEn: "Filmmaking", track: "arts" },
      { name: "음악원 기악과", nameEn: "Instrumental Music", track: "arts" },
      { name: "미술원 디자인과", nameEn: "Design", track: "arts" },
    ],
    aliases: ["한예종", "한국예술종합학교", "k-arts", "karts"],
  },
  {
    slug: "cha",
    ko: "차의과학대학교",
    en: "CHA University",
    zh: "车医科大学",
    ja: "CHA医科大学校",
    shortName: "차의과학대",
    city: "Pocheon",
    lat: 37.8266,
    lng: 127.1528,
    color: "#005BAC",
    type: "사립",
    website: "https://www.cha.ac.kr",
    hasMedical: true,
    englishTrack: false,
    gksAvailable: false,
    yieldRate: 65,
    wikiTitle: "CHA_University",
    majors: [
      { name: "의학전문대학원", nameEn: "School of Medicine", track: "medical" },
      { name: "약학과", nameEn: "Pharmacy", track: "medical" },
      { name: "의생명과학과", nameEn: "Biomedical Science", track: "stem" },
      { name: "간호학과", nameEn: "Nursing", track: "medical" },
    ],
    aliases: ["차의과학대", "차의과학대학교"],
  },
  {
    slug: "hansung",
    ko: "한성대학교",
    en: "Hansung University",
    zh: "汉城大学",
    ja: "漢城大学校",
    shortName: "한성대",
    city: "Seoul",
    lat: 37.5825,
    lng: 127.0103,
    color: "#003876",
    type: "사립",
    website: "https://www.hansung.ac.kr",
    hasMedical: false,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 57,
    wikiTitle: "Hansung_University",
    majors: [
      { name: "IT공과대학", nameEn: "IT Engineering", track: "stem" },
      { name: "글로벌패션산업학부", nameEn: "Global Fashion", track: "arts" },
      { name: "사회과학부", nameEn: "Social Sciences", track: "humanities" },
    ],
    aliases: ["한성대", "한성대학교"],
  },
  {
    slug: "skuniv",
    ko: "서경대학교",
    en: "Seokyeong University",
    zh: "西京大学",
    ja: "西京大学校",
    shortName: "서경대",
    city: "Seoul",
    lat: 37.6152,
    lng: 127.0132,
    color: "#006341",
    type: "사립",
    website: "https://www.skuniv.ac.kr",
    hasMedical: false,
    englishTrack: false,
    gksAvailable: true,
    yieldRate: 57,
    wikiTitle: "Seokyeong_University",
    majors: [
      { name: "미용예술대학", nameEn: "Beauty Arts", track: "arts" },
      { name: "공연예술학부", nameEn: "Performing Arts", track: "arts" },
      { name: "소프트웨어학과", nameEn: "Software", track: "stem" },
    ],
    aliases: ["서경대", "서경대학교"],
  },
];

async function fetchWikiThumb(wikiTitle: string): Promise<string | undefined> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${wikiTitle}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "CrossAdmitBot/1.0 (+https://crossadmit.com)" },
    });
    clearTimeout(timer);
    if (!res.ok) return undefined;
    const json = (await res.json()) as { thumbnail?: { source?: string } };
    return json.thumbnail?.source;
  } catch {
    return undefined;
  }
}

interface LegacyRecordRaw {
  legacyId: number;
  year: number;
  admissionType: string;
  likes: number;
  schools: Array<{ name: string; major: string; status: string }>;
  testScore?: string;
  gpa?: string;
  skills?: string;
  review?: string;
}

function cleanText(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeSchoolName(name: string): string {
  return name
    .replace(/\(서울캠\)|\(국제캠\)|\(죽전캠\)|\(천안캠\)|\(인문캠\)|\(자연캠\)|\(수원캠\)|\(춘천캠\)|\(경주캠\)|\(글로벌캠\)|\(ERICA\)|\(미래캠\)|\(세종캠\)/g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

async function main() {
  const dataDir = path.join(process.cwd(), "data");
  const unisPath = path.join(dataDir, "universities.json");
  const caPath = path.join(dataDir, "crossadmit.json");
  const admPath = path.join(dataDir, "all-admissions.json");
  const legacyPath = path.join(dataDir, "legacy-records.json");

  const universities: UniversityProfile[] = JSON.parse(fs.readFileSync(unisPath, "utf-8"));
  const existingSlugs = new Set(universities.map((u) => u.slug));

  let addedUnis = 0;
  let photosFetched = 0;

  for (const spec of NEW_KR_SCHOOLS) {
    if (existingSlugs.has(spec.slug)) continue;
    const thumb = await fetchWikiThumb(spec.wikiTitle);
    if (thumb) photosFetched++;

    const profile: UniversityProfile = {
      slug: spec.slug,
      name: {
        ko: spec.ko,
        en: spec.en,
        zh: spec.zh,
        ja: spec.ja,
      },
      shortName: spec.shortName,
      country: "South Korea",
      countryCode: "KR",
      region: "KR",
      city: spec.city,
      lat: spec.lat,
      lng: spec.lng,
      color: spec.color,
      type: spec.type,
      website: spec.website,
      hasMedical: spec.hasMedical,
      studyInKorea: {
        englishTrack: spec.englishTrack,
        gksAvailable: spec.gksAvailable,
        tuitionSummary:
          spec.type === "국립" ? "연 약 400~550만원 (국립대)" : "연 약 700~950만원 (사립대)",
        topikRequirement: spec.englishTrack ? "TOPIK 3급+ 또는 IELTS 5.5+" : "TOPIK 3~4급 이상",
        deadlineLabel: "2027 봄/가을 전형 상시 안내",
      },
      majors: spec.majors,
      yieldRate: spec.yieldRate,
      members: 180 + Math.floor(Math.random() * 620),
      coverPhotoUrl: thumb,
      coverGradient: `linear-gradient(135deg, ${spec.color} 0%, #111111 100%)`,
      description: {
        ko: `${spec.ko}(${spec.city})의 복수합격 선택 통계, 입학 공지, 학과 정보 및 재학생·합격자 아카이브입니다.`,
        en: `Admission statistics, official notices, departments, and cross-admit records for ${spec.en} (${spec.city}, South Korea).`,
        zh: `${spec.zh}（韩国 ${spec.city}）的双录取选择统计、招生公告与校园社区档案。`,
        ja: `${spec.ja}（韓国・${spec.city}）の同時合格選択統計・入試お知らせ・キャンパスラウンジ。`,
      },
      notices: [
        {
          id: `${spec.slug}-notice-1`,
          dday: "D-24",
          urgent: false,
          tag: spec.gksAvailable ? "GKS / 입학" : "입학처 공지",
          source: `${spec.ko} 입학처`,
          sourceUrl: spec.website,
          date: "2026-11-28",
          title: {
            ko: `${spec.ko} 2027학년도 수시·정시 및 외국인 특별전형 모집요강 안내`,
            en: `${spec.en} 2027 Admissions & International Track Guidelines`,
            zh: `${spec.zh} 2027学年本科及外国人特别招生简章指南`,
            ja: `${spec.ja} 2027年度 一般入試・外国人特別選考要項のご案内`,
          },
          summary: {
            ko: `${spec.ko} 입학처 공식 모집요강 및 장학금·어학 요건을 확인하세요.`,
            en: `Review official deadlines, scholarship criteria, and TOPIK/English requirements at ${spec.en}.`,
            zh: `查看${spec.zh}官方申请日程、奖学金与语言要求。`,
            ja: `${spec.ja}の公式出願日程・奨学金・語学要件をご確認ください。`,
          },
        },
      ],
      news: [],
      gallery: [
        {
          id: `${spec.slug}-gal-1`,
          title: `${spec.ko} 대표 캠퍼스 전경`,
          author: "CrossAdmit Archive",
          imageUrl: thumb,
          fallbackGradient: `linear-gradient(135deg, ${spec.color} 0%, #111111 100%)`,
          icon: "🏛️",
          likes: 14,
          createdAt: "2026-11-20",
        },
      ],
      youtube: [
        {
          id: `${spec.slug}-yt-1`,
          title: `${spec.ko} 캠퍼스 투어 & 학과 소개`,
          channel: `${spec.shortName} 공식/재학생`,
          duration: "09:20",
          views: "1.8만",
          tag: "캠퍼스 투어",
          searchQuery: `${spec.ko} 캠퍼스 투어 입시`,
          bg: spec.color,
        },
      ],
      freePosts: [
        {
          id: `${spec.slug}-fp-1`,
          user: "archive_guide",
          badge: "안내",
          title: `${spec.ko} 복수합격·학과 비교·캠퍼스 생활 정보 공유 라운지입니다.`,
          tag: "정보",
          likes: 8,
          comments: 2,
          createdAt: "2026-11-25",
        },
      ],
      lifeQA: [
        {
          id: `${spec.slug}-qa-1`,
          q: `${spec.ko} 통학/기숙사 및 주요 장학금 제도는 어떻게 되나요?`,
          a: `신입생 성적우수 장학금 및 국가장학금(외국인 유학생은 TOPIK 장학금·GKS 등)이 운영되며, 입학처·장학팀 공지에서 최신 기준을 확인할 수 있습니다.`,
          tag: "장학·생활",
          user: "campus_archive",
          likes: 5,
          createdAt: "2026-11-22",
        },
      ],
      careerPosts: [
        {
          id: `${spec.slug}-cp-1`,
          user: "career_archive",
          badge: "진로",
          title: `${spec.ko} 주요 학과 졸업 후 진로 및 취업·대학원 진학 동향`,
          tag: "커리어",
          likes: 6,
          comments: 1,
          createdAt: "2026-11-21",
        },
      ],
    };

    universities.push(profile);
    existingSlugs.add(spec.slug);
    addedUnis++;
  }

  fs.writeFileSync(unisPath, JSON.stringify(universities, null, 2), "utf-8");
  console.log(`[KR Expand] Added ${addedUnis} Korean universities (fetched ${photosFetched} Wikimedia photos). Total universities: ${universities.length} (KR: ${universities.filter((u) => u.region === "KR").length})`);

  // Build comprehensive Korean + global name -> UniversityProfile lookup map
  const lookup = new Map<string, UniversityProfile>();
  for (const u of universities) {
    lookup.set(u.slug.toLowerCase(), u);
    lookup.set(normalizeSchoolName(u.name.ko), u);
    lookup.set(normalizeSchoolName(u.shortName), u);
    lookup.set(u.name.en.toLowerCase(), u);
  }
  // Extra Korean legacy aliases
  const extraKrAliases: Record<string, string> = {
    "한국과학기술원(kaist)": "kaist",
    "한국과학기술원": "kaist",
    "광주과학기술원(gist)": "gist",
    "광주과학기술원": "gist",
    "울산과학기술원(unist)": "unist",
    "울산과학기술원": "unist",
    "대구경북과학기술원(dgist)": "dgist",
    "대구경북과학기술원": "dgist",
    "포항공과대학교": "postech",
    "포스텍": "postech",
    "가톨릭대": "catholic-med",
    "가톨릭대학교": "catholic-med",
    "울산대": "ulsan-med",
    "울산대학교": "ulsan-med",
    "충남대": "cnu-daejeon",
    "충남대학교": "cnu-daejeon",
    "전북대": "jbnu",
    "전북대학교": "jbnu",
    "전남대": "jnu",
    "전남대학교": "jnu",
    "경북대": "knu",
    "경북대학교": "knu",
    "부산대": "pnu",
    "부산대학교": "pnu",
    "영남대": "yu",
    "영남대학교": "yu",
    "단국대": "dankook",
    "단국대학교": "dankook",
    "경희대": "khu",
    "경희대학교": "khu",
    "동국대": "dongguk",
    "동국대학교": "dongguk",
    "연세대": "yonsei",
    "고려대": "korea",
    "서울대": "snu",
    "성균관대": "skku",
    "서강대": "sogang",
    "한양대": "hanyang",
    "중앙대": "cau",
    "한국외대": "hufs",
    "서울시립대": "uos",
    "이화여대": "ewha",
    "건국대": "konkuk",
    "홍익대": "hongik",
    "숙명여대": "sookmyung",
    "국민대": "kookmin",
    "숭실대": "soongsil",
    "세종대": "sejong",
    "순천향대": "sch",
    "한림대": "hallym",
    "아주대": "ajou",
    "인하대": "inha",
  };
  const bySlug = new Map(universities.map((u) => [u.slug, u]));
  for (const [k, slug] of Object.entries(extraKrAliases)) {
    const u = bySlug.get(slug);
    if (u) lookup.set(normalizeSchoolName(k), u);
  }
  for (const spec of NEW_KR_SCHOOLS) {
    const u = bySlug.get(spec.slug);
    if (u) {
      for (const al of spec.aliases) {
        lookup.set(normalizeSchoolName(al), u);
      }
    }
  }

  const resolveUni = (rawName: string): UniversityProfile | undefined => {
    const norm = normalizeSchoolName(rawName);
    return lookup.get(norm) || lookup.get(rawName.trim().toLowerCase());
  };

  // Step 2: Re-link ALL unlinked records in all-admissions.json
  const admRecords: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));
  let newlyLinkedAdm = 0;
  for (const r of admRecords) {
    if (!r.universitySlug) {
      const u = resolveUni(r.university) || resolveUni(r.universityEn || "");
      if (u) {
        r.universitySlug = u.slug;
        r.university = u.name.ko;
        r.universityEn = u.name.en;
        newlyLinkedAdm++;
      }
    }
  }

  // Step 3: Re-link & recover ALL multi-offer Korean records from legacy-records.json into crossadmit.json!
  const caRecords: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));
  const existingCaIds = new Set(caRecords.map((c) => c.id));
  let updatedCaSlugs = 0;
  let recoveredKrMulti = 0;

  // First ensure existing caRecords resolve all admittedSlugs with new 36 KR schools
  for (const c of caRecords) {
    const regU = (c.registeredSlug ? bySlug.get(c.registeredSlug) : undefined) || resolveUni(c.registeredUniversity);
    if (regU && !c.registeredSlug) {
      c.registeredSlug = regU.slug;
      updatedCaSlugs++;
    }
    const newSlugs: string[] = [];
    for (let i = 0; i < (c.admittedUniversities || []).length; i++) {
      const existingS = c.admittedSlugs?.[i];
      if (existingS && bySlug.has(existingS)) {
        newSlugs.push(existingS);
      } else {
        const u = resolveUni(c.admittedUniversities[i]);
        if (u) {
          newSlugs.push(u.slug);
          updatedCaSlugs++;
        }
      }
    }
    if (newSlugs.length >= 2) {
      c.admittedSlugs = Array.from(new Set(newSlugs));
    }
  }

  // Recover legacy multi-offer records that previously had <2 matched slugs
  if (fs.existsSync(legacyPath)) {
    const legacyList: LegacyRecordRaw[] = JSON.parse(fs.readFileSync(legacyPath, "utf-8"));
    for (const leg of legacyList) {
      const caId = `legacy-ca-${leg.legacyId}`;
      if (existingCaIds.has(caId)) continue;
      if (!leg.schools || leg.schools.length < 2) continue;

      const resolvedSchools = leg.schools
        .map((s) => ({ raw: s, uni: resolveUni(s.name) }))
        .filter((x) => x.uni);

      const uniqueBySlug = new Map<string, { raw: { name: string; major: string; status: string }; uni: UniversityProfile }>();
      for (const item of resolvedSchools) {
        if (!item.uni) continue;
        const prev = uniqueBySlug.get(item.uni.slug);
        if (!prev || item.raw.status === "등록" || item.raw.status === "재학" || item.raw.status === "졸업") {
          uniqueBySlug.set(item.uni.slug, { raw: item.raw, uni: item.uni });
        }
      }
      if (uniqueBySlug.size < 2) continue;

      const entries = Array.from(uniqueBySlug.values());
      const enrolledEntry =
        entries.find((e) => ["등록", "재학", "졸업"].includes(e.raw.status)) || entries[0];

      const admittedSlugs = entries.map((e) => e.uni.slug);
      const admittedNames = entries.map((e) => e.uni.name.ko);
      const admittedMajors: Record<string, string> = {};
      for (const e of entries) {
        admittedMajors[e.uni.name.ko] = e.raw.major || "전공";
      }

      const cleanScore = cleanText(leg.testScore || "");
      const cleanGpa = cleanText(leg.gpa || "");
      const cleanSkills = cleanText(leg.skills || "");
      const cleanRev = cleanText(leg.review || "");

      const specs: CrossAdmitSubmission["specs"] = {};
      if (cleanScore && cleanScore.length >= 3 && !/^\d{1,2}$/.test(cleanScore) && cleanScore !== "-") {
        specs.testScore = cleanScore.slice(0, 68);
      }
      if (cleanGpa && cleanGpa.length >= 3 && !/^\d{3,}$/.test(cleanGpa) && cleanGpa !== "-") {
        specs.gpa = cleanGpa.slice(0, 40);
      }
      if (cleanSkills && cleanSkills.length >= 4 && !/^\d+$/.test(cleanSkills) && cleanSkills !== "-") {
        specs.extracurriculars = cleanSkills
          .split(/[,/\n]+/)
          .map((x) => x.trim())
          .filter((x) => x.length >= 2)
          .slice(0, 4);
      }

      caRecords.unshift({
        id: caId,
        admittedUniversities: admittedNames,
        registeredUniversity: enrolledEntry.uni.name.ko,
        admittedSlugs,
        registeredSlug: enrolledEntry.uni.slug,
        admittedMajors,
        registeredMajor: enrolledEntry.raw.major || "전공",
        reasonTags: ["국내·레거시 실측"],
        quote: cleanRev ? cleanRev.slice(0, 200) : `${leg.year || 2024} 복수합격 실측 기록`,
        review: cleanRev && cleanRev.length >= 12 ? cleanRev.slice(0, 360) : undefined,
        specs: Object.keys(specs).length > 0 ? specs : undefined,
        admissionType: leg.admissionType && leg.admissionType !== "-" ? leg.admissionType : "수시/정시",
        verified: true,
        year: leg.year || 2024,
        source: "direct",
        sourceHash: crypto.createHash("sha256").update(caId).digest("hex").slice(0, 16),
        createdAt: new Date(`${leg.year || 2024}-03-01T00:00:00Z`).toISOString(),
      });
      existingCaIds.add(caId);
      recoveredKrMulti++;
    }
  }

  fs.writeFileSync(admPath, JSON.stringify(admRecords, null, 2), "utf-8");
  fs.writeFileSync(caPath, JSON.stringify(caRecords, null, 2), "utf-8");

  const krSlugs = new Set(universities.filter((u) => u.region === "KR").map((u) => u.slug));
  const totalKrCa = caRecords.filter(
    (c) => (c.registeredSlug && krSlugs.has(c.registeredSlug)) || (c.admittedSlugs || []).some((s) => krSlugs.has(s))
  ).length;
  const totalKrAdm = admRecords.filter((a) => a.universitySlug && krSlugs.has(a.universitySlug)).length;

  console.log(`[KR Link & Recover] Newly linked admissions: +${newlyLinkedAdm}, Updated CA slugs: +${updatedCaSlugs}, Recovered multi-offer KR legacy records: +${recoveredKrMulti}`);
  console.log(`[KR Totals] KR Universities: ${krSlugs.size} / ${universities.length}, KR Cross-Admit Records: ${totalKrCa}, KR Admissions DB Records: ${totalKrAdm}`);
}

main().catch((err) => {
  console.error("[KR Expand] Fatal:", err);
  process.exit(1);
});
