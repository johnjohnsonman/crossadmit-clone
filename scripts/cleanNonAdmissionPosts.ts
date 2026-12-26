/**
 * High-precision audit & cleanup of non-admission forum/Reddit/Naver posts
 * misclassified as admission results in data/all-admissions.json & data/crossadmit.json,
 * plus fixes for clear status inversions (Deferred labeled 합격, Dual-Admit labeled 불합격).
 *
 * Usage:
 *   npx tsx scripts/cleanNonAdmissionPosts.ts --dry-run
 *   npx tsx scripts/cleanNonAdmissionPosts.ts
 */
import fs from "fs";
import path from "path";

const DRY_RUN = process.argv.includes("--dry-run");

// Only inspect forum/web-scraped records (never touch structured GradCafe gc-*, curated KR, w25/w30, or real user-ca-/user-adm- submissions)
const FORUM_ID_RE = /^(?:bridge-)?(?:g\d+|v\d+[a-z]?|m\d+|intl|kin)-/;

// Strip hypothetical / third-party / question clauses before checking acceptance evidence
function stripHypotheticalAdmitClauses(rev: string): string {
  return rev
    .replace(
      /\b(is it possible to|odds of|chances? of|chance to|hoping to|trying to|want to|how to|can i|will i|ever|has anyone|did anyone|anyone (who |else )?|everyone (who )?|people who|students? who|applicants? who|successful applicants? who|someone at my school|a kid at my school|my classmate|cases of)\s+(heard back\/)?(be |get |getting |have )?(accepted|admitted|got into|got in to|get into|got admit|in to)\b/gi,
      " "
    )
    .replace(/\b(accepted|admitted) me \d+ years ago/gi, " ");
}

// Strong proof the post is a real admissions profile / result / cross-admit decision
const REAL_RESULT_STRUCTURE_RE =
  /(\*\*demographics\*\*|demographics\s*:|race\/ethnicity|income bracket|acceptances\s*:|decisions\s*:|rejections\s*:|waitlists\s*:|cycle recap|decision reaction|\b(got into both|admitted to both|accepted to both|accepted into both|admitted into all|accepted into all|got into all|matched to [a-z]|got off the [a-z\s]*waitlist|off the waitlist at|deciding between|choosing between|torn between|help me decide|help me choose|which offer should i|where should i commit|where to commit|which school should i choose|received offers from|received admits from|got admits from|i have admits from|i['’]?ve obtained adm|firmed [a-z]|recently got my [a-z\s]+ offer|recently got an? [a-z\s]+ offer|just got in [a-z\s]+ on a full ride)\b|\b(i (just |recently )?(got into|was accepted to|was admitted to|got admitted to|got accepted to|got accepted into)|got into|admitted to|accepted to|accepted into) [^.!?\n]{2,45}\b(and|&)\b)/i;

// Genuine first-person acceptance (guarded against hypothetical / third-party / question clauses)
function hasGenuinePersonalAdmit(rev: string): boolean {
  const cleaned = stripHypotheticalAdmitClauses(rev);
  if (REAL_RESULT_STRUCTURE_RE.test(cleaned)) return true;
  return /\b(i (just |recently |only |finally )?(got into|got in to|got accepted|was accepted|am accepted|am admitted|was admitted|committed to)|i['’]ve (recently |just )?(been )?(accepted|admitted|gotten an? offer|received an? offer)|i have (recently |just )?(been )?(accepted|admitted|committed)|just got (accepted|admitted|into|in to)|recently got (accepted|admitted|into)|that got (accepted|admitted) (to|into)|got my acceptance|received an? (offer|admit)\b|accepted (ea|ed|rd|early) to\b|admitted (ea|ed|rd|early) to\b|accepted!|admitted!|got in!)\b/i.test(
    cleaned
  );
}

function hasPersonalDecision(rev: string): boolean {
  if (hasGenuinePersonalAdmit(rev)) return true;
  return /\b(i (just |recently )?(got|was) (rejected|waitlisted|deferred|denied)|rejected from|denied from|waitlisted (at|from|by)|deferred (from|by)|wl'?d at|took the l\b)\b/i.test(
    rev
  );
}

// 1. Gossip / reporting others / campus news / meta / shitposts / megathreads (ALWAYS PURGE unless real Demographics result)
const GOSSIP_META_NEWS_RE =
  /\b(reporting someone|lied on (their|his|her) application|faked (their|his|her) application|someone at my school got into|a kid at my school|my classmate lied|should i report (them|him|her)|clery act|covering up|sexual assault|this isn['’]t a college result|not a college result|unpopular opinion\s*:|hot take\s*:|shitpost|megathread|mod announcement|stats \+ timeline thread|anyone heard back yet\?|has anyone heard back|when do decisions come out|decision release date|portal astrology|student loan caps are complicating their dreams|fun fact nobody asked for|king of the hill|accepted me \d+ years ago|i['’]?m here to give .* advice|to our players, fans, coaches|waitlist movement thread|official .* thread|guide on how to apply|why some refuse to understand|i just read this happy post on \[another thread\])\b/i;

// 2. Prospective / Chance-Me / Profile Evaluation / Shortlisting / "Is it possible?" / "Planning to apply"
const PROSPECTIVE_CHANCEME_RE =
  /\b(is it possible to (be accepted|get accepted|get admitted|get in|get into)|do you know cases of admitted|has [a-z\s.&'-]{2,30} ever accepted|has anyone (else )?(that applied .* )?(gotten|got) (admitted|into|accepted)|did anyone (receive|get) (an? )?(admit|offer|decision)|does anyone know (of )?anyone who got into|for anyone who got into|people who got into [^.!?\n]{1,50} what were your|what were (some )?(ecs|your stats)|how are my stats|chances (to|for|at) [a-z]|what are my (chances|odds)|what is my chance|rate my (chances|profile|college list)|evaluate my profile|profile eval(uation)?|university shortlist(ing)?|shortlist(ing)? (help|advice|review|for|ms|cs)|ambitious\s*[-:/]\s*.*moderate|predict my (chances|reaches|results)|odds of (getting|being) (accepted|into|in)|transfer odds|chances of getting into|chance me|chanceme|do i have a chance|any chance (i|of getting)|any hope for (rd|ea|ed)|will i get into|can i get into|will low .* affect my admission|am i cooked|currently thinking of applying|thinking of applying|thinking about applying|planning to apply|considering applying|considering attending .* (certificate|program)|currently applying for|list of colleges i am (gonna|going to) apply to|check for targets and safety|should i apply|looking to apply|want to apply to|hoping to apply|high school senior trying to get into|trying to get into|applying next (year|cycle|fall)|about to apply|preparing to apply|advice on timing when to transfer|confused about unit caps|reapp review for next cycle|what were your stats and experience\?|please tell me your stat|how hard is it to get into|how much more difficult is it to apply|tips for getting into|how do i get into|eligibility criteria\.|suppose i get|which schools should i apply|reverse chance me|build my college list|review my (essay|sop|personal statement)|essay review|how to write (a |my )?sop|cold email(ing)? professors?|letter of recommendation|who should write my lor|fee waiver|\[university question\]|to all the (successful|aspiring) (applicant|grad student)|does attending a top )\b/i;

// 3. Off-topic campus life / housing / parking / sports / courses / surveys / visas / billing
const OFFTOPIC_CAMPUS_RE =
  /\b(football (game|parking|tickets)|basketball (game|tickets)|volunteer fire department|condo purchase|buying a condo|find furniture|looking for a roommate|roommate (search|wanted|needed)|housing options for|house hunting|where to live as a|commuting to .* house|summer seminar|how to pack|golf @|pre[- ]?vet club|looking for .* students who have completed|team project for|which .* course satisfies|prerequisites\?|anxious about my classes|working student .* find a job|short on my tuition|osap question|f-1 visa interview tips|my post about .* visa|incoming grad student seeking advice|help from anyone who was homeschooled|question for fall freshman|fine arts gpa worries|parking pass|sublet|lease takeover|selling tickets|lost and found|wrong sub|best dorms|dining hall|meal plan|bus route|frat|sorority|study abroad packing|what laptop should i buy|campus wifi|drop\/add|waitlist for a class|tuition bill line item|health insurance\/services|official transcripts|question for transfers about registration|registering for classes|course registration|dorm essentials|bed risers|mini fridge|admitted students (discord|group chat|whatsapp|instagram|weekend stipend)|pre[- ]?orientation|adding your deposited school to your linkedin)\b/i;

// 4. Title-level pure logistics / non-result questions
const OFFTOPIC_TITLE_RE =
  /^(admission stats|dental hygiene|tuition assistance|football parking|condo purchase|looking for a roommate|housing options|volunteer fire|golf @|working student|freshman —|global start - how to pack|help from anyone who was homeschooled|question for fall freshman|question for transfers about registration|question for students or recent graduates|question about .* (transcript|tuition bill|health insurance|housing|dorm|parking|class|course|registration|visa|osap)|commuting to|fine arts gpa worries|anxious about my classes|paralegal certificate|scad summer seminar|osap question|eligibility criteria|reapp review|industrial engineering transfer|advice on timing|ucla waitlist — have any|cmu waitlist tips|utd admit response\?\?|applying to be a forté fellow|where to live as a grad student|new student!!|asen masters courses|tamu engineering questions|uconn hartford —)/i;

// 5. Korean pure pre-application / general questions without any admission result
const KO_PURE_Q_RE =
  /(갈 수 있을까요|가능할까요|붙을 수 있을까요|합격 가능성|합격할 수 있|지원해도 될까요|몇 등급이면|어느 정도면|정말 궁금해서 질문드립니다|고민중인 한 고등학생이 질문드립니다|관련해서 궁금한 게 있어서 질문드립니다|입시에 잘아시는분들 도와주세요|대학교 어디 갈 수 있을까요)/;
const KO_HAS_RESULT_RE =
  /(합격|붙었|붙음|최초합|추합|등록했|등록함|진학했|입학했|불합격|탈락|떨어졌|예비|광탈|최종합)/;

// 6. Status inversion detectors
const DEFERRED_ONLY_TITLE_RE =
  /^(early action deferred|ea deferred|ed deferred|deferred from (my )?dream|deferred from|got deferred)/i;
const WAITLIST_ONLY_TITLE_RE =
  /^(waitlisted at|waitlisted from|ucla waitlist:|ucsd transfer waitlist|ncsu waitlist|cmu waitlist|waitlist condition)/i;
const DUAL_ADMIT_MISLABELED_REJECTED_RE =
  /\b(got into both|admitted to both|accepted to both|accepted into both|admitted into all|accepted into all|got into all)\b/i;

function classifyRecord(
  r: any,
  isCrossAdmit: boolean
): { action: "keep" | "purge" | "reclassify"; reason?: string; newStatus?: string } {
  const id = String(r.id || "");
  const source = r.source;
  const status = isCrossAdmit ? "등록" : String(r.status || "합격");
  const isForum = FORUM_ID_RE.test(id) || source === "web";
  if (!isForum) return { action: "keep" };

  const rev = String(r.review || r.quote || "").trim();
  if (!rev) return { action: "keep" };

  const isKo = /[가-힣]/.test(rev);
  if (isKo) {
    if (KO_PURE_Q_RE.test(rev) && !KO_HAS_RESULT_RE.test(rev)) {
      return { action: "purge", reason: "ko_pure_question" };
    }
    return { action: "keep" };
  }

  // Keep clean short JP/ZH reviews
  if (/[\u3040-\u30FF\u4E00-\u9FFF]/.test(rev) && rev.length < 180) {
    return { action: "keep" };
  }

  const title = rev.split(/\s+—\s+|\.\s+/)[0].trim();
  const hasRealStructure = REAL_RESULT_STRUCTURE_RE.test(stripHypotheticalAdmitClauses(rev));
  const hasPersonalAdmit = hasGenuinePersonalAdmit(rev);
  const hasDecision = hasPersonalDecision(rev);
  const hasStats = Boolean(r.gpa?.unweighted || r.testScores?.score || r.specs?.gpa || r.specs?.testScore);
  const alsoCount = Array.isArray(r.alsoAdmitted)
    ? r.alsoAdmitted.length
    : Array.isArray(r.admittedUniversities)
    ? Math.max(0, r.admittedUniversities.length - 1)
    : 0;

  // Rule 1: Gossip / reporting others / news / shitposts / megathreads
  if (GOSSIP_META_NEWS_RE.test(rev)) {
    if (!/\*\*demographics\*\*|race\/ethnicity/i.test(rev)) {
      return { action: "purge", reason: "gossip_meta_news" };
    }
  }

  // Rule 2: Prospective / Chance-Me / "Is it possible?" / "Planning to apply"
  if (PROSPECTIVE_CHANCEME_RE.test(rev) && !hasPersonalAdmit) {
    return { action: "purge", reason: "prospective_chanceme" };
  }

  // Rule 3: Off-topic campus life / housing / parking / sports / courses / transcripts / billing
  // (Even if the user casually says "I just got accepted, how do I send transcripts / buy a condo?",
  //  it's NOT an admissions case if it has NO real result structure, NO multi-offer comparison, and NO stats!)
  if (OFFTOPIC_CAMPUS_RE.test(rev) || OFFTOPIC_TITLE_RE.test(rev)) {
    if (!hasRealStructure && (!hasStats || alsoCount === 0)) {
      return { action: "purge", reason: "offtopic_campus_or_logistics" };
    }
  }

  // Rule 4: Pure "I will be attending X, where do I live / buy furniture / find friends?" post with ZERO admissions content
  if (
    /\b(i'll be attending|i will be attending|i'm going to be attending|i am going to be attending|will be a freshman attending|my (son|daughter) (will be |is )?attending|incoming freshman|incoming grad student)\b/i.test(
      rev
    ) &&
    !hasRealStructure &&
    !hasStats &&
    alsoCount === 0 &&
    !/\b(gpa|sat|act|gre|gmat|lsat|mcat|scholarship|financial aid|waitlist|reject|vs\.?)\b/i.test(rev)
  ) {
    return { action: "purge", reason: "post_admit_logistics_not_case" };
  }

  // Rule 5: Pure general question title with ZERO decision / stats / comparison
  if (
    /^(question|advice|help|tips|anyone know|does anyone know|how do i|where do i|what should i)\b/i.test(title) &&
    !hasDecision &&
    !hasStats &&
    alsoCount === 0 &&
    !/\bvs\.?\b/i.test(title)
  ) {
    return { action: "purge", reason: "general_question_no_decision" };
  }

  // Rule 6: Status Reclassification (valid admissions post, wrong status!)
  if (status === "합격" || status === "등록") {
    if (DEFERRED_ONLY_TITLE_RE.test(title) && !hasPersonalAdmit) {
      return { action: "reclassify", reason: "deferred_labeled_admit", newStatus: "대기" };
    }
    if (WAITLIST_ONLY_TITLE_RE.test(title) && !hasPersonalAdmit) {
      return { action: "reclassify", reason: "waitlist_labeled_admit", newStatus: "대기" };
    }
    if (
      /^(admission rescinded|rescinded from|rejected (by|from) \d+ (colleges|schools|universities))\b/i.test(title) &&
      !hasRealStructure
    ) {
      return { action: "reclassify", reason: "rejected_or_rescinded_labeled_admit", newStatus: "불합격" };
    }
  }

  if (status === "불합격" && DUAL_ADMIT_MISLABELED_REJECTED_RE.test(rev)) {
    return { action: "reclassify", reason: "dual_admit_labeled_rejected", newStatus: "합격" };
  }

  return { action: "keep" };
}

function main() {
  const admPath = path.join(process.cwd(), "data", "all-admissions.json");
  const caPath = path.join(process.cwd(), "data", "crossadmit.json");

  const adm: any[] = JSON.parse(fs.readFileSync(admPath, "utf8"));
  const ca: any[] = JSON.parse(fs.readFileSync(caPath, "utf8"));

  const purgedAdmIds = new Set<string>();
  const purgeCountsAdm: Record<string, number> = {};
  const reclassCountsAdm: Record<string, number> = {};
  const samplesPurge: Record<string, any[]> = {};
  const samplesReclass: Record<string, any[]> = {};

  const keptAdm: any[] = [];
  for (const r of adm) {
    const res = classifyRecord(r, false);
    if (res.action === "purge") {
      purgedAdmIds.add(r.id);
      const k = res.reason || "other";
      purgeCountsAdm[k] = (purgeCountsAdm[k] || 0) + 1;
      if (!samplesPurge[k]) samplesPurge[k] = [];
      if (samplesPurge[k].length < 5) samplesPurge[k].push(r);
      continue;
    }
    if (res.action === "reclassify" && res.newStatus) {
      const k = res.reason || "other";
      reclassCountsAdm[k] = (reclassCountsAdm[k] || 0) + 1;
      if (!samplesReclass[k]) samplesReclass[k] = [];
      if (samplesReclass[k].length < 5) samplesReclass[k].push({ ...r, _old: r.status, _new: res.newStatus });
      r.status = res.newStatus;
    }
    keptAdm.push(r);
  }

  const purgeCountsCa: Record<string, number> = {};
  const samplesPurgeCa: any[] = [];
  const keptCa: any[] = [];

  for (const r of ca) {
    const id = String(r.id || "");
    const linkedRawId = id.startsWith("bridge-") ? id.slice("bridge-".length) : id;
    if (purgedAdmIds.has(id) || purgedAdmIds.has(linkedRawId)) {
      purgeCountsCa["linked_purged_adm"] = (purgeCountsCa["linked_purged_adm"] || 0) + 1;
      if (samplesPurgeCa.length < 10) samplesPurgeCa.push({ id, reason: "linked_purged_adm", rev: String(r.review || r.quote || "").slice(0, 115) });
      continue;
    }
    const res = classifyRecord(r, true);
    if (res.action === "purge" || (res.action === "reclassify" && res.newStatus !== "합격")) {
      const k = res.reason || "other";
      purgeCountsCa[k] = (purgeCountsCa[k] || 0) + 1;
      if (samplesPurgeCa.length < 10) samplesPurgeCa.push({ id, reason: k, rev: String(r.review || r.quote || "").slice(0, 115) });
      continue;
    }
    keptCa.push(r);
  }

  const totalPurgedAdm = adm.length - keptAdm.length;
  const totalPurgedCa = ca.length - keptCa.length;
  const totalReclassAdm = Object.values(reclassCountsAdm).reduce((a, b) => a + b, 0);

  console.log(`Mode: ${DRY_RUN ? "DRY-RUN" : "WRITE"}`);
  console.log(`all-admissions.json: ${adm.length} -> ${keptAdm.length} (purged=${totalPurgedAdm}, reclassified=${totalReclassAdm})`);
  console.log("  Purged by reason:", purgeCountsAdm);
  console.log("  Reclassified by reason:", reclassCountsAdm);
  console.log(`crossadmit.json: ${ca.length} -> ${keptCa.length} (purged=${totalPurgedCa})`);
  console.log("  Purged by reason:", purgeCountsCa);

  console.log("\n=== SAMPLE PURGED (all-admissions) ===");
  for (const [k, arr] of Object.entries(samplesPurge)) {
    console.log(`  [${k}] (${purgeCountsAdm[k]} total):`);
    for (const r of arr) {
      console.log(`    ${r.id} | ${r.status} | ${r.university} | ${JSON.stringify(String(r.review || "").slice(0, 125).replace(/\s+/g, " "))}`);
    }
  }
  console.log("\n=== SAMPLE RECLASSIFIED (all-admissions) ===");
  for (const [k, arr] of Object.entries(samplesReclass)) {
    console.log(`  [${k}] (${reclassCountsAdm[k]} total):`);
    for (const r of arr) {
      console.log(`    ${r.id} | ${r._old}->${r._new} | ${r.university} | ${JSON.stringify(String(r.review || "").slice(0, 125).replace(/\s+/g, " "))}`);
    }
  }
  console.log("\n=== SAMPLE PURGED (crossadmit) ===");
  for (const x of samplesPurgeCa) {
    console.log(`  ${x.id} [${x.reason}] | ${JSON.stringify(x.rev.replace(/\s+/g, " "))}`);
  }

  for (const targetId of ["g20-adm-s-8e78848f3a8a9b57", "g8-adm-s-e9ae602f6ad83292"]) {
    console.log(`Flagged ${targetId}: purgedFromAdm=${purgedAdmIds.has(targetId)}, stillInCa=${keptCa.some((x) => String(x.id).includes(targetId))}`);
  }

  if (!DRY_RUN) {
    fs.writeFileSync(admPath, JSON.stringify(keptAdm), "utf8");
    fs.writeFileSync(caPath, JSON.stringify(keptCa), "utf8");
    console.log("\nSaved cleaned all-admissions.json & crossadmit.json!");
  }
}

main();
