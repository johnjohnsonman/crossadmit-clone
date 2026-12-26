import type { Metadata } from "next";
import GlobalCommunityBoardClient from "@/components/GlobalCommunityBoardClient";
import { queryCommunityFeed } from "@/lib/communityStore";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "대학 커뮤니티 · 익명 게시판 & 학교 고민 투표 | CrossAdmit",
  description:
    "전 세계 170개국 7,054개 대학 재학생·합격생·수험생·학부모가 로그인 없이 자유롭게 묻고 답하는 익명 대학 커뮤니티입니다.",
  alternates: { canonical: "https://www.crossadmit.com/lounge" },
};

export default async function LoungeCommunityPage() {
  const initial = await queryCommunityFeed({
    locale: "ko",
    board: "all",
    sort: "recent",
    offset: 0,
    limit: 25,
  });

  return (
    <GlobalCommunityBoardClient
      initialPosts={initial.posts}
      initialHotPosts={initial.hotPosts}
      initialBoardCounts={initial.boardCounts}
      initialTotal={initial.total}
      initialHasMore={initial.hasMore}
    />
  );
}
