import { NextResponse } from "next/server";
import {
  getUniversityOrTrackBySlugOrName,
  getTrackGroupBySlugOrName,
  submissionMatchesEntity,
  resolveSubmissionChoiceSide,
  getUniversities,
  buildAllComparisons,
  getCrossAdmitSubmissions,
  getAdmissionRecords,
} from "@/lib/dataStore";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const leftParam = searchParams.get("left") || "snu";
    const rightParam = searchParams.get("right") || "yonsei";
    const verifiedOnly = searchParams.get("verified") === "true";

    const leftUni = getUniversityOrTrackBySlugOrName(leftParam);
    const rightUni = getUniversityOrTrackBySlugOrName(rightParam);

    if (!leftUni || !rightUni) {
      return NextResponse.json(
        { success: false, error: "One or both universities were not found" },
        { status: 404 }
      );
    }

    const leftTrack = getTrackGroupBySlugOrName(leftUni.slug);
    const rightTrack = getTrackGroupBySlugOrName(rightUni.slug);

    const comparisons = buildAllComparisons(verifiedOnly);
    const allSubs = getCrossAdmitSubmissions();
    const subs = verifiedOnly ? allSubs.filter((s) => s.verified) : allSubs;

    // 1. Check if a curated matchup directly matches this pair
    const curated = comparisons.find(
      (c) =>
        (c.slug1 === leftUni.slug && c.slug2 === rightUni.slug) ||
        (c.slug1 === rightUni.slug && c.slug2 === leftUni.slug)
    );

    let leftPct = 50;
    let rightPct = 50;
    let totalAdmitted = 0;
    let choseLeft = 0;
    let choseRight = 0;
    let dataSource: "curated" | "direct" | "estimated" = "estimated";
    let ciMargin = "±6.0%";
    let matchedComparisonId: string | null = null;
    let subBreakdown: Array<{ label: string; leftPct: number; rightPct: number; n: number }> = [];
    let reasonsLeft: Array<{
      id: string;
      user: string;
      verified: boolean;
      also: string;
      text: string;
      likes: number;
      tags: string[];
    }> = [];
    let reasonsRight: typeof reasonsLeft = [];

    if (curated) {
      const flipped = curated.slug1 === rightUni.slug && curated.slug2 === leftUni.slug;
      leftPct = flipped ? curated.percentage2 : curated.percentage1;
      rightPct = 100 - leftPct;
      choseLeft = flipped ? curated.choseUniversity2 : curated.choseUniversity1;
      choseRight = flipped ? curated.choseUniversity1 : curated.choseUniversity2;
      totalAdmitted = curated.totalAdmitted;
      ciMargin = curated.ciMargin;
      dataSource = curated.isCurated ? "curated" : "direct";
      matchedComparisonId = curated.id;
      subBreakdown = (curated.subBreakdown || []).map((b) =>
        flipped ? { ...b, leftPct: b.rightPct, rightPct: b.leftPct } : b
      );
      reasonsLeft = flipped ? curated.reasonsRight || [] : curated.reasonsLeft || [];
      reasonsRight = flipped ? curated.reasonsLeft || [] : curated.reasonsRight || [];
    } else {
      // 2. Check direct submissions
      const directSubs = subs.filter(
        (s) => submissionMatchesEntity(s, leftUni) && submissionMatchesEntity(s, rightUni)
      );

      if (directSubs.length >= 3) {
        for (const s of directSubs) {
          const side = resolveSubmissionChoiceSide(s, leftUni, rightUni);
          if (side === "LEFT") choseLeft++;
          else if (side === "RIGHT") choseRight++;
        }
        totalAdmitted = choseLeft + choseRight;
        if (totalAdmitted > 0) {
          leftPct = Math.round((choseLeft / totalAdmitted) * 100);
          rightPct = 100 - leftPct;
          const margin =
            Math.round(1.96 * Math.sqrt((leftPct * (100 - leftPct)) / totalAdmitted) * 10) / 10;
          ciMargin = `±${margin}%`;
          dataSource = "direct";
        }
      }

      // 3. Fallback Bradley-Terry estimate from global yield rates (transparently labeled)
      if (dataSource === "estimated") {
        const diff = (leftUni.yieldRate - rightUni.yieldRate) / 10;
        const prob = 1 / (1 + Math.exp(-diff));
        leftPct = Math.min(92, Math.max(8, Math.round(prob * 100)));
        rightPct = 100 - leftPct;
        totalAdmitted = directSubs.length;
        ciMargin = "Yield 모델 추정";
      }
    }

    // Pull individual submissions for this pair (deduping legacy 2027 seed clones & prioritizing direct choices)
    const seenSeedKeys = new Set<string>();
    const matchedPairSubs = subs
      .filter((s) => {
        if (!submissionMatchesEntity(s, leftUni) || !submissionMatchesEntity(s, rightUni)) {
          return false;
        }
        if (/^(?:ca|adm)-2027-/.test(s.id)) {
          const key = `${s.registeredSlug || s.registeredUniversity}|${s.registeredMajor}|${(
            s.review ||
            s.quote ||
            ""
          ).slice(0, 40)}`;
          if (seenSeedKeys.has(key)) return false;
          seenSeedKeys.add(key);
        }
        return true;
      })
      .sort((a, b) => {
        const isSeedA = /^(?:ca|adm)-2027-/.test(a.id) ? 1 : 0;
        const isSeedB = /^(?:ca|adm)-2027-/.test(b.id) ? 1 : 0;
        if (isSeedA !== isSeedB) return isSeedA - isSeedB;

        const sideA = resolveSubmissionChoiceSide(a, leftUni, rightUni);
        const sideB = resolveSubmissionChoiceSide(b, leftUni, rightUni);
        const directA = sideA === "LEFT" || sideA === "RIGHT" ? 20 : 0;
        const directB = sideB === "LEFT" || sideB === "RIGHT" ? 20 : 0;
        const scoreA =
          directA +
          (a.review && a.review.length >= 25 ? 4 : 0) +
          (a.specs?.gpa || a.specs?.testScore ? 3 : 0) +
          (a.admissionType && a.admissionType !== "-" ? 2 : 0) +
          (a.specs?.extracurriculars?.length ? 1 : 0);
        const scoreB =
          directB +
          (b.review && b.review.length >= 25 ? 4 : 0) +
          (b.specs?.gpa || b.specs?.testScore ? 3 : 0) +
          (b.admissionType && b.admissionType !== "-" ? 2 : 0) +
          (b.specs?.extracurriculars?.length ? 1 : 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
        return (b.year || 0) - (a.year || 0);
      });

    // Automatically enrich reasonsLeft / reasonsRight with real reviews from submissions
    const toReasonItem = (s: (typeof matchedPairSubs)[number]) => {
      const specSummary = [s.specs?.gpa ? `GPA ${s.specs.gpa}` : "", s.specs?.testScore || "", s.specs?.scholarship || ""]
        .filter(Boolean)
        .join(" · ");
      const others = s.admittedUniversities
        .filter((u) => u !== s.registeredUniversity)
        .slice(0, 3)
        .join(", ");
      return {
        id: `real-${s.id}`,
        user: `${s.year || 2025} ${s.registeredUniversity} ${s.registeredMajor || "합격자"}${
          specSummary ? ` · ${specSummary}` : ""
        }`,
        verified: Boolean(s.verified),
        also: others || `${leftUni.shortName}/${rightUni.shortName}`,
        text: s.review || s.quote || "",
        likes: 0,
        tags: s.reasonTags || [],
      };
    };

    const existingLeftIds = new Set(reasonsLeft.map((r) => r.id));
    const existingRightIds = new Set(reasonsRight.map((r) => r.id));

    for (const s of matchedPairSubs) {
      if (!s.review || s.review.length < 25) continue;
      const side = resolveSubmissionChoiceSide(s, leftUni, rightUni);
      if (side === "LEFT" && reasonsLeft.length < 6 && !existingLeftIds.has(`real-${s.id}`)) {
        reasonsLeft.push(toReasonItem(s));
        existingLeftIds.add(`real-${s.id}`);
      } else if (side === "RIGHT" && reasonsRight.length < 6 && !existingRightIds.has(`real-${s.id}`)) {
        reasonsRight.push(toReasonItem(s));
        existingRightIds.add(`real-${s.id}`);
      }
    }

    const admIds = new Set(getAdmissionRecords().map((a) => a.id));
    const resolveDetailHref = (id: string) => {
      if (id.startsWith("kr-orbi-") && admIds.has(`kr-orbi-adm-${id.slice(8)}`)) {
        return `/admissions/kr-orbi-adm-${id.slice(8)}`;
      }
      if (id.startsWith("pub-") && admIds.has(`pub-adm-${id.slice(4)}`)) {
        return `/admissions/pub-adm-${id.slice(4)}`;
      }
      if (id.startsWith("legacy-ca-") && admIds.has(`legacy-adm-${id.slice(10)}`)) {
        return `/admissions/legacy-adm-${id.slice(10)}`;
      }
      if (id.startsWith("pub-kr-") && admIds.has(`pub-kr-adm-${id.slice(7)}`)) {
        return `/admissions/pub-kr-adm-${id.slice(7)}`;
      }
      return `/card/${id}`;
    };

    const allUnis = getUniversities();
    const uniBySlugMap = new Map(allUnis.map((u) => [u.slug.toLowerCase(), u]));
    const uniByNameMap = new Map<string, (typeof allUnis)[number]>();
    for (const u of allUnis) {
      uniByNameMap.set(u.name.ko.toLowerCase(), u);
      uniByNameMap.set(u.name.en.toLowerCase(), u);
      uniByNameMap.set(u.shortName.toLowerCase(), u);
    }
    const lookupUni = (slugOrName?: string) => {
      if (!slugOrName) return undefined;
      const k = slugOrName.trim().toLowerCase();
      return uniBySlugMap.get(k) || uniByNameMap.get(k);
    };

    const pairSubmissions = matchedPairSubs.slice(0, 300).map((s) => {
      const regU = lookupUni(s.registeredSlug) || lookupUni(s.registeredUniversity);
      const admittedDetails = (s.admittedUniversities || []).map((rawName, idx) => {
        const u = lookupUni(s.admittedSlugs?.[idx]) || lookupUni(rawName);
        return {
          name: u?.name || { ko: rawName, en: rawName, zh: rawName, ja: rawName },
          displayName: u ? (u.region === "KR" ? u.name.ko : u.name.en) : rawName,
          shortName: u?.shortName || rawName,
          slug: u?.slug || s.admittedSlugs?.[idx],
          region: u?.region,
          logoUrl: u?.logoUrl,
        };
      });
      return {
        ...s,
        registeredUniversity: regU
          ? regU.region === "KR"
            ? regU.name.ko
            : regU.name.en
          : s.registeredUniversity,
        registeredNameLocalized: regU?.name,
        registeredRegion: regU?.region,
        registeredLogoUrl: regU?.logoUrl,
        admittedUniversities: admittedDetails.map((d) => d.displayName),
        admittedDetails,
        choiceSide: resolveSubmissionChoiceSide(s, leftUni, rightUni),
        detailHref: resolveDetailHref(s.id),
      };
    });
    const totalPairSubmissionsCount = matchedPairSubs.length;

    const rawPageHref = leftTrack
      ? `/raw?school=${encodeURIComponent(rightUni.slug)}&q=${encodeURIComponent(leftTrack.rawQuery)}`
      : rightTrack
      ? `/raw?school=${encodeURIComponent(leftUni.slug)}&q=${encodeURIComponent(rightTrack.rawQuery)}`
      : `/raw?left=${encodeURIComponent(leftUni.slug)}&right=${encodeURIComponent(rightUni.slug)}`;

    // Related pairs for internal discovery / SEO
    const peers = allUnis
      .filter(
        (u) =>
          u.slug !== leftUni.slug &&
          u.slug !== rightUni.slug &&
          (u.region === leftUni.region || u.region === rightUni.region)
      )
      .sort(
        (a, b) =>
          Math.abs(a.yieldRate - leftUni.yieldRate) - Math.abs(b.yieldRate - leftUni.yieldRate)
      )
      .slice(0, 6);

    const relatedPairs = peers.map((p, idx) => {
      const anchor = idx % 2 === 0 ? leftUni : rightUni;
      return {
        pairSlug: `${anchor.slug}-vs-${p.slug}`,
        leftName: anchor.name,
        rightName: p.name,
        leftShort: anchor.shortName,
        rightShort: p.shortName,
      };
    });

    if (leftTrack || rightTrack) {
      const siblingTracks = [
        { slug: "med", name: "의대 (전국 의예과)", short: "의대" },
        { slug: "dent", name: "치대 (전국 치의예과)", short: "치대" },
        { slug: "pharm", name: "약대 (전국 약학과)", short: "약대" },
        { slug: "oriental", name: "한의대 (전국 한의예과)", short: "한의대" },
      ].filter((t) => t.slug !== leftUni.slug && t.slug !== rightUni.slug);
      const anchorUni = leftTrack ? rightUni : leftUni;
      for (const st of siblingTracks) {
        relatedPairs.unshift({
          pairSlug: `${st.slug}-vs-${anchorUni.slug}`,
          leftName: { ko: st.name, en: st.name, zh: st.name, ja: st.name },
          rightName: anchorUni.name,
          leftShort: st.short,
          rightShort: anchorUni.shortName,
        });
      }
      relatedPairs.splice(6);
    }

    return NextResponse.json({
      success: true,
      pairSlug: `${leftUni.slug}-vs-${rightUni.slug}`,
      left: leftUni,
      right: rightUni,
      isTrackLeft: Boolean(leftTrack),
      isTrackRight: Boolean(rightTrack),
      rawPageHref,
      stats: {
        leftPct,
        rightPct,
        choseLeft,
        choseRight,
        totalAdmitted,
        ciMargin,
        dataSource,
        matchedComparisonId,
      },
      subBreakdown,
      reasonsLeft,
      reasonsRight,
      pairSubmissions,
      totalPairSubmissionsCount,
      relatedPairs,
    });
  } catch (error) {
    console.error("[API /vs] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to build comparison" }, { status: 500 });
  }
}
