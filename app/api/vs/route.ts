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
    interface ReasonItem {
      id: string;
      user: string;
      year?: number;
      major?: string;
      admissionType?: string;
      specSummary?: string;
      verified: boolean;
      also: string;
      coAdmitted?: string[];
      text: string;
      likes: number;
      tags: string[];
      scope: "direct" | "school" | "curated";
      detailHref?: string;
    }

    let curatedReasonsLeftRaw: Array<{
      id: string;
      user: string;
      verified: boolean;
      also: string;
      text: string;
      likes: number;
      tags: string[];
    }> = [];
    let curatedReasonsRightRaw: typeof curatedReasonsLeftRaw = [];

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
      curatedReasonsLeftRaw = flipped ? curated.reasonsRight || [] : curated.reasonsLeft || [];
      curatedReasonsRightRaw = flipped ? curated.reasonsLeft || [] : curated.reasonsRight || [];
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

    const allAdmissions = getAdmissionRecords();
    const admIds = new Set(allAdmissions.map((a) => a.id));
    const resolveDetailHref = (id: string) => {
      if (admIds.has(id)) return `/admissions/${id}`;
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
    const formatCleanUniLabel = (rawName: string, slugHint?: string) => {
      const u = lookupUni(slugHint) || lookupUni(rawName);
      if (!u) return rawName;
      return u.region === "KR" ? u.name.ko : u.name.en;
    };

    const extractReasonTags = (text: string, existing?: string[]): string[] => {
      const set = new Set<string>(
        (existing || []).filter((t) => t && t.length <= 16).slice(0, 3)
      );
      const low = text.toLowerCase();
      const rules: Array<[RegExp, string]> = [
        [/장학|등록금|학비|전액|비용|scholarship|aid|tuition|cost|debt|full ride|money|financial/, "장학금·비용"],
        [/캠퍼스|신촌|안암|관악|서울|송도|기숙사|통학|위치|교통|인프라|campus|location|city|weather|dorm|area|boston|nyc|bay area|california/, "캠퍼스·위치"],
        [/학풍|자유|분위기|문화|동아리|선후배|vibe|culture|community|social|fit|collaborative|environment/, "학풍·분위기"],
        [/전공|학과|커리큘럼|수업|강의|복수전공|융합|교수|major|curriculum|program|department|engineering|computer science|business|premed/, "전공·커리큘럼"],
        [/취업|진로|동문|네트워크|아웃풋|인턴|로컬|career|job|alumni|network|placement|recruiting|wall street|tech|intern/, "진로·취업"],
        [/내신|세특|자소서|면접|생기부|비교과|에세이|학종|정시|수능|수시|essay|gpa|sat|act|extracurricular|interview/, "입시팁·준비"],
        [/연구|랩|대학원|석사|박사|의전|로스쿨|research|grad|phd|med school|law school/, "연구·대학원"],
      ];
      for (const [rx, label] of rules) {
        if (set.size >= 3) break;
        if (rx.test(low)) set.add(label);
      }
      return Array.from(set).slice(0, 3);
    };

    const normalizeTextKey = (txt: string) =>
      txt
        .toLowerCase()
        .replace(/[^a-z0-9가-힣]/g, "")
        .slice(0, 64);

    const buildReasonsForSide = (
      targetUni: typeof leftUni,
      targetTrack: typeof leftTrack,
      sideKey: "LEFT" | "RIGHT",
      curatedRaw: typeof curatedReasonsLeftRaw
    ): ReasonItem[] => {
      const out: ReasonItem[] = [];
      const seenIds = new Set<string>();
      const seenTextKeys = new Set<string>();
      const MAX_REASONS = 40;

      const pushIfNew = (item: ReasonItem) => {
        if (out.length >= MAX_REASONS) return;
        const cleanText = (item.text || "").trim();
        if (cleanText.length < 12) return;
        const tKey = normalizeTextKey(cleanText);
        if (seenIds.has(item.id) || (tKey.length >= 16 && seenTextKeys.has(tKey))) return;
        seenIds.add(item.id);
        if (tKey.length >= 16) seenTextKeys.add(tKey);
        out.push({
          ...item,
          text: cleanText,
          tags: extractReasonTags(cleanText, item.tags),
        });
      };

      const subToReason = (
        s: (typeof matchedPairSubs)[number],
        scope: "direct" | "school"
      ): ReasonItem => {
        const specSummary = [
          s.specs?.gpa ? `GPA ${s.specs.gpa}` : "",
          s.specs?.testScore || "",
          s.specs?.scholarship || "",
        ]
          .filter(Boolean)
          .join(" · ");
        const coList = (s.admittedUniversities || [])
          .map((uName, idx) => formatCleanUniLabel(uName, s.admittedSlugs?.[idx]))
          .filter(
            (name) =>
              name.toLowerCase() !==
              formatCleanUniLabel(s.registeredUniversity, s.registeredSlug).toLowerCase()
          );
        const dedupedCo = Array.from(new Set(coList)).slice(0, 5);
        return {
          id: `${scope}-${s.id}`,
          user: `${s.year || 2025} ${formatCleanUniLabel(s.registeredUniversity, s.registeredSlug)}`,
          year: s.year || undefined,
          major: s.registeredMajor && s.registeredMajor !== "Undecided" ? s.registeredMajor : undefined,
          admissionType:
            s.admissionType && s.admissionType !== "-" ? s.admissionType : undefined,
          specSummary: specSummary || undefined,
          verified: Boolean(s.verified),
          also: dedupedCo.join(", ") || `${leftUni.shortName}/${rightUni.shortName}`,
          coAdmitted: dedupedCo,
          text: (s.review || s.quote || "").trim(),
          likes: 0,
          tags: s.reasonTags || [],
          scope,
          detailHref: resolveDetailHref(s.id),
        };
      };

      // Tier 1: Direct cross-admit reviews from students admitted to BOTH left & right
      for (const s of matchedPairSubs) {
        const text = (s.review || s.quote || "").trim();
        if (text.length < 18) continue;
        const side = resolveSubmissionChoiceSide(s, leftUni, rightUni);
        if (side === sideKey) {
          pushIfNew(subToReason(s, "direct"));
        }
      }

      // Tier 2A: Other multi-offer cross-admit submissions where student chose targetUni
      const matchesTargetRegistration = (s: (typeof subs)[number]) => {
        if (targetTrack) {
          const majorText = `${s.registeredMajor || ""} ${Object.values(s.admittedMajors || {}).join(" ")}`;
          return targetTrack.regex.test(majorText);
        }
        const regSlug = (s.registeredSlug || "").toLowerCase();
        if (regSlug && regSlug === targetUni.slug.toLowerCase()) return true;
        const regU = lookupUni(s.registeredUniversity);
        return Boolean(regU && regU.slug === targetUni.slug);
      };

      const schoolSubs = subs
        .filter((s) => {
          if (/^(?:ca|adm)-2027-/.test(s.id)) return false;
          const text = (s.review || s.quote || "").trim();
          if (text.length < 25) return false;
          return matchesTargetRegistration(s);
        })
        .sort((a, b) => (b.review?.length || 0) - (a.review?.length || 0));

      for (const s of schoolSubs) {
        if (out.length >= MAX_REASONS) break;
        pushIfNew(subToReason(s, "school"));
      }

      // Tier 2B: Verified student reviews from all-admissions.json for targetUni
      const schoolAdmissions = allAdmissions
        .filter((a) => {
          if (/^adm-2027-/.test(a.id)) return false;
          const text = (a.review || "").trim();
          if (text.length < 25) return false;
          if (targetTrack) {
            return targetTrack.regex.test(a.major || "");
          }
          const u = lookupUni(a.universitySlug) || lookupUni(a.university);
          return Boolean(u && u.slug === targetUni.slug);
        })
        .sort((a, b) => {
          const coDiff = (b.alsoAdmitted?.length || 0) - (a.alsoAdmitted?.length || 0);
          if (coDiff !== 0) return coDiff;
          return (b.review?.length || 0) - (a.review?.length || 0);
        });

      for (const a of schoolAdmissions) {
        if (out.length >= MAX_REASONS) break;
        const gpaVal = a.gpa?.unweighted || a.gpa?.weighted || "";
        const testVal = a.testScores?.score
          ? a.testScores.type &&
            !a.testScores.score.toLowerCase().startsWith(a.testScores.type.toLowerCase())
            ? `${a.testScores.type} ${a.testScores.score}`
            : a.testScores.score
          : "";
        const specSummary = [gpaVal ? `GPA ${gpaVal}` : "", testVal]
          .filter(Boolean)
          .join(" · ");
        const coList = (a.alsoAdmitted || [])
          .map((uName) => formatCleanUniLabel(uName))
          .filter((n) => n.toLowerCase() !== formatCleanUniLabel(a.university, a.universitySlug).toLowerCase());
        const dedupedCo = Array.from(new Set(coList)).slice(0, 5);
        pushIfNew({
          id: `adm-${a.id}`,
          user: `${a.year || 2025} ${formatCleanUniLabel(a.university, a.universitySlug)}`,
          year: a.year || undefined,
          major: a.major && a.major !== "Undecided" ? a.major : undefined,
          admissionType:
            a.admissionType && a.admissionType !== "-" ? a.admissionType : undefined,
          specSummary: specSummary || undefined,
          verified: a.source === "verified",
          also: dedupedCo.join(", "),
          coAdmitted: dedupedCo,
          text: (a.review || "").trim(),
          likes: a.likes || 0,
          tags: [],
          scope: "school",
          detailHref: `/admissions/${a.id}`,
        });
      }

      // Tier 3: Curated summary blurbs (placed AFTER real student reviews so real voices come first!)
      for (const c of curatedRaw) {
        pushIfNew({
          id: c.id,
          user: c.user,
          verified: Boolean(c.verified),
          also: c.also,
          coAdmitted: c.also ? c.also.split(",").map((x) => x.trim()).filter(Boolean) : [],
          text: c.text,
          likes: c.likes || 0,
          tags: c.tags || [],
          scope: "curated",
        });
      }

      return out;
    };

    const reasonsLeft = buildReasonsForSide(leftUni, leftTrack, "LEFT", curatedReasonsLeftRaw);
    const reasonsRight = buildReasonsForSide(rightUni, rightTrack, "RIGHT", curatedReasonsRightRaw);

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
