import type { CommunityLocaleKey } from "./communityTypes";

const KO_ID_STYLE = [
  "minsu04", "jhyun99", "seoyoon_k", "hyeonwoo22", "jiwon0314", "donghyun7", "yujin_p",
  "taehoon05", "sooyeon_m", "kmin_01", "sungmin88", "haein_06", "junseo25", "chaewon_l",
  "eunji_02", "yohan98", "seungwoo04", "subin_k", "hyunseok07", "dahye_05", "jongmin97",
  "yerin03", "woojin_24", "nayeon06", "siwoo_h", "jisoo99", "gunwoo05", "sohyeon_j",
  "kyungmin01", "boyoung82", "doyoon07", "jaemin_04", "hyejin02", "sangwoo95", "sebin_06",
  "yewon04", "hyunjun_k", "sujin_91", "chanhee05", "minji_03", "hyungwoo80", "eunseo06",
  "donguk98", "jeongwoo04", "seojun07", "jiyoon_m", "taeyang02", "minho_96", "yuna_04",
  "junho89", "somin_05", "jaehyun_p", "haeun03", "kyuhyun01", "dayeon_k", "wonbin04",
  "suyeon_99", "seongho81", "jinwoo_06", "gaeun05", "dongmin02", "yejin_l", "hojun97",
  "chaeyoung04", "sangmin03", "hyerin_j", "minjae06", "seunghyun94", "yeri_05", "jimin_02",
  "byungjun99", "soojin_04", "seungmin05", "hanbyeol03", "yunseo_k", "junyeong01", "eunbi_04",
  "taemin98", "gyuri_06", "jaewon05", "sumin_02", "hyunbin04", "seoyeon_p", "dohyun06",
  "jiho_03", "sunghoon95", "yeseul_04", "wooseok01", "mirae_97", "hyeonji05", "junhyeok03",
  "seungah_k", "daehyun02", "sieun_06", "taewoo99", "seulgi_01", "yoona_04", "minkyu05",
  "harin_07", "jongwoo84", "eunhye79", "minjeong81", "kyungsoo77", "sunyoung83", "jaehoon86",
];

const KO_NICK_STYLE = [
  "아아한잔", "감자튀김", "초코우유", "밤산책", "김치볶음밥", "구름빵", "소금빵", "파란우산",
  "노을빛", "만두국", "수박바", "모카번", "딸기라떼", "새벽공기", "오후세시", "도토리묵",
  "연어초밥", "민트초코", "붕어빵", "호떡", "아보카도", "비오는날", "겨울바다", "말차라떼",
  "치즈볼", "고구마라떼", "작은소나무", "느린거북이", "하늘보리", "까만고양이", "단팥빵",
  "우동한그릇", "식혜", "계란말이", "유자차", "오트밀", "카푸치노", "복숭아티", "순두부찌개",
  "떡볶이", "참치마요", "돈까스", "바닐라빈", "노랑나비", "창가자리", "종이비행기", "소보로",
  "허니버터", "마늘빵", "레몬에이드", "크루아상", "에그타르트", "망고빙수", "바나나우유",
  "콜드브루", "감귤주스", "크림파스타", "오렌지향", "솜사탕", "치즈케이크", "티라미수",
  "블루베리", "자몽에이드", "고래밥", "별사탕", "달고나", "군고구마", "수제비", "칼국수",
  "비빔국수", "냉모밀", "연유라떼", "얼그레이", "캐모마일", "루이보스", "초코칩", "옥수수빵",
  "호두과자", "마카롱", "카스테라", "스콘", "베이글", "프레즐", "토스트", "팬케이크",
  "고구마칩", "꿀꽈배기", "포카칩", "양파링", "새우깡", "바질토마토", "명란파스타",
  "하루", "민트", "코코", "모모", "보리", "두부", "루비", "콩이", "토토", "호두",
  "라떼", "모카", "유자", "체리", "레몬", "구름", "별이", "하늘", "바다", "노을",
  "봄날", "소라", "포도", "자두", "망고", "도토리", "땅콩", "앵두", "모과", "솔방울",
];

const KO_CASUAL_EN = [
  "blue_sky04", "coffee_time", "k_river22", "mellow07", "sunny_day9", "peach_tea", "lucky_77",
  "rainy_oct", "quiet_cat", "winter_02", "pixel_k", "soda_pop", "mint_05", "cloud_99",
  "cozy_room", "late_coffee", "velvet_k", "amber_04", "moon_light8", "toast_jam", "soft_wave",
  "paper_cup", "mild_brew", "honey_oat", "warm_tea", "night_bus03", "clear_sky", "sunday_am",
];

const EN_NAME_STYLE = [
  "alex_m99", "jordan_k", "emilyw04", "david.chen", "sara_lee22", "kevin_p", "rachel_t",
  "noah_b05", "maya.r", "ethan_g", "chloe_k06", "ryan_h24", "olivia_m", "tyler_j",
  "hannah_c", "lucas_w", "priya_s04", "daniel_l", "claire_n", "marcus_d", "sophia_z",
  "ben_park", "natalie_v", "sam_miller", "grace_y03", "aaron_f", "elena_m", "chris_t02",
  "kate_w", "liam_o", "zoe_k", "matt_r05", "andrea_c", "jason_kim98", "tina_wu", "dylan_s04",
  "lauren_b", "eric_z06", "megan_h", "nathan_p", "audrey_l", "josh_m03", "vanessa_r",
  "connor_d", "ashley_t05", "brandon_k", "julia_s02", "justin_c", "kayla_m", "owen_b04",
  "sydney_p", "caleb_w", "haley_r", "isaac_n", "caroline_g", "evan_h05", "melissa_k",
  "trevor_s", "nicole_y", "gavin_t", "arjun_m04", "ananya_k", "devon_p", "tessa_l",
  "felix_b99", "clara_v", "mateo_r05", "sofia_g", "leo_ng03", "iris_tan", "marco_f",
  "nina_s02", "patrick_w", "valerie_c", "adrian_m", "helena_k", "victor_l04", "sienna_r",
  "tobias_h", "miriam_d",
];

const EN_CASUAL_STYLE = [
  "bluejay_42", "icedmatcha", "maplesyrup_", "paperback99", "rainy_tuesday", "quiet_orbit",
  "toastandjam", "cobalt_fox", "velvet_pine", "lemon_spark", "sunday_brew", "north_harbor",
  "copper_mug", "mint_breeze", "amber_kite", "pocket_watch", "cedar_lane", "pixel_drift",
  "foggy_pier", "citrus_wave", "velvet_moss", "silver_finch", "oat_latte", "brick_road",
  "midnight_tea", "pinecone_7", "driftwood_k", "warm_biscuit", "skyline_04", "crisp_autumn",
  "quiet_ferry", "saffron_sky", "hazel_nut8", "river_pebble", "clover_field", "golden_hour9",
  "sparrow_wing", "linen_shirt", "coldbrew_sam", "sunny_porch", "mossy_stone", "redwood_path",
  "soft_static", "peach_soda", "plain_bagel", "teal_notebook", "copper_leaf", "harbor_fog",
  "tiny_cactus", "velvet_dusk", "lemon_tart", "breezy_oct", "quiet_creek", "paper_kite",
  "warm_cider", "mint_soda9", "indigo_owl", "cloudy_noon", "cedar_brook", "amber_rain",
  "waffle_iron", "mango_lassi", "espresso_shot", "fern_valley", "pebble_beach", "silver_birch",
  "olive_branch", "ginger_ale", "rusty_bike", "berry_scone", "meadow_lark", "chalk_board",
];

const JA_HANDLES = [
  "haru_04", "yuto_k", "sakura_m", "ren_06", "aoi_t", "kaito_05", "hinata_n", "sota_m",
  "mio_03", "riku_s", "yuna_k", "hayato_04", "koharu_22", "takumi_o", "akari_s", "daiki_99",
  "nanami_h", "shun_05", "kana_m", "ryo_t02", "yui_04", "kota_m", "mei_06", "toma_k",
  "rina_s03", "kenji_98", "ayaka_n", "yuma_05", "saki_t", "sho_04", "miku_02", "kenta_97",
  "natsu_k", "hiro_05", "asuka_m", "taichi_03", "honoka_s", "kazuki_04", "fumika_t", "ryota_99",
  "まっちゃ", "しろくま", "ねむい人", "カフェオレ", "そらまめ", "もなか", "きなこ", "よるさんぽ",
  "みかん", "あんぱん", "こむぎ", "おちゃづけ", "はちみつ", "ゆず茶", "たまごやき", "くろねこ",
  "ひまわり", "あめふり", "ほしぞら", "おにぎり", "抹茶ラテ", "クリームソーダ", "メロンパン",
  "たぬき", "ペンギン", "うさぎ", "ほうじ茶", "たいやき", "プリン", "かりんとう", "あんみつ",
  "みたらし", "しらす", "もも", "りんご", "ぶどう", "そら", "はる", "あき", "ふゆ",
];

const ZH_HANDLES = [
  "林小北", "阿泽04", "橘子汽水", "晚风吹", "芝士奶盖", "小鱼干", "青柠苏打", "糯米团子",
  "南风知意", "半糖去冰", "焦糖布丁", "白桃乌龙", "周周_k", "陈同学_", "芒果冰沙", "清晨薄雾",
  "草莓大福", "热可可", "云朵面包", "星星点灯", "阿木", "豆浆油条", "小鹿乱撞", "微风拂面",
  "芋泥波波", "抹茶冻", "晴天娃娃", "杨枝甘露", "冰美式", "菠萝包", "蛋挞控", "红豆沙",
  "西柚气泡", "海盐芝士", "桂花拿铁", "小熊软糖", "热干面", "奶茶加冰", "青团子", "脆桃子",
  "yoyo_lin", "kevin_z05", "momo_chen", "leo_wu04", "iris_xu", "jason_liu99", "vivi_zhou",
  "cici_wang", "allen_z", "nancy_lu", "eric_chen06", "claire_wu", "derek_li", "sylvia_q",
];

function fnv1a(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

const NUMERIC_SUFFIXES = ["", "", "", "2", "7", "9", "03", "04", "05", "06", "24", "25", "99", "12", "88"];

/**
 * Generates a deterministic, realistic human username/nickname for a given seed key and locale.
 * Never outputs robotic role labels ("mentor", "senior_advisor", "재학생", "dorm_picker", etc.).
 */
export function pickRealisticHandle(
  seedKey: string,
  locale: CommunityLocaleKey,
  options?: { allowAnon?: boolean; salt?: string }
): string {
  const h1 = fnv1a(`${options?.salt || "ca-handle-v2"}:${locale}:${seedKey}`);
  const h2 = fnv1a(`sub:${seedKey}:${locale}:${h1}`);

  // Keep a small natural anonymous share (~7%) only when explicitly allowed (mostly comments)
  if (options?.allowAnon && h1 % 14 === 0) {
    if (locale === "ko") return h2 % 3 === 0 ? "ㅇㅇ" : "익명";
    if (locale === "ja") return "匿名";
    if (locale === "zh") return "匿名用户";
    return "anon";
  }

  if (locale === "ko") {
    const bucket = h1 % 100;
    if (bucket < 42) {
      const base = KO_ID_STYLE[h2 % KO_ID_STYLE.length];
      // Slight deterministic variation on high hash ranges to prevent visible repetition across 2,700+ posts
      const variant = (h1 >>> 8) % 5;
      if (variant === 0) return base;
      if (variant === 1 && !/\d$/.test(base)) return `${base}${NUMERIC_SUFFIXES[(h2 >>> 4) % NUMERIC_SUFFIXES.length]}`;
      if (variant === 2) return base.replace(/\d+$/, String(1 + ((h2 >>> 3) % 98)).padStart(2, "0"));
      return base;
    }
    if (bucket < 86) {
      const base = KO_NICK_STYLE[h2 % KO_NICK_STYLE.length];
      const addNum = (h1 >>> 10) % 6 === 0;
      return addNum ? `${base}${1 + ((h2 >>> 4) % 99)}` : base;
    }
    return KO_CASUAL_EN[h2 % KO_CASUAL_EN.length];
  }

  if (locale === "ja") {
    const base = JA_HANDLES[h2 % JA_HANDLES.length];
    const isAscii = /^[a-z0-9_.]+$/i.test(base);
    if (isAscii && (h1 >>> 8) % 4 === 0) {
      return base.replace(/\d+$/, String(1 + ((h2 >>> 4) % 97)).padStart(2, "0"));
    }
    return base;
  }

  if (locale === "zh") {
    const base = ZH_HANDLES[h2 % ZH_HANDLES.length];
    if ((h1 >>> 8) % 5 === 0 && !/\d$/.test(base)) {
      return `${base}${1 + ((h2 >>> 4) % 99)}`;
    }
    return base;
  }

  // English / global
  const useName = (h1 % 100) < 55;
  const pool = useName ? EN_NAME_STYLE : EN_CASUAL_STYLE;
  const base = pool[h2 % pool.length];
  const variant = (h1 >>> 8) % 5;
  if (variant === 1 && !/\d$/.test(base)) {
    return `${base}${NUMERIC_SUFFIXES[(h2 >>> 4) % NUMERIC_SUFFIXES.length]}`;
  }
  if (variant === 2 && /\d+$/.test(base)) {
    return base.replace(/\d+$/, String(10 + ((h2 >>> 3) % 89)));
  }
  return base;
}

/**
 * Returns true if an existing seed handle looks robotic, role-labeled, or overused.
 */
export function isRoboticOrGenericHandle(raw?: string): boolean {
  const s = String(raw || "").trim();
  if (!s) return true;
  if (
    /^(?:mentor|senior_advisor|intl_scholar|alumni_desk|alumni_tech|phd_fellow|career_mentor|campus_archive|career_archive|Student|anon|Anonymous|익명|ㅇㅇ|재학생|복전러|장학생|수험생|취뽀선배|신입생|예비26|통학러|자취러|졸업반|편입러|취준생|화석|공대생|반수생|대학원생|현직자멘토|23학번|24학번|25학번|26학번|27학번|incoming_freshman|housing_q|prefrosh26|deciding_rn|throwaway_admit|pre_recruiting|classof26|classof27|firstyear|eng_major|freshman_help|intl_applicant|aid_question|night_owl|sophomore|grad_25|junior_cs|受験生|新1年|新入生|3年|2年|在学生|匿名|OB)$/i.test(
      s
    )
  ) {
    return true;
  }
  if (/_(student|mentor|senior|alumni|advisor|scholar)$/i.test(s) || /^net_/i.test(s)) {
    return true;
  }
  return false;
}
