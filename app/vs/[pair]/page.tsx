import type { Metadata } from "next";
import VsDetailClient from "@/components/VsDetailClient";
import VsSeoBottomSection from "@/components/VsSeoBottomSection";
import { buildVsPairData } from "@/lib/vsData";
import { buildAllComparisons, getCuratedMatchups, getUniversitiesLite } from "@/lib/dataStore";
import { getHubsForUniversity } from "@/lib/rankingHubs";
import { resolveVsNativeLang } from "@/lib/pageLang";
import gscPriorityVsPairs from "@/data/gsc-priority-vs-pairs.json";

const GSC_PROVEN_VS_SET = new Set<string>(
  Array.isArray(gscPriorityVsPairs) ? (gscPriorityVsPairs as string[]) : []
);

export const revalidate = 300;
export const dynamicParams = true;

const BASE_URL = "https://www.crossadmit.com";

const PREBUILT_TOP_PAIRS = [
  "snu-vs-yonsei",
  "snu-vs-korea",
  "yonsei-vs-korea",
  "skku-vs-korea",
  "skku-vs-hanyang",
  "sogang-vs-skku",
  "sogang-vs-hanyang",
  "hanyang-vs-korea",
  "yonsei-vs-kaist",
  "kaist-vs-snu",
  "kaist-vs-postech",
  "med-vs-snu",
  "pharm-vs-snu",
  "dent-vs-snu",
  "oriental-vs-snu",
  "cau-vs-khu",
  "hufs-vs-uos",
  "ewha-vs-cau",
  "konkuk-vs-dongguk",
  "dongguk-vs-hongik",
  "pnu-vs-knu",
  "gist-vs-unist",
  "dgist-vs-unist",
  "hanyang-vs-unist",
  "inha-vs-ajou",
  "ks-kr-vs-deu",
  "inu-vs-myongji",
  "korea-sejong-vs-dankook-cheonan",
  "hanbat-vs-kongju",
  "anyang-u-vs-sungkyul",
  "seoultech-vs-sejong",
  "seoultech-vs-kookmin",
  "baekseok-vs-hoseo",
  "jnu-vs-cbnu",
  "cbnu-vs-kangwon",
  "cbnu-vs-jbnu",
  "gachon-vs-sangmyung",
  "suwon-u-vs-kangnam-u",
  "donga-vs-changwon-u",
  "handong-vs-soongsil",
  "shinhan-u-vs-daejin",
  "gnu-vs-kangwon",
  "myongji-vs-kyonggi",
  "ajou-vs-sejong",
  "knu-vs-inha",
  "inu-vs-cbnu",
  "cau-vs-uos",
  "seoularts-vs-dima",
  "harvard-vs-stanford",
  "mit-vs-stanford",
  "stanford-vs-uc-berkeley",
  "yale-vs-princeton",
  "uc-berkeley-vs-ucla",
  "ucla-vs-usc",
  "columbia-vs-upenn",
  "cornell-vs-brown",
  "uchicago-vs-columbia",
  "duke-vs-northwestern",
  "nyu-vs-bu",
  "cmu-vs-uc-berkeley",
  "oxford-vs-cambridge",
  "imperial-vs-ucl",
  "lse-vs-ucl",
  "utokyo-vs-kyoto",
  "waseda-vs-keio",
  "osaka-vs-tohoku",
  "utokyo-vs-waseda",
  "utokyo-vs-keio",
  "kyoto-vs-osaka",
  "waseda-vs-meiji",
  "keio-vs-meiji",
  "meiji-vs-aoyama",
  "meiji-vs-rikkyo",
  "doshisha-vs-ritsumeikan",
  "osaka-vs-kobe",
  "tsinghua-vs-peking",
  "fudan-vs-sjtu",
  "zju-vs-ustc",
  "hku-vs-cuhk",
  "hku-vs-hkust",
  "usp-vs-unicamp",
  "unam-vs-tec-monterrey",
  "uc-chile-vs-uchile",
  "uniandes-vs-unal",
  "uba-vs-utdt",
  "koc-vs-metu",
  "nyu-abudhabi-vs-khalifa",
  "kaust-vs-kfupm",
  "technion-vs-tel-aviv",
  "iit-bombay-vs-iit-delhi",
  "iit-madras-vs-iit-kanpur",
  "bits-pilani-vs-iiit-hyderabad",
  "eth-zurich-vs-epfl",
  "tum-vs-lmu-munich",
  "tum-vs-rwth-aachen",
  "sciences-po-vs-hec-paris",
  "bocconi-vs-polimi",
  "nus-vs-ntu-sg",
  "utoronto-vs-waterloo",
  "ubc-vs-mcgill",
  "unimelb-vs-usyd",
  "anu-vs-unsw",
  "chula-vs-mahidol",
  "ui-id-vs-itb-id",
];

export function generateStaticParams() {
  const pairSet = new Set<string>(PREBUILT_TOP_PAIRS);
  for (const m of getCuratedMatchups()) {
    if (m.leftSlug && m.rightSlug) {
      pairSet.add(`${m.leftSlug}-vs-${m.rightSlug}`);
    }
  }
  return [...pairSet].map((pair) => ({ pair }));
}

function parsePairSlug(pair: string): [string, string] {
  const decoded = decodeURIComponent(pair);
  const idx = decoded.indexOf("-vs-");
  if (idx > 0) {
    return [decoded.slice(0, idx), decoded.slice(idx + 4)];
  }
  return ["snu", "yonsei"];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pair: string }>;
}): Promise<Metadata> {
  const { pair } = await params;
  const [lSlug, rSlug] = parsePairSlug(pair);
  const payload = await buildVsPairData({
    leftParam: lSlug,
    rightParam: rSlug,
    includeLiveSupabase: false,
    maxSubmissions: 1,
  });

  if (!payload) {
    return { title: "University Cross-Admit Comparison" };
  }

  const { left, right, stats } = payload;
  const { leftPct, rightPct, totalAdmitted, dataSource } = stats;
  const hasRealData = totalAdmitted > 0 && dataSource !== "none" && dataSource !== "estimated";
  const bothKr = left.region === "KR" && right.region === "KR";
  const bothHaveOfficialStats = Boolean(
    left.officialStats?.tuitionAnnualKrw &&
      right.officialStats?.tuitionAnnualKrw &&
      left.countryCode &&
      left.countryCode === right.countryCode
  );
  const canonicalPairKey = `${left.slug}-vs-${right.slug}`;
  const reversedPairKey = `${right.slug}-vs-${left.slug}`;
  const isPrebuiltPair =
    PREBUILT_TOP_PAIRS.includes(canonicalPairKey) ||
    PREBUILT_TOP_PAIRS.includes(reversedPairKey);
  const isGscProvenPair =
    GSC_PROVEN_VS_SET.has(canonicalPairKey) ||
    GSC_PROVEN_VS_SET.has(reversedPairKey);
  // Index ANY pair with n >= 1 real cross-admit record OR rich same-country official disclosure comparison (all KR pairs) OR prebuilt/GSC-proven pairs!
  const isIndexable =
    (hasRealData && totalAdmitted >= 1) ||
    bothHaveOfficialStats ||
    isPrebuiltPair ||
    isGscProvenPair;
  const canonicalUrl = `${BASE_URL}/vs/${encodeURIComponent(left.slug)}-vs-${encodeURIComponent(right.slug)}`;
  const ogUrl = `${BASE_URL}/api/og/vs?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(right.slug)}`;

  const winnerIsLeft = leftPct >= rightPct;
  const winPct = Math.round(winnerIsLeft ? leftPct : rightPct);
  const winNameKo = (winnerIsLeft ? left.name.ko : right.name.ko).replace(/대학교$/, "대");
  const leftShortKo = left.name.ko.replace(/대학교$/, "대");
  const rightShortKo = right.name.ko.replace(/대학교$/, "대");
  const leftShortEn = left.shortName && left.shortName.length <= 22 ? left.shortName : left.name.en;
  const rightShortEn = right.shortName && right.shortName.length <= 22 ? right.shortName : right.name.en;
  const winNameEn = winnerIsLeft ? leftShortEn : rightShortEn;

  const lCc = String(left.countryCode || "").toUpperCase();
  const rCc = String(right.countryCode || "").toUpperCase();
  const sameCountry = lCc && lCc === rCc ? lCc : "";
  const ES_COUNTRIES = new Set(["MX", "CL", "AR", "CO", "ES", "PE", "UY", "EC"]);
  const bothEs = ES_COUNTRIES.has(lCc) && ES_COUNTRIES.has(rCc);
  const ZH_COUNTRIES = new Set(["CN", "TW", "HK", "MO"]);
  const bothZh = ZH_COUNTRIES.has(lCc) && ZH_COUNTRIES.has(rCc);

  let title: string;
  let description: string;
  let extraKeywords: string[] = [];

  if (bothKr) {
    title = hasRealData
      ? `${leftShortKo} vs ${rightShortKo} 비교: 크로스어드밋 스코어 ${winPct}% ${winNameKo} (n=${totalAdmitted}) · 등록금·취업률`
      : `${leftShortKo} vs ${rightShortKo} 비교 · 등록금·취업률·기숙사·크로스어드밋 스코어 (2026–2027)`;
    const leftEmp = left.officialStats?.employmentRate ? ` 취업률 ${left.officialStats.employmentRate}%` : "";
    const rightEmp = right.officialStats?.employmentRate ? ` 취업률 ${right.officialStats.employmentRate}%` : "";
    description = `${
      hasRealData
        ? `[2026–2027 실측 n=${totalAdmitted}] ${left.name.ko} ${leftPct}% vs ${right.name.ko} ${rightPct}%. `
        : `아직 실측 크로스어드밋 스코어 데이터가 없습니다. 첫 번째 실제 선택 기록을 남겨보세요. `
    }${left.name.ko}(${left.officialStats?.tuitionAnnualKrw ? `연 ${left.officialStats.tuitionAnnualKrw}만` : ""}${leftEmp}) vs ${right.name.ko}(${right.officialStats?.tuitionAnnualKrw ? `연 ${right.officialStats.tuitionAnnualKrw}만` : ""}${rightEmp}) 등록금·장학금·기숙사·추합·복수합격 후기까지 한눈에 비교하세요.`;
  } else if (sameCountry === "BR") {
    title = hasRealData
      ? `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score ${winPct}% ${winNameEn} (n=${totalAdmitted})`
      : `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score & Comparação (2026–2027)`;
    description = `${
      hasRealData
        ? `[CrossAdmit Score 2026–2027 · n=${totalAdmitted}] ${left.name.en} ${leftPct}% vs ${right.name.en} ${rightPct}%. `
        : `Ainda sem registros de CrossAdmit Score entre ${left.name.en} e ${right.name.en}. Registre sua escolha anonimamente. `
    }Veja o CrossAdmit Score e qual universidade os aprovados em ambas escolhem na prática, bolsas e avaliações reais.`;
    extraKeywords = [`${leftShortEn} vs ${rightShortEn} CrossAdmit Score`, `${leftShortEn} ou ${rightShortEn}`, `comparação ${leftShortEn} ${rightShortEn}`, "vestibular", "SISU", "FUVEST", "ENEM"];
  } else if (sameCountry === "VN") {
    title = hasRealData
      ? `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score ${winPct}% ${winNameEn} (n=${totalAdmitted})`
      : `So Sánh ${leftShortEn} vs ${rightShortEn} — CrossAdmit Score (2026–2027)`;
    description = `${
      hasRealData
        ? `[CrossAdmit Score 2026–2027 · n=${totalAdmitted}] ${left.name.en} ${leftPct}% vs ${right.name.en} ${rightPct}%. `
        : `Chưa có dữ liệu CrossAdmit Score giữa ${left.name.en} và ${right.name.en}. Chia sẻ lựa chọn ẩn danh của bạn. `
    }Xem CrossAdmit Score và sinh viên trúng tuyển cả hai trường thực tế chọn trường nào, học bổng và đánh giá thật.`;
    extraKeywords = [`${leftShortEn} vs ${rightShortEn} CrossAdmit Score`, `so sánh ${leftShortEn} và ${rightShortEn}`, `nên chọn ${leftShortEn} hay ${rightShortEn}`, "tuyển sinh đại học"];
  } else if (sameCountry === "JP") {
    const lJa = left.name.ja || leftShortEn;
    const rJa = right.name.ja || rightShortEn;
    const winJa = winnerIsLeft ? lJa : rJa;
    title = hasRealData
      ? `${lJa} vs ${rJa} (${leftShortEn} vs ${rightShortEn}): CrossAdmitスコア ${winPct}%が${winJa}`
      : `${lJa} vs ${rJa} (${leftShortEn} vs ${rightShortEn}) CrossAdmitスコア比較 2026–2027`;
    description = `${
      hasRealData
        ? `[2026–2027 CrossAdmitスコア n=${totalAdmitted}] ${lJa} ${leftPct}% vs ${rJa} ${rightPct}%。`
        : `${lJa}と${rJa}のCrossAdmitスコアはまだありません。匿名10秒で最初の進学先を登録できます。`
    }両方合格した受験生が実際にどちらへ進学したか、CrossAdmitスコア・学部別・リアルな選択理由を比較。`;
    extraKeywords = [`${lJa} ${rJa} CrossAdmitスコア`, `${lJa} ${rJa} どっち`, "大学比較", "併願"];
  } else if (bothEs) {
    title = hasRealData
      ? `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score ${winPct}% ${winNameEn} (n=${totalAdmitted})`
      : `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score y Comparativa (2026–2027)`;
    description = `${
      hasRealData
        ? `[CrossAdmit Score 2026–2027 · n=${totalAdmitted}] ${left.name.en} ${leftPct}% vs ${right.name.en} ${rightPct}%. `
        : `Aún no hay registros de CrossAdmit Score entre ${left.name.en} y ${right.name.en}. Registra tu decisión anónimamente. `
    }Descubre el CrossAdmit Score y qué universidad eligen realmente los admitidos en ambas, becas y reseñas reales.`;
    extraKeywords = [`${leftShortEn} vs ${rightShortEn} CrossAdmit Score`, `${leftShortEn} o ${rightShortEn}`, `comparar ${leftShortEn} y ${rightShortEn}`, "admisión universitaria"];
  } else if (bothZh) {
    const lZh = left.name.zh || leftShortEn;
    const rZh = right.name.zh || rightShortEn;
    const winZh = winnerIsLeft ? lZh : rZh;
    title = hasRealData
      ? `${lZh} vs ${rZh}：CrossAdmit 评分 ${winPct}% 選擇${winZh}（n=${totalAdmitted}）`
      : `${lZh} vs ${rZh} CrossAdmit 评分對比（2026–2027）`;
    description = `${
      hasRealData
        ? `[2026–2027 CrossAdmit 评分 n=${totalAdmitted}] ${lZh} ${leftPct}% vs ${rZh} ${rightPct}%。`
        : `目前尚無 ${lZh} 與 ${rZh} 的 CrossAdmit 评分數據，歡迎10秒匿名提交你的真實選擇。`
    }查看兩所名校 CrossAdmit 评分、專業偏好、獎學金與真實學生評價。`;
    extraKeywords = [`${lZh} ${rZh} CrossAdmit 评分`, `${lZh}和${rZh}怎麼選`, `${lZh} vs ${rZh} 錄取`, "大學比較"];
  } else if (sameCountry === "ID") {
    title = hasRealData
      ? `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score ${winPct}% ${winNameEn} (n=${totalAdmitted})`
      : `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score & Perbandingan (2026–2027)`;
    description = `${
      hasRealData
        ? `[CrossAdmit Score 2026–2027 · n=${totalAdmitted}] ${left.name.en} ${leftPct}% vs ${right.name.en} ${rightPct}%. `
        : `Belum ada data CrossAdmit Score untuk ${left.name.en} vs ${right.name.en}. Bagikan pilihanmu secara anonim. `
    }Lihat CrossAdmit Score dan universitas mana yang benar-benar dipilih mahasiswa yang diterima di keduanya.`;
    extraKeywords = [`${leftShortEn} vs ${rightShortEn} CrossAdmit Score`, `perbandingan ${leftShortEn} dan ${rightShortEn}`, "SNBP", "SNBT", "pilih kampus"];
  } else if (sameCountry === "TR") {
    title = hasRealData
      ? `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score %${winPct} ${winNameEn} (n=${totalAdmitted})`
      : `${leftShortEn} vs ${rightShortEn} CrossAdmit Score Karşılaştırma (2026–2027)`;
    description = `${
      hasRealData
        ? `[CrossAdmit Score 2026–2027 · n=${totalAdmitted}] ${left.name.en} %${leftPct} vs ${right.name.en} %${rightPct}. `
        : `${left.name.en} vs ${right.name.en} için henüz CrossAdmit Score kaydı yok. Kararını anonim olarak ekle. `
    }Her iki üniversiteyi kazanan öğrencilerin CrossAdmit Score ve gerçek tercih oranlarını karşılaştır.`;
    extraKeywords = [`${leftShortEn} vs ${rightShortEn} CrossAdmit Score`, `${leftShortEn} mü ${rightShortEn} mü`, "YKS tercih", "üniversite karşılaştırma"];
  } else if (["FR", "BE"].includes(lCc) && ["FR", "BE"].includes(rCc)) {
    title = hasRealData
      ? `${leftShortEn} vs ${rightShortEn} : CrossAdmit Score ${winPct}% ${winNameEn} (n=${totalAdmitted})`
      : `${leftShortEn} vs ${rightShortEn} : CrossAdmit Score & Comparatif (2026–2027)`;
    description = `${
      hasRealData
        ? `[CrossAdmit Score 2026–2027 · n=${totalAdmitted}] ${left.name.en} ${leftPct}% vs ${right.name.en} ${rightPct}%. `
        : `Aucun dossier CrossAdmit Score encore enregistré pour ${left.name.en} vs ${right.name.en}. Partagez votre choix anonymement. `
    }Découvrez le CrossAdmit Score et quelle université choisissent les étudiants admis aux deux.`;
    extraKeywords = [`${leftShortEn} vs ${rightShortEn} CrossAdmit Score`, `${leftShortEn} ou ${rightShortEn}`, "Parcoursup", "classement universités"];
  } else if (["DE", "AT"].includes(lCc) && ["DE", "AT"].includes(rCc)) {
    title = hasRealData
      ? `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score ${winPct}% ${winNameEn} (n=${totalAdmitted})`
      : `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score & Uni-Vergleich (2026–2027)`;
    description = `${
      hasRealData
        ? `[CrossAdmit Score 2026–2027 · n=${totalAdmitted}] ${left.name.en} ${leftPct}% vs ${right.name.en} ${rightPct}%. `
        : `Noch keine CrossAdmit Score Daten für ${left.name.en} vs ${right.name.en}. Trage deine Wahl anonym ein. `
    }Vergleiche CrossAdmit Score, echte Entscheidungen von Doppelzugelassenen, Fachrichtungen & Erfahrungsberichte.`;
    extraKeywords = [`${leftShortEn} vs ${rightShortEn} CrossAdmit Score`, `${leftShortEn} oder ${rightShortEn}`, "Uni Vergleich", "Studienwahl"];
  } else if (sameCountry === "TH") {
    title = hasRealData
      ? `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score ${winPct}% ${winNameEn} (n=${totalAdmitted})`
      : `เปรียบเทียบ ${leftShortEn} vs ${rightShortEn} — CrossAdmit Score (2026–2027)`;
    description = `${
      hasRealData
        ? `[CrossAdmit Score 2026–2027 · n=${totalAdmitted}] ${left.name.en} ${leftPct}% vs ${right.name.en} ${rightPct}%. `
        : `ยังไม่มีข้อมูล CrossAdmit Score สำหรับ ${left.name.en} vs ${right.name.en} แชร์การเลือกแบบไม่ระบุตัวตนได้ใน 10 วินาที `
    }ดู CrossAdmit Score และสถิติจริงว่าผู้สอบติดทั้งสองมหาวิทยาลัยเลือกเรียนที่ไหน พร้อมรีวิวคณะและทุน`;
    extraKeywords = [`${leftShortEn} vs ${rightShortEn} CrossAdmit Score`, `${leftShortEn} กับ ${rightShortEn}`, "TCAS", "เปรียบเทียบมหาวิทยาลัย"];
  } else if (sameCountry === "IN") {
    title = hasRealData
      ? `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score ${winPct}% ${winNameEn} (n=${totalAdmitted})`
      : `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score & Comparison (2026–2027)`;
    description = `${
      hasRealData
        ? `[2026–2027 CrossAdmit Score · n=${totalAdmitted}] ${leftShortEn} ${leftPct}% vs ${rightShortEn} ${rightPct}%. `
        : `No verified CrossAdmit Score records yet for ${left.name.en} vs ${right.name.en}. Submit anonymously in 10 seconds. `
    }Compare CrossAdmit Score, real enrollment choices between ${left.name.en} and ${right.name.en}, JEE/NEET cutoffs, fees & student reviews.`;
    extraKeywords = [`${leftShortEn} vs ${rightShortEn} CrossAdmit Score`, `${leftShortEn} vs ${rightShortEn} placement`, "JoSAA", "IIT comparison"];
  } else {
    title = hasRealData
      ? `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score ${winPct}% ${winNameEn} (n=${totalAdmitted})`
      : `${leftShortEn} vs ${rightShortEn}: CrossAdmit Score & Score (2026–2027)`;
    description = `${
      hasRealData
        ? `[2026–2027 CrossAdmit Score · n=${totalAdmitted}] ${leftShortEn} ${leftPct}% vs ${rightShortEn} ${rightPct}%. `
        : `No verified CrossAdmit Score records yet for ${left.name.en} vs ${right.name.en}. Submit your real decision anonymously in 10 seconds. `
    }Compare CrossAdmit Score & see where students admitted to both ${left.name.en} and ${right.name.en} actually enroll — major splits, scholarships & reviews.`;
  }

  return {
    title,
    description,
    robots: isIndexable ? { index: true, follow: true } : { index: false, follow: true },
    alternates: {
      canonical: canonicalUrl,
    },
    keywords: [
      `${left.name.en} vs ${right.name.en}`,
      `${left.name.en} vs ${right.name.en} cross admit`,
      `${left.shortName} vs ${right.shortName}`,
      `${left.name.ko} vs ${right.name.ko}`,
      `${left.name.ko} ${right.name.ko} 동시합격`,
      `${left.name.zh} vs ${right.name.zh}`,
      `${left.name.ja} vs ${right.name.ja}`,
      "cross-admit",
      "revealed preference",
      "university comparison",
      "복수합격",
      "대학 선호도",
      ...extraKeywords,
    ],
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "CrossAdmit",
      type: "website",
      images: [
        {
          url: ogUrl,
          width: 1200,
          height: 630,
          alt: `${left.name.en} vs ${right.name.en} Cross-Admit Comparison`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogUrl],
    },
  };
}

export default async function VsPairPage({
  params,
}: {
  params: Promise<{ pair: string }>;
}) {
  const { pair } = await params;
  const [leftSlug, rightSlug] = parsePairSlug(pair);
  const initialData = await buildVsPairData({
    leftParam: leftSlug,
    rightParam: rightSlug,
    includeLiveSupabase: false,
    maxSubmissions: 80,
  });

  const nativeLang = initialData
    ? resolveVsNativeLang(initialData.left, initialData.right)
    : "en";

  const jsonLd = initialData
    ? {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "CrossAdmit", item: BASE_URL },
              { "@type": "ListItem", position: 2, name: "VS Arena", item: `${BASE_URL}/vs` },
              {
                "@type": "ListItem",
                position: 3,
                name:
                  nativeLang === "ko"
                    ? `${initialData.left.name.ko} vs ${initialData.right.name.ko}`
                    : nativeLang === "ja"
                    ? `${initialData.left.name.ja || initialData.left.name.en} vs ${initialData.right.name.ja || initialData.right.name.en}`
                    : `${initialData.left.name.en} vs ${initialData.right.name.en}`,
                item: `${BASE_URL}/vs/${initialData.left.slug}-vs-${initialData.right.slug}`,
              },
            ],
          },
          {
            "@type": "Dataset",
            inLanguage: nativeLang,
            name: `${initialData.left.name.en} vs ${initialData.right.name.en} Cross-Admit Revealed Preference Dataset`,
            description:
              initialData.stats.totalAdmitted > 0 && initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated"
                ? `Head-to-head revealed preference comparison between ${initialData.left.name.en} (${initialData.stats.leftPct}%) and ${initialData.right.name.en} (${initialData.stats.rightPct}%) based on n=${initialData.stats.totalAdmitted} dual-admitted student records.`
                : `Head-to-head comparison page between ${initialData.left.name.en} and ${initialData.right.name.en}. No dual-admitted student records submitted yet.`,
            url: `${BASE_URL}/vs/${initialData.left.slug}-vs-${initialData.right.slug}`,
            creator: {
              "@type": "Organization",
              name: "CrossAdmit",
              url: BASE_URL,
            },
            keywords: [
              initialData.left.name.en,
              initialData.right.name.en,
              ...(nativeLang === "ko" ? [initialData.left.name.ko, initialData.right.name.ko] : []),
              ...(nativeLang === "ja" ? [initialData.left.name.ja || initialData.left.name.en, initialData.right.name.ja || initialData.right.name.en, "W合格"] : []),
              "Cross-Admit",
              "University Admissions",
            ],
          },
          {
            "@type": "FAQPage",
            inLanguage: nativeLang,
            mainEntity: [
              ...(nativeLang === "ko"
                ? [
                    {
                      "@type": "Question",
                      name: `${initialData.left.name.ko}와 ${initialData.right.name.ko}에 동시 합격하면 어디를 더 많이 선택하나요?`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text:
                          initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated" && initialData.stats.totalAdmitted > 0
                            ? `CrossAdmit 실측 동시합격 데이터(표본 n=${initialData.stats.totalAdmitted}) 기준, ${initialData.left.name.ko} 선택률은 ${initialData.stats.leftPct}%, ${initialData.right.name.ko} 선택률은 ${initialData.stats.rightPct}%입니다. 장학금·전공 적합성·진로·통학 여건 등 실제 합격자 선택 사유를 함께 확인할 수 있습니다.`
                            : `현재 ${initialData.left.name.ko}와 ${initialData.right.name.ko} 간 실측 동시합격 데이터가 아직 없습니다. 두 대학에 동시 합격한 학생이 익명으로 기록을 남기면 실시간으로 통계가 공개됩니다.`,
                      },
                    },
                    ...(initialData.left.officialStats?.tuitionAnnualKrw ||
                    initialData.right.officialStats?.tuitionAnnualKrw
                      ? [
                          {
                            "@type": "Question",
                            name: `${initialData.left.name.ko}와 ${initialData.right.name.ko}의 등록금·장학금·기숙사·취업률은 어떻게 다른가요?`,
                            acceptedAnswer: {
                              "@type": "Answer",
                              text: `대학알리미 공시 기준 ${initialData.left.name.ko}는 연간 등록금 ${initialData.left.officialStats?.tuitionAnnualKrw ?? "-"}만원·1인당 장학금 ${initialData.left.officialStats?.scholarshipPerStudentKrw ?? "-"}만원·취업률 ${initialData.left.officialStats?.employmentRate ?? "-"}%·기숙사 수용률 ${initialData.left.officialStats?.dormRate ?? "-"}%이며, ${initialData.right.name.ko}는 연간 등록금 ${initialData.right.officialStats?.tuitionAnnualKrw ?? "-"}만원·1인당 장학금 ${initialData.right.officialStats?.scholarshipPerStudentKrw ?? "-"}만원·취업률 ${initialData.right.officialStats?.employmentRate ?? "-"}%·기숙사 수용률 ${initialData.right.officialStats?.dormRate ?? "-"}%입니다.`,
                            },
                          },
                        ]
                      : []),
                  ]
                : [
                    {
                      "@type": "Question",
                      name: `Between ${initialData.left.name.en} and ${initialData.right.name.en}, which university do dual-admitted students choose?`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text:
                          initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated" && initialData.stats.totalAdmitted > 0
                            ? `According to CrossAdmit revealed preference data (n=${initialData.stats.totalAdmitted}), ${initialData.stats.leftPct}% of students admitted to both choose ${initialData.left.name.en} while ${initialData.stats.rightPct}% choose ${initialData.right.name.en}. Key decision drivers include major fit, scholarships, career placement, and campus location.`
                            : `There are currently no dual-admitted student records submitted yet between ${initialData.left.name.en} and ${initialData.right.name.en}. Dual-admitted students can submit their own anonymous decision at crossadmit.com/go to build live sample data.`,
                      },
                    },
                  ]),
              ...(initialData.left.countryCode === "BR" && initialData.right.countryCode === "BR"
                ? [
                    {
                      "@type": "Question",
                      name: `Entre ${initialData.left.name.en} e ${initialData.right.name.en}, qual universidade os aprovados em ambas escolhem?`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text:
                          initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated" && initialData.stats.totalAdmitted > 0
                            ? `Segundo dados reais de aprovação dupla do CrossAdmit (n=${initialData.stats.totalAdmitted}), ${initialData.stats.leftPct}% escolhem ${initialData.left.name.en} e ${initialData.stats.rightPct}% escolhem ${initialData.right.name.en}.`
                            : `Ainda não há registros de aprovação dupla entre ${initialData.left.name.en} e ${initialData.right.name.en} no CrossAdmit.`,
                      },
                    },
                  ]
                : []),
              ...(initialData.left.countryCode === "VN" && initialData.right.countryCode === "VN"
                ? [
                    {
                      "@type": "Question",
                      name: `Trúng tuyển cả ${initialData.left.name.en} và ${initialData.right.name.en} thì sinh viên chọn trường nào nhiều hơn?`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text:
                          initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated" && initialData.stats.totalAdmitted > 0
                            ? `Theo dữ liệu thực tế CrossAdmit (n=${initialData.stats.totalAdmitted}), ${initialData.stats.leftPct}% chọn ${initialData.left.name.en} và ${initialData.stats.rightPct}% chọn ${initialData.right.name.en}.`
                            : `Hiện chưa có dữ liệu trúng tuyển song song giữa ${initialData.left.name.en} và ${initialData.right.name.en}.`,
                      },
                    },
                  ]
                : []),
              ...(initialData.left.countryCode === "JP" && initialData.right.countryCode === "JP"
                ? [
                    {
                      "@type": "Question",
                      name: `${initialData.left.name.ja || initialData.left.name.en}と${initialData.right.name.ja || initialData.right.name.en}に両方合格したらどちらを選ぶ人が多いですか？`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text:
                          initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated" && initialData.stats.totalAdmitted > 0
                            ? `CrossAdmitの実測データ(n=${initialData.stats.totalAdmitted})では、${initialData.left.name.ja || initialData.left.name.en}が${initialData.stats.leftPct}%、${initialData.right.name.ja || initialData.right.name.en}が${initialData.stats.rightPct}%となっています。`
                            : `現在、${initialData.left.name.ja || initialData.left.name.en}と${initialData.right.name.ja || initialData.right.name.en}のW合格データはまだ登録されていません。`,
                      },
                    },
                  ]
                : []),
              ...(["MX", "CL", "AR", "CO", "ES", "PE"].includes(String(initialData.left.countryCode || "")) &&
              ["MX", "CL", "AR", "CO", "ES", "PE"].includes(String(initialData.right.countryCode || ""))
                ? [
                    {
                      "@type": "Question",
                      name: `Entre ${initialData.left.name.en} y ${initialData.right.name.en}, ¿qué universidad eligen los admitidos en ambas?`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text:
                          initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated" && initialData.stats.totalAdmitted > 0
                            ? `Según los datos reales de admisión doble de CrossAdmit (n=${initialData.stats.totalAdmitted}), el ${initialData.stats.leftPct}% elige ${initialData.left.name.en} y el ${initialData.stats.rightPct}% elige ${initialData.right.name.en}.`
                            : `Aún no hay registros de admisión doble entre ${initialData.left.name.en} y ${initialData.right.name.en}.`,
                      },
                    },
                  ]
                : []),
              ...(["FR", "BE"].includes(String(initialData.left.countryCode || "")) &&
              ["FR", "BE"].includes(String(initialData.right.countryCode || ""))
                ? [
                    {
                      "@type": "Question",
                      name: `Entre ${initialData.left.name.en} et ${initialData.right.name.en}, quelle université choisissent les étudiants admis aux deux ?`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text:
                          initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated" && initialData.stats.totalAdmitted > 0
                            ? `Selon les données réelles CrossAdmit (n=${initialData.stats.totalAdmitted}), ${initialData.stats.leftPct}% choisissent ${initialData.left.name.en} et ${initialData.stats.rightPct}% choisissent ${initialData.right.name.en}.`
                            : `Aucun dossier de double admission n'est encore enregistré entre ${initialData.left.name.en} et ${initialData.right.name.en}.`,
                      },
                    },
                  ]
                : []),
              ...(["DE", "AT"].includes(String(initialData.left.countryCode || "")) &&
              ["DE", "AT"].includes(String(initialData.right.countryCode || ""))
                ? [
                    {
                      "@type": "Question",
                      name: `Welche Universität wählen Doppelzugelassene zwischen ${initialData.left.name.en} und ${initialData.right.name.en} häufiger?`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text:
                          initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated" && initialData.stats.totalAdmitted > 0
                            ? `Laut realen CrossAdmit-Daten (n=${initialData.stats.totalAdmitted}) wählen ${initialData.stats.leftPct}% ${initialData.left.name.en} und ${initialData.stats.rightPct}% ${initialData.right.name.en}.`
                            : `Für ${initialData.left.name.en} vs ${initialData.right.name.en} liegen noch keine Doppelzulassungs-Daten vor.`,
                      },
                    },
                  ]
                : []),
              ...(initialData.left.countryCode === "TH" && initialData.right.countryCode === "TH"
                ? [
                    {
                      "@type": "Question",
                      name: `ระหว่าง ${initialData.left.name.en} กับ ${initialData.right.name.en} นักเรียนที่ติดทั้งสองที่เลือกเรียนที่ไหนมากกว่า?`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text:
                          initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated" && initialData.stats.totalAdmitted > 0
                            ? `จากข้อมูลจริง CrossAdmit (n=${initialData.stats.totalAdmitted}) ผู้สอบติดทั้งสองที่เลือก ${initialData.left.name.en} ${initialData.stats.leftPct}% และเลือก ${initialData.right.name.en} ${initialData.stats.rightPct}%`
                            : `ยังไม่มีข้อมูลผู้สอบติดทั้งสองสถาบันสำหรับ ${initialData.left.name.en} vs ${initialData.right.name.en}`,
                      },
                    },
                  ]
                : []),
              ...(initialData.left.countryCode === "ID" && initialData.right.countryCode === "ID"
                ? [
                    {
                      "@type": "Question",
                      name: `Antara ${initialData.left.name.en} dan ${initialData.right.name.en}, kampus mana yang lebih banyak dipilih mahasiswa yang diterima keduanya?`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text:
                          initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated" && initialData.stats.totalAdmitted > 0
                            ? `Berdasarkan data nyata CrossAdmit (n=${initialData.stats.totalAdmitted}), ${initialData.stats.leftPct}% memilih ${initialData.left.name.en} dan ${initialData.stats.rightPct}% memilih ${initialData.right.name.en}.`
                            : `Belum ada data penerimaan ganda untuk ${initialData.left.name.en} vs ${initialData.right.name.en}.`,
                      },
                    },
                  ]
                : []),
            ],
          },
        ],
      }
    : null;

  // Build SSR Related Matchups (8 high-sample rivals; falls back to n>=2 so mid-tier regional schools link tightly!)
  const uniNameBySlug = new Map(getUniversitiesLite().map((u) => [u.slug, u.name]));
  const allComparisonsForRelated = initialData ? buildAllComparisons(false) : [];
  const relatedPrimary = initialData
    ? allComparisonsForRelated
        .filter((c) => {
          if (!c.slug1 || !c.slug2 || c.totalAdmitted < 2) return false;
          const isSamePair =
            (c.slug1 === initialData.left.slug && c.slug2 === initialData.right.slug) ||
            (c.slug1 === initialData.right.slug && c.slug2 === initialData.left.slug);
          if (isSamePair) return false;
          return (
            c.slug1 === initialData.left.slug ||
            c.slug2 === initialData.left.slug ||
            c.slug1 === initialData.right.slug ||
            c.slug2 === initialData.right.slug
          );
        })
        .sort((a, b) => b.totalAdmitted - a.totalAdmitted)
        .slice(0, 8)
    : [];
  const relatedMatchups = relatedPrimary;

  const relatedHubs = initialData
    ? Array.from(
        new Map(
          [
            ...getHubsForUniversity(initialData.left.slug, 3),
            ...getHubsForUniversity(initialData.right.slug, 3),
          ].map((h) => [h.slug, h])
        ).values()
      ).slice(0, 5)
    : [];

  const hasRealPageData = Boolean(
    initialData &&
      initialData.stats.totalAdmitted > 0 &&
      initialData.stats.dataSource !== "none" &&
      initialData.stats.dataSource !== "estimated"
  );

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <VsDetailClient
        leftSlug={leftSlug}
        rightSlug={rightSlug}
        initialData={initialData}
        ssrLang={nativeLang}
      />
      {initialData && (
        <VsSeoBottomSection
          leftNameKo={initialData.left.name.ko}
          leftNameEn={initialData.left.name.en}
          leftNameJa={initialData.left.name.ja}
          leftShort={initialData.left.shortName}
          rightNameKo={initialData.right.name.ko}
          rightNameEn={initialData.right.name.en}
          rightNameJa={initialData.right.name.ja}
          rightShort={initialData.right.shortName}
          leftStats={initialData.left.officialStats}
          rightStats={initialData.right.officialStats}
          leftPct={initialData.stats.leftPct}
          rightPct={initialData.stats.rightPct}
          totalAdmitted={initialData.stats.totalAdmitted}
          hasRealPageData={hasRealPageData}
          ssrLang={nativeLang}
          relatedMatchups={relatedMatchups.map((c) => {
            const u1 = uniNameBySlug.get(c.slug1!);
            const u2 = uniNameBySlug.get(c.slug2!);
            return {
              id: c.id,
              slug1: c.slug1!,
              slug2: c.slug2!,
              university1Ko: u1?.ko || c.university1,
              university1En: u1?.en || c.university1,
              university1Ja: u1?.ja,
              university2Ko: u2?.ko || c.university2,
              university2En: u2?.en || c.university2,
              university2Ja: u2?.ja,
              percentage1: c.percentage1,
              percentage2: c.percentage2,
              totalAdmitted: c.totalAdmitted,
            };
          })}
          relatedHubs={relatedHubs.map((h) => ({
            slug: h.slug,
            titleKo: h.titleKo,
            titleEn: h.titleEn,
            titleJa: h.titleJa,
          }))}
        />
      )}
    </>
  );
}
