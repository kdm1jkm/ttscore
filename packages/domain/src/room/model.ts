import type { RoomPhase } from "./types.ts";

export function defaultRoomName(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `시합: ${month}/${day} ${hours}:${minutes}`;
}

export function roomNameOrDefault(name: string, date = new Date()) {
  return name.trim() || defaultRoomName(date);
}

const roomStatusByPhase = {
  completed: "completed",
  league: "running",
  setup: "setup",
} satisfies Record<RoomPhase, RoomStatus>;

type RoomStatus = "setup" | "running" | "completed";

export function roomStatus(room: { phase: RoomPhase }): RoomStatus {
  return roomStatusByPhase[room.phase];
}

export function isRoomCompleted(room: { phase: RoomPhase }) {
  return room.phase === "completed";
}

export function isRoomClosedForChanges(
  room: { phase: RoomPhase },
  current?: { phase: RoomPhase },
) {
  return isRoomCompleted(room) || (current ? isRoomCompleted(current) : false);
}

function isRoomStarted(room: { phase: RoomPhase }) {
  return room.phase !== "setup";
}

export function isParticipantSetupLocked({
  hasMatches,
  room,
}: {
  hasMatches: boolean;
  room: { phase: RoomPhase };
}) {
  return isRoomStarted(room) || hasMatches;
}

export function isParticipantSetupClosedForChanges({
  current,
  hasMatches,
  room,
}: {
  current?: { phase: RoomPhase };
  hasMatches: boolean;
  room: { phase: RoomPhase };
}) {
  return (
    isParticipantSetupLocked({ hasMatches, room }) ||
    (current
      ? isParticipantSetupLocked({ hasMatches: false, room: current })
      : false)
  );
}
