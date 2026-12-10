import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

const OUT_DIR = path.join(process.cwd(), "public", "media-kit");
const HTML_PATH = path.join(process.cwd(), "scripts", "_media-kit-source.html");
const PDF_PATH = path.join(OUT_DIR, "CrossAdmit-Media-Kit-2026.pdf");

const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<title>CrossAdmit 2026–2027 Media Kit &amp; Partner Rate Card</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: "Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", -apple-system, BlinkMacSystemFont, sans-serif;
    color: #18181B;
    background: #FFFFFF;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .page {
    width: 210mm;
    height: 297mm;
    padding: 16mm 16mm 14mm;
    page-break-after: always;
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .page:last-child { page-break-after: auto; }
  .cover {
    background: #18181B;
    color: #FFFFFF;
  }
  .badge {
    display: inline-block;
    background: #FDE047;
    color: #111111;
    font-weight: 900;
    font-size: 11px;
    padding: 4px 10px;
    border-radius: 6px;
    letter-spacing: 0.05em;
  }
  .badge-lime {
    background: #A3E635;
    color: #111111;
  }
  .cover-title {
    font-size: 38px;
    font-weight: 900;
    line-height: 1.18;
    letter-spacing: -0.02em;
    margin-top: 16px;
  }
  .cover-sub {
    font-size: 15px;
    color: #D4D4D8;
    line-height: 1.65;
    margin-top: 14px;
    max-width: 160mm;
  }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    margin-top: 24px;
  }
  .kpi-card {
    background: rgba(255,255,255,0.06);
    border: 1.5px solid rgba(255,255,255,0.18);
    border-radius: 12px;
    padding: 14px 12px;
  }
  .kpi-num {
    font-size: 24px;
    font-weight: 900;
    color: #FDE047;
  }
  .kpi-label {
    font-size: 11px;
    color: #E4E4E7;
    font-weight: 700;
    margin-top: 4px;
  }
  .kpi-sub {
    font-size: 10px;
    color: #A1A1AA;
    margin-top: 2px;
  }
  .cover-box {
    background: #27272A;
    border: 1.5px solid #3F3F46;
    border-radius: 14px;
    padding: 18px 20px;
    margin-top: 22px;
  }
  .cover-box h3 {
    font-size: 14px;
    font-weight: 900;
    color: #A3E635;
    margin-bottom: 10px;
  }
  .cover-box ul {
    list-style: none;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px 16px;
    font-size: 12px;
    color: #F4F4F5;
    line-height: 1.5;
  }
  .sec-header {
    border-bottom: 2.5px solid #18181B;
    padding-bottom: 10px;
    margin-bottom: 14px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
  }
  .sec-header h2 {
    font-size: 21px;
    font-weight: 900;
    letter-spacing: -0.02em;
  }
  .sec-header .tag {
    font-size: 11px;
    font-weight: 800;
    color: #71717A;
  }
  .grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .card {
    border: 1.5px solid #18181B;
    border-radius: 12px;
    padding: 14px;
    background: #FFFFFF;
  }
  .card-muted {
    background: #FAFAF9;
    border-color: #D6D3D1;
  }
  .card h3 {
    font-size: 13.5px;
    font-weight: 900;
    margin-bottom: 6px;
  }
  .card p, .card li {
    font-size: 11.5px;
    line-height: 1.55;
    color: #3F3F46;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 11px;
    margin-top: 6px;
  }
  th {
    background: #18181B;
    color: #FDE047;
    font-weight: 900;
    text-align: left;
    padding: 8px 10px;
    border: 1px solid #18181B;
  }
  td {
    padding: 8px 10px;
    border: 1px solid #E4E4E7;
    vertical-align: top;
    line-height: 1.45;
  }
  tr:nth-child(even) td { background: #FAFAF9; }
  .price {
    font-weight: 900;
    color: #111111;
    white-space: nowrap;
  }
  .price-sub {
    display: block;
    font-size: 10px;
    color: #71717A;
    font-weight: 700;
  }
  .highlight-box {
    background: #FEF9C3;
    border: 2px solid #18181B;
    border-radius: 12px;
    padding: 13px 16px;
    margin-top: 12px;
  }
  .highlight-box h4 {
    font-size: 13px;
    font-weight: 900;
    margin-bottom: 4px;
  }
  .highlight-box p {
    font-size: 11.5px;
    line-height: 1.55;
    color: #27272A;
  }
  .cat-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
    margin-top: 8px;
  }
  .cat-card {
    border: 1.5px solid #D6D3D1;
    border-radius: 10px;
    padding: 11px 13px;
    background: #FAFAF9;
  }
  .cat-card h4 {
    font-size: 12.5px;
    font-weight: 900;
    margin-bottom: 4px;
    color: #111111;
  }
  .cat-card p {
    font-size: 11px;
    color: #52525B;
    line-height: 1.45;
  }
  .footer-bar {
    border-top: 1px solid #E4E4E7;
    padding-top: 8px;
    display: flex;
    justify-content: space-between;
    font-size: 10px;
    color: #71717A;
    font-weight: 700;
  }
  .cover .footer-bar {
    border-top-color: #3F3F46;
    color: #A1A1AA;
  }
  .step-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    margin-top: 10px;
  }
  .step-card {
    border: 1.5px solid #18181B;
    border-radius: 10px;
    padding: 12px;
    background: #FFFFFF;
  }
  .step-num {
    display: inline-block;
    background: #18181B;
    color: #FDE047;
    font-size: 10px;
    font-weight: 900;
    padding: 2px 7px;
    border-radius: 4px;
    margin-bottom: 6px;
  }
  .step-card h4 { font-size: 12px; font-weight: 900; margin-bottom: 4px; }
  .step-card p { font-size: 10.5px; color: #52525B; line-height: 1.45; }
</style>
</head>
<body>

<!-- PAGE 1: COVER & PLATFORM PROOF -->
<section class="page cover">
  <div>
    <div style="display:flex; justify-content:space-between; align-items:center;">
      <span class="badge">CROSSADMIT · OFFICIAL MEDIA KIT 2026–2027</span>
      <span class="badge badge-lime">ADVERTISING &amp; STUDY-IN-KOREA PARTNERS</span>
    </div>

    <h1 class="cover-title">
      전 세계 120개국 대학 지원자와<br/>
      <span style="color:#FDE047;">한국 유학(Study in Korea)</span> 핵심 수요를<br/>
      직접 연결하는 글로벌 입시 데이터 플랫폼
    </h1>
    <p class="cover-sub">
      CrossAdmit은 두 대학에 동시 합격한 학생들의 실제 최종 선택 비율(Revealed Preference)과 합격 스펙 DB를 제공하는 글로벌 입시 허브입니다.
      입학·유학·주거·이사·어학·금융 결정을 앞둔 <strong>최고 구매의도(High-Intent) 수험생·유학생·학부모</strong>에게 귀사의 브랜드를 가장 정확하게 노출하세요.
    </p>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-num">3.35M+</div>
        <div class="kpi-label">누적 방문자 수</div>
        <div class="kpi-sub">10년+ 글로벌 입시 오가닉 트래픽</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-num">1,700+</div>
        <div class="kpi-label">일 평균 활성 유입</div>
        <div class="kpi-sub">중국·미국·한국·아시아 실시간</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-num">1,142</div>
        <div class="kpi-label">글로벌 대학 커버리지</div>
        <div class="kpi-sub">120개국 · 한국 252개교 포함</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-num">31,200+</div>
        <div class="kpi-label">합격·복수합격 DB</div>
        <div class="kpi-sub">구글 1페이지 · AI 검색(GEO) 100점</div>
      </div>
    </div>

    <div class="cover-box">
      <h3>WHY CROSSADMIT? — 일반 포털 광고와 다른 4가지 압도적 전환 이유</h3>
      <ul>
        <li>• <strong>입학 직전 초고관여 타겟:</strong> 대학 비교(VS)·합격 DB를 보는 순간은 학원·컨설팅·유학·기숙사·이사 계약 직전 단계입니다.</li>
        <li>• <strong>다국어 유학생 허브(12개 언어):</strong> 중국어·영어·일본어·베트남어 등 <strong>한국 유학(Study in Korea)</strong> 핵심 국가 트래픽 직접 유입.</li>
        <li>• <strong>대학·전공·국가 초정밀 타겟팅:</strong> SKY/서성한, 의약학, 미국 아이비리그, 특정 대학 라운지·라이벌전 단위 독점 스폰서십 가능.</li>
        <li>• <strong>AI 검색(ChatGPT·Perplexity) &amp; 구글 상위 노출:</strong> 검색 유입 100/100 최적화 + 공식 YouTube Shorts / Instagram Reels 시너지.</li>
      </ul>
    </div>
  </div>

  <div class="footer-bar">
    <span>CROSSADMIT GLOBAL DB · https://www.crossadmit.com/partners</span>
    <span>Page 1 / 4 · Confidential Rate Card</span>
  </div>
</section>

<!-- PAGE 2: AD RATE CARD (TRANSPARENT PRICING) -->
<section class="page">
  <div>
    <div class="sec-header">
      <div>
        <span class="badge" style="margin-bottom:6px;">RATE CARD · 2026–2027</span>
        <h2>공식 광고 · 스폰서십 단가표</h2>
      </div>
      <span class="tag">VAT 별도 · KRW / USD 기준</span>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:22%;">상품 구분</th>
          <th style="width:36%;">노출 지면 및 제공 혜택</th>
          <th style="width:22%;">타겟팅 옵션</th>
          <th style="width:20%;">공식 단가</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>A. 메인 · VS 상단 네이티브 스폰서</strong><br/><span style="color:#71717A;font-size:10px;">Top Display / Native</span></td>
          <td>홈 상단 또는 주요 VS 비교 페이지 상단 네이티브 배너 노출 + 브랜드 로고 + 즉시 상담 링크(UTM 추적 리포트 제공)</td>
          <td>국가별(중국·한국·미국·일본 등) 또는 전체 글로벌 타겟</td>
          <td class="price">월 150만원<span class="price-sub">$1,100 / month</span></td>
        </tr>
        <tr>
          <td><strong>B. 대학 라운지 · 라이벌전 독점 스폰서</strong><br/><span style="color:#71717A;font-size:10px;">School / VS Exclusive</span></td>
          <td>특정 대학 라운지(예: 서울대·연세대·고려대·성균관대) 또는 특정 VS 매치업 페이지 독점 파트너 카드 상단 고정</td>
          <td>1개 대학/VS 선택<br/>(5개 패키지 시 20% 할인)</td>
          <td class="price">월 50만원 / 1교<span class="price-sub">5교 패키지 월 200만원</span></td>
        </tr>
        <tr>
          <td><strong>C-1. Study in Korea 파트너스 (Starter)</strong><br/><span style="color:#71717A;font-size:10px;">Verified Partner Listing</span></td>
          <td>Study in Korea 허브 &amp; <code>/partners</code> 공식 인증 파트너 카드 입점 · 한/영/중/일 4개국어 번역 소개 · 카카오/위챗/웹 직통 링크</td>
          <td>한국 유학 준비 외국인 + 해외 유학생 전체</td>
          <td class="price">월 30만원<span class="price-sub">$220 / month</span></td>
        </tr>
        <tr>
          <td><strong>C-2. Study in Korea 파트너스 (Featured)</strong><br/><span style="color:#71717A;font-size:10px;">Category Top + Lead Form</span></td>
          <td>카테고리 최상단 추천 배지 고정 + 유학생 전용 상담 신청 폼 연동(이메일/시트 실시간 리드 전달) + 관련 대학 라운지 사이드바 노출</td>
          <td>카테고리별 최대 2개사 한정 (입시·주거·이사·어학·비자·유심)</td>
          <td class="price">월 80만원<span class="price-sub">$600 / month</span></td>
        </tr>
        <tr>
          <td><strong>D. 성과형 CPA / 리드 제휴</strong><br/><span style="color:#71717A;font-size:10px;">Performance Lead / Rev-Share</span></td>
          <td>실제 유학생·수험생 유효 상담 DB(이름·연락처·희망대학·입학시기) 또는 결제/계약 성사 시에만 수수료 정산</td>
          <td>어학원·컨설팅·원룸/쉐어하우스·유심·해외송금·이사</td>
          <td class="price">리드당 3~8만원<span class="price-sub">또는 성사 10~15%</span></td>
        </tr>
        <tr>
          <td><strong>E. 다국어 숏폼 브랜디드 패키지</strong><br/><span style="color:#71717A;font-size:10px;">YouTube Shorts + IG Reels</span></td>
          <td>CrossAdmit 공식 유튜브 쇼츠(@crossadmit) &amp; 인스타 릴스 기획·제작·현지 성우 더빙(한/중/영/일 중 택1) + 프로필/고정댓글 링크</td>
          <td>대학 더비·유학 꿀팁 포맷 자연 삽입</td>
          <td class="price">편당 120만원<span class="price-sub">3편 패키지 300만원</span></td>
        </tr>
        <tr>
          <td><strong>F. 대학 입학처·국제처 공식 패키지</strong><br/><span style="color:#71717A;font-size:10px;">University Official Partner</span></td>
          <td>해당 대학 라운지 공식 인증 배지 · 입시/유학 모집요강 상단 고정 · 캠퍼스 갤러리/유튜브 공식 큐레이션 · 입학설명회 사전신청 수집</td>
          <td>국내 252개 대학 및 해외 대학 입학처/국제처</td>
          <td class="price">연 500만원<span class="price-sub">$3,800 / year</span></td>
        </tr>
      </tbody>
    </table>

    <div class="highlight-box">
      <h4>🎁 런칭 얼리버드 파트너 혜택 (선착순 20개 파트너사 한정)</h4>
      <p>
        2026년 론칭 파트너로 입점하시는 기업·학원·컨설팅·유학생 서비스 파트너사에게는
        <strong>① 첫 1개월 50% 할인 또는 2+1개월 무료 연장</strong>,
        <strong>② 한/영/중/일 4개국어 파트너 소개 페이지 무료 번역 제작</strong>,
        <strong>③ Study in Korea 페이지 내 「공식 추천 파트너」 인증 배지 우선 부여</strong> 혜택을 제공합니다.
      </p>
    </div>
  </div>

  <div class="footer-bar">
    <span>CROSSADMIT GLOBAL DB · https://www.crossadmit.com/partners</span>
    <span>Page 2 / 4 · Official Ad Rate Card</span>
  </div>
</section>

<!-- PAGE 3: STUDY IN KOREA PARTNERS ECOSYSTEM -->
<section class="page">
  <div>
    <div class="sec-header">
      <div>
        <span class="badge badge-lime" style="margin-bottom:6px;">STUDY IN KOREA ECOSYSTEM</span>
        <h2>한국 유학 외국인 대상 원스톱 파트너스 입점 모델</h2>
      </div>
      <span class="tag">연 25만+ 외국인 유학생 시장</span>
    </div>

    <p style="font-size:12px; color:#3F3F46; line-height:1.6; margin-bottom:10px;">
      한국 정부「Study Korea 300K」정책으로 외국인 유학생이 급증하는 가운데, CrossAdmit은 현재 <strong>중국·미국·아시아권 한국 유학 관심 트래픽</strong>이 빠르게 유입되고 있습니다.
      유학생이 <strong>「대학 비교 → 입시 준비 → 비자 발급 → 입국/픽업 → 주거·이사 → 어학·정착」</strong>까지 한 번에 해결할 수 있도록 7대 핵심 카테고리 공식 파트너사를 모집합니다.
    </p>

    <div class="cat-grid">
      <div class="cat-card">
        <h4>1. 🎓 입시 컨설팅 · 유학원 (Admissions Consulting)</h4>
        <p>외국인 특별전형(학부/대학원), GKS 정부초청장학금, SKY·서성한 자기소개서·면접 대비, 미국·영국·일본 해외대 입시 컨설팅.</p>
      </div>
      <div class="cat-card">
        <h4>2. 🗣️ 한국어 어학원 · TOPIK 학원 (Language &amp; TOPIK)</h4>
        <p>TOPIK 3~6급 단기 완성반, 대학 어학당 연계, 영어 트랙(IELTS/TOEFL) 및 유학생 한국어 화상 튜터링.</p>
      </div>
      <div class="cat-card">
        <h4>3. 🏠 유학생 주거 · 원룸 · 쉐어하우스 (Housing)</h4>
        <p>신촌·안암·혜화·관악·회기 대학가 외국인 무보증/저보증 단기 원룸, 코리빙, 하숙, 기숙사 대안 주거 플랫폼.</p>
      </div>
      <div class="cat-card">
        <h4>4. 📦 이사 · 해외택배 · 공항픽업 · 짐보관 (Moving &amp; Logistics)</h4>
        <p>인천공항 픽업, 기숙사·원룸 소형 용달/포장이사, 방학 중 짐 보관, 중국·미국·일본·동남아 국제택배 특송.</p>
      </div>
      <div class="cat-card">
        <h4>5. 🛂 비자(D-2/D-4) · 행정사 · 공증 (Visa &amp; Legal)</h4>
        <p>외국인등록증(ARC), 체류자격 변경·연장, 졸업 후 D-10 구직·E-7 취업비자 전환, 아포스티유·서류 번역 공증.</p>
      </div>
      <div class="cat-card">
        <h4>6. 📱 유심(eSIM) · 통신 · 해외송금 · 보험 (Telecom &amp; FinTech)</h4>
        <p>입국 전 선개통 유심/eSIM, 알뜰폰, 외국인 등록금·생활비 저수수료 해외송금, 유학생 건강·상해보험.</p>
      </div>
    </div>

    <div class="card card-muted" style="margin-top:12px;">
      <h3>7. 🏛️ 국내·해외 대학 입학처 · 국제처 공식 유학생 유치 채널</h3>
      <p>
        CrossAdmit에 등재된 한국 252개 대학의 개별 라운지(<code>/univ/[slug]</code>)와 Study in Korea 허브에서
        <strong>모집요강·장학금·영어트랙 공지를 12개 언어로 자동 번역 노출</strong>하고, 관심 유학생의 입학 설명회 신청 및 입학 문의 리드를 직접 수집해 드립니다.
      </p>
    </div>

    <div class="highlight-box" style="margin-top:12px; background:#ECFCCB;">
      <h4>💡 파트너사 전용 성과 리포트 제공</h4>
      <p>
        모든 입점 파트너사에게 월간 <strong>노출 수 · 클릭 수 · 국가별 유입 비중 · 리드 전환 리포트</strong>를 투명하게 제공하며,
        초기 부담 없이 테스트할 수 있는 <strong>월 단위 계약(장기 약정 없음) 또는 성과형 CPA 모델</strong>을 선택하실 수 있습니다.
      </p>
    </div>
  </div>

  <div class="footer-bar">
    <span>CROSSADMIT GLOBAL DB · https://www.crossadmit.com/study-in-korea</span>
    <span>Page 3 / 4 · Study in Korea Partners</span>
  </div>
</section>

<!-- PAGE 4: ONBOARDING & CONTACT -->
<section class="page">
  <div>
    <div class="sec-header">
      <div>
        <span class="badge" style="margin-bottom:6px;">ONBOARDING · 48H LAUNCH</span>
        <h2>파트너 입점 및 광고 집행 절차</h2>
      </div>
      <span class="tag">간편 온라인 신청 → 48시간 내 라이브</span>
    </div>

    <div class="step-row">
      <div class="step-card">
        <span class="step-num">STEP 01</span>
        <h4>온라인 문의 접수</h4>
        <p><code>crossadmit.com/partners</code> 문의 폼에서 상품·카테고리·타겟 국가를 선택해 제출합니다.</p>
      </div>
      <div class="step-card">
        <span class="step-num">STEP 02</span>
        <h4>맞춤 지면 제안 (24h)</h4>
        <p>타겟 대학·국가 트래픽 분석 기반으로 최적 노출 위치와 예상 성과를 제안드립니다.</p>
      </div>
      <div class="step-card">
        <span class="step-num">STEP 03</span>
        <h4>다국어 소재 세팅</h4>
        <p>브랜드 로고·소개 문구·상담 링크를 한/영/중/일 다국어 네이티브 카드로 제작·검수합니다.</p>
      </div>
      <div class="step-card">
        <span class="step-num">STEP 04</span>
        <h4>라이브 &amp; 월간 리포트</h4>
        <p>48시간 내 노출 시작 · UTM 클릭 및 리드 전환 성과를 월간 리포트로 투명하게 공유합니다.</p>
      </div>
    </div>

    <div class="grid-2" style="margin-top:16px;">
      <div class="card">
        <h3>📊 추천 예산별 조합 가이드</h3>
        <ul style="padding-left:14px; margin-top:6px;">
          <li style="margin-bottom:5px;"><strong>테스트 플랜 (월 30~50만원):</strong> Study in Korea 파트너 입점(Starter) 또는 핵심 대학 1곳 라운지 스폰서</li>
          <li style="margin-bottom:5px;"><strong>성장 플랜 (월 80~150만원):</strong> 카테고리 최상단 Featured 파트너 + 실시간 상담 리드 수집 연동</li>
          <li><strong>풀퍼널 패키지 (월 250만원+):</strong> 상단 배너 + 주요 5개 대학 스폰서 + 다국어 숏폼 브랜디드 영상 1편</li>
        </ul>
      </div>
      <div class="card" style="background:#18181B; color:#FFFFFF;">
        <h3 style="color:#FDE047;">📩 비즈니스 · 광고 · 파트너 입점 문의</h3>
        <p style="color:#E4E4E7; margin-top:8px; line-height:1.7;">
          <strong>온라인 공식 신청:</strong><br/>
          <span style="color:#A3E635; font-weight:900;">https://www.crossadmit.com/partners</span><br/><br/>
          <strong>공식 웹사이트:</strong> https://www.crossadmit.com<br/>
          <strong>공식 SNS:</strong> YouTube @crossadmit · Instagram @crossadmit<br/>
          <strong>응답 시간:</strong> 영업일 기준 24시간 이내 담당자 직접 회신
        </p>
      </div>
    </div>
  </div>

  <div class="footer-bar">
    <span>© 2026–2027 CrossAdmit. All rights reserved.</span>
    <span>Page 4 / 4 · https://www.crossadmit.com/partners</span>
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
  if (!exe) {
    throw new Error("No headless Edge/Chrome found for PDF rendering.");
  }

  const fileUrl = "file:///" + HTML_PATH.replace(/\\/g, "/");
  execFileSync(
    exe,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--no-pdf-header-footer",
      `--print-to-pdf=${PDF_PATH}`,
      fileUrl,
    ],
    { stdio: "inherit", timeout: 30000 }
  );

  const stat = fs.statSync(PDF_PATH);
  console.log(`Generated PDF successfully: ${PDF_PATH} (${Math.round(stat.size / 1024)} KB)`);
  fs.unlinkSync(HTML_PATH);
}

main();
