import type { RoomSnapshot } from "@/server/rooms";

export function matchOrderIndex(
  snapshot: RoomSnapshot,
  match: RoomSnapshot["matches"][number],
) {
  const index = snapshot.matches.findIndex(
    (candidate) => candidate.id === match.id,
  );

  return index >= 0 ? index + 1 : 1;
}

export function isFinalMatch(status: string) {
  return status === "completed" || status === "corrected";
}
