import { NextResponse } from "next/server";
import {
  getUniversityBySlugOrName,
  buildAllComparisons,
  getAdmissionRecords,
} from "@/lib/dataStore";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const university = getUniversityBySlugOrName(slug);
    if (!university) {
      return NextResponse.json({ success: false, error: "University not found" }, { status: 404 });
    }

    const comparisons = buildAllComparisons(false).filter(
      (c) =>
        c.slug1 === university.slug ||
        c.slug2 === university.slug ||
        c.university1 === university.name.ko ||
        c.university2 === university.name.ko
    );

    const admissions = getAdmissionRecords().filter(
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
