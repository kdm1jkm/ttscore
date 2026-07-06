import { clampScoreValue } from "../../../lib/score-values.ts";
import type { SetScore } from "../../../server/tournament.ts";

export type MatchSetEditPlayer = "A" | "B";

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
