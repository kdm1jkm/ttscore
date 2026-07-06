import type { RoomSnapshot } from "@/server/rooms";

type RoomPhaseState = Pick<
  RoomSnapshot["room"],
  "isCompleted" | "phase" | "status"
>;

export function roomIsSetup(room: RoomPhaseState) {
  return !room.isCompleted && room.phase === "setup" && room.status === "setup";
}
