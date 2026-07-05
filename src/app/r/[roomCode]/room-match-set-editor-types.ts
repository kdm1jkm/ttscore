import type { RoomSnapshot } from "@/server/rooms";
import type { SetScore } from "@/server/tournament";

type Match = RoomSnapshot["matches"][number];

export type EditPlayer = "A" | "B";
export type SetEditTarget = {
  match: Match;
  setIndex: number;
  sets: SetScore[];
};
export type KeypadTarget = {
  player: EditPlayer;
};
