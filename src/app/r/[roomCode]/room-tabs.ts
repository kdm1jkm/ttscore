export type RoomTab = "status" | "matches";

const roomTabSegments = {
  matches: "matches",
  status: "status",
} as const satisfies Record<RoomTab, string>;

export function roomTabLabel(tab: RoomTab) {
  if (tab === "matches") {
    return "경기";
  }

  return "현황";
}

export function roomTabFromSegment(
  segment: string | undefined,
): RoomTab | null {
  if (segment === roomTabSegments.status) {
    return "status";
  }

  if (segment === roomTabSegments.matches) {
    return "matches";
  }

  return null;
}

export function roomTabHref({
  roomCode,
  tab,
}: {
  roomCode: string;
  tab: RoomTab;
}) {
  return `${roomHref(roomCode)}/${roomTabSegments[tab]}`;
}

export function roomHref(roomCode: string) {
  return `/r/${roomCode}`;
}

export function roomMatchHref({
  matchIndex,
  roomCode,
}: {
  matchIndex: number;
  roomCode: string;
}) {
  return `${roomHref(roomCode)}/m/${matchIndex}`;
}
