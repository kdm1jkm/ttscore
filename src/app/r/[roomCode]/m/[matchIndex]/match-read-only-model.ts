import { validSetWindow } from "../../../../../domain/match/set-window.ts";
import type { ScoringRule } from "../../../../../domain/match/types.ts";
import type { DraftSetScore } from "../../../../../domain/room/scoring.ts";

export type ReadOnlyScore = {
  left: number;
  right: number;
};

export function scoreboardPointScore(
  set: DraftSetScore | undefined,
  swapped: boolean,
): ReadOnlyScore {
  const playerAScore = set?.playerAScore ?? 0;
  const playerBScore = set?.playerBScore ?? 0;

  return swapped
    ? { left: playerBScore, right: playerAScore }
    : { left: playerAScore, right: playerBScore };
}

export function setWinsForDisplay(
  sets: DraftSetScore[],
  scoringRule: ScoringRule | undefined,
  swapped: boolean,
): ReadOnlyScore {
  const displaySets = scoringRule
    ? validSetWindow(sets, scoringRule).completedSets
    : sets;
  let left = 0;
  let right = 0;

  for (const set of displaySets) {
    const winner = "winner" in set ? set.winner : winnerFromDetailedSet(set);
    if (!winner) continue;

    if ((winner === "A") !== swapped) left += 1;
    else right += 1;
  }

  return { left, right };
}

function winnerFromDetailedSet(set: DraftSetScore) {
  if (set.playerAScore === undefined || set.playerBScore === undefined) {
    return undefined;
  }

  if (set.playerAScore > set.playerBScore) return "A";
  if (set.playerBScore > set.playerAScore) return "B";
  return undefined;
}
