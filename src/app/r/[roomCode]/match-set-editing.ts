import { clampScoreValue } from "../../../lib/score-values.ts";
import {
  paddedSetSlots,
  type ScoringRule,
  type SetScore,
} from "../../../server/tournament.ts";
import {
  type MatchDrafts,
  type MatchTableMatch,
  sourceSetsForMatch,
} from "./room-match-utils.ts";

export type MatchSetEditPlayer = "A" | "B";

export function editableSetsForMatch(
  match: MatchTableMatch,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
) {
  return paddedSetSlots(
    sourceSetsForMatch(match, matchDrafts, { preferEmptyDraft: false }),
    scoringRule,
  );
}

export function updateSetScore(
  sets: SetScore[],
  {
    player,
    setIndex,
    nextValue,
  }: {
    player: MatchSetEditPlayer;
    setIndex: number;
    nextValue: (current: number) => number;
  },
) {
  return sets.map((set, index) => {
    if (index !== setIndex) {
      return set;
    }

    if (player === "A") {
      return {
        ...set,
        playerAScore: clampScoreValue(nextValue(set.playerAScore)),
      };
    }

    return {
      ...set,
      playerBScore: clampScoreValue(nextValue(set.playerBScore)),
    };
  });
}
