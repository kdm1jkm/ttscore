type RoomPhaseState = {
  isCompleted: boolean;
  phase: string;
  status: string;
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
