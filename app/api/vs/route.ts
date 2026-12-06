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
import {
  buildAllReasonsForSide,
  queryPaginatedReasons,
  type CuratedReasonRaw,
} from "@/lib/vsReasons";
import { fetchLiveCrossAdmitsFromSupabase } from "@/lib/supabase";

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
    const localSubs = getCrossAdmitSubmissions();
    const liveSubs = await fetchLiveCrossAdmitsFromSupabase();
    const seenSubIds = new Set(liveSubs.map((s) => s.id));
    const allSubs = [...liveSubs, ...localSubs.filter((s) => !seenSubIds.has(s.id))];
    const subs = verifiedOnly ? allSubs.filter((s) => s.verified) : allSubs;

    // 1. Always compute exact direct choice stats from actual merged (local + live Supabase) submissions first!
    const directMatchedSubs = subs.filter(
      (s) =>
        !/^(?:ca|adm)-2027-/.test(s.id) &&
        submissionMatchesEntity(s, leftUni) &&
        submissionMatchesEntity(s, rightUni)
    );
    let directChoseLeft = 0;
    let directChoseRight = 0;
    for (const s of directMatchedSubs) {
      const side = resolveSubmissionChoiceSide(s, leftUni, rightUni);
      if (side === "LEFT") directChoseLeft++;
      else if (side === "RIGHT") directChoseRight++;
    }
    const directDecisiveTotal = directChoseLeft + directChoseRight;

    // Check if a curated matchup exists for metadata (subBreakdown / curated reasons)
    const curated = comparisons.find(
      (c) =>
        (c.slug1 === leftUni.slug && c.slug2 === rightUni.slug) ||
        (c.slug1 === rightUni.slug && c.slug2 === leftUni.slug)
    );

    let leftPct = 50.0;
    let rightPct = 50.0;
    let totalAdmitted = 0;
    let choseLeft = 0;
    let choseRight = 0;
    let dataSource: "curated" | "direct" | "estimated" = "estimated";
    let ciMargin = "±6.0%";
    let matchedComparisonId: string | null = null;
    let subBreakdown: Array<{ label: string; leftPct: number; rightPct: number; n: number }> = [];
    let curatedReasonsLeftRaw: CuratedReasonRaw[] = [];
    let curatedReasonsRightRaw: CuratedReasonRaw[] = [];

    if (curated) {
      const flipped = curated.slug1 === rightUni.slug && curated.slug2 === leftUni.slug;
      matchedComparisonId = curated.id;
      subBreakdown = (curated.subBreakdown || []).map((b) =>
        flipped ? { ...b, leftPct: b.rightPct, rightPct: b.leftPct } : b
      );
      curatedReasonsLeftRaw = flipped ? curated.reasonsRight || [] : curated.reasonsLeft || [];
      curatedReasonsRightRaw = flipped ? curated.reasonsLeft || [] : curated.reasonsRight || [];
    }

    if (directDecisiveTotal > 0) {
      // 100% truth-aligned to exact actual rows shown on screen (1 decimal place!)
      choseLeft = directChoseLeft;
      choseRight = directChoseRight;
      totalAdmitted = directDecisiveTotal;
      leftPct = Math.round((choseLeft / totalAdmitted) * 1000) / 10;
      rightPct = Number((100 - leftPct).toFixed(1));
      const margin =
        Math.round(1.96 * Math.sqrt((leftPct * (100 - leftPct)) / totalAdmitted) * 10) / 10;
      ciMargin = `±${margin.toFixed(1)}%`;
      dataSource = curated?.isCurated ? "curated" : "direct";
    } else if (curated && curated.totalAdmitted > 0) {
      // Fallback to curated baseline ONLY when 0 direct submissions exist yet
      const flipped = curated.slug1 === rightUni.slug && curated.slug2 === leftUni.slug;
      leftPct = Number((flipped ? curated.percentage2 : curated.percentage1).toFixed(1));
      rightPct = Number((100 - leftPct).toFixed(1));
      choseLeft = flipped ? curated.choseUniversity2 : curated.choseUniversity1;
      choseRight = flipped ? curated.choseUniversity1 : curated.choseUniversity2;
      totalAdmitted = curated.totalAdmitted;
      ciMargin = curated.ciMargin;
      dataSource = "curated";
    } else {
      // Fallback Bradley-Terry estimate from global yield rates (1 decimal place, transparently labeled)
      const diff = (leftUni.yieldRate - rightUni.yieldRate) / 10;
      const prob = 1 / (1 + Math.exp(-diff));
      leftPct = Math.min(92.0, Math.max(8.0, Math.round(prob * 1000) / 10));
      rightPct = Number((100 - leftPct).toFixed(1));
      totalAdmitted = 0;
      ciMargin = "Yield 모델 추정";
      dataSource = "estimated";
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

    const allAdmissions = getAdmissionRecords();
    const admIds = new Set(allAdmissions.map((a) => a.id));
    const resolveDetailHref = (id: string) => {
      if (admIds.has(id)) return `/admissions/${id}`;
      if (id.startsWith("kr-snumed-") && admIds.has(`kr-snumed-adm-${id.slice(10)}`)) {
        return `/admissions/kr-snumed-adm-${id.slice(10)}`;
      }
      if (id.startsWith("kr-snuyon-") && admIds.has(`kr-snuyon-adm-${id.slice(10)}`)) {
        return `/admissions/kr-snuyon-adm-${id.slice(10)}`;
      }
      if (id.startsWith("kr-snuku-") && admIds.has(`kr-snuku-adm-${id.slice(9)}`)) {
        return `/admissions/kr-snuku-adm-${id.slice(9)}`;
      }
      if (id.startsWith("kr-reg-") && admIds.has(`kr-reg-adm-${id.slice(7)}`)) {
        return `/admissions/kr-reg-adm-${id.slice(7)}`;
      }
      if (id.startsWith("kr-dc-") && admIds.has(`kr-dc-adm-${id.slice(6)}`)) {
        return `/admissions/kr-dc-adm-${id.slice(6)}`;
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
      if (id.startsWith("intl-") && admIds.has(`intl-adm-${id.slice(5)}`)) {
        return `/admissions/intl-adm-${id.slice(5)}`;
      }
      if (id.startsWith("w4-") && admIds.has(`w4-adm-${id.slice(3)}`)) {
        return `/admissions/w4-adm-${id.slice(3)}`;
      }
      if (id.startsWith("m5-") && admIds.has(`m5-adm-${id.slice(3)}`)) {
        return `/admissions/m5-adm-${id.slice(3)}`;
      }
      if (id.startsWith("g7-") && admIds.has(`g7-adm-${id.slice(3)}`)) {
        return `/admissions/g7-adm-${id.slice(3)}`;
      }
      if (id.startsWith("g8-") && admIds.has(`g8-adm-${id.slice(3)}`)) {
        return `/admissions/g8-adm-${id.slice(3)}`;
      }
      if (id.startsWith("g9-") && admIds.has(`g9-adm-${id.slice(3)}`)) {
        return `/admissions/g9-adm-${id.slice(3)}`;
      }
      if (id.startsWith("g10-") && admIds.has(`g10-adm-${id.slice(4)}`)) {
        return `/admissions/g10-adm-${id.slice(4)}`;
      }
      if (id.startsWith("g11-") && admIds.has(`g11-adm-${id.slice(4)}`)) {
        return `/admissions/g11-adm-${id.slice(4)}`;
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
    // Build full reason datasets via shared engine, but send ONLY lightweight Top-3 preview + full summary drivers on /api/vs
    // Full search/filter/numbered pagination is served on demand by GET /api/vs/reasons
    const leftReasonsDataset = buildAllReasonsForSide({
      leftUni,
      rightUni,
      sideKey: "LEFT",
      verifiedOnly,
      curatedRaw: curatedReasonsLeftRaw,
    });
    const rightReasonsDataset = buildAllReasonsForSide({
      leftUni,
      rightUni,
      sideKey: "RIGHT",
      verifiedOnly,
      curatedRaw: curatedReasonsRightRaw,
    });

    const reasonsLeft = queryPaginatedReasons(leftReasonsDataset, {
      sort: "recommended",
      page: 1,
      limit: 3,
    }).items;
    const reasonsRight = queryPaginatedReasons(rightReasonsDataset, {
      sort: "recommended",
      page: 1,
      limit: 3,
    }).items;

    const reasonsMeta = {
      leftTotal: leftReasonsDataset.total,
      leftDirectCount: leftReasonsDataset.directCount,
      leftDrivers: leftReasonsDataset.drivers,
      rightTotal: rightReasonsDataset.total,
      rightDirectCount: rightReasonsDataset.directCount,
      rightDrivers: rightReasonsDataset.drivers,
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

    return NextResponse.json(
      {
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
        reasonsMeta,
        pairSubmissions,
        totalPairSubmissionsCount,
        relatedPairs,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    console.error("[API /vs] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to build comparison" }, { status: 500 });
  }
}
