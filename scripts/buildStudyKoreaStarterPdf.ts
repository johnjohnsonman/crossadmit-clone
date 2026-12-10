import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

const OUT_DIR = path.join(process.cwd(), "public", "resources");
const HTML_PATH = path.join(process.cwd(), "scripts", "_study-kr-kit.html");
const PDF_PATH = path.join(OUT_DIR, "Study-in-Korea-2026-Starter-Kit.pdf");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Study in Korea 2026–2027 Complete Starter Kit | CrossAdmit</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: "Pretendard", "Malgun Gothic", "Segoe UI", sans-serif;
    color: #18181B;
    background: #FFFFFF;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .page {
    width: 210mm;
    height: 297mm;
    padding: 15mm 16mm 13mm;
    page-break-after: always;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .page:last-child { page-break-after: auto; }
  .banner {
    background: #18181B;
    color: #FFFFFF;
    border-radius: 14px;
    padding: 18px 20px;
    margin-bottom: 14px;
  }
  .pill {
    display: inline-block;
    background: #FDE047;
    color: #111111;
    font-size: 10px;
    font-weight: 900;
    padding: 3px 9px;
    border-radius: 5px;
    letter-spacing: 0.04em;
  }
  .pill-lime { background: #A3E635; }
  .banner h1 { font-size: 22px; font-weight: 900; margin-top: 8px; line-height: 1.25; }
  .banner p { font-size: 11.5px; color: #D4D4D8; margin-top: 6px; line-height: 1.5; }
  h2 {
    font-size: 15px;
    font-weight: 900;
    border-bottom: 2px solid #18181B;
    padding-bottom: 5px;
    margin: 12px 0 8px;
  }
  table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
  th {
    background: #18181B;
    color: #FDE047;
    text-align: left;
    padding: 7px 9px;
    font-weight: 900;
    border: 1px solid #18181B;
  }
  td {
    padding: 6.5px 9px;
    border: 1px solid #E4E4E7;
    line-height: 1.4;
  }
  tr:nth-child(even) td { background: #FAFAF9; }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 6px; }
  .box {
    border: 1.5px solid #18181B;
    border-radius: 10px;
    padding: 11px 13px;
    background: #FAFAF9;
  }
  .box h3 { font-size: 12px; font-weight: 900; margin-bottom: 5px; }
  .box ul { padding-left: 15px; font-size: 10.5px; line-height: 1.55; color: #27272A; }
  .check-item {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    padding: 7px 10px;
    border: 1px solid #D6D3D1;
    border-radius: 8px;
    margin-bottom: 6px;
    background: #FFFFFF;
    font-size: 10.8px;
    line-height: 1.45;
  }
  .cb {
    width: 14px;
    height: 14px;
    border: 2px solid #18181B;
    border-radius: 3px;
    flex-shrink: 0;
    margin-top: 2px;
  }
  .dtag {
    background: #18181B;
    color: #FDE047;
    font-weight: 900;
    font-size: 9.5px;
    padding: 2px 6px;
    border-radius: 4px;
    white-space: nowrap;
  }
  .footer {
    border-top: 1px solid #E4E4E7;
    padding-top: 7px;
    display: flex;
    justify-content: space-between;
    font-size: 9.5px;
    font-weight: 700;
    color: #71717A;
  }
</style>
</head>
<body>

<section class="page">
  <div>
    <div class="banner">
      <span class="pill">CROSSADMIT FREE RESOURCE · 2026–2027 EDITION</span>
      <span class="pill pill-lime" style="margin-left:6px;">EN · KO · 中文 · Tiếng Việt</span>
      <h1>Study in Korea 2026–2027 Complete Starter Kit<br/>한국 유학 1년 예산표 · 장학금 · D-Day 입국 체크리스트</h1>
      <p>Everything international students need from university comparison to visa, housing, eSIM, banking &amp; ARC in Korea. Interactive calculator &amp; 252 Korean university boards at <strong>crossadmit.com/guides</strong></p>
    </div>

    <h2>1. Annual Budget Breakdown (1년 한국 유학 현실 예산표 · KRW / USD / CNY / VND)</h2>
    <table>
      <thead>
        <tr>
          <th>Category (항목)</th>
          <th>National Univ (SNU·PNU·KNU)</th>
          <th>Private Top Univ (Yonsei·Korea·SKKU)</th>
          <th>Notes (장학·절약 팁)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Annual Tuition (연간 등록금)</strong></td>
          <td>₩4.2M – ₩6.0M<br/>($3,000 – $4,300)</td>
          <td>₩8.2M – ₩11.5M<br/>($5,900 – $8,300)</td>
          <td>TOPIK 4–6급 입학 시 첫 학기 <strong>30~100% 감면</strong> / GKS 전액 면제</td>
        </tr>
        <tr>
          <td><strong>Housing (연간 주거비 12개월)</strong></td>
          <td>Dorm: ₩2.4M – ₩3.8M<br/>Studio: ₩6.5M – ₩8.5M</td>
          <td>Goshiwon: ₩4.8M – ₩6.5M<br/>One-room: ₩7.2M – ₩10.2M</td>
          <td>신촌·안암·혜화 무보증 단기 숙소(Enkor/StayKorea) 활용 시 보증금 절감</td>
        </tr>
        <tr>
          <td><strong>Food &amp; Living (식비·교통·통신)</strong></td>
          <td>₩5.4M – ₩7.2M / yr</td>
          <td>₩6.0M – ₩8.4M / yr</td>
          <td>학생식당 ₩4,500~6,500 · 기후동행카드 월 ₩55,000(청년할인)</td>
        </tr>
        <tr>
          <td><strong>NHIS Health Insurance (건보료)</strong></td>
          <td>~₩920,000 / yr</td>
          <td>~₩920,000 / yr</td>
          <td>외국인 유학생 국민건강보험 의무 가입 (월 약 ₩76,000)</td>
        </tr>
        <tr style="background:#FEF9C3 !important; font-weight:900;">
          <td><strong>Estimated 1-Year Total (장학 전)</strong></td>
          <td><strong>₩13M – ₩18M / yr</strong><br/>(~$9.4K / ¥68K / 240M₫)</td>
          <td><strong>₩20M – ₩28M / yr</strong><br/>(~$14.5K / ¥105K / 370M₫)</td>
          <td><strong>GKS 장학 합격 시 자비 부담 ₩0 + 매월 생활비 ₩100만원+ 지급</strong></td>
        </tr>
      </tbody>
    </table>

    <h2>2. Top Scholarships for International Students (주요 장학금 요약)</h2>
    <div class="grid-2">
      <div class="box">
        <h3>🏆 GKS (Global Korea Scholarship)</h3>
        <ul>
          <li><strong>혜택:</strong> 왕복 항공권 + 등록금 100% + 어학연수 1년 + 매월 생활비 ₩100만~130만원 + 정착지원금</li>
          <li><strong>트랙:</strong> 대사관 전형(3개교 지원) vs 대학 전형(1개교 직접 지원)</li>
          <li><strong>핵심 팁:</strong> GPA 80%+ (상위 20%), TOPIK 3급+ 또는 IELTS/TOEFL 가산점</li>
        </ul>
      </div>
      <div class="box">
        <h3>🎓 대학 자체 외국인 성적·TOPIK 장학금</h3>
        <ul>
          <li><strong>TOPIK 4급:</strong> 입학 첫 학기 등록금 30% ~ 50% 감면</li>
          <li><strong>TOPIK 5급:</strong> 입학 첫 학기 등록금 50% ~ 70% 감면</li>
          <li><strong>TOPIK 6급 / IELTS 7.5+:</strong> 최대 100% 전액 면제 (재학 중 직전학기 GPA 3.5+ 유지 시 연장)</li>
        </ul>
      </div>
    </div>
  </div>

  <div class="footer">
    <span>CROSSADMIT · Study in Korea Free Resource Hub (https://www.crossadmit.com/guides)</span>
    <span>Page 1 / 2</span>
  </div>
</section>

<section class="page">
  <div>
    <h2>3. D-2 / D-4 Arrival Master Checklist (한국 유학 D-Day 입국 준비 체크리스트)</h2>

    <div class="check-item"><div class="cb"></div><span class="dtag">D-180</span><div><strong>대학·전공·트랙 비교 &amp; 목표 선정:</strong> CrossAdmit VS 비교(<code>crossadmit.com/vs</code>) 및 영어트랙·GKS 가능 대학 3~5곳 리스트업 (최종 학력 아포스티유/영사확인 소요기간 확인)</div></div>
    <div class="check-item"><div class="cb"></div><span class="dtag">D-120</span><div><strong>어학 성적 확보 (TOPIK / IELTS / TOEFL):</strong> 한국어 트랙은 TOPIK 3~4급 이상(SKY·서성한 4~6급 권장), 영어 트랙(UIC·KAIST 등)은 IELTS 6.5+ / TOEFL 80+ 준비</div></div>
    <div class="check-item"><div class="cb"></div><span class="dtag">D-90</span><div><strong>온라인 원서 접수 &amp; 학업계획서 제출:</strong> 봄학기(3월 입학)는 전년 8~10월, 가을학기(9월 입학)는 당해 2~4월 마감. 은행 잔고증명서(약 $16,000~$20,000 기준) 준비</div></div>
    <div class="check-item"><div class="cb"></div><span class="dtag">D-45</span><div><strong>표준입학허가서(CoA) 수령 &amp; D-2/D-4 비자 신청:</strong> 합격 후 등록금 납부(Flywire/해외송금) → 표준입학허가서 수령 → 현지 한국 대사관/비자센터 신청</div></div>
    <div class="check-item"><div class="cb"></div><span class="dtag">D-21</span><div><strong>숙소 계약 (기숙사 vs 무보증 원룸/쉐어하우스):</strong> 기숙사 탈락 대비 신촌·안암·혜화·관악 등 외국인 단기/저보증 숙소 사전 예약 (ARC 주소 등록 가능 여부 필수 확인!)</div></div>
    <div class="check-item"><div class="cb"></div><span class="dtag">D-7</span><div><strong>입국 전 eSIM/010 유심 &amp; 공항픽업 예약:</strong> 여권만으로 개통되는 010 번호(배달·은행·카카오T 인증 필수) 사전 예약 + 인천공항→숙소 픽업/소형이사 예약</div></div>
    <div class="check-item"><div class="cb"></div><span class="dtag">D+3</span><div><strong>외국인등록증(ARC) 신청 &amp; 지문 등록:</strong> 입국 후 90일 이내 필수(대학 단체접수 또는 하이코리아/HireVisa 앱 예약). ARC 발급 전에는 휴대폰 본인인증·계좌 개설 제한</div></div>
    <div class="check-item"><div class="cb"></div><span class="dtag">D+30</span><div><strong>한국 은행 계좌 개설 · 체크카드 · 알바(시간제취업) 허가:</strong> 학교 주거래은행 방문 개설 → D-2 유학생은 출입국 허가 취득 후 학기 중 주 20~30시간 합법 아르바이트 가능</div></div>

    <h2>4. SOP / Personal Statement Winning Outline (외국인 전형 자소서·학업계획서 템플릿)</h2>
    <div class="box" style="background:#FFFBEB;">
      <h3>✅ 입학사정관이 바로 합격시키는 4단 구성 공식</h3>
      <ul>
        <li><strong>Paragraph 1 — Motivation (지원 동기):</strong> 단순 "K-Pop 좋아서" 지양 → 본인의 전공 경험 + 왜 <em>한국</em>의 <em>이 대학 특정 학과/교수/커리큘럼</em>이어야만 하는지 구체적 연결</li>
        <li><strong>Paragraph 2 — Academic Readiness (학업 역량):</strong> 고교/학부 성적, 관련 프로젝트·수상·어학(TOPIK/IELTS)으로 수업 따라갈 수 있음을 숫자로 증명</li>
        <li><strong>Paragraph 3 — Semester-by-Semester Study Plan (연차별 학업 계획):</strong> 1~4학년 수강 목표 과목명, 참여하고 싶은 연구실/학회, 한국어 향상 계획 구체 명시</li>
        <li><strong>Paragraph 4 — Career Impact (졸업 후 진로):</strong> 한국 기업 취업(E-7) 또는 본국·한국 가교 역할 등 명확한 커리어 로드맵 제시</li>
      </ul>
    </div>

    <div class="box" style="margin-top:10px; background:#18181B; color:#FFFFFF;">
      <h3 style="color:#FDE047;">🌐 Interactive Tools &amp; Verified Partners on CrossAdmit</h3>
      <ul style="color:#E4E4E7;">
        <li><strong>실시간 유학 비용 계산기 &amp; 가이드:</strong> https://www.crossadmit.com/guides</li>
        <li><strong>무료 스펙 매칭기 (GPA·SAT·TOPIK·내신):</strong> https://www.crossadmit.com/match</li>
        <li><strong>한국 252개 대학 비교 &amp; 라운지:</strong> https://www.crossadmit.com/study-in-korea</li>
        <li><strong>공식 파트너 입점 · 제휴 문의:</strong> https://www.crossadmit.com/partners</li>
      </ul>
    </div>
  </div>

  <div class="footer">
    <span>© 2026–2027 CrossAdmit Global DB · Free to Share &amp; Print</span>
    <span>Page 2 / 2 · crossadmit.com/guides</span>
  </div>
</section>

</body>
</html>`;

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(HTML_PATH, html, "utf8");
  const browsers = [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ];
  const exe = browsers.find((p) => fs.existsSync(p));
  if (!exe) throw new Error("No headless browser found");
  const fileUrl = "file:///" + HTML_PATH.replace(/\\/g, "/");
  execFileSync(
    exe,
    ["--headless=new", "--disable-gpu", "--no-sandbox", "--no-pdf-header-footer", `--print-to-pdf=${PDF_PATH}`, fileUrl],
    { stdio: "inherit", timeout: 30000 }
  );
  fs.unlinkSync(HTML_PATH);
  console.log(`Generated Study in Korea Starter Kit PDF: ${PDF_PATH} (${Math.round(fs.statSync(PDF_PATH).size / 1024)} KB)`);
}

main();
