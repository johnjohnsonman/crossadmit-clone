import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import {
  getDbEngageIndex,
  getHiddenRecordIds,
  getPopularDbPicks,
} from "@/lib/dbEngageStore";
import {
  getAllConnectMentors,
  getAllConnectRequests,
} from "@/lib/connectStore";
import {
  fetchAdmissionsFromBlob,
  fetchCommunityPostsFromBlob,
  fetchCrossAdmitsFromBlob,
} from "@/lib/blobStore";
import { resolveAdmissionById } from "@/lib/admissionLookup";
import type { CommunityPost } from "@/lib/communityTypes";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [
      engageIdx,
      popularPicks,
      hiddenSet,
      connectRequests,
      allMentors,
      blobCrossAdmits,
      blobAdmissions,
      userCommunityPosts,
    ] = await Promise.all([
      getDbEngageIndex(true),
      getPopularDbPicks(true),
      getHiddenRecordIds(true),
      getAllConnectRequests(true),
      getAllConnectMentors(true),
      fetchCrossAdmitsFromBlob(true),
      fetchAdmissionsFromBlob(true),
      fetchCommunityPostsFromBlob<CommunityPost>(true),
    ]);

    const mentorById = new Map(allMentors.map((m) => [m.id, m]));
    const liveMentors = allMentors
      .filter((m) => m.tier === "live_2026" || m.id.startsWith("cm-live-"))
      .map((m) => ({
        id: m.id,
        nickname: m.nickname,
        school: m.primarySchool.name.ko || m.primarySchool.name.en,
        major: m.primarySchool.major,
        greeting: m.greeting,
        priceKrw: m.priceKrw,
        privateContact: m.privateContact || "(미입력)",
        createdAt: m.createdAt,
      }));

    const enrichedRequests = connectRequests.map((r) => {
      const mentor = mentorById.get(r.mentorId);
      return {
        ...r,
        mentorPrivateContact: mentor?.privateContact || "(레거시/미입력)",
      };
    });

    // Hydrate top 30 admin picks with readable school/major/year preview
    const hydratedPicks = await Promise.all(
      popularPicks.slice(0, 40).map(async (p) => {
        const res = await resolveAdmissionById(p.recordId);
        const c = engageIdx.counts?.[p.recordId];
        return {
          ...p,
          university: res?.record.university || p.recordId,
          major: res?.record.major || "",
          year: res?.record.year || 0,
          reviewSnippet: (res?.record.review || "").slice(0, 90),
          likes: c?.likes || 0,
          comments: c?.comments || 0,
        };
      })
    );

    // Combine real user submissions (deduped by id)
    const userSubMap = new Map<
      string,
      {
        id: string;
        university: string;
        major: string;
        year: number;
        status: string;
        admitted: string[];
        review: string;
        createdAt: string;
      }
    >();
    for (const s of blobCrossAdmits) {
      userSubMap.set(s.id, {
        id: s.id,
        university: s.registeredUniversity,
        major: s.registeredMajor,
        year: s.year || 2027,
        status: "등록",
        admitted: s.admittedUniversities || [],
        review: (s.review || s.quote || "").slice(0, 140),
        createdAt: s.createdAt,
      });
    }
    for (const a of blobAdmissions) {
      if (userSubMap.has(a.id) || userSubMap.has(a.id.replace("user-adm-", "user-ca-"))) continue;
      userSubMap.set(a.id, {
        id: a.id,
        university: a.university,
        major: a.major,
        year: a.year || 2027,
        status: a.status,
        admitted: a.alsoAdmitted || [],
        review: (a.review || "").slice(0, 140),
        createdAt: typeof a.createdAt === "string" ? a.createdAt : new Date(a.createdAt).toISOString(),
      });
    }
    const userSubmissions = Array.from(userSubMap.values()).sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
    );

    let totalLikes = 0;
    let totalDbComments = 0;
    for (const v of Object.values(engageIdx.counts || {})) {
      totalLikes += v.likes || 0;
      totalDbComments += v.comments || 0;
    }

    return NextResponse.json(
      {
        success: true,
        summary: {
          totalPicks: popularPicks.length,
          totalHidden: hiddenSet.size,
          totalLikes,
          totalDbComments,
          pendingConnectReqs: connectRequests.filter((r) => r.status === "pending").length,
          totalConnectReqs: connectRequests.length,
          liveMentorCount: liveMentors.length,
          totalMentors: allMentors.length,
          userSubmissionCount: userSubmissions.length,
          userCommunityCount: userCommunityPosts.length,
        },
        popularPicks: hydratedPicks,
        hiddenIds: Array.from(hiddenSet),
        connectRequests: enrichedRequests,
        liveMentors,
        userSubmissions: userSubmissions.slice(0, 80),
        recentDbComments: engageIdx.recentComments || [],
        userCommunityPosts: userCommunityPosts.slice(0, 60).map((p) => ({
          id: p.id,
          board: p.board,
          title: p.title,
          author: p.author,
          authorFlair: p.authorFlair,
          likes: p.likes,
          commentCount: p.comments?.length || 0,
          createdAt: p.createdAt,
        })),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("[GET /api/admin/overview]", err);
    return NextResponse.json({ success: false, error: "Failed to load admin data" }, { status: 500 });
  }
}
