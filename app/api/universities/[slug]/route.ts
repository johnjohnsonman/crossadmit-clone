import { NextResponse } from "next/server";
import {
  getUniversityBySlugOrName,
  buildAllComparisons,
  getAdmissionRecords,
} from "@/lib/dataStore";
import {
  fetchLiveUniversityPostsFromSupabase,
  fetchLiveAdmissionsFromSupabase,
} from "@/lib/supabase";
import type { LoungePost, LifeQAItem, UniversityPhoto } from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const baseUni = getUniversityBySlugOrName(slug);
    if (!baseUni) {
      return NextResponse.json({ success: false, error: "University not found" }, { status: 404 });
    }

    // Hydrate live community posts from Supabase (if configured)
    const [livePosts, liveAdms] = await Promise.all([
      fetchLiveUniversityPostsFromSupabase(baseUni.slug),
      fetchLiveAdmissionsFromSupabase(),
    ]);

    const university = {
      ...baseUni,
      freePosts: [...baseUni.freePosts],
      careerPosts: [...baseUni.careerPosts],
      lifeQA: [...baseUni.lifeQA],
      gallery: [...baseUni.gallery],
    };

    const seenFree = new Set(university.freePosts.map((p) => p.id));
    const seenCareer = new Set(university.careerPosts.map((p) => p.id));
    const seenLife = new Set(university.lifeQA.map((p) => p.id));
    const seenGallery = new Set(university.gallery.map((p) => p.id));

    for (const lp of livePosts) {
      const id = String(lp.payload?.id || "");
      if (!id) continue;
      if (lp.board === "free" && !seenFree.has(id)) {
        university.freePosts.unshift(lp.payload as unknown as LoungePost);
        seenFree.add(id);
      } else if (lp.board === "career" && !seenCareer.has(id)) {
        university.careerPosts.unshift(lp.payload as unknown as LoungePost);
        seenCareer.add(id);
      } else if (lp.board === "lifeQA" && !seenLife.has(id)) {
        university.lifeQA.unshift(lp.payload as unknown as LifeQAItem);
        seenLife.add(id);
      } else if (lp.board === "gallery" && !seenGallery.has(id)) {
        university.gallery.unshift(lp.payload as unknown as UniversityPhoto);
        seenGallery.add(id);
      }
    }

    const comparisons = buildAllComparisons(false).filter(
      (c) =>
        c.slug1 === university.slug ||
        c.slug2 === university.slug ||
        c.university1 === university.name.ko ||
        c.university2 === university.name.ko
    );

    const localAdms = getAdmissionRecords();
    const seenAdmIds = new Set(liveAdms.map((a) => a.id));
    const allAdms = [...liveAdms, ...localAdms.filter((a) => !seenAdmIds.has(a.id))];

    const admissions = allAdms.filter(
      (a) =>
        a.universitySlug === university.slug ||
        a.university === university.name.ko ||
        a.universityEn.toLowerCase() === university.name.en.toLowerCase()
    );

    return NextResponse.json({
      success: true,
      university,
      comparisons,
      admissions,
    });
  } catch (error) {
    console.error("[API /universities/[slug]] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to load university" }, { status: 500 });
  }
}
