/**
 * Seed natural, non-AI starter anonymous debate comments in Supabase
 * (`university_posts` with `university_slug = "vs:<canonicalPairKey>"`)
 * for top 20 hot Korean & global VS matchups.
 *
 * Idempotent: skips any pair that already has >= 1 comment in Supabase.
 * Usage: npx tsx scripts/seedVsDebateStarters.ts
 */

import fs from "fs";
import path from "path";

function loadAdminSecret(): string {
  const envPath = path.join(process.cwd(), ".env.local");
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if ((key === "SYNC_ADMIN_KEY" || key === "ADMIN_SECRET") && val && val !== "[SENSITIVE]") {
        return val;
      }
    }
  }
  return process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET || "";
}

interface StarterReply {
  author: string;
  stanceSlug: string;
  text: string;
  likes: number;
  minutesAgo: number;
}

interface StarterComment {
  author: string;
  stanceSlug: string; // exact university slug OR "neutral"
  text: string;
  likes: number;
  hoursAgo: number;
  replies?: StarterReply[];
}

interface StarterPair {
  left: string;
  right: string;
  comments: StarterComment[];
}

const STARTER_PAIRS: StarterPair[] = [
  {
    left: "snu",
    right: "ajou",
    comments: [
      {
        author: "익명",
        stanceSlug: "ajou",
        text: "서울대 자연/공대랑 아주대 의예과 같이 붙으면 솔직히 10명 중 8~9명은 의대 가지 않나? 당연한 결과 같은데",
        likes: 18,
        hoursAgo: 14,
        replies: [
          {
            author: "ㅇㅇ",
            stanceSlug: "snu",
            text: "맞음 이거 데이터 열어보면 죄다 서울대 비의대 vs 아주대 의대 조합임ㅋㅋ 의대끼리 붙으면 서울대 압승이지",
            likes: 11,
            minutesAgo: 420,
          },
        ],
      },
      {
        author: "24학번",
        stanceSlug: "snu",
        text: "근데 진짜 연구나 해외 박사 뜻 있으면 서울대 컴공/전정 가는 애들도 꽤 있음. 무조건 의대만 정답은 아닌듯",
        likes: 9,
        hoursAgo: 9,
      },
      {
        author: "수험생",
        stanceSlug: "neutral",
        text: "학과 필터 걸고 보니까 바로 이해됨. 의대냐 공대냐 싸움이지 학교 간판 싸움이 아니네",
        likes: 14,
        hoursAgo: 4,
      },
    ],
  },
  {
    left: "snu",
    right: "yonsei",
    comments: [
      {
        author: "ㅇㅇ",
        stanceSlug: "snu",
        text: "동일 과면 고민할 여지 없이 서울대지. 등록금도 반값인데",
        likes: 22,
        hoursAgo: 19,
      },
      {
        author: "익명",
        stanceSlug: "yonsei",
        text: "서울대 비상경/비인기과 vs 연대 의치약이나 시스템반도체 같은 계약학과면 연대 가는 애들 꽤 많음",
        likes: 15,
        hoursAgo: 12,
        replies: [
          {
            author: "졸업반",
            stanceSlug: "neutral",
            text: "ㄹㅇ 서울대 농대/사범대 버리고 연대 경영이나 계약학과 가는 케이스 은근 많이 봤음",
            likes: 8,
            minutesAgo: 310,
          },
        ],
      },
      {
        author: "통학러",
        stanceSlug: "neutral",
        text: "신촌 캠퍼스 라이프 vs 관악산 산행.. 그래도 붙으면 서울대 갈듯ㅋㅋ",
        likes: 12,
        hoursAgo: 5,
      },
    ],
  },
  {
    left: "yonsei",
    right: "korea",
    comments: [
      {
        author: "익명",
        stanceSlug: "yonsei",
        text: "솔직히 신촌 입지랑 송도 1년 감성 때문에 여학생들은 연대 선호도 확실히 높긴 함",
        likes: 17,
        hoursAgo: 16,
        replies: [
          {
            author: "23학번",
            stanceSlug: "korea",
            text: "송도 1년 싫어해서 고대 오는 애들도 많음ㅋㅋ 안암이 자취방 물가도 싸고 4년 내내 서울 본캠임",
            likes: 13,
            minutesAgo: 540,
          },
        ],
      },
      {
        author: "취준생",
        stanceSlug: "korea",
        text: "법/CPA/고시나 대기업 선배 라인은 아직도 고대 결속력 무시 못함",
        likes: 14,
        hoursAgo: 10,
      },
      {
        author: "ㅇㅇ",
        stanceSlug: "neutral",
        text: "연고전 떡밥은 30년째 똑같네ㅋㅋ 걍 집 가깝고 자기 원하는 과 붙은데 가면 됨 아웃풋 1도 차이 안남",
        likes: 25,
        hoursAgo: 3,
      },
    ],
  },
  {
    left: "skku",
    right: "hanyang",
    comments: [
      {
        author: "공대생",
        stanceSlug: "hanyang",
        text: "공대는 서울캠 원캠에 왕십리 입지 때문에 한양대 손 들어줌. 수원 자과캠 통학 진짜 빡셈",
        likes: 19,
        hoursAgo: 18,
        replies: [
          {
            author: "24학번",
            stanceSlug: "skku",
            text: "근데 반도체/소프트웨어 쪽은 삼성 버프랑 장학금 지원이 성대가 진짜 빵빵하긴 함",
            likes: 14,
            minutesAgo: 610,
          },
        ],
      },
      {
        author: "익명",
        stanceSlug: "skku",
        text: "문과/상경이랑 로스쿨 지망이면 성대가 확실히 유리한 편. 자교 로스쿨 티오 차이 큼",
        likes: 16,
        hoursAgo: 9,
      },
      {
        author: "ㅇㅇ",
        stanceSlug: "neutral",
        text: "문과는 성대, 공대는 집 가까운 곳(서울이면 한양, 경기남부면 성대 자과캠) 이게 국룰인듯",
        likes: 21,
        hoursAgo: 4,
      },
    ],
  },
  {
    left: "skku",
    right: "korea",
    comments: [
      {
        author: "익명",
        stanceSlug: "korea",
        text: "동일 학과면 아직 SKY 간판 때문에 고대 선택 비율이 압도적이지",
        likes: 15,
        hoursAgo: 15,
      },
      {
        author: "25학번",
        stanceSlug: "skku",
        text: "고대 어문/비인기과 vs 성대 반도체시스템/글로벌경영이면 진지하게 고민할만함. 장학금까지 걸려있으면 성대 가는 사람 꽤 있더라",
        likes: 12,
        hoursAgo: 7,
      },
      {
        author: "ㅇㅇ",
        stanceSlug: "neutral",
        text: "고대 가서 이중전공 뚫을 자신 있으면 고대, 과 확실히 고정하고 싶으면 성대",
        likes: 10,
        hoursAgo: 2,
      },
    ],
  },
  {
    left: "sogang",
    right: "skku",
    comments: [
      {
        author: "복전러",
        stanceSlug: "sogang",
        text: "다전공 제한 없는게 진짜 사기급임. 문과로 들어가서 컴공/경영 아무 제약 없이 복전 가능한건 서강대밖에 없음",
        likes: 18,
        hoursAgo: 14,
      },
      {
        author: "익명",
        stanceSlug: "skku",
        text: "학교 규모랑 캠퍼스, 재단 투자, 로스쿨/의대 라인업 보면 장기적으로 성대 상승세가 무섭긴 함",
        likes: 15,
        hoursAgo: 8,
      },
      {
        author: "ㅇㅇ",
        stanceSlug: "neutral",
        text: "문과 상경이면 취향 차이. 빡세게 학점+금융권 노리면 서강, 큰 학교+로스쿨이면 성대",
        likes: 11,
        hoursAgo: 3,
      },
    ],
  },
  {
    left: "snu",
    right: "kaist",
    comments: [
      {
        author: "익명",
        stanceSlug: "kaist",
        text: "전액 장학금 + 기숙사 보장 + 무학과 진학 + 전산/AI 연구 인프라는 진짜 카이스트만의 강점임",
        likes: 16,
        hoursAgo: 17,
      },
      {
        author: "23학번",
        stanceSlug: "snu",
        text: "서울 인프라랑 다양한 전공 사람들 만나는 재미 때문에 결국 서울대 선택하는 애들도 많음",
        likes: 18,
        hoursAgo: 11,
      },
      {
        author: "화석",
        stanceSlug: "neutral",
        text: "이건 둘 다 최상위라 진짜 성향 차이. 순수 공학/연구 올인이면 카이스트, 종합대 인프라+서울 생활이면 서울대",
        likes: 20,
        hoursAgo: 5,
      },
    ],
  },
  {
    left: "kaist",
    right: "postech",
    comments: [
      {
        author: "익명",
        stanceSlug: "kaist",
        text: "대전이 포항보다 수도권 접근성도 훨씬 낫고 학교 규모나 창업 생태계도 카이스트가 크지",
        likes: 14,
        hoursAgo: 15,
      },
      {
        author: "재학생",
        stanceSlug: "postech",
        text: "학부생 수 적어서 교수님 밀착 지도는 포스텍이 진짜 좋음. 신소재/화공/물리 쪽은 아웃풋 미쳤음",
        likes: 11,
        hoursAgo: 8,
      },
    ],
  },
  {
    left: "hanyang",
    right: "cau",
    comments: [
      {
        author: "공대생",
        stanceSlug: "hanyang",
        text: "공대면 한양대지. 다이아몬드 학과랑 선배 아웃풋 차이가 아직 꽤 있음",
        likes: 15,
        hoursAgo: 13,
      },
      {
        author: "익명",
        stanceSlug: "cau",
        text: "경영/미디어/약대 쪽이면 중대도 전혀 안 밀림. 흑석 캠퍼스 깔끔하고 CPA 아웃풋 진짜 좋음",
        likes: 12,
        hoursAgo: 6,
      },
    ],
  },
  {
    left: "khu",
    right: "hufs",
    comments: [
      {
        author: "익명",
        stanceSlug: "khu",
        text: "회기 바로 옆인데 캠퍼스 크기랑 이과/메디컬 종합대 규모에서 경희대가 확실히 앞서긴 함",
        likes: 14,
        hoursAgo: 12,
      },
      {
        author: "24학번",
        stanceSlug: "hufs",
        text: "외교/국제통상/특수어 + 이중전공 조합은 외대만의 독보적 메리트가 있음",
        likes: 10,
        hoursAgo: 5,
      },
    ],
  },
  {
    left: "konkuk",
    right: "dongguk",
    comments: [
      {
        author: "ㅇㅇ",
        stanceSlug: "konkuk",
        text: "건대입구 상권 + 평지 캠퍼스 + 이과/수의대 인프라 때문에 요즘 건대 선호도가 살짝 더 높은듯",
        likes: 13,
        hoursAgo: 11,
      },
      {
        author: "익명",
        stanceSlug: "dongguk",
        text: "충무로/강북 중심 입지랑 경찰행정/영화영상/문과 쪽은 동국대 손 들어줌",
        likes: 10,
        hoursAgo: 6,
      },
      {
        author: "통학러",
        stanceSlug: "neutral",
        text: "건동홍은 ㄹㅇ 집에서 지하철 노선 편한 곳 가는게 100% 정답임",
        likes: 19,
        hoursAgo: 2,
      },
    ],
  },
  {
    left: "pnu",
    right: "knu",
    comments: [
      {
        author: "익명",
        stanceSlug: "pnu",
        text: "부울경 인프라랑 로스쿨/치전원/한의전원 라인업 보면 부산대가 지거국 원탑이지",
        likes: 16,
        hoursAgo: 14,
      },
      {
        author: "공대생",
        stanceSlug: "knu",
        text: "모바일공학/전자공학이랑 대구·경북 공기업/대기업 라인은 경북대도 절대 안꿀림",
        likes: 13,
        hoursAgo: 8,
      },
      {
        author: "ㅇㅇ",
        stanceSlug: "neutral",
        text: "부산 살면 부대, 대구 살면 경대 가는거지 둘다 등록금 싸고 지역인재 개꿀임",
        likes: 21,
        hoursAgo: 3,
      },
    ],
  },
  {
    left: "inha",
    right: "ajou",
    comments: [
      {
        author: "공대생",
        stanceSlug: "inha",
        text: "전통 공대 아웃풋이랑 대기업 동문 숫자는 인하대가 아직 진짜 탄탄함",
        likes: 13,
        hoursAgo: 14,
      },
      {
        author: "24학번",
        stanceSlug: "ajou",
        text: "광교/수원 입지에 삼성전자 수원사업장 가까워서 경기남부 살면 아주대가 훨씬 편함",
        likes: 14,
        hoursAgo: 9,
      },
      {
        author: "ㅇㅇ",
        stanceSlug: "neutral",
        text: "인아는 진짜 인천/부천이면 인하, 수원/용인/분당이면 아주. 고민할 필요 없음",
        likes: 19,
        hoursAgo: 4,
      },
    ],
  },
  {
    left: "harvard",
    right: "stanford",
    comments: [
      {
        author: "tech_admit",
        stanceSlug: "stanford",
        text: "If you're doing CS, AI, or startups, Stanford's proximity to Silicon Valley and the weather is tough to beat.",
        likes: 17,
        hoursAgo: 16,
      },
      {
        author: "anon",
        stanceSlug: "harvard",
        text: "For finance, law, policy, or pure global name recognition outside tech, Harvard still edges it out.",
        likes: 15,
        hoursAgo: 10,
      },
      {
        author: "classof26",
        stanceSlug: "neutral",
        text: "Honestly just pick East Coast seasons/urban Cambridge vs California sunshine/bikeable campus. Outcomes are identical at the top.",
        likes: 21,
        hoursAgo: 4,
      },
    ],
  },
  {
    left: "harvard",
    right: "mit",
    comments: [
      {
        author: "eng_27",
        stanceSlug: "mit",
        text: "Pure engineering, quant, or hardcore CS -> MIT all day. The UROP research culture is unreal.",
        likes: 16,
        hoursAgo: 15,
      },
      {
        author: "anon",
        stanceSlug: "harvard",
        text: "Harvard gives you way more breathing room on GPA and you can literally cross-register for MIT classes down the street anyway.",
        likes: 14,
        hoursAgo: 7,
      },
    ],
  },
  {
    left: "stanford",
    right: "mit",
    comments: [
      {
        author: "anon",
        stanceSlug: "stanford",
        text: "Better weather, broader humanities/business mix, and founder network right outside your dorm.",
        likes: 15,
        hoursAgo: 12,
      },
      {
        author: "cs_grad",
        stanceSlug: "mit",
        text: "MIT feels way more collaborative and nerd-friendly without the duck-syndrome vibe. Hard to go wrong with either though.",
        likes: 13,
        hoursAgo: 6,
      },
    ],
  },
  {
    left: "utokyo",
    right: "kyoto",
    comments: [
      {
        author: "受験生",
        stanceSlug: "utokyo",
        text: "就活と東京のインターン機会を考えたらやっぱり東大一択かな。官僚・外資系も圧倒的だし。",
        likes: 14,
        hoursAgo: 13,
      },
      {
        author: "理系院生",
        stanceSlug: "kyoto",
        text: "自由な学風と基礎研究の雰囲気なら京大が好き。京都での学生生活もめちゃくちゃ楽しい。",
        likes: 12,
        hoursAgo: 7,
      },
      {
        author: "匿名",
        stanceSlug: "neutral",
        text: "関東圏なら東大、関西圏で研究じっくりやりたいなら京大ってイメージ。どちらも日本のトップ。",
        likes: 16,
        hoursAgo: 3,
      },
    ],
  },
  {
    left: "oxford",
    right: "cambridge",
    comments: [
      {
        author: "anon",
        stanceSlug: "oxford",
        text: "PPE, humanities, law, and a livelier city feel -> Oxford.",
        likes: 11,
        hoursAgo: 11,
      },
      {
        author: "natsci",
        stanceSlug: "cambridge",
        text: "Maths, Natural Sciences, and CS -> Cambridge hands down.",
        likes: 12,
        hoursAgo: 5,
      },
    ],
  },
  {
    left: "ucb",
    right: "ucla",
    comments: [
      {
        author: "eecs_bear",
        stanceSlug: "ucb",
        text: "CS/EECS, Haas, and Bay Area tech recruiting -> Berkeley is in its own tier.",
        likes: 15,
        hoursAgo: 14,
      },
      {
        author: "bruin26",
        stanceSlug: "ucla",
        text: "Pre-med, food, housing guarantee, and overall student happiness -> UCLA wins easily.",
        likes: 16,
        hoursAgo: 8,
      },
    ],
  },
  {
    left: "tsinghua",
    right: "peking",
    comments: [
      {
        author: "anon",
        stanceSlug: "tsinghua",
        text: "CS, AI, EE, and engineering entrepreneurship -> Tsinghua is unmatched in China.",
        likes: 13,
        hoursAgo: 12,
      },
      {
        author: "pku_alum",
        stanceSlug: "peking",
        text: "Pure sciences, economics/Guanghua, law, and humanities -> PKU all the way.",
        likes: 12,
        hoursAgo: 6,
      },
    ],
  },
];

async function main() {
  const secret = loadAdminSecret();
  if (!secret) {
    console.error("Missing SYNC_ADMIN_KEY or ADMIN_SECRET in .env.local");
    process.exit(1);
  }

  const baseUrl = process.env.SEED_BASE_URL || "https://www.crossadmit.com";
  let insertedPairs = 0;
  let skippedPairs = 0;
  let insertedComments = 0;

  for (const pair of STARTER_PAIRS) {
    const pairKey = [pair.left, pair.right].sort().join("--vs--");
    const now = Date.now();
    const items = pair.comments.map((c, idx) => {
      const createdIso = new Date(now - c.hoursAgo * 3600_000).toISOString();
      const id = `vsd-seed-${pairKey}-${idx + 1}`;
      const replies = (c.replies || []).map((r, rIdx) => ({
        id: `${id}-r${rIdx + 1}`,
        author: r.author,
        stanceSlug: r.stanceSlug,
        text: r.text,
        likes: r.likes,
        createdAt: new Date(now - r.minutesAgo * 60_000).toISOString(),
      }));

      return {
        id,
        pairKey,
        author: c.author,
        stanceSlug: c.stanceSlug,
        text: c.text,
        likes: c.likes,
        reports: 0,
        hidden: false,
        hasPassword: false,
        replies,
        createdAt: createdIso,
      };
    });

    const res = await fetch(`${baseUrl}/api/vs/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-secret": secret,
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        Origin: baseUrl,
        Referer: `${baseUrl}/vs/${pair.left}-vs-${pair.right}`,
      },
      body: JSON.stringify({
        action: "seed_batch",
        left: pair.left,
        right: pair.right,
        items,
      }),
    });

    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      skipped?: boolean;
      inserted?: number;
      error?: string;
    };

    if (!res.ok || !json.success) {
      console.error(`Seed error for ${pairKey} (${res.status}):`, json.error || JSON.stringify(json));
      continue;
    }

    if (json.skipped) {
      skippedPairs++;
    } else {
      insertedPairs++;
      insertedComments += json.inserted || items.length;
    }
  }

  console.log(
    `✅ Seeded VS debate starters: ${insertedPairs} pairs (${insertedComments} comments inserted, ${skippedPairs} pairs already had comments).`
  );
}

main();
