export type RoomTab = "status" | "summary" | "matches";

const roomTabSegments = {
  matches: "matches",
  status: "status",
  summary: "summary",
} as const satisfies Record<RoomTab, string>;

export function roomTabLabel(tab: RoomTab) {
  if (tab === "matches") {
    return "경기";
  }

  if (tab === "summary") {
    return "집계";
  }

  return "현황";
}

export function roomTabSegment(tab: RoomTab) {
  return roomTabSegments[tab];
}

export function roomTabFromSegment(
  segment: string | undefined,
): RoomTab | null {
  if (segment === roomTabSegments.status) {
    return "status";
  }

  if (segment === roomTabSegments.summary) {
    return "summary";
  }

  if (segment === roomTabSegments.matches) {
    return "matches";
  }

  return null;
}

export function fullscreenFromSearchParam(
  value: string | string[] | undefined,
) {
  const first = Array.isArray(value) ? value[0] : value;

  return first === "true" || first === "1";
}

export function roomTabHref({
  fullscreen = false,
  roomCode,
  tab,
}: {
  fullscreen?: boolean;
  roomCode: string;
  tab: RoomTab;
}) {
  const path = `/r/${roomCode}/${roomTabSegment(tab)}`;

  return fullscreen ? `${path}?fullscreen=true` : path;
}
