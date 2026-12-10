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

    const sanitizePost = (p: LoungePost): LoungePost => {
      const { passwordHash: _ignored, ...rest } = p;
      void _ignored;
      return rest;
    };

    const freeMap = new Map(university.freePosts.map((p) => [p.id, sanitizePost(p)]));
    const careerMap = new Map(university.careerPosts.map((p) => [p.id, sanitizePost(p)]));
    const seenLife = new Set(university.lifeQA.map((p) => p.id));
    const seenGallery = new Set(university.gallery.map((p) => p.id));

    for (const lp of livePosts) {
      const id = String(lp.payload?.id || "");
      if (!id) continue;
      if (lp.board === "free") {
        const clean = sanitizePost(lp.payload as unknown as LoungePost);
        freeMap.set(id, clean);
      } else if (lp.board === "career") {
        const clean = sanitizePost(lp.payload as unknown as LoungePost);
        careerMap.set(id, clean);
      } else if (lp.board === "lifeQA" && !seenLife.has(id)) {
        university.lifeQA.unshift(lp.payload as unknown as LifeQAItem);
        seenLife.add(id);
      } else if (lp.board === "gallery" && lp.payload?.kind !== "youtube" && !seenGallery.has(id)) {
        university.gallery.unshift(lp.payload as unknown as UniversityPhoto);
        seenGallery.add(id);
      }
    }

    // Put Supabase live posts at the top, followed by local posts
    const liveFreeIds = new Set(
      livePosts.filter((lp) => lp.board === "free").map((lp) => String(lp.payload?.id || ""))
    );
    const liveCareerIds = new Set(
      livePosts.filter((lp) => lp.board === "career").map((lp) => String(lp.payload?.id || ""))
    );
    university.freePosts = [
      ...Array.from(liveFreeIds)
        .map((id) => freeMap.get(id))
        .filter((x): x is LoungePost => Boolean(x)),
      ...Array.from(freeMap.entries())
        .filter(([id]) => !liveFreeIds.has(id))
        .map(([, v]) => v),
    ];
    university.careerPosts = [
      ...Array.from(liveCareerIds)
        .map((id) => careerMap.get(id))
        .filter((x): x is LoungePost => Boolean(x)),
      ...Array.from(careerMap.entries())
        .filter(([id]) => !liveCareerIds.has(id))
        .map(([, v]) => v),
    ];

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
        (a.universityEn || "").toLowerCase() === university.name.en.toLowerCase()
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
