import type { RoomSnapshot } from "@/server/rooms";

export function roomIsSetup(snapshot: RoomSnapshot) {
  return (
    !snapshot.room.isCompleted &&
    snapshot.room.phase === "setup" &&
    snapshot.room.status === "setup"
  );
}

export function roomHasStarted(snapshot: RoomSnapshot) {
  return !roomIsSetup(snapshot);
}
