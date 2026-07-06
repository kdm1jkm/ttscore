import { clampDraftScore } from "../../../server/room-scoring.ts";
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
        playerAScore: clampDraftScore(nextValue(set.playerAScore)),
      };
    }

    return {
      ...set,
      playerBScore: clampDraftScore(nextValue(set.playerBScore)),
    };
  });
}
