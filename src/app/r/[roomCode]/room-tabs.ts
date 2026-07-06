export type RoomTab = "status" | "matches";

export const roomTabs = ["status", "matches"] as const satisfies RoomTab[];

const roomTabSegments = {
  matches: "matches",
  status: "status",
} as const satisfies Record<RoomTab, string>;

const roomTabLabels = {
  matches: "경기",
  status: "현황",
} as const satisfies Record<RoomTab, string>;

export function roomTabLabel(tab: RoomTab) {
  return roomTabLabels[tab];
}

export function roomTabSegment(tab: RoomTab) {
  return roomTabSegments[tab];
}

export function roomTabFromSegment(
  segment: string | undefined,
): RoomTab | null {
  return roomTabs.find((tab) => roomTabSegment(tab) === segment) ?? null;
}

export function roomTabHref({
  roomCode,
  tab,
}: {
  roomCode: string;
  tab: RoomTab;
}) {
  return `${roomHref(roomCode)}/${roomTabSegment(tab)}`;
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
