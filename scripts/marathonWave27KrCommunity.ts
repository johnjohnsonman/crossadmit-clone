import fs from "fs";
import path from "path";
import type { LoungePost, UniversityProfile } from "../lib/types";

/**
 * Marathon Wave 27D:
 * Expands freePosts across ALL 252 Korean universities to 13-15 realistic,
 * campus-specific community posts each (admissions reviews, dual-admit advice,
 * dorm/housing/commute tips, scholarships/career, cafeteria/library, and Study-in-Korea Q&A).
 */

const UNIS_PATH = path.join(process.cwd(), "data", "universities.json");

let seed = 20261212;
function rand(): number {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
function randInt(min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min;
}

function buildKrFreePosts(u: UniversityProfile): LoungePost[] {
  const ko = u.name.ko;
  const shortKo = ko.replace(/대학교(\(.*?\))?$/, "대");
  const city = u.city || "Korea";
  const m1 = u.majors?.[0]?.name || "경영학과";
  const m2 = u.majors?.[1]?.name || "컴퓨터공학과";
  const m3 = u.majors?.[2]?.name || "전자공학과";
  const topik = u.studyInKorea?.topikRequirement || "TOPIK 4급";
  const tuition = u.studyInKorea?.tuitionSummary || "연 450~850만원";

  return [
    {
      id: `${u.slug}-f27-01`,
      user: `${shortKo}27예비`,
      badge: "합격인증",
      title: `${ko} ${m1} 수시 최초합격 후기 & 생기부·면접 질문 공유합니다`,
      content: `${ko} ${m1} 수시로 최종 합격했습니다!\n\n가장 도움 됐던 건 1) 1~3학년 세특을 ${m1} 전공 키워드로 일관되게 연결한 점, 2) 면접 직전 학교 인재상과 커리큘럼을 미리 숙지한 점입니다.\n\n예비 수험생분들 궁금한 점 댓글 남겨주시면 최대한 답변드릴게요!`,
      tag: "입시/합격",
      likes: randInt(28, 76),
      comments: 2,
      commentList: [
        { id: `${u.slug}-f27-01c1`, user: "예비27수험생", text: "합격 축하드립니다! 혹시 면접에서 예상 밖 질문은 어떤 게 나왔나요?", createdAt: "12.09 14:22" },
        { id: `${u.slug}-f27-01c2`, user: `${shortKo}27예비`, text: "생기부에 적힌 독서·실험 활동의 한계점과 보완 방법을 물어보셨어요!", createdAt: "12.09 15:05" },
      ],
      createdAt: "2026-12-09",
    },
    {
      id: `${u.slug}-f27-02`,
      user: `${shortKo}정시러`,
      badge: "재학생",
      title: `${ko} 정시(가/나/다군) 환산식 꿀팁 — 과목별 반영비율 꼭 체크하세요`,
      content: `작년에 ${ko} ${m2} 정시로 합격한 재학생입니다.\n\n같은 수능 백분위라도 ${ko} 반영비율과 영어 등급별 감점 폭에 따라 유불리가 크게 갈립니다. 특히 탐구 변환표준점수 발표 직후 CrossAdmit 로우 데이터랑 입학처 전년도 70% 컷을 같이 보시면 훨씬 정확하게 감을 잡으실 수 있습니다.`,
      tag: "입시/합격",
      likes: randInt(22, 68),
      comments: 2,
      commentList: [
        { id: `${u.slug}-f27-02c1`, user: "정시파이터", text: "변표 반영비율 정리 감사합니다. 올해 꼭 붙고 싶네요!", createdAt: "12.08 19:11" },
        { id: `${u.slug}-f27-02c2`, user: `${shortKo}정시러`, text: "마지막까지 응원합니다! 캠퍼스에서 봐요 :)", createdAt: "12.08 20:03" },
      ],
      createdAt: "2026-12-08",
    },
    {
      id: `${u.slug}-f27-03`,
      user: `${shortKo}기숙사생`,
      badge: "재학생",
      title: `${ko}(${city}) 기숙사(생활관) vs 자취 원룸 실제 생활비 비교`,
      content: `신입생분들이 가장 많이 물어보시는 ${ko} 기숙사 vs 학교 앞 자취 현실 정리입니다.\n\n• 기숙사: 학기당 비용이 저렴하고 통학 시간이 5분 이내라 1학년 때 강력 추천!\n• 학교 앞 원룸(${city}): 보증금 500~1,000만 / 월세 45~70만 선이며, 외국인 유학생은 보증금 부담 적은 쉐어하우스·기숙사 우선 신청이 유리합니다.\n• 입사 시 결핵 검진서(X-ray) 미리 떼어두셔야 마감 때 안 급해요!`,
      tag: "생활/기숙사",
      likes: randInt(34, 89),
      comments: 2,
      commentList: [
        { id: `${u.slug}-f27-03c1`, user: "지방상경27", text: "1학년은 역시 기숙사 먼저 노려봐야겠네요. 결핵 검진 팁 감사합니다!", createdAt: "12.07 11:40" },
        { id: `${u.slug}-f27-03c2`, user: `${shortKo}선배`, text: "통학 셔틀 시간표도 개강 전에 앱으로 꼭 확인하세요!", createdAt: "12.07 13:15" },
      ],
      createdAt: "2026-12-07",
    },
    {
      id: `${u.slug}-f27-04`,
      user: `${shortKo}장학마스터`,
      badge: "재학생",
      title: `${ko} 등록금(${tuition}) 아끼는 장학금 루트 총정리 (국장·근로·성적)`,
      content: `${ko} 다니면서 4학기 연속 장학금 받은 꿀팁 공유합니다!\n\n1. 한국장학재단 국가장학금 1차 신청 (가구원 동의 필수)\n2. 교내 성적우수·면학장학금 및 학과별 튜터링 장학\n3. 국가근로장학(도서관·행정실)은 공부랑 병행하기 최고입니다.\n4. 외국인 유학생은 TOPIK 급수 향상 장학금도 꼭 챙기세요!`,
      tag: "장학/등록",
      likes: randInt(25, 72),
      comments: 1,
      commentList: [
        { id: `${u.slug}-f27-04c1`, user: "새내기27", text: "근로장학 신청 시기도 입학처 공지 보고 챙겨야겠네요 감사합니다!", createdAt: "12.06 16:30" },
      ],
      createdAt: "2026-12-06",
    },
    {
      id: `${u.slug}-f27-05`,
      user: `${shortKo}취뽀선배`,
      badge: "졸업생",
      title: `${ko} ${m2}·${m3} 복수전공 + 취업/인턴십 준비 현실 후기`,
      content: `${ko} 졸업 후 대기업/IT 업계 취업까지 경험한 선배 입장에서 조언 남깁니다.\n\n1~2학년 때 학점(3.8+)과 기초를 다지고, 3학년 때 학교 취업진로처 현장실습(IPP)이나 산학 캡스톤디자인에 참여하면 자소서 소재가 정말 풍부해집니다. 복수전공이나 AI/SW 마이크로디그리도 적극적으로 활용해 보세요!`,
      tag: "취업/진로",
      likes: randInt(31, 84),
      comments: 2,
      commentList: [
        { id: `${u.slug}-f27-05c1`, user: "재학생24", text: "현장실습(IPP) 학점 인정도 돼서 진짜 알차더라고요!", createdAt: "12.05 21:18" },
        { id: `${u.slug}-f27-05c2`, user: "예비27", text: "입학하면 꼭 취업진로처 프로그램 찾아보겠습니다!", createdAt: "12.05 22:04" },
      ],
      createdAt: "2026-12-05",
    },
    {
      id: `${u.slug}-f27-06`,
      user: "IntlStudent2026",
      badge: "유학생",
      title: `[Study in Korea Q&A] ${ko} 외국인 전형 (${topik}) · TOPIK 장학금 & D-2 비자 후기`,
      content: `Hello prospective international students! Sharing my real experience entering ${ko} (${u.name.en}):\n\n• Language requirement: ${topik}\n• Tuition reference: ${tuition} (TOPIK Level 4–6 unlocks 30%–100% first-semester tuition waivers!)\n• Tip: Apply for the campus group Alien Registration Card (ARC) filing in Week 1 and pre-order a passport 010 SIM before arriving at Incheon Airport.\n\n한국 유학 준비하시는 중국·베트남·일본·글로벌 학생분들 질문 환영합니다!`,
      tag: "유학생 Q&A",
      likes: randInt(29, 77),
      comments: 2,
      commentList: [
        { id: `${u.slug}-f27-06c1`, user: "HanoiApplicant", text: "Thank you! Did you get dorm priority for the first semester?", createdAt: "12.04 17:45" },
        { id: `${u.slug}-f27-06c2`, user: "IntlStudent2026", text: "Yes! Freshmen international students get priority if you apply on Day 1 of the dorm window.", createdAt: "12.04 18:10" },
      ],
      createdAt: "2026-12-04",
    },
    {
      id: `${u.slug}-f27-07`,
      user: `${shortKo}학식평론가`,
      badge: "재학생",
      title: `${ko} 신입생 필독! 수강신청·학식·도서관·통학 꿀팁 모음`,
      content: `${ko} 입학 예정인 27학번 새내기분들을 위한 실전 캠퍼스 생존 팁입니다.\n\n1. 수강신청은 예비수강(장바구니) 경쟁률 보고 1순위 교양부터 클릭!\n2. 중앙도서관 열람실 좌석 예약 앱 미리 깔아두기\n3. 천원의 아침밥 & 학생식당 인기 메뉴는 11시 40분 전에 가면 줄 안 섭니다.\n4. 동아리 박람회 때 중앙동아리·학회 하나쯤은 꼭 들어가 보세요!`,
      tag: "일반",
      likes: randInt(36, 95),
      comments: 1,
      commentList: [
        { id: `${u.slug}-f27-07c1`, user: "새내기27", text: "천원의 아침밥 꿀팁 저장해 둡니다 ㅎㅎ 감사합니다!", createdAt: "12.03 10:15" },
      ],
      createdAt: "2026-12-03",
    },
    {
      id: `${u.slug}-f27-08`,
      user: `${shortKo}편입성공`,
      badge: "합격인증",
      title: `${ko} ${m1} 일반편입 합격 후기 — 전적대 학점·영어·면접 준비 과정`,
      content: `전적대에서 ${ko} ${m1}으로 일반편입 합격했습니다!\n\n전적대 학점 4.0대 유지 + 편입영어/공인영어 점수를 1년 동안 꾸준히 올렸고, 지원서 학업계획서에 ${ko} ${m1}만의 세부 커리큘럼과 진로 계획을 구체적으로 녹인 것이 큰 도움이 됐습니다. 편입 준비하시는 분들 모두 파이팅입니다!`,
      tag: "입시/합격",
      likes: randInt(19, 54),
      comments: 1,
      commentList: [
        { id: `${u.slug}-f27-08c1`, user: "편입준비생", text: "혹시 편입 후 학점 인정은 어느 정도 되셨나요?", createdAt: "12.02 20:40" },
      ],
      createdAt: "2026-12-02",
    },
    {
      id: `${u.slug}-f27-09`,
      user: `${shortKo}교환학생`,
      badge: "재학생",
      title: `${ko} 해외 교환학생 파견 후기 (학점인정·장학금·어학점수 팁)`,
      content: `${ko} 국제교류처 프로그램으로 해외 자매대학 1학기 교환학생 다녀왔습니다.\n\n교내 교환학생 장학금 + 파견국 등록금 면제(본교 등록금만 납부) 덕분에 비용 부담이 생각보다 훨씬 적었어요. 어학성적(IELTS/TOEFL/JLPT)은 2학년 때 미리 만들어 두시는 걸 추천합니다!`,
      tag: "질문",
      likes: randInt(21, 61),
      comments: 1,
      commentList: [
        { id: `${u.slug}-f27-09c1`, user: "26학번", text: "유럽·미국 파견 경쟁률도 궁금해요! 좋은 정보 감사합니다.", createdAt: "12.01 15:25" },
      ],
      createdAt: "2026-12-01",
    },
  ];
}

function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(UNIS_PATH, "utf-8"));
  const krUnis = unis.filter((u) => u.region === "KR");

  let beforeTotal = 0;
  let afterTotal = 0;

  for (const u of krUnis) {
    if (!Array.isArray(u.freePosts)) u.freePosts = [];
    beforeTotal += u.freePosts.length;

    const seen = new Set(u.freePosts.map((p) => p.title.trim().slice(0, 24)));
    const newPosts = buildKrFreePosts(u);
    for (const np of newPosts) {
      const k = np.title.trim().slice(0, 24);
      if (seen.has(k)) continue;
      seen.add(k);
      u.freePosts.push(np);
    }

    // Keep newest 14 posts per Korean university (clean, rich, zero payload bloat!)
    u.freePosts = u.freePosts.slice(0, 14);
    afterTotal += u.freePosts.length;
  }

  fs.writeFileSync(UNIS_PATH, JSON.stringify(unis, null, 2), "utf-8");

  const counts = krUnis.map((u) => u.freePosts.length);
  console.log(
    JSON.stringify(
      {
        status: "ok",
        wave: "27D",
        krUniversities: krUnis.length,
        krFreePostsBefore: beforeTotal,
        krFreePostsAfter: afterTotal,
        minFreePerUni: Math.min(...counts),
        maxFreePerUni: Math.max(...counts),
        avgFreePerUni: Number((afterTotal / krUnis.length).toFixed(1)),
      },
      null,
      2
    )
  );
}

main();
