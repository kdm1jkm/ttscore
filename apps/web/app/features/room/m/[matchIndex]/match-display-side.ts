import type { DraftSetScore } from "@ttscore/domain/room/scoring";

type MatchPlayerNames = {
  player_a_name: string;
  player_b_name: string;
};
type PlayerKey = "A" | "B";

export type DisplaySide = "left" | "right";

export function playerForDisplaySide(
  swapped: boolean,
  side: DisplaySide,
): PlayerKey {
  if (swapped) {
    return side === "left" ? "B" : "A";
  }

  return side === "left" ? "A" : "B";
}

export function displayScore(
  set: DraftSetScore,
  swapped: boolean,
  side: DisplaySide,
) {
  return scoreForPlayer(set, playerForDisplaySide(swapped, side));
}

export function scoreControlDisplayValue(score: number | undefined) {
  return score ?? 0;
}

export function displayName(
  match: MatchPlayerNames,
  swapped: boolean,
  side: DisplaySide,
) {
  return nameForPlayer(match, playerForDisplaySide(swapped, side));
}

function scoreForPlayer(set: DraftSetScore, player: PlayerKey) {
  return player === "A" ? set.playerAScore : set.playerBScore;
}

function nameForPlayer(match: MatchPlayerNames, player: PlayerKey) {
  return player === "A" ? match.player_a_name : match.player_b_name;
}

export function displaySideScoreChangeInput(input: {
  side: DisplaySide;
  swapped: boolean;
  activeSetIndex: number;
  currentSet: DraftSetScore;
  delta?: number;
  score?: number | null;
}) {
  const player = playerForDisplaySide(input.swapped, input.side);
  return {
    player,
    setIndex: input.activeSetIndex,
    delta:
      input.delta ??
      (input.score ?? 0) - (scoreForPlayer(input.currentSet, player) ?? 0),
  };
}
