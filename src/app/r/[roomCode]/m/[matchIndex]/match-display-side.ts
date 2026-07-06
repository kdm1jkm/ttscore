import type { SetScore } from "@/server/tournament";

type MatchPlayerNames = {
  player_a_name: string;
  player_b_name: string;
};
type PlayerKey = "A" | "B";

export type DisplaySide = "left" | "right";

type DisplaySideScoreChangeInput = {
  activeSetIndex: number;
  delta?: number;
  matchId: string;
  roomCode: string;
  score?: number;
  side: DisplaySide;
  swapped: boolean;
};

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
  set: SetScore,
  swapped: boolean,
  side: DisplaySide,
) {
  return scoreForPlayer(set, playerForDisplaySide(swapped, side));
}

export function displayName(
  match: MatchPlayerNames,
  swapped: boolean,
  side: DisplaySide,
) {
  return nameForPlayer(match, playerForDisplaySide(swapped, side));
}

function scoreForPlayer(set: SetScore, player: PlayerKey) {
  return player === "A" ? set.playerAScore : set.playerBScore;
}

function nameForPlayer(match: MatchPlayerNames, player: PlayerKey) {
  return player === "A" ? match.player_a_name : match.player_b_name;
}

export function displaySideScoreChangeInput({
  activeSetIndex,
  delta,
  matchId,
  roomCode,
  score,
  side,
  swapped,
}: DisplaySideScoreChangeInput) {
  return {
    delta,
    matchId,
    player: playerForDisplaySide(swapped, side),
    roomCode,
    score,
    setIndex: activeSetIndex,
  };
}
