import type { RoomSnapshot } from "@/server/rooms";
import type { SetScore } from "@/server/tournament";

type Match = RoomSnapshot["matches"][number];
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
  set: SetScore,
  swapped: boolean,
  side: DisplaySide,
) {
  const player = playerForDisplaySide(swapped, side);

  return player === "A" ? set.playerAScore : set.playerBScore;
}

export function displayName(match: Match, swapped: boolean, side: DisplaySide) {
  const player = playerForDisplaySide(swapped, side);

  return player === "A" ? match.player_a_name : match.player_b_name;
}
