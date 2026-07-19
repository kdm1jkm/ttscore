import type { DraftSetScore } from "../../../../../domain/room-scoring.ts";
import {
  currentServer,
  isServeSide,
  type ServeSide,
} from "../../../../../domain/table-tennis-serve.ts";
import type { ScoringRule } from "../../../../../domain/tournament.ts";
import type { DisplaySide } from "./match-display-side.ts";

export type MatchServeDisplay = {
  name: string;
  player: ServeSide;
  side: DisplaySide;
};

export function matchServeDisplay({
  currentSet,
  match,
  scoringRule,
  swapped,
}: {
  currentSet: DraftSetScore;
  match: {
    player_a_name: string;
    player_b_name: string;
  };
  scoringRule: ScoringRule;
  swapped: boolean;
}): MatchServeDisplay | null {
  if (!isServeSide(currentSet.initialServer)) {
    return null;
  }

  const player = currentServer({
    initialServer: currentSet.initialServer,
    playerAScore: currentSet.playerAScore ?? 0,
    playerBScore: currentSet.playerBScore ?? 0,
    targetPoints: scoringRule.targetPoints,
  });
  const side = displaySideForPlayer(player, swapped);

  return {
    name: player === "A" ? match.player_a_name : match.player_b_name,
    player,
    side,
  };
}

function displaySideForPlayer(
  player: ServeSide,
  swapped: boolean,
): DisplaySide {
  const playerOnLeft = player === "A";
  return playerOnLeft !== swapped ? "left" : "right";
}
