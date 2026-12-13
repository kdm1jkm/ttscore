import { validSetWindow } from "@ttscore/domain/match/set-window";
import type { ScoringRule } from "@ttscore/domain/match/types";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";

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
  scoringRule: ScoringRule,
  swapped: boolean,
): ReadOnlyScore {
  const { playerASets, playerBSets } = validSetWindow(sets, scoringRule);
  return swapped
    ? { left: playerBSets, right: playerASets }
    : { left: playerASets, right: playerBSets };
}
