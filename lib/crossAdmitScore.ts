/**
 * Opponent-Strength-Adjusted CrossAdmit Score (Elo Performance Model).
 *
 * Raw H2H win rate (`wins / total`) suffers from "small-pond inflation": a school winning
 * 70% of matchups against lower-tier peers would outrank Harvard/SNU winning 68% against
 * top global flagships. By scoring each win as `oppStrength + 14` and each loss as
 * `oppStrength - 14` (clamped to [18, 98]) with Bayesian shrinkage toward the university's
 * calibrated baseline (`priorWeight = 24`), every school is ranked on true opponent-adjusted
 * revealed preference — identically across /rankings and /map.
 *
 * Also recognizes Korean Medical/Dental/Oriental/Pharm track wins as Tier-1 opponent strength
 * (85+) so top comprehensive universities like SNU aren't penalized for students choosing
 * regional medical schools over SNU engineering.
 */

const KR_MED_TRACK_RE = /의예|의학|치의|한의|약학/;

export interface EloAccumulator {
  perfSum: number;
  count: number;
}

export function recordEloMatch(
  accMap: Map<string, EloAccumulator>,
  winnerSlug: string,
  loserSlug: string,
  winnerPriorYield: number,
  loserPriorYield: number,
  options?: { winnerMajor?: string; winnerRegion?: string }
): void {
  const safeW = Number.isFinite(winnerPriorYield) ? winnerPriorYield : 50;
  const safeL = Number.isFinite(loserPriorYield) ? loserPriorYield : 50;
  const isKrMedWinner =
    options?.winnerRegion === "KR" &&
    Boolean(options?.winnerMajor && KR_MED_TRACK_RE.test(options.winnerMajor));

  // If a student picked a regional KR medical/dental/pharm school over SNU/Yonsei,
  // treat that opponent strength as Med-track (~86) rather than the school's general undergrad score!
  const effectiveWinnerStrength = isKrMedWinner ? Math.max(safeW, 86) : safeW;

  const winPerf = Math.min(98, safeL + 14);
  const lossPerf = Math.max(18, effectiveWinnerStrength - 14);

  const wAcc = accMap.get(winnerSlug) || { perfSum: 0, count: 0 };
  wAcc.perfSum += winPerf;
  wAcc.count += 1;
  accMap.set(winnerSlug, wAcc);

  const lAcc = accMap.get(loserSlug) || { perfSum: 0, count: 0 };
  lAcc.perfSum += lossPerf;
  lAcc.count += 1;
  accMap.set(loserSlug, lAcc);
}

export function finalizeEloCrossAdmitScore(
  priorYield: number,
  acc: EloAccumulator | undefined,
  priorWeight = 24
): number {
  const safePrior = Number.isFinite(priorYield) ? priorYield : 50;
  if (!acc || acc.count <= 0) return Math.round(safePrior * 10) / 10;
  const blended = (safePrior * priorWeight + acc.perfSum) / (priorWeight + acc.count);
  return Math.round(blended * 10) / 10;
}
