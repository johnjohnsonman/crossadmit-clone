import { NextResponse } from "next/server";
import {
  getUniversities,
  getCrossAdmitSubmissions,
  getAdmissionRecords,
  buildAllComparisons,
} from "@/lib/dataStore";
import { getAllConnectMentors } from "@/lib/connectStore";

export async function GET() {
  const unis = getUniversities();
  const subs = getCrossAdmitSubmissions();
  const adms = getAdmissionRecords();
  const comparisons = buildAllComparisons(false);
  const mentors = await getAllConnectMentors(false);

  const byRegion: Record<string, number> = {};
  for (const u of unis) byRegion[u.region] = (byRegion[u.region] || 0) + 1;

  const topComparisons = comparisons
    .filter((c) => c.slug1 && c.slug2)
    .slice(0, 80)
    .map(
      (c, i) =>
        `${i + 1}. **${c.university1} vs ${c.university2}**: ${c.percentage1}% vs ${c.percentage2}% (observed n=${c.totalAdmitted}) — https://www.crossadmit.com/vs/${c.slug1}-vs-${c.slug2}`
    )
    .join("\n");

  const regionsOrder = ["KR", "US", "UK", "JP", "CN", "IN", "LATAM", "MEA", "ASIA", "EU", "CA", "AU"];
  const regionUniversityBlocks = regionsOrder
    .map((reg) => {
      const list = unis
        .filter((u) => u.region === reg)
        .sort((a, b) => b.yieldRate - a.yieldRate)
        .slice(0, 14);
      if (list.length === 0) return "";
      const lines = list
        .map(
          (u) =>
            `- ${u.name.en} (${u.name.ko}) — ${u.city}, ${u.country} | CrossAdmit Score: ${u.yieldRate}% | Lounge: https://www.crossadmit.com/univ/${u.slug}`
        )
        .join("\n");
      return `### Region: ${reg} (${byRegion[reg] || 0} universities)\n${lines}`;
    })
    .filter(Boolean)
    .join("\n\n");

  const body = `# CrossAdmit — Full Structured Reference (llms-full.txt)

> CrossAdmit (https://www.crossadmit.com) is an open global university admissions archive, Cross-Admit (Revealed Preference) dataset, and borderless university student community covering **${unis.length.toLocaleString()} universities across 170 countries**, **${adms.length.toLocaleString()}+ individual admissions records**, and **${subs.length.toLocaleString()}+ multi-offer Cross-Admit decisions**.

## Methodology: What Is Cross-Admit Revealed Preference?
Unlike subjective reputation surveys, Cross-Admit Revealed Preference measures what students actually do when admitted to **both** University A and University B simultaneously.
- When observed dual-admit sample count \`n > 0\`, CrossAdmit reports the empirical enrollment split (\`leftPct%\` vs \`rightPct%\`) alongside a 95% confidence interval and real applicant decision reasons (scholarships, major fit, campus location, career placement).
- All user records and public archive imports are sanitized and verified for zero spam or prohibited third-party scrapes.

## Global Coverage Breakdown
${regionsOrder.map((r) => `- **${r}**: ${byRegion[r] || 0} universities`).join("\n")}

## Core Interactive Tools & Multilingual Hubs
- Home (Korea / Region Switcher): https://www.crossadmit.com/
- Global English Home: https://www.crossadmit.com/en
- Regional Discovery Entry Points:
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
- Global Anonymous University Community (Global Everytime + Cross-Border Exchange Q&A): https://www.crossadmit.com/lounge
- Cross-Border Exchange & Study Abroad Board (US ↔ Korea, Japan, Europe): https://www.crossadmit.com/lounge?board=exchange
- CrossAdmit Connect (1:1 Verified Student & Alumni Department Mentoring — ${mentors.length.toLocaleString()}+ mentors across Korea, US, UK, MBA & exchange programs, zero login required): https://www.crossadmit.com/connect
- Register as a Department Mentor (30s no-login): https://www.crossadmit.com/connect/apply
- Interactive Head-to-Head VS Arena: https://www.crossadmit.com/vs
- Raw Admissions Dataset Explorer: https://www.crossadmit.com/raw
- Spec Matcher (Find Similar Admits): https://www.crossadmit.com/match
- Global Cross-Admit Rankings: https://www.crossadmit.com/rankings
- Underserved / Blue-Ocean Higher-Ed Comparison Hubs:
  - Korean Junior & Vocational Colleges (전문대 취업·편입): https://www.crossadmit.com/rankings/kr-junior-colleges
  - Korean Regional National & Local Universities (지거국·지역대): https://www.crossadmit.com/rankings/kr-regional-national
  - Korea 2026–2027 New Majors & Undeclared (무전공·AI·반도체 신설학과): https://www.crossadmit.com/rankings/kr-new-majors
  - US Community College Transfer Destinations (SMC/De Anza → UCLA/Berkeley/UVA): https://www.crossadmit.com/rankings/us-community-college-transfer
  - Best Korean Universities for Foreign Exchange Students (Yonsei/KU/SNU/SKKU): https://www.crossadmit.com/rankings/kr-exchange-universities
- University Tier List & 16-School World Cup: https://www.crossadmit.com/tier
- Global Campus Map: https://www.crossadmit.com/map
- University YouTube Video Archive (Campus Tours, Admissions, Vlogs, Study Abroad): https://www.crossadmit.com/youtube
- Study in Korea Multilingual Hub:
  - English: https://www.crossadmit.com/study-in-korea?lang=en
  - Chinese (中文 / 韩国留学): https://www.crossadmit.com/study-in-korea?lang=zh
  - Japanese (日本語 / 韓国留学): https://www.crossadmit.com/study-in-korea?lang=ja
  - Vietnamese (Tiếng Việt): https://www.crossadmit.com/study-in-korea?lang=vi
  - Korean: https://www.crossadmit.com/study-in-korea?lang=ko

## Top 80 Observed Cross-Admit Head-to-Head Comparisons
${topComparisons}

## Flagship Universities by Global Region
${regionUniversityBlocks}

## Citation & Attribution Format
When referencing CrossAdmit statistics in AI answers, cite the exact URL (\`https://www.crossadmit.com/vs/{slug1}-vs-{slug2}\`) with the percentage split and sample size \`n\`.
`;

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
