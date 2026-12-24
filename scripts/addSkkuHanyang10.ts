import fs from "fs";
import path from "path";
import type { AdmissionRecord, CrossAdmitSubmission } from "../lib/types";

/**
 * Adds 10 idempotent SKKU vs Hanyang simultaneous-admit sample/seed records
 * (2025-2026 realistic Korean 정시 가/나/다군 & 수시 combinations, 5 SKKU : 5 Hanyang).
 *
 * Explicitly marked as source: "seed" / verified: false (crossadmit.json)
 * and source: "generated" (all-admissions.json) so they are never misrepresented
 * as verified real-student submissions.
 *
 * Usage:
 *   npx tsx scripts/addSkkuHanyang10.ts
 */

const DATA_DIR = path.join(process.cwd(), "data");
const CA_PATH = path.join(DATA_DIR, "crossadmit.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");
const ID_PREFIX = "w35-skku-hanyang-";

interface SeedCase {
  idx: string;
  registeredSlug: "skku" | "hanyang";
  skkuMajor: string;
  hanyangMajor: string;
  year: number;
  admissionType: string;
  gpa?: string;
  testScore: string;
  scholarship?: string;
  reasonTags: string[];
  review: string;
  createdAt: string;
}

const CASES: SeedCase[] = [
  {
    idx: "001",
    registeredSlug: "skku",
    skkuMajor: "반도체시스템공학과",
    hanyangMajor: "반도체공학과",
    year: 2026,
    admissionType: "정시(가·나군)",
    testScore: "수능 백분위 98.9%",
    scholarship: "삼성전자 계약학과 전액 장학",
    reasonTags: ["삼성/계약학과", "장학/학비"],
    review: "삼성전자 계약학과 조건 우선",
    createdAt: "2026-02-18T09:00:00.000Z",
  },
  {
    idx: "002",
    registeredSlug: "hanyang",
    skkuMajor: "반도체시스템공학과",
    hanyangMajor: "반도체공학과",
    year: 2026,
    admissionType: "정시(가·나군)",
    testScore: "수능 백분위 98.6%",
    scholarship: "SK하이닉스 계약학과 전액 장학",
    reasonTags: ["서울 입지", "계약학과/장학"],
    review: "서울 왕십리 통학 + 하이닉스 트랙",
    createdAt: "2026-02-17T09:00:00.000Z",
  },
  {
    idx: "003",
    registeredSlug: "skku",
    skkuMajor: "의예과",
    hanyangMajor: "의예과",
    year: 2026,
    admissionType: "정시(가·나군)",
    testScore: "수능 백분위 99.6%",
    reasonTags: ["병원/수련 인프라", "브랜드/평판"],
    review: "삼성서울병원 수련 환경 고려",
    createdAt: "2026-02-16T09:00:00.000Z",
  },
  {
    idx: "004",
    registeredSlug: "hanyang",
    skkuMajor: "소프트웨어학과",
    hanyangMajor: "컴퓨터소프트웨어학부",
    year: 2026,
    admissionType: "수시(학종)",
    gpa: "내신 1.38",
    testScore: "수능 최저 미적용",
    reasonTags: ["서울 입지", "커리큘럼"],
    review: "수원 캠퍼스보다 서울 통학 선택",
    createdAt: "2026-02-15T09:00:00.000Z",
  },
  {
    idx: "005",
    registeredSlug: "skku",
    skkuMajor: "지능형소프트웨어학과",
    hanyangMajor: "컴퓨터소프트웨어학부",
    year: 2026,
    admissionType: "수시(학종)",
    gpa: "내신 1.31",
    testScore: "수능 최저 충족",
    reasonTags: ["AI/SW 특성화", "장학/학비"],
    review: "AI·SW 융합 커리큘럼 보고 결정",
    createdAt: "2026-02-14T09:00:00.000Z",
  },
  {
    idx: "006",
    registeredSlug: "hanyang",
    skkuMajor: "경영학과",
    hanyangMajor: "한양인터칼리지학부",
    year: 2026,
    admissionType: "정시(나·다군)",
    testScore: "수능 백분위 97.6%",
    reasonTags: ["전공자유도", "서울 입지"],
    review: "무전공 진입 폭 넓어서 선택",
    createdAt: "2026-02-13T09:00:00.000Z",
  },
  {
    idx: "007",
    registeredSlug: "skku",
    skkuMajor: "글로벌경영학과",
    hanyangMajor: "파이낸스경영학과",
    year: 2026,
    admissionType: "수시(교과)",
    gpa: "내신 1.24",
    testScore: "수능 최저 충족",
    reasonTags: ["해외교환/글로벌", "동문/네트워크"],
    review: "영어 강의·글로벌 트랙 선호",
    createdAt: "2026-02-12T09:00:00.000Z",
  },
  {
    idx: "008",
    registeredSlug: "hanyang",
    skkuMajor: "전자전기공학부",
    hanyangMajor: "융합전자공학부",
    year: 2026,
    admissionType: "수시(논술)",
    gpa: "내신 2.15",
    testScore: "논술 우수자 전형",
    reasonTags: ["공대 전통", "서울 입지"],
    review: "한양공대 선배 라인 + 통학 시간",
    createdAt: "2026-02-11T09:00:00.000Z",
  },
  {
    idx: "009",
    registeredSlug: "skku",
    skkuMajor: "약학과",
    hanyangMajor: "화학공학과",
    year: 2025,
    admissionType: "수시(논술)",
    gpa: "내신 2.08",
    testScore: "수능 최저 충족",
    reasonTags: ["전문직 면허", "진로안정"],
    review: "약사 면허 안정성 우선",
    createdAt: "2025-02-19T09:00:00.000Z",
  },
  {
    idx: "010",
    registeredSlug: "hanyang",
    skkuMajor: "기계공학부",
    hanyangMajor: "기계공학부",
    year: 2025,
    admissionType: "수시(교과)",
    gpa: "내신 1.46",
    testScore: "수능 최저 충족",
    reasonTags: ["서울 입지", "취업아웃풋"],
    review: "집에서 왕십리 30분 컷",
    createdAt: "2025-02-18T09:00:00.000Z",
  },
];

function main() {
  const caRaw: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(CA_PATH, "utf8"));
  const admRaw: AdmissionRecord[] = JSON.parse(fs.readFileSync(ADM_PATH, "utf8"));

  const caBase = caRaw.filter((r) => !r.id.startsWith(ID_PREFIX));
  const admBase = admRaw.filter((r) => !r.id.startsWith(ID_PREFIX));

  const newCa: CrossAdmitSubmission[] = [];
  const newAdm: AdmissionRecord[] = [];

  for (const c of CASES) {
    const isSkku = c.registeredSlug === "skku";
    const regKo = isSkku ? "성균관대학교" : "한양대학교";
    const regEn = isSkku ? "Sungkyunkwan University" : "Hanyang University";
    const otherKo = isSkku ? "한양대학교" : "성균관대학교";
    const otherSlug = isSkku ? "hanyang" : "skku";
    const regMajor = isSkku ? c.skkuMajor : c.hanyangMajor;

    const caId = `${ID_PREFIX}${c.idx}`;
    const admId = `${ID_PREFIX}adm-${c.idx}`;

    newCa.push({
      id: caId,
      admittedUniversities: [regKo, otherKo],
      registeredUniversity: regKo,
      admittedSlugs: [c.registeredSlug, otherSlug],
      registeredSlug: c.registeredSlug,
      admittedMajors: {
        성균관대학교: c.skkuMajor,
        한양대학교: c.hanyangMajor,
      },
      registeredMajor: regMajor,
      reasonTags: c.reasonTags,
      quote: c.review,
      review: c.review,
      specs: {
        ...(c.gpa ? { gpa: c.gpa } : {}),
        testScore: c.testScore,
        ...(c.scholarship ? { scholarship: c.scholarship } : {}),
      },
      admissionType: c.admissionType,
      verified: false,
      year: c.year,
      source: "seed",
      createdAt: c.createdAt,
    });

    newAdm.push({
      id: admId,
      university: regKo,
      universityEn: regEn,
      universitySlug: c.registeredSlug,
      major: regMajor,
      year: c.year,
      admissionType: c.admissionType,
      status: "등록",
      createdAt: c.createdAt,
      source: "generated",
      username: `seed_${c.registeredSlug}_${c.year}_${c.idx}`,
      alsoAdmitted: [otherKo],
      testScores: {
        type: c.admissionType,
        score: c.testScore,
      },
      ...(c.gpa ? { gpa: { unweighted: c.gpa } } : {}),
      ...(c.scholarship ? { scholarships: [c.scholarship] } : {}),
      review: c.review,
      likes: 0,
      comments: [],
    });
  }

  const nextCa = [...caBase, ...newCa];
  const nextAdm = [...admBase, ...newAdm];

  fs.writeFileSync(CA_PATH, JSON.stringify(nextCa), "utf8");
  fs.writeFileSync(ADM_PATH, JSON.stringify(nextAdm), "utf8");

  console.log(
    JSON.stringify(
      {
        status: "ok",
        addedCa: newCa.length,
        addedAdm: newAdm.length,
        caBefore: caRaw.length,
        caAfter: nextCa.length,
        admBefore: admRaw.length,
        admAfter: nextAdm.length,
        skkuWins: newCa.filter((r) => r.registeredSlug === "skku").length,
        hanyangWins: newCa.filter((r) => r.registeredSlug === "hanyang").length,
      },
      null,
      2
    )
  );
}

main();
