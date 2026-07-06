import type { RoomPhase, RoomStatus } from "@/server/room-types";

type RoomPhaseState = {
  isCompleted: boolean;
  phase: RoomPhase;
  status: RoomStatus;
};

type RoomCompletionState = {
  isCompleted: boolean;
};

export function roomIsSetup(room: RoomPhaseState) {
  return !room.isCompleted && room.phase === "setup" && room.status === "setup";
}

export function roomCanChangeMatchSetup(
  room: RoomCompletionState,
  hasMatches: boolean,
) {
  return !room.isCompleted && !hasMatches;
}
