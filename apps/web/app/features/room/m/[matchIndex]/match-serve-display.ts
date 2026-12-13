import type { ServeSide } from "@ttscore/domain/match/serve";
import {
  type DetailedSnapshot,
  serverAt,
} from "@ttscore/domain/match/snapshot";
import type { ScoringRule } from "@ttscore/domain/match/types";
import type { DisplaySide } from "./match-display-side.ts";

export type MatchServeDisplay = {
  name: string;
  player: ServeSide;
  side: DisplaySide;
};

export function matchServeDisplay({
  snapshot,
  setIndex,
  match,
  scoringRule,
  swapped,
}: {
  snapshot: DetailedSnapshot;
  setIndex: number;
  match: {
    player_a_name: string;
    player_b_name: string;
  };
  scoringRule: ScoringRule;
  swapped: boolean;
}): MatchServeDisplay {
  const player = serverAt(snapshot, scoringRule, setIndex);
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
