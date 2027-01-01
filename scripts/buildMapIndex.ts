import fs from "fs";
import path from "path";
import zlib from "zlib";
import { getUniversities, getCrossAdmitSubmissions } from "../lib/dataStore";
import {
  recordEloMatch,
  finalizeEloCrossAdmitScore,
  type EloAccumulator,
} from "../lib/crossAdmitScore";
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
  chiba: { ko: "지바", en: "Chiba", ja: "千葉", zh: "千叶" },
  saitama: { ko: "사이타마", en: "Saitama", ja: "さいたま", zh: "埼玉" },
  okayama: { ko: "오카야마", en: "Okayama", ja: "岡山", zh: "冈山" },
  kanazawa: { ko: "가나자와", en: "Kanazawa", ja: "金沢", zh: "金泽" },
  niigata: { ko: "니가타", en: "Niigata", ja: "新潟", zh: "新潟" },
  kumamoto: { ko: "구마모토", en: "Kumamoto", ja: "熊本", zh: "熊本" },
  nagasaki: { ko: "나가사키", en: "Nagasaki", ja: "長崎", zh: "长崎" },
  naha: { ko: "나하", en: "Naha", ja: "那覇", zh: "那霸" },
  shizuoka: { ko: "시즈오카", en: "Shizuoka", ja: "静岡", zh: "静冈" },
  // US
  "new-york": { ko: "뉴욕", en: "New York", ja: "ニューヨーク", zh: "纽约" },
  boston: { ko: "보스턴", en: "Boston", ja: "ボストン", zh: "波士顿" },
  "cambridge-us": { ko: "케임브리지 (미국)", en: "Cambridge, MA", ja: "ケンブリッジ (米)", zh: "剑桥 (美国)" },
  chicago: { ko: "시카고", en: "Chicago", ja: "シカゴ", zh: "芝加哥" },
  "los-angeles": { ko: "로스앤젤레스", en: "Los Angeles", ja: "ロサンゼルス", zh: "洛杉矶" },
  "san-diego": { ko: "샌디에이고", en: "San Diego", ja: "サンディエゴ", zh: "圣地亚哥" },
  "san-francisco": { ko: "샌프란시스코", en: "San Francisco", ja: "サンフランシスコ", zh: "旧金山" },
  "san-jose": { ko: "산호세", en: "San Jose", ja: "サンノゼ", zh: "圣何塞" },
  stanford: { ko: "스탠포드", en: "Stanford", ja: "スタンフォード", zh: "斯坦福" },
  berkeley: { ko: "버클리", en: "Berkeley", ja: "バークレー", zh: "伯克利" },
  philadelphia: { ko: "필라델피아", en: "Philadelphia", ja: "フィラデルフィア", zh: "费城" },
  washington: { ko: "워싱턴 D.C.", en: "Washington, D.C.", ja: "ワシントンD.C.", zh: "华盛顿特区" },
  claremont: { ko: "클레어몬트", en: "Claremont", ja: "クレアモント", zh: "克莱蒙特" },
  pittsburgh: { ko: "피츠버그", en: "Pittsburgh", ja: "ピッツバーグ", zh: "匹兹堡" },
  atlanta: { ko: "애틀랜타", en: "Atlanta", ja: "アトランタ", zh: "亚特兰大" },
  houston: { ko: "휴스턴", en: "Houston", ja: "ヒューストン", zh: "休斯敦" },
  dallas: { ko: "댈러스", en: "Dallas", ja: "ダラス", zh: "达拉斯" },
  miami: { ko: "마이애미", en: "Miami", ja: "マイアミ", zh: "迈阿密" },
  denver: { ko: "덴버", en: "Denver", ja: "デンバー", zh: "丹佛" },
  minneapolis: { ko: "미니애폴리스", en: "Minneapolis", ja: "ミネアポリス", zh: "明尼阿波利斯" },
  portland: { ko: "포틀랜드", en: "Portland", ja: "ポートランド", zh: "波特兰" },
  "portland-or": { ko: "포틀랜드 (OR)", en: "Portland, OR", ja: "ポートランド (OR)", zh: "波特兰 (OR)" },
  "portland-me": { ko: "포틀랜드 (ME)", en: "Portland, ME", ja: "ポートランド (ME)", zh: "波特兰 (ME)" },
  baltimore: { ko: "볼티모어", en: "Baltimore", ja: "ボルチモア", zh: "巴尔的摩" },
  detroit: { ko: "디트로이트", en: "Detroit", ja: "デトロイト", zh: "底特律" },
  nashville: { ko: "내슈빌", en: "Nashville", ja: "ナッシュビル", zh: "纳什维尔" },
  "st-louis": { ko: "세인트루이스", en: "St. Louis", ja: "セントルイス", zh: "圣路易斯" },
  "new-orleans": { ko: "뉴올리언스", en: "New Orleans", ja: "ニューオーリンズ", zh: "新奥尔良" },
  columbus: { ko: "콜럼버스", en: "Columbus", ja: "コロンバス", zh: "哥伦布" },
  "columbus-oh": { ko: "콜럼버스 (OH)", en: "Columbus, OH", ja: "コロンバス (OH)", zh: "哥伦布 (OH)" },
  "columbus-ga": { ko: "콜럼버스 (GA)", en: "Columbus, GA", ja: "コロンバス (GA)", zh: "哥伦布 (GA)" },
  indianapolis: { ko: "인디애나폴리스", en: "Indianapolis", ja: "インディアナポリス", zh: "印第安纳波利斯" },
  phoenix: { ko: "피닉스", en: "Phoenix", ja: "フェニックス", zh: "菲尼克斯" },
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
  rome: { ko: "로마", en: "Rome", ja: "ローマ", zh: "罗马" },
  bologna: { ko: "볼로냐", en: "Bologna", ja: "ボローニャ", zh: "博洛尼亚" },
  naples: { ko: "나폴리", en: "Naples", ja: "ナポリ", zh: "那不勒斯" },
  turin: { ko: "토리노", en: "Turin", ja: "トリノ", zh: "都灵" },
  lyon: { ko: "리옹", en: "Lyon", ja: "リヨン", zh: "里昂" },
  toulouse: { ko: "툴루즈", en: "Toulouse", ja: "トゥールーズ", zh: "图卢兹" },
  hamburg: { ko: "함부르크", en: "Hamburg", ja: "ハンブルク", zh: "汉堡" },
  frankfurt: { ko: "프랑크푸르트", en: "Frankfurt", ja: "フランクフルト", zh: "法兰克福" },
  cologne: { ko: "쾰른", en: "Cologne", ja: "ケルン", zh: "科隆" },
  vienna: { ko: "빈", en: "Vienna", ja: "ウィーン", zh: "维也纳" },
  prague: { ko: "프라하", en: "Prague", ja: "プラハ", zh: "布拉格" },
  warsaw: { ko: "바르샤바", en: "Warsaw", ja: "ワルシャワ", zh: "华沙" },
  krakow: { ko: "크라쿠프", en: "Kraków", ja: "クラクフ", zh: "克拉科夫" },
  dublin: { ko: "더블린", en: "Dublin", ja: "ダブリン", zh: "都柏林" },
  glasgow: { ko: "글래스고", en: "Glasgow", ja: "グラスゴー", zh: "格拉斯哥" },
  birmingham: { ko: "버밍엄", en: "Birmingham", ja: "バーミンガム", zh: "伯明翰" },
  lisbon: { ko: "리스본", en: "Lisbon", ja: "リスボン", zh: "里斯本" },
  athens: { ko: "아테네", en: "Athens", ja: "アテネ", zh: "雅典" },
  moscow: { ko: "모스크바", en: "Moscow", ja: "モスクワ", zh: "莫斯科" },
  "saint-petersburg": { ko: "상트페테르부르크", en: "Saint Petersburg", ja: "サンクトペテルブルク", zh: "圣彼得堡" },
  kyiv: { ko: "키이우", en: "Kyiv", ja: "キーウ", zh: "基辅" },
  ankara: { ko: "앙카라", en: "Ankara", ja: "アンカラ", zh: "安卡拉" },
  izmir: { ko: "이즈미르", en: "İzmir", ja: "イズミル", zh: "伊兹密尔" },
  // India
  "new-delhi": { ko: "뉴델리", en: "New Delhi", ja: "ニューデリー", zh: "新德里" },
  hyderabad: { ko: "하이데라바드", en: "Hyderabad", ja: "ハイデラバード", zh: "海得拉巴" },
  bengaluru: { ko: "벵갈루루", en: "Bengaluru", ja: "ベンガルール", zh: "班加罗尔" },
  mumbai: { ko: "뭄바이", en: "Mumbai", ja: "ムンバイ", zh: "孟买" },
  chennai: { ko: "첸나이", en: "Chennai", ja: "チェンナイ", zh: "金奈" },
  kolkata: { ko: "콜카타", en: "Kolkata", ja: "コルカタ", zh: "加尔各答" },
  pune: { ko: "푸네", en: "Pune", ja: "プネー", zh: "浦那" },
  ahmedabad: { ko: "아마다바드", en: "Ahmedabad", ja: "アフマダーバード", zh: "艾哈迈达巴德" },
  jaipur: { ko: "자이푸르", en: "Jaipur", ja: "ジャイプル", zh: "斋浦尔" },
  lucknow: { ko: "러크나우", en: "Lucknow", ja: "ラクナウ", zh: "勒克瑙" },
  chandigarh: { ko: "찬디가르", en: "Chandigarh", ja: "チャンディーガル", zh: "昌迪加尔" },
  varanasi: { ko: "바라나시", en: "Varanasi", ja: "バラナシ", zh: "瓦拉纳西" },
  // CA / AU / SEA / LATAM / MEA
  toronto: { ko: "토론토", en: "Toronto", ja: "トロント", zh: "多伦多" },
  montreal: { ko: "몬트리올", en: "Montreal", ja: "モントリオール", zh: "蒙特利尔" },
  vancouver: { ko: "밴쿠버", en: "Vancouver", ja: "バンクーバー", zh: "温哥华" },
  ottawa: { ko: "오타와", en: "Ottawa", ja: "オタワ", zh: "渥太华" },
  melbourne: { ko: "멜버른", en: "Melbourne", ja: "メルボルン", zh: "墨尔本" },
  sydney: { ko: "시드니", en: "Sydney", ja: "シドニー", zh: "悉尼" },
  brisbane: { ko: "브리즈번", en: "Brisbane", ja: "ブリスベン", zh: "布里斯班" },
  perth: { ko: "퍼스", en: "Perth", ja: "パース", zh: "珀斯" },
  auckland: { ko: "오클랜드", en: "Auckland", ja: "オークランド", zh: "奥克兰" },
  bangkok: { ko: "방콕", en: "Bangkok", ja: "バンコク", zh: "曼谷" },
  jakarta: { ko: "자카르타", en: "Jakarta", ja: "ジャカルタ", zh: "雅加达" },
  manila: { ko: "마닐라", en: "Manila", ja: "マニラ", zh: "马尼拉" },
  "kuala-lumpur": { ko: "쿠알라룸푸르", en: "Kuala Lumpur", ja: "クアラルンプール", zh: "吉隆坡" },
  "ho-chi-minh-city": { ko: "호치민", en: "Ho Chi Minh City", ja: "ホーチミン", zh: "胡志明市" },
  hanoi: { ko: "하노이", en: "Hanoi", ja: "ハノイ", zh: "河内" },
  dhaka: { ko: "다카", en: "Dhaka", ja: "ダッカ", zh: "达卡" },
  lahore: { ko: "라호르", en: "Lahore", ja: "ラホール", zh: "拉合尔" },
  karachi: { ko: "카라치", en: "Karachi", ja: "カラチ", zh: "卡拉奇" },
  islamabad: { ko: "이슬라마바드", en: "Islamabad", ja: "イスラマ바드", zh: "伊斯兰堡" },
  cairo: { ko: "카이로", en: "Cairo", ja: "カイロ", zh: "开罗" },
  "alexandria-eg": { ko: "알렉산드리아", en: "Alexandria", ja: "アレクサンドリア", zh: "亚历山大" },
  alexandria: { ko: "알렉산드리아", en: "Alexandria", ja: "アレクサンドリア", zh: "亚历山大" },
  giza: { ko: "기자", en: "Giza", ja: "ギザ", zh: "吉萨" },
  riyadh: { ko: "리야드", en: "Riyadh", ja: "リヤド", zh: "利雅得" },
  jeddah: { ko: "제다", en: "Jeddah", ja: "ジッダ", zh: "吉达" },
  dubai: { ko: "두바이", en: "Dubai", ja: "ドバイ", zh: "迪拜" },
  "abu-dhabi": { ko: "아부다비", en: "Abu Dhabi", ja: "アブダビ", zh: "阿布扎比" },
  doha: { ko: "도하", en: "Doha", ja: "ドーハ", zh: "多哈" },
  amman: { ko: "암만", en: "Amman", ja: "アンマン", zh: "安曼" },
  beirut: { ko: "베이루트", en: "Beirut", ja: "ベイルート", zh: "贝鲁特" },
  baghdad: { ko: "바그다드", en: "Baghdad", ja: "バグダッド", zh: "巴格达" },
  muscat: { ko: "무스카트", en: "Muscat", ja: "マスカット", zh: "马斯喀特" },
  tehran: { ko: "테헤란", en: "Tehran", ja: "テヘラン", zh: "德黑兰" },
  // Africa
  johannesburg: { ko: "요하네스버그", en: "Johannesburg", ja: "ヨハネスブルグ", zh: "约翰内斯堡" },
  "cape-town": { ko: "케이프타운", en: "Cape Town", ja: "ケープタウン", zh: "开普敦" },
  pretoria: { ko: "프리토리아", en: "Pretoria", ja: "プレトリア", zh: "比勒陀利亚" },
  durban: { ko: "더반", en: "Durban", ja: "ダーバン", zh: "德班" },
  lagos: { ko: "라고스", en: "Lagos", ja: "ラゴス", zh: "拉各斯" },
  abuja: { ko: "아부자", en: "Abuja", ja: "アブジャ", zh: "阿布贾" },
  ibadan: { ko: "이바단", en: "Ibadan", ja: "イバダン", zh: "伊巴丹" },
  nairobi: { ko: "나이로비", en: "Nairobi", ja: "ナイロビ", zh: "内罗毕" },
  casablanca: { ko: "카사블랑카", en: "Casablanca", ja: "カサブランカ", zh: "卡萨布兰卡" },
  rabat: { ko: "라바트", en: "Rabat", ja: "ラバト", zh: "拉巴特" },
  marrakesh: { ko: "마라케시", en: "Marrakesh", ja: "マラケシュ", zh: "马拉喀什" },
  algiers: { ko: "알제", en: "Algiers", ja: "アルジェ", zh: "阿尔及尔" },
  tunis: { ko: "튀니스", en: "Tunis", ja: "チュニス", zh: "突尼斯" },
  tripoli: { ko: "트리폴리", en: "Tripoli", ja: "トリポリ", zh: "的黎波里" },
  khartoum: { ko: "하르툼", en: "Khartoum", ja: "ハルツーム", zh: "喀土穆" },
  "addis-ababa": { ko: "아디스아바바", en: "Addis Ababa", ja: "アディスアベバ", zh: "亚的斯亚贝巴" },
  accra: { ko: "아크라", en: "Accra", ja: "アクラ", zh: "阿克拉" },
  kumasi: { ko: "쿠마시", en: "Kumasi", ja: "クマシ", zh: "库马西" },
  dakar: { ko: "다카르", en: "Dakar", ja: "ダカール", zh: "达喀尔" },
  abidjan: { ko: "아비장", en: "Abidjan", ja: "アビジャン", zh: "阿比让" },
  kampala: { ko: "캄팔라", en: "Kampala", ja: "カンパラ", zh: "坎帕拉" },
  "dar-es-salaam": { ko: "다르에스살람", en: "Dar es Salaam", ja: "ダルエスサラーム", zh: "达累斯萨拉姆" },
  kigali: { ko: "키갈리", en: "Kigali", ja: "キガリ", zh: "基加利" },
  kinshasa: { ko: "킨샤사", en: "Kinshasa", ja: "キンシャサ", zh: "金沙萨" },
  luanda: { ko: "루안다", en: "Luanda", ja: "ルアンダ", zh: "罗安达" },
  maputo: { ko: "마푸투", en: "Maputo", ja: "マプト", zh: "马普托" },
  lusaka: { ko: "루사카", en: "Lusaka", ja: "ルサカ", zh: "卢萨卡" },
  harare: { ko: "하라레", en: "Harare", ja: "ハラレ", zh: "哈拉雷" },
  antananarivo: { ko: "안타나나리보", en: "Antananarivo", ja: "アンタナナリボ", zh: "塔那那利佛" },
  yaounde: { ko: "야운데", en: "Yaoundé", ja: "ヤウンデ", zh: "雅温得" },
  douala: { ko: "두알라", en: "Douala", ja: "ドゥアラ", zh: "杜阿拉" },
  gaborone: { ko: "가보로네", en: "Gaborone", ja: "ハボローネ", zh: "哈博罗内" },
  windhoek: { ko: "빈트후크", en: "Windhoek", ja: "ウィントフック", zh: "温得和克" },
  bamako: { ko: "바마코", en: "Bamako", ja: "バマコ", zh: "巴马科" },
  ouagadougou: { ko: "와가두구", en: "Ouagadougou", ja: "ワガドゥグー", zh: "瓦加杜古" },
  cotonou: { ko: "코토누", en: "Cotonou", ja: "コトヌー", zh: "科托努" },
  // Central Asia, Eurasia & Oceania
  almaty: { ko: "알마티", en: "Almaty", ja: "アルマトイ", zh: "阿拉木图" },
  astana: { ko: "아스타나", en: "Astana", ja: "アスタナ", zh: "阿斯塔纳" },
  tashkent: { ko: "타슈켄트", en: "Tashkent", ja: "タシケント", zh: "塔什干" },
  bishkek: { ko: "비슈케크", en: "Bishkek", ja: "ビシュケク", zh: "比什凯克" },
  ulaanbaatar: { ko: "울란바토르", en: "Ulaanbaatar", ja: "ウランバートル", zh: "乌兰巴托" },
  baku: { ko: "바쿠", en: "Baku", ja: "バクー", zh: "巴库" },
  tbilisi: { ko: "트빌리시", en: "Tbilisi", ja: "トビリシ", zh: "第比利斯" },
  yerevan: { ko: "예레반", en: "Yerevan", ja: "エレバン", zh: "埃里温" },
  novosibirsk: { ko: "노보시비르스크", en: "Novosibirsk", ja: "ノヴォシビルスク", zh: "新西伯利亚" },
  yekaterinburg: { ko: "예카테린부르크", en: "Yekaterinburg", ja: "エカテリンブルク", zh: "叶卡捷琳堡" },
  vladivostok: { ko: "블라디보스토크", en: "Vladivostok", ja: "ウラジオストク", zh: "符拉迪沃斯托克" },
  adelaide: { ko: "애들레이드", en: "Adelaide", ja: "アデレード", zh: "阿德莱德" },
  canberra: { ko: "캔버라", en: "Canberra", ja: "キャンベラ", zh: "堪培拉" },
  wellington: { ko: "웰링턴", en: "Wellington", ja: "ウェリントン", zh: "惠灵顿" },
  colombo: { ko: "콜롬보", en: "Colombo", ja: "コロンボ", zh: "科伦坡" },
  kathmandu: { ko: "카트만두", en: "Kathmandu", ja: "カトマンズ", zh: "加德满都" },
  sofia: { ko: "소피아", en: "Sofia", ja: "ソフィア", zh: "索非亚" },
  belgrade: { ko: "베오그라드", en: "Belgrade", ja: "ベオグラード", zh: "贝尔格莱德" },
  zagreb: { ko: "자그레브", en: "Zagreb", ja: "ザグレブ", zh: "萨格勒布" },
  minsk: { ko: "민스크", en: "Minsk", ja: "ミンスク", zh: "明斯克" },
  reykjavik: { ko: "레이캬비크", en: "Reykjavík", ja: "レイキャビク", zh: "雷克雅未克" },
  "mexico-city": { ko: "멕시코시티", en: "Mexico City", ja: "メキシコシティ", zh: "墨西哥城" },
  "sao-paulo": { ko: "상파울루", en: "São Paulo", ja: "サンパウロ", zh: "圣保罗" },
  "rio-de-janeiro": { ko: "리우데자네이루", en: "Rio de Janeiro", ja: "リオデジャネイロ", zh: "里约热内卢" },
  "buenos-aires": { ko: "부에노스아이레스", en: "Buenos Aires", ja: "ブエノスアイレス", zh: "布宜诺斯艾利斯" },
  bogota: { ko: "보고타", en: "Bogotá", ja: "ボゴタ", zh: "波哥大" },
  "santiago-cl": { ko: "산티아고", en: "Santiago", ja: "サンティアゴ", zh: "圣地亚哥" },
  lima: { ko: "리마", en: "Lima", ja: "リマ", zh: "利马" },
  caracas: { ko: "카라카스", en: "Caracas", ja: "カラカス", zh: "加拉加斯" },
  quito: { ko: "키토", en: "Quito", ja: "キト", zh: "基多" },
  montevideo: { ko: "몬테비데오", en: "Montevideo", ja: "モンテビデオ", zh: "蒙得维的亚" },
  asuncion: { ko: "아순시온", en: "Asunción", ja: "アスンシオン", zh: "亚松森" },
  "la-paz": { ko: "라파스", en: "La Paz", ja: "ラパス", zh: "拉巴斯" },
  havana: { ko: "아바나", en: "Havana", ja: "ハバナ", zh: "哈瓦那" },
};

// Notable single-school / 2-school college towns & regional capitals worth featuring in /map/[city]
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
  "cape-town",
  "johannesburg",
  "cairo",
  "lagos",
  "nairobi",
  "casablanca",
  "algiers",
  "tunis",
  "addis-ababa",
  "accra",
  "dakar",
  "abidjan",
  "kampala",
  "dar-es-salaam",
  "kigali",
  "kinshasa",
  "luanda",
  "maputo",
  "lusaka",
  "harare",
  "antananarivo",
  "gaborone",
  "windhoek",
  "khartoum",
  "almaty",
  "tashkent",
  "ulaanbaatar",
  "reykjavik",
  "perth",
  "auckland",
  "quito",
  "montevideo",
  "la-paz",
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
  const eloMap = new Map<string, EloAccumulator>();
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
    // Match app/api/rankings/route.ts EXACTLY so CrossAdmit Score & Score Rank are 100% identical site-wide
    const admittedSet = new Set<string>();
    const names = s.admittedUniversities || [];
    const slugs = s.admittedSlugs || [];
    const len = Math.max(names.length, slugs.length);
    for (let i = 0; i < len; i++) {
      const sl = resolveSlug(slugs[i], names[i]);
      if (sl) admittedSet.add(sl);
    }
    if (admittedSet.size < 2 || !admittedSet.has(regSlug)) continue;
    const regUni = uniBySlug.get(regSlug.toLowerCase());
    for (const other of admittedSet) {
      if (other === regSlug) continue;
      recordOutcome(regSlug, other);
      const otherUni = uniBySlug.get(other.toLowerCase());
      recordEloMatch(
        eloMap,
        regSlug,
        other,
        regUni?.yieldRate ?? 50,
        otherUni?.yieldRate ?? 50,
        { winnerMajor: s.registeredMajor, winnerRegion: regUni?.region }
      );
    }
  }

  // 3. Determine city slug collision disambiguation (cross-country & cross-US-state)
  const cityBaseCountries = new Map<string, Set<string>>();
  const usBaseStates = new Map<string, Set<string>>();
  for (const u of universities) {
    const raw = (u.city || "").trim();
    if (!raw) continue;
    const parts = raw.split(",").map((s) => s.trim());
    const base = (parts[0] || "").split("/")[0].trim();
    if (!base) continue;
    const bSlug = slugifyCity(base);
    if (!bSlug) continue;
    let set = cityBaseCountries.get(bSlug);
    if (!set) { set = new Set(); cityBaseCountries.set(bSlug, set); }
    set.add((u.countryCode || "XX").toUpperCase());
    if ((u.countryCode || "").toUpperCase() === "US" && parts[1] && /^[A-Z]{2}$/.test(parts[1])) {
      let stSet = usBaseStates.get(bSlug);
      if (!stSet) { stSet = new Set(); usBaseStates.set(bSlug, stSet); }
      stSet.add(parts[1]);
    }
  }

  const getCitySlugForUni = (u: (typeof universities)[number]): { citySlug: string; cityBase: string } => {
    const raw = (u.city || "").trim();
    const parts = raw.split(",").map((s) => s.trim());
    const base = (parts[0] || "").split("/")[0].trim() || u.country;
    const state = parts[1] && /^[A-Z]{2}$/.test(parts[1]) ? parts[1] : "";
    const cc = (u.countryCode || "XX").toUpperCase();
    const baseSlug = slugifyCity(base) || slugifyCity(u.country) || "other";

    // Preserve canonical legacy slugs for Washington D.C. & Cambridge MA
    if (cc === "US" && (raw === "Washington, D.C." || (baseSlug === "washington" && u.lng > -78))) {
      return { citySlug: "washington", cityBase: "Washington, D.C." };
    }
    if (cc === "US" && baseSlug === "cambridge" && (state === "MA" || u.lat > 42)) {
      return { citySlug: "cambridge-us", cityBase: "Cambridge, MA" };
    }

    // Disambiguate US cities that share a name across multiple US states (e.g. Portland, OR vs Portland, ME)
    const usStates = usBaseStates.get(baseSlug);
    if (cc === "US" && state && usStates && usStates.size > 1) {
      return { citySlug: `${baseSlug}-${state.toLowerCase()}`, cityBase: `${base}, ${state}` };
    }

    const countries = cityBaseCountries.get(baseSlug);
    if (countries && countries.size > 1) {
      return { citySlug: `${baseSlug}-${cc.toLowerCase()}`, cityBase: state ? `${base}, ${state}` : base };
    }
    return { citySlug: baseSlug, cityBase: state && usStates && usStates.size > 1 ? `${base}, ${state}` : base };
  };

  // 4. Compute CrossAdmit Score & CrossAdmit Score Rank IDENTICALLY to app/api/rankings/route.ts (sort=preference)
  const rawUniItems = universities
    .filter((u) => Number.isFinite(u.lat) && Number.isFinite(u.lng))
    .map((u) => {
      const slug = u.slug;
      const facet = facetBySlug.get(slug.toLowerCase());
      const wins = winsByUni.get(slug) || 0;
      const losses = lossesByUni.get(slug) || 0;
      const totalH2H = wins + losses;
      const measured = totalH2H >= 5;

      // Exact same opponent-strength-adjusted CrossAdmit Score as /api/rankings (synced 1:1)
      const crossAdmitRate = finalizeEloCrossAdmitScore(u.yieldRate, eloMap.get(slug));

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
      };
    });

  // Assign globalRank & countryRank strictly by CrossAdmit Score (matches /rankings default sort=preference 1:1!)
  rawUniItems.sort(
    (a, b) =>
      b.crossAdmitRate - a.crossAdmitRate ||
      b.totalH2H - a.totalH2H ||
      (b.facet?.count || 0) - (a.facet?.count || 0)
  );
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
    // Sort city universities by DB volume & CrossAdmit Score so major flagship schools show cleanly first
    list.sort((a, b) => b.dbCount - a.dbCount || b.crossAdmitRate - a.crossAdmitRate);
    const first = list[0];
    // Use median-guarded centroid so no lone outlier campus can ever skew a city hub pin
    const sortedLats = list.map((x) => x.lat).sort((a, b) => a - b);
    const sortedLngs = list.map((x) => x.lng).sort((a, b) => a - b);
    const medLat = sortedLats[Math.floor(sortedLats.length / 2)];
    const medLng = sortedLngs[Math.floor(sortedLngs.length / 2)];
    const inliers = list.filter((x) => Math.abs(x.lat - medLat) <= 0.8 && Math.abs(x.lng - medLng) <= 0.8);
    const centroidSource = inliers.length > 0 ? inliers : list;
    const lat = Math.round((centroidSource.reduce((s, x) => s + x.lat, 0) / centroidSource.length) * 10000) / 10000;
    const lng = Math.round((centroidSource.reduce((s, x) => s + x.lng, 0) / centroidSource.length) * 10000) / 10000;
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

    const featured = list.length >= 6 || totalDbCount >= 1200 || NOTABLE_COLLEGE_TOWNS.has(citySlug);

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

  cities.sort(
    (a, b) =>
      b.universityCount * 160 + b.totalDbCount - (a.universityCount * 160 + a.totalDbCount)
  );
  // Keep featured SSG city pages capped cleanly at top 135 hubs (all other cities render via dynamicParams!)
  let featuredUsed = 0;
  for (const c of cities) {
    if (c.featured) {
      featuredUsed++;
      if (featuredUsed > 135) c.featured = false;
    }
  }

  const summaryBundle: MapSummaryBundle = {
    version: 2,
    builtAt: new Date().toISOString(),
    totalUniversities: uniSummaries.length,
    totalDbRecords: lwBundle.records.length,
    totalCities: cities.length,
    universities: uniSummaries,
    cities,
  };

  const summaryGzPath = path.join(process.cwd(), "data", "map-summary.json.gz");
  const legacySummaryJsonPath = path.join(process.cwd(), "data", "map-summary.json");
  const detailsPath = path.join(process.cwd(), "data", "map-details.json.gz");

  const summaryJson = JSON.stringify(summaryBundle);
  const summaryGz = zlib.gzipSync(summaryJson, { level: 6 });
  fs.writeFileSync(summaryGzPath, summaryGz);
  if (fs.existsSync(legacySummaryJsonPath)) fs.unlinkSync(legacySummaryJsonPath);

  const detailsJson = JSON.stringify(uniDetails);
  const detailsGz = zlib.gzipSync(detailsJson, { level: 6 });
  fs.writeFileSync(detailsPath, detailsGz);

  const featuredCount = cities.filter((c) => c.featured).length;
  console.log(
    `Built map-summary.json.gz (${Math.round(summaryGz.length / 1024)}KB gz / ${Math.round(summaryJson.length / 1024)}KB raw) + map-details.json.gz (${Math.round(detailsGz.length / 1024)}KB) in ${Date.now() - t0}ms | unis=${uniSummaries.length} | cities=${cities.length} (featured SSG=${featuredCount})`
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
