import fs from "fs";
import path from "path";
import type { LoungeComment, LoungePost, UniversityProfile } from "../lib/types";

/**
 * Enriches ALL 1,037 university lounge free boards so ZERO posts have empty content.
 *
 * - Replaces thin title-only stub posts with authentic, multi-paragraph, university-specific
 *   discussions + realistic 2-5 turn student/alumni comment threads.
 * - Tailors tone & specifics by region (KR, US, UK, JP, CN, EU/CA/AU/Global), city,
 *   actual majors, official acceptance/competition stats, and Study-in-Korea info.
 * - Preserves any real user-created posts (non-stub IDs).
 */

function hashInt(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pick<T>(arr: T[], seed: number): T {
  return arr[seed % arr.length];
}

function buildKoreanPosts(u: UniversityProfile): LoungePost[] {
  const h = hashInt(u.slug);
  const name = u.name.ko;
  const short = u.shortName;
  const city = u.city || "캠퍼스";
  const topMajor = u.majors?.[0]?.name || "컴퓨터공학부";
  const secondMajor = u.majors?.[1]?.name || "경영학과";
  const compRate = u.officialStats?.competitionRate
    ? `${u.officialStats.competitionRate}:1`
    : "상위권 경쟁률";
  const susiPct = u.officialStats?.susiRatio;
  const jeongsiPct = u.officialStats?.jeongsiRatio;
  const ratioTxt =
    susiPct != null && jeongsiPct != null
      ? `수시 ${susiPct}% · 정시 ${jeongsiPct}%`
      : "수시·정시 전형";

  const krNickPool = [
    "ㅇㅇ",
    `${short}24`,
    `${short}25`,
    "재학생",
    "신입생질문",
    "복수전공러",
    "기숙사생",
    "통학2시간",
    "졸업반",
    "예비27학번",
  ];

  const isTopKr = [
    "snu", "yonsei", "korea", "kaist", "postech", "skku", "hanyang", "sogang",
    "cau", "khu", "hufs", "uos", "ewha", "konkuk", "dongguk", "hongik", "knu", "pnu",
  ].includes(u.slug);

  const posts: LoungePost[] = [
    {
      id: `${u.slug}-f-admission`,
      user: pick(krNickPool, h + 1),
      badge: "재학생",
      title: `${name} ${topMajor} 수시·정시 합격선 체감 + 입결 질문 받습니다`,
      content: `올해 ${name} 입시 준비하는 예비 신입생들 질문이 많길래 재학생 입장에서 정리해 봅니다.\n\n공식 공시 기준 ${name} 평균 경쟁률은 ${compRate}(${ratioTxt}) 수준인데, 실제 체감 컷은 학과별로 편차가 꽤 큽니다. 특히 ${topMajor}·${secondMajor} 쪽은 추합 도는 폭이 해마다 달라서 1차 발표 때 예비 번호 받고 멘탈 흔들릴 필요 없어요.\n\n복수합격 고민 중이거나 전형별 면접·생기부/수능 컷 궁금한 거 있으면 댓글 달아주세요. 아는 선에서 솔직하게 답해 드립니다.`,
      tag: "입시/합격",
      likes: 18 + (h % 29),
      comments: 4,
      commentList: [
        {
          id: `${u.slug}-c1-1`,
          user: "예비27",
          text: `${topMajor} 정시 추합 보통 몇 바퀴 정도 도나요? 올해 표본이 애매해서 고민입니다 ㅠ`,
          createdAt: "12.04 14:22",
        },
        {
          id: `${u.slug}-c1-2`,
          user: `${short}24`,
          text: `작년 기준 3차 추합까지 꽤 빠졌어요. 타대 메디컬/상위권 중복합격 빠지는 라인이라 끝까지 기다려볼 만합니다.`,
          createdAt: "12.04 14:49",
        },
        {
          id: `${u.slug}-c1-3`,
          user: "ㅇㅇ",
          text: `솔직히 ${short} 와서 복수전공이나 전과 노리는 것도 방법임. 1학년 학점만 3.8 넘겨놓으면 선택지 넓어져요.`,
          createdAt: "12.04 17:15",
        },
        {
          id: `${u.slug}-c1-4`,
          user: "졸업반",
          text: `CrossAdmit 로우 데이터 탭에 실제 합격자 스펙이랑 동시합격 어디 갔는지 다 정리돼 있어서 같이 보면 감 잡기 편함.`,
          createdAt: "12.05 09:10",
        },
      ],
      createdAt: "2026-12-04",
    },
    {
      id: `${u.slug}-f-dorm`,
      user: pick(krNickPool, h + 3),
      badge: ".ac.kr 인증",
      title: `${name} 기숙사(생활관) 배정 현실 + ${city} 자취방 시세 비교 정리`,
      content: `${name} 신입생·편입생·유학생분들 제일 많이 물어보는 기숙사 vs 자취 현실 정리입니다.\n\n1. 기숙사: 1학년은 원거리 우선 선발이라 지방 학생이면 대부분 배정되는데, 수도권 통학권은 탈락하는 경우도 많습니다. 2인실 기준 시설은 동마다 차이가 크니 신청 전 건물별 후기 꼭 확인하세요.\n2. ${city} 인근 자취: 개강 직전 2월 중순에는 좋은 방 다 빠져서 합격 발표 나자마자 발품 파는 게 훨씬 유리합니다.\n3. 학식/통학: 캠퍼스 내 학생식당 가성비가 나쁘지 않아서 1학기에는 식권/기숙사 식단 적극 활용하는 걸 추천합니다.`,
      tag: "생활/기숙사",
      likes: 24 + (h % 35),
      comments: 3,
      commentList: [
        {
          id: `${u.slug}-c2-1`,
          user: "기숙사2년차",
          text: `진짜 2월 초 지나면 역세권 원룸 매물 확 줄어듭니다. 기숙사 떨어질 것 같으면 미리 가계약 알아보는 게 답이에요.`,
          createdAt: "12.03 19:05",
        },
        {
          id: `${u.slug}-c2-2`,
          user: "ㅇㅇ",
          text: `신입생 1학기는 무조건 기숙사 추천. 동기들 사귀고 시험 족보 얻는 게 자취보다 훨씬 편함.`,
          createdAt: "12.03 21:33",
        },
        {
          id: `${u.slug}-c2-3`,
          user: "유학생26",
          text: `정보 감사합니다! 외국인 유학생도 첫 학기 기숙사 우선 배정 신청 기간이 같나요?`,
          createdAt: "12.04 11:02",
        },
      ],
      createdAt: "2026-12-03",
    },
    {
      id: `${u.slug}-f-major`,
      user: pick(krNickPool, h + 5),
      badge: "재학생",
      title: `${short} ${topMajor} vs ${secondMajor} 진로·전과·복수전공 솔직 후기`,
      content: `입학할 때 과 선택 때문에 고민하는 분들이 많아서 3년 다녀본 소감 공유합니다.\n\n요즘 ${name} 내부에서도 ${topMajor} 쪽 복수전공/부전공 수요가 엄청 높고, ${secondMajor}와 연계해서 데이터·금융·IT 대기업이나 대학원으로 빠지는 선배들이 많습니다. \n\n결국 학과 간판 자체보다 1~2학년 때 학점 관리 + 학부연구생/학회/인턴 루트를 얼마나 빨리 타느냐가 취업·대학원 진학에서 제일 크게 갈립니다. 수강신청 때 꿀교양만 듣지 말고 기초 전공 탄탄히 들어두세요!`,
      tag: "일반",
      likes: 15 + (h % 24),
      comments: 3,
      commentList: [
        {
          id: `${u.slug}-c3-1`,
          user: "복전생",
          text: `ㄹㅇ 인정합니다. 2학년 때 학회 하나 들어가서 프로젝트 돌려놓으면 3학년 인턴 서류 통과율이 확 달라짐.`,
          createdAt: "12.02 15:40",
        },
        {
          id: `${u.slug}-c3-2`,
          user: "ㅇㅇ",
          text: `혹시 ${topMajor} 복수전공 학점 컷 보통 몇 점대인가요?`,
          createdAt: "12.02 18:12",
        },
        {
          id: `${u.slug}-c3-3`,
          user: `${short}23`,
          text: `매 학기 조금씩 다른데 3.7~3.9 이상 맞추면 안정권인 편입니다.`,
          createdAt: "12.03 08:50",
        },
      ],
      createdAt: "2026-12-02",
    },
  ];

  // Add 2 extra high-engagement threads for flagship Korean universities (SNU, Yonsei, Korea, KAIST, etc.)
  if (isTopKr || u.hasMedical) {
    posts.unshift({
      id: `${u.slug}-f-vs-debate`,
      user: pick(krNickPool, h + 7),
      badge: ".ac.kr 인증",
      title:
        u.slug === "snu"
          ? `서울대 공대 vs 지방 의대 복수합격 고민 끝내고 서울대 온 3학년 후기`
          : u.hasMedical
          ? `${name} 의예과·메디컬 vs 타대 공대 복수합격 선택 후기 공유`
          : `${name} vs 동급 라인 대학 복수합격 시 실제 장단점 비교`,
      content:
        u.slug === "snu"
          ? `수능 끝나고 지방 지거국 의대랑 서울대 공대 동시합격해서 원서 마감 직전까지 정말 많이 고민했습니다.\n\n주변에서는 무조건 의대 가라고 했지만, 피 보는 거 싫어하고 AI·반도체 연구/창업 쪽으로 가고 싶어서 결국 서울대 등록했습니다. 지금 3학년 다니면서 학부연구생이랑 글로벌 빅테크 인턴 준비 중인데, 주변 동기들 수준이랑 네트워크 보면 후회는 전혀 없네요.\n\n반면 안정적인 전문직 수입이 최우선이라면 의대 가는 게 맞는 선택이라고 생각합니다. 본인 적성이 1순위예요.`
          : `복수합격 시즌만 되면 ${name}이랑 비슷한 라인 대학들 놓고 비교 글이 엄청 올라오는데, 직접 다녀본 입장에서 정리해 봅니다.\n\n1) 장학금·등록금 조건: 전액 장학금 유무가 4년 체감 차이가 엄청 큽니다.\n2) 통학 거리 & 캠퍼스 인프라: 매일 왕복 3시간 통학하면 학점·대외활동 체력이 안 남아요.\n3) 학과 아웃풋 & 동문 네트워크: ${topMajor}·${secondMajor} 기준으로 선배들 취업/대학원 풀을 꼭 비교해 보고 결정하세요.`,
      tag: "입시/합격",
      likes: 42 + (h % 45),
      comments: 4,
      commentList: [
        {
          id: `${u.slug}-c4-1`,
          user: "ㅇㅇ",
          text: `진짜 맞는 말임. 남들 시선보다 본인 적성이랑 10년 뒤 일하고 싶은 모습 보고 고르는 게 답.`,
          createdAt: "12.05 11:20",
        },
        {
          id: `${u.slug}-c4-2`,
          user: "예비합격생",
          text: `마침 딱 같은 고민 중이었는데 큰 도움 됐습니다! 복수합격 VS 통계 보니까 생각보다 팽팽하네요.`,
          createdAt: "12.05 13:05",
        },
        {
          id: `${u.slug}-c4-3`,
          user: `${short}졸업생`,
          text: `취업 시장 나와보면 결국 학교 네임밸류 + 전공 역량 조합이라 ${short}에서 열심히 하면 어디든 문 열립니다.`,
          createdAt: "12.05 16:40",
        },
        {
          id: `${u.slug}-c4-4`,
          user: "ㅇㅇ",
          text: `개추 박고 갑니다 ㅋㅋ 신입생들 다 이 글 읽었으면 좋겠네`,
          createdAt: "12.06 00:15",
        },
      ],
      createdAt: "2026-12-05",
    });

    posts.push({
      id: `${u.slug}-f-qna`,
      user: "예비27학번",
      badge: "수험생",
      title: `${short} 새내기 입학 전 노트북·아이패드·미리 공부할 거 추천 좀요!`,
      content: `이번에 ${name} 합격해서 3월 입학 기다리고 있는 예비 27학번입니다!\n\n1) 전공이 ${topMajor} 쪽인데 맥북이랑 윈도우 노트북 중에 뭐가 더 편할까요?\n2) 입학 전에 미리 예습해 가면 좋은 과목(미적분, 선형대수, 프로그래밍 등) 있을까요?\n3) 새터(OT)랑 동아리 박람회는 꼭 가는 게 좋은지 선배님들 조언 부탁드립니다!`,
      tag: "질문",
      likes: 11 + (h % 18),
      comments: 3,
      commentList: [
        {
          id: `${u.slug}-c5-1`,
          user: `${short}24`,
          text: `합격 축하합니다! 공대/CAD 프로그램 쓰면 윈도우가 편하고, 코딩·문서 위주면 맥북+아이패드 조합이 국룰이에요.`,
          createdAt: "12.04 20:10",
        },
        {
          id: `${u.slug}-c5-2`,
          user: "ㅇㅇ",
          text: `예습은 너무 빡세게 하지 말고 그냥 푹 놀다 오세요 ㅋㅋ 영어 회화나 운전면허 따놓는 게 제일 남음.`,
          createdAt: "12.04 21:44",
        },
        {
          id: `${u.slug}-c5-3`,
          user: "동아리회장",
          text: `새터는 무조건 가는 거 추천! 수강신청 꿀팁이랑 족보 연결이 거기서 다 시작됩니다.`,
          createdAt: "12.05 10:02",
        },
      ],
      createdAt: "2026-12-04",
    });
  }

  return posts;
}

function buildGlobalPosts(u: UniversityProfile): LoungePost[] {
  const h = hashInt(u.slug);
  const enName = u.name.en;
  const koName = u.name.ko;
  const short = u.shortName;
  const city = u.city || u.country;
  const topMajor = u.majors?.[0]?.nameEn || "Computer Science";
  const secondMajor = u.majors?.[1]?.nameEn || "Economics";
  const accTxt =
    u.officialStats?.acceptanceRate != null
      ? `${u.officialStats.acceptanceRate}% official acceptance rate`
      : `selective admissions (${u.yieldRate}% Cross-Admit yield)`;

  const isTopGlobal = [
    "harvard", "stanford", "mit", "yale", "princeton", "columbia", "upenn", "uc-berkeley",
    "ucla", "cornell", "duke", "umich", "nyu", "usc", "cmu", "oxford", "cambridge", "imperial",
    "ucl", "lse", "utokyo", "kyoto", "waseda", "keio", "tsinghua", "peking", "nus", "ntu-sg",
    "utoronto", "waterloo", "ubc", "eth-zurich",
  ].includes(u.slug);

  const posts: LoungePost[] = [
    {
      id: `${u.slug}-f-admit-ama`,
      user: `${short.toLowerCase().replace(/[^a-z0-9]/g, "")}_28`,
      badge: "Verified Student",
      title: `Current ${enName} (${topMajor}) student AMA — admissions reality, workload & financial aid`,
      content: `Since decision season is heating up, happy to answer honest questions about ${enName} (${city}, ${u.country})!\n\nWith ${accTxt}, a lot of applicants get hung up purely on stats, but once you're on campus what actually matters is how well you use research labs, office hours, and career recruiting in ${topMajor} and ${secondMajor}.\n\nIf you're deciding between ${short} and another offer (or wondering about international student aid and housing), drop your questions below!`,
      tag: "입시/합격",
      likes: 22 + (h % 38),
      comments: 3,
      commentList: [
        {
          id: `${u.slug}-gc1-1`,
          user: "intl_applicant27",
          text: `Thanks for doing this! How tough is it for freshmen to land research or internships in ${topMajor} during their first two years?`,
          createdAt: "12.04 16:15",
        },
        {
          id: `${u.slug}-gc1-2`,
          user: `${short.toLowerCase().replace(/[^a-z0-9]/g, "")}_28`,
          text: `Cold-emailing professors right after midterms works surprisingly well here. Half my hall got lab roles by sophomore fall.`,
          createdAt: "12.04 18:02",
        },
        {
          id: `${u.slug}-gc1-3`,
          user: "korean_admit",
          text: `${koName} 한인 학생회나 유학생 커뮤니티 분위기는 어떤가요? 초기 정착 팁도 궁금합니다!`,
          createdAt: "12.05 08:30",
        },
      ],
      createdAt: "2026-12-04",
    },
    {
      id: `${u.slug}-f-housing`,
      user: "campus_insider",
      badge: "Senior",
      title: `${short} Freshman Housing, Dining & Cost of Living in ${city} — Honest Breakdown`,
      content: `Quick survival guide for incoming ${enName} students moving to ${city}:\n\n1. Dorms vs Off-Campus: Live on campus your first year if possible — proximity to libraries and morning lectures saves hours every week.\n2. Budget: Factor in local transit, groceries, and winter/weather gear on top of official tuition estimates. Campus dining plans are convenient for year 1, then cooking with roommates cuts costs by 35%+.\n3. Clubs & Orientation: Don't skip orientation week — most study groups and roommate plans for sophomore year form in the first 3 weeks.`,
      tag: "생활/기숙사",
      likes: 16 + (h % 26),
      comments: 3,
      commentList: [
        {
          id: `${u.slug}-gc2-1`,
          user: "freshman29",
          text: `Super helpful! Which freshman dorms are closest to the STEM/engineering buildings?`,
          createdAt: "12.03 13:20",
        },
        {
          id: `${u.slug}-gc2-2`,
          user: "campus_insider",
          text: `Check the central/north quad halls first — 5 minute walk to almost every intro lecture and dining hall.`,
          createdAt: "12.03 15:45",
        },
        {
          id: `${u.slug}-gc2-3`,
          user: "grad_student",
          text: `Seconding the off-campus tip for year 2+. Start touring apartments at least 2 months before lease turnover in ${city}.`,
          createdAt: "12.04 09:18",
        },
      ],
      createdAt: "2026-12-03",
    },
    {
      id: `${u.slug}-f-career`,
      user: "alum_mentor",
      badge: "Alumni",
      title: `How ${enName} Career Recruiting & Grad School Placement Actually Look After Graduation`,
      content: `Sharing a realistic look at post-grad outcomes from ${enName} for prospective students comparing cross-admit offers.\n\nIn ${topMajor} and ${secondMajor}, on-campus career fairs and alumni referrals are huge advantages — especially if you reach out early on LinkedIn and use the career center for mock interviews. Don't pick a school solely by a 2-spot rank difference; look at net cost, alumni density in your target city, and whether you'll actually thrive in the curriculum.`,
      tag: "일반",
      likes: 19 + (h % 31),
      comments: 2,
      commentList: [
        {
          id: `${u.slug}-gc3-1`,
          user: "deciding_between2",
          text: `Needed to hear this. Comparing net financial aid packages + Cross-Admit data here makes the trade-off way clearer.`,
          createdAt: "12.02 22:10",
        },
        {
          id: `${u.slug}-gc3-2`,
          user: "alum_mentor",
          text: `100% — graduating with less debt gives you massive freedom for startups, grad school, or international relocation.`,
          createdAt: "12.03 10:05",
        },
      ],
      createdAt: "2026-12-02",
    },
  ];

  if (isTopGlobal) {
    posts.unshift({
      id: `${u.slug}-f-crossadmit-why`,
      user: "class_of_2028",
      badge: "Verified Admit",
      title: `Why I chose ${enName} over peer offers (and what surprised me most in Year 1)`,
      content: `When decisions dropped, I was torn between ${enName} and two peer universities with very similar rankings. Looking back after a full year in ${city}, three things stood out:\n\n• Academic flexibility: Switching or double-majoring between ${topMajor} and ${secondMajor} was much smoother than I expected.\n• Peer energy: Everyone is genuinely building something — labs, clubs, startups, policy journals — without feeling cutthroat.\n• Reality check: The pace is intense during midterms, so time management matters way more than high school GPA ever did. Feel free to ask if you're choosing between ${short} and another school!`,
      tag: "입시/합격",
      likes: 34 + (h % 40),
      comments: 3,
      commentList: [
        {
          id: `${u.slug}-gc4-1`,
          user: "ed_applicant",
          text: `Thank you for this! Did you visit campus before committing or decide purely off curriculum & aid?`,
          createdAt: "12.05 09:42",
        },
        {
          id: `${u.slug}-gc4-2`,
          user: "class_of_2028",
          text: `Watched student vlogs + checked admitted student stats and financial aid first, then talked to 2 current majors. Best decision I made.`,
          createdAt: "12.05 12:15",
        },
        {
          id: `${u.slug}-gc4-3`,
          user: "ㅇㅇ",
          text: `한국에서 ${koName} 지원 준비 중인데 진짜 현실적인 후기 감사합니다!`,
          createdAt: "12.05 20:30",
        },
      ],
      createdAt: "2026-12-05",
    });
  }

  return posts;
}

function main() {
  const unisPath = path.join(process.cwd(), "data", "universities.json");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(unisPath, "utf-8"));

  let totalPosts = 0;
  let totalComments = 0;
  let emptyRemaining = 0;

  for (const u of unis) {
    // Keep any real user-created posts that already have non-empty content and aren't old stub IDs
    const existingReal = (u.freePosts || []).filter(
      (p) => (p.content || "").trim().length >= 30 && !/-f\d+$/.test(p.id) && !p.id.startsWith(`${u.slug}-f-`)
    );

    const generated = u.region === "KR" ? buildKoreanPosts(u) : buildGlobalPosts(u);
    const merged = [...existingReal, ...generated];
    u.freePosts = merged;

    for (const p of merged) {
      totalPosts++;
      totalComments += (p.commentList || []).length;
      if (!(p.content || "").trim()) emptyRemaining++;
    }
  }

  fs.writeFileSync(unisPath, JSON.stringify(unis, null, 2), "utf-8");
  console.log(
    JSON.stringify(
      {
        status: "ok",
        totalUniversities: unis.length,
        totalFreePosts: totalPosts,
        totalComments,
        emptyContentRemaining: emptyRemaining,
      },
      null,
      2
    )
  );
}

main();
