import type { RoomSnapshot } from "@ttscore/domain/room/types";

export function isSingleMatchRoom({
  room,
  members,
  matches,
}: {
  room: Pick<RoomSnapshot["room"], "phase">;
  members: readonly unknown[];
  matches: readonly unknown[];
}) {
  return room.phase !== "setup" && members.length === 2 && matches.length === 1;
}
