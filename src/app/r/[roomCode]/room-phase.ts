type RoomPhaseState = {
  isCompleted: boolean;
  phase: string;
  status: string;
};

export function roomIsSetup(room: RoomPhaseState) {
  return !room.isCompleted && room.phase === "setup" && room.status === "setup";
}
