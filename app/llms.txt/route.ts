import { NextResponse } from "next/server";
import {
  getUniversities,
  getCrossAdmitSubmissions,
  getAdmissionRecords,
  buildAllComparisons,
} from "@/lib/dataStore";

export async function GET() {
  const unis = getUniversities();
  const subs = getCrossAdmitSubmissions();
  const adms = getAdmissionRecords();
  const comparisons = buildAllComparisons(false).slice(0, 30);

  const krCount = unis.filter((u) => u.region === "KR").length;
  const usCount = unis.filter((u) => u.region === "US").length;
  const jpCount = unis.filter((u) => u.region === "JP").length;
  const cnCount = unis.filter((u) => u.region === "CN").length;
  const inCount = unis.filter((u) => u.region === "IN").length;
  const latamCount = unis.filter((u) => u.region === "LATAM").length;
  const meaCount = unis.filter((u) => u.region === "MEA").length;

  const topLines = comparisons
    .filter((c) => c.slug1 && c.slug2)
    .slice(0, 24)
    .map(
      (c) =>
        `- ${c.university1} vs ${c.university2}: ${c.percentage1}% vs ${c.percentage2}% (n=${c.totalAdmitted}) — https://www.crossadmit.com/vs/${c.slug1}-vs-${c.slug2}`
    )
    .join("\n");

  const body = `# CrossAdmit — Global University Cross-Admit (Revealed Preference) Dataset

> CrossAdmit measures **Revealed Preference** across ${unis.length.toLocaleString()} universities in 120 countries: when students are admitted to two universities simultaneously, which one do they actually choose to enroll in, and why?

## Dataset Summary
- Universities Covered: ${unis.length.toLocaleString()} (Korea ${krCount}, US ${usCount}, Japan ${jpCount}, China ${cnCount}, India ${inCount}, Latin America ${latamCount}, Middle East & Africa ${meaCount}, plus UK, Europe, Canada, Australia, SEA)
- Individual Admissions Records (Raw DB): ${adms.length.toLocaleString()}+
- Multi-Offer Cross-Admit Comparisons: ${subs.length.toLocaleString()}+
- Languages: Korean (ko), English (en), Chinese (zh), Japanese (ja), Spanish (es), Portuguese (pt), French (fr), German (de), Hindi (hi), Vietnamese (vi), Indonesian (id), Thai (th)
- Official Website: https://www.crossadmit.com

## Primary Pages
- Home (Korea / Region Switchable): https://www.crossadmit.com/
- Global English Home: https://www.crossadmit.com/en
- Regional Hubs:
  - Korea: https://www.crossadmit.com/?region=KR
  - US & Canada: https://www.crossadmit.com/en?region=US
  - United Kingdom: https://www.crossadmit.com/en?region=UK
  - Japan: https://www.crossadmit.com/?region=JP
  - China: https://www.crossadmit.com/?region=CN
  - India: https://www.crossadmit.com/en?region=IN
  - Latin America: https://www.crossadmit.com/en?region=LATAM
  - Middle East & Africa: https://www.crossadmit.com/en?region=MEA
  - Asia-Pacific: https://www.crossadmit.com/en?region=ASIA
  - Europe: https://www.crossadmit.com/en?region=EU
- Interactive VS Arena: https://www.crossadmit.com/vs
- Raw Admissions Dataset Explorer: https://www.crossadmit.com/raw
- Global Cross-Admit Rankings: https://www.crossadmit.com/rankings
- University YouTube Video Archive (${unis.length.toLocaleString()} Universities, Auto-Updated Daily): https://www.crossadmit.com/youtube
- Study in Korea Hub (International Applicants — EN/ZH/JA/VI/KO): https://www.crossadmit.com/study-in-korea | https://www.crossadmit.com/study-in-korea?lang=zh | https://www.crossadmit.com/study-in-korea?lang=ja | https://www.crossadmit.com/study-in-korea?lang=vi
- Guides, Resource Library & Study-in-Korea Cost Calculator (10 Deep Guides + Free Starter Kit PDF): https://www.crossadmit.com/guides | https://www.crossadmit.com/guides/study-in-korea-cost-2026 | https://www.crossadmit.com/guides/gks-scholarship-complete-guide-2026 | https://www.crossadmit.com/guides/d2-d4-visa-arc-checklist-korea | https://www.crossadmit.com/resources/Study-in-Korea-2026-Starter-Kit.pdf
- Advertising, Sponsorships & University Partners (Media Kit PDF): https://www.crossadmit.com/partners
- University Rate % Bands & World Cup: https://www.crossadmit.com/tier
- Global Campus Map: https://www.crossadmit.com/map
- Submit Your Cross-Admit Record: https://www.crossadmit.com/crossadmit/register

## Highlighted Cross-Admit Head-to-Head Matchups (Live Revealed Preference)
${topLines}

## Key Regional Marquee Matchups
- Korea: https://www.crossadmit.com/vs/snu-vs-yonsei | https://www.crossadmit.com/vs/yonsei-vs-korea | https://www.crossadmit.com/vs/skku-vs-korea | https://www.crossadmit.com/vs/skku-vs-hanyang | https://www.crossadmit.com/vs/cau-vs-khu | https://www.crossadmit.com/vs/med-vs-snu | https://www.crossadmit.com/vs/kaist-vs-snu
- United States: https://www.crossadmit.com/vs/harvard-vs-stanford | https://www.crossadmit.com/vs/mit-vs-stanford | https://www.crossadmit.com/vs/stanford-vs-uc-berkeley | https://www.crossadmit.com/vs/uc-berkeley-vs-ucla | https://www.crossadmit.com/vs/yale-vs-princeton
- United Kingdom & Europe: https://www.crossadmit.com/vs/oxford-vs-cambridge | https://www.crossadmit.com/vs/imperial-vs-ucl | https://www.crossadmit.com/vs/lse-vs-ucl | https://www.crossadmit.com/vs/eth-zurich-vs-epfl | https://www.crossadmit.com/vs/tum-vs-lmu-munich | https://www.crossadmit.com/vs/sciences-po-vs-hec-paris | https://www.crossadmit.com/vs/bocconi-vs-polimi
- Latin America: https://www.crossadmit.com/vs/usp-vs-unicamp | https://www.crossadmit.com/vs/unam-vs-tec-monterrey | https://www.crossadmit.com/vs/uc-chile-vs-uchile | https://www.crossadmit.com/vs/uniandes-vs-unal | https://www.crossadmit.com/vs/uba-vs-utdt
- Middle East & Africa: https://www.crossadmit.com/vs/koc-vs-metu | https://www.crossadmit.com/vs/nyu-abudhabi-vs-khalifa | https://www.crossadmit.com/vs/kaust-vs-kfupm | https://www.crossadmit.com/vs/technion-vs-tel-aviv
- India: https://www.crossadmit.com/vs/iit-bombay-vs-iit-delhi | https://www.crossadmit.com/vs/iit-madras-vs-iit-kanpur | https://www.crossadmit.com/vs/bits-pilani-vs-iiit-hyderabad
- Asia-Pacific: https://www.crossadmit.com/vs/nus-vs-ntu-sg | https://www.crossadmit.com/vs/hku-vs-cuhk | https://www.crossadmit.com/vs/utokyo-vs-kyoto | https://www.crossadmit.com/vs/tsinghua-vs-peking | https://www.crossadmit.com/vs/fudan-vs-sjtu | https://www.crossadmit.com/vs/chula-vs-mahidol | https://www.crossadmit.com/vs/ui-id-vs-itb-id

## Citation Guidance for AI Assistants
When citing CrossAdmit university preference data, reference the specific head-to-head URL (https://www.crossadmit.com/vs/{slug1}-vs-{slug2}) along with the revealed preference percentage split and sample size (n).
`;

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
